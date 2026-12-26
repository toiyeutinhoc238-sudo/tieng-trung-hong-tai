// Real YouTube captions through transcript services, for the live server, which YouTube refuses to give
// them. Each service has a free plan that takes no payment card and is used only when its key is set.

const watchUrl = id => `https://www.youtube.com/watch?v=${id}`;
const APIFY_RUN = 'https://api.apify.com/v2/actors/supreme_coder~youtube-transcript-scraper/run-sync-get-dataset-items';
const SUPADATA = 'https://api.supadata.ai/v1/transcript';

const found = new Map(); // youtubeId → { until, captions }, so that one import asks (and pays credit) only once
const KEEP_MS = 6 * 60 * 60 * 1000;
const KEEP_NONE_MS = 60 * 60 * 1000;
const KEEP_FAILED_MS = 10 * 60 * 1000; // the import's second request must not wait for a hanging service again

function keep(youtubeId, captions, ms) {
  if (found.size >= 200) found.delete(found.keys().next().value);
  found.set(youtubeId, { until: Date.now() + ms, captions });
}

const baseOf = code => String(code || '').split('-')[0].toLowerCase();

/** Caption languages to ask for, best first: Chinese, then what is spoken, then the common ones. */
export function captionLanguages(spoken = '') {
  const heard = baseOf(spoken) && baseOf(spoken) !== 'zh' ? [spoken, baseOf(spoken)] : [];
  return [...new Set(['zh-Hans', 'zh-CN', 'zh', ...heard, 'zh-Hant', 'zh-TW', 'en', 'en-US', 'en-GB',
    'ja', 'ko', 'vi', 'th', 'fr', 'de', 'es', 'ru', 'id', 'pt', 'it', 'hi', 'ar', 'ms'])];
}

// [{ start, end, text }] in seconds, whatever unit the service used (no caption line lasts 100 seconds)
function toCues(list, startField, durationField) {
  const rows = (Array.isArray(list) ? list : [])
    .map(s => ({ start: Number(s?.[startField]), duration: Number(s?.[durationField]) || 0, text: String(s?.text || '') }))
    .filter(s => s.start >= 0 && s.text.trim());
  if (!rows.length) return [];
  const lengths = rows.map(s => s.duration).sort((a, b) => a - b);
  const unit = lengths[lengths.length >> 1] > 100 ? 1000 : 1;
  return rows.map(s => ({
    start: s.start / unit,
    end: (s.start + s.duration) / unit > s.start / unit ? (s.start + s.duration) / unit : s.start / unit + 3,
    text: s.text
  }));
}

// Each asker returns captions, null ("this video has none") or undefined (not set up); it throws when
// the service itself failed.
async function fromApify(youtubeId, spoken) {
  const token = process.env.APIFY_TOKEN;
  if (!token) return undefined;
  // the cost cap keeps one video far below the free monthly credit whatever happens
  const res = await fetch(`${APIFY_RUN}?timeout=40&maxTotalChargeUsd=0.05`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ urls: [{ url: watchUrl(youtubeId) }], languages: captionLanguages(spoken), outputFormat: 'json' }),
    signal: AbortSignal.timeout(45000)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
  const items = await res.json();
  const item = (Array.isArray(items) ? items : []).find(i => i?.transcript?.length);
  if (!item) {
    const answer = JSON.stringify(items ?? null).slice(0, 300);
    // "no captions" is an answer; a block or an empty run is not
    if (/TranscriptNotFound|TranscriptsDisabled|NoTranscript/i.test(answer)) return null;
    throw new Error(`no transcript in the answer: ${answer}`);
  }
  return { cues: toCues(item.transcript, 'start', 'duration'), lang: item.languageCode || '', isAsr: item.isGenerated !== false };
}

async function fromSupadata(youtubeId, spoken) {
  const key = process.env.SUPADATA_API_KEY;
  if (!key) return undefined;
  const url = new URL(SUPADATA);
  url.searchParams.set('url', watchUrl(youtubeId));
  url.searchParams.set('lang', baseOf(spoken) || 'zh'); // another language comes back if this one is missing
  url.searchParams.set('mode', 'native');              // existing captions only, not their AI transcription
  const deadline = Date.now() + 20000;
  const get = async address => {
    const res = await fetch(address, { headers: { 'x-api-key': key }, signal: AbortSignal.timeout(Math.max(3000, deadline - Date.now())) });
    if (res.status === 206) return null; // no transcript for this video
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };
  let data = await get(url);
  // long videos are prepared in the background
  while (data?.jobId && !data.content && Date.now() < deadline - 2000) {
    await new Promise(r => setTimeout(r, 1500));
    const job = await get(`${SUPADATA}/${data.jobId}`);
    if (job?.status === 'failed') throw new Error('the transcript job failed');
    if (!job || job.content) data = job;
  }
  if (!data) return null;
  if (!Array.isArray(data.content)) throw new Error('no transcript in the answer');
  // the service does not say whether people or YouTube wrote the captions
  return { cues: toCues(data.content, 'offset', 'duration'), lang: data.lang || '', isAsr: undefined };
}

/**
 * The video's own captions, { cues, lang, isAsr, provider }, or null. A service that fails (no credit
 * left, blocked, down) passes the video on to the next one.
 */
export async function fetchProviderCaptions(youtubeId, spoken = '') {
  const hit = found.get(youtubeId);
  if (hit && Date.now() < hit.until) return hit.captions;
  let failed = false;
  for (const [provider, ask] of [['Apify', fromApify], ['Supadata', fromSupadata]]) {
    try {
      const got = await ask(youtubeId, spoken);
      if (got === undefined) continue;
      const captions = got?.cues.length ? { ...got, provider } : null;
      keep(youtubeId, captions, captions ? KEEP_MS : KEEP_NONE_MS);
      console.log(`[Captions] ${provider}: ${captions ? `${captions.cues.length} lines (${captions.lang})` : 'this video has no captions'}`);
      return captions;
    } catch (err) {
      failed = true;
      console.warn(`[Captions] ${provider} failed: ${err.message}`);
    }
  }
  if (failed) keep(youtubeId, null, KEEP_FAILED_MS);
  return null;
}
