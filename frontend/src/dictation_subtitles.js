// Subtitle files and long videos for the dictation / shadowing page (no DOM, so Node can test it)

export const PART_SIZE = 80;      // sentences in one part of a long video
const TRANSLATE_CHUNK = 40;       // lines in one translation request

const TIME = String.raw`(?:\d{1,3}:)?\d{1,3}:\d{2}(?:[.,]\d{1,3})?`;
// A line holding only a cue's time range; WebVTT and some SRT files append position settings
const CUE_LINE = new RegExp(String.raw`^\s*(${TIME})\s*-->\s*(${TIME})(?:\s+(?:align|position|size|line|vertical|region|X1|X2|Y1|Y2):\S+)*\s*$`);
const HAN = /[㐀-鿿]/;
const VIETNAMESE = /[ăâđêôơưàảãạằẳẵặầẩẫậèẻẽẹềểễệìỉĩịòỏõọồổỗộờởỡợùủũụừửữựỳỷỹỵ]/i;
const NOISE_ONLY = /^(?:\[[^\]]*\]|\([^)]*\)|（[^）]*）|【[^】]*】|[\s\-–—])+$/;

export function isSubtitleFile(text) {
  return String(text || '').split(/\r?\n/).some(line => CUE_LINE.test(line));
}

// Chinese subtitle files are often UTF-16 or GBK rather than UTF-8
export function decodeSubtitleBytes(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  const utf8 = new TextDecoder('utf-8').decode(bytes);
  if (!utf8.includes('�')) return utf8;
  const gbk = new TextDecoder('gb18030').decode(bytes);
  return !gbk.includes('�') && HAN.test(gbk) ? gbk : utf8;
}

const toSeconds = time => time.replace(',', '.').split(':').reduce((sum, p) => sum * 60 + Number(p), 0);

function cleanCueText(line) {
  return line
    .replace(/<[^>]*>/g, '')          // <i>, <c>, <00:00:01.000>
    .replace(/\{\\[^}]*\}/g, '')      // {\an8}
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[♪♫]/g, '')
    .replace(/\|/g, '/')              // "|" separates the fields of our own line format
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^>>\s*/, '');
}

function joinCueLines(lines) {
  const chinese = lines.filter(l => HAN.test(l));
  const other = lines.filter(l => !HAN.test(l));
  if (!chinese.length) return other.join(' ');
  if (!other.length) return chinese.join('');
  const translation = other.join(' ');
  // A bilingual cue becomes "中文 | translation"; a Latin word of a wrapped Chinese line stays put
  return VIETNAMESE.test(translation) || translation.split(' ').length >= 4
    ? `${chinese.join('')} | ${translation}`
    : lines.join(' ');
}

export function parseSubtitleCues(text) {
  const lines = String(text || '').split(/\r?\n/);
  const cues = [];
  let previousLine = '';
  for (let i = 0; i < lines.length; i++) {
    const time = lines[i].match(CUE_LINE);
    if (!time) continue;
    const start = toSeconds(time[1]);
    const end = toSeconds(time[2]);
    const body = [];
    for (let j = i + 1; j < lines.length && lines[j] !== '' && !CUE_LINE.test(lines[j]); j++) {
      // the next cue's index number, in files without blank lines between cues
      if (/^\s*\d+\s*$/.test(lines[j]) && CUE_LINE.test(lines[j + 1] || '')) break;
      body.push(cleanCueText(lines[j]));
    }
    // YouTube's auto captions flash 10 ms cues and repeat the previous line before the new words
    if (end > start && end - start < 0.05) continue;
    let spoken = body.filter(line => line && !NOISE_ONLY.test(line));
    if (spoken.length > 1 && spoken[0] === previousLine) spoken = spoken.slice(1);
    if (!spoken.length) continue;
    previousLine = spoken[spoken.length - 1];
    cues.push({ start, end: end > start ? end : start + 3, text: joinCueLines(spoken) });
  }
  return cues;
}

export function formatCueTime(seconds) {
  // whole milliseconds, so rounding can never print "60.000"
  const ms = Math.round(seconds * 1000);
  return `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${((ms % 60000) / 1000).toFixed(3).padStart(6, '0')}`;
}

export const timedLine = (start, end, text) => `[${formatCueTime(start)} - ${formatCueTime(end)}] ${text}`;

// One "[time] text" (or plain text) line per sentence, from whatever was uploaded or pasted
export function toTranslatableLines(raw) {
  if (isSubtitleFile(raw)) return parseSubtitleCues(raw).map(c => timedLine(c.start, c.end, c.text));
  const lines = String(raw || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  // YouTube's "Show transcript" puts the time and the words on separate lines
  const timeOnly = /^(\d{1,2}:)?\d{1,2}:\d{2}$/;
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (timeOnly.test(lines[i]) && lines[i + 1] && !timeOnly.test(lines[i + 1])) out.push(`[${lines[i]}] ${lines[++i]}`);
    else out.push(lines[i]);
  }
  return out;
}

// Equal sizes: 81 sentences become 41 + 40, not 80 + 1
export function splitIntoParts(items, size = PART_SIZE) {
  const count = Math.max(1, Math.ceil(items.length / size));
  const base = Math.floor(items.length / count);
  const extra = items.length % count;
  let at = 0;
  return Array.from({ length: count }, (_, i) => items.slice(at, (at += base + (i < extra ? 1 : 0))));
}

// When the server cannot get a video's captions the AI listens to it in 3-minute clips, one request
// each and two at a time. A clip that fails is tried again, the third time with any model.
export async function listenInParts(youtubeId, indexes, { onProgress, fetchImpl = (...args) => fetch(...args), wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const queue = [...indexes];
  let done = 0;
  let failed = 0;
  onProgress?.(0, indexes.length);
  const worker = async () => {
    while (queue.length) {
      const index = queue.shift();
      let ok = false;
      for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
        if (attempt > 1) await wait(8000);
        try {
          const res = await fetchImpl('/api/dictation/listen-clip', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ youtubeId, index, anyModel: attempt === 3 })
          });
          ok = res.ok && !!(await res.json()).ok;
        } catch (err) {
          console.warn('[Dictation] Listening to a clip failed:', err);
        }
      }
      if (!ok) failed++;
      onProgress?.(++done, indexes.length);
    }
  };
  await Promise.all([worker(), worker()]);
  return { failed };
}

// Translates in small requests, so a long file neither times out nor overflows the AI's answer.
// Each request carries the video title and the lines just before, so the AI keeps the thread.
// A chunk that fails keeps its original lines. `fallback` is true if a weaker backup AI was used.
export async function translateLines(lines, { onProgress, title = '', fetchImpl = (...args) => fetch(...args) } = {}) {
  const total = Math.ceil(lines.length / TRANSLATE_CHUNK);
  const out = [];
  let failed = 0;
  let fallback = false;
  for (let i = 0; i < total; i++) {
    const chunk = lines.slice(i * TRANSLATE_CHUNK, (i + 1) * TRANSLATE_CHUNK);
    const context = lines.slice(Math.max(0, i * TRANSLATE_CHUNK - 3), i * TRANSLATE_CHUNK).map(l => l.replace(/^\[[^\]]*\]\s*/, ''));
    onProgress?.(i + 1, total);
    try {
      const res = await fetchImpl('/api/dictation/auto-translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: chunk.join('\n'), title, context })
      });
      const data = res.ok ? await res.json() : null;
      const translated = data?.success ? String(data.processedText).split('\n') : [];
      if (translated.length !== chunk.length) throw new Error(`HTTP ${res.status}, ${translated.length}/${chunk.length} lines`);
      fallback ||= !!data.fallback;
      out.push(...translated);
    } catch (err) {
      console.warn('[Dictation] Translation chunk failed:', err);
      failed++;
      out.push(...chunk);
    }
  }
  return { lines: out, failed, total, fallback };
}
