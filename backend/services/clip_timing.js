// Timing rules for the lines Gemini hears in a video. Asked for plain seconds, the models compute the
// numbers badly and slide further the longer the audio is (11 s off after 10 minutes in our tests), so
// times are asked as MM:SS.s and a long video is heard in short clips.

export const CLIP_SECONDS = 180;
const OVERLAP = 8;     // each clip also hears this much of its neighbours, so no sentence is cut in two
const SHORT_TAIL = 45; // a shorter last piece stays with the clip before it

/** "01:05.3", "1:02:03" or 65.3 → seconds; NaN for anything else. */
export function parseTimestamp(value) {
  if (typeof value === 'number') return value;
  const parts = String(value ?? '').trim().replace(',', '.').split(':');
  if (parts.length > 3 || !parts.every(p => /^\d+(\.\d+)?$/.test(p))) return NaN;
  return parts.reduce((sum, p) => sum * 60 + Number(p), 0);
}

/** The model's JSON array, also when it left a time unquoted (01:05.3). Null if unusable. */
export function parseTimedJson(text) {
  const quoted = String(text).replace(/("(?:start|end)"\s*:\s*)(\d+(?::\d+){1,2}(?:\.\d+)?)/g, '$1"$2"');
  for (const candidate of [text, quoted]) {
    try {
      const data = JSON.parse(candidate);
      if (Array.isArray(data)) return data;
    } catch (_) { }
  }
  return null;
}

/**
 * The clips to hear for a video of `duration` seconds. The model listens to `from`–`to` (to 0 means the
 * whole video); lines starting in keepFrom–keepTo are the clip's own.
 */
export function planClips(duration, size = CLIP_SECONDS) {
  const total = Math.ceil(Number(duration) || 0);
  if (total <= size + SHORT_TAIL) return [{ from: 0, to: 0, keepFrom: 0, keepTo: Infinity }];
  const cuts = [];
  for (let t = size; total - t > SHORT_TAIL; t += size) cuts.push(t);
  return [0, ...cuts].map((cut, i) => ({
    from: i ? cut - OVERLAP : 0,
    to: i < cuts.length ? cuts[i] + OVERLAP : total,
    keepFrom: cut,
    keepTo: i < cuts.length ? cuts[i] : Infinity
  }));
}

/** A clip's answer as lines on the video's clock, or null when its times cannot be right. */
export function clipLines(items, clip) {
  let lines = items
    .map(it => ({ start: parseTimestamp(it?.start), end: parseTimestamp(it?.end), text: String(it?.text || it?.hanzi || '').trim() }))
    .filter(l => l.text && Number.isFinite(l.start));
  if (!clip.to || !lines.length) return lines;
  // a model sometimes counts from the start of the clip instead of the start of the video
  const starts = lines.map(l => l.start);
  if (clip.from && Math.min(...starts) < clip.from - 5 && Math.max(...starts) <= clip.to - clip.from + 5) {
    lines = lines.map(l => ({ ...l, start: l.start + clip.from, end: l.end + clip.from }));
  }
  const inside = lines.filter(l => l.start >= clip.from - 3 && l.start <= clip.to + 3);
  return lines.length - inside.length > lines.length * 0.1 ? null : inside;
}

const words = text => String(text).toLowerCase()
  .match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]|[\p{L}\p{N}']+/gu) || [];
const pairs = list => (list.length < 2 ? list : list.slice(1).map((w, i) => `${list[i]} ${w}`));

// the overlap is heard twice: the same words again right at the cut
function saidAlready(line, kept) {
  const mine = pairs(words(line.text));
  const heard = words(kept.slice(-3).map(l => l.text).join(' '));
  const known = new Set([...pairs(heard), ...(mine.length === 1 ? heard : [])]);
  return mine.length > 0 && mine.filter(p => known.has(p)).length >= mine.length * 0.6;
}

/** Joins the clips' lines ([{ clip, lines }] in video order), dropping what was heard twice. */
export function mergeClips(parts) {
  const out = [];
  for (const { clip, lines } of parts) {
    for (const line of [...lines].sort((a, b) => a.start - b.start)) {
      // some slack: two clips may time the sentence at the cut slightly differently
      if (line.start < clip.keepFrom - 1.5 || line.start >= clip.keepTo) continue;
      if (clip.keepFrom && line.start < clip.keepFrom + 4 && saidAlready(line, out)) continue;
      out.push(line);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Final times for playback: a little room before and after each line so no syllable is clipped, never
 * into the next line, and `estimate(text)` (seconds) only where the model's end is impossible.
 */
export function tidyTimings(lines, estimate) {
  const starts = lines.map(l => Math.max(0, l.start - 0.2));
  const round = v => parseFloat(v.toFixed(3));
  return lines.map((l, i) => {
    const start = starts[i];
    let end = l.end > l.start + 0.2 && l.end - l.start <= 20 ? l.end + 0.3 : start + Math.min(12, estimate(l.text));
    end = Math.max(end, start + 1);
    if (starts[i + 1] > start) end = Math.min(end, starts[i + 1]);
    return { text: l.text, start: round(start), end: round(end) };
  });
}
