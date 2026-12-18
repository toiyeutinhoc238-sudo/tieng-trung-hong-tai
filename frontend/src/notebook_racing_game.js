/**
 * Đua Xe Từ Vựng: lái xe qua 4 làn, chạy vào cổng có nghĩa đúng của từ hiện trên màn hình.
 * Đồ hoạ đơn giản vẽ bằng canvas (không dùng ảnh).
 * Cùng giao diện engine với các game khác: constructor(container, words, onExit, options), start(), stopAndExit().
 */
const W = 480;
const H = 640;
const ROAD_X = 40;
const LANES = 4;
const LANE_W = (W - ROAD_X * 2) / LANES; // 100
const CAR_Y = 520;
const CAR_W = 46;
const CAR_H = 78;
const GATE_H = 96;
const GATE_COLORS = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981'];
const MAX_HEARTS = 3;

const laneX = (lane) => ROAD_X + LANE_W * lane + LANE_W / 2;

function shortMeaning(text) {
  const first = String(text || '').split(/[;；,，/]/)[0].trim();
  return first.length > 26 ? first.slice(0, 25) + '…' : first;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class RacingGameEngine {
  // options.competitive / options.onScore: giống các game thi đấu khác
  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    this.container = containerEl;
    this.words = (Array.isArray(wordsList) ? wordsList : []).filter(w => w && w.word && w.pinyin && w.meaning);
    this.onExit = onExitCallback;
    this.options = options || {};
    this.isRunning = false;
    this.paused = false;
    this.rafId = null;
    this.scoreReported = false;
    this.keyHandler = null;
    this.render();
  }

  render() {
    this.container.innerHTML = `
      <div class="race-wrap" style="position:relative;width:100%;max-width:480px;margin:0 auto;font-family:'Be Vietnam Pro',system-ui,sans-serif;user-select:none;touch-action:manipulation;">
        <div class="race-hud" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 4px;color:#e2e8f0;font-weight:800;font-size:.9rem;">
          <button type="button" id="race-exit" style="background:rgba(148,163,184,.2);color:#e2e8f0;border:1px solid rgba(148,163,184,.4);border-radius:20px;padding:4px 12px;font-weight:800;cursor:pointer;"><i class="fa-solid fa-arrow-left"></i> Đổi game</button>
          <span id="race-hearts" style="letter-spacing:2px;"></span>
          <span>Điểm: <b id="race-score" style="color:#fde047;">0</b></span>
        </div>
        <div style="position:relative;">
          <canvas id="race-canvas" width="${W}" height="${H}" style="display:block;width:100%;aspect-ratio:${W}/${H};max-height:calc(100vh - 150px);margin:0 auto;border-radius:14px;background:#2f6f3a;touch-action:none;"></canvas>
          <div id="race-question" style="position:absolute;left:8px;right:8px;top:8px;background:rgba(15,23,42,.88);border:2px solid rgba(250,204,21,.7);border-radius:14px;padding:6px 10px;text-align:center;color:#fff;pointer-events:none;">
            <div id="race-q-zh" style="font-size:1.9rem;font-weight:900;font-family:'LXGW WenKai Lite','KaiTi',serif;line-height:1.15;"></div>
            <div id="race-q-py" style="font-size:.95rem;color:#fde047;font-weight:700;"></div>
          </div>
          <div id="race-feedback" style="position:absolute;left:0;right:0;top:40%;text-align:center;font-weight:900;font-size:1.15rem;color:#fff;text-shadow:0 2px 6px #000;pointer-events:none;"></div>
          <div id="race-overlay" style="display:none;position:absolute;inset:0;background:rgba(15,23,42,.9);border-radius:14px;color:#fff;text-align:center;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;"></div>
        </div>
        <div style="display:flex;gap:10px;margin-top:8px;">
          <button type="button" id="race-left" style="flex:1;padding:12px;font-size:1.3rem;border-radius:12px;border:none;background:#334155;color:#fff;font-weight:900;cursor:pointer;"><i class="fa-solid fa-arrow-left"></i></button>
          <button type="button" id="race-right" style="flex:1;padding:12px;font-size:1.3rem;border-radius:12px;border:none;background:#334155;color:#fff;font-weight:900;cursor:pointer;"><i class="fa-solid fa-arrow-right"></i></button>
        </div>
        <div style="text-align:center;color:#94a3b8;font-size:.78rem;margin-top:6px;">Dùng phím ← → (hoặc A / D) hoặc bấm nút để đổi làn. Chạy vào cổng có nghĩa đúng. Phím P để tạm dừng.</div>
      </div>`;
    this.canvas = this.container.querySelector('#race-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.$ = (id) => this.container.querySelector(id);
    this.$('#race-exit').addEventListener('click', () => this.stopAndExit());
    this.$('#race-left').addEventListener('click', () => this.move(-1));
    this.$('#race-right').addEventListener('click', () => this.move(1));
    this.canvas.addEventListener('pointerdown', (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.move(e.clientX - r.left < r.width / 2 ? -1 : 1);
    });
  }

  start() {
    if (this.words.length < 4) {
      this.showOverlay('<h3>Chưa đủ từ vựng để chơi</h3><p>Cần ít nhất 4 từ.</p>', true);
      return;
    }
    this.isRunning = true;
    this.paused = false;
    this.ended = false;
    this.scoreReported = false;
    this.score = 0;
    this.combo = 0;
    this.correct = 0;
    this.wrong = 0;
    this.hearts = MAX_HEARTS;
    this.lane = 1;
    this.carX = laneX(1);
    this.speed = 150;
    this.roadOffset = 0;
    this.gate = null;
    this.rows = [];
    this.queue = shuffle(this.words);
    this.qIndex = 0;
    this.shake = 0;
    this.hitFlash = 0;
    this.phase = 'gate';
    this.rowsLeft = 0;
    this.$('#race-overlay').style.display = 'none';
    this.updateHud();
    this.nextQuestion();

    if (!this.keyHandler) {
      this.keyHandler = (e) => {
        if (!this.isRunning) return;
        const k = e.key;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); this.move(-1); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); this.move(1); }
        else if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); this.togglePause(); }
      };
      window.addEventListener('keydown', this.keyHandler, true);
    }
    this.last = performance.now();
    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  togglePause() {
    if (!this.isRunning || this.ended) return;
    this.paused = !this.paused;
    if (this.paused) this.showOverlay('<h2 style="margin:0">⏸️ Tạm dừng</h2><button type="button" class="race-btn" id="race-resume">Chơi tiếp</button>', false, () => this.togglePause());
    else { this.$('#race-overlay').style.display = 'none'; this.last = performance.now(); }
  }

  move(d) {
    if (!this.isRunning || this.paused || this.ended) return;
    this.lane = Math.max(0, Math.min(LANES - 1, this.lane + d));
  }

  nextQuestion() {
    if (this.qIndex >= this.queue.length) { this.queue = shuffle(this.words); this.qIndex = 0; }
    const q = this.queue[this.qIndex++];
    const others = shuffle(this.words.filter(w => w !== q && shortMeaning(w.meaning) !== shortMeaning(q.meaning))).slice(0, 3);
    const options = shuffle([q, ...others]).map(w => ({ text: shortMeaning(w.meaning), isCorrect: w === q }));
    this.question = q;
    this.gate = { y: -GATE_H, options, done: false };
    this.phase = 'gate';
    this.$('#race-q-zh').textContent = q.word;
    this.$('#race-q-py').textContent = q.pinyin;
    this.$('#race-question').style.display = 'block';
  }

  spawnRows() {
    this.phase = 'rows';
    this.rowsLeft = 3;
    this.rows = [];
    for (let i = 0; i < 3; i++) {
      const blocked = new Set();
      const n = Math.random() < 0.5 ? 1 : 2;
      while (blocked.size < n) blocked.add(Math.floor(Math.random() * LANES));
      this.rows.push({ y: -60 - i * 190, blocked: [...blocked], hit: false });
    }
    this.$('#race-question').style.display = 'none';
  }

  resolveGate() {
    const g = this.gate;
    g.done = true;
    const chosen = g.options[this.lane];
    const q = this.question;
    if (chosen.isCorrect) {
      this.correct++;
      this.combo++;
      this.score += 10 + Math.min(this.combo, 10) * 2;
      this.speed = Math.min(300, this.speed + 12);
      this.flash('✔ Chính xác!', '#4ade80');
      if (typeof window.recordWordMemorized === 'function') window.recordWordMemorized(q);
    } else {
      this.wrong++;
      this.combo = 0;
      this.hearts--;
      this.hitFlash = 0.5;
      this.shake = 0.35;
      this.speed = Math.max(130, this.speed - 25);
      const right = g.options.find(o => o.isCorrect);
      this.flash(`✘ Đáp án: ${right.text}`, '#f87171', 2200);
      if (typeof window.recordWordWrong === 'function') window.recordWordWrong(q);
    }
    this.updateHud();
    if (this.hearts <= 0) { this.gameOver(); return; }
    this.spawnRows();
  }

  flash(text, color, ms = 1100) {
    const el = this.$('#race-feedback');
    el.textContent = text;
    el.style.color = color;
    el.style.display = 'block';
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => { el.style.display = 'none'; }, ms);
  }

  updateHud() {
    this.$('#race-hearts').textContent = '❤️'.repeat(Math.max(0, this.hearts)) + '🖤'.repeat(Math.max(0, MAX_HEARTS - this.hearts));
    this.$('#race-score').textContent = this.score;
  }

  loop(now) {
    if (!this.isRunning) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused && !this.ended) this.update(dt);
    this.draw();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    const targetX = laneX(this.lane);
    this.carX += (targetX - this.carX) * Math.min(1, dt * 14);
    this.roadOffset = (this.roadOffset + this.speed * dt) % 80;
    if (this.shake > 0) this.shake -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;

    if (this.phase === 'gate' && this.gate) {
      this.gate.y += this.speed * dt;
      if (!this.gate.done && this.gate.y + GATE_H / 2 >= CAR_Y) this.resolveGate();
    } else if (this.phase === 'rows') {
      for (const row of this.rows) {
        row.y += this.speed * dt;
        if (!row.hit && row.y + 20 >= CAR_Y - CAR_H / 2 && row.y - 20 <= CAR_Y + CAR_H / 2 && row.blocked.includes(this.lane)) {
          row.hit = true;
          this.combo = 0;
          this.shake = 0.25;
          this.hitFlash = 0.3;
          this.speed = Math.max(130, this.speed - 30);
          this.flash('💥 Va chạm! Tránh chướng ngại vật', '#fbbf24', 900);
        }
      }
      if (this.rows.every(r => r.y > H + 30)) this.nextQuestion();
    }
    // gate đã qua màn hình → tiếp tục trượt ra ngoài rồi bỏ
    if (this.gate && this.phase === 'rows') {
      this.gate.y += this.speed * dt;
      if (this.gate.y > H) this.gate = null;
    }
  }

  draw() {
    const c = this.ctx;
    c.save();
    if (this.shake > 0) c.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    // cỏ
    c.fillStyle = '#2f6f3a';
    c.fillRect(0, 0, W, H);
    // đường
    c.fillStyle = '#3b4252';
    c.fillRect(ROAD_X, 0, W - ROAD_X * 2, H);
    // lề đỏ trắng
    for (let y = -80 + this.roadOffset; y < H; y += 40) {
      const red = Math.round((y + 80) / 40) % 2 === 0;
      c.fillStyle = red ? '#ef4444' : '#f8fafc';
      c.fillRect(ROAD_X - 8, y, 8, 40);
      c.fillRect(W - ROAD_X, y, 8, 40);
    }
    // vạch phân làn
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let l = 1; l < LANES; l++) {
      for (let y = -80 + this.roadOffset; y < H; y += 80) c.fillRect(ROAD_X + LANE_W * l - 2, y, 4, 40);
    }
    // cổng đáp án
    if (this.gate) {
      this.gate.options.forEach((o, i) => {
        const x = ROAD_X + LANE_W * i + 4;
        const y = this.gate.y;
        let fill = GATE_COLORS[i];
        if (this.gate.done) fill = o.isCorrect ? '#16a34a' : 'rgba(100,116,139,.8)';
        c.fillStyle = fill;
        this.roundRect(c, x, y, LANE_W - 8, GATE_H, 12);
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,.85)';
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = '#fff';
        c.font = '700 15px "Be Vietnam Pro", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const lines = this.wrap(c, o.text, LANE_W - 22).slice(0, 4);
        const lh = 18;
        lines.forEach((ln, k) => c.fillText(ln, x + (LANE_W - 8) / 2, y + GATE_H / 2 + (k - (lines.length - 1) / 2) * lh));
      });
    }
    // chướng ngại vật
    for (const row of this.rows) {
      for (const l of row.blocked) this.drawCone(c, laneX(l), row.y);
    }
    // xe
    this.drawCar(c, this.carX, CAR_Y);
    if (this.hitFlash > 0) {
      c.fillStyle = `rgba(239,68,68,${Math.min(0.35, this.hitFlash)})`;
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  }

  roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  wrap(c, text, maxW) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (c.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  drawCar(c, x, y) {
    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,.25)';
    this.roundRect(c, -CAR_W / 2 + 3, -CAR_H / 2 + 5, CAR_W, CAR_H, 14);
    c.fill();
    // bánh
    c.fillStyle = '#111827';
    [[-1, -0.28], [1, -0.28], [-1, 0.3], [1, 0.3]].forEach(([sx, sy]) => {
      c.fillRect(sx * (CAR_W / 2) - (sx > 0 ? 3 : 5), sy * CAR_H - 9, 8, 18);
    });
    // thân xe
    c.fillStyle = '#ef4444';
    this.roundRect(c, -CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 14);
    c.fill();
    c.strokeStyle = '#7f1d1d';
    c.lineWidth = 2;
    c.stroke();
    // sọc trắng
    c.fillStyle = '#fff';
    c.fillRect(-5, -CAR_H / 2 + 2, 10, CAR_H - 4);
    // kính
    c.fillStyle = '#1e293b';
    this.roundRect(c, -CAR_W / 2 + 7, -CAR_H / 2 + 14, CAR_W - 14, 16, 5);
    c.fill();
    this.roundRect(c, -CAR_W / 2 + 8, CAR_H / 2 - 24, CAR_W - 16, 11, 4);
    c.fill();
    // đèn
    c.fillStyle = '#fde047';
    c.fillRect(-CAR_W / 2 + 4, -CAR_H / 2 + 2, 8, 5);
    c.fillRect(CAR_W / 2 - 12, -CAR_H / 2 + 2, 8, 5);
    c.restore();
  }

  drawCone(c, x, y) {
    c.save();
    c.translate(x, y);
    c.fillStyle = '#7c2d12';
    c.fillRect(-18, 14, 36, 8);
    c.fillStyle = '#f97316';
    c.beginPath();
    c.moveTo(0, -22);
    c.lineTo(16, 14);
    c.lineTo(-16, 14);
    c.closePath();
    c.fill();
    c.fillStyle = '#fff';
    c.fillRect(-9, -2, 18, 6);
    c.restore();
  }

  showOverlay(html, withExit, onPrimary) {
    const o = this.$('#race-overlay');
    o.innerHTML = html;
    o.style.display = 'flex';
    o.querySelectorAll('.race-btn').forEach(b => {
      b.style.cssText = 'padding:10px 22px;border-radius:12px;border:none;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:900;font-size:1rem;cursor:pointer;';
    });
    const resume = o.querySelector('#race-resume');
    if (resume && onPrimary) resume.addEventListener('click', onPrimary);
    const again = o.querySelector('#race-again');
    if (again) again.addEventListener('click', () => this.start());
    const exit = o.querySelector('#race-leave');
    if (exit) exit.addEventListener('click', () => this.stopAndExit());
    if (withExit && !exit) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'race-btn'; b.textContent = 'Thoát';
      b.style.cssText = 'padding:10px 22px;border-radius:12px;border:none;background:#475569;color:#fff;font-weight:900;cursor:pointer;';
      b.addEventListener('click', () => this.stopAndExit());
      o.appendChild(b);
    }
  }

  gameOver() {
    this.ended = true; // dừng cập nhật, giữ vòng vẽ
    this.reportScore();
    const total = this.correct + this.wrong;
    this.showOverlay(`
      <h2 style="margin:0;font-size:1.6rem;">🏁 Hết lượt!</h2>
      <div style="font-size:2rem;font-weight:900;color:#fde047;">${this.score} điểm</div>
      <div style="font-weight:700;"><span style="color:#4ade80">✔ ${this.correct} câu đúng</span> · <span style="color:#f87171">✘ ${this.wrong} câu sai</span> (${total} câu)</div>
      <div style="display:flex;gap:10px;margin-top:6px;">
        <button type="button" class="race-btn" id="race-again">Chơi lại</button>
        <button type="button" class="race-btn" id="race-leave" style="background:#475569 !important;">Thoát</button>
      </div>`);
  }

  reportScore() {
    if (this.scoreReported || !(this.score > 0) || !this.options.onScore) return;
    this.scoreReported = true;
    this.options.onScore(this.score);
  }

  stopAndExit() {
    this.reportScore();
    this.isRunning = false;
    this.isStopping = true;
    clearTimeout(this.flashTimer);
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.keyHandler) {
      window.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = null;
    }
    const cb = this.onExit;
    this.onExit = null;
    if (typeof cb === 'function') cb();
  }
}
