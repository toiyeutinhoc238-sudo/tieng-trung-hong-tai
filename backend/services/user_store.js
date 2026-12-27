/**
 * Quy tắc giữ dữ liệu người dùng giữa bộ nhớ RAM và MongoDB (hàm thuần, thử được không cần database).
 */
import { createHash } from 'crypto';

const SECTIONS = ['users', 'progress', 'customWords', 'chats', 'quizHistory'];

// Nạp bản mới từ database vào cache đang dùng, GIỮ NGUYÊN người dùng / phiên có thay đổi chưa chắc đã nằm trong bản đó.
// Sửa tại chỗ để các request đang giữ tham chiếu tới cache không bị lạc sang bản cũ.
export function mergeSnapshot(cache, fresh, { keepEmail, keepToken }) {
  if (!cache) return fresh;
  const apply = (name, keep) => {
    const target = cache[name] || (cache[name] = {});
    const source = fresh[name] || {};
    for (const key of Object.keys(target)) if (!(key in source) && !keep(key)) delete target[key];
    for (const [key, value] of Object.entries(source)) if (!keep(key)) target[key] = value;
  };
  SECTIONS.forEach((name) => apply(name, keepEmail));
  apply('sessions', keepToken);
  return cache;
}

// Thời gian học chỉ tăng: không bản cũ nào làm giảm được số đã lưu trong database
export function mergeStats(saved, next) {
  if (!saved) return next;
  if (!next) return saved;
  const history = { ...(saved.dailyHistory || {}) };
  for (const [day, secs] of Object.entries(next.dailyHistory || {})) history[day] = Math.max(history[day] || 0, secs || 0);
  const total = Object.values(history).reduce((sum, secs) => sum + (secs || 0), 0);
  const lastA = saved.lastActiveDate || '';
  const lastB = next.lastActiveDate || '';
  return {
    ...saved,
    ...next,
    dailyHistory: history,
    studyTime: Math.max(saved.studyTime || 0, next.studyTime || 0, total),
    lastActiveDate: lastA > lastB ? lastA : lastB
  };
}

// Gộp appState an toàn giữa các thiết bị (không làm mất bài đã đọc / điểm thi / sổ tay)
export function mergeAppState(saved, next, options = {}) {
  const a = (saved && typeof saved === 'object') ? saved : {};
  const b = (next && typeof next === 'object') ? next : {};
  const out = { ...a };
  const exactSections = new Set(Array.isArray(options.exactSections) ? options.exactSections : []);

  const unionArr = (x, y, maxLen = 2000) => {
    const set = new Set();
    if (Array.isArray(x)) x.forEach(v => { if (v !== undefined && v !== null && v !== '') set.add(String(v)); });
    if (Array.isArray(y)) y.forEach(v => { if (v !== undefined && v !== null && v !== '') set.add(String(v)); });
    const arr = Array.from(set);
    return arr.length > maxLen ? arr.slice(-maxLen) : arr;
  };

  for (const key of Object.keys(b)) {
    const nextVal = b[key];
    if (nextVal === undefined) continue;
    const prevVal = a[key];

    if (exactSections.has(key)) {
      out[key] = nextVal;
      continue;
    }

    if (key === 'reading' && nextVal && typeof nextVal === 'object') {
      const p = (prevVal && typeof prevVal === 'object') ? prevVal : {};
      // Allow explicit removal when nextVal._exactCompleted === true, otherwise union
      const completedArticles = nextVal._exactCompleted
        ? (Array.isArray(nextVal.completedArticles) ? [...new Set(nextVal.completedArticles.map(String))] : [])
        : unionArr(p.completedArticles, nextVal.completedArticles);
      const randomSeenIds = nextVal._exactSeen
        ? (Array.isArray(nextVal.randomSeenIds) ? [...new Set(nextVal.randomSeenIds.map(String))] : [])
        : unionArr(p.randomSeenIds, nextVal.randomSeenIds);
      out.reading = {
        completedArticles,
        randomSeenIds,
        lastArticleId: nextVal.lastArticleId || p.lastArticleId || '',
        updatedAt: Math.max(Number(p.updatedAt) || 0, Number(nextVal.updatedAt) || Date.now())
      };
    } else if (key === 'sentenceReorder' && nextVal && typeof nextVal === 'object') {
      const p = (prevVal && typeof prevVal === 'object') ? prevVal : {};
      out.sentenceReorder = {
        streak: Math.max(Number(p.streak) || 0, Number(nextVal.streak) || 0),
        correctCount: Math.max(Number(p.correctCount) || 0, Number(nextVal.correctCount) || 0),
        isRandomMode: typeof nextVal.isRandomMode === 'boolean' ? nextVal.isRandomMode : !!p.isRandomMode,
        updatedAt: Math.max(Number(p.updatedAt) || 0, Number(nextVal.updatedAt) || Date.now())
      };
    } else if (key === 'dictation' && nextVal && typeof nextVal === 'object') {
      const p = (prevVal && typeof prevVal === 'object') ? prevVal : {};
      const mergedNotes = { ...(p.notes || {}), ...(nextVal.notes || {}) };
      const mergedVideosMap = new Map();
      if (Array.isArray(p.customVideos)) p.customVideos.forEach(v => { if (v && v.id) mergedVideosMap.set(v.id, v); });
      if (Array.isArray(nextVal.customVideos)) nextVal.customVideos.forEach(v => { if (v && v.id) mergedVideosMap.set(v.id, v); });
      out.dictation = {
        completedVideos: unionArr(p.completedVideos, nextVal.completedVideos),
        completedPassages: unionArr(p.completedPassages, nextVal.completedPassages),
        lastPassageId: nextVal.lastPassageId || p.lastPassageId || '',
        customVideos: nextVal._exactCustomVideos && Array.isArray(nextVal.customVideos)
          ? nextVal.customVideos
          : Array.from(mergedVideosMap.values()),
        notes: mergedNotes,
        updatedAt: Math.max(Number(p.updatedAt) || 0, Number(nextVal.updatedAt) || Date.now())
      };
    } else if (key === 'quizStars' && nextVal && typeof nextVal === 'object') {
      const merged = { ...(prevVal || {}) };
      for (const [k, v] of Object.entries(nextVal)) {
        merged[k] = Math.max(Number(merged[k]) || 0, Number(v) || 0);
      }
      out.quizStars = merged;
    } else if (key === 'examProgress' && nextVal && typeof nextVal === 'object') {
      const p = (prevVal && typeof prevVal === 'object') ? prevVal : {};
      const mergeMap = (m1, m2) => {
        const res = { ...(m1 || {}) };
        for (const [pid, rec] of Object.entries(m2 || {})) {
          const old = res[pid];
          if (!old || (Number(rec?.score) || 0) >= (Number(old?.score) || 0) || (Number(rec?.updatedAt) || 0) > (Number(old?.updatedAt) || 0)) {
            res[pid] = rec;
          }
        }
        return res;
      };
      out.examProgress = {
        v3: mergeMap(p.v3, nextVal.v3),
        v2: mergeMap(p.v2, nextVal.v2)
      };
    } else if (key === 'bookProgress' && nextVal && typeof nextVal === 'object') {
      const merged = { ...(prevVal || {}) };
      for (const [bid, rec] of Object.entries(nextVal)) {
        const old = merged[bid];
        const tOld = old && old.updatedAt ? new Date(old.updatedAt).getTime() : 0;
        const tNew = rec && rec.updatedAt ? new Date(rec.updatedAt).getTime() : Date.now();
        if (!old || tNew >= tOld) merged[bid] = rec;
      }
      out.bookProgress = merged;
    } else if (key === 'bookNotes' && nextVal && typeof nextVal === 'object') {
      out.bookNotes = { ...(prevVal || {}), ...nextVal };
    } else if (key === 'customLists' && Array.isArray(nextVal)) {
      if (options.exactCustomLists) {
        out.customLists = nextVal;
      } else {
        const set = new Set();
        const objMap = new Map();
        const addItem = (item) => {
          if (typeof item === 'string' && item.trim()) set.add(item.trim());
          else if (item && typeof item === 'object' && item.id) objMap.set(item.id, item);
        };
        if (Array.isArray(prevVal)) prevVal.forEach(addItem);
        nextVal.forEach(addItem);
        out.customLists = [...Array.from(set), ...Array.from(objMap.values())];
      }
    } else {
      out[key] = nextVal;
    }
  }
  return out;
}

// Nội dung ghi xuống database cho một người. Phần nào cache không có thì KHÔNG ghi (tránh ghi rỗng đè dữ liệu thật).
export function buildUserUpdate(data, email, gameFields) {
  const u = data && data.users && data.users[email];
  if (!u) return null;
  const update = {
    name: u.name || '',
    picture: u.picture || '',
    role: u.role || 'user',
    lastSeenTime: u.lastSeenTime || new Date(),
    isVip: !!u.isVip,
    vipStatus: u.vipStatus || (u.isVip ? 'vip' : 'normal'),
    vipActivatedAt: u.vipActivatedAt || null,
    vipExpiresAt: u.vipExpiresAt || null,
    vipPackage: u.vipPackage || null
  };
  if (u.stats) update.stats = u.stats;
  if (u.appState && typeof u.appState === 'object') update.appState = u.appState;
  for (const field of ['gameHistory', 'accessLogs']) if (u[field] !== undefined) update[field] = u[field];
  for (const field of ['quizHistory', 'progress', 'customWords', 'chats']) {
    if (data[field] && data[field][email] !== undefined) update[field] = data[field][email];
  }
  // dữ liệu game chỉ đồng bộ khi cache có (không bao giờ xoá)
  for (const field of gameFields) if (u[field]) update[field] = u[field];
  return update;
}

// Objects with the same content must compare equal whatever the order of their keys
const stable = value => JSON.stringify(value, (key, v) => (v && typeof v === 'object' && !Array.isArray(v))
  ? Object.fromEntries(Object.keys(v).sort().map(name => [name, v[name]]))
  : v);
const digest = value => createHash('sha1').update(stable(value) ?? '').digest('base64');

// Objects of many entries: when a few change, only those are sent. The number is how deep to look:
// progress.<word>, appState.<section>.<part> (saving a note must not resend the imported videos)
const BY_ENTRY = { progress: 1, appState: 2 };
// plain objects only: a date or an id is one value
const isObject = value => !!value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
// a "." or a leading "$" would mean something else in a database path
const pathSafe = key => key !== '' && !key.includes('.') && !key.startsWith('$');

/** The entries to set and remove so that `before` becomes `after`, or null when the whole value must be sent. */
function changedEntries(path, before, after, depth) {
  if (!isObject(before) || !isObject(after)) return null;
  const set = {};
  const unset = {};
  for (const [key, value] of Object.entries(after)) {
    if (value === undefined || stable(before[key]) === stable(value)) continue;
    if (!pathSafe(key)) return null;
    const deeper = depth > 1 && changedEntries(`${path}.${key}`, before[key], value, depth - 1);
    if (deeper) {
      Object.assign(set, deeper.set);
      Object.assign(unset, deeper.unset);
    } else set[`${path}.${key}`] = value;
  }
  for (const key of Object.keys(before)) {
    if (after[key] !== undefined) continue;
    if (!pathSafe(key)) return null;
    unset[`${path}.${key}`] = '';
  }
  return { set, unset };
}

/**
 * Of a full profile update, only what differs from the stored profile: everything sent to the database
 * counts against the host's monthly bandwidth. `written` remembers what was last sent for the fields
 * that are not read back (chats, visit log); call remember() once the write has succeeded.
 */
export function changedFields(update, saved, written, email) {
  const set = {};
  const unset = {};
  const sent = [];
  for (const [field, value] of Object.entries(update)) {
    if (field === 'chats' || field === 'accessLogs') {
      const hash = digest(value);
      if (written.get(`${email}|${field}`) === hash) continue;
      sent.push([`${email}|${field}`, hash]);
    } else if (saved) {
      const entries = Object.hasOwn(BY_ENTRY, field) && changedEntries(field, saved[field], value, BY_ENTRY[field]);
      if (entries) {
        Object.assign(set, entries.set);
        Object.assign(unset, entries.unset);
        continue;
      }
      if (stable(saved[field]) === stable(value)) continue;
    }
    set[field] = value;
  }
  return { set, unset, remember: () => sent.forEach(([key, hash]) => written.set(key, hash)) };
}

/** For a field written on its own, so that the next full update does not send it again. */
export function rememberField(written, email, field, value) {
  written.set(`${email}|${field}`, digest(value));
}
