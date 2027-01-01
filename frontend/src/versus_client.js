/**
 * Game đối kháng 2 người (Leo Trường Thành, Phá Thành): sảnh ghép phòng và màn đấu.
 * Máy chủ giữ luật và chấm điểm (backend/services/versus.js); trang này nối WebSocket /ws/versus
 * và chuyển tin cho game Godot trong iframe (godot_versus/), riêng ô gõ pinyin nằm ở trang.
 */
import './versus.css';

// Đang để "Sắp ra mắt" theo ý chủ web: đổi thành true rồi build lại khi muốn mở cho học viên
export const VERSUS_OPEN = false;

export const VERSUS_GAMES = [
  {
    key: 'climb', name: 'Leo Trường Thành', desc: 'Trả lời A/B/C/D, ai leo cao hơn thắng', tone: 'blue',
    rules: ['Hai người cùng một chữ, chọn đúng nghĩa để leo 1 bậc', 'Mỗi câu 10 giây, tổng cộng 20 câu', 'Bằng bậc thì ai trả lời nhanh hơn thắng']
  },
  {
    key: 'siege', name: 'Phá Thành', desc: 'Nhập pinyin để bắn, phá thành đối thủ', tone: 'rose',
    rules: ['Gõ đúng pinyin của chữ (không cần dấu) để bắn, mỗi phát trừ 5 máu', 'Đúng 10 từ liền nhau thì khóa đối thủ 5 giây', 'Thành nào sập trước là thua, mỗi trận tối đa 3 phút']
  }
];

const LEVELS = ['1', '2', '3', '4', '5', '6', '7-9'];
const BOTS = [['easy', 'Dễ'], ['medium', 'Vừa'], ['hard', 'Khó']];
const CODE = /^[A-HJ-NP-Z2-9]{5}$/;
const PLACEHOLDER = 'Gõ pinyin…'; // ngắn để vừa ô trên điện thoại
// dấu do bộ gõ tiếng Việt tạo ra (Telex biến chữ s, f thành dấu sắc, huyền); ü không tính
const VIETNAMESE_MARKS = /[\u0300-\u0303\u0306\u0309\u031b\u0323\u0111]/;

const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = (message, isError) => window.showToast?.(message, isError);

let level = LEVELS.includes(localStorage.getItem('versus_level')) ? localStorage.getItem('versus_level') : '1';
let active = null; // trận đang mở

const needsVip = atLevel => atLevel !== '1' && typeof window.isUserVip === 'function' && !window.isUserVip();

function play(game, request) {
  if (typeof window.isUserLoggedIn === 'function' && !window.isUserLoggedIn()) {
    window.openLoginPrompt?.('chơi Game đối kháng', () => play(game, request));
    return;
  }
  // vào phòng của người khác thì cấp độ là của phòng, máy chủ sẽ kiểm tra
  if (request.mode !== 'join' && needsVip(level)) {
    window.requireVip?.(`Game đối kháng HSK ${level}`);
    return;
  }
  closeVersus();
  active = new Match(game, { game: game.key, level, ...request });
}

export function closeVersus() {
  active?.leave();
}

/** Sảnh của một game: chọn cấp độ, ghép ngẫu nhiên / tạo phòng / đấu máy / nhập mã. */
export function renderLobby(view, key, invite = '') {
  const game = VERSUS_GAMES.find(g => g.key === key);
  const code = String(invite).toUpperCase();
  view.innerHTML = `
    <div class="vs-lobby ga-tone-${game.tone}">
      <aside class="ga-side">
        <div class="ga-card ga-pick">
          <img class="ga-cover" src="/assets/cover_${game.key}.jpg" alt="">
          <span><strong>${game.name}</strong><small>${game.desc}</small></span>
        </div>
        <div class="ga-card vs-rules">
          <h2>Luật chơi</h2>
          <ul>${game.rules.map(r => `<li>${r}</li>`).join('')}</ul>
        </div>
      </aside>
      <section class="ga-card vs-ways">
        ${CODE.test(code) ? `
        <div class="vs-invite">
          <p>Bạn được mời vào phòng <b>${code}</b></p>
          <button type="button" data-join="${code}"><i class="fa-solid fa-door-open"></i> Vào phòng đấu</button>
        </div>` : ''}
        <h2>Cấp độ từ vựng</h2>
        <div class="ga-level-list vs-levels">
          ${LEVELS.map(l => `<button type="button" data-level="${l}" class="${l === level ? 'active' : ''}">HSK ${l}${needsVip(l) ? ' <i class="fa-solid fa-lock"></i>' : ''}</button>`).join('')}
        </div>
        <h2>Chọn cách chơi</h2>
        <button type="button" class="vs-way" data-mode="quick">
          <i class="fa-solid fa-bolt"></i>
          <span><strong>Ghép ngẫu nhiên</strong><small>Đấu với người đang chờ ở cùng cấp độ</small></span>
        </button>
        <button type="button" class="vs-way" data-mode="create">
          <i class="fa-solid fa-user-plus"></i>
          <span><strong>Tạo phòng, mời bạn</strong><small>Gửi đường link hoặc mã phòng cho bạn của bạn</small></span>
        </button>
        <div class="vs-way vs-solo">
          <i class="fa-solid fa-robot"></i>
          <span><strong>Luyện với máy</strong><small>Vào đấu ngay, không cần chờ</small></span>
          <div class="vs-bots">${BOTS.map(([id, label]) => `<button type="button" data-bot="${id}">${label}</button>`).join('')}</div>
        </div>
        <form class="vs-join">
          <label for="vs-code">Có mã phòng?</label>
          <input id="vs-code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QXA">
          <button type="submit">Vào phòng</button>
        </form>
      </section>
    </div>`;

  const lobby = view.querySelector('.vs-lobby');
  lobby.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    const { level: picked, mode, bot, join } = button.dataset;
    if (picked) {
      level = picked;
      localStorage.setItem('versus_level', level);
      lobby.querySelectorAll('[data-level]').forEach(b => b.classList.toggle('active', b === button));
    } else if (mode) play(game, { mode });
    else if (bot) play(game, { mode: 'bot', bot });
    else if (join) play(game, { mode: 'join', code: join });
  });
  lobby.querySelector('.vs-join').addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = lobby.querySelector('#vs-code').value.trim().toUpperCase();
    if (!CODE.test(typed)) return toast('Mã phòng gồm 5 chữ hoặc số.', true);
    play(game, { mode: 'join', code: typed });
  });
}

class Match {
  constructor(game, request) {
    this.game = game;
    this.request = request;
    this.code = request.code || '';
    this.phase = 'lobby'; // lobby → matched → play → over; dead: đã đóng
    this.seat = 0;
    this.matched = false;
    this.ready = false; // game Godot đã tải xong
    this.queue = [];
    this.word = -1;
    this.lockedUntil = 0;
    this.tries = 0;
    this.build();
    this.panel('<div class="vs-ring"></div><h2>Đang kết nối…</h2><div class="vs-actions"><button type="button" data-act="back">Huỷ</button></div>');
    this.connect(request);
  }

  find(selector) {
    return this.el.querySelector(selector);
  }

  build() {
    const el = document.createElement('div');
    el.className = 'vs-screen';
    el.innerHTML = `
      <div class="vs-stage">
        <iframe class="vs-game" src="/godot_versus/index.html?g=${this.game.key}" title="${this.game.name}" allow="autoplay"></iframe>
        <button type="button" class="vs-tap" aria-label="Gõ pinyin" hidden></button>
        <button type="button" class="vs-quit" aria-label="Rời trận"><i class="fa-solid fa-xmark"></i></button>
        <div class="vs-panel" hidden></div>
        <div class="vs-net" hidden></div>
      </div>
      ${this.game.key === 'siege' ? `
      <form class="vs-typing" autocomplete="off">
        <input type="text" name="pinyin" inputmode="latin" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="60" placeholder="${PLACEHOLDER}" aria-label="Gõ pinyin" disabled>
        <button type="submit" class="vs-fire" disabled><i class="fa-solid fa-burst"></i> Bắn</button>
        <button type="button" class="vs-skip" disabled>Bỏ qua</button>
        <p class="vs-ime" hidden>Bộ gõ tiếng Việt đang bật: vẫn chấm được, nhưng tắt đi (Unikey: Ctrl + Shift) sẽ chuẩn hơn.</p>
      </form>` : ''}`;
    document.body.appendChild(el);
    document.body.classList.add('ga-playing', 'vs-playing');
    this.el = el;
    this.frame = this.find('.vs-game');
    this.input = this.find('.vs-typing input');

    el.addEventListener('click', e => this.clicked(e));
    if (this.input) this.buildTyping();

    this.onMessage = e => this.fromGame(e);
    this.onKey = e => this.fromKey(e);
    this.onResize = () => this.layout();
    window.addEventListener('message', this.onMessage);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
    window.visualViewport?.addEventListener('scroll', this.onResize);
    this.layout();
  }

  buildTyping() {
    const form = this.find('.vs-typing');
    // bấm nút không làm mất con trỏ trong ô gõ (bàn phím điện thoại không bị đóng)
    form.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => e.preventDefault()));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.input.value.trim();
      if (text && this.canType()) this.send({ t: 'type', n: this.word, text });
      this.focusInput();
    });
    this.find('.vs-skip').addEventListener('click', () => {
      if (!this.canType()) return;
      this.send({ t: 'skip', n: this.word });
      this.input.value = '';
      this.focusInput();
    });
    this.input.addEventListener('input', () => {
      this.input.classList.remove('vs-wrong');
      const hint = this.find('.vs-ime');
      const hide = !VIETNAMESE_MARKS.test(this.input.value.toLowerCase().normalize('NFD'));
      if (hint.hidden !== hide) {
        hint.hidden = hide;
        this.layout();
      }
    });
    this.find('.vs-tap').addEventListener('click', () => this.focusInput());
  }

  canType() {
    return this.phase === 'play' && this.word >= 0 && Date.now() >= this.lockedUntil;
  }

  focusInput() {
    this.input?.focus({ preventScroll: true });
  }

  /** Bật / tắt ô gõ (chỉ Phá Thành). */
  typing(on) {
    if (!this.input) return;
    const was = !this.input.disabled;
    this.el.querySelectorAll('.vs-typing input, .vs-typing button').forEach((x) => { x.disabled = !on; });
    this.find('.vs-tap').hidden = !on;
    if (on && !was) this.focusInput();
    if (!on) this.input.blur();
  }

  layout() {
    // màn hình luôn vừa phần còn thấy được, kể cả khi bàn phím điện thoại đang mở
    const seen = window.visualViewport;
    if (seen) {
      this.el.style.height = `${seen.height}px`;
      this.el.style.top = `${seen.offsetTop}px`;
    }
    const stage = this.find('.vs-stage');
    const unit = Math.min(stage.clientWidth, stage.clientHeight) / 720; // một đơn vị vẽ của game
    const quit = this.find('.vs-quit');
    quit.style.top = `${Math.round(Math.max(48, 124 * unit))}px`;
    quit.style.right = `${Math.max(6, Math.round(14 * unit))}px`;
  }

  panel(html) {
    const panel = this.find('.vs-panel');
    clearInterval(this.ticker);
    panel.hidden = html === null;
    panel.innerHTML = html === null ? '' : `<div class="vs-box">${html}</div>`;
  }

  net(text) {
    const bar = this.find('.vs-net');
    bar.hidden = !text;
    bar.textContent = text || '';
  }

  clicked(e) {
    if (e.target.closest('.vs-quit')) return this.askQuit();
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'stay') this.panel(null);
    else if (act === 'back') this.leave();
    else if (act === 'bot') play(this.game, { mode: 'bot', bot: 'medium' });
    else if (act === 'login') {
      this.close();
      window.openLoginPrompt?.('chơi Game đối kháng');
    } else if (act === 'copy') {
      const field = this.find('.vs-link input');
      navigator.clipboard?.writeText(field.value)
        .then(() => toast('Đã sao chép đường link mời.'))
        .catch(() => field.select());
    } else if (act === 'share') {
      navigator.share({ title: `${this.game.name} – đấu với mình nhé`, url: this.find('.vs-link input').value }).catch(() => { /* người dùng đóng bảng chia sẻ */ });
    }
  }

  askQuit() {
    if (this.phase !== 'play' && this.phase !== 'matched') return this.leave();
    this.panel(`
      <h2>Rời trận đấu?</h2>
      <p>${this.vsBot ? 'Trận với máy sẽ dừng lại.' : 'Rời bây giờ sẽ tính là bạn thua.'}</p>
      <div class="vs-actions">
        <button type="button" class="vs-main" data-act="stay">Chơi tiếp</button>
        <button type="button" data-act="back">Rời trận</button>
      </div>`);
  }

  showWaiting(message) {
    if (message.kind === 'create') {
      const link = `${location.origin}/games.html#doi-khang/${this.game.key}/${message.code}`;
      this.panel(`
        <p>Mã phòng · HSK ${esc(message.level)}</p>
        <p class="vs-code">${esc(message.code)}</p>
        <p>Gửi đường link cho bạn của bạn, hai người vào đủ là đấu ngay.</p>
        <div class="vs-link"><input type="text" readonly value="${esc(link)}" aria-label="Đường link mời"><button type="button" data-act="copy">Sao chép</button></div>
        <div class="vs-actions">
          ${navigator.share ? '<button type="button" class="vs-main" data-act="share"><i class="fa-solid fa-share-nodes"></i> Gửi cho bạn</button>' : ''}
          <button type="button" data-act="back">Huỷ phòng</button>
        </div>
        <p class="vs-wait">Đang chờ bạn vào phòng…</p>`);
      return;
    }
    this.panel(`
      <div class="vs-ring"></div>
      <h2>Đang tìm đối thủ HSK ${esc(message.level)}…</h2>
      <p class="vs-wait">Đã chờ <b>0</b> giây</p>
      <div class="vs-actions">
        <button type="button" data-act="bot">Đấu với máy luôn</button>
        <button type="button" data-act="back">Huỷ</button>
      </div>`);
    let seconds = 0;
    this.ticker = setInterval(() => {
      const count = this.find('.vs-wait b');
      if (count) count.textContent = ++seconds;
    }, 1000);
  }

  // ---------------- máy chủ

  connect(request) {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/versus`);
    this.ws = ws;
    ws.addEventListener('open', () => ws.send(JSON.stringify({ t: 'hello', token: localStorage.getItem('session_token') || '', ...request })));
    ws.addEventListener('message', (e) => {
      if (ws !== this.ws) return;
      let message;
      try { message = JSON.parse(e.data); } catch { return; }
      this.fromServer(message);
    });
    ws.addEventListener('close', () => { if (ws === this.ws) this.dropped(); });
  }

  send(message) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }

  closeSocket() {
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  fromServer(message) {
    this.tries = 0;
    this.net('');
    switch (message.t) {
      case 'waiting':
        this.code = message.code || this.code;
        return this.showWaiting(message);
      case 'matched':
        this.matched = true;
        this.code = message.code;
        this.seat = message.you;
        this.vsBot = message.players.some(p => p.bot);
        if (this.phase === 'lobby' || this.phase === 'over') this.phase = 'matched';
        this.panel(null);
        this.toGame(message);
        if (this.ready) this.send({ t: 'ready' });
        return;
      case 'countdown':
        this.phase = 'play';
        this.word = -1;
        this.unlock();
        this.panel(null);
        if (this.input) this.input.value = '';
        this.typing(true);
        break;
      case 'q':
        this.phase = 'play';
        if (this.input) {
          this.word = message.n;
          this.input.value = '';
          this.input.classList.remove('vs-wrong');
          this.typing(true);
        }
        break;
      case 'state':
        this.phase = 'play';
        this.typing(true);
        break;
      case 'miss':
        this.shake();
        break;
      case 'lock':
        if (message.seat === this.seat) this.lock(message.ms);
        break;
      case 'end':
        this.phase = 'over';
        this.unlock();
        this.typing(false);
        if (this.input) {
          this.input.value = '';
          this.input.classList.remove('vs-wrong');
          this.input.placeholder = 'Trận đã xong';
          this.find('.vs-ime').hidden = true;
        }
        this.panel(null);
        break;
      case 'error':
        return this.fail(message);
    }
    this.toGame(message);
  }

  /** Rớt mạng: nối lại và lấy lại chỗ của mình (máy chủ giữ chỗ một lúc). */
  dropped() {
    if (this.phase === 'dead') return;
    if (this.phase === 'over') return this.toGame({ t: 'left' });
    if (this.tries >= 8) return this.fail({ message: 'Mất kết nối với máy chủ. Bạn thử lại sau nhé.' });
    this.tries += 1;
    this.net('Mất kết nối, đang nối lại…');
    this.retry = setTimeout(() => this.connect(this.matched ? { ...this.request, mode: 'resume', code: this.code } : this.request), 900 * this.tries);
  }

  fail(message) {
    this.phase = 'dead';
    this.typing(false);
    this.net('');
    this.closeSocket();
    this.panel(`
      <h2>${esc(message.message || 'Có lỗi xảy ra.')}</h2>
      <div class="vs-actions">
        ${['timeout', 'no-room', 'full'].includes(message.code) ? '<button type="button" class="vs-main" data-act="bot">Luyện với máy</button>' : ''}
        ${message.code === 'auth' ? '<button type="button" class="vs-main" data-act="login">Đăng nhập lại</button>' : ''}
        <button type="button" data-act="back">Quay lại</button>
      </div>`);
  }

  shake() {
    if (!this.input) return;
    this.input.classList.remove('vs-wrong');
    void this.input.offsetWidth; // chạy lại hiệu ứng
    this.input.classList.add('vs-wrong');
    this.input.select();
  }

  lock(ms) {
    if (!this.input) return;
    this.lockedUntil = Date.now() + ms;
    this.input.readOnly = true; // không dùng disabled để bàn phím điện thoại khỏi đóng
    this.input.value = '';
    this.input.placeholder = 'Đang bị khóa…';
    clearTimeout(this.unlockTimer);
    this.unlockTimer = setTimeout(() => this.unlock(), ms);
  }

  unlock() {
    clearTimeout(this.unlockTimer);
    this.lockedUntil = 0;
    if (!this.input) return;
    this.input.readOnly = false;
    this.input.placeholder = PLACEHOLDER;
  }

  // ---------------- game Godot

  toGame(message) {
    if (!this.ready) return void this.queue.push(message);
    this.frame.contentWindow?.postMessage({ type: 'vs-msg', json: JSON.stringify(message) }, location.origin);
  }

  fromGame(e) {
    if (e.origin !== location.origin || e.source !== this.frame.contentWindow || !e.data) return;
    const data = e.data;
    if (data.type === 'game-ready') {
      this.ready = true;
      this.queue.splice(0).forEach(message => this.toGame(message));
      if (this.matched) this.send({ t: 'ready' });
    } else if (data.type === 'vs-send' && ['answer', 'rematch'].includes(data.msg?.t)) {
      this.send(data.msg);
    } else if (data.type === 'vs-exit') {
      this.leave();
    } else if (data.type === 'game-word') {
      // ghi vào tiến độ học từ của web
      const record = data.ok ? window.recordWordMemorized : window.recordWordWrong;
      if (data.word && typeof record === 'function') {
        try { record({ word: data.word }); } catch { /* không làm hỏng trận đấu */ }
      }
    }
  }

  fromKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === 'Escape') return this.askQuit();
    if (this.game.key === 'climb' && this.phase === 'play' && /^[1-4a-d]$/i.test(e.key)) {
      this.frame.contentWindow?.postMessage({ type: 'vs-key', key: e.key }, location.origin);
    }
  }

  leave() {
    if (this.phase !== 'dead') this.send({ t: 'leave' });
    this.close();
  }

  close() {
    this.phase = 'dead';
    clearTimeout(this.retry);
    clearTimeout(this.unlockTimer);
    clearInterval(this.ticker);
    this.closeSocket();
    window.removeEventListener('message', this.onMessage);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.onResize);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.visualViewport?.removeEventListener('scroll', this.onResize);
    this.el.remove();
    document.body.classList.remove('ga-playing', 'vs-playing');
    if (active === this) active = null;
  }
}
