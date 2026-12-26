// Translates transcript lines of any language into Simplified Chinese and Vietnamese
import Groq from 'groq-sdk';
import { pinyin } from 'pinyin-pro';

// Best first. A model that is out of quota, slow or gone is skipped for a while (module-wide), so one
// bad model does not add its timeout to every request. The free tier gives a Gemini model only about
// 20 requests a day, hence the long chain and the large parts below.
const MODELS = [
  'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3-flash-preview', 'gemini-3.6-flash',
  'gemini-2.5-flash', 'gemini-3.5-flash-lite',
  // the fallback when Gemini has no quota left; noticeably weaker (Qwen did better than gpt-oss on idioms)
  'groq:qwen/qwen3.8-27b', 'groq:openai/gpt-oss-120b'
];
// The check reads a finished translation again. Weaker models "correct" good lines, so no Groq here.
const REVIEWERS = MODELS.filter(m => !m.startsWith('groq:'));

const PART_LINES = 60;       // lines in one translation request
const CONTEXT_LINES = 3;     // neighbouring lines shown, untranslated, for context
const PARALLEL = 3;
const REVIEW_LINES = 300;    // one check per video, so it costs one request

const blockedUntil = new Map();
const block = (model, ms) => blockedUntil.set(model, Date.now() + ms);

const geminiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const hasKey = model => (model.startsWith('groq:') ? !!process.env.GROQ_API_KEY : !!geminiKey());

async function askGemini(model, prompt, timeoutMs) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 24000,
        // Gemini 3 thinks at length by default: "low" keeps a request within the time limit
        ...(model.startsWith('gemini-3') ? { thinkingConfig: { thinkingLevel: 'low' } } : {})
      }
    }),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`HTTP ${res.status}`);
    err.blockMs = res.status === 429 ? (/per ?day|limit:\s*0\b/i.test(body) ? 3600000 : 20000)
      : res.status === 404 ? 86400000 : res.status >= 500 ? 60000 : 0;
    throw err;
  }
  const data = await res.json();
  return (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
}

async function askGroq(model, prompt, timeoutMs) {
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: timeoutMs, maxRetries: 0 });
  try {
    const res = await groq.chat.completions.create({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      response_format: { type: 'json_object' },
      ...(model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {})
    });
    return res.choices[0]?.message?.content || '';
  } catch (err) {
    err.blockMs = err.status === 429 ? 60000 : err.status === 404 ? 86400000 : err.status >= 500 ? 60000 : 0;
    throw err;
  }
}

/**
 * Asks the best available model for JSON. `accept(json)` rejects incomplete answers.
 * Returns { json, model }.
 */
export async function askForJson(prompt, { accept = () => true, models = MODELS, avoid = null, timeoutMs = 45000, deadline = Infinity } = {}) {
  const usable = models.filter(hasKey);
  let healthy = usable.filter(m => (blockedUntil.get(m) || 0) <= Date.now());
  if (!healthy.length) healthy = usable;
  // a second opinion comes from another model when there is one
  if (avoid) healthy = [...healthy.filter(m => m !== avoid), ...healthy.filter(m => m === avoid)];

  for (const model of healthy) {
    const time = Math.min(timeoutMs, deadline - Date.now());
    if (time < 4000) break;
    try {
      const text = model.startsWith('groq:')
        ? await askGroq(model.slice(5), prompt, time)
        : await askGemini(model, prompt, time);
      const json = JSON.parse(text);
      if (accept(json)) return { json, model };
      console.warn(`[Translator] ${model}: incomplete answer`);
    } catch (err) {
      const timedOut = /time(d )?out|abort/i.test(`${err.name} ${err.message}`);
      // a timeout only counts against a model that had a fair amount of time
      if (err.blockMs) block(model, err.blockMs);
      else if (timedOut && time >= 20000) block(model, 300000);
      console.warn(`[Translator] ${model}: ${err.message}`);
    }
  }
  throw new Error('No AI model is available for translation right now.');
}

const CATEGORIES = 'Giao Tiếp, Âm Nhạc, Phim Ảnh, Ẩm Thực, Du Lịch, Đời Sống, Tin Tức, Hoạt Hình';
const HAN = /\p{Script=Han}/u;

function translationPrompt(lines, { title, before, after, names, machine }) {
  return `You are an expert subtitle translator. You translate from the original language into Simplified Chinese (Mandarin) and into Vietnamese, for Vietnamese learners of Chinese.

${title ? `Video title: ${JSON.stringify(title)}\n` : ''}The lines below are consecutive lines of one video, in whatever language it is spoken${machine ? ' (it is a machine transcript and may contain small recognition errors)' : ''}.
Read them all first and understand the situation, the speakers and the topic. Then translate every line:
- "zh": what a native Mandarin speaker would naturally say with the same meaning, tone and politeness, in Simplified characters. Translate directly from the original, never through English. Translate idioms, slang and set phrases by their meaning with a natural Chinese equivalent, never word for word. Keep every piece of information: names, numbers, times, money, negation, tense. Add nothing and leave nothing out.
- "vi": accurate, natural Vietnamese with the same meaning, with pronouns that fit who is talking to whom. Idioms go by meaning here too: write what a Vietnamese person would say, not the image of the original.
- "chinese": true only if the original line is already Chinese. Then "zh" is that line: ${machine ? 'keep its words, fixing only clear speech-recognition mistakes' : 'copy it exactly, even where it looks odd, only converting Traditional characters to Simplified'}.
- If a line is already Vietnamese, use it as "vi"${machine ? ' (fix clear recognition mistakes only)' : ' unchanged'}.
- A line written as "A | B" is a subtitle A (often Chinese) with an existing translation B of it. If A is Chinese, "zh" is exactly A: B only helps with "vi" and adds nothing to "zh".
- "zh" and "vi" are subtitles: no notes, no explanations in brackets, no alternatives.
- A sentence may run over several lines: give each line the translation of its own part, so that the lines read together as natural sentences.
- Use the same form every time for a recurring name or term.
${Object.keys(names).length ? `Names and terms already fixed earlier in this video: ${JSON.stringify(names)}\n` : ''}${before.length ? `Lines just before (context only, do not translate): ${JSON.stringify(before)}\n` : ''}${after.length ? `Lines just after (context only, do not translate): ${JSON.stringify(after)}\n` : ''}
Lines:
${JSON.stringify(lines.map((text, i) => ({ id: i + 1, text })))}

Return JSON only:
{"language": "<main original language, named in Vietnamese, e.g. \\"tiếng Nhật\\">",
 "names": {"<original name or term>": "<Chinese> / <Vietnamese>"},
 "hskLevel": "<HSK level 1-6 of the Chinese>",
 "category": "<one of: ${CATEGORIES}>",
 "lines": [{"id": 1, "zh": "...", "vi": "...", "chinese": false}]}`;
}

export function reviewPrompt(lines, translated) {
  return `You are a meticulous bilingual reviewer. Below is a transcript: each line has its original ("src"), a Simplified Chinese translation ("zh") and a Vietnamese translation ("vi").
Read it as one continuous conversation and compare every line with its original. Report a line only if "zh" or "vi" is wrong: a changed, lost or added meaning; an idiom or set phrase translated word for word or unnaturally; a wrong number, time, name or negation; a wrong pronoun; unnatural Chinese or Vietnamese; inconsistency with other lines. Do not report matters of taste. If "chinese" is true, "zh" must stay the original words.

${JSON.stringify(translated.map((t, i) => ({ id: i + 1, src: lines[i], zh: t.zh, vi: t.vi, chinese: t.chinese })))}

Return JSON only, with an empty list if everything is right:
{"fixes": [{"id": 1, "zh": "<corrected>", "vi": "<corrected>"}]}`;
}

const byId = list => new Map((Array.isArray(list) ? list : []).map(l => [Number(l?.id), l]));

async function reviewTranslation(lines, out, { avoid, deadline }) {
  const done = out.map((_, i) => i).filter(i => out[i].zh && out[i].vi).slice(0, REVIEW_LINES);
  if (!done.length || deadline - Date.now() < 12000) return;
  try {
    const { json, model } = await askForJson(reviewPrompt(done.map(i => lines[i]), done.map(i => out[i])), {
      models: REVIEWERS, avoid, deadline, timeoutMs: 30000, accept: j => Array.isArray(j.fixes)
    });
    let fixed = 0;
    for (const fix of json.fixes) {
      const line = out[done[Number(fix?.id) - 1]];
      if (!line) continue;
      const zh = String(fix.zh || '').trim();
      const vi = String(fix.vi || '').trim();
      // a Chinese original is the transcript itself: the check may not reword it
      if (zh && HAN.test(zh) && !line.chinese) line.zh = zh;
      if (vi) line.vi = vi;
      fixed++;
    }
    console.log(`[Translator] Checked by ${model}: ${fixed} of ${done.length} line(s) corrected`);
  } catch (err) {
    console.warn('[Translator] Check skipped:', err.message);
  }
}

/**
 * Translates the lines of one transcript, then has the result checked once against the originals.
 * Past `deadline` only the first few parts are still started; no request runs past `hardDeadline`.
 * `machine`: the lines were recognised by a machine, so clear mistakes in them may be fixed.
 * Returns { lines: [{ zh, vi, chinese }], language, hskLevel, category, fallback }.
 * A line that could not be translated comes back with empty zh and vi; "fallback" means a weaker
 * backup model had to translate (part of) it.
 */
export async function translateTranscript(lines, { title = '', before = [], machine = false, review = true, deadline = Infinity, hardDeadline = Infinity } = {}) {
  const out = lines.map(() => ({ zh: '', vi: '', chinese: false }));
  const result = { lines: out, language: '', hskLevel: '', category: '', fallback: false };
  const names = {};
  let translator = null;

  const translatePart = async start => {
    const part = lines.slice(start, start + PART_LINES);
    const prompt = translationPrompt(part, {
      title,
      names,
      machine,
      before: start ? lines.slice(start - CONTEXT_LINES, start) : before,
      after: lines.slice(start + PART_LINES, start + PART_LINES + CONTEXT_LINES)
    });
    try {
      const { json, model } = await askForJson(prompt, {
        deadline: hardDeadline,
        timeoutMs: Math.min(45000, 15000 + part.length * 300),
        accept: j => {
          const got = byId(j.lines);
          return part.filter((_, i) => got.get(i + 1)?.zh && got.get(i + 1)?.vi).length >= part.length * 0.9;
        }
      });
      const got = byId(json.lines);
      part.forEach((_, i) => {
        const l = got.get(i + 1);
        if (l) out[start + i] = { zh: String(l.zh || '').trim(), vi: String(l.vi || '').trim(), chinese: l.chinese === true };
      });
      console.log(`[Translator] Lines ${start + 1}-${start + part.length} translated by ${model}`);
      translator ||= model;
      result.fallback ||= model.startsWith('groq:');
      result.language ||= String(json.language || '').trim();
      result.hskLevel ||= String(json.hskLevel || '').replace(/\D/g, '');
      result.category ||= String(json.category || '').trim();
      if (json.names && typeof json.names === 'object') Object.assign(names, json.names);
    } catch (err) {
      console.warn(`[Translator] Lines ${start + 1}-${start + part.length} not translated: ${err.message}`);
    }
  };

  // The first part settles how names and terms are written; the others follow a few at a time
  if (lines.length) await translatePart(0);
  let next = PART_LINES;
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < lines.length) {
      const start = next;
      next += PART_LINES;
      if (start > PART_LINES * PARALLEL && Date.now() > deadline) break;
      await translatePart(start);
    }
  }));

  if (review) await reviewTranslation(lines, out, { avoid: translator, deadline: hardDeadline });
  return result;
}

const VIETNAMESE = /[ăâđêôơưàảãạằẳẵặầẩẫậèẻẽẹềểễệìỉĩịòỏõọồổỗộờởỡợùủũụừửữựỳỷỹỵ]/i;
const TIME_PREFIX = /^(\[\s*\d[\d:.,\s–-]*\]|\d{1,3}(?::\d{2})+(?:\.\d+)?)\s*(.*)$/;
// Japanese and Korean use Hanzi too, so kana or Hangul rule a text out
const isChineseText = t => HAN.test(t) && !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(t);
// One sentence is one line, and "|" separates the fields
const field = v => String(v || '').replace(/\s*[\r\n]+\s*/g, ' ').replace(/\|/g, '/').trim();

/**
 * Turns "[time] text" subtitle lines in any language into "[time] 汉字 | pīnyīn | tiếng Việt | câu gốc"
 * lines, one for one ("câu gốc" only when the line was not Chinese).
 * `backup(text, from, to)` is a plain machine translator for lines no AI model could do.
 */
export async function translateSubtitleLines(text, { title = '', context = [], backup = null } = {}) {
  const items = String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const time = line.match(TIME_PREFIX);
    const content = time ? time[2] : line;
    const parts = content.split('|').map(p => p.trim());
    // a line this page formatted before is translated again from its original words
    const formatted = parts.length >= 3 && HAN.test(parts[0]) && !HAN.test(parts[1]);
    return { time: time ? time[1].trim() + ' ' : '', content, source: formatted ? parts[3] || `${parts[0]} | ${parts[2]}` : content };
  });

  const result = await translateTranscript(items.map(item => item.source), {
    title: String(title || '').slice(0, 200),
    before: (Array.isArray(context) ? context : []).slice(-CONTEXT_LINES).map(l => String(l).slice(0, 300)),
    hardDeadline: Date.now() + 80000
  });
  let { fallback } = result;
  let untranslated = 0;

  const toLine = async ({ time, content, source }, i) => {
    let { zh, vi, chinese } = result.lines[i];
    if ((!zh || !vi) && backup) {
      fallback = true;
      const parts = source.split('|').map(p => p.trim()).filter(Boolean);
      const zhPart = parts.find(isChineseText);
      const viPart = parts.find(p => VIETNAMESE.test(p));
      chinese = !!zhPart;
      zh ||= zhPart || await backup(viPart || source, viPart ? 'vi' : 'auto', 'zh-CN');
      vi ||= viPart || await backup(zhPart || source, zhPart ? 'zh-CN' : 'auto', 'vi');
    }
    if (!zh || !vi || !HAN.test(zh)) {
      untranslated++;
      return time + content;
    }
    const original = !chinese && field(source) !== field(zh) ? ` | ${field(source)}` : '';
    return `${time}${field(zh)} | ${pinyin(field(zh), { toneType: 'symbol', nonZh: 'consecutive' })} | ${field(vi)}${original}`;
  };

  const lines = [];
  for (let i = 0; i < items.length; i += 8) {
    lines.push(...await Promise.all(items.slice(i, i + 8).map((item, k) => toLine(item, i + k))));
  }
  return { processedText: lines.join('\n'), total: items.length, untranslated, fallback, language: result.language };
}
