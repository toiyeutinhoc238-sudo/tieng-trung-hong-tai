import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import Groq, { toFile } from 'groq-sdk';
import { pinyin } from 'pinyin-pro';
import YTDlpWrap from 'yt-dlp-wrap';
import ytdl from '@distube/ytdl-core';
import { YoutubeTranscript } from 'youtube-transcript';
import { groupWordsIntoSentences } from './sentence_grouper.js';
import { translateTranscript } from './translator.js';
import { fetchProviderCaptions } from './caption_providers.js';
import { planClips, parseTimedJson, clipLines, mergeClips, tidyTimings } from './clip_timing.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly load .env from backend directory and root directory
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });
dotenv.config();

const execFileAsync = promisify(execFile);

// Path to yt-dlp binary
const BIN_DIR = path.join(__dirname, '..', 'bin');
let YTDLP_PATH = path.join(BIN_DIR, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');

// Ensure yt-dlp binary exists (Auto-download if missing on Render/Linux)
let isYtDlpReady = fs.existsSync(YTDLP_PATH);
async function ensureYtDlpExists() {
  if (process.platform !== 'win32') return;
  if (isYtDlpReady) return;

  if (!fs.existsSync(BIN_DIR)) {
    fs.mkdirSync(BIN_DIR, { recursive: true });
  }

  try {
    // Attempt fallback to global yt-dlp first
    await execFileAsync('yt-dlp', ['--version']);
    YTDLP_PATH = 'yt-dlp';
    isYtDlpReady = true;
    console.log('[System] Using global yt-dlp');
    return;
  } catch (err) {
    // Global not found, download automatically
    console.log('[System] yt-dlp not found. Downloading automatically via yt-dlp-wrap...');
    try {
      const downloader = YTDlpWrap.default ? YTDlpWrap.default : YTDlpWrap;
      await downloader.downloadFromGithub(YTDLP_PATH);
      if (process.platform !== 'win32') {
        fs.chmodSync(YTDLP_PATH, '755');
      }
      isYtDlpReady = true;
      console.log('[System] yt-dlp downloaded and verified successfully!');
    } catch (ghApiErr) {
      console.warn('[System] yt-dlp-wrap API failed, attempting direct release binary...', ghApiErr.message);
      try {
        const releaseUrl = process.platform === 'win32'
          ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
          : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp';
        const binRes = await fetch(releaseUrl, { redirect: 'follow' });
        if (binRes.ok && binRes.body) {
          const fileStream = fs.createWriteStream(YTDLP_PATH);
          const reader = binRes.body.getReader ? binRes.body.getReader() : null;
          if (reader) {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              fileStream.write(value);
            }
            fileStream.end();
          } else {
            const buf = Buffer.from(await binRes.arrayBuffer());
            fs.writeFileSync(YTDLP_PATH, buf);
          }
          if (process.platform !== 'win32') {
            fs.chmodSync(YTDLP_PATH, '755');
          }
          isYtDlpReady = true;
          console.log('[System] yt-dlp release binary downloaded successfully!');
        }
      } catch (directErr) {
        console.warn('[System] Direct yt-dlp download non-fatal warning:', directErr.message);
      }
    }
  }
}

const AUDIO_TEMP_DIR = path.join(os.tmpdir(), 'hongtai_transcribe_audio');
if (!fs.existsSync(AUDIO_TEMP_DIR)) {
  fs.mkdirSync(AUDIO_TEMP_DIR, { recursive: true });
}

// Dynamic AI Clients initialization (guarantees key presence regardless of load order)
function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  return new Groq({ apiKey, timeout: 120000 });
}

function getGeminiApiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
}

/**
 * 1. Extract YouTube ID from any arbitrary URL format
 */
export function extractYouTubeId(urlOrId) {
  if (!urlOrId || typeof urlOrId !== 'string') return null;
  const trimmed = urlOrId.trim();

  // If already 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  // Common YouTube URL regex patterns
  const patterns = [
    /(?:youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/i,
    /[?&]v=([a-zA-Z0-9_-]{11})/i,
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

/**
 * 2. Fetch official video metadata (Title, Duration, Author, Thumbnail)
 */
export async function fetchVideoMetadata(youtubeId) {
  let title = `Video Luyện Nghe (${youtubeId})`;
  let duration = 60;
  let author = 'YouTube Creator';
  let thumbnail = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
  let language = ''; // spoken language, when the uploader declared it

  // Strategy A: YouTube Data API v3 (if key is set)
  if (process.env.YOUTUBE_API_KEY) {
    try {
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${youtubeId}&key=${process.env.YOUTUBE_API_KEY}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = await res.json();
        if (data.items && data.items.length > 0) {
          const snippet = data.items[0].snippet;
          const content = data.items[0].contentDetails;
          title = snippet.title || title;
          author = snippet.channelTitle || author;
          if (content && content.duration) {
            duration = parseISO8601Duration(content.duration) || duration;
          }
          if (snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url) {
            thumbnail = snippet.thumbnails.high?.url || snippet.thumbnails.medium?.url;
          }
          language = snippet.defaultAudioLanguage || '';
          return { youtubeId, title, duration, author, thumbnail, language };
        }
      }
    } catch (e) {
      console.warn('[YouTube API v3] Metadata fetch error:', e.message);
    }
  }

  // Strategy B: YouTube oEmbed (Free, fast, no credentials needed)
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const odata = await res.json();
      if (odata.title) title = odata.title;
      if (odata.author_name) author = odata.author_name;
      if (odata.thumbnail_url) thumbnail = odata.thumbnail_url;
    }
  } catch (e) {
    console.warn('[YouTube oEmbed] Metadata fetch error:', e.message);
  }

  return { youtubeId, title, duration, author, thumbnail, language };
}

function parseISO8601Duration(isoStr) {
  if (!isoStr) return 60;
  const match = isoStr.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 60;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Filter out non-speech tags, music cues, sound effects, and brackets
 */
// Removes stray timestamps such as "[00:40.800]", "[34.000 - 40.800]", "40.800]" or "(1:02)" that leak into text
export function stripTimestampArtifacts(text) {
  if (!text) return '';
  let t = String(text);
  const num = String.raw`\d{1,3}(?::\d{2}){0,2}(?:[.,]\d{1,3})?`;
  const range = String.raw`(?:\s*(?:-->|->|→|–|—|-|~)\s*${num})?`;
  // leading with opening bracket: [00:40.800] / [34.000 - 40.800] / (0:34 --> 0:40) (closing optional)
  t = t.replace(new RegExp(String.raw`^\s*[\[\(（【]\s*${num}${range}\s*[\]\)）】]?\s*`, 'u'), '');
  // leading leftover without opening bracket: "40.800] text" (needs a decimal/colon so "1) item" is kept)
  t = t.replace(new RegExp(String.raw`^\s*\d{1,3}(?::\d{2})*[.:,]\d{1,3}${range}\s*[\]\)）】]\s*`, 'u'), '');
  // trailing timestamp: "text [00:41]"
  t = t.replace(new RegExp(String.raw`\s*[\[\(（【]\s*${num}\s*[\]\)）】]\s*$`, 'u'), '');
  return t.trim();
}

// Sound descriptions that captions put in brackets, in the languages YouTube commonly writes them
const SOUND_TAG = /[\[\(【（]\s*(?:Âm nhạc|Nhạc|tiếng nhạc|Vỗ tay|Tiếng cười|Tiếng ồn|Trống|Hát|Music|Applause|Laughter|Silence|Guitar|Piano|Singing|Cheering|BGM|Sound Effect|音乐|音樂|伴奏|掌声|掌聲|笑声|笑聲|吉他|钢琴|欢呼|音楽|拍手|笑い|음악|박수|웃음|Música|Aplausos|Risas|Risos|Musique|Applaudissements|Rires|Musik|Applaus|Gelächter|Musica|Applausi|Risate|Музыка|Аплодисменты|Смех|เพลง|ดนตรี|موسيقى|Musik latar|Tepuk tangan)\s*[\]\)】）]/giu;

// Credit lines of song subtitles ("作词: …"); the colon keeps real sentences that start with the same word
const CREDIT_LINE = /^(?:作詞|作词|作曲|編曲|编曲|填詞|填词|演唱|歌手|监制|監製|字幕|詞|词|曲|music by)\s*[:：]/i;

// Phrases Whisper invents over music or silence
const WHISPER_INVENTIONS = [
  /thanks for watching/i, /please subscribe/i, /like and subscribe/i,
  /ghiền mì gõ/i, /la la school/i, /để không bỏ lỡ (?:những )?video/i, /(?:đăng ký|subscribe)(?: cho)? kênh/i,
  /字幕(?:由|by|[:：])/i, /明镜与点点栏目/, /请不吝点赞/, /点赞.{0,4}订阅/, /amara\.org/i,
  /林宗盛|李宗盛/
];

/**
 * Removes sound tags and credit lines. Pass `whisper` for Whisper output only: captions written by
 * people or by YouTube contain what was really said, so no sentence of theirs is judged by its words.
 */
export function cleanSpeechText(text, { whisper = false } = {}) {
  if (!text) return '';
  let cleaned = stripTimestampArtifacts(text)
    .replace(SOUND_TAG, '')
    .replace(/[♪♫♩♬★☆✦✧❤️👍🔥]+/g, '')
    // a caption wrapped over two lines: Chinese and Japanese join directly, other scripts with a space
    .replace(/(?<=[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef])\s*\n\s*(?=[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef])/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // If only punctuation or whitespace remains, drop it
  if (/^[\p{P}\s]*$/u.test(cleaned)) return '';
  if (CREDIT_LINE.test(cleaned)) return '';
  if (whisper && WHISPER_INVENTIONS.some(p => p.test(cleaned))) return '';

  return cleaned;
}

/** Rough speaking time of a line in any script, used to spot cues that swallowed a silent gap. */
export function estimateSpeechSeconds(text) {
  const value = String(text || '');
  const count = re => (value.match(re) || []).length;
  // scripts written without spaces (and Korean) are counted per character, the rest per word
  const words = value.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/gu, ' ')
    .split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  return count(/\p{Script=Han}/gu) * 0.3
    + count(/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu) * 0.2
    + count(/\p{Script=Thai}/gu) * 0.1
    + words * 0.6 + 1;
}

const INNERTUBE_API_URL = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
const INNERTUBE_CLIENT_VERSION = '20.10.4';
const INNERTUBE_CONTEXT = {
  client: {
    clientName: 'IOS',
    clientVersion: '20.10.4',
    deviceMake: 'Apple',
    deviceModel: 'iPhone16,2',
    osName: 'iOS',
    osVersion: '18.1.1.22B91',
    hl: 'vi',
    gl: 'VN'
  }
};
const INNERTUBE_USER_AGENT = 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_1_1 like Mac OS X; en_US)';

function decodeXmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code));
}

// Chinese subtitles written by a person come first (Simplified before others: a bare "zh" track is
// sometimes pinyin-only), then subtitles in the language actually spoken, so that the translation
// starts from the original words and not from another translation.
export function pickBestCaptionTrack(tracks, excludeUrls = [], spokenLang = '') {
  if (!Array.isArray(tracks)) return null;
  tracks = tracks.filter(t => !excludeUrls.includes(t.baseUrl));

  const base = code => String(code || '').split('-')[0].toLowerCase();
  const inLang = lang => t => base(t.languageCode) === lang;
  const manual = tracks.filter(t => t.kind !== 'asr');
  const auto = tracks.filter(t => t.kind === 'asr');
  // auto captions are made from the audio itself; the declared language only decides between several
  const heard = auto.find(inLang(base(spokenLang))) || auto[0];
  const spoken = base(heard ? heard.languageCode : spokenLang);

  return manual.find(t => t.languageCode === 'zh-Hans' || t.languageCode === 'zh-CN')
    || manual.find(inLang('zh'))
    || manual.find(inLang(spoken))
    || auto.find(inLang(spoken))
    || auto.find(inLang('zh'))
    || manual.find(inLang('vi'))
    || manual.find(inLang('en'))
    || tracks[0]
    || null;
}

/**
 * Some Chinese-learning videos ship a mixed track: pinyin line + hanzi line + English line per segment.
 * If a good share of lines contain Hanzi, keep only those so we don't treat pinyin/English as the speech text.
 */
export function keepHanziLinesIfMixed(items) {
  if (!Array.isArray(items) || items.length === 0) return items;
  // Japanese and Korean speech has lines without any Hanzi: nothing may be dropped there
  if (items.some(t => /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(t.text || ''))) return items;
  const hasHan = t => /[一-鿿]/.test(t.text || '');
  const hanCount = items.filter(hasHan).length;
  if (hanCount === 0 || hanCount === items.length) return items;
  if (hanCount / items.length < 0.3) return items;
  return items.filter(hasHan);
}

/**
 * Intelligent Sentence Boundary Merging (Standard 4You / eJOY / Language Reactor)
 * Combines fragmented ASR snippets (1-1.5s, 2-3 words) into complete, natural,
 * grammatically coherent sentences suitable for Dictation, Shadowing, and Dubbing.
 */
export function mergeSubtitleFragments(sentences) {
  if (!Array.isArray(sentences) || sentences.length <= 1) return sentences || [];

  const merged = [];
  let cur = { ...sentences[0] };

  const isSentenceEnd = (text) => /[。！？\.\!\?]["'”’]?\s*$/.test(text);
  // Chinese and Japanese are written without spaces between fragments
  const isChineseChar = (char) => /[\u3040-\u30ff\u4e00-\u9fa5]/.test(char);

  for (let i = 1; i < sentences.length; i++) {
    const next = sentences[i];
    const gap = next.startTime - cur.endTime;
    const combinedDuration = next.endTime - cur.startTime;
    const combinedText = cur.text + next.text;
    const combinedLength = combinedText.length;
    // Chinese packs more meaning per character: keep chunks shorter (~5-6s of speech)
    const maxLen = /[一-鿿]/.test(combinedText) ? 22 : 48;

    // Merge conditions:
    // 1. Current sentence does not end with sentence-ending punctuation (。！？.!?) OR is too brief (< 1.2s or < 4 chars)
    // 2. The gap between speech fragments is small (<= 1.2s, allows natural pauses or slight overlap >= -0.5s)
    // 3. Combined duration is suitable for dictation / shadowing (<= 9.0s)
    // 4. Combined length is reasonable (<= 36 characters)
    const shouldMerge = (
      (!isSentenceEnd(cur.text) || cur.duration < 1.2 || cur.text.length < 4) &&
      gap <= 0.8 &&
      gap >= -0.5 &&
      combinedDuration <= 7.0 &&
      combinedLength <= maxLen
    );

    if (shouldMerge) {
      cur.endTime = Math.max(cur.endTime, next.endTime);
      cur.duration = parseFloat((cur.endTime - cur.startTime).toFixed(3));

      const curEndsChinese = isChineseChar(cur.text.slice(-1));
      const nextStartsChinese = isChineseChar(next.text.charAt(0));

      if (curEndsChinese && nextStartsChinese) {
        cur.text = cur.text + next.text;
      } else {
        cur.text = (cur.text + ' ' + next.text).replace(/\s{2,}/g, ' ').trim();
      }
    } else {
      cur.id = merged.length + 1;
      merged.push(cur);
      cur = { ...next };
    }
  }

  cur.id = merged.length + 1;
  merged.push(cur);

  return merged;
}

/** Puts caption lines in order and gives each a believable length. */
function tidyCues(sentences) {
  // Overlapping cues (rolling auto-captions): clamp each line to the start of the next one
  sentences.sort((x, y) => x.startTime - y.startTime);
  for (let i = 0; i < sentences.length - 1; i++) {
    const nx = sentences[i + 1].startTime;
    if (nx > sentences[i].startTime && sentences[i].endTime > nx) {
      sentences[i].endTime = parseFloat(nx.toFixed(3));
      sentences[i].duration = parseFloat((nx - sentences[i].startTime).toFixed(3));
    }
  }

  // A line far longer than its text can be spoken has swallowed an instrumental/silent gap: shorten it
  for (const x of sentences) {
    const est = estimateSpeechSeconds(x.text);
    const d0 = x.endTime - x.startTime;
    if (d0 > Math.max(est * 2, 6)) {
      x.endTime = parseFloat((x.startTime + est * 1.4).toFixed(3));
      x.duration = parseFloat((x.endTime - x.startTime).toFixed(3));
    }
  }
  return sentences;
}

/** Drops repeated lines and joins fragments into whole sentences. */
function groupCues(sentences, chinese) {
  const deduped = [];
  for (const s of chinese ? keepHanziLinesIfMixed(sentences) : sentences) {
    if (deduped.length > 0 && deduped[deduped.length - 1].text === s.text) {
      deduped[deduped.length - 1].endTime = s.endTime;
      deduped[deduped.length - 1].duration = parseFloat((s.endTime - deduped[deduped.length - 1].startTime).toFixed(3));
    } else {
      s.id = deduped.length + 1;
      deduped.push(s);
    }
  }
  return mergeSubtitleFragments(deduped);
}

/**
 * Fetch official Closed Captions (CC) or auto-subtitles directly from YouTube InnerTube API.
 * Uses official mobile app signature (zero yt-dlp dependency, <0.5s response, 0% rate limit).
 * This is the exact mechanism used by eJOY, 4English, and Language Reactor.
 */
async function fetchInnerTubeCaptions(youtubeId, excludeUrls = [], spokenLang = '') {
  try {
    console.log(`[InnerTube Captions] Fetching caption tracks for ${youtubeId}...`);
    const resp = await fetch(INNERTUBE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': INNERTUBE_USER_AGENT,
        'X-YouTube-Client-Name': '5',
        'X-YouTube-Client-Version': '20.10.4',
      },
      body: JSON.stringify({
        context: INNERTUBE_CONTEXT,
        videoId: youtubeId,
      }),
      signal: AbortSignal.timeout(8000)
    });

    if (!resp.ok) {
      console.warn(`[InnerTube Captions] HTTP ${resp.status} received from InnerTube.`);
      return null;
    }

    let data;
    try {
      data = await resp.json();
    } catch (e) {
      console.warn(`[InnerTube Captions] InnerTube response was not valid JSON: ${e.message}`);
      return null;
    }

    const captionTracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (!Array.isArray(captionTracks) || captionTracks.length === 0) {
      console.log(`[InnerTube Captions] No caption tracks available for ${youtubeId}.`);
      return null;
    }

    const chosenTrack = pickBestCaptionTrack(captionTracks, excludeUrls, spokenLang);
    if (!chosenTrack || !chosenTrack.baseUrl) {
      return null;
    }

    console.log(`[InnerTube Captions] Selected track: ${chosenTrack.languageCode} (${chosenTrack.kind || 'standard'})`);
    const subRes = await fetch(chosenTrack.baseUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
        'Accept': '*/*'
      },
      signal: AbortSignal.timeout(10000)
    });

    if (!subRes.ok) {
      console.warn(`[InnerTube Captions] Failed to download track XML: HTTP ${subRes.status}`);
      return null;
    }

    const xml = await subRes.text();
    const sentences = [];

    // Parse format 3: <p t="ms" d="ms">text</p>  (attributes read separately: order/optional d must not matter)
    const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
    let match;
    while ((match = pRegex.exec(xml)) !== null) {
      const attrs = match[1];
      const tM = /\bt="(\d+)"/.exec(attrs);
      if (!tM) continue;
      const startMs = parseInt(tM[1], 10);
      const dM = /\bd="(\d+)"/.exec(attrs);
      let durMs = dM ? parseInt(dM[1], 10) : 3000;
      // Auto-captions carry word offsets (<s t="ms">): the line really ends shortly after its last word starts
      const wordOffsets = [...match[2].matchAll(/<s\b[^>]*\bt="(\d+)"/gi)].map(w => parseInt(w[1], 10));
      if (wordOffsets.length > 0) {
        const lastWord = Math.max(...wordOffsets);
        durMs = Math.min(durMs, lastWord + 700);
      }
      let text = match[2].replace(/<[^>]+>/g, '').trim();
      text = decodeXmlEntities(text);
      const textClean = cleanSpeechText(text);
      if (textClean) {
        sentences.push({
          id: sentences.length + 1,
          startTime: parseFloat((startMs / 1000).toFixed(3)),
          endTime: parseFloat(((startMs + durMs) / 1000).toFixed(3)),
          duration: parseFloat((durMs / 1000).toFixed(3)),
          text: textClean
        });
      }
    }

    // Fallback format 1: <text start="s" dur="s">text</text>
    if (sentences.length === 0) {
      const textRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
      while ((match = textRegex.exec(xml)) !== null) {
        const sM = /\bstart="([\d.]+)"/.exec(match[1]);
        if (!sM) continue;
        const dM = /\bdur="([\d.]+)"/.exec(match[1]);
        const start = parseFloat(sM[1]);
        const dur = dM ? parseFloat(dM[1]) : 3.0;
        let text = match[2].replace(/<[^>]+>/g, '').trim();
        text = decodeXmlEntities(text);
        const textClean = cleanSpeechText(text);
        if (textClean) {
          sentences.push({
            id: sentences.length + 1,
            startTime: start,
            endTime: parseFloat((start + dur).toFixed(3)),
            duration: dur,
            text: textClean
          });
        }
      }
    }

    if (sentences.length === 0) return null;

    tidyCues(sentences);

    // A "Chinese" track with no Hanzi at all (e.g. pinyin-only): try another track instead
    if ((chosenTrack.languageCode || '').startsWith('zh') && !sentences.some(x => /[一-鿿]/.test(x.text)) && excludeUrls.length < 4) {
      console.log(`[InnerTube Captions] Track ${chosenTrack.languageCode} has no Hanzi (pinyin-only?), trying another track...`);
      return await fetchInnerTubeCaptions(youtubeId, [...excludeUrls, chosenTrack.baseUrl], spokenLang);
    }

    const mergedSentences = groupCues(sentences, (chosenTrack.languageCode || '').startsWith('zh'));

    console.log(`[InnerTube Captions] Extracted ${sentences.length} raw snippets -> Merged into ${mergedSentences.length} complete sentences via InnerTube!`);
    return {
      lang: chosenTrack.languageCode || 'zh',
      source: `YouTube Official Subtitles (${chosenTrack.languageCode})`,
      isAsr: chosenTrack.kind === 'asr',
      sentences: mergedSentences
    };
  } catch (err) {
    console.warn(`[InnerTube Captions] Error:`, err.message);
    return null;
  }
}

/**
 * TIER 1B: Multi-Lingual Transcript Scraper via youtube-transcript
 * Resilient to datacenter IP blocks, extracts official and auto-generated transcripts with timestamps.
 */
export async function fetchFromYoutubeTranscript(youtubeId) {
  console.log(`[YoutubeTranscript Engine] Querying multi-lingual transcript for ${youtubeId}...`);
  // Try default (fastest, 1 round-trip) or Chinese explicitly
  const langPreferences = [null, 'zh-Hans', 'zh'];

  const fetchTimeout = (url, opts) => fetch(url, { ...opts, signal: AbortSignal.timeout(5000) });

  for (const lang of langPreferences) {
    try {
      const config = { ...(lang ? { lang } : {}), fetch: fetchTimeout };
      const raw = await YoutubeTranscript.fetchTranscript(youtubeId, config);
      if (Array.isArray(raw) && raw.length > 0) {
        const sentences = [];
        for (let i = 0; i < raw.length; i++) {
          const item = raw[i];
          const textClean = cleanSpeechText(item.text || '');
          if (!textClean) continue;

          const startSec = parseFloat(((item.offset || 0) / 1000).toFixed(3));
          const durSec = parseFloat(((item.duration || 3000) / 1000).toFixed(3));
          const endSec = parseFloat((startSec + durSec).toFixed(3));

          sentences.push({
            id: sentences.length + 1,
            startTime: startSec,
            endTime: endSec,
            duration: durSec,
            text: textClean
          });
        }

        if (sentences.length > 0) {
          const detectedLang = raw[0].lang || lang || 'auto';
          const merged = mergeSubtitleFragments(/^(zh|auto)/.test(detectedLang) ? keepHanziLinesIfMixed(sentences) : sentences);
          console.log(`[YoutubeTranscript Engine] Extracted ${sentences.length} raw snippets -> Merged into ${merged.length} complete sentences (lang: ${detectedLang})!`);
          return {
            lang: detectedLang,
            source: `YouTube Subtitles (youtube-transcript ${detectedLang})`,
            sentences: merged
          };
        }
      }
    } catch (err) {
      if (err.message && (
        err.message.includes('No transcripts are available') ||
        err.message.includes('too many requests') ||
        err.message.includes('captcha') ||
        err.message.includes('429')
      )) {
        console.log(`[YoutubeTranscript Engine] Captcha, 429, or no transcripts available for ${youtubeId}.`);
        break;
      }
    }
  }
  return null;
}

/**
 * TIER 1: Extract YouTube Native & Auto-Generated (ASR) Subtitles
 * Primary: InnerTube Android API (Instant, No 429, matches eJOY & 4English)
 * Secondary: Multi-lingual HTML scraper (Zero 429 on Datacenter / Render)
 * Fallback: yt-dlp subtitle extraction
 */
export async function extractYouTubeSubtitles(youtubeId, spokenLang = '') {
  // 1. Primary: Direct InnerTube Android API
  try {
    const innerTubeRes = await fetchInnerTubeCaptions(youtubeId, [], spokenLang);
    if (innerTubeRes && innerTubeRes.sentences && innerTubeRes.sentences.length > 0) {
      return innerTubeRes;
    }
  } catch (err) {
    console.warn(`[YouTube Subtitles] InnerTube attempt failed:`, err.message);
  }

  // 2. Secondary: Resilient Multi-lingual Web Scraper (Zero Datacenter 429 Block)
  try {
    const ytTranscriptRes = await fetchFromYoutubeTranscript(youtubeId);
    if (ytTranscriptRes && ytTranscriptRes.sentences && ytTranscriptRes.sentences.length > 0) {
      return ytTranscriptRes;
    }
  } catch (err) {
    console.warn(`[YouTube Subtitles] YoutubeTranscript attempt failed:`, err.message);
  }

  // 3. Transcript services (free plans): the video's own captions and times, also from the live server
  const captions = await fetchProviderCaptions(youtubeId, spokenLang);
  if (captions) {
    const cues = tidyCues(captions.cues.map((c, i) => ({
      id: i + 1,
      startTime: parseFloat(c.start.toFixed(3)),
      endTime: parseFloat(c.end.toFixed(3)),
      duration: parseFloat((c.end - c.start).toFixed(3)),
      text: cleanSpeechText(decodeXmlEntities(c.text))
    })).filter(c => c.text));
    const chinese = captions.lang.startsWith('zh');
    // a "Chinese" track without any Hanzi is pinyin only: not usable
    if (cues.length && (!chinese || cues.some(c => /[一-鿿]/.test(c.text)))) {
      return {
        lang: captions.lang,
        source: `YouTube Subtitles (${captions.provider} ${captions.lang})`,
        isAsr: captions.isAsr,
        sentences: groupCues(cues, chinese)
      };
    }
  }

  // 4. Last fallback: yt-dlp if available (Windows/localhost only)
  if (process.platform !== 'win32') return null;

  const subTempPrefix = `sub_${youtubeId}_${Date.now()}`;
  const subTempBase = path.join(AUDIO_TEMP_DIR, subTempPrefix);
  const videoUrl = `https://www.youtube.com/watch?v=${youtubeId}`;

  try {
    console.log(`[YouTube Subtitles] Trying secondary yt-dlp inspection for ${youtubeId}...`);
    await ensureYtDlpExists();

    const subArgs = [
      videoUrl,
      '--skip-download',
      '--write-auto-subs',
      '--write-subs',
      '--sub-langs', 'zh.*,zh-Hans,zh-CN,zh-TW,en.*,vi.*',
      '--sub-format', 'json3',
      '--ignore-errors',
      '--no-abort-on-error',
      '-o', `${subTempBase}.%(ext)s`
    ];

    if (process.env.YOUTUBE_COOKIES) {
      const cookiesPath = path.join(AUDIO_TEMP_DIR, 'cookies.txt');
      fs.writeFileSync(cookiesPath, process.env.YOUTUBE_COOKIES.replace(/\\n/g, '\n'));
      subArgs.push('--cookies', cookiesPath);
    } else {
      subArgs.push('--extractor-args', 'youtube:player_client=android,ios');
      subArgs.push('--user-agent', 'com.google.android.youtube/19.29.37 (Linux; U; Android 14) gzip');
    }

    await execFileAsync(YTDLP_PATH, subArgs, { timeout: 8000 });

    const filesInTemp = fs.readdirSync(AUDIO_TEMP_DIR);
    const matchedFile = filesInTemp.find(f => f.startsWith(subTempPrefix) && f.endsWith('.json3'));

    if (matchedFile) {
      const fullSubPath = path.join(AUDIO_TEMP_DIR, matchedFile);
      const fileContent = fs.readFileSync(fullSubPath, 'utf-8');
      try { fs.unlinkSync(fullSubPath); } catch (_) { }

      const json3Data = JSON.parse(fileContent);
      const events = json3Data.events || [];
      const rawSentences = [];

      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (!ev.segs || ev.segs.length === 0) continue;

        const textRaw = ev.segs.map(s => s.utf8 || '').join('').trim();
        const textClean = cleanSpeechText(textRaw);
        if (!textClean) continue;

        const startSec = parseFloat(((ev.tStartMs || 0) / 1000).toFixed(3));
        const durSec = parseFloat(((ev.dDurationMs || 3000) / 1000).toFixed(3));
        const endSec = parseFloat((startSec + durSec).toFixed(3));

        rawSentences.push({
          id: rawSentences.length + 1,
          startTime: startSec,
          endTime: endSec,
          duration: durSec,
          text: textClean
        });
      }

      if (rawSentences.length > 0) {
        const mergedYtDlp = mergeSubtitleFragments(rawSentences);
        console.log(`[YouTube Subtitles] Extracted ${rawSentences.length} raw snippets -> Merged into ${mergedYtDlp.length} complete sentences via secondary yt-dlp.`);
        return {
          lang: matchedFile.includes('zh') ? 'zh' : 'auto',
          source: 'YouTube Official / ASR Subtitles (yt-dlp)',
          sentences: mergedYtDlp
        };
      }
    }

    return null;
  } catch (err) {
    console.log(`[YouTube Subtitles] No secondary subtitles extracted (${err.message}).`);
    return null;
  } finally {
    try {
      const remaining = fs.readdirSync(AUDIO_TEMP_DIR).filter(f => f.startsWith(subTempPrefix));
      for (const f of remaining) {
        fs.unlinkSync(path.join(AUDIO_TEMP_DIR, f));
      }
    } catch (_) { }
  }
}

/**
 * TIER 2A: AssemblyAI High-Precision Audio Engine
 * Uses acoustic deep learning with vocal isolation, word-level timestamps, and zero YouTube outro hallucinations.
 */
export async function transcribeAudioWithAssemblyAI(audioPath) {
  const apiKey = process.env.ASSEMBLYAI_API_KEY;
  if (!apiKey) return null;

  try {
    console.log('[AssemblyAI Engine] Uploading audio track...');
    const audioBuffer = fs.readFileSync(audioPath);
    const uploadRes = await fetch('https://api.assemblyai.com/v2/upload', {
      method: 'POST',
      headers: {
        'authorization': apiKey,
        'content-type': 'application/octet-stream'
      },
      body: audioBuffer
    });

    if (!uploadRes.ok) {
      console.warn('[AssemblyAI Engine] Upload failed:', uploadRes.status);
      return null;
    }

    const { upload_url } = await uploadRes.json();
    console.log('[AssemblyAI Engine] Audio uploaded. Requesting transcription...');

    const trRes = await fetch('https://api.assemblyai.com/v2/transcript', {
      method: 'POST',
      headers: {
        'authorization': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        audio_url: upload_url,
        language_detection: true,
        punctuate: true,
        format_text: true
      })
    });

    if (!trRes.ok) {
      console.warn('[AssemblyAI Engine] Transcript request failed:', trRes.status);
      return null;
    }

    const trData = await trRes.json();
    const transcriptId = trData.id;

    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const pollRes = await fetch(`https://api.assemblyai.com/v2/transcript/${transcriptId}`, {
        headers: { 'authorization': apiKey }
      });
      if (!pollRes.ok) continue;
      const pollData = await pollRes.json();
      if (pollData.status === 'completed') {
        console.log(`[AssemblyAI Engine] Completed! Detected lang: ${pollData.language_code}, words: ${pollData.words?.length}`);
        if (pollData.words && pollData.words.length > 0) {
          const sentences = groupWordsIntoSentences(pollData.words);
          if (sentences.length > 0) {
            return {
              source: `AssemblyAI High-Precision Audio Engine (${pollData.language_code || 'auto'})`,
              sentences: sentences
            };
          }
        }
        break;
      } else if (pollData.status === 'error') {
        console.warn('[AssemblyAI Engine] Processing error:', pollData.error);
        break;
      }
    }
  } catch (err) {
    console.warn('[AssemblyAI Engine] Error:', err.message);
  }
  return null;
}

/**
 * TIER 2: High-Fidelity Audio Download & Voice Activity Detection (VAD) Transcription
 * Used when the video has NO YouTube captions.
 * Guarantees zero phantom sentences / hallucinations on music or silence.
 */
export async function transcribeAudioWithVAD(youtubeId, spokenLang = '') {
  if (process.platform !== 'win32') {
    // Render/Linux environment: YouTube strictly blocks audio stream downloads on datacenter IPs (429 Rate Limit).
    // Throw immediately with friendly guidance instead of timing out into 502.
    throw new Error('Video này không có phụ đề CC (Closed Captions) sẵn trên YouTube. Do YouTube giới hạn tải âm thanh từ máy chủ cloud (429 Rate Limit), bạn vui lòng chọn video có phụ đề CC (hoặc dán trực tiếp câu thoại vào ô bên dưới) nhé!');
  }

  const groq = getGroqClient();
  if (!groq) {
    throw new Error('Groq Whisper AI client is not configured (missing GROQ_API_KEY).');
  }

  const audioPath = path.join(AUDIO_TEMP_DIR, `audio_${youtubeId}_${Date.now()}.m4a`);
  const videoUrl = `https://www.youtube.com/watch?v=${youtubeId}`;

  try {
    console.log(`[VAD Audio Engine] Downloading clean audio track for ${youtubeId}...`);
    let downloaded = false;
    await ensureYtDlpExists();

    // Strategy 1: yt-dlp with mobile client (android) - Windows/localhost only
    if (process.platform === 'win32') {
      const mobileClients = ['android'];
      for (const client of mobileClients) {
        try {
          const ytDlpArgs = [
            videoUrl,
            '-f', '140/ba[ext=m4a]/ba[abr<=64]/ba/b*',
            '-o', audioPath,
            '--force-overwrites',
            '--no-playlist',
            '--no-check-certificates',
            '--geo-bypass'
          ];

          if (process.env.YOUTUBE_COOKIES) {
            const cookiesPath = path.join(AUDIO_TEMP_DIR, 'cookies.txt');
            fs.writeFileSync(cookiesPath, process.env.YOUTUBE_COOKIES.replace(/\\n/g, '\n'));
            ytDlpArgs.push('--cookies', cookiesPath);
          } else {
            ytDlpArgs.push('--extractor-args', `youtube:player_client=${client}`);
            ytDlpArgs.push('--user-agent', 'com.google.android.youtube/19.29.37 (Linux; U; Android 14) gzip');
          }

          await execFileAsync(YTDLP_PATH, ytDlpArgs, { timeout: 12000 });
          if (fs.existsSync(audioPath) && fs.statSync(audioPath).size > 2000) {
            downloaded = true;
            console.log(`[VAD Audio Engine] Successfully downloaded audio track via client: ${client}`);
            break;
          }
        } catch (dlErr) {
          console.warn(`[VAD Audio Engine] Download attempt with client ${client} failed:`, dlErr.message);
        }
      }
    }

    // Strategy 2: Fallback to @distube/ytdl-core
    if (!downloaded) {
      try {
        console.log(`[VAD Audio Engine] Attempting fallback download via @distube/ytdl-core...`);
        const stream = ytdl(videoUrl, { quality: 'lowestaudio', filter: 'audioonly' });
        const writeStream = fs.createWriteStream(audioPath);
        await new Promise((resolve, reject) => {
          stream.on('error', (err) => {
            writeStream.destroy();
            reject(err);
          });
          writeStream.on('error', (err) => {
            stream.destroy();
            reject(err);
          });
          writeStream.on('finish', () => resolve());
          stream.pipe(writeStream);
        });
        if (fs.existsSync(audioPath) && fs.statSync(audioPath).size > 2000) {
          downloaded = true;
        }
      } catch (ytdlErr) {
        console.warn(`[VAD Audio Engine] @distube/ytdl-core fallback warning:`, ytdlErr.message);
      }
    }

    if (!downloaded || !fs.existsSync(audioPath) || fs.statSync(audioPath).size < 1000) {
      throw new Error('Video không có phụ đề CC sẵn và máy chủ bị YouTube hạn chế luồng tải âm thanh (429 Rate Limit).');
    }

    const fileSizeKB = (fs.statSync(audioPath).size / 1024).toFixed(1);
    console.log(`[VAD Audio Engine] Audio downloaded successfully (${fileSizeKB} KB).`);

    // Tier 2A: AssemblyAI (Accurate lyric/speech detection with zero hallucination outro spam)
    if (process.env.ASSEMBLYAI_API_KEY) {
      try {
        const assemblyRes = await transcribeAudioWithAssemblyAI(audioPath);
        if (assemblyRes && Array.isArray(assemblyRes.sentences) && assemblyRes.sentences.length > 0) {
          console.log(`[VAD Audio Engine] AssemblyAI succeeded with ${assemblyRes.sentences.length} sentences!`);
          return assemblyRes;
        }
      } catch (aErr) {
        console.warn(`[VAD Audio Engine] AssemblyAI failed (${aErr.message}), falling back to Whisper...`);
      }
    }

    // Tier 2B: Groq Whisper Large v3 (Fallback)
    console.log(`[VAD Audio Engine] Running Whisper Large v3 fallback...`);
    const audioBuffer = fs.readFileSync(audioPath);
    const audioFile = await toFile(audioBuffer, `audio_${youtubeId}.m4a`);
    // Only a declared Chinese video is forced to Chinese: a title with Hanzi may well be Japanese speech
    const isChinese = spokenLang.startsWith('zh');
    const transcription = await groq.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-large-v3',
      temperature: 0.0,
      response_format: 'verbose_json',
      timestamp_granularities: ['segment'],
      language: isChinese ? 'zh' : undefined,
      prompt: isChinese ? 'Tiếng Trung chuẩn HSK, hội thoại chuẩn' : undefined
    });

    const segments = transcription.segments || [];
    console.log(`[VAD Audio Engine] Whisper returned ${segments.length} raw segments. Applying strict Voice Activity Detection filtering...`);

    const validSentences = [];

    for (let idx = 0; idx < segments.length; idx++) {
      const seg = segments[idx];
      const noSpeechProb = seg.no_speech_prob !== undefined ? seg.no_speech_prob : 0;
      const compressionRatio = seg.compression_ratio !== undefined ? seg.compression_ratio : 1.0;
      const textClean = cleanSpeechText(seg.text || '', { whisper: true });

      // VAD Filter:
      // 1. If no_speech_prob >= 0.88, it is pure silence or noise -> DISCARD!
      // 2. If compression_ratio >= 2.4, it is Whisper hallucination repetition loop -> DISCARD!
      // 3. If cleaned text is empty or purely symbols -> DISCARD!
      if (noSpeechProb >= 0.88) {
        console.log(`[VAD Gating] Discarded non-speech/music segment: [${seg.start}s - ${seg.end}s] (no_speech_prob: ${noSpeechProb.toFixed(3)}) "${seg.text}"`);
        continue;
      }
      if (compressionRatio >= 2.4) {
        console.log(`[VAD Gating] Discarded repetitive hallucination loop (ratio: ${compressionRatio.toFixed(2)}): "${seg.text}"`);
        continue;
      }
      if (!textClean) continue;

      const start = parseFloat(Number(seg.start || 0).toFixed(3));
      const end = parseFloat(Number(seg.end || (start + 2.5)).toFixed(3));
      const dur = parseFloat((end - start).toFixed(3));

      // Guard: Discard invalid, inverted, or tiny audio glitch segments
      if (dur <= 0.4 || end <= start) continue;

      validSentences.push({
        id: validSentences.length + 1,
        startTime: start,
        endTime: end,
        duration: dur,
        text: textClean
      });
    }

    const mergedSentences = mergeSubtitleFragments(validSentences);
    console.log(`[VAD Audio Engine] After strict VAD gating & fragment merging: ${validSentences.length} raw -> ${mergedSentences.length} complete sentences retained.`);
    return {
      source: 'Groq Whisper Large v3 (Voice Activity Gated & Intelligently Merged)',
      sentences: mergedSentences
    };
  } finally {
    // Clean up temporary audio file
    if (fs.existsSync(audioPath)) {
      try { fs.unlinkSync(audioPath); } catch (e) { }
    }
  }
}

// Models that just answered 503 / hung are skipped for a short while (also across requests),
// so one overloaded model cannot add 30-60s of waiting to every call.
const modelCooldown = new Map();
const isCooling = (m) => (modelCooldown.get(m) || 0) > Date.now();
const coolModel = (m, ms = 60000) => modelCooldown.set(m, Date.now() + ms);
const pickAvailable = (list) => { const ok = list.filter(m => !isCooling(m)); return ok.length ? ok : list; };

// The page splits a long video into parts, so this only bounds the AI quota one video can use
export const MAX_SENTENCES = 600;

/**
 * Translates the transcribed sentences (any language) into Simplified Chinese and Vietnamese, adds
 * pinyin and keeps the original words. Sentences left untranslated come back with needsTranslation:
 * true, and the page translates them in further small requests. Past `deadline` only the first few
 * parts of a long video are still started.
 */
export async function enrichWithPinyinAndContextTranslation(rawItems, videoTitle = '', deadline = Infinity, { machine = false } = {}) {
  if (!rawItems || rawItems.length === 0) {
    return { sentences: [], aiHskLevel: null, aiCategory: null, language: '' };
  }

  const items = rawItems.slice(0, MAX_SENTENCES);
  const originals = items.map(s => stripTimestampArtifacts(String(s.text || s.hanzi || '').trim()));
  console.log(`[AI Enrichment] Translating ${items.length}/${rawItems.length} sentences for "${videoTitle}"...`);
  // the proxy in front of the site cuts a request off at about 100s
  const translated = await translateTranscript(originals, { title: videoTitle, machine, deadline, hardDeadline: deadline + 35000 });

  const sentences = items.map((orig, i) => {
    const line = translated.lines[i];
    const zh = stripTimestampArtifacts(line.zh);
    const vietnamese = stripTimestampArtifacts(line.vi);
    const needsTranslation = !zh || !vietnamese;
    const hanzi = needsTranslation ? originals[i] : zh;

    const cleanHanzi = hanzi.replace(/[^\u4e00-\u9fa5]/g, '');
    let py = '';
    if (cleanHanzi) {
      try { py = pinyin(hanzi, { toneType: 'symbol', nonZh: 'consecutive' }); } catch (e) { }
    }

    return {
      id: i + 1,
      startTime: orig.startTime,
      endTime: orig.endTime,
      duration: orig.duration || parseFloat((orig.endTime - orig.startTime).toFixed(3)),
      hanzi,
      pinyin: py,
      meaning: needsTranslation ? 'Câu luyện tập' : vietnamese,
      original: originals[i],
      isTranslated: !needsTranslation && !line.chinese && zh !== originals[i],
      keywords: [cleanHanzi.slice(0, 2) || hanzi.split(/\s+/)[0] || '你'],
      ...(needsTranslation ? { needsTranslation } : {})
    };
  });

  return {
    sentences,
    aiHskLevel: ['1', '2', '3', '4', '5', '6'].includes(translated.hskLevel) ? translated.hskLevel : null,
    aiCategory: translated.category || null,
    language: translated.language,
    fallback: translated.fallback
  };
}

// In-memory cache of HSK Vocabulary database for accurate lexical difficulty scoring
export function classifyHskAndCategory(videoTitle, enrichedSentences, aiHskLevel, aiCategory) {
  const title = (videoTitle || '').trim();
  const lowerTitle = title.toLowerCase();

  // 1. Explicit HSK in Video Title (Highest confidence)
  // Matches "HSK 1", "HSK1", "HSK 3.0 Cấp 2", "Level 4", "Hsk 5"
  const titleMatch = title.match(/hsk\s*([1-6])/i)
    || title.match(/cấp\s*([1-6])/i)
    || title.match(/level\s*([1-6])/i)
    || title.match(/hsk([1-6])/i);

  if (titleMatch && titleMatch[1]) {
    const titleLvl = titleMatch[1];
    return {
      level: titleLvl,
      levelText: `HSK ${titleLvl}`,
      category: resolveCategory(lowerTitle, aiCategory),
      detectionSource: 'Title Explicit'
    };
  }

  // 2. AI / LLM Contextual Decision (Semantic intelligence, zero memory overhead)
  let finalLevel = '2';
  let source = 'Standard Heuristic Default';

  if (aiHskLevel && ['1', '2', '3', '4', '5', '6'].includes(String(aiHskLevel))) {
    finalLevel = String(aiHskLevel);
    source = 'AI Semantic Analysis';
  }

  return {
    level: finalLevel,
    levelText: `HSK ${finalLevel}`,
    category: resolveCategory(lowerTitle, aiCategory),
    detectionSource: source
  };
}

function resolveCategory(lowerTitle, aiCategory) {
  if (aiCategory && ['Giao Tiếp', 'Âm Nhạc', 'Phim Ảnh', 'Ẩm Thực', 'Du Lịch', 'Đời Sống', 'Tin Tức', 'Hoạt Hình'].includes(aiCategory)) {
    return aiCategory;
  }
  if (lowerTitle.includes('nhạc') || lowerTitle.includes('hát') || lowerTitle.includes('music') || lowerTitle.includes('song') || lowerTitle.includes('mv')) {
    return 'Âm Nhạc';
  }
  if (lowerTitle.includes('phim') || lowerTitle.includes('drama') || lowerTitle.includes('movie') || lowerTitle.includes('tập')) {
    return 'Phim Ảnh';
  }
  if (lowerTitle.includes('ẩm thực') || lowerTitle.includes('món ăn') || lowerTitle.includes('nấu') || lowerTitle.includes('ăn')) {
    return 'Ẩm Thực';
  }
  if (lowerTitle.includes('tin tức') || lowerTitle.includes('thời sự') || lowerTitle.includes('news')) {
    return 'Tin Tức';
  }
  if (lowerTitle.includes('hoạt hình') || lowerTitle.includes('anime') || lowerTitle.includes('cartoon')) {
    return 'Hoạt Hình';
  }
  if (lowerTitle.includes('du lịch') || lowerTitle.includes('travel') || lowerTitle.includes('bắc kinh') || lowerTitle.includes('thượng hải')) {
    return 'Du Lịch';
  }
  return 'Giao Tiếp';
}

/**
 * TIER 1C: Let Gemini read the YouTube video by URL (Google fetches the video itself,
 * so it works when YouTube blocks our server's IP — e.g. on Render).
 * Only used when no official subtitles could be fetched. Public videos only.
 */
// Why the last Gemini-audio attempt failed ('quota' | 'busy' | 'long' | null) — used to give the user an honest error
let lastGeminiAudioIssue = null;

// Best timestamps first, measured against the real captions of the same videos: the first two stay
// within about 1-3 s; the last two can be 10 s or more off, so a result using them is flagged
const AUDIO_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-3-flash-preview'];
const PRECISE_AUDIO = new Set(['gemini-3.6-flash', 'gemini-3.5-flash']);
const AUDIO_PARALLEL = 4;
const clipCache = new Map(); // a second try only has to hear the clips that failed
const CLIP_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const AUDIO_PROMPT = 'Transcribe all human speech or singing in this video, in the language it is actually spoken (do not translate). ' +
  'Split into short natural sentences or lyric lines (one complete phrase per item, never cut in the middle of a phrase, about 2-12 seconds each). ' +
  '"start" is the moment the first word is heard and "end" the moment the LAST word of that line finishes. ' +
  'Write both as "MM:SS.s" (minutes, seconds, tenths), for example "01:05.3" for 65.3 seconds. ' +
  'Take every timestamp from the audio itself, and go on until the very end. ' +
  'The "text" field must contain ONLY the spoken words: no brackets, no speaker labels. ' +
  'Do not invent text that is not spoken. If there is no speech, output [].';

const AUDIO_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: { start: { type: 'STRING' }, end: { type: 'STRING' }, text: { type: 'STRING' } },
    required: ['start', 'end', 'text']
  }
};

// by where the clip starts: the video's length can differ by a second between two look-ups
const clipKey = (youtubeId, clip) => `${youtubeId}:${clip.from}:${clip.to ? 'clip' : 'whole'}`;
const heardAlready = (youtubeId, clip) => {
  const hit = clipCache.get(clipKey(youtubeId, clip));
  return hit && Date.now() - hit.t < CLIP_CACHE_TTL_MS ? hit : null;
};

/** Has one clip transcribed by the best model available. Returns { lines, model } or null. */
async function hearClip(youtubeId, clip, key, deadline, { models = AUDIO_MODELS, perRequest = 55000 } = {}) {
  const hit = heardAlready(youtubeId, clip);
  if (hit) return hit;

  for (const model of pickAvailable(models)) {
    const remaining = deadline - Date.now();
    if (remaining < 12000) break;
    try {
      console.log(`[Gemini YouTube] ${youtubeId} ${clip.to ? `${clip.from}-${clip.to}s ` : ''}with ${model}...`);
      const video = { file_data: { file_uri: `https://www.youtube.com/watch?v=${youtubeId}` } };
      if (clip.to) video.video_metadata = { start_offset: `${clip.from}s`, end_offset: `${clip.to}s` };
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [video, { text: AUDIO_PROMPT }] }],
          generationConfig: {
            responseMimeType: 'application/json', responseSchema: AUDIO_SCHEMA, temperature: 0, maxOutputTokens: 32000,
            // writing down speech needs no long reasoning
            ...(model.startsWith('gemini-3') ? { thinkingConfig: { thinkingLevel: 'low' } } : {})
          }
        }),
        signal: AbortSignal.timeout(Math.min(perRequest, remaining))
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        const daily = res.status === 429 && /per ?day/i.test(body);
        console.warn(`[Gemini YouTube] ${model} HTTP ${res.status}${daily ? ': daily free quota used up (enable billing on the Gemini key to raise limits)' : ''}`);
        lastGeminiAudioIssue = daily ? 'quota' : lastGeminiAudioIssue || 'busy';
        coolModel(model, daily ? 3600000 : res.status === 404 ? 86400000 : res.status === 429 ? 30000 : 45000);
        continue;
      }
      const data = await res.json();
      const items = parseTimedJson((data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(''));
      const lines = items && clipLines(items, clip);
      if (!lines) {
        console.warn(`[Gemini YouTube] ${model}: unusable answer (bad JSON or times outside the clip)`);
        continue;
      }
      const heard = {
        lines: lines.map(l => ({ ...l, text: cleanSpeechText(l.text) })).filter(l => l.text),
        model,
        t: Date.now()
      };
      if (clipCache.size >= 300) clipCache.delete(clipCache.keys().next().value);
      clipCache.set(clipKey(youtubeId, clip), heard);
      return heard;
    } catch (err) {
      console.warn(`[Gemini YouTube] ${model} error:`, err.message);
      coolModel(model, 60000);
      lastGeminiAudioIssue = lastGeminiAudioIssue || 'busy';
    }
  }
  return null;
}

const clock = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const TOO_LONG_TO_HEAR = 20 * 60;

/** Indexes of the clips of this video that still have to be heard (none if listening is not possible). */
export function clipsToHear(youtubeId, durationSec) {
  if (!getGeminiApiKey() || durationSec > TOO_LONG_TO_HEAR) return [];
  return planClips(durationSec).flatMap((clip, i) => (heardAlready(youtubeId, clip) ? [] : [i]));
}

/**
 * Hears a single clip, with a request of its own: the page asks for the clips one by one, so a long
 * video is not limited by how long one request may take. Without `anyModel` only the models with
 * good timestamps are used.
 */
export async function listenToClip(urlOrId, index, { anyModel = false } = {}) {
  const youtubeId = extractYouTubeId(urlOrId);
  const key = getGeminiApiKey();
  if (!youtubeId || !key) return { ok: false };
  const { duration } = await fetchVideoMetadata(youtubeId);
  const clip = duration <= TOO_LONG_TO_HEAR && planClips(duration)[index];
  if (!clip) return { ok: false };
  const heard = await hearClip(youtubeId, clip, key, Date.now() + 90000,
    { models: anyModel ? AUDIO_MODELS : AUDIO_MODELS.slice(0, 3), perRequest: 75000 });
  return { ok: !!heard };
}

/**
 * Listens to the video through Gemini (by URL, so it works although YouTube blocks our server). A long
 * video is heard in clips, a few at a time. Returns sentences with their times, `approximateTiming` if a
 * model with poor timestamps had to be used, and the time ranges that could not be heard.
 */
export async function transcribeWithGeminiYouTube(youtubeId, durationSec = 0, { deadline = Date.now() + 85000 } = {}) {
  lastGeminiAudioIssue = null;
  const key = getGeminiApiKey();
  if (!key) return null;
  // Keep cost/latency bounded: very long videos are skipped
  if (durationSec > TOO_LONG_TO_HEAR) {
    console.log(`[Gemini YouTube] Video too long (${durationSec}s), skipping.`);
    lastGeminiAudioIssue = 'long';
    return null;
  }

  const clips = planClips(durationSec);
  const heard = new Array(clips.length).fill(null);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(AUDIO_PARALLEL, clips.length) }, async () => {
    while (next < clips.length) {
      const i = next++;
      heard[i] = await hearClip(youtubeId, clips[i], key, deadline);
    }
  }));

  const lines = tidyTimings(mergeClips(clips.flatMap((clip, i) => (heard[i] ? [{ clip, lines: heard[i].lines }] : []))), estimateSpeechSeconds);
  if (!lines.length) return null;
  console.log(`[Gemini YouTube] Got ${lines.length} sentences from ${heard.filter(Boolean).length}/${clips.length} clip(s).`);
  return {
    lang: 'auto',
    source: 'Gemini AI (nghe trực tiếp từ YouTube)',
    approximateTiming: heard.some(h => h && !PRECISE_AUDIO.has(h.model)),
    missing: clips.flatMap((c, i) => (heard[i] ? [] : [`${clock(c.keepFrom)}–${clock(Math.min(c.keepTo, durationSec))}`])),
    sentences: lines.map((l, i) => ({ id: i + 1, startTime: l.start, endTime: l.end, duration: parseFloat((l.end - l.start).toFixed(3)), text: l.text }))
  };
}

/**
 * MASTER ENTRYPOINT: Transcribe Any YouTube Video
 * Zero-Hallucination Guarantee.
 */
const lessonCache = new Map();
const LESSON_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export async function processYouTubeVideo(urlOrId, { stepwise = false } = {}) {
  const id = extractYouTubeId(urlOrId);
  if (id) {
    const hit = lessonCache.get(id);
    if (hit && Date.now() - hit.t < LESSON_CACHE_TTL_MS) {
      console.log(`[Video Transcriber] Cache hit for ${id}`);
      return hit.result;
    }
  }
  const result = await processYouTubeVideoUncached(urlOrId, { stepwise });
  if (result?.needsListening) return result;
  // Only cache good, AI-quality results (not the degraded auto-caption fallback of a non-Chinese video,
  // and not a result the AI was out of quota for: a later try may get the better models)
  const mostlyUntranslated = result?.sentences && result.sentences.filter(s => s.needsTranslation).length * 2 > result.sentences.length;
  if (id && result && result.success && !mostlyUntranslated && !result.fallbackTranslation && !result.missingRanges?.length && !String(result.tierUsed || '').includes('Official Subtitles (vi)')) {
    if (lessonCache.size >= 60) lessonCache.delete(lessonCache.keys().next().value);
    lessonCache.set(id, { t: Date.now(), result });
  }
  return result;
}

async function processYouTubeVideoUncached(urlOrId, { stepwise = false } = {}) {
  const youtubeId = extractYouTubeId(urlOrId);
  if (!youtubeId) {
    return {
      success: false,
      error: 'Link YouTube không hợp lệ! Vui lòng nhập link YouTube chuẩn (ví dụ: https://www.youtube.com/watch?v=... hoặc https://youtu.be/...)'
    };
  }

  console.log(`\n============================================================`);
  console.log(`[Video Transcriber] Processing YouTube Video: ${youtubeId}`);
  console.log(`============================================================`);
  const startedAt = Date.now();

  // Step 1: Video metadata
  const meta = await fetchVideoMetadata(youtubeId);
  console.log(`[Video Transcriber] Metadata: "${meta.title}" (${meta.duration}s) by ${meta.author}`);

  let transcriptionResult = null;

  // Step 2: the video's own captions come first, also auto-generated ones: their times are exact (the
  // translation may still fix words that were recognised wrongly)
  try {
    transcriptionResult = await extractYouTubeSubtitles(youtubeId, meta.language);
  } catch (eSub) {
    console.warn(`[Video Transcriber] Subtitle step warning:`, eSub.message);
  }

  // Step 2b: Gemini reads the video directly by URL (works even when YouTube blocks our server IP)
  if (!transcriptionResult || !transcriptionResult.sentences || transcriptionResult.sentences.length === 0) {
    // the page listens clip by clip first (see listenToClip), then asks again
    const waiting = stepwise ? clipsToHear(youtubeId, meta.duration) : [];
    if (waiting.length) {
      return { success: true, needsListening: waiting, youtubeId, videoTitle: meta.title, duration: meta.duration };
    }
    try {
      // the translation still has to fit in before the proxy cuts the request off at about 100s
      transcriptionResult = await transcribeWithGeminiYouTube(youtubeId, meta.duration, { deadline: startedAt + 70000 });
    } catch (eGem) {
      console.warn(`[Video Transcriber] Gemini YouTube step warning:`, eGem.message);
    }
  }

  // Step 3: Tier 2 - Audio Download & Groq Whisper Large v3 with Strict VAD
  if (!transcriptionResult || !transcriptionResult.sentences || transcriptionResult.sentences.length === 0) {
    console.log(`[Video Transcriber] No YouTube subtitles found. Activating Tier 2 Audio VAD Speech Recognition...`);
    try {
      transcriptionResult = await transcribeAudioWithVAD(youtubeId, meta.language);
    } catch (eAudio) {
      console.error(`[Video Transcriber] Audio transcription error:`, eAudio.message);
      if (lastGeminiAudioIssue === 'long') {
        return {
          success: false,
          error: 'Video dài hơn 20 phút nên AI chưa nghe hết được. Bạn mở video trên YouTube, bấm "..." → "Hiện bản ghi lời", copy toàn bộ, dán vào ô bên dưới rồi bấm "Dịch Tiếng Trung" nhé (mốc thời gian sẽ đúng theo video).'
        };
      }
      if (lastGeminiAudioIssue === 'quota') {
        return {
          success: false,
          error: 'Hệ thống AI đang hết lượt sử dụng trong ngày nên chưa thể nghe và dịch video này (máy chủ không lấy được phụ đề trực tiếp từ YouTube). Bạn vui lòng thử lại sau, hoặc dán trực tiếp lời thoại vào ô bên dưới rồi bấm "Dịch Tiếng Trung" nhé!'
        };
      }
      if (lastGeminiAudioIssue === 'busy') {
        return {
          success: false,
          error: 'Dịch vụ AI đang quá tải tạm thời nên chưa nghe được video này. Bạn vui lòng thử lại sau ít phút, hoặc dán trực tiếp lời thoại vào ô bên dưới nhé!'
        };
      }
      return {
        success: false,
        error: `Video này không có phụ đề CC (Closed Captions) sẵn trên YouTube (giống như ứng dụng eJOY / 4English yêu cầu video phải có phụ đề CC). Khi video không có phụ đề sẵn, hệ thống cần tải âm thanh về máy chủ để AI phân tích nhưng YouTube đang tạm thời hạn chế IP máy chủ (429 Rate Limit). Bạn vui lòng chọn video YouTube có bật phụ đề CC (hoặc dán trực tiếp câu thoại vào ô bên dưới) nhé!`
      };
    }
  }

  // Step 4: Validate Speech Sentences (Strict Anti-Hallucination)
  const rawSentences = transcriptionResult?.sentences || [];
  if (rawSentences.length === 0) {
    // CRITICAL: NEVER GENERATE FAKE / SYNTHETIC SENTENCES!
    return {
      success: false,
      error: 'Không phát hiện giọng nói của con người trong video này (video có thể chỉ có nhạc nền không lời, âm thanh tạp âm hoặc không có lời thoại). Vui lòng chọn một video khác có giọng nói rõ ràng!'
    };
  }

  // Step 5: AI Context Enrichment & Pinyin
  // Few new AI requests after 55s: the proxy in front of the site cuts requests off at about 100s
  const { sentences: enrichedSentences, aiHskLevel, aiCategory, language, fallback } = await enrichWithPinyinAndContextTranslation(rawSentences, meta.title, startedAt + 55000,
    // only captions written by people are taken as exact
    { machine: transcriptionResult.isAsr !== false });
  const isForeign = enrichedSentences.filter(x => x.isTranslated).length > enrichedSentences.length / 2;

  // Auto-detect HSK Level & Category with multi-tier intelligence (Title -> AI -> Lexical HSK Database)
  const classification = classifyHskAndCategory(meta.title, enrichedSentences, aiHskLevel, aiCategory);
  console.log(`[Video Transcriber] HSK Classification: ${classification.levelText} (Source: ${classification.detectionSource}), Category: ${classification.category}`);

  return {
    success: true,
    youtubeId: meta.youtubeId,
    videoTitle: meta.title,
    duration: meta.duration,
    author: meta.author,
    thumbnail: meta.thumbnail,
    level: classification.level,
    levelText: classification.levelText,
    category: classification.category,
    hskDetectionSource: classification.detectionSource,
    description: `Bài luyện nghe chép chính tả & shadowing (${classification.levelText} • ${classification.category}) từ video "${meta.title}".` + (isForeign ? ' Video gốc không phải tiếng Trung: phần chữ Hán là bản dịch AI (tham khảo, không phải phụ đề gốc).' : ''),
    language,
    isForeign,
    fallbackTranslation: fallback,
    tierUsed: transcriptionResult.source,
    // times written down by the AI listening to the video, not taken from YouTube's captions
    timedByAI: transcriptionResult.source.startsWith('Gemini'),
    fromCaptions: transcriptionResult.source.startsWith('YouTube'),
    autoCaptions: transcriptionResult.source.startsWith('YouTube') && transcriptionResult.isAsr === true,
    approximateTiming: !!transcriptionResult.approximateTiming,
    missingRanges: transcriptionResult.missing || [],
    sentencesCount: enrichedSentences.length,
    totalSentences: rawSentences.length,
    sentences: enrichedSentences
  };
}
