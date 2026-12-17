/* ==========================================================================
   QUẢN LÝ NHÀ HÀNG (餐厅经理) — V4 Full Engine
   Tải 9 file cấu hình JSON độc lập tại /data/restaurant/*.json
   ========================================================================== */

import './shop_engine.css';
import './restaurant_game.css';
import { restaurantUI } from './restaurant_ui.js';
import { restaurantMap } from './restaurant_map.js';
import { makeCloud } from './shop_engine.js';

const SAVE_PREFIX = 'restaurant_save_';
const DATA_BASE = '/data/restaurant/';
const DATA_FILES = [
  'ingredients', 'recipes', 'tables', 'upgrades', 'staff',
  'hotTiers', 'dialogues', 'reviews', 'progression'
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = (arr) => (arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null);

const GUEST_FACES = ['👩', '👨', '👧', '👦', '👩‍🦰', '🧑‍🦱', '👵', '👴', '👩‍💼', '🧑‍🎓'];

function getOwnerKey() {
  try {
    const u = JSON.parse(localStorage.getItem('user') || localStorage.getItem('currentUser') || 'null');
    return u && u.email ? String(u.email).toLowerCase().trim() : 'guest';
  } catch {
    return 'guest';
  }
}

function speakZh(text, enabled = true) {
  if (!enabled || !text || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  } catch {}
}

class SoundFX {
  constructor() { this.enabled = true; this.ctx = null; }
  beep(freq = 560, dur = 0.08, type = 'sine', vol = 0.12) {
    if (!this.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(); o.stop(this.ctx.currentTime + dur);
    } catch {}
  }
  pop() { this.beep(620, 0.06, 'triangle', 0.1); }
  coin() { this.beep(880, 0.07, 'sine', 0.12); setTimeout(() => this.beep(1180, 0.12, 'sine', 0.12), 75); }
  ding() { this.beep(784, 0.12, 'triangle', 0.14); }
  warn() { this.beep(260, 0.14, 'sawtooth', 0.09); }
}

class RestaurantGame {
  constructor() {
    this.data = {};
    this.sfx = new SoundFX();
    this.showPinyin = true;
    this.panelKey = null;

    // Live runtime state (non-persisted or transient per-day)
    this.groups = [];
    this.orders = [];
    this.incidents = [];
    this.pendingDelivery = null; // { items: {}, arriveIn: sec, ready: bool }
    this.dirtyStack = 0;
    this.nextId = 1;
    this.spawnTimer = 3;
    this.incidentTimer = 14;
    this.staffTimer = 0;
    this.lastTick = performance.now();

    // Persisted state
    this.state = this.defaultState();
    const { cloud } = makeCloud('restaurant');
    this.cloudApi = cloud;
    this.cloud = { checked: false, loggedIn: false, offline: false, name: '', picture: '', best: null, history: [] };
  }

  defaultState() {
    return {
      day: 1,
      minutes: 9 * 60, // 09:00 -> 22:00 (780 min)
      isOpen: false,
      money: 1200,
      level: 1,
      exp: 0,
      hotPoints: 0,
      ratingSum: 25,
      ratingCount: 5,
      activeDishes: ['DISH_01', 'DISH_02'],
      inventory: {
        ING_05: 20, ING_06: 20, ING_16: 20, ING_17: 20,
        ING_01: 8, ING_02: 8, ING_07: 10, ING_15: 10, ING_18: 10,
        DRK_01: 15
      },
      unlockedTables: ['TBL_01', 'TBL_02', 'TBL_03', 'TBL_04'],
      upgrades: { UPG_TBL_QUAL: 1, UPG_STOVE: 1, UPG_WAREHOUSE: 1, UPG_DECOR: 1 },
      staff: {
        CHAR_MAIN: { hired: true, capLv: 1, speedLv: 1 },
        STAFF_CHEF: { hired: true, capLv: 1, speedLv: 1 }
      },
      reviews: [],
      tasksDone: {},
      dayStats: { revenue: 0, served: 0, hotGain: 0, incidentsFixed: 0, dishesWashed: 0, newReviews: [] }
    };
  }

  async init() {
    const loaded = await Promise.all(
      DATA_FILES.map((name) => fetch(`${DATA_BASE}${name}.json`).then((r) => r.json()))
    );
    DATA_FILES.forEach((name, idx) => { this.data[name] = loaded[idx]; });
    this.ingMap = Object.fromEntries(this.data.ingredients.map((i) => [i.id, i]));
    this.recMap = Object.fromEntries(this.data.recipes.map((r) => [r.id, r]));
    this.tblMap = Object.fromEntries(this.data.tables.map((t) => [t.id, t]));

    this.loadSave();
    this.initTableRuntime();
    this.mountUI();
    this.renderAll();
    this.initCloud().catch(() => {});

    const loop = (now) => {
      const dt = Math.min(0.25, (now - this.lastTick) / 1000);
      this.lastTick = now;
      this.tick(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  initTableRuntime() {
    this.tableRT = {};
    this.data.tables.forEach((t) => {
      this.tableRT[t.id] = {
        state: this.state.unlockedTables.includes(t.id) ? 'Table_Available' : 'Table_Locked',
        group: null,
        orderId: null,
        waitSec: 0,
        maxWait: 45,
        eatSec: 0,
        eatTotal: 14,
        thirsty: false,
        waterBonus: false,
        bill: 0,
        dishesOnTable: []
      };
    });
  }

  // ---------- SAVE / LOAD & CLOUD SYNC ----------
  saveKey() { return SAVE_PREFIX + getOwnerKey(); }
  cloudSave(s) {
    return {
      v: 1,
      updatedAt: s.updatedAt || Date.now(),
      day: s.day,
      money: s.money,
      level: s.level,
      exp: s.exp,
      hotPoints: s.hotPoints,
      ratingSum: s.ratingSum,
      ratingCount: s.ratingCount,
      activeDishes: s.activeDishes,
      inventory: s.inventory,
      unlockedTables: s.unlockedTables,
      upgrades: s.upgrades,
      staff: s.staff,
      reviews: Array.isArray(s.reviews) ? s.reviews.slice(0, 60) : [],
      tasksDone: s.tasksDone || {}
    };
  }
  applyLoadedState(raw) {
    if (!raw || typeof raw !== 'object') return false;
    this.state = {
      ...this.defaultState(),
      ...raw,
      upgrades: { ...this.defaultState().upgrades, ...(raw.upgrades || {}) },
      staff: { ...this.defaultState().staff, ...(raw.staff || {}) },
      inventory: { ...(raw.inventory || this.defaultState().inventory) },
      dayStats: { revenue: 0, served: 0, hotGain: 0, incidentsFixed: 0, dishesWashed: 0, newReviews: [] },
      isOpen: false,
      minutes: 9 * 60
    };
    if (!Array.isArray(this.state.unlockedTables) || !this.state.unlockedTables.length) {
      this.state.unlockedTables = ['TBL_01', 'TBL_02', 'TBL_03', 'TBL_04'];
    }
    if (!Array.isArray(this.state.activeDishes) || !this.state.activeDishes.length) {
      this.state.activeDishes = ['DISH_01', 'DISH_02'];
    }
    return true;
  }
  async initCloud() {
    let data;
    try {
      data = await this.cloudApi.getProgress();
    } catch {
      this.cloud.checked = true;
      this.cloud.offline = true;
      return;
    }
    this.cloud.checked = true;
    if (!data || !data.loggedIn) return;
    this.cloud.loggedIn = true;
    this.cloud.best = data.best || null;
    this.cloud.history = Array.isArray(data.history) ? data.history : [];

    const server = data.save && data.save.v === 1 ? data.save : null;
    let local = null;
    try { local = JSON.parse(localStorage.getItem(this.saveKey()) || 'null'); } catch {}
    const sTime = server ? Number(server.updatedAt) || 0 : -1;
    const lTime = local ? Number(local.updatedAt) || 0 : -1;

    if (!this.state.isOpen) {
      if (server && sTime >= lTime) {
        this.applyLoadedState(server);
        try { localStorage.setItem(this.saveKey(), JSON.stringify(this.state)); } catch {}
        this.initTableRuntime();
        this.renderAll();
      } else if (local && lTime > sTime) {
        this.cloudApi.post({ save: this.cloudSave(local) }).catch(() => {});
      }
    }
  }
  save() {
    if (this.state.isOpen) return null;
    this.state.v = 1;
    this.state.updatedAt = Date.now();
    try {
      localStorage.setItem(this.saveKey(), JSON.stringify(this.state));
    } catch {}
    if (this.cloud && this.cloud.loggedIn) this.cloudApi.post({ save: this.cloudSave(this.state) }).catch(() => {});
    return this.state;
  }
  loadSave() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.saveKey()) || 'null');
      this.applyLoadedState(raw);
    } catch {}
  }

  // ---------- FORMULAS (V4 SPEC) ----------
  maxMenuSlots() {
    return clamp(3 + Math.floor((this.state.level - 1) / 10), 3, 12);
  }
  expNeeded(lv = this.state.level) {
    return Math.round(120 + (lv - 1) * 85);
  }
  addExp(amount) {
    this.state.exp += amount;
    while (this.state.level < 100 && this.state.exp >= this.expNeeded(this.state.level)) {
      this.state.exp -= this.expNeeded(this.state.level);
      this.state.level += 1;
      this.sfx.coin();
      this.toast(`🎉 Chúc mừng lên cấp Lv.${this.state.level}! Số ô thực đơn: ${this.maxMenuSlots()} món.`);
    }
  }
  hotTierObj() {
    const tiers = this.data.hotTiers || [];
    let cur = tiers[0] || { tier: 0, label: 'Bậc 0', threshold: 0, totalBonus: 0 };
    for (const t of tiers) {
      if (this.state.hotPoints >= t.threshold) cur = t;
    }
    return cur;
  }
  decorHotBonus() {
    const lv = this.state.upgrades.UPG_DECOR || 1;
    return [0, 0.05, 0.12, 0.2, 0.3][lv - 1] || 0;
  }
  storageCap() {
    const lv = this.state.upgrades.UPG_WAREHOUSE || 1;
    return [200, 300, 420, 580, 800][lv - 1] || 200;   // khớp mô tả trong upgrades.json
  }
  storageUsed() {
    return Object.values(this.state.inventory).reduce((s, v) => s + (Number(v) || 0), 0);
  }
  stoveCount() {
    return this.state.upgrades.UPG_STOVE || 1;
  }
  cookSpeedMult() {
    const chef = this.state.staff.STAFF_CHEF || { speedLv: 1 };
    const red = [0, 0.08, 0.16, 0.24, 0.32][(chef.speedLv || 1) - 1] || 0;
    return 1 - red;
  }
  eatSpeedMult() {
    const lv = this.state.upgrades.UPG_TBL_QUAL || 1;
    return [1, 1.1, 1.15, 1.2, 1.25][lv - 1] || 1;
  }
  avgRating() {
    if (!this.state.ratingCount) return 5.0;
    return clamp(this.state.ratingSum / this.state.ratingCount, 1, 5);
  }
  formatClock() {
    const m = Math.floor(this.state.minutes);
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  isHired(staffId) {
    return !!(this.state.staff[staffId] && this.state.staff[staffId].hired);
  }

  // ---------- GAME TICK ----------
  tick(dt) {
    // tạm dừng như các game kia khi đang ở màn hình chờ, đang mở cửa sổ hoặc ẩn tab
    if (this.titleVisible() || document.hidden) return;
    this.mapTick(dt);   // nhân vật đi trên bản đồ (không phụ thuộc đang mở cửa hay chưa)
    // Delivery timer runs even before opening
    if (this.pendingDelivery && !this.pendingDelivery.ready) {
      this.pendingDelivery.arriveIn -= dt;
      if (this.pendingDelivery.arriveIn <= 0) {
        this.pendingDelivery.ready = true;
        this.sfx.ding();
        this.toast('📦 Xe hàng đã tới cổng! Vào trạm Phục vụ bấm “Nhận hàng vào kho”.');
        this.renderHotspots();
      }
    }

    if (!this.state.isOpen || this.modalOpen()) return;

    // Advance clock: 1 real sec = 3.5 game mins (~3.7 mins per day 09:00-22:00)
    this.state.minutes += dt * 3.5;
    if (this.state.minutes >= 22 * 60) {
      this.state.minutes = 22 * 60;
      if (!this.closed) this.stopSeating();
    }
    if (this.closed && !this.tablesBusy()) {
      this.endDay();
      return;
    }

    // Spawn customer groups (influenced by Hot Tier bonus up to +7%)
    this.spawnTimer -= dt;
    if (!this.closed && this.spawnTimer <= 0 && this.groups.length < 3) {
      this.spawnGroup();
      const hotBonus = (this.hotTierObj().totalBonus || 0) / 100;
      const baseInterval = Math.max(5, 11 - this.state.unlockedTables.length * 0.25);
      this.spawnTimer = baseInterval / (1 + hotBonus);
    }

    // Kitchen cooking queue (parallel up to stoveCount)
    const maxStoves = this.stoveCount();
    let cookingNow = 0;
    this.orders.forEach((ord) => {
      if (ord.status === 'ready') return;
      ord.items.forEach((it) => {
        if (it.done) return;
        if (it.cooking) {
          cookingNow += 1;
          it.elapsed += dt;
          if (it.elapsed >= it.duration) {
            it.elapsed = it.duration;
            it.done = true;
            it.cooking = false;
            cookingNow -= 1;
          }
        }
      });
    });
    this.orders.forEach((ord) => {
      if (ord.status === 'ready') return;
      ord.items.forEach((it) => {
        if (!it.done && !it.cooking && cookingNow < maxStoves) {
          it.cooking = true;
          cookingNow += 1;
        }
      });
      if (ord.items.every((it) => it.done)) {
        if (ord.status !== 'ready') {
          ord.status = 'ready';
          this.sfx.ding();
        }
      } else if (ord.items.some((it) => it.cooking || it.done)) {
        ord.status = 'cooking';
      }
    });

    // Update active tables
    Object.entries(this.tableRT).forEach(([tid, rt]) => {
      if (rt.state === 'Table_WaitingFood') {
        rt.waitSec += dt;
      } else if (rt.state === 'Table_Dining') {
        rt.eatSec += dt * this.eatSpeedMult();
        // Random thirst bubble mid-meal
        if (!rt.thirsty && !rt.waterBonus && rt.eatSec > rt.eatTotal * 0.35 && rt.eatSec < rt.eatTotal * 0.7 && Math.random() < dt * 0.14) {
          rt.thirsty = true;
        }
        if (rt.eatSec >= rt.eatTotal) {
          rt.thirsty = false;
          rt.state = 'Table_Payment';
          this.sfx.pop();
        }
      }
    });

    // Random floor incidents (broken glass / spill) when guests are dining
    const diningCount = Object.values(this.tableRT).filter((r) => r.state === 'Table_Dining').length;
    if (diningCount > 0 && this.incidents.length < 2) {
      this.incidentTimer -= dt;
      if (this.incidentTimer <= 0) {
        this.spawnIncident();
        this.incidentTimer = 18 + Math.random() * 14;
      }
    }

    // Automated hired staff actions every 1.6s
    this.staffTimer += dt;
    if (this.staffTimer >= 1.6) {
      this.staffTimer = 0;
      this.runStaffAutomation();
    }

    // Periodic lightweight re-render (every ~0.25s)
    this._uiAcc = (this._uiAcc || 0) + dt;
    if (this._uiAcc >= 0.25) {
      this._uiAcc = 0;
      this.renderAll();
    }
  }

  runStaffAutomation() {
    // Waiter (STAFF_WAITER): auto-serve ready orders & pour water
    if (this.isHired('STAFF_WAITER')) {
      const readyOrd = this.orders.find((o) => o.status === 'ready');
      if (readyOrd) { this.serveOrder(readyOrd.id, true); return; }
      const thirstyTid = Object.keys(this.tableRT).find((tid) => this.tableRT[tid].thirsty);
      if (thirstyTid) { this.pourWater(thirstyTid, true); return; }
    }
    // Cashier (STAFF_CASHIER): auto-checkout with +10% tip
    if (this.isHired('STAFF_CASHIER')) {
      const payTid = Object.keys(this.tableRT).find((tid) => this.tableRT[tid].state === 'Table_Payment');
      if (payTid) { this.completePayment(payTid, true); return; }
    }
    // Cleaner (STAFF_CLEANER): auto-clear tables & floor incidents
    if (this.isHired('STAFF_CLEANER')) {
      if (this.incidents.length) { this.fixIncident(this.incidents[0].id, true); return; }
      const cleanTid = Object.keys(this.tableRT).find((tid) => this.tableRT[tid].state === 'Table_Cleaning');
      if (cleanTid) { this.cleanTable(cleanTid, true); return; }
    }
    // Dishwasher (STAFF_DISH): auto-wash dirty stack
    if (this.isHired('STAFF_DISH') && this.dirtyStack > 0) {
      this.dirtyStack = Math.max(0, this.dirtyStack - 2);
      this.state.dayStats.dishesWashed += 1;
    }
  }

  // ---------- GROUPS & SEATING (NO WAITING TIMER OUTSIDE) ----------
  spawnGroup() {
    const unlockedSeats = this.state.unlockedTables.map((id) => this.tblMap[id]?.seats || 2);
    const maxSeats = Math.max(2, ...unlockedSeats);
    const size = clamp(1 + Math.floor(Math.random() * Math.min(maxSeats, 6)), 1, maxSeats);
    const faces = Array.from({ length: Math.min(size, 3) }, () => pick(GUEST_FACES)).join('');
    this.groups.push({
      id: `GRP_${this.nextId++}`,
      size,
      faces,
      profile: this.newCustomer(),
      waiting: false
    });
    this.sfx.pop();
    this.renderEntrance();
  }

  findAvailableTable(size) {
    const cands = this.state.unlockedTables
      .map((id) => this.tblMap[id])
      .filter((t) => t && this.tableRT[t.id].state === 'Table_Available' && t.seats >= size)
      .sort((a, b) => a.seats - b.seats);
    return cands[0] || null;
  }

  seatGroup(gid, tid) {
    const idx = this.groups.findIndex((g) => g.id === gid);
    if (idx < 0) return;
    const grp = this.groups.splice(idx, 1)[0];
    const rt = this.tableRT[tid];
    rt.state = 'Table_Occupied';
    rt.group = grp;
    rt.waitSec = 0;
    rt.eatSec = 0;
    rt.thirsty = false;
    rt.waterBonus = false;
    rt.dishesOnTable = [];
    rt.dlg = null;
    this.state.dayStats.spawned += 1;
    this.sfx.pop();
    speakZh('这边请！', this.sfx.enabled);
    this.floatFx(tid, `👥 ${grp.size}位入座`);
    if (this.spawnWalkers) this.spawnWalkers(tid, grp, 'in');
    this.renderEntrance();
    this.renderTables();
  }

  // ---------- ORDERING ----------
  openOrderModal(tid) {
    this.panelKey = null;
    const t = this.tblMap[tid];
    const rt = this.tableRT[tid];
    if (!rt || rt.state !== 'Table_Occupied') return;

    const dishPool = this.state.activeDishes.map((id) => this.recMap[id]).filter(Boolean);
    if (!dishPool.length) return this.toast('Thực đơn chưa có món nào!', true);

    const numDishes = clamp(Math.min(rt.group.size, 3), 1, 3);
    const chosen = [];
    for (let i = 0; i < numDishes; i++) {
      const rec = pick(dishPool);
      const note = Math.random() < 0.35 && rec.removeOpts.length ? pick(rec.removeOpts) : '';
      chosen.push({ rec, note });
    }
    const unlockedDrinks = this.data.ingredients.filter((i) => i.isDrink && i.unlockLv <= this.state.level && (this.state.inventory[i.id] || 0) > 0);
    const drink = unlockedDrinks.length && Math.random() < 0.65 ? pick(unlockedDrinks) : null;

    // Check ingredient stock
    const needed = {};
    chosen.forEach(({ rec }) => {
      rec.ingredients.forEach((ing) => { needed[ing.id] = (needed[ing.id] || 0) + ing.qty; });
    });
    if (drink) needed[drink.id] = (needed[drink.id] || 0) + 1;
    const missing = Object.entries(needed).filter(([id, qty]) => (this.state.inventory[id] || 0) < qty);

    const orderZh = `服务员，我们要${chosen.map((c) => c.rec.zh).join('、')}${drink ? `，再来一杯${drink.zh}` : ''}！`;
    const orderPin = `Fúwùyuán, wǒmen yào ${chosen.map((c) => c.rec.pinyin).join(', ')}${drink ? `, zài lái yī bēi ${drink.pinyin}` : ''}!`;
    speakZh(orderZh, this.sfx.enabled);

    const bill = chosen.reduce((s, c) => s + c.rec.price, 0) + (drink ? drink.sell : 0);

    this.openModal(`📝 Ghi Order · ${esc(t.label)}`, `
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${esc(orderZh)}">🔊</button>
        <div class="rs-card-meta">${rt.group.faces} Khách gọi món:</div>
        <div class="rs-dlg-zh">${esc(orderZh)}</div>
        ${this.showPinyin ? `<div class="rs-dlg-pin">${esc(orderPin)}</div>` : ''}
        <div class="rs-dlg-vi">Phục vụ ơi, cho chúng tôi ${chosen.map((c) => c.rec.vi + (c.note ? ` (${c.note})` : '')).join(', ')}${drink ? ` + 1 ${drink.vi}` : ''}!</div>
      </div>
      <div class="rs-grid" style="margin-bottom:10px">
        ${chosen.map((c) => `
          <div class="rs-card">
            <div class="rs-card-top"><span class="rs-card-ico">${c.rec.icon}</span><div><div class="rs-card-title">${esc(c.rec.vi)}</div><div class="rs-card-zh">${esc(c.rec.zh)}</div></div></div>
            <div class="rs-card-meta">Giá: ¥${c.rec.price} · Nấu ${c.rec.cookTime}s ${c.note ? `<br>📌 ${esc(c.note)}` : ''}</div>
          </div>`).join('')}
        ${drink ? `
          <div class="rs-card">
            <div class="rs-card-top"><span class="rs-card-ico">${drink.icon}</span><div><div class="rs-card-title">${esc(drink.vi)}</div><div class="rs-card-zh">${esc(drink.zh)}</div></div></div>
            <div class="rs-card-meta">Đồ uống · Giá: ¥${drink.sell}</div>
          </div>` : ''}
      </div>
      ${missing.length ? `
        <div class="rs-dlg-box" style="background:#fef2f2;border-color:#fca5a5">
          <b>⚠️ Thiếu nguyên liệu trong kho:</b>
          ${missing.map(([id, q]) => `${this.ingMap[id]?.vi || id} (cần ${q}, còn ${this.state.inventory[id] || 0})`).join(', ')}
        </div>` : ''}
      <div style="display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap">
        <b>Tổng đơn: ¥${bill}</b>
        <button type="button" class="rs-btn green" id="btn-ord-confirm" ${missing.length ? 'disabled' : ''} style="padding:10px 20px">🍳 下单 · Chuyển bếp nấu</button>
        ${missing.length ? '<button type="button" class="rs-btn" id="btn-ord-shop">🏪 Mua nguyên liệu ngay</button>' : ''}
      </div>
    `);
    this.bindSayButtons();
    const shopBtn = document.getElementById('btn-ord-shop');
    if (shopBtn) shopBtn.onclick = () => this.openPanel('shop');
    document.getElementById('btn-ord-confirm').onclick = () => {
      if (missing.length) return;
      Object.entries(needed).forEach(([id, qty]) => { this.state.inventory[id] = Math.max(0, (this.state.inventory[id] || 0) - qty); });
      const speedMult = this.cookSpeedMult();
      const ordItems = chosen.map((c) => ({
        icon: c.rec.icon,
        name: c.rec.vi,
        duration: Math.max(2.5, c.rec.cookTime * speedMult),
        elapsed: 0,
        cooking: false,
        done: false
      }));
      if (drink) {
        ordItems.push({ icon: drink.icon, name: drink.vi, duration: 1.5, elapsed: 1.5, cooking: false, done: true });
      }
      const ordId = `ORD_${this.nextId++}`;
      this.orders.push({ id: ordId, tableId: tid, tableNum: t.num, items: ordItems, bill, status: 'queued' });
      rt.state = 'Table_WaitingFood';
      rt.orderId = ordId;
      rt.bill = bill;
      rt.lines = [...chosen.map((c) => c.rec), ...(drink ? [drink] : [])].reduce((list, item) => {
        const same = list.find((l) => l.vi === item.vi);
        if (same) same.qty += 1;
        else list.push({ icon: item.icon, vi: item.vi, zh: item.zh, unit: item.sell ?? item.price, qty: 1 });
        return list;
      }, []);
      rt.waitSec = 0;
      rt.maxWait = 45 + ordItems.length * 8;
      this.sfx.pop();
      this.closeModal();
      this.renderOrderBar();
      this.renderTables();
    };
  }

  serveOrder(ordId, auto = false) {
    const idx = this.orders.findIndex((o) => o.id === ordId);
    if (idx < 0) return;
    const ord = this.orders[idx];
    if (ord.status !== 'ready') {
      if (!auto) this.toast('🍳 Bếp đang chế biến món cho Bàn ' + ord.tableNum + '...');
      return;
    }
    this.orders.splice(idx, 1);
    const rt = this.tableRT[ord.tableId];
    rt.state = 'Table_Dining';
    rt.eatSec = 0;
    rt.eatTotal = 13 + ord.items.length * 2;
    rt.dishesOnTable = ord.items.map((i) => i.icon);
    if (!auto) {
      this.sfx.ding();
      speakZh('您的菜齐了，请慢用！', this.sfx.enabled);
    }
    this.floatFx(ord.tableId, '🍽️ 上菜!');
    this.renderOrderBar();
    this.renderTables();
  }

  // ---------- INCIDENTS (THIRST / BROKEN GLASS / SPILL) ----------
  openWaterModal(tid) {
    this.panelKey = null;
    const t = this.tblMap[tid];
    const zh = '服务员，麻烦倒点儿水！';
    const pin = 'Fúwùyuán, máfan dào diǎnr shuǐ!';
    speakZh(zh, this.sfx.enabled);
    this.openModal(`💧 Khách xin nước · ${esc(t.label)}`, `
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${esc(zh)}">🔊</button>
        <div class="rs-dlg-zh">${esc(zh)}</div>
        ${this.showPinyin ? `<div class="rs-dlg-pin">${esc(pin)}</div>` : ''}
        <div class="rs-dlg-vi">Phục vụ ơi, phiền rót giúp chút nước nhé!</div>
      </div>
      <div style="text-align:center">
        <button type="button" class="rs-btn blue" id="btn-pour-water" style="padding:10px 22px">💧 倒水 · Rót nước ngay (+15 Hot 🔥)</button>
      </div>
    `);
    this.bindSayButtons();
    document.getElementById('btn-pour-water').onclick = () => {
      this.pourWater(tid, false);
      this.closeModal();
    };
  }

  pourWater(tid, auto = false) {
    const rt = this.tableRT[tid];
    if (!rt || !rt.thirsty) return;
    rt.thirsty = false;
    rt.waterBonus = true;
    this.addHot(15);
    this.state.dayStats.incidentsFixed += 1;
    if (!auto) this.sfx.ding();
    this.floatFx(tid, '💧 +15🔥');
    this.renderTables();
  }

  spawnIncident() {
    const type = Math.random() < 0.5 ? 'broken' : 'spill';
    const [x, y] = this.floorSpot();   // một ô sàn thoáng trên bản đồ
    this.incidents.push({
      id: `INC_${this.nextId++}`,
      type,
      x: Math.round(x),
      y: Math.round(y)
    });
    this.sfx.warn();
    this.renderIncidents();
  }

  openIncidentModal(incId) {
    this.panelKey = null;
    const inc = this.incidents.find((x) => x.id === incId);
    if (!inc) return;
    const isBroken = inc.type === 'broken';
    const zh = isBroken ? '不好意思，杯子打碎了！' : '地上洒了汤，小心滑倒！';
    const pin = isBroken ? 'Bù hǎoyìsi, bēizi dǎsuì le!' : 'Dìshàng sǎ le tāng, xiǎoxīn huádǎo!';
    const vi = isBroken ? 'Xin lỗi, ly bị làm vỡ rồi!' : 'Sàn nhà bị đổ canh, cẩn thận trơn trượt!';
    speakZh(zh, this.sfx.enabled);

    this.openModal(isBroken ? '💥 Sự cố bể ly / chén' : '🧹 Sự cố sàn nhà bị bẩn', `
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${esc(zh)}">🔊</button>
        <div class="rs-dlg-zh">${esc(zh)}</div>
        ${this.showPinyin ? `<div class="rs-dlg-pin">${esc(pin)}</div>` : ''}
        <div class="rs-dlg-vi">${esc(vi)}</div>
      </div>
      <div style="text-align:center">
        <button type="button" class="rs-btn green" id="btn-fix-inc" style="padding:10px 22px">
          ${isBroken ? '🧹 Quét dọn mảnh vỡ (+10 EXP)' : '🧽 Lau sạch sàn nhà (+10 EXP)'}
        </button>
      </div>
    `);
    this.bindSayButtons();
    document.getElementById('btn-fix-inc').onclick = () => {
      this.fixIncident(inc.id, false);
      this.closeModal();
    };
  }

  fixIncident(incId, auto = false) {
    const idx = this.incidents.findIndex((x) => x.id === incId);
    if (idx < 0) return;
    this.incidents.splice(idx, 1);
    this.addExp(10);
    this.state.dayStats.incidentsFixed += 1;
    if (!auto) {
      this.sfx.ding();
      this.toast('✨ Đã dọn dẹp sạch sẽ! Khách hàng rất hài lòng.');
    }
    this.renderIncidents();
  }

  completePayment(tid, auto = false) {
    const rt = this.tableRT[tid];
    if (!rt || rt.state !== 'Table_Payment') return;
    if (this.spawnWalkers && rt.group) this.spawnWalkers(tid, rt.group, 'out');
    const tip = (auto ? Math.round(rt.bill * 0.1) : 0) + (this.state.upgrades.UPG_TBL_QUAL >= 5 ? Math.round(rt.bill * 0.1) : 0);
    const totalEarned = rt.bill + tip;
    this.state.money += totalEarned;
    this.state.dayStats.revenue += totalEarned;
    this.state.dayStats.served += 1;
    this.addExp(24 + rt.group.size * 5);

    // Calculate star rating (1-5) & pick matching Gen Z review!
    const waitRatio = rt.waitSec / Math.max(1, rt.maxWait);
    let stars = 5;
    if (waitRatio > 1.35) stars = 2;
    else if (waitRatio > 1.0) stars = 3;
    else if (waitRatio > 0.72 && !rt.waterBonus) stars = 4;
    if (this.incidents.length >= 2) stars = Math.max(1, stars - 1);

    // hội thoại thanh toán sai thì khách chấm thấp hơn
    if (!auto && rt.dlg) {
      stars = Math.max(1, stars - Math.min(2, rt.dlg.wrong));
      this.state.dayStats.dlgTotal += 1;
      if (!rt.dlg.wrong) this.state.dayStats.dlgFirst += 1;
    }
    this.state.dayStats.starSum += stars;
    this.recordReview(stars);

    rt.state = 'Table_Cleaning';
    rt.group = null;
    rt.dishesOnTable = [];
    this.sfx.coin();
    this.floatFx(tid, `+¥${totalEarned} ${'★'.repeat(stars)}`);
    this.save();
    this.renderHUD();
    this.renderTables();
  }

  recordReview(stars) {
    this.state.ratingSum += stars;
    this.state.ratingCount += 1;
    const baseHot = { 5: 75, 4: 50, 3: 15, 2: -15, 1: -30 }[stars] || 0;
    const actualHot = baseHot > 0 ? Math.round(baseHot * (1 + this.decorHotBonus())) : baseHot;
    this.addHot(actualHot);

    const pool = this.data.reviews.filter((r) => r.stars === stars);
    const rev = pick(pool) || { stars, zh: '菜很好吃！', pinyin: 'Cài hěn hǎochī!', vi: 'Món ăn rất ngon!', slang: '' };
    const entry = { ...rev, day: this.state.day };
    this.state.reviews.unshift(entry);
    if (this.state.reviews.length > 60) this.state.reviews.length = 60;
    this.state.dayStats.newReviews.unshift(entry);
  }

  addHot(delta) {
    this.state.hotPoints = Math.max(0, this.state.hotPoints + delta);
    this.state.dayStats.hotGain += delta;
  }

  // ---------- CLEANING & DISHWASHING ----------
  cleanTable(tid, auto = false) {
    const rt = this.tableRT[tid];
    if (!rt || rt.state !== 'Table_Cleaning') return;
    rt.state = 'Table_Available';
    this.dirtyStack += 1;
    this.addExp(8);
    if (!auto) this.sfx.pop();
    this.floatFx(tid, '✨ 已清理');
    this.renderTables();
    this.renderHotspots();
  }

  washDishesManual() {
    if (this.dirtyStack <= 0) return this.toast('🧼 Khu rửa chén (洗碗区) đã sạch bong!');
    const n = this.dirtyStack;
    this.dirtyStack = 0;
    this.state.dayStats.dishesWashed += n;
    this.addExp(n * 4);
    this.sfx.ding();
    this.toast(`🧼 Đã rửa sạch ${n} chồng bát đĩa tại 洗碗区 (+${n * 4} EXP)!`);
    this.renderHotspots();
  }

  // ---------- DELIVERY ----------
  receiveDelivery() {
    if (!this.pendingDelivery || !this.pendingDelivery.ready) return;
    Object.entries(this.pendingDelivery.items).forEach(([id, qty]) => {
      this.state.inventory[id] = (this.state.inventory[id] || 0) + qty;
    });
    this.pendingDelivery = null;
    this.sfx.coin();
    this.toast('📦 Đã nhập toàn bộ hàng hóa vào kho (仓库)!');
    this.save();
    this.renderHotspots();
  }

  // ---------- 7 BOTTOM DOCK PANELS ----------
  openPanel(panel) {
    this.sfx.pop();
    this.panelKey = panel;
    if (panel === 'shop') return this.renderShopPanel();
    if (panel === 'warehouse') return this.renderWarehousePanel();
    if (panel === 'menu') return this.renderMenuPanel();
    if (panel === 'handbook') return this.renderHandbookPanel();
    if (panel === 'staff') return this.renderStaffPanel();
    if (panel === 'upgrade') return this.renderUpgradePanel();
    if (panel === 'tasks') return this.renderTasksPanel();
  }

  renderShopPanel(filter = 'all') {
    const groups = ['all', ...new Set(this.data.ingredients.map((i) => i.group))];
    const list = filter === 'all' ? this.data.ingredients : this.data.ingredients.filter((i) => i.group === filter);
    const freeSpace = this.storageCap() - this.storageUsed();

    this.openModal('🏪 Cửa hàng nguyên liệu · 商店', `
      <div class="rs-card-meta" style="margin-bottom:8px">
        💰 Tiền: <b>¥${fmt(this.state.money)}</b> · 📦 Sức chứa kho còn trống: <b>${freeSpace}</b> (${this.storageUsed()}/${this.storageCap()})
        ${this.pendingDelivery ? ` · 🚚 <b>${this.pendingDelivery.ready ? 'Hàng đã tới cổng!' : `Đang giao (${Math.ceil(this.pendingDelivery.arriveIn)}s)...`}</b>` : ''}
      </div>
      <div class="rs-tabs">
        ${groups.map((g) => `<button type="button" class="rs-tab ${g === filter ? 'active' : ''}" data-sf="${esc(g)}">${g === 'all' ? 'Tất cả (32)' : esc(g)}</button>`).join('')}
      </div>
      <div class="rs-grid">
        ${list.map((ing) => {
          const locked = this.state.level < ing.unlockLv;
          const have = this.state.inventory[ing.id] || 0;
          return `
            <div class="rs-card ${locked ? 'locked' : ''}">
              <div class="rs-card-top">
                <span class="rs-card-ico">${ing.icon}</span>
                <div>
                  <div class="rs-card-title">${esc(ing.vi)}</div>
                  <div class="rs-card-zh">${esc(ing.zh)}</div>
                  ${this.showPinyin ? `<div class="rs-card-pin">${esc(ing.pinyin)}</div>` : ''}
                </div>
              </div>
              <div class="rs-card-meta">Giá: <b>¥${ing.cost}</b> · Tồn kho: <b>${have}</b></div>
              <div class="rs-card-btns">
                ${locked ? `<span class="rs-card-meta">🔒 Mở ở Lv.${ing.unlockLv}</span>` : `
                  <button type="button" class="rs-btn" data-buy="${ing.id}:1" ${this.state.money >= ing.cost ? '' : 'disabled'}>+1</button>
                  <button type="button" class="rs-btn" data-buy="${ing.id}:5" ${this.state.money >= ing.cost * 5 ? '' : 'disabled'}>+5</button>
                  <button type="button" class="rs-btn green" data-buy="${ing.id}:10" ${this.state.money >= ing.cost * 10 ? '' : 'disabled'}>+10</button>
                `}
              </div>
            </div>`;
        }).join('')}
      </div>
    `);
    const body = document.getElementById('rs-modal-body');
    body.onclick = (e) => {
      const f = e.target.closest('[data-sf]');
      if (f) return this.renderShopPanel(f.dataset.sf);
      const b = e.target.closest('[data-buy]');
      if (!b) return;
      const [id, qStr] = b.dataset.buy.split(':');
      const qty = Number(qStr);
      const ing = this.ingMap[id];
      const cost = ing.cost * qty;
      if (this.state.money < cost) return this.toast('Không đủ tiền!', true);
      if (this.storageUsed() + qty > this.storageCap()) return this.toast('Kho đã đầy! Hãy nâng cấp Kho chứa (仓库).', true);
      this.state.money -= cost;
      if (!this.pendingDelivery) this.pendingDelivery = { items: {}, arriveIn: 3.5, ready: false };
      this.pendingDelivery.items[id] = (this.pendingDelivery.items[id] || 0) + qty;
      this.pendingDelivery.ready = false;
      this.pendingDelivery.arriveIn = Math.min(this.pendingDelivery.arriveIn, 3.5);
      this.sfx.coin();
      this.toast(`🚚 Đã đặt ${qty} ${ing.vi} (-¥${cost}). Hàng sẽ tới cổng sau 3 giây!`);
      this.renderHUD();
      this.renderShopPanel(filter);
    };
  }

  renderWarehousePanel() {
    const used = this.storageUsed();
    const cap = this.storageCap();
    const owned = this.data.ingredients.filter((i) => (this.state.inventory[i.id] || 0) > 0 || i.unlockLv <= this.state.level);
    this.openModal(`📦 Kho nguyên liệu · 仓库 (${used}/${cap})`, `
      ${this.pendingDelivery ? `
        <div class="rs-dlg-box" style="background:#f0fdf4;border-color:#4ade80;display:flex;justify-content:space-between;align-items:center;gap:10px">
          <div><b>🚚 Đơn hàng đang ở cổng</b><br><small>${Object.entries(this.pendingDelivery.items).map(([k, v]) => `${this.ingMap[k]?.vi}: +${v}`).join(', ')}</small></div>
          <button type="button" class="rs-btn green" id="btn-wh-recv" ${this.pendingDelivery.ready ? '' : 'disabled'}>${this.pendingDelivery.ready ? '📦 Nhập kho ngay' : `Đang giao (${Math.ceil(this.pendingDelivery.arriveIn)}s)`}</button>
        </div>` : ''}
      <div class="rs-grid">
        ${owned.map((ing) => {
          const q = this.state.inventory[ing.id] || 0;
          const low = q <= 4;
          return `
            <div class="rs-card" style="${low ? 'border-color:#f87171;background:#fef2f2' : ''}">
              <div class="rs-card-top"><span class="rs-card-ico">${ing.icon}</span><div><div class="rs-card-title">${esc(ing.vi)}</div><div class="rs-card-zh">${esc(ing.zh)}</div></div></div>
              <div class="rs-card-meta">Tồn kho: <b style="color:${low ? '#dc2626' : '#15803d'}">${q} phần</b> ${low ? '⚠️ Sắp hết' : ''}</div>
            </div>`;
        }).join('')}
      </div>
    `);
    const recvBtn = document.getElementById('btn-wh-recv');
    if (recvBtn) recvBtn.onclick = () => { this.receiveDelivery(); this.renderWarehousePanel(); };
  }

  renderMenuPanel() {
    const maxSlots = this.maxMenuSlots();
    this.openModal(`🍽️ Thực đơn mở bán hôm nay · 菜单 (${this.state.activeDishes.length}/${maxSlots} món)`, `
      <p class="rs-card-meta" style="margin:0 0 10px">
        Quy tắc V4: Cấp hiện tại <b>Lv.${this.state.level}</b> cho phép mở bán tối đa <b>${maxSlots} món</b> cùng lúc (mỗi 10 cấp tăng +1 ô, tối đa 12 món ở Lv.91–100).
      </p>
      <div class="rs-grid">
        ${this.data.recipes.map((r) => {
          const locked = this.state.level < r.unlockLv;
          const active = this.state.activeDishes.includes(r.id);
          return `
            <div class="rs-card ${locked ? 'locked' : active ? 'active' : ''}">
              <div class="rs-card-top">
                <span class="rs-card-ico">${r.icon}</span>
                <div>
                  <div class="rs-card-title">${esc(r.vi)}</div>
                  <div class="rs-card-zh">${esc(r.zh)}</div>
                  ${this.showPinyin ? `<div class="rs-card-pin">${esc(r.pinyin)}</div>` : ''}
                </div>
              </div>
              <div class="rs-card-meta">
                Bán: <b>¥${r.price}</b> (Vốn ¥${r.cost}) · ⏱️ ${r.cookTime}s<br>
                NL: ${r.ingredients.map((i) => `${i.name}×${i.qty}`).join(', ')}
              </div>
              <div class="rs-card-btns">
                ${locked ? `<span class="rs-card-meta">🔒 Mở ở Lv.${r.unlockLv}</span>` : `
                  <button type="button" class="rs-btn ${active ? 'ghost' : 'green'}" data-toggle-dish="${r.id}">
                    ${active ? '✓ Đang mở bán (Bỏ chọn)' : '+ Đưa vào thực đơn'}
                  </button>`}
              </div>
            </div>`;
        }).join('')}
      </div>
    `);
    document.getElementById('rs-modal-body').onclick = (e) => {
      const b = e.target.closest('[data-toggle-dish]');
      if (!b) return;
      const id = b.dataset.toggleDish;
      const idx = this.state.activeDishes.indexOf(id);
      if (idx >= 0) {
        if (this.state.activeDishes.length <= 1) return this.toast('Cần giữ ít nhất 1 món trong thực đơn!', true);
        this.state.activeDishes.splice(idx, 1);
      } else {
        if (this.state.activeDishes.length >= maxSlots) return this.toast(`Đã đủ giới hạn ${maxSlots} món ở Lv.${this.state.level}!`, true);
        this.state.activeDishes.push(id);
      }
      this.sfx.pop();
      this.save();
      this.renderMenuPanel();
    };
  }

  renderHandbookPanel(tab = 'dialogues') {
    let html = '';
    if (tab === 'dialogues') {
      html = this.data.dialogues.map((d) => `
        <div class="rs-dlg-box">
          <button type="button" class="rs-say-btn" data-say="${esc(d.zh)}">🔊</button>
          <div class="rs-card-meta"><b>${esc(d.situation)}</b> · ${esc(d.role)}</div>
          <div class="rs-dlg-zh">${esc(d.zh)}</div>
          <div class="rs-dlg-pin">${esc(d.pinyin)}</div>
          <div class="rs-dlg-vi">${esc(d.vi)}</div>
        </div>`).join('');
    } else if (tab === 'recipes') {
      html = `<div class="rs-grid">${this.data.recipes.map((r) => `
        <div class="rs-card">
          <button type="button" class="rs-say-btn" data-say="${esc(r.zh)}" style="width:28px;height:28px;font-size:0.75rem">🔊</button>
          <div class="rs-card-top"><span class="rs-card-ico">${r.icon}</span><div><div class="rs-card-title">${esc(r.vi)}</div><div class="rs-card-zh">${esc(r.zh)}</div><div class="rs-card-pin">${esc(r.pinyin)}</div></div></div>
          <div class="rs-card-meta">Lv.${r.unlockLv} · ¥${r.price} · ${r.ingredients.map((i) => `${i.name}×${i.qty}`).join(', ')}</div>
        </div>`).join('')}</div>`;
    } else {
      html = `<div class="rs-grid">${this.data.ingredients.map((i) => `
        <div class="rs-card">
          <button type="button" class="rs-say-btn" data-say="${esc(i.zh)}" style="width:28px;height:28px;font-size:0.75rem">🔊</button>
          <div class="rs-card-top"><span class="rs-card-ico">${i.icon}</span><div><div class="rs-card-title">${esc(i.vi)}</div><div class="rs-card-zh">${esc(i.zh)}</div><div class="rs-card-pin">${esc(i.pinyin)}</div></div></div>
        </div>`).join('')}</div>`;
    }

    this.openModal('📖 Sổ tay tiếng Trung nhà hàng · 图鉴', `
      <div class="rs-tabs">
        <button type="button" class="rs-tab ${tab === 'dialogues' ? 'active' : ''}" data-ht="dialogues">💬 Mẫu câu (14)</button>
        <button type="button" class="rs-tab ${tab === 'recipes' ? 'active' : ''}" data-ht="recipes">🍲 Công thức món (19)</button>
        <button type="button" class="rs-tab ${tab === 'ing' ? 'active' : ''}" data-ht="ing">🥬 Nguyên liệu (32)</button>
      </div>
      ${html}
    `);
    this.bindSayButtons();
    document.getElementById('rs-modal-body').addEventListener('click', (e) => {
      const t = e.target.closest('[data-ht]');
      if (t) this.renderHandbookPanel(t.dataset.ht);
    });
  }

  renderStaffPanel() {
    this.openModal('👥 Quản lý nhân viên & Chủ quán · 员工', `
      <div class="rs-grid">
        ${this.data.staff.map((s) => {
          const st = this.state.staff[s.id] || { hired: false, capLv: 1, speedLv: 1 };
          const locked = this.state.level < s.unlockLv;
          const capCost = s.capCosts[st.capLv - 1];
          const spdCost = s.speedCosts[st.speedLv - 1];
          return `
            <div class="rs-card ${locked ? 'locked' : st.hired ? 'active' : ''}">
              <div class="rs-card-title">${esc(s.vi)}</div>
              <div class="rs-card-zh">${esc(s.zh)}</div>
              <div class="rs-card-meta">
                ${s.isMain ? 'Chủ quán (Sẵn có)' : `Phí thuê: ¥${fmt(s.hireCost)} · Lương: ¥${fmt(s.dailyWage)}/ngày`}<br>
                <b>Hiệu suất (Lv.${st.capLv}/5):</b> ${esc(s.capDesc.split('\n')[0])}<br>
                <b>Tốc độ (Lv.${st.speedLv}/5):</b> ${esc(s.speedDesc.split('\n')[0])}
              </div>
              <div class="rs-card-btns">
                ${locked ? `<span class="rs-card-meta">🔒 Mở ở Lv.${s.unlockLv}</span>` : !st.hired ? `
                  <button type="button" class="rs-btn green" data-hire="${s.id}" ${this.state.money >= s.hireCost ? '' : 'disabled'}>Thuê (¥${fmt(s.hireCost)})</button>
                ` : `
                  ${capCost ? `<button type="button" class="rs-btn" data-upst="${s.id}:cap:${capCost}" ${this.state.money >= capCost ? '' : 'disabled'}>⬆️ Hiệu suất ¥${fmt(capCost)}</button>` : '<span class="rs-card-meta">✅ Max hiệu suất</span>'}
                  ${spdCost ? `<button type="button" class="rs-btn blue" data-upst="${s.id}:speed:${spdCost}" ${this.state.money >= spdCost ? '' : 'disabled'}>⚡ Tốc độ ¥${fmt(spdCost)}</button>` : '<span class="rs-card-meta">✅ Max tốc độ</span>'}
                `}
              </div>
            </div>`;
        }).join('')}
      </div>
    `);
    document.getElementById('rs-modal-body').onclick = (e) => {
      const h = e.target.closest('[data-hire]');
      if (h) {
        const s = this.data.staff.find((x) => x.id === h.dataset.hire);
        if (!s || this.state.money < s.hireCost) return;
        this.state.money -= s.hireCost;
        this.state.staff[s.id] = { hired: true, capLv: 1, speedLv: 1 };
        this.sfx.coin();
        this.toast(`🎉 Đã tuyển ${s.vi}! Nhân viên sẽ tự động hỗ trợ vận hành quán.`);
        this.save(); this.renderHUD(); this.renderStaffPanel();
        return;
      }
      const u = e.target.closest('[data-upst]');
      if (u) {
        const [id, kind, costStr] = u.dataset.upst.split(':');
        const cost = Number(costStr);
        if (this.state.money < cost) return;
        this.state.money -= cost;
        const st = this.state.staff[id];
        if (kind === 'cap') st.capLv += 1; else st.speedLv += 1;
        this.sfx.coin();
        this.save(); this.renderHUD(); this.renderStaffPanel();
      }
    };
  }

  renderUpgradePanel(tab = 'tables') {
    let content = '';
    if (tab === 'tables') {
      content = `<div class="rs-grid">${this.data.tables.map((t) => {
        const owned = this.state.unlockedTables.includes(t.id);
        const locked = this.state.level < t.unlockLv;
        return `
          <div class="rs-card ${owned ? 'active' : locked ? 'locked' : ''}">
            <div class="rs-card-title">${esc(t.label)}</div>
            <div class="rs-card-meta">${esc(t.zoneLabel)} · ${t.seats} chỗ ngồi</div>
            <div class="rs-card-btns">
              ${owned ? '<span class="rs-card-meta" style="color:#15803d">✔ Đã mở khóa</span>'
                : locked ? `<span class="rs-card-meta">🔒 Cần Lv.${t.unlockLv}</span>`
                : `<button type="button" class="rs-btn green" data-buytbl="${t.id}" ${this.state.money >= t.price ? '' : 'disabled'}>Mua bàn ¥${fmt(t.price)}</button>`}
            </div>
          </div>`;
      }).join('')}</div>`;
    } else {
      content = `<div class="rs-grid">${this.data.upgrades.map((u) => {
        const curLv = this.state.upgrades[u.id] || 1;
        const curTier = u.tiers[curLv - 1];
        const nextTier = u.tiers[curLv];
        const locked = nextTier && this.state.level < nextTier.unlockLv;
        return `
          <div class="rs-card">
            <div class="rs-card-title">${esc(u.vi)}</div>
            <div class="rs-card-zh">${esc(u.zh)}</div>
            <div class="rs-card-meta">Hiện tại (Cấp ${curLv}/5): ${esc(curTier?.desc || '')}</div>
            ${nextTier ? `<div class="rs-card-meta">Cấp ${curLv + 1}: <b>${esc(nextTier.desc)}</b></div>` : ''}
            <div class="rs-card-btns">
              ${!nextTier ? '<span class="rs-card-meta" style="color:#15803d">✔ Đã đạt tối đa</span>'
                : locked ? `<span class="rs-card-meta">🔒 Mở ở Lv.${nextTier.unlockLv}</span>`
                : `<button type="button" class="rs-btn" data-upfac="${u.id}" ${this.state.money >= nextTier.cost ? '' : 'disabled'}>Nâng cấp ¥${fmt(nextTier.cost)}</button>`}
            </div>
          </div>`;
      }).join('')}</div>`;
    }

    this.openModal('⬆️ Nâng cấp nhà hàng · 升级', `
      <div class="rs-tabs">
        <button type="button" class="rs-tab ${tab === 'tables' ? 'active' : ''}" data-ut="tables">🪑 Mở khóa Bàn ăn (${this.state.unlockedTables.length}/20)</button>
        <button type="button" class="rs-tab ${tab === 'facility' ? 'active' : ''}" data-ut="facility">🏗️ Cơ sở vật chất (4 mục)</button>
      </div>
      ${content}
    `);
    document.getElementById('rs-modal-body').onclick = (e) => {
      const ut = e.target.closest('[data-ut]');
      if (ut) return this.renderUpgradePanel(ut.dataset.ut);
      const bt = e.target.closest('[data-buytbl]');
      if (bt) {
        const t = this.tblMap[bt.dataset.buytbl];
        if (!t || this.state.money < t.price) return;
        this.state.money -= t.price;
        this.state.unlockedTables.push(t.id);
        this.tableRT[t.id].state = 'Table_Available';
        this.sfx.coin();
        this.toast(`🪑 Đã mở khóa ${t.label} (${t.zoneLabel})!`);
        this.save(); this.renderHUD(); this.renderTables(); this.renderUpgradePanel('tables');
        return;
      }
      const uf = e.target.closest('[data-upfac]');
      if (uf) {
        const u = this.data.upgrades.find((x) => x.id === uf.dataset.upfac);
        const curLv = this.state.upgrades[u.id] || 1;
        const nextTier = u.tiers[curLv];
        if (!nextTier || this.state.money < nextTier.cost) return;
        this.state.money -= nextTier.cost;
        this.state.upgrades[u.id] = curLv + 1;
        this.sfx.coin();
        this.toast(`⬆️ Đã nâng cấp ${u.vi} lên Cấp ${curLv + 1}!`);
        this.save(); this.renderHUD(); this.renderUpgradePanel('facility');
      }
    };
  }

  renderTasksPanel() {
    const tasks = [
      { id: 't_serve3', title: 'Phục vụ 3 bàn khách trong ngày', cur: this.state.dayStats.served, need: 3, money: 200, exp: 60 },
      { id: 't_inc1', title: 'Xử lý 1 sự cố / rót nước cho khách', cur: this.state.dayStats.incidentsFixed, need: 1, money: 120, exp: 40 },
      { id: 't_wash2', title: 'Rửa sạch 2 chồng bát đĩa tại 洗碗区', cur: this.state.dayStats.dishesWashed, need: 2, money: 100, exp: 35 },
      { id: 't_tbl5', title: 'Mở rộng lên 5 bàn ăn trở lên', cur: this.state.unlockedTables.length, need: 5, money: 400, exp: 100 },
      { id: 't_hot1000', title: 'Đạt 1,000 điểm Độ Hot (Bậc 1)', cur: this.state.hotPoints, need: 1000, money: 600, exp: 150 }
    ];
    this.openModal('📋 Nhiệm vụ nhà hàng · 任务', `
      <div class="rs-grid">
        ${tasks.map((tk) => {
          const done = !!this.state.tasksDone[tk.id];
          const ready = !done && tk.cur >= tk.need;
          return `
            <div class="rs-card ${done ? 'active' : ''}">
              <div class="rs-card-title">${esc(tk.title)}</div>
              <div class="rs-card-meta">Tiến độ: <b>${Math.min(tk.cur, tk.need)}/${tk.need}</b> · Thưởng: ¥${tk.money} + ${tk.exp} EXP</div>
              <div class="rs-card-btns">
                ${done ? '<span class="rs-card-meta" style="color:#15803d">✔ Đã nhận thưởng</span>'
                  : ready ? `<button type="button" class="rs-btn green" data-claim="${tk.id}:${tk.money}:${tk.exp}">🎁 Nhận thưởng</button>`
                  : '<span class="rs-card-meta">Đang thực hiện...</span>'}
              </div>
            </div>`;
        }).join('')}
      </div>
    `);
    document.getElementById('rs-modal-body').onclick = (e) => {
      const c = e.target.closest('[data-claim]');
      if (!c) return;
      const [id, m, xp] = c.dataset.claim.split(':');
      this.state.tasksDone[id] = true;
      this.state.money += Number(m);
      this.addExp(Number(xp));
      this.sfx.coin();
      this.toast(`🎁 Đã nhận thưởng +¥${m} và +${xp} EXP!`);
      this.save(); this.renderHUD(); this.renderTasksPanel();
    };
  }

  // ---------- 300 GEN Z REVIEWS BOARD ----------
  openReviewsModal(starFilter = 0, mode = 'mine') {
    this.panelKey = null;
    const src = mode === 'mine' && this.state.reviews.length ? this.state.reviews : this.data.reviews;
    const list = starFilter ? src.filter((r) => r.stars === starFilter) : src;
    this.openModal(`⭐ Bảng đánh giá thực khách (★ ${this.avgRating().toFixed(1)})`, `
      <div class="rs-tabs">
        <button type="button" class="rs-tab ${mode === 'mine' ? 'active' : ''}" data-rm="mine">🏪 Đánh giá quán bạn (${this.state.reviews.length})</button>
        <button type="button" class="rs-tab ${mode === 'all300' ? 'active' : ''}" data-rm="all300">📚 Kho 300 mẫu Gen Z (1★–5★)</button>
      </div>
      <div class="rs-tabs">
        ${[0, 5, 4, 3, 2, 1].map((s) => `<button type="button" class="rs-tab ${s === starFilter ? 'active' : ''}" data-rs="${s}">${s === 0 ? 'Tất cả' : `${s}★`}</button>`).join('')}
      </div>
      <div>
        ${list.slice(0, 40).map((r) => `
          <div class="rs-review-item">
            <button type="button" class="rs-say-btn" data-say="${esc(r.zh)}" style="width:28px;height:28px;font-size:0.75rem">🔊</button>
            <div class="rs-rev-stars">${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)} ${r.day ? `<small style="color:#7c5132">· Ngày ${r.day}</small>` : ''}</div>
            <div class="rs-dlg-zh" style="font-size:1.02rem;margin-top:3px">${esc(r.zh)}</div>
            ${this.showPinyin ? `<div class="rs-dlg-pin">${esc(r.pinyin)}</div>` : ''}
            <div class="rs-dlg-vi" style="font-size:0.82rem">${esc(r.vi)}</div>
            ${r.slang ? `<div class="rs-rev-slang">🔥 Gen Z: ${esc(r.slang)}</div>` : ''}
          </div>`).join('') || '<p class="rs-card-meta">Chưa có đánh giá nào cho mức sao này.</p>'}
      </div>
    `);
    this.bindSayButtons();
    document.getElementById('rs-modal-body').addEventListener('click', (e) => {
      const m = e.target.closest('[data-rm]');
      if (m) return this.openReviewsModal(starFilter, m.dataset.rm);
      const s = e.target.closest('[data-rs]');
      if (s) return this.openReviewsModal(Number(s.dataset.rs), mode);
    });
  }

  openHotModal() {
    this.panelKey = null;
    const cur = this.hotTierObj();
    this.openModal(`🔥 Độ Hot Lũy Tiến 6 Bậc (${fmt(this.state.hotPoints)} điểm)`, `
      <p class="rs-card-meta" style="margin:0 0 10px">
        Bậc hiện tại: <b>${esc(cur.label)}</b> · Tần suất khách tăng: <b>+${cur.totalBonus}%</b> (Trần tối đa +7.0%).
        <br>Đánh giá 5★ (+75), 4★ (+50), 3★ (+15), 2★ (-15), 1★ (-30). Thưởng trang trí hiện tại: <b>+${Math.round(this.decorHotBonus() * 100)}%</b>.
      </p>
      <div class="rs-grid">
        ${this.data.hotTiers.map((t) => `
          <div class="rs-card ${t.tier === cur.tier ? 'active' : ''}">
            <div class="rs-card-title">${esc(t.label)}</div>
            <div class="rs-card-meta">Ngưỡng: <b>${fmt(t.threshold)} điểm</b><br>Tần suất khách: <b>+${t.totalBonus}%</b></div>
          </div>`).join('')}
      </div>
    `);
  }

}

Object.assign(RestaurantGame.prototype, restaurantUI, restaurantMap, {
  speak(text) { speakZh(text, this.sfx.enabled); }
});

const game = new RestaurantGame();
window.restaurantGame = game;
game.init().catch((err) => {
  console.error('Failed to init Restaurant Game:', err);
});
