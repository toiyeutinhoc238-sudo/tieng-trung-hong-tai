/**
 * Giao diện Quản Lý Nhà Hàng theo CÙNG KHUNG với 8 game nhập vai còn lại (shop_engine):
 *   màn hình chờ → HUD → hàng khách → 3 trạm (接待 Đón khách · 大厅 Phục vụ · 收银台 Thanh toán) → thanh tab gỗ.
 * Luật chơi (bàn, bếp, nhân viên, đánh giá…) nằm ở restaurant_game.js; các hàm ở đây được gắn vào class đó.
 */
import { ShopGame, makeCloud, CUSTOMERS, esc, fmt, pickOne } from './shop_engine.js';
import { createCheckoutDialogue, pickOption } from './shop_dialogue.js';

const SAVE_VERSION = 1;
const OPEN_MIN = 9 * 60;
const CLOSE_MIN = 22 * 60;
const STAR_BONUS = 60;
const ZONES = [['1F', '🏠 Tầng 1', '一楼'], ['2F', '🪟 Tầng 2', '二楼'], ['garden', '🌿 Sân vườn', '花园']];
const PANEL_TABS = [['shop', '📦 Nhập hàng'], ['warehouse', '🧺 Kho'], ['menu', '🍽️ Thực đơn'], ['upgrade', '🔧 Nâng cấp'], ['staff', '👥 Nhân viên']];

// Mượn đúng các hàm tài khoản / bảng xếp hạng của 8 game kia để hiển thị giống hệt
const borrowed = {};
['$', 'setText', 'renderAccount', 'switchRank', 'rankRow', 'rankTile', 'renderGlobalRank', 'renderMyRank'].forEach((name) => { borrowed[name] = ShopGame.prototype[name]; });

const headCard = (id, title, body, cls = '') => `<div class="sh-modal" id="${id}" style="display:none"><div class="sh-card gcard ${cls}"><div class="sh-card-head"><h3>${title}</h3><button type="button" class="sh-close" data-close="${id}" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button></div>${body}</div></div>`;
const plainCard = (id, inner, cls = '') => `<div class="sh-modal" id="${id}" style="display:none"><div class="sh-card ${cls}">${inner}</div></div>`;

const GUIDE = [
  ['🕘', 'Mở cửa 09:00 → 22:00', 'Mỗi ngày là một ca bán tính theo thời gian. Cuối ngày chấm sao theo doanh thu, đánh giá của khách và hội thoại thanh toán.'],
  ['📦', '进货 · Chuẩn bị trước khi mở cửa', 'Bấm <b>Nhập hàng</b> để mua nguyên liệu, nhận hàng ở trạm <b>Phục vụ</b>, và chọn món trong <b>Thực đơn</b>.'],
  ['🛎️', 'Đón khách · 接待', 'Nghe nhóm khách nói mấy người rồi <b>dẫn vào bàn</b>, hoặc mời khách đợi.'],
  ['🍳', 'Phục vụ · 大厅', 'Ghi order, bếp nấu, bưng món, rót nước, dọn bàn, rửa chén và xử lý sự cố.'],
  ['💬', 'Thanh toán bằng hội thoại · 收银台', 'Đọc hóa đơn và chọn câu tiếng Trung đúng: nói tổng tiền, hỏi <b>转账</b> hay <b>现金</b>, rồi cảm ơn. Chọn sai làm giảm sao đánh giá.'],
  ['🔧', 'Mở rộng & nâng cấp', 'Dùng tiền để mở thêm bàn, nâng cấp bếp, kho, trang trí và thuê nhân viên. Bấm ô <b>Cấp</b> để nhận thưởng nhiệm vụ.']
];

function template() {
  return `
<div class="sh-stage sh-restaurant">
  <section class="sh-title" id="sh-title">
    <div class="sh-title-sun" aria-hidden="true"></div>
    <div class="sh-title-leaves" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div>
    <a href="/shop-games.html" class="sh-title-home"><i class="fa-solid fa-arrow-left"></i> Kệ game</a>
    <a href="/index.html" class="sh-account guest" id="sh-account" title="Đăng nhập để lưu thành tích">
      <span class="sh-account-av" id="sh-account-av"><i class="fa-solid fa-user"></i></span>
      <span class="sh-account-tx"><strong id="sh-account-name">Khách</strong><small id="sh-account-status">Đăng nhập để lưu thành tích</small></span>
    </a>
    <div class="sh-logo">
      <div class="sh-logo-awning" aria-hidden="true"></div>
      <div class="sh-logo-board"><span class="sh-logo-zh zh">餐厅经理</span><span class="sh-logo-pin">Cāntīng jīnglǐ</span></div>
      <div class="sh-logo-ribbon">Quản Lý Nhà Hàng</div>
      <div class="sh-title-progress" id="sh-title-progress"></div>
    </div>
    <div class="sh-menu">
      <button type="button" class="sh-btn-play" data-act="play"><span class="zh" id="sh-play-zh">开门营业</span><b id="sh-play-vi">Bắt đầu</b><i class="fa-solid fa-play"></i></button>
      <div class="sh-menu-sub">
        <button type="button" class="sh-btn-sub" data-act="guide"><span>📖</span><span><span class="zh">玩法说明</span> Hướng dẫn</span></button>
        <button type="button" class="sh-btn-sub" data-act="rank"><span>🏆</span><span><span class="zh">排行榜</span> Xếp hạng</span></button>
      </div>
    </div>
    <div class="sh-title-cat" aria-hidden="true"><span class="cat-body">🍲</span><span class="cat-zz">欢迎</span></div>
  </section>

  <header class="sh-hud">
    <div class="sh-hud-row">
      <button type="button" class="sh-circle" data-act="home" title="Về màn hình chính"><i class="fa-solid fa-house"></i></button>
      <button type="button" class="sh-circle" data-act="pause" title="Tạm dừng & cài đặt"><i class="fa-solid fa-pause"></i></button>
      <button type="button" class="sh-circle moon" id="sh-hud-close" data-act="close-early" title="打烊 · Đóng cửa sớm" style="display:none"><i class="fa-solid fa-moon"></i></button>
      <div class="sh-pill"><span>🪙</span><span class="sh-pill-tx"><small>资金 · Vốn</small><strong id="sh-money">0</strong></span></div>
      <div class="sh-pill"><span>📅</span><span class="sh-pill-tx"><small>Ngày</small><strong class="zh" id="sh-day">第1天</strong></span></div>
      <div class="sh-pill clock"><span id="sh-clock-ic">⏳</span><span class="sh-pill-tx"><small id="sh-clock-lb">Giờ bán</small><strong id="sh-clock">09:00</strong></span><span class="sh-bar"><i id="sh-clock-fill"></i></span></div>
      <div class="sh-pill goal"><span>🎯</span><span class="sh-pill-tx"><small class="zh">今日目标</small><strong id="sh-goal">0 / 0</strong></span><span class="sh-bar"><i id="sh-goal-fill"></i></span></div>
      <button type="button" class="sh-pill action" data-act="tasks" title="Cấp độ & nhiệm vụ"><span>⭐</span><span class="sh-pill-tx"><small class="zh">任务</small><strong id="sh-level">Lv.1</strong></span></button>
      <button type="button" class="sh-pill action" data-act="reviews" title="Đánh giá của khách"><span>💬</span><span class="sh-pill-tx"><small class="zh">评价</small><strong id="sh-rating">5.0★</strong></span></button>
      <button type="button" class="sh-pill action" data-act="hot" title="Độ hot"><span>🔥</span><span class="sh-pill-tx"><small class="zh">热度</small><strong id="sh-hot">0</strong></span></button>
      <button type="button" class="sh-pill action" data-act="handbook" title="Sổ từ vựng"><span>📖</span><span class="sh-pill-tx"><small class="zh">生词本</small><strong>Sổ tay</strong></span></button>
      <button type="button" class="sh-pill action stock" data-act="market" title="Nhập hàng & nâng cấp"><span>📦</span><span class="sh-pill-tx"><small class="zh">进货</small><strong>Nhập hàng</strong></span></button>
    </div>
  </header>

  <div class="sh-rail"><span class="sh-rail-lb">🧾 <span class="zh">排队</span></span><div class="sh-rail-q" id="sh-rail-q"></div><span class="sh-rail-info" id="sh-rail-info"></span></div>

  <main class="sh-main">
    <section class="sh-station active" id="st-greet"></section>
    <section class="sh-station" id="st-hall"></section>
    <section class="sh-station" id="st-pay"></section>
  </main>

  <nav class="sh-tabs">
    <button type="button" class="sh-tab active" data-act="station" data-st="greet"><span>🛎️</span><b class="zh">接待</b><small>1. Đón khách</small><i class="rs-dot" id="dot-greet" hidden></i></button>
    <button type="button" class="sh-tab" data-act="station" data-st="hall"><span>🍳</span><b class="zh">大厅</b><small>2. Phục vụ</small><i class="rs-dot" id="dot-hall" hidden></i></button>
    <button type="button" class="sh-tab" data-act="station" data-st="pay"><span>💬</span><b class="zh">收银台</b><small>3. Thanh toán</small><i class="rs-dot" id="dot-pay" hidden></i></button>
  </nav>

  <div class="sh-toasts" id="sh-toasts"></div>

  <div id="sh-modals">
    ${headCard('m-guide', '📖 <span class="zh">玩法说明</span> · Hướng dẫn chơi', '<div class="sh-gsteps">' + GUIDE.map((s, i) => `<div class="sh-gstep"><i>${i + 1}</i><span>${s[0]}</span><div><b class="gt">${s[1]}</b><p>${s[2]}</p></div></div>`).join('') + '<div class="sh-gtip">💾 Tiến trình được lưu theo ngày: thoát giữa ngày thì chơi lại ngày đó. Đăng nhập để lưu vào tài khoản và lên <b>Bảng xếp hạng</b>.</div></div>', 'guide')}
    ${headCard('m-rank', '🏆 <span class="zh">排行榜</span> · Bảng xếp hạng', '<div class="sh-ranktabs"><button type="button" class="sh-ranktab active" data-act="ranktab" data-rank="global">🌏 <span class="zh">全服</span> Toàn hệ thống</button><button type="button" class="sh-ranktab" data-act="ranktab" data-rank="mine">📒 <span class="zh">我的</span> Ngày bán của tôi</button></div><div class="sh-rank-sum" id="rank-sum"></div><div class="sh-rank-list" id="rank-list"></div><div class="sh-rank-note" id="rank-note"></div>', 'rank')}
    ${headCard('rs-modal', '<span id="rs-modal-title"></span>', '<div id="rs-ptabs"></div><div id="rs-modal-body"></div>', 'wide')}
    ${plainCard('m-pause', `<h3>⏸️ Tạm dừng</h3>
      <label class="sh-set"><input type="checkbox" id="set-pin" checked> Hiện pinyin</label>
      <label class="sh-set"><input type="checkbox" id="set-vi" checked> Hiện nghĩa tiếng Việt</label>
      <label class="sh-set"><input type="checkbox" id="set-voice" checked> Âm thanh & đọc tiếng Trung</label>
      <button type="button" class="sh-btn" data-close="m-pause">▶️ Tiếp tục chơi</button>
      <button type="button" class="sh-btn ghost" data-act="reset">🗑️ Chơi lại từ đầu</button>`)}
    ${plainCard('m-mission', '<h3 id="mission-title"></h3><div id="mission-body"></div><div class="sh-row"><button type="button" class="sh-btn ghost" data-act="market">📦 <span class="zh">进货</span> Nhập hàng</button><button type="button" class="sh-btn" data-act="open-day"><span class="zh">开门</span> Mở cửa</button></div>')}
    ${plainCard('m-summary', '<div id="summary-body"></div><div class="sh-row"><button type="button" class="sh-btn ghost" data-act="sum-market">📦 Nhập hàng</button><button type="button" class="sh-btn" data-act="next-day"><span class="zh">下一天</span> Ngày mới</button></div>', 'wide')}
  </div>
</div>`;
}

export const restaurantUI = {
  ...borrowed,

  // --------------------------------------------------------------------------- khởi tạo
  mountUI() {
    const { cloud } = makeCloud('restaurant');
    this.cloudApi = cloud;
    this.cloud = { checked: false, loggedIn: false, offline: false, name: '', picture: '', best: null, history: [] };
    this.rankTab = 'global';
    this.station = 'greet';
    this.showVi = true;
    this.curGroupId = null;
    this.payTid = null;
    this.closed = false;
    this.htmlCache = new Map();
    document.getElementById('shop-root').innerHTML = template();
    this.bindEvents();
    this.showTitle();
    this.initCloud().catch(() => {}).finally(() => { this.cloud.checked = true; this.renderAccount(); });
  },

  bindEvents() {
    const root = document.getElementById('shop-root');
    root.addEventListener('click', (e) => {
      const say = e.target.closest('[data-say]');
      if (say) { this.speak(say.dataset.say, true); return; }
      const close = e.target.closest('[data-close]');
      if (close) { this.hideModal(close.dataset.close); if (close.dataset.close === 'rs-modal') this.afterDialog(); return; }
      const el = e.target.closest('[data-act]');
      if (el && !el.disabled) this.act(el.dataset.act, el.dataset);
    });
    this.$('set-pin').addEventListener('change', (e) => { this.showPinyin = e.target.checked; this.renderAll(); });
    this.$('set-vi').addEventListener('change', (e) => { this.showVi = e.target.checked; this.renderAll(); });
    this.$('set-voice').addEventListener('change', (e) => { this.sfx.enabled = e.target.checked; });
  },

  act(action, data) {
    const { tid, id } = data;
    const actions = {
      play: () => { this.hideTitle(); if (!this.state.isOpen) this.showMission(); },
      home: () => this.showTitle(),
      guide: () => this.showModal('m-guide'),
      rank: () => { this.showModal('m-rank'); this.switchRank(this.rankTab); },
      ranktab: () => this.switchRank(data.rank),
      pause: () => this.showModal('m-pause'),
      reset: () => this.resetAll(),
      'close-early': () => this.closeEarly(),
      market: () => { if (this.visible('m-mission')) { this.backTo = 'mission'; this.hideModal('m-mission'); } this.openPanel('shop'); },
      'sum-market': () => { this.backTo = 'summary'; this.hideModal('m-summary'); this.openPanel('shop'); },
      panel: () => this.openPanel(data.panel),
      tasks: () => this.openPanel('tasks'),
      handbook: () => this.openPanel('handbook'),
      reviews: () => this.openReviewsModal(),
      hot: () => this.openHotModal(),
      'open-day': () => this.startDay(),
      'next-day': () => { this.hideModal('m-summary'); this.showMission(); },
      station: () => { this.station = data.st; this.renderAll(); },
      group: () => { this.curGroupId = id; this.station = 'greet'; this.renderAll(); },
      seat: () => { this.seatGroup(id, tid); this.curGroupId = null; this.station = 'hall'; this.renderAll(); },
      wait: () => this.askToWait(id),
      order: () => this.openOrderModal(tid),
      serve: () => this.serveOrder(id, false),
      water: () => this.openWaterModal(tid),
      clean: () => this.cleanTable(tid, false),
      incident: () => this.openIncidentModal(id),
      wash: () => this.washDishesManual(),
      receive: () => this.receiveDelivery(),
      'pay-table': () => { this.payTid = tid; this.station = 'pay'; this.renderAll(); },
      answer: () => this.choosePay(+data.i)
    };
    if (actions[action]) actions[action]();
  },

  // --------------------------------------------------------------------------- cửa sổ
  showModal(id) { this.$(id).style.display = 'flex'; },
  hideModal(id) { this.$(id).style.display = 'none'; },
  visible(id) { const m = this.$(id); return !!m && m.style.display !== 'none'; },
  modalOpen() { return [...document.querySelectorAll('.sh-modal')].some((m) => m.style.display !== 'none'); },
  titleVisible() { const t = this.$('sh-title'); return !!t && !t.classList.contains('hidden'); },

  // Cửa sổ chung cho các bảng quản lý và hội thoại (restaurant_game.js gọi openModal(title, html))
  openModal(title, html) {
    this.$('rs-modal-title').innerHTML = title;
    const tabs = PANEL_TABS.some(([k]) => k === this.panelKey);
    this.$('rs-ptabs').innerHTML = tabs ? '<div class="sh-ranktabs">' + PANEL_TABS.map(([k, label]) => `<button type="button" class="sh-ranktab ${k === this.panelKey ? 'active' : ''}" data-act="panel" data-panel="${k}">${label}</button>`).join('') + '</div>' : '';
    // thay mới phần thân để bộ lắng nghe của bảng trước không còn
    const old = this.$('rs-modal-body');
    const body = old.cloneNode(false);
    body.innerHTML = html;
    old.replaceWith(body);
    this.showModal('rs-modal');
  },
  closeModal() { this.hideModal('rs-modal'); this.afterDialog(); },
  afterDialog() {
    this.panelKey = null;
    const back = this.backTo;
    this.backTo = null;
    if (back === 'mission') this.showMission();
    else if (back === 'summary') this.showModal('m-summary');
    this.renderAll();
  },
  bindSayButtons() { /* nút loa đã được xử lý chung ở bindEvents */ },

  toast(msg, warn = false) {
    const box = this.$('sh-toasts'); if (!box) return;
    const t = document.createElement('div');
    t.className = `sh-toast ${warn ? 'warn' : ''}`;
    t.innerHTML = `<span>${esc(msg)}</span>`;
    box.appendChild(t);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 2800);
  },
  floatFx(tid, text) { const t = this.tblMap[tid]; if (t) this.toast(`${t.zhLabel} ${text}`); },

  // --------------------------------------------------------------------------- màn hình chờ
  showTitle() {
    this.$('sh-title').classList.remove('hidden');
    document.body.classList.add('on-title');
    const s = this.state;
    this.setText('sh-play-zh', s.isOpen ? '继续营业' : '开门营业');
    this.setText('sh-play-vi', s.isOpen ? `Tiếp tục · Ngày ${s.day}` : s.day > 1 ? `Chơi tiếp · Ngày ${s.day}` : 'Bắt đầu');
    this.$('sh-title-progress').innerHTML = s.day > 1 || s.isOpen
      ? `<span>📅 <span class="zh">第${s.day}天</span></span><span>🪙 ${fmt(s.money)} ¥</span><span>⭐ Lv.${s.level}</span>` : '';
  },
  hideTitle() { this.$('sh-title').classList.add('hidden'); document.body.classList.remove('on-title'); },

  // --------------------------------------------------------------------------- ngày bán
  goal() { return 250 + 80 * (this.state.day - 1); },
  freshStats() { return { revenue: 0, served: 0, spawned: 0, hotGain: 0, incidentsFixed: 0, dishesWashed: 0, dlgFirst: 0, dlgTotal: 0, starSum: 0, newReviews: [] }; },

  showMission() {
    const s = this.state;
    const ready = s.activeDishes.filter((id) => this.recMap[id] && this.recMap[id].ingredients.every((i) => (s.inventory[i.id] || 0) >= i.qty));
    this.setText('mission-title', `第${s.day}天 · Ngày ${s.day}`);
    this.$('mission-body').innerHTML = '<div class="sh-mission">'
      + (ready.length ? `<div class="sh-mrow">🍽️ Đủ nguyên liệu cho <b>${ready.length}/${s.activeDishes.length}</b> món trong thực đơn.</div>` : '<div class="sh-mrow warn">⚠️ <b>Chưa đủ nguyên liệu cho món nào!</b> Hãy nhập hàng trước khi mở cửa.</div>')
      + `<div class="sh-mrow">🎯 Doanh thu đạt <b>${fmt(this.goal())} ¥</b></div><div class="sh-mrow">⭐ Đánh giá trung bình từ <b>4 sao</b></div><div class="sh-mrow">💬 Hội thoại thanh toán đúng ngay từ <b>80%</b> số bàn</div>`
      + '<div class="sh-mnote">Nhà hàng mở 09:00 → 22:00 (tính theo thời gian). Mỗi ⭐ đạt được thưởng thêm tiền.</div></div>';
    this.showModal('m-mission');
    this.renderAll();
  },

  startDay() {
    if (!this.state.activeDishes.length) { this.hideModal('m-mission'); this.backTo = 'mission'; this.openPanel('menu'); return; }
    this.hideModal('m-mission');
    this.save();   // mốc đầu ngày: thoát giữa ngày thì vào lại chơi lại từ đây
    this.state.isOpen = true;
    this.state.minutes = OPEN_MIN;
    this.state.dayStats = this.freshStats();
    this.closed = false;
    this.spawnTimer = 1.5;
    this.station = 'greet';
    this.sfx.ding();
    this.speak('欢迎光临！');
    this.renderAll();
  },

  closeEarly() {
    if (!this.state.isOpen || this.closed) return;
    if (!window.confirm('Đóng cửa sớm? Khách đang ngồi bàn vẫn được phục vụ nốt.')) return;
    this.stopSeating();
  },
  stopSeating() {
    this.closed = true;
    this.groups = [];
    this.toast('🌙 打烊 Đã đóng cửa! Phục vụ nốt các bàn đang ngồi nhé.');
    this.renderAll();
  },
  tablesBusy() { return Object.values(this.tableRT).some((r) => r.group); },

  endDay() {
    const s = this.state;
    const stats = s.dayStats;
    const wages = this.data.staff.reduce((sum, x) => sum + (!x.isMain && this.isHired(x.id) ? x.dailyWage : 0), 0);
    const avgStars = stats.served ? stats.starSum / stats.served : 0;
    const dlgPct = stats.dlgTotal ? Math.round((stats.dlgFirst / stats.dlgTotal) * 100) : 0;
    const goals = [
      { done: stats.revenue >= this.goal(), text: `Doanh thu ≥ ${fmt(this.goal())} ¥`, value: `${fmt(stats.revenue)} ¥` },
      { done: stats.served > 0 && avgStars >= 4, text: 'Đánh giá trung bình ≥ 4 sao', value: stats.served ? `${avgStars.toFixed(1)}★` : '—' },
      { done: stats.dlgTotal > 0 && dlgPct >= 80, text: 'Hội thoại đúng ngay ≥ 80%', value: stats.dlgTotal ? `${dlgPct}%` : '—' }
    ];
    const stars = goals.filter((g) => g.done).length;
    const bonus = stars * STAR_BONUS;
    const finished = s.day;

    s.money = Math.max(0, s.money - wages) + bonus;
    s.isOpen = false;
    s.day += 1;
    s.minutes = OPEN_MIN;
    this.closed = false;
    this.groups = [];
    this.orders = [];
    this.incidents = [];
    this.dirtyStack = 0;
    this.payTid = null;
    this.initTableRuntime();

    const record = { day: finished, earnings: Math.round(stats.revenue), served: stats.served, total: Math.max(1, stats.spawned), lost: 0, avg: Math.round(avgStars * 20), stars, date: new Date().toLocaleDateString('vi-VN') };
    s.records = [...(s.records || []).filter((r) => r.day !== finished), record].slice(-30);
    const snap = this.save();
    if (this.cloud.loggedIn && stats.served > 0) this.pushDayResult(record, snap);

    const reviews = stats.newReviews.slice(0, 4);
    this.$('summary-body').innerHTML = `
      <h3><span class="zh">第${finished}天</span> · Tổng kết ngày</h3>
      <div class="sh-sum-grid">
        <div><small>Doanh thu</small><b>${fmt(stats.revenue)} ¥</b></div>
        <div><small>Lương nhân viên</small><b>${fmt(wages)} ¥</b></div>
        <div><small>Lãi sau lương</small><b class="${stats.revenue - wages >= 0 ? 'pos' : 'neg'}">${fmt(stats.revenue - wages)} ¥</b></div>
        <div><small>Bàn đã phục vụ</small><b>${stats.served}</b></div>
        <div><small>Đánh giá TB</small><b>${stats.served ? avgStars.toFixed(1) + '★' : '—'}</b></div>
        <div><small>Độ hot hôm nay</small><b>${stats.hotGain >= 0 ? '+' : ''}${stats.hotGain}</b></div>
      </div>
      ${reviews.length ? '<div class="sh-fb"><div class="sh-fb-head">💬 <span class="zh">顾客反馈</span> Feedback của khách hôm nay</div>' + reviews.map((r) => `<div class="sh-fb-row"><span>${'⭐'.repeat(r.stars)}</span><div><b class="zh">${esc(r.zh)}</b>${this.showVi ? `<small>${esc(r.vi)}</small>` : ''}</div><button type="button" class="sh-say-btn" data-say="${esc(r.zh)}"><i class="fa-solid fa-volume-high"></i></button></div>`).join('') + '</div>' : ''}
      <div class="sh-mres"><div class="sh-mres-head"><span>今日任务 · Nhiệm vụ</span><span>${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</span></div>
        ${goals.map((g) => `<div class="sh-mres-row ${g.done ? 'done' : 'fail'}"><span>${g.done ? '✅' : '❌'}</span><span>${esc(g.text)}</span><b>${esc(g.value)}</b></div>`).join('')}
        ${bonus ? `<div class="sh-mres-bonus">🎁 Thưởng nhiệm vụ: +${bonus} ¥</div>` : ''}</div>`;
    this.hideModal('rs-modal');
    this.showModal('m-summary');
    this.sfx.coin();
    this.renderAll();
  },

  resetAll() {
    if (!window.confirm('Xóa toàn bộ tiến trình của game này và chơi lại từ đầu?')) return;
    try { localStorage.removeItem(this.saveKey()); } catch (e) { /* bỏ qua */ }
    if (this.cloud.loggedIn) this.cloudApi.post({ resetSave: true }).catch(() => {});
    this.state = this.defaultState();
    this.groups = []; this.orders = []; this.incidents = []; this.dirtyStack = 0; this.pendingDelivery = null; this.closed = false;
    this.initTableRuntime();
    this.hideModal('m-pause');
    this.renderAll();
    this.showTitle();
  },

  // --------------------------------------------------------------------------- tài khoản
  async initCloud() {
    let data;
    try { data = await this.cloudApi.getProgress(); } catch (e) { this.cloud.offline = true; return; }
    if (!data || !data.loggedIn) return;
    const lu = this.cloudApi.localUser();
    Object.assign(this.cloud, {
      loggedIn: true,
      name: (data.user && data.user.name) || (lu && lu.name) || 'Bạn',
      picture: (data.user && data.user.picture) || (lu && lu.picture) || '',
      best: data.best || null,
      history: Array.isArray(data.history) ? data.history : []
    });
    const server = data.save && data.save.v === SAVE_VERSION ? data.save : null;
    if (this.state.isOpen) return;
    if (server && (Number(server.updatedAt) || 0) > (Number(this.state.updatedAt) || 0)) {
      try { localStorage.setItem(this.saveKey(), JSON.stringify(server)); } catch (e) { /* bỏ qua */ }
      this.loadSave();
      this.initTableRuntime();
      this.renderAll();
      if (this.titleVisible()) this.showTitle();
    } else if (this.state.updatedAt) {
      this.save();
    }
  },
  async pushDayResult(record, save) {
    try {
      const r = await this.cloudApi.post({ dayResult: record, save: this.cloudSave(save) });
      if (r && r.best) this.cloud.best = r.best;
      if (r && Array.isArray(r.history)) this.cloud.history = r.history;
      if (r && r.newBest) this.toast(`🏆 Kỷ lục mới: ${fmt(r.best.earnings)} ¥ — đã cập nhật bảng xếp hạng!`);
      this.renderAccount();
    } catch (e) { this.toast('⚠️ Chưa gửi được kết quả lên bảng xếp hạng (mất kết nối).', true); }
  },
  cloudSave(save) { return { ...save, reviews: (save.reviews || []).slice(0, 20) }; },   // máy chủ giới hạn dung lượng bản lưu

  // --------------------------------------------------------------------------- khách chờ bàn
  askToWait(gid) {
    const grp = this.groups.find((g) => g.id === gid);
    if (!grp) return;
    grp.waiting = true;
    this.speak('请稍等一下！');
    const next = this.groups.find((g) => !g.waiting);
    this.curGroupId = next ? next.id : gid;
    this.renderAll();
  },
  currentGroup() { return this.groups.find((g) => g.id === this.curGroupId) || this.groups.find((g) => !g.waiting) || this.groups[0] || null; },

  // --------------------------------------------------------------------------- thanh toán bằng hội thoại
  payingTables() { return Object.keys(this.tableRT).filter((tid) => this.tableRT[tid].state === 'Table_Payment'); },
  payDialogue(tid) {
    const rt = this.tableRT[tid];
    if (!rt.dlg) rt.dlg = createCheckoutDialogue({ due: rt.bill, pay: Math.random() < 0.55 ? 'cash' : 'qr' });
    return rt.dlg;
  },
  choosePay(i) {
    const tid = this.payTid;
    const rt = tid && this.tableRT[tid];
    if (!rt || rt.state !== 'Table_Payment') return;
    const result = pickOption(this.payDialogue(tid), i);
    if (result.ignored) return;
    if (!result.ok) { this.sfx.warn(); this.toast(`❌ ${result.why}`, true); this.renderAll(); return; }
    this.sfx.pop();
    this.speak(result.spoken[result.spoken.length - 1]);
    this.renderAll();
    if (result.finished) setTimeout(() => { if (this.tableRT[tid] === rt) { this.completePayment(tid, false); this.renderAll(); } }, 900);
  },

  // --------------------------------------------------------------------------- vẽ giao diện
  // chỉ thay DOM khi nội dung đổi, để nút không bị dựng lại giữa lúc đang bấm
  paint(id, html) {
    if (this.htmlCache.get(id) === html) return;
    this.htmlCache.set(id, html);
    this.$(id).innerHTML = html;
  },
  sayBlock(zh, pin, vi, cls = '') {
    return `<div class="sh-say ${cls}"><b class="zh">${esc(zh)}</b>${this.showPinyin ? `<small class="pin">${esc(pin)}</small>` : ''}${this.showVi ? `<small class="vi">${esc(vi)}</small>` : ''}</div>`;
  },

  renderAll() {
    if (!this.$('sh-money')) return;
    this.renderHUD();
    this.renderRail();
    this.renderGreet();
    this.renderHall();
    this.renderPay();
    this.syncTabs();
  },
  // restaurant_game.js gọi các tên cũ sau mỗi thay đổi
  renderOrderBar() { this.renderAll(); },
  renderTables() { this.renderAll(); },
  renderEntrance() { this.renderAll(); },
  renderIncidents() { this.renderAll(); },
  renderHotspots() { this.renderAll(); },

  renderHUD() {
    const s = this.state;
    this.setText('sh-money', `${fmt(s.money)} ¥`);
    this.setText('sh-day', `第${s.day}天`);
    this.setText('sh-clock', this.formatClock());
    this.setText('sh-clock-lb', this.closed ? '打烊 Đã đóng cửa' : 'Giờ bán');
    this.setText('sh-clock-ic', this.closed ? '🌙' : '⏳');
    this.$('sh-clock-fill').style.width = `${100 - Math.min(100, ((s.minutes - OPEN_MIN) / (CLOSE_MIN - OPEN_MIN)) * 100)}%`;
    const revenue = s.isOpen ? s.dayStats.revenue : 0;
    this.setText('sh-goal', `${fmt(revenue)} / ${fmt(this.goal())}`);
    this.$('sh-goal-fill').style.width = `${Math.min(100, (revenue / this.goal()) * 100)}%`;
    this.setText('sh-level', `Lv.${s.level}`);
    this.setText('sh-rating', `${this.avgRating().toFixed(1)}★`);
    this.setText('sh-hot', fmt(s.hotPoints));
    this.$('sh-hud-close').style.display = s.isOpen && !this.closed ? '' : 'none';
  },

  renderRail() {
    const cur = this.currentGroup();
    this.paint('sh-rail-q', this.groups.map((g) => `<button type="button" class="sh-rq ${cur && g.id === cur.id ? 'cur' : ''} ${g.waiting ? 'waiting' : ''}" data-act="group" data-id="${g.id}" title="${esc(g.profile.zh)} · ${g.size} người"><img src="${g.profile.img}" alt=""><b class="zh">${g.size}位</b></button>`).join('') || '<small>Chưa có khách</small>');
    this.setText('sh-rail-info', this.state.isOpen ? `✅ Đã phục vụ ${this.state.dayStats.served} bàn · 🍳 Đang nấu ${this.orders.length} đơn` : '');
  },

  renderGreet() {
    const s = this.state;
    const g = this.currentGroup();
    const dishes = s.activeDishes.map((id) => this.recMap[id]).filter(Boolean);
    const revenue = `<div class="sh-revenue"><b class="zh">今日营收</b><strong>${fmt(s.isOpen ? s.dayStats.revenue : 0)} ¥</strong><div><span>✅ Bàn đã phục vụ</span><b>${s.isOpen ? s.dayStats.served : 0}</b></div></div>`;
    let door; let bubble = ''; let hint;
    if (!g) {
      const status = s.isOpen ? (this.closed ? 'Đã đóng cửa…' : 'Đang chờ khách…') : 'Bấm ▶ để mở cửa';
      door = `<div class="sh-door"><div class="sh-bell">🔔</div><div class="sh-door-glass empty"><b class="zh">欢迎光临</b><small>${status}</small></div></div>`;
      if (!s.isOpen) bubble = '<div class="sh-bubble"><button type="button" class="sh-btn" data-act="play"><span class="zh">开门</span> Mở cửa đón khách</button></div>';
      hint = '💡 Khi có khách, nghe họ đi mấy người rồi dẫn vào bàn phù hợp.';
    } else {
      const table = this.findAvailableTable(g.size);
      door = `<div class="sh-door"><div class="sh-bell">🔔</div><div class="sh-door-glass"><img src="${g.profile.img}" alt=""></div></div><div class="sh-nametag"><b class="zh">${esc(g.profile.zh)}</b><span>${esc(g.profile.vi)} · ${g.size} người</span></div>`;
      const zh = `你好，我们一共${g.size}位。`;
      bubble = `<div class="sh-bubble"><div class="sh-bubble-head"><span>🗣️ Khách nói</span><button type="button" class="sh-say-btn" data-say="${zh}"><i class="fa-solid fa-volume-high"></i></button></div>`
        + this.sayBlock(zh, `Nǐ hǎo, wǒmen yīgòng ${g.size} wèi.`, `Chào bạn, chúng tôi đi tất cả ${g.size} người.`, 'big')
        + (table ? `<button type="button" class="sh-btn" data-act="seat" data-id="${g.id}" data-tid="${table.id}"><span class="zh">这边请</span> Dẫn vào ${esc(table.label.split(' (')[0])}</button>` : `<div class="sh-taken warn">Chưa có bàn trống đủ ${g.size} chỗ.</div>`)
        + (g.waiting ? '<div class="sh-taken">⏳ Khách đang đợi ở cửa.</div>' : `<button type="button" class="sh-btn ghost" data-act="wait" data-id="${g.id}"><span class="zh">请稍等</span> Mời khách đợi</button>`)
        + '</div>';
      hint = table ? `✅ Còn bàn phù hợp: ${table.seats} chỗ ở ${esc(table.zoneLabel.split(' (')[0])}.` : '💡 Dọn bàn hoặc mở thêm bàn trong Nâng cấp. Khách đợi không bị trừ điểm.';
    }
    const open = Object.values(this.tableRT).filter((r) => r.state !== 'Table_Locked');
    this.paint('st-greet', '<div class="sh-scene"><div class="sh-awning-big"><span class="sh-awning-sign zh">餐厅经理</span></div><div class="sh-scene-main">'
      + `<div class="sh-wall-left"><div class="sh-chalk"><b class="zh">今日菜单</b><ul>${dishes.slice(0, 4).map((d) => `<li><span>${d.icon} ${esc(d.vi)}</span><em>${d.price}¥</em></li>`).join('')}</ul></div>${revenue}</div>`
      + `<div class="sh-center"><div class="sh-doorbox">${door}</div>${bubble}</div>`
      + `<div class="sh-wall-right"><div class="sh-shelf">${dishes.slice(0, 6).map((d) => `<span>${d.icon}</span>`).join('')}</div></div></div>`
      + `<div class="sh-counter"><div class="sh-counter-top"><div class="sh-counter-items">${dishes.slice(0, 8).map((d) => `<span class="sh-citem" title="${esc(d.vi)}">${d.icon}</span>`).join('')}</div><div class="sh-counter-decor"><span class="sh-register"><i></i></span><span class="sh-jar j1"></span><span class="sh-jar j2"></span></div></div>`
      + `<div class="sh-counter-front"><div class="sh-signboard"><b class="zh">餐厅经理</b><small>🪑 Bàn trống ${open.filter((r) => r.state === 'Table_Available').length}/${open.length}</small></div></div></div>`
      + `<div class="sh-counter-board">${revenue}</div></div>`
      + `<div class="sh-footer greet"><div class="sh-hint">${hint}</div></div>`);
  },

  tableCard(t) {
    const rt = this.tableRT[t.id];
    const ord = rt.orderId ? this.orders.find((o) => o.id === rt.orderId) : null;
    let status = 'Bàn trống'; let btn = ''; let cls = 'free';
    const button = (act, label, extra = '') => `<button type="button" class="sh-btn small" data-act="${act}" data-tid="${t.id}" ${extra}>${label}</button>`;
    if (rt.state === 'Table_Occupied') { cls = 'todo'; status = 'Chờ gọi món'; btn = button('order', '📝 Ghi order'); }
    else if (rt.state === 'Table_WaitingFood') {
      if (ord && ord.status === 'ready') { cls = 'todo'; status = 'Món đã xong'; btn = button('serve', '🍽️ Bưng món', `data-id="${ord.id}"`); }
      else { cls = 'busy'; status = '🍳 Đang nấu'; }
    } else if (rt.state === 'Table_Dining') {
      cls = rt.thirsty ? 'todo' : 'busy';
      status = rt.thirsty ? 'Khách xin nước' : '😋 Đang ăn';
      if (rt.thirsty) btn = button('water', '💧 Rót nước');
    } else if (rt.state === 'Table_Payment') { cls = 'todo'; status = 'Gọi tính tiền'; btn = button('pay-table', '💬 Tính tiền'); }
    else if (rt.state === 'Table_Cleaning') { cls = 'todo'; status = 'Cần dọn'; btn = button('clean', '🧹 Dọn bàn'); }
    const who = rt.group ? `<img src="${rt.group.profile.img}" alt="">` : '<span>🪑</span>';
    const food = ord ? ord.items.map((i) => i.icon).join('') : rt.dishesOnTable.join('');
    return `<div class="rs-table ${cls}"><div class="rs-table-head">${who}<div><b class="zh">${esc(t.zhLabel)}</b><small>${t.seats} chỗ${rt.group ? ` · ${rt.group.size} khách` : ''}</small></div></div>`
      + `<div class="rs-table-state">${status} <span>${food}</span></div>${rt.state === 'Table_WaitingFood' || rt.state === 'Table_Dining' ? `<i class="rs-bar" data-bar="${t.id}"><u></u></i>` : ''}${btn}</div>`;
  },

  renderHall() {
    const delivery = this.pendingDelivery && this.pendingDelivery.ready;
    const jobs = [
      delivery ? '<button type="button" class="sh-btn small" data-act="receive">📦 Nhận hàng vào kho</button>' : '',
      this.dirtyStack > 0 ? `<button type="button" class="sh-btn small" data-act="wash">🧼 <span class="zh">洗碗</span> Rửa chén (${this.dirtyStack})</button>` : '',
      ...this.incidents.map((i) => `<button type="button" class="sh-btn small" data-act="incident" data-id="${i.id}">${i.type === 'broken' ? '💥 Ly bị vỡ' : '🧹 Sàn bị đổ'}</button>`)
    ].join('');
    const zones = ZONES.map(([zone, vi, zh]) => {
      const tables = this.data.tables.filter((t) => t.zone === zone && this.tableRT[t.id].state !== 'Table_Locked');
      return tables.length ? `<h4 class="rs-zone">${vi} <span class="zh">${zh}</span></h4><div class="rs-tables">${tables.map((t) => this.tableCard(t)).join('')}</div>` : '';
    }).join('');
    this.paint('st-hall', `${jobs ? `<div class="rs-jobs">${jobs}</div>` : ''}${zones}`
      + '<div class="sh-footer"><div class="sh-hint">💡 Bàn viền đậm là bàn đang cần bạn. Bếp tự nấu sau khi ghi order.</div><button type="button" class="sh-btn small ghost" data-act="panel" data-panel="upgrade">➕ Mở thêm bàn</button></div>');
    this.updateBars();
  },
  updateBars() {
    document.querySelectorAll('[data-bar]').forEach((el) => {
      const rt = this.tableRT[el.dataset.bar];
      const waiting = rt.state === 'Table_WaitingFood';
      const ratio = waiting ? 1 - rt.waitSec / rt.maxWait : rt.eatSec / rt.eatTotal;
      const u = el.firstElementChild;
      u.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
      u.className = !waiting ? 'eat' : ratio < 0.25 ? 'red' : ratio < 0.55 ? 'amber' : '';
    });
  },

  renderPay() {
    const waiting = this.payingTables();
    // giữ bàn đang nói chuyện cho tới khi xong
    if (!waiting.includes(this.payTid)) this.payTid = waiting[0] || null;
    if (!this.payTid) { this.paint('st-pay', '<div class="sh-wait">Chưa có bàn nào gọi tính tiền.</div>'); return; }
    const t = this.tblMap[this.payTid];
    const rt = this.tableRT[this.payTid];
    const dlg = this.payDialogue(this.payTid);
    const last = [...dlg.log].reverse().find((m) => m.who === 'cust');
    const turn = dlg.turns[dlg.idx];
    const opts = turn && turn.who === 'me'
      ? '<div class="sh-ps-optgrid col">' + turn.options.map((o, i) => `<button type="button" class="pay-opt ${o.tried ? 'wrong' : ''}" data-act="answer" data-i="${i}" ${o.tried ? 'disabled' : ''}><span class="lt">💬</span><span class="tx"><b class="zh">${esc(o.zh)}</b>${this.showPinyin ? `<small class="pin">${esc(o.pin)}</small>` : ''}${this.showVi ? `<small class="vi">${esc(o.vi)}</small>` : ''}</span></button>`).join('') + '</div>'
      : '<div class="pay-done">✅ Xong! Cảm ơn quý khách.</div>';
    const rows = (rt.lines || []).map((l) => `<div class="sh-pt-row"><span class="pr"><span class="ic">${l.icon}</span><span class="nm"><b>${esc(l.vi)}</b><small class="zh">(${esc(l.zh)})</small></span></span><span class="qt"><i>${l.qty}</i></span><span class="un">¥${l.unit}</span><b class="sub">¥${l.unit * l.qty}</b></div>`).join('');
    const cash = dlg.pay === 'cash';
    const method = (on, icon, vi, zh) => `<div class="sh-pt-m ${on ? 'on' : ''}"><span>${icon}</span><b>${vi}</b><small class="zh">${zh}</small>${on ? '<i>✔</i>' : ''}</div>`;
    const chips = waiting.length > 1 ? `<div class="rs-jobs">${waiting.map((id) => `<button type="button" class="sh-btn small ${id === this.payTid ? '' : 'ghost'}" data-act="pay-table" data-tid="${id}"><span class="zh">${esc(this.tblMap[id].zhLabel)}</span></button>`).join('')}</div>` : '';
    this.paint('st-pay', chips + '<div class="sh-payscene table">'
      + `<div class="sh-pt-left"><div class="sh-pt-custrow"><div class="sh-ps-cust"><div class="sh-ps-face"><img src="${rt.group.profile.img}" alt=""></div><b class="zh">${esc(rt.group.profile.zh)}</b></div>`
      + `<div class="sh-ps-bubble"><div class="sh-bubble-head"><span class="sh-ps-tag">${esc(t.label.split(' (')[0])}<span class="rs-due"> · Tổng ¥${rt.bill}</span></span><button type="button" class="sh-say-btn" data-say="${esc(last ? last.zh : '')}"><i class="fa-solid fa-volume-high"></i></button></div>${last ? this.sayBlock(last.zh, last.pin, last.vi, 'big') : ''}</div></div>`
      + `<div class="sh-ps-answer single"><div class="sh-opts">${opts}</div></div></div>`
      + '<div class="sh-pt-right"><div class="sh-pt-card nosize"><div class="sh-pt-ribbon">🛒 Thanh toán <span class="zh">(结账)</span></div>'
      + `<div class="sh-pt-head"><span>Món <span class="zh">(菜)</span></span><span>SL</span><span>Đơn giá</span><span>Thành tiền</span></div>${rows}`
      + `<div class="sh-pt-total"><span>Tổng cộng <span class="zh">(合计)</span>:</span><strong>¥${rt.bill}</strong></div></div>`
      + `<div class="sh-pt-method"><div class="sh-pt-mh">Phương thức thanh toán <span class="zh">(支付方式)</span></div><div class="sh-pt-mrow">${method(cash, '💵', 'Tiền mặt', '(现金)')}${method(!cash, '📱', 'Chuyển khoản', '(转账 / 扫码)')}</div></div></div></div>`);
  },

  syncTabs() {
    document.querySelectorAll('.sh-tab').forEach((b) => b.classList.toggle('active', b.dataset.st === this.station));
    document.querySelectorAll('.sh-station').forEach((s) => s.classList.toggle('active', s.id === `st-${this.station}`));
    const rts = Object.values(this.tableRT);
    const ready = new Set(this.orders.filter((o) => o.status === 'ready').map((o) => o.id));
    const counts = {
      greet: this.groups.filter((g) => !g.waiting).length,
      hall: rts.filter((r) => r.state === 'Table_Occupied' || r.state === 'Table_Cleaning' || r.thirsty || (r.state === 'Table_WaitingFood' && ready.has(r.orderId))).length + this.incidents.length,
      pay: this.payingTables().length
    };
    Object.entries(counts).forEach(([key, n]) => { const dot = this.$(`dot-${key}`); dot.hidden = !n; dot.textContent = n; });
  },

  newCustomer() {
    const used = new Set([...this.groups, ...Object.values(this.tableRT).map((r) => r.group).filter(Boolean)].map((g) => g.profile.id));
    return pickOne(CUSTOMERS.filter((c) => !used.has(c.id))) || pickOne(CUSTOMERS);
  }
};
