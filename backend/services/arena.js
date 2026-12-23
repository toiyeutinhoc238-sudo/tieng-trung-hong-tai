// GAME THI ĐẤU: bảng xếp hạng theo từng game + cấp HSK, lọc tuần này / tháng này / toàn thời gian.
// Mỗi người lưu arena[game][level] = { best: { score, at }, runs: [{ score, at }] }
//   best : kỷ lục toàn thời gian
//   runs : chỉ giữ các lượt còn có thể là kỷ lục của một tuần/tháng nào đó

export const ARENA_GAMES = ['quiz', 'mahjong', 'snake', 'cannon', 'racing', 'chicken', 'maze', 'uhon'];
export const ARENA_LEVELS = ['1', '2', '3', '4', '5', '6', '7-9'];
export const ARENA_PERIODS = ['week', 'month', 'all'];

const VN_OFFSET = 7 * 3600 * 1000;
const MAX_SCORE = 1000000;
const KEEP_MS = 40 * 24 * 3600 * 1000;

// Mốc bắt đầu tuần (thứ Hai) / tháng theo giờ Việt Nam
export function periodStart(period, now = Date.now()) {
  if (period === 'all') return 0;
  const d = new Date(now + VN_OFFSET);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (period === 'month') return Date.UTC(y, m, 1) - VN_OFFSET;
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return Date.UTC(y, m, d.getUTCDate() - sinceMonday) - VN_OFFSET;
}

export function addRun(entry, score, now = Date.now()) {
  const prev = entry || {};
  const runs = [...(Array.isArray(prev.runs) ? prev.runs : []), { score, at: now }]
    .filter(r => now - r.at <= KEEP_MS);
  // Lượt bị một lượt MỚI HƠN bằng/cao điểm hơn thì không bao giờ còn dùng tới
  const kept = [];
  let maxLater = -1;
  for (let i = runs.length - 1; i >= 0; i--) {
    if (runs[i].score > maxLater) {
      kept.unshift(runs[i]);
      maxLater = runs[i].score;
    }
  }
  const newBest = !prev.best || score > prev.best.score;
  return { entry: { best: newBest ? { score, at: now } : prev.best, runs: kept }, newBest };
}

// Điểm cao nhất của 1 người trong khoảng thời gian (null nếu không chơi)
export function bestInPeriod(entry, period, now = Date.now()) {
  if (!entry) return null;
  if (period === 'all') return entry.best || null;
  const from = periodStart(period, now);
  return (entry.runs || [])
    .filter(r => r.at >= from)
    .reduce((top, r) => (!top || r.score > top.score ? r : top), null);
}

export function rankPlayers(players, { game, level, period, me, limit = 10, now = Date.now() }) {
  const rows = [];
  for (const p of players) {
    const entry = p.arena && p.arena[game] && p.arena[game][level];
    const best = bestInPeriod(entry, period, now);
    if (best) rows.push({ player: p, score: best.score, at: best.at });
  }
  rows.sort((a, b) => b.score - a.score || a.at - b.at); // bằng điểm: ai đạt trước xếp trên

  // Không trả định danh tài khoản ra ngoài
  const toPublic = (r, i) => ({
    rank: i + 1,
    name: r.player.name || 'Người chơi',
    picture: r.player.picture || '',
    score: r.score,
    isMe: !!me && r.player.email === me
  });
  const myIndex = me ? rows.findIndex(r => r.player.email === me) : -1;
  return {
    totalPlayers: rows.length,
    top: rows.slice(0, limit).map(toPublic),
    me: myIndex >= 0 ? toPublic(rows[myIndex], myIndex) : null,
    loggedIn: !!me
  };
}

export function registerArenaRoutes(app, { getEmail, loadUser, saveArena, listPlayers, withLock }) {
  app.post('/api/arena/score', async (req, res) => {
    const email = getEmail(req);
    if (!email) return res.status(401).json({ error: 'Unauthorized' });
    const { game, level } = req.body || {};
    const score = Math.round(Number(req.body && req.body.score));
    if (!ARENA_GAMES.includes(game) || !ARENA_LEVELS.includes(level) || !(score > 0 && score <= MAX_SCORE)) {
      return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
    }
    try {
      const result = await withLock(`arena:${email}`, async () => {
        const current = await loadUser(email);
        const arena = { ...((current && current.game) || {}) };
        const { entry, newBest } = addRun(arena[game] && arena[game][level], score);
        arena[game] = { ...(arena[game] || {}), [level]: entry };
        await saveArena(email, arena, current);
        return { best: entry.best.score, newBest };
      });
      res.json({ success: true, ...result });
    } catch (err) {
      console.error('POST /api/arena/score error:', err);
      res.status(500).json({ error: 'Không lưu được điểm' });
    }
  });

  app.get('/api/arena/leaderboard', async (req, res) => {
    const { game, level } = req.query;
    const period = ARENA_PERIODS.includes(req.query.period) ? req.query.period : 'week';
    if (!ARENA_GAMES.includes(game) || !ARENA_LEVELS.includes(level)) {
      return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
    }
    try {
      const players = await listPlayers(game, level);
      res.json(rankPlayers(players, { game, level, period, me: getEmail(req) }));
    } catch (err) {
      console.error('GET /api/arena/leaderboard error:', err);
      res.status(500).json({ error: 'Không tải được bảng xếp hạng' });
    }
  });
}
