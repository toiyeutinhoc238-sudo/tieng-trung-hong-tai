/**
 * Tiếng Trung HongTai - Notebook Mini-Game 4: MẠT CHƯỢC NỐI CẶP THẦN TỐC (Hanzi Mahjong / Onet Connect)
 * Giai đoạn: Hoàn thiện nâng cao & Tối ưu hóa trải nghiệm siêu mượt mà
 */

import './notebook_mahjong_game.css';

class MahjongSoundFX {
  constructor() {
    this.ctx = null;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) this.ctx = new AudioContext();
    }
  }

  playTone(freq, type, duration, endFreq = null, gainVal = 0.18) {
    try {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, this.ctx.currentTime + duration);
      }
      gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {}
  }

  playSelect() {
    this.playTone(480, 'sine', 0.09, 680, 0.15);
  }

  playMatch() {
    // Two-tone chime
    this.playTone(523.25, 'triangle', 0.18, 659.25, 0.22); // C5 -> E5
    setTimeout(() => {
      this.playTone(783.99, 'sine', 0.25, 1046.5, 0.25); // G5 -> C6
    }, 60);
  }

  playMismatch() {
    this.playTone(220, 'sawtooth', 0.18, 140, 0.16);
  }

  playPowerup() {
    this.playTone(400, 'sine', 0.28, 880, 0.22);
  }

  playBomb() {
    this.playTone(180, 'sawtooth', 0.35, 60, 0.3);
  }

  playWarning() {
    this.playTone(587.33, 'sine', 0.12, 880, 0.2);
  }

  playUrgentTick() {
    this.playTone(950, 'triangle', 0.06, 1200, 0.06);
  }

  playGameOver() {
    this.playTone(320, 'sawtooth', 0.35, 90, 0.35);
  }
}

const DEFAULT_MAHJONG_WORDS = [
  { word: '苹果', pinyin: 'píngguǒ', meaning: 'quả táo' },
  { word: '香蕉', pinyin: 'xiāngjiāo', meaning: 'quả chuối' },
  { word: '西瓜', pinyin: 'xīguā', meaning: 'dưa hấu' },
  { word: '葡萄', pinyin: 'pútao', meaning: 'quả nho' },
  { word: '学校', pinyin: 'xuéxiào', meaning: 'trường học' },
  { word: '老师', pinyin: 'lǎoshī', meaning: 'giáo viên' },
  { word: '学生', pinyin: 'xuéshēng', meaning: 'học sinh' },
  { word: '朋友', pinyin: 'péngyou', meaning: 'bạn bè' },
  { word: '汉语', pinyin: 'hànyǔ', meaning: 'tiếng Hán' },
  { word: '谢谢', pinyin: 'xièxie', meaning: 'cảm ơn' },
  { word: '再见', pinyin: 'zàijiàn', meaning: 'tạm biệt' },
  { word: '喜欢', pinyin: 'xǐhuan', meaning: 'thích' },
  { word: '喝茶', pinyin: 'hē chá', meaning: 'uống trà' },
  { word: '吃饭', pinyin: 'chī fàn', meaning: 'ăn cơm' },
  { word: '中国', pinyin: 'zhōngguó', meaning: 'Trung Quốc' },
  { word: '高兴', pinyin: 'gāoxìng', meaning: 'vui vẻ' }
];

export class MahjongGameEngine {
  // options.competitive: khoá luật thi đấu (đếm giờ); options.onScore: nhận điểm khi kết thúc lượt
  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    this.options = options;
    this.container = containerEl;
    this.rawWords = Array.isArray(wordsList) && wordsList.length >= 4 ? wordsList : DEFAULT_MAHJONG_WORDS;
    this.onExit = onExitCallback;
    this.sfx = new MahjongSoundFX();

    // Lưới có 1 ô viền trống quanh bàn để đường nối đi vòng ngoài.
    // Bàn chơi luôn 24 quân = 12 cặp: 4 hàng x 6 cột (ngang) hoặc 6 hàng x 4 cột (dọc).
    this.rows = 6;
    this.cols = 8;
    this.grid = [];

    // Core State
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.timeLeft = 100;
    this.timeMax = 100;
    this.pairsLeft = 0;
    this.totalPairs = 0;
    this.isPaused = false;
    this.isRunning = false;
    this.isStopping = false;

    // Play & Speech Modes
    this.playMode = options.competitive ? 'challenge' : localStorage.getItem('mahjong_play_mode') || 'practice';// 'practice' (infinite time) or 'challenge' (countdown timer)
    // Kiểu nối: 'hanzi-meaning' | 'hanzi-pinyin' | 'pinyin-meaning'
    const savedPair = localStorage.getItem('mahjong_pair_mode');
    this.pairMode = ['hanzi-meaning', 'hanzi-pinyin', 'pinyin-meaning'].includes(savedPair) ? savedPair : 'hanzi-meaning';
    this.autoSpeech = localStorage.getItem('mahjong_auto_speech') !== 'false'; // default true

    // Selection
    this.selectedTile = null; // { r, c }
    this.isResolvingMatch = false;
    this.clearedWordsSet = new Set();

    // Powerups
    this.hintCount = 3;
    this.shuffleCount = 3;
    this.bombCount = 2;

    this.timerInterval = null;
    this.toastTimer = null;
    this.boardGen = 0; // tăng mỗi lần chia bàn mới → bỏ qua hẹn giờ còn sót của bàn cũ
    this.resizeObserver = null;
    // Đang thi đếm ngược mà chuyển sang app khác thì tự tạm dừng
    this.onVisibility = () => {
      if (document.hidden && this.isRunning && !this.isPaused && this.playMode === 'challenge') this.togglePause();
    };

    // Pre-warm SpeechSynthesis engine
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
        if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
          window.speechSynthesis.onvoiceschanged = () => {
            try { window.speechSynthesis.getVoices(); } catch (e) {}
          };
        }
      } catch (e) {}
    }

    this.renderLayout();
    this.bindEvents();
  }

  renderLayout() {
    const arena = !!this.options.competitive; // trang Game xếp hạng: khoá đếm ngược, không có "sổ tay"
    const seg = (name, value, current, label) =>
      `<button type="button" data-${name}="${value}" class="${value === current ? 'on' : ''}">${label}</button>`;
    const tool = (id, badge, icon, label, title) => `
      <button type="button" class="mj-tool" id="${id}" title="${title}">
        <span class="mj-tool-face"><i class="fa-solid ${icon}"></i><b class="mj-count" id="${badge}"></b></span>
        <span>${label}</span>
      </button>`;

    this.container.innerHTML = `
      <div class="mj">
        <header class="mj-top">
          <button type="button" id="mahjong-top-back-btn" class="mj-icon-btn" title="Quay lại" aria-label="Quay lại"><i class="fa-solid fa-arrow-left"></i></button>
          <div class="mj-brand"><span class="mj-brand-tile">中</span><strong>Mạt Chược</strong></div>
          <div class="mj-stats">
            <span class="mj-stat" title="Màn chơi">Màn <b id="mahjong-level-badge">1/1</b><small id="mahjong-progress-val"></small></span>
            <span class="mj-stat mj-timer" title="Thời gian còn lại"><i class="fa-solid fa-clock"></i><b id="mahjong-timer-val"></b></span>
            <span class="mj-stat" title="Điểm"><i class="fa-solid fa-star"></i><b id="mahjong-score-val">0</b></span>
            <span class="mj-stat" title="Số cặp còn lại"><i class="fa-solid fa-clone"></i><b id="mahjong-pairs-val">12</b></span>
          </div>
          <div class="mj-actions">
            <button type="button" id="mahjong-settings-btn" class="mj-icon-btn" title="Cài đặt và cách chơi" aria-label="Cài đặt và cách chơi" aria-expanded="false"><i class="fa-solid fa-gear"></i></button>
            <button type="button" id="mahjong-pause-btn" class="mj-icon-btn" title="Tạm dừng" aria-label="Tạm dừng"><i class="fa-solid fa-pause"></i></button>
            ${arena ? '' : '<button type="button" id="mahjong-exit-btn" class="mj-icon-btn mj-exit" title="Thoát về sổ tay" aria-label="Thoát về sổ tay"><i class="fa-solid fa-xmark"></i></button>'}
          </div>
          <div class="mj-settings" id="mahjong-settings" hidden>
            <div>
              <div class="mj-set-label">Nối theo</div>
              <div class="mj-seg">
                ${seg('pair', 'hanzi-meaning', this.pairMode, 'Hán ↔ Nghĩa')}
                ${seg('pair', 'hanzi-pinyin', this.pairMode, 'Hán ↔ Pinyin')}
                ${seg('pair', 'pinyin-meaning', this.pairMode, 'Pinyin ↔ Nghĩa')}
              </div>
            </div>
            ${arena ? '' : `<div>
              <div class="mj-set-label">Thời gian</div>
              <div class="mj-seg">
                ${seg('play', 'practice', this.playMode, 'Không giới hạn')}
                ${seg('play', 'challenge', this.playMode, 'Đếm ngược')}
              </div>
            </div>`}
            <label class="mj-check"><input type="checkbox" id="mahjong-speech-check"${this.autoSpeech ? ' checked' : ''}> Đọc từ khi nối đúng</label>
            <p class="mj-rules">Chọn 2 quân của cùng một từ. Đường nối giữa hai quân chỉ đi qua ô trống và được gấp khúc tối đa 2 lần.</p>
          </div>
        </header>

        <div class="mj-timebar"><span id="mahjong-timebar-fill"></span></div>

        <main class="mj-table" id="mahjong-board-container">
          <canvas id="mahjong-line-canvas" class="mj-lines"></canvas>
          <div id="mahjong-tiles-grid" class="mj-grid"></div>
          <div class="mj-pause" id="mahjong-pause-cover" hidden>
            <strong>Đang tạm dừng</strong>
            <button type="button" id="mahjong-resume-btn" class="mj-btn mj-btn-main">Chơi tiếp</button>
          </div>
        </main>

        <nav class="mj-tools" aria-label="Trợ giúp">
          ${tool('tool-hint', 'badge-hint', 'fa-magnifying-glass', 'Gợi ý', 'Chỉ ra 1 cặp nối được')}
          ${tool('tool-shuffle', 'badge-shuffle', 'fa-shuffle', 'Xáo bài', 'Xáo lại vị trí các quân')}
          ${tool('tool-bomb', 'badge-bomb', 'fa-bomb', 'Bom', 'Phá ngay 1 cặp')}
        </nav>

        <div class="mj-toast" id="mahjong-toast" role="status"></div>

        <div class="mj-modal" id="mahjong-modal-overlay" style="display: none;">
          <div class="mj-card">
            <div id="mahjong-result-icon" class="mj-result-icon">🀄</div>
            <h2 id="mahjong-result-title">Hoàn thành!</h2>
            <p id="mahjong-result-desc"></p>
            <div class="mj-stats3">
              <div class="mj-box"><small>Tổng điểm</small><b id="mahjong-res-score">0</b></div>
              <div class="mj-box"><small>Từ đã nối</small><b id="mahjong-res-pairs">0</b></div>
              <div class="mj-box"><small>Màn đạt được</small><b id="mahjong-res-level">1</b></div>
            </div>
            <div id="mahjong-words-summary-wrap"></div>
            <div class="mj-card-actions">
              <button type="button" id="mahjong-retry-btn" class="mj-btn mj-btn-main"><i class="fa-solid fa-rotate-right"></i> Chơi lại</button>
              ${arena
                ? '<button type="button" id="mahjong-back-hub-btn" class="mj-btn mj-btn-line">Về bảng xếp hạng</button>'
                : '<button type="button" id="mahjong-back-hub-btn" class="mj-btn mj-btn-alt">Đổi trò chơi</button><button type="button" id="mahjong-finish-btn" class="mj-btn mj-btn-line">Quay lại sổ tay</button>'}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    const q = (sel) => this.container.querySelector(sel);
    const on = (sel, fn) => { const el = q(sel); if (el) el.addEventListener('click', fn); };
    const leaveAll = () => {
      this.stopAndExit();
      if (typeof window.exitNotebookGamesHub === 'function') window.exitNotebookGamesHub();
    };

    on('#mahjong-top-back-btn', () => this.stopAndExit());
    on('#mahjong-back-hub-btn', () => this.stopAndExit());
    on('#mahjong-exit-btn', leaveAll);
    on('#mahjong-finish-btn', leaveAll);
    on('#mahjong-retry-btn', () => this.restart());
    on('#mahjong-pause-btn', () => this.togglePause());
    on('#mahjong-resume-btn', () => this.togglePause());
    on('#tool-hint', () => this.useHint());
    on('#tool-shuffle', () => this.useShuffle());
    on('#tool-bomb', () => this.useBomb());

    // Bảng cài đặt (nút bánh răng)
    const panel = q('#mahjong-settings');
    const gear = q('#mahjong-settings-btn');
    const showPanel = (open) => {
      panel.hidden = !open;
      gear.setAttribute('aria-expanded', String(open));
    };
    gear.addEventListener('click', () => showPanel(panel.hidden));
    q('.mj').addEventListener('pointerdown', (e) => {
      if (!panel.hidden && !panel.contains(e.target) && !gear.contains(e.target)) showPanel(false);
    });
    const markOn = (btn) => btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));

    panel.querySelectorAll('[data-pair]').forEach(btn => btn.addEventListener('click', () => {
      if (btn.dataset.pair === this.pairMode) return;
      markOn(btn);
      this.pairMode = btn.dataset.pair;
      localStorage.setItem('mahjong_pair_mode', this.pairMode);
      showPanel(false);
      this.restart(); // ghi điểm ván đang chơi rồi mới chia ván mới
      this.showToast('🔄 Đã đổi kiểu nối, bắt đầu ván mới');
    }));

    panel.querySelectorAll('[data-play]').forEach(btn => btn.addEventListener('click', () => {
      if (this.options.competitive || btn.dataset.play === this.playMode) return;
      markOn(btn);
      this.playMode = btn.dataset.play;
      localStorage.setItem('mahjong_play_mode', this.playMode);
      showPanel(false);
      this.resetTimerAlerts();
      this.updateHUD();
      this.startTimers();
      this.showToast(this.playMode === 'practice' ? '♾️ Không giới hạn thời gian' : '⏱️ Đếm ngược thời gian');
    }));

    const speech = q('#mahjong-speech-check');
    if (speech) {
      speech.addEventListener('change', () => {
        this.autoSpeech = speech.checked;
        localStorage.setItem('mahjong_auto_speech', this.autoSpeech ? 'true' : 'false');
      });
    }
  }

  start() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }

    this.isStopping = false;
    this.scoreReported = false;
    this.isRunning = true;
    this.isPaused = false;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.timeLeft = 100;
    this.timeMax = 100;
    this.hintCount = 3;
    this.shuffleCount = 3;
    this.bombCount = 2;
    this.selectedTile = null;
    this.isResolvingMatch = false;
    this.clearedWordsSet = new Set();

    this.totalWordsCount = (this.rawWords || []).length;
    this.totalLevels = Math.max(1, Math.ceil(this.totalWordsCount / 12));
    this.currentLevel = 1;
    this.unplayedWordsPool = [...(this.rawWords || [])].sort(() => Math.random() - 0.5);
    this.totalUniqueWordsCleared = 0;
    this.currentLevelNewWordsCount = 0;

    const overlay = this.container.querySelector('#mahjong-modal-overlay');
    if (overlay) {
      overlay.style.setProperty('display', 'none', 'important');
    }

    // Warm up speech synthesis on game start for instant 0ms latency
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
        const u = new SpeechSynthesisUtterance('');
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }

    this.resetTimerAlerts();
    this.updatePauseUi();

    this.setBoardShape();
    this.initBoard();
    this.updateHUD();
    this.startTimers();

    // Xoay điện thoại / đổi cỡ cửa sổ → xếp lại quân cho vừa khung
    const table = this.container.querySelector('#mahjong-board-container');
    if (!this.resizeObserver && table && 'ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.isResolvingMatch) this.renderBoard();
      });
      this.resizeObserver.observe(table);
    }
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  startTimers() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (this.playMode === 'practice') return; // Practice mode has infinite time, no countdown
    this.timerInterval = setInterval(() => {
      if (!this.isRunning || this.isPaused) return;
      this.timeLeft--;

      this.handleTimeCountdownAlert(this.timeLeft);

      if (this.timeLeft <= 0) {
        this.gameOver(false);
      }
      this.updateHUD();
    }, 1000);
  }

  handleTimeCountdownAlert(t) {
    const hudTimer = this.container.querySelector('.mj-timer');

    if (t === 60) {
      if (this.sfx && this.sfx.playWarning) this.sfx.playWarning();
      this.showToast('⏳ Còn 60 giây!');
      if (hudTimer) {
        hudTimer.classList.add('timer-warning-60');
        setTimeout(() => hudTimer && hudTimer.classList.remove('timer-warning-60'), 2000);
      }
    } else if (t === 30) {
      if (this.sfx && this.sfx.playWarning) this.sfx.playWarning();
      this.showToast('⚠️ Còn 30 giây! Hãy tăng tốc!');
      if (hudTimer) {
        hudTimer.classList.add('timer-warning-30');
      }
    } else if (t <= 10 && t >= 1) {
      if (this.sfx && this.sfx.playUrgentTick) this.sfx.playUrgentTick();
      if (hudTimer) {
        hudTimer.classList.add('timer-urgent-10');
      }
      this.showCenterCountdownTick(t);
    }
  }

  showCenterCountdownTick(num) {
    let tickEl = this.container.querySelector('.game-center-countdown-tick');
    if (!tickEl) {
      tickEl = document.createElement('div');
      tickEl.className = 'game-center-countdown-tick';
      const board = this.container.querySelector('#mahjong-board-container') || this.container;
      board.appendChild(tickEl);
    }
    tickEl.textContent = num;
    tickEl.classList.remove('tick-anim');
    void tickEl.offsetWidth;
    tickEl.classList.add('tick-anim');
  }

  initBoard() {
    this.boardGen++;
    // Inner grid: (rows - 2) * (cols - 2) = 4 * 6 = 24 tiles -> 12 pairs
    const innerRows = this.rows - 2;
    const innerCols = this.cols - 2;
    const totalInnerTiles = innerRows * innerCols; // 24
    const pairsNeeded = totalInnerTiles / 2; // 12

    if (!this.unplayedWordsPool || this.unplayedWordsPool.length === 0) {
      this.gameOver(true);
      return;
    }

    // Lấy tối đa 12 từ mới từ kho từ vựng chưa ôn
    const newWords = this.unplayedWordsPool.splice(0, Math.min(pairsNeeded, this.unplayedWordsPool.length));
    this.currentLevelNewWordsCount = newWords.length;

    // Nếu màn cuối còn ít hơn 12 từ (ví dụ còn 4 từ), lấy thêm các từ trong danh sách để lấp đầy 12 cặp (24 quân)
    const activeWordsForBoard = [...newWords];
    for (const w of this.rawWords) {
      if (activeWordsForBoard.length >= pairsNeeded) break;
      if (!activeWordsForBoard.some(x => x.word === w.word)) activeWordsForBoard.push(w);
    }
    let fillIdx = 0; // chỉ lặp lại khi kho có ít hơn 12 từ khác nhau
    while (activeWordsForBoard.length < pairsNeeded) {
      const fallbackWord = this.rawWords[fillIdx % this.rawWords.length] || DEFAULT_MAHJONG_WORDS[fillIdx % DEFAULT_MAHJONG_WORDS.length];
      activeWordsForBoard.push(fallbackWord);
      fillIdx++;
    }

    this.totalPairs = pairsNeeded;
    this.pairsLeft = pairsNeeded;

    const tilesList = [];
    for (let i = 0; i < pairsNeeded; i++) {
      const wordObj = activeWordsForBoard[i];
      const pairId = 'pair_' + i + '_' + Date.now();

      const cleanWord = wordObj.word || wordObj.hanzi || wordObj.char || wordObj.text || '汉字';
      const cleanPinyin = wordObj.pinyin || 'hànzì';
      const cleanMeaning = wordObj.meaning || wordObj.vietnamese || wordObj.vi || 'từ vựng';

      const parts = { hanzi: cleanWord, pinyin: cleanPinyin, meaning: cleanMeaning };
      const [t1, t2] = this.pairMode.split('-').map(t => t === 'hanzi' ? 'hanzi' : t);
      [t1, t2].forEach(t => tilesList.push({
        pairId: pairId,
        word: cleanWord,
        text: parts[t],
        type: t,
        pinyin: cleanPinyin,
        meaning: cleanMeaning
      }));
    }

    // Shuffle tiles
    tilesList.sort(() => 0.5 - Math.random());

    // Initialize 2D grid with null borders (row 0, row rows-1, col 0, col cols-1)
    this.grid = [];
    for (let r = 0; r < this.rows; r++) {
      this.grid[r] = [];
      for (let c = 0; c < this.cols; c++) {
        if (r === 0 || r === this.rows - 1 || c === 0 || c === this.cols - 1) {
          this.grid[r][c] = null; // empty perimeter for routing
        } else {
          const item = tilesList.pop();
          this.grid[r][c] = item ? { ...item, r, c } : null;
        }
      }
    }

    // Ensure there's at least one valid move initially
    this.ensureSolvableBoard();
    this.renderBoard();
  }

  ensureSolvableBoard() {
    let moves = this.findAnyValidPair();
    let attempts = 0;
    while (!moves && attempts < 10) {
      // Shuffle inner tiles
      const innerItems = [];
      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          if (this.grid[r][c]) innerItems.push(this.grid[r][c]);
        }
      }
      innerItems.sort(() => 0.5 - Math.random());
      for (let r = 1; r < this.rows - 1; r++) {
        for (let c = 1; c < this.cols - 1; c++) {
          if (this.grid[r][c]) {
            const item = innerItems.pop();
            item.r = r;
            item.c = c;
            this.grid[r][c] = item;
          }
        }
      }
      moves = this.findAnyValidPair();
      attempts++;
    }
  }

  renderBoard() {
    const gridEl = this.container.querySelector('#mahjong-tiles-grid');
    if (!gridEl || !this.grid.length) return;
    // Khung bàn đổi hướng (xoay máy) → chuyển vị lưới, đường nối vẫn giữ nguyên
    if (!this.isResolvingMatch && this.wantPortrait() !== (this.rows > this.cols)) this.transposeGrid();

    const root = this.container.querySelector('.mj');
    if (root) root.dataset.pair = this.pairMode;
    gridEl.innerHTML = '';

    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        const item = this.grid[r][c];
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.id = `tile_${r}_${c}`;
        tile.className = `mj-tile ${item ? 'type-' + item.type : 'cleared'}`;

        if (item) {
          const text = document.createElement('span');
          text.className = 'tile-inner-text';
          text.textContent = item.text;
          const tag = document.createElement('span');
          tag.className = 'tile-type-tag';
          tag.textContent = item.type === 'hanzi' ? 'HÁN' : item.type === 'pinyin' ? 'PINYIN' : 'NGHĨA';
          tile.append(text, tag);
          tile.title = item.text;
          tile.addEventListener('click', (e) => {
            e.preventDefault();
            this.handleTileClick(r, c);
          });
        } else {
          tile.disabled = true;
        }

        gridEl.appendChild(tile);
      }
    }

    this.layoutBoard();
    this.updateSelectionHighlights();
  }

  // Ghép đúng khi cùng một từ, hoặc nội dung quân này đúng là chữ/pinyin/nghĩa của quân kia
  isPair(a, b) {
    if (a.pairId === b.pairId) return true;
    if (a.type === b.type) return false;
    return (b.type === 'hanzi' ? a.word : a[b.type]) === b.text;
  }

  handleTileClick(r, c) {
    if (this.isResolvingMatch || !this.isRunning || this.isPaused) return;
    const clickedItem = this.grid[r][c];
    if (!clickedItem) return;

    if (!this.selectedTile) {
      // First tile selected
      this.sfx.playSelect();
      this.selectedTile = { r, c };
      this.updateSelectionHighlights();
    } else {
      // Second tile clicked
      if (this.selectedTile.r === r && this.selectedTile.c === c) {
        // Deselect current
        this.sfx.playSelect();
        this.selectedTile = null;
        this.updateSelectionHighlights();
        return;
      }

      const firstTile = this.selectedTile;
      const firstItem = this.grid[firstTile.r][firstTile.c];

      if (firstItem && this.isPair(firstItem, clickedItem)) {
        // Same pair vocabulary! Check if path is valid (<= 2 turns)
        const path = this.findOnetPath(firstTile.r, firstTile.c, r, c);
        if (path) {
          this.handleMatch(firstTile, { r, c }, path);
        } else {
          // Blocked path
          this.sfx.playMismatch();
          this.triggerTileShake(r, c);
          this.showToast('⚠️ Bị cản đường! Nối không quá 2 góc gập.');
          this.selectedTile = { r, c };
          this.updateSelectionHighlights();
        }
      } else {
        // Different vocabulary pair
        this.sfx.playMismatch();
        this.triggerTileShake(r, c);
        this.selectedTile = { r, c };
        this.updateSelectionHighlights();
      }
    }
  }

  triggerTileShake(r, c) {
    const tileEl = this.container.querySelector(`#tile_${r}_${c}`);
    if (tileEl) {
      tileEl.classList.remove('shake-tile');
      void tileEl.offsetWidth; // force reflow
      tileEl.classList.add('shake-tile');
      setTimeout(() => tileEl.classList.remove('shake-tile'), 380);
    }
  }

  updateSelectionHighlights() {
    this.container.querySelectorAll('.mj-tile').forEach(t => t.classList.remove('selected', 'hint-pulse'));
    if (this.selectedTile) {
      const selectedEl = this.container.querySelector(`#tile_${this.selectedTile.r}_${this.selectedTile.c}`);
      if (selectedEl) selectedEl.classList.add('selected');
    }
  }

  // ==========================================
  // ONET 3-LINE / 2-TURN PATHFINDING ALGORITHM
  // ==========================================
  findOnetPath(r1, c1, r2, c2) {
    // 1. Direct Line (0 turn)
    if (this.canConnectDirect(r1, c1, r2, c2)) {
      return [{ r: r1, c: c1 }, { r: r2, c: c2 }];
    }

    // 2. One Turn (L shape - 1 turn)
    // Corner A: (r1, c2)
    if (this.isEmptyCell(r1, c2) && this.canConnectDirect(r1, c1, r1, c2) && this.canConnectDirect(r1, c2, r2, c2)) {
      return [{ r: r1, c: c1 }, { r: r1, c: c2 }, { r: r2, c: c2 }];
    }
    // Corner B: (r2, c1)
    if (this.isEmptyCell(r2, c1) && this.canConnectDirect(r1, c1, r2, c1) && this.canConnectDirect(r2, c1, r2, c2)) {
      return [{ r: r1, c: c1 }, { r: r2, c: c1 }, { r: r2, c: c2 }];
    }

    // 3. Two Turns (Z or U shape - 2 turns)
    // Scan horizontal channels (from col 0 to cols-1)
    for (let c = 0; c < this.cols; c++) {
      if (c === c1 || c === c2) continue;
      if (this.isEmptyCell(r1, c) && this.isEmptyCell(r2, c)) {
        if (this.canConnectDirect(r1, c1, r1, c) && this.canConnectDirect(r1, c, r2, c) && this.canConnectDirect(r2, c, r2, c2)) {
          return [{ r: r1, c: c1 }, { r: r1, c }, { r: r2, c }, { r: r2, c: c2 }];
        }
      }
    }

    // Scan vertical channels (from row 0 to rows-1)
    for (let r = 0; r < this.rows; r++) {
      if (r === r1 || r === r2) continue;
      if (this.isEmptyCell(r, c1) && this.isEmptyCell(r, c2)) {
        if (this.canConnectDirect(r1, c1, r, c1) && this.canConnectDirect(r, c1, r, c2) && this.canConnectDirect(r, c2, r2, c2)) {
          return [{ r: r1, c: c1 }, { r, c: c1 }, { r, c: c2 }, { r: r2, c: c2 }];
        }
      }
    }

    return null;
  }

  isEmptyCell(r, c) {
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return true;
    return this.grid[r][c] === null;
  }

  canConnectDirect(r1, c1, r2, c2) {
    if (r1 === r2) {
      const minC = Math.min(c1, c2);
      const maxC = Math.max(c1, c2);
      for (let c = minC + 1; c < maxC; c++) {
        if (!this.isEmptyCell(r1, c)) return false;
      }
      return true;
    }
    if (c1 === c2) {
      const minR = Math.min(r1, r2);
      const maxR = Math.max(r1, r2);
      for (let r = minR + 1; r < maxR; r++) {
        if (!this.isEmptyCell(r, c1)) return false;
      }
      return true;
    }
    return false;
  }

  handleMatch(tile1, tile2, path) {
    this.isResolvingMatch = true;
    const gen = this.boardGen;
    const item1 = this.grid[tile1.r][tile1.c];
    const item2 = this.grid[tile2.r][tile2.c];
    this.sfx.playMatch();

    const points = 25 + this.combo * 10;
    this.score += points;
    this.combo++;
    this.pairsLeft--;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    // Track cleared word: lấy theo quân chữ Hán (nếu có)
    const main = [item1, item2].find(i => i && i.type === 'hanzi') || item1;
    const matchedHanzi = (main && main.word) || '';

    if (matchedHanzi) {
      this.clearedWordsSet.add(matchedHanzi);
      if (typeof window.recordWordMemorized === 'function') {
        window.recordWordMemorized({ word: matchedHanzi, pinyin: main.pinyin, meaning: main.meaning });
      }
    }

    // Highlight matched glow
    const el1 = this.container.querySelector(`#tile_${tile1.r}_${tile1.c}`);
    const el2 = this.container.querySelector(`#tile_${tile2.r}_${tile2.c}`);
    [el1, el2].forEach(el => {
      if (!el) return;
      el.classList.remove('selected', 'hint-pulse');
      el.classList.add('matched-glow');
    });

    // Draw Smooth Neon Laser beam
    this.drawLaserPath(path);
    this.popPoints(points, tile2);
    this.updateHUD(); // điểm và số cặp đổi ngay, không đợi hết hiệu ứng

    // Pronounce Hanzi INSTANTLY upon matching (0-delay native speech synthesis, no waiting for network)
    if (this.autoSpeech && matchedHanzi) {
      this.speakWordInstant(matchedHanzi);
    }

    // Vanish animation after brief laser show
    setTimeout(() => {
      if (el1) el1.classList.add('matched-vanish');
      if (el2) el2.classList.add('matched-vanish');
    }, 180);

    setTimeout(() => {
      if (gen !== this.boardGen || !this.isRunning) return; // đã chơi lại / thoát / hết giờ
      this.clearLaserPath();
      this.grid[tile1.r][tile1.c] = null;
      this.grid[tile2.r][tile2.c] = null;
      this.selectedTile = null;
      this.isResolvingMatch = false;

      this.renderBoard();
      this.updateHUD();

      if (this.pairsLeft <= 0) {
        this.totalUniqueWordsCleared += this.currentLevelNewWordsCount;
        if (this.unplayedWordsPool && this.unplayedWordsPool.length > 0) {
          // QUA MÀN TIẾP THEO
          this.currentLevel++;
          this.sfx.playPowerup();
          this.timeLeft = Math.min(150, this.timeLeft + 50); // Thêm 50s thưởng

          // Trợ giúp KHÔNG hồi lại: cả ván chỉ có số lượt cố định
          this.showToast(`🎉 Qua màn ${this.currentLevel - 1}! Sang màn ${this.currentLevel}/${this.totalLevels}`);
          this.initBoard();
          this.updateHUD();
        } else {
          // HOÀN THÀNH TẤT CẢ CÁC MÀN
          this.gameOver(true);
        }
      } else {
        // Auto check if any valid moves remain
        const remainingMoves = this.findAnyValidPair();
        if (!remainingMoves && this.pairsLeft > 0) {
          this.showToast('🔄 Hết đường nối, tự xáo lại bàn bài');
          this.autoShuffleBoard();
        }
      }
    }, 380);
  }

  speakWordInstant(text) {
    if (!text) return;
    const cleanWord = String(text).replace(/<[^>]*>/g, '').replace(/[\(\uff08][^\)\uff09]*[\)\uff09]/g, '').trim();
    if (!cleanWord) return;

    // 1. Instant zero-latency native Web Speech API (runs 100% on device with 0 network lag)
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(cleanWord);
        u.lang = 'zh-CN';
        u.rate = 0.95;
        u.pitch = 1.0;
        const voices = window.speechSynthesis.getVoices();
        if (voices && voices.length > 0) {
          const zhVoice = voices.find(v => v.lang === 'zh-CN' || v.lang === 'zh' || (v.lang && v.lang.startsWith('zh')));
          if (zhVoice) u.voice = zhVoice;
        }
        window.speechSynthesis.speak(u);
        return;
      } catch (e) {
        console.warn('Mahjong speakWordInstant error:', e);
      }
    }

    // 2. Global speakWordInstant helper
    if (typeof window.speakWordInstant === 'function') {
      try {
        window.speakWordInstant(cleanWord);
        return;
      } catch (e) {}
    }

    // 3. Fallback to global speakText if Web Speech API is not supported
    if (typeof window.speakText === 'function') {
      try {
        window.speakText(cleanWord);
      } catch (e) {}
    }
  }

  // ==========================================
  // LASER BEAM RENDERING ENGINE (ULTRA SMOOTH)
  // ==========================================
  getPointCoordinates(r, c) {
    const container = this.container.querySelector('#mahjong-board-container');
    const gridEl = this.container.querySelector('#mahjong-tiles-grid');
    if (!container || !gridEl) return { x: 0, y: 0 };

    const cRect = container.getBoundingClientRect();
    const gRect = gridEl.getBoundingClientRect();
    const center = (rr, cc) => {
      const el = this.container.querySelector(`#tile_${rr}_${cc}`);
      if (!el) return null;
      const t = el.getBoundingClientRect();
      return { x: t.left + t.width / 2 - cRect.left, y: t.top + t.height / 2 - cRect.top };
    };

    const inner = center(r, c);
    if (inner) return inner;

    // Điểm trên đường vòng ngoài (hàng/cột viền): lệch ra ngoài mép bàn một chút
    const OUT = 14;
    let x;
    if (c === 0) x = gRect.left - cRect.left - OUT;
    else if (c === this.cols - 1) x = gRect.right - cRect.left + OUT;
    else x = center(1, c)?.x ?? 0;

    let y;
    if (r === 0) y = gRect.top - cRect.top - OUT;
    else if (r === this.rows - 1) y = gRect.bottom - cRect.top + OUT + 4;
    else y = center(r, 1)?.y ?? 0;

    return { x, y };
  }

  drawLaserPath(path) {
    const canvas = this.container.querySelector('#mahjong-line-canvas');
    const container = this.container.querySelector('#mahjong-board-container');
    if (!canvas || !container || !path || path.length < 2) return;

    const w = container.clientWidth;
    const h = container.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); // đặt lại kích thước cũng xoá luôn nét cũ
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const points = path.map(p => this.getPointCoordinates(p.r, p.c));
    const stroke = (width, color, glow) => {
      ctx.save();
      ctx.beginPath();
      points.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      if (glow) { ctx.shadowColor = '#ffcc33'; ctx.shadowBlur = glow; }
      ctx.stroke();
      ctx.restore();
    };

    // Đường nối vàng kim: quầng sáng + lõi
    stroke(12, 'rgba(255, 204, 51, 0.45)', 18);
    stroke(5, '#ffd23f', 8);
    stroke(2, '#fffbe6', 0);

    points.forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#fffbe6';
      ctx.fill();
    });
  }

  clearLaserPath() {
    const canvas = this.container.querySelector('#mahjong-line-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  // ==========================================
  // POWERUPS & HELPERS
  // ==========================================
  findAnyValidPair() {
    for (let r1 = 1; r1 < this.rows - 1; r1++) {
      for (let c1 = 1; c1 < this.cols - 1; c1++) {
        const item1 = this.grid[r1][c1];
        if (!item1) continue;

        for (let r2 = 1; r2 < this.rows - 1; r2++) {
          for (let c2 = 1; c2 < this.cols - 1; c2++) {
            if (r1 === r2 && c1 === c2) continue;
            const item2 = this.grid[r2][c2];
            if (!item2 || !this.isPair(item1, item2)) continue;

            const path = this.findOnetPath(r1, c1, r2, c2);
            if (path) {
              return { tile1: { r: r1, c: c1 }, tile2: { r: r2, c: c2 }, path };
            }
          }
        }
      }
    }
    return null;
  }

  useHint() {
    if (!this.isRunning || this.isPaused) return;
    if (this.hintCount <= 0) {
      this.showToast('Đã dùng hết Kính Lúp gợi ý!');
      return;
    }

    const match = this.findAnyValidPair();
    if (match) {
      this.hintCount--;
      this.sfx.playPowerup();
      const el1 = this.container.querySelector(`#tile_${match.tile1.r}_${match.tile1.c}`);
      const el2 = this.container.querySelector(`#tile_${match.tile2.r}_${match.tile2.c}`);
      if (el1) el1.classList.add('hint-pulse');
      if (el2) el2.classList.add('hint-pulse');
      this.updateHUD();
    } else {
      this.showToast('Không còn cặp nối trực tiếp, hãy dùng Gió Lốc đảo bài!');
    }
  }

  useShuffle() {
    if (!this.isRunning || this.isPaused) return;
    if (this.shuffleCount <= 0) {
      this.showToast('Đã dùng hết Gió Lốc đảo bài!');
      return;
    }

    this.shuffleCount--;
    this.sfx.playPowerup();
    this.autoShuffleBoard();
    this.updateHUD();
    this.showToast('🌪️ Đã xáo trộn lại toàn bộ bàn cờ!');
  }

  autoShuffleBoard() {
    const currentTiles = [];
    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        if (this.grid[r][c]) currentTiles.push(this.grid[r][c]);
      }
    }

    currentTiles.sort(() => 0.5 - Math.random());

    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        if (this.grid[r][c]) {
          const item = currentTiles.pop();
          item.r = r;
          item.c = c;
          this.grid[r][c] = item;
        }
      }
    }

    this.ensureSolvableBoard();
    this.selectedTile = null;
    this.renderBoard();
  }

  useBomb() {
    if (!this.isRunning || this.isPaused) return;
    if (this.bombCount <= 0) {
      this.showToast('Đã dùng hết Bom Thần Kỳ!');
      return;
    }

    for (let r1 = 1; r1 < this.rows - 1; r1++) {
      for (let c1 = 1; c1 < this.cols - 1; c1++) {
        const item1 = this.grid[r1][c1];
        if (!item1) continue;

        for (let r2 = 1; r2 < this.rows - 1; r2++) {
          for (let c2 = 1; c2 < this.cols - 1; c2++) {
            if (r1 === r2 && c1 === c2) continue;
            const item2 = this.grid[r2][c2];
            if (item2 && this.isPair(item1, item2)) {
              this.bombCount--;
              this.sfx.playBomb();
              this.handleMatch({ r: r1, c: c1 }, { r: r2, c: c2 }, [{ r: r1, c: c1 }, { r: r2, c: c2 }]);
              this.showToast('💣 Bom Thần Kỳ đã hóa giải 1 cặp!');
              return;
            }
          }
        }
      }
    }
  }

  updateHUD() {
    const set = (sel, value) => {
      const el = this.container.querySelector(sel);
      if (el) el.textContent = value;
    };

    set('#mahjong-score-val', this.score);
    set('#mahjong-pairs-val', this.pairsLeft);
    set('#mahjong-level-badge', `${this.currentLevel}/${this.totalLevels}`);

    const matchedInLevel = Math.floor((this.totalPairs - this.pairsLeft) * (this.currentLevelNewWordsCount / this.totalPairs));
    const totalDone = Math.min(this.totalWordsCount, this.totalUniqueWordsCleared + (matchedInLevel || 0));
    set('#mahjong-progress-val', `${totalDone}/${this.totalWordsCount} từ`);

    const practice = this.playMode === 'practice';
    const t = Math.max(0, this.timeLeft);
    this.timeMax = Math.max(this.timeMax, t);
    set('#mahjong-timer-val', practice ? '∞' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);

    const root = this.container.querySelector('.mj');
    if (root) {
      root.classList.toggle('is-practice', practice);
      root.classList.toggle('is-low', !practice && t <= 30);
      root.classList.toggle('is-urgent', !practice && t <= 10);
    }
    const fill = this.container.querySelector('#mahjong-timebar-fill');
    if (fill) fill.style.transform = `scaleX(${practice ? 1 : t / this.timeMax})`;

    [['#tool-hint', '#badge-hint', this.hintCount], ['#tool-shuffle', '#badge-shuffle', this.shuffleCount], ['#tool-bomb', '#badge-bomb', this.bombCount]]
      .forEach(([btn, badge, n]) => {
        set(badge, n);
        this.container.querySelector(btn)?.classList.toggle('is-empty', n <= 0);
      });
  }

  // Thông báo đè lên thanh trên cùng: không che quân bài và nút trợ giúp
  showToast(msg) {
    const el = this.container.querySelector('#mahjong-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
  }

  togglePause() {
    if (!this.isRunning) return;
    this.isPaused = !this.isPaused;
    this.updatePauseUi();
  }

  reportScore() {
    if (this.scoreReported || !(this.score > 0) || !this.options.onScore) return;
    this.scoreReported = true;
    this.options.onScore(this.score);
  }

  gameOver(isVictory) {
    this.reportScore();
    this.isRunning = false;
    if (this.timerInterval) clearInterval(this.timerInterval);

    const overlay = this.container.querySelector('#mahjong-modal-overlay');
    if (!overlay) return;
    const set = (sel, value) => {
      const el = overlay.querySelector(sel);
      if (el) el.textContent = value;
    };

    overlay.style.setProperty('display', 'flex', 'important');
    if (isVictory) {
      if (this.sfx && this.sfx.playMatch) this.sfx.playMatch();
    } else {
      if (this.sfx && this.sfx.playGameOver) this.sfx.playGameOver();
    }

    set('#mahjong-result-icon', isVictory ? '👑' : '⏰');
    set('#mahjong-result-title', isVictory ? 'Đại sư Mạt Chược!' : 'Hết giờ!');
    set('#mahjong-result-desc', isVictory
      ? `Bạn đã qua cả ${this.totalLevels} màn với ${this.totalWordsCount} từ vựng.`
      : `Còn ${this.pairsLeft} cặp trên bàn. Dùng Gợi ý và Xáo bài để nối nhanh hơn nhé!`);
    set('#mahjong-res-score', this.score);
    set('#mahjong-res-pairs', `${Math.min(this.clearedWordsSet.size, this.totalWordsCount)}/${this.totalWordsCount}`);
    set('#mahjong-res-level', `${this.currentLevel}/${this.totalLevels}`);

    // Render danh sách từ vựng Đúng / Sai
    const summaryWrap = overlay.querySelector('#mahjong-words-summary-wrap');
    if (summaryWrap) {
      this.renderWordSummaryList(summaryWrap, this.rawWords, this.clearedWordsSet);
    }
  }

  renderWordSummaryList(containerEl, allWords, correctWordsSet) {
    if (!containerEl) return;
    const total = allWords.length;
    const correctCount = allWords.filter(w => correctWordsSet.has(w.word)).length;
    const wrongCount = total - correctCount;

    containerEl.innerHTML = `
      <div class="game-results-word-summary">
        <div class="summary-tabs-header">
          <button type="button" class="summary-tab-btn active" data-tab="all">
            <i class="fa-solid fa-list-check"></i> Tất cả (${total})
          </button>
          <button type="button" class="summary-tab-btn correct-tab" data-tab="correct">
            <i class="fa-solid fa-circle-check"></i> Đúng (${correctCount})
          </button>
          <button type="button" class="summary-tab-btn wrong-tab" data-tab="wrong">
            <i class="fa-solid fa-circle-xmark"></i> Sai / Cần ôn (${wrongCount})
          </button>
        </div>
        <div class="summary-words-list"></div>
      </div>
    `;

    const listEl = containerEl.querySelector('.summary-words-list');
    const renderItems = (filter) => {
      listEl.innerHTML = '';
      const filtered = allWords.filter(w => {
        const isCor = correctWordsSet.has(w.word);
        if (filter === 'correct') return isCor;
        if (filter === 'wrong') return !isCor;
        return true;
      });

      if (filtered.length === 0) {
        listEl.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 20px; font-size: 0.85rem;">Không có từ vựng nào trong mục này.</div>`;
        return;
      }

      filtered.forEach(w => {
        const isCor = correctWordsSet.has(w.word);
        const card = document.createElement('div');
        card.className = `summary-word-card ${isCor ? 'is-correct' : 'is-wrong'}`;
        card.innerHTML = `
          <div class="sw-badge ${isCor ? 'badge-correct' : 'badge-wrong'}">
            <i class="fa-solid fa-${isCor ? 'check' : 'xmark'}"></i> ${isCor ? 'Đúng' : 'Sai'}
          </div>
          <div class="sw-main">
            <div class="sw-hanzi">${w.word}</div>
            <div class="sw-pinyin">${w.pinyin ? `[ ${w.pinyin} ]` : ''}</div>
            <div class="sw-meaning">${w.meaning || ''}</div>
          </div>
          <button type="button" class="sw-speak-btn" title="Nghe phát âm">
            <i class="fa-solid fa-volume-high"></i>
          </button>
        `;
        const speakBtn = card.querySelector('.sw-speak-btn');
        if (speakBtn) {
          speakBtn.onclick = (e) => {
            e.stopPropagation();
            this.speakWordInstant(w.word);
          };
        }
        listEl.appendChild(card);
      });
    };

    renderItems('all');

    containerEl.querySelectorAll('.summary-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        containerEl.querySelectorAll('.summary-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderItems(btn.dataset.tab);
      });
    });
  }

  restart() {
    this.reportScore();
    const overlay = this.container.querySelector('#mahjong-modal-overlay');
    if (overlay) {
      overlay.style.setProperty('display', 'none', 'important');
    }
    this.start();
  }

  stopAndExit() {
    if (this.isStopping) return; // onExit gọi ngược lại → bỏ qua, tránh ghi "chưa thuộc" 2 lần
    this.isStopping = true;
    // Khi thoát đột ngột: nếu còn các quân bài dở dang trên bàn chưa nối được, ghi nhận là Chưa thuộc!
    if (this.grid && typeof window.recordWordWrong === 'function') {
      const remainingMap = new Map();
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const item = this.grid[r] ? this.grid[r][c] : null;
          if (item && item.word && (!this.clearedWordsSet || !this.clearedWordsSet.has(item.word))) {
            remainingMap.set(item.word, item);
          }
        }
      }
      remainingMap.forEach(item => {
        window.recordWordWrong({ word: item.word, pinyin: item.pinyin, meaning: item.meaning });
      });
    }

    this.reportScore();
    this.isRunning = false;
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    clearTimeout(this.toastTimer);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    document.removeEventListener('visibilitychange', this.onVisibility);
    const overlay = this.container.querySelector('#mahjong-modal-overlay');
    if (overlay) {
      overlay.style.setProperty('display', 'none', 'important');
    }
    if (typeof this.onExit === 'function') {
      this.onExit();
    }
  }

  // Khung cao hơn rộng (điện thoại dọc) → 4 cột x 6 hàng, còn lại 6 cột x 4 hàng
  wantPortrait() {
    const table = this.container.querySelector('#mahjong-board-container');
    if (!table || !table.clientWidth) return window.innerHeight > window.innerWidth;
    return table.clientHeight > table.clientWidth * 1.05;
  }

  setBoardShape() {
    const portrait = this.wantPortrait();
    this.rows = portrait ? 8 : 6;
    this.cols = portrait ? 6 : 8;
  }

  transposeGrid() {
    const { rows, cols } = this;
    this.grid = Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, (_, r) => {
      const item = this.grid[r][c];
      if (item) { item.r = c; item.c = r; }
      return item;
    }));
    this.rows = cols;
    this.cols = rows;
    if (this.selectedTile) this.selectedTile = { r: this.selectedTile.c, c: this.selectedTile.r };
  }

  // Tính cỡ quân vừa khít khung bàn (không phải cuộn) rồi co chữ cho vừa từng quân
  layoutBoard() {
    const table = this.container.querySelector('#mahjong-board-container');
    const gridEl = this.container.querySelector('#mahjong-tiles-grid');
    if (!table || !gridEl || !table.clientWidth) return;

    const cols = this.cols - 2;
    const rows = this.rows - 2;
    const style = getComputedStyle(table);
    const width = table.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const height = table.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 6; // 6px: cạnh ngọc hàng cuối
    const colGap = Math.max(6, Math.min(14, Math.round(width / 80)));
    const rowGap = colGap + 4;

    let tw = Math.floor((width - colGap * (cols - 1)) / cols);
    let th = Math.floor((height - rowGap * (rows - 1)) / rows);
    tw = Math.max(40, Math.min(tw, Math.floor(th * 1.5), 176));
    th = Math.max(36, Math.min(th, Math.floor(tw * 1.35), 190));

    gridEl.style.gridTemplateColumns = `repeat(${cols}, ${tw}px)`;
    gridEl.style.gridAutoRows = `${th}px`;
    gridEl.style.gap = `${rowGap}px ${colGap}px`;
    gridEl.querySelectorAll('.mj-tile:not(.cleared)').forEach(tile => this.fitTileText(tile, tw, th));
  }

  fitTileText(tile, tw, th) {
    const text = tile.querySelector('.tile-inner-text');
    if (!text) return;
    tile.classList.remove('mj-clamp');
    const hanzi = tile.classList.contains('type-hanzi');
    const chars = [...text.textContent].length;
    const tag = tile.querySelector('.tile-type-tag');
    const tagHeight = tag && tag.offsetHeight ? tag.offsetHeight + 2 : 0;
    const maxW = tw - 10;
    const maxH = th - 8 - tagHeight;

    text.style.width = `${maxW}px`;
    text.classList.toggle('wrap', hanzi && chars > 4); // tới 4 chữ Hán: giữ một hàng
    let size = hanzi
      ? Math.floor(Math.min(th * 0.48, maxW / Math.min(Math.max(chars, 1), 4)))
      : Math.floor(Math.max(12, Math.min(th * 0.24, tw * 0.19, 26)));
    const min = hanzi ? 13 : 10;
    text.style.fontSize = `${size}px`;
    while (size > min && (text.scrollWidth > maxW + 1 || text.offsetHeight > maxH)) {
      size -= 1;
      text.style.fontSize = `${size}px`;
    }
    if (text.offsetHeight > maxH) { // nghĩa quá dài: cắt gọn, rê chuột vẫn xem đủ
      tile.classList.add('mj-clamp');
      text.style.webkitLineClamp = String(Math.max(2, Math.floor(maxH / (size * 1.2))));
    }
  }

  popPoints(points, cell) {
    const table = this.container.querySelector('#mahjong-board-container');
    if (!table) return;
    const { x, y } = this.getPointCoordinates(cell.r, cell.c);
    const el = document.createElement('span');
    el.className = 'mj-pop';
    el.textContent = `+${points}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    table.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  resetTimerAlerts() {
    this.container.querySelector('.mj-timer')?.classList.remove('timer-warning-60', 'timer-warning-30', 'timer-urgent-10');
  }

  updatePauseUi() {
    const btn = this.container.querySelector('#mahjong-pause-btn');
    if (btn) btn.innerHTML = `<i class="fa-solid fa-${this.isPaused ? 'play' : 'pause'}"></i>`;
    const cover = this.container.querySelector('#mahjong-pause-cover');
    if (cover) cover.hidden = !this.isPaused; // che kín bàn để không nhìn bài khi đang dừng
  }
}
