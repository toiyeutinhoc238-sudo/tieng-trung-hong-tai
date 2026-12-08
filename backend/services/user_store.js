/**
 * Quy tắc giữ dữ liệu người dùng giữa bộ nhớ RAM và MongoDB (hàm thuần, thử được không cần database).
 */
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
  for (const field of ['gameHistory', 'accessLogs']) if (u[field] !== undefined) update[field] = u[field];
  for (const field of ['quizHistory', 'progress', 'customWords', 'chats']) {
    if (data[field] && data[field][email] !== undefined) update[field] = data[field][email];
  }
  // dữ liệu game chỉ đồng bộ khi cache có (không bao giờ xoá)
  for (const field of gameFields) if (u[field]) update[field] = u[field];
  return update;
}
