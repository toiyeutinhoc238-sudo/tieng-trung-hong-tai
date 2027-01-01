/**
 * Trang Game (games.html): Game ôn tập · Game xếp hạng (1 người) · Game đối kháng (2 người) · Game nhập vai
 *   #            → 3 mục
 *   #thi-dau     → danh sách game xếp hạng (1 người)
 *   #doi-khang   → game đối kháng 2 người (đang để "Sắp ra mắt", xem VERSUS_OPEN)
 *   #doi-khang/<k>[/<mã phòng>] → sảnh ghép phòng (versus_client.js), chỉ khi đã mở
 *   #thi-dau/<k> → chọn cấp độ + bảng xếp hạng + Bắt đầu
 */
import { CannonGameEngine } from './notebook_cannon_game.js';
import { SnakeGameEngine } from './notebook_snake_game.js';
import { QuizzyGameEngine } from './notebook_quizzy_game.js';
import { MahjongGameEngine } from './notebook_mahjong_game.js';
import { RacingGameEngine } from './notebook_racing_game.js';
import { ChickenGameEngine } from './notebook_chicken_game.js';
import { MazeGameEngine } from './notebook_maze_game.js';
import { UhonGameEngine } from './notebook_uhon_game.js';
import { VERSUS_OPEN, VERSUS_GAMES, renderLobby, closeVersus } from './versus_client.js';

const GAMES = [
  { key: 'quiz', name: 'Quizzy', desc: 'Trắc nghiệm chọn đáp án', icon: 'fa-gamepad', tone: 'blue', cover: 'quizzy', engine: QuizzyGameEngine },
  { key: 'mahjong', name: 'Mạt Chược', desc: 'Nối cặp chữ Hán và nghĩa', icon: 'fa-clone', tone: 'amber', cover: 'mahjong', engine: MahjongGameEngine },
  { key: 'snake', name: 'Nuôi Rắn', desc: 'Điều khiển rắn ăn đáp án đúng', icon: 'fa-worm', tone: 'green', cover: 'snake', engine: SnakeGameEngine },
  { key: 'cannon', name: 'Bắn Từ Vựng', desc: 'Gõ pinyin (có bàn phím ảo) để bắn từ', icon: 'fa-crosshairs', tone: 'rose', cover: 'cannon', engine: CannonGameEngine },
  { key: 'racing', name: 'Đua Xe', desc: 'Lái xe vào làn có đáp án đúng', icon: 'fa-car-side', tone: 'blue', cover: 'racing', engine: RacingGameEngine },
  { key: 'chicken', name: 'Bắn Gà', desc: 'Kéo ná bắn gà mang đáp án đúng', icon: 'fa-crosshairs', tone: 'amber', cover: 'chicken', engine: ChickenGameEngine },
  { key: 'maze', name: 'Mê Cung', desc: 'Tìm cổng có đáp án đúng, né quái vật', icon: 'fa-dungeon', tone: 'green', cover: 'maze', engine: MazeGameEngine },
  { key: 'uhon', name: 'Đại Chiến U Hồn', desc: 'Đặt gấu trúc đúng hàng để hạ u hồn, lưu tiến trình theo chặng', icon: 'fa-ghost', tone: 'rose', cover: 'uhon', engine: UhonGameEngine }
];

const COMING_SOON = [
  { name: 'Lắc đầu chọn đáp án', icon: 'fa-camera' },
  { name: 'Chém hoa quả bằng tay', icon: 'fa-hand-pointer' },
  { name: 'Hứng trái cây bằng mũi', icon: 'fa-basket-shopping' }
];

// Từ vựng HSK 7, 8, 9 trong dữ liệu là một nhóm chung
const LEVELS = ['1', '2', '3', '4', '5', '6', '7-9'];
const PERIODS = [['week', 'Tuần này'], ['month', 'Tháng này'], ['all', 'Toàn thời gian']];
const TOP_ROWS = 5;

const view = document.getElementById('ga-view');
const playBox = document.getElementById('ga-play');
const titleEl = document.getElementById('ga-title');

let level = '1';
let period = 'week';
let boardRequest = 0;
let session = null; // lượt đang chơi

const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function authHeaders() {
  const token = localStorage.getItem('session_token');
  return token ? { Authorization: `Bearer ${token}`, 'x-session-token': token } : {};
}

function toast(message, isError) {
  if (typeof window.showToast === 'function') window.showToast(message, isError);
}

function currentRoute() {
  const [section, key, code] = location.hash.replace(/^#/, '').split('/');
  if (section === 'doi-khang') return VERSUS_OPEN && VERSUS_GAMES.some(g => g.key === key) ? { name: 'lobby', key, code } : { name: 'versus' };
  if (section !== 'thi-dau') return { name: 'menu' };
  const game = GAMES.find(g => g.key === key);
  return game ? { name: 'arena', game } : { name: 'list' };
}

function render() {
  closePlay();
  closeVersus();
  const route = currentRoute();
  if (route.name === 'menu') renderMenu();
  else if (route.name === 'list') renderList();
  else if (route.name === 'versus') renderVersus();
  else if (route.name === 'lobby') { titleEl.textContent = 'Game đối kháng (2 người)'; renderLobby(view, route.key, route.code); }
  else renderArena(route.game);
  window.scrollTo(0, 0);
}

function renderMenu() {
  titleEl.textContent = 'Game';
  const card = (href, tone, icon, name, desc) => `
    <a class="ga-mode ga-tone-${tone}" href="${href}">
      <span class="ga-mode-icon"><i class="fa-solid ${icon}"></i></span>
      <strong>${name}</strong>
      <span>${desc}</span>
    </a>`;
  view.innerHTML = `
    <div class="ga-modes">
      <!-- Tạm ẩn: Game ôn tập -->
      ${card('#thi-dau', 'blue', 'fa-trophy', 'Game xếp hạng', '1 người chơi: chọn cấp độ HSK và đua bảng xếp hạng')}
      ${card('#doi-khang', 'amber', 'fa-users', 'Game đối kháng', '2 người chơi đấu trực tiếp: leo Vạn Lý Trường Thành, phá thành')}
      ${card('/shop-games.html', 'rose', 'fa-store', 'Game nhập vai', 'Tình huống thực tế: quán trà sữa, tạp hóa, nông trại…')}
    </div>`;
}

function renderVersus() {
  titleEl.textContent = 'Game đối kháng (2 người)';
  view.innerHTML = `
    <div class="ga-games">
      ${VERSUS_GAMES.map(g => {
        const body = `<img class="ga-cover" src="/assets/cover_${g.key}.jpg" alt="" loading="lazy">
          <span><strong>${g.name}</strong><small>${g.desc}${VERSUS_OPEN ? '' : ' · Sắp ra mắt'}</small></span>`;
        return VERSUS_OPEN
          ? `<a class="ga-game ga-tone-${g.tone}" href="#doi-khang/${g.key}">${body}</a>`
          : `<div class="ga-game ga-game-soon ga-game-cover">${body}</div>`;
      }).join('')}
    </div>`;
}

function renderList() {
  titleEl.textContent = 'Game xếp hạng (1 người)';
  view.innerHTML = `
    <div class="ga-games">
      ${GAMES.map(g => `
        <a class="ga-game ga-tone-${g.tone}" href="#thi-dau/${g.key}">
          ${g.cover ? `<img class="ga-cover" src="/assets/cover_${g.cover}.jpg" alt="" loading="lazy">` : `<i class="fa-solid ${g.icon}"></i>`}
          <span><strong>${g.name}</strong><small>${g.desc}</small></span>
        </a>`).join('')}
    </div>
    <h2 class="ga-soon-title">Sắp ra mắt</h2>
    <div class="ga-games">
      ${COMING_SOON.map(g => `
        <div class="ga-game ga-game-soon">
          <i class="fa-solid ${g.icon}"></i>
          <span><strong>${g.name}</strong><small>Đang phát triển</small></span>
        </div>`).join('')}
    </div>`;
}

function renderArena(game) {
  titleEl.textContent = 'Game xếp hạng (1 người)';
  view.innerHTML = `
    <div class="ga-arena">
      <aside class="ga-side">
        <div class="ga-card ga-pick ga-tone-${game.tone}">
          ${game.cover ? `<img class="ga-cover" src="/assets/cover_${game.cover}.jpg" alt="">` : `<i class="fa-solid ${game.icon}"></i>`}
          <span><strong>${game.name}</strong><small>${game.desc}</small></span>
        </div>
        <div class="ga-card ga-levels">
          <h2>Chọn cấp độ xếp hạng</h2>
          <div class="ga-level-list">
            ${LEVELS.map(l => `<button type="button" data-level="${l}" class="${l === level ? 'active' : ''}">HSK ${l}</button>`).join('')}
          </div>
        </div>
      </aside>
      <section class="ga-card ga-board">
        <h2 id="ga-board-title">Bảng xếp hạng – HSK ${level}</h2>
        <div class="ga-tabs">
          ${PERIODS.map(([key, label]) => `<button type="button" data-period="${key}" class="${key === period ? 'active' : ''}">${label}</button>`).join('')}
        </div>
        <div class="ga-table-wrap">
          <table class="ga-table">
            <thead><tr><th>#</th><th>Người chơi</th><th>Điểm</th></tr></thead>
            <tbody id="ga-rows"></tbody>
          </table>
        </div>
        <button type="button" class="ga-start" id="ga-start"><i class="fa-solid fa-play"></i> Bắt đầu</button>
      </section>
    </div>`;

  view.querySelector('.ga-level-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-level]');
    if (!btn) return;
    level = btn.dataset.level;
    view.querySelectorAll('[data-level]').forEach(b => b.classList.toggle('active', b === btn));
    view.querySelector('#ga-board-title').textContent = `Bảng xếp hạng – HSK ${level}`;
    loadBoard(game.key);
  });
  view.querySelector('.ga-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-period]');
    if (!btn) return;
    period = btn.dataset.period;
    view.querySelectorAll('[data-period]').forEach(b => b.classList.toggle('active', b === btn));
    loadBoard(game.key);
  });
  view.querySelector('#ga-start').addEventListener('click', () => startGame(game));
  loadBoard(game.key);
}

function rowHtml(r) {
  const rank = r.rank <= 3
    ? `<span class="ga-crown ga-crown-${r.rank}"><i class="fa-solid fa-crown"></i><b>${r.rank}</b></span>`
    : r.rank;
  const avatar = r.picture
    ? `<img src="${esc(r.picture)}" alt="" referrerpolicy="no-referrer">`
    : '<span class="ga-avatar"><i class="fa-solid fa-user"></i></span>';
  return `<tr class="${r.isMe ? 'ga-me' : ''}">
    <td>${rank}</td>
    <td><span class="ga-player">${avatar}<span>${esc(r.name)}${r.isMe ? ' (bạn)' : ''}</span></span></td>
    <td>${Number(r.score).toLocaleString('vi-VN')}</td>
  </tr>`;
}

async function loadBoard(gameKey) {
  const body = document.getElementById('ga-rows');
  if (!body) return;
  const request = ++boardRequest;
  const note = (text) => { body.innerHTML = `<tr><td colspan="3" class="ga-note">${text}</td></tr>`; };
  note('Đang tải…');
  try {
    const res = await fetch(`/api/arena/leaderboard?game=${gameKey}&level=${level}&period=${period}`, { headers: authHeaders() });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    if (request !== boardRequest) return;
    const rows = data.top.slice(0, TOP_ROWS);
    if (data.me && data.me.rank > TOP_ROWS) rows.push(data.me);
    if (!rows.length) note('Chưa có ai chơi. Hãy là người đầu tiên!');
    else body.innerHTML = rows.map(rowHtml).join('');
  } catch (e) {
    if (request === boardRequest) note('Không tải được bảng xếp hạng.');
  }
}

async function submitScore(gameKey, atLevel, score) {
  try {
    const res = await fetch('/api/arena/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ game: gameKey, level: atLevel, score })
    });
    if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
    const data = await res.json();
    if (data.newBest) toast(`Kỷ lục mới của bạn: ${data.best.toLocaleString('vi-VN')} điểm!`);
    loadBoard(gameKey);
  } catch (e) {
    console.warn('[arena] gửi điểm lỗi:', gameKey, atLevel, score, e);
    const why = e && e.status === 401 ? ' (phiên đăng nhập hết hạn, hãy đăng nhập lại)' : (e && e.status ? ` (mã lỗi ${e.status})` : ' (lỗi mạng)');
    toast('Chưa lưu được điểm lên bảng xếp hạng' + why + '.', true);
  }
}

async function startGame(game) {
  if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
    if (typeof window.openLoginPrompt === 'function') window.openLoginPrompt('chơi Game xếp hạng', () => startGame(game));
    return;
  }
  // Giữ nguyên quyền như Đấu Trường Quiz trước đây: HSK 1 miễn phí, cấp cao cần VIP
  if (level !== '1' && typeof window.isUserVip === 'function' && !window.isUserVip()) {
    if (typeof window.requireVip === 'function') window.requireVip(`Game xếp hạng HSK ${level}`);
    return;
  }
  if (session) return;
  const current = session = { game, level };

  if (!game.engine) {
    const params = new URLSearchParams({ arena: '1', level: current.level, version: '3.0', mode: 'zh-vi', autostart: '1' });
    showPlay(`<iframe class="ga-frame" src="/quiz-game.html?${params}" allow="autoplay" title="${game.name}"></iframe>`);
    return;
  }

  showPlay('<p class="ga-loading">Đang tải từ vựng…</p>');
  let words = [];
  try {
    const res = await fetch(`/api/vocabulary?level=${current.level}&version=3.0&curriculum=hsk`, { headers: authHeaders() });
    words = (await res.json()).filter(w => w.word && w.pinyin && w.meaning);
  } catch (e) { /* báo lỗi bên dưới */ }
  if (session !== current) return; // người chơi đã thoát trong lúc tải
  if (words.length < 12) {
    closePlay();
    toast('Không tải được từ vựng cho cấp độ này.', true);
    return;
  }

  showPlay('<div class="notebook-games-hub-wrapper"><div class="games-hub-content"><div id="game-active-viewport" class="game-active-viewport"></div></div></div>');
  const viewport = playBox.querySelector('#game-active-viewport');
  current.engine = new game.engine(viewport, words, closePlay, {
    competitive: true,
    onScore: (score) => submitScore(game.key, current.level, score)
  });
  current.engine.start();
}

function showPlay(html) {
  playBox.innerHTML = `<button type="button" class="ga-exit"><i class="fa-solid fa-xmark"></i> Thoát</button>${html}`;
  playBox.querySelector('.ga-exit').addEventListener('click', closePlay);
  playBox.hidden = false;
  document.body.classList.add('ga-playing');
}

function closePlay() {
  const closing = session;
  if (!closing) return;
  session = null; // đặt trước: stopAndExit() sẽ gọi lại closePlay
  if (closing.engine) {
    try { closing.engine.stopAndExit(); } catch (e) { console.warn('Stop game failed:', e); }
  } else if (closing.pendingScore) {
    submitScore(closing.game.key, closing.level, closing.pendingScore);
  }
  playBox.hidden = true;
  playBox.innerHTML = '';
  document.body.classList.remove('ga-playing');
  loadBoard(closing.game.key);
}

// Quizzy chạy trong iframe → nhận điểm và lệnh thoát qua postMessage
window.addEventListener('message', (e) => {
  const frame = playBox.querySelector('iframe');
  if (!session || !frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data) return;
  if (e.data.type === 'ARENA_SCORE' && e.data.level === session.level) {
    if (e.data.done) {
      session.pendingScore = 0;
      if (e.data.score > 0) submitScore(session.game.key, session.level, e.data.score);
    } else {
      session.pendingScore = e.data.score;
    }
  } else if (e.data.type === 'CLOSE_GAME_IFRAME' || e.data.type === 'EXIT_GAME') {
    closePlay();
  }
});

// Nút thoát bên trong các game gọi hàm này
window.exitNotebookGamesHub = closePlay;

document.getElementById('ga-back').addEventListener('click', () => {
  const route = currentRoute();
  if (session) closePlay();
  else if (route.name === 'arena') location.hash = 'thi-dau';
  else if (route.name === 'versus') location.hash = '';
  else if (route.name === 'lobby') location.hash = 'doi-khang';
  else if (route.name === 'list') location.hash = '';
  else location.href = '/index.html';
});

window.addEventListener('hashchange', render);
window.addEventListener('pagehide', closePlay);
render();
