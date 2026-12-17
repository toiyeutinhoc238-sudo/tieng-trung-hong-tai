/**
 * Giao diện Quản Lý Nhà Hàng: màn hình chờ → HUD → bản đồ nhìn từ trên xuống (restaurant_map.js).
 * Người chơi bấm vào bàn / cửa / bếp, nhân vật đi tới rồi mới làm việc (như game Nông Trại).
 * Luật chơi (bàn, bếp, nhân viên, đánh giá…) nằm ở restaurant_game.js; các hàm ở đây được gắn vào class đó.
 */
import { titleButtons, NEW_GAME_CONFIRM } from './title_buttons.js';
import { ShopGame, makeCloud, CUSTOMERS, esc, fmt, pickOne } from './shop_engine.js';
import { createPayment, payAct, renderPayChat, renderPayActions, bindPayClicks } from './shop_payment.js';

const SAVE_VERSION = 1;
// số khách nói bằng chữ: 一位, 两位 (không đọc "1位", "二位")
const PEOPLE = ['', ['一', 'yí'], ['两', 'liǎng'], ['三', 'sān'], ['四', 'sì'], ['五', 'wǔ'], ['六', 'liù'], ['七', 'qī'], ['八', 'bā'], ['九', 'jiǔ'], ['十', 'shí']];
const OPEN_MIN = 9 * 60;
const CLOSE_MIN = 22 * 60;
const STAR_BONUS = 60;
const PANEL_TABS = [['shop', '📦 Nhập hàng'], ['warehouse', '🧺 Kho'], ['menu', '🍽️ Thực đơn'], ['upgrade', '🔧 Nâng cấp'], ['staff', '👥 Nhân viên']];

// Mượn đúng các hàm tài khoản / bảng xếp hạng của 8 game kia để hiển thị giống hệt
const borrowed = {};
['$', 'setText', 'renderAccount', 'switchRank', 'rankRow', 'rankTile', 'renderGlobalRank', 'renderMyRank'].forEach((name) => { borrowed[name] = ShopGame.prototype[name]; });

const headCard = (id, title, body, cls = '') => `<div class="sh-modal" id="${id}" style="display:none"><div class="sh-card gcard ${cls}"><div class="sh-card-head"><h3>${title}</h3><button type="button" class="sh-close" data-close="${id}" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button></div>${body}</div></div>`;
const plainCard = (id, inner, cls = '') => `<div class="sh-modal" id="${id}" style="display:none"><div class="sh-card ${cls}">${inner}</div></div>`;

const GUIDE = [
  ['🕘', 'Mở cửa 09:00 → 22:00', 'Mỗi ngày là một ca bán tính theo thời gian. Cuối ngày chấm sao theo doanh thu, đánh giá của khách và hội thoại thanh toán.'],
  ['📦', '进货 · Chuẩn bị trước khi mở cửa', 'Bấm <b>Nhập hàng</b> để mua nguyên liệu, nhận hàng ở trạm <b>Phục vụ</b>, và chọn món trong <b>Thực đơn</b>.'],
  ['🚶', 'Bấm để đi · 点击移动', 'Bấm vào <b>nền nhà</b> để nhân vật đi tới đó, hoặc bấm thẳng vào <b>bàn · cửa · quầy bếp</b>: nhân vật tự đi tới rồi mới làm việc. Cầu thang nối tầng 1, tầng 2 và sân vườn.'],
  ['🛎️', 'Đón khách · 接待', 'Khách đứng chờ ở <b>cửa vào</b> (dưới cùng). Bấm vào họ, nghe mấy người rồi <b>dẫn vào bàn</b>, hoặc mời khách đợi.'],
  ['🍳', 'Phục vụ · 大厅', 'Bấm bàn để ghi order, bếp nấu xong thì bấm bàn đó để lấy món ở quầy bếp rồi bưng ra. Rót nước, dọn bàn, rửa chén và xử lý sự cố đều phải đi tới tận nơi.'],
  ['💳', 'Thanh toán · 收银', 'Khách nói trả bằng <b>转账</b> (chuyển khoản), <b>刷卡</b> (quẹt thẻ) hay <b>现金</b> (tiền mặt). Bạn chọn đúng rồi làm: đưa mã QR và bấm quét · nhập số tiền trên máy · hoặc thối tiền. Làm sai sẽ giảm sao đánh giá.'],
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

  <main class="sh-main">
    <section class="sh-station active" id="st-map">
      <div class="rm-status" id="rm-status"></div>
      <div class="rm-view" id="rm-view">
        <div class="rm-sizer" id="rm-sizer">
          <div class="rm-world" id="rm-world">
            <img class="rm-bg" src="/assets/restaurant_map.jpg" alt="Nhà hàng" draggable="false">
            <div class="rm-layer" id="rm-layer"></div>
            <div class="rm-marker" id="rm-marker"></div>
            <div class="rm-player" id="rm-player"></div>
          </div>
        </div>
      </div>
    </section>
  </main>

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
    ${plainCard('m-greet', '<div id="greet-body"></div>', 'rs-greet')}
    ${headCard('m-pay', '💳 <span class="zh">收银</span> · Thanh toán', '<div id="pay-body"></div>', 'rs-pay')}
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
    this.showVi = true;
    this.curGroupId = null;
    this.payTid = null;
    this.closed = false;
    this.htmlCache = new Map();
    document.getElementById('shop-root').innerHTML = template();
    this.bindEvents();
    this.initMap();
    this.showTitle();
    this.initCloud().catch(() => {}).finally(() => { this.cloud.checked = true; this.renderAccount(); if (this.titleVisible()) this.showTitle(); });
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
    bindPayClicks(this.$('pay-body'), (act, v) => this.choosePay(act, v));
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
      table: () => this.tableJob(tid),
      grp: () => this.groupJob(id),
      'serve-order': () => this.serveFromPass(id),
      seat: () => { this.hideModal('m-greet'); this.seatGroup(id, tid); this.curGroupId = null; this.renderAll(); },
      wait: () => { this.hideModal('m-greet'); this.askToWait(id); },
      incident: () => this.incidentJob(id),
      wash: () => this.washJob(),
      receive: () => this.parcelJob()
    };
    if (actions[action]) actions[action]();
  },

  // --------------------------------------------------------------------------- khách ở cửa vào
  openGreet(gid) {
    const g = this.groups.find((x) => x.id === gid);
    if (!g) return;
    this.curGroupId = gid;
    const table = this.findAvailableTable(g.size);
    const [sizeZh, sizePin] = PEOPLE[g.size] || [String(g.size), String(g.size)];
    const zh = `你好，我们一共${sizeZh}位。`;
    this.$('greet-body').innerHTML = `<h3>🛎️ <span class="zh">接待</span> · Đón khách</h3>
      <div class="rs-greet-who"><img src="${g.profile.img}" alt=""><div><b class="zh">${esc(g.profile.zh)}</b><small>${esc(g.profile.vi)} · ${g.size} người</small></div></div>
      <div class="sh-bubble"><div class="sh-bubble-head"><span>🗣️ Khách nói</span><button type="button" class="sh-say-btn" data-say="${zh}"><i class="fa-solid fa-volume-high"></i></button></div>${this.sayBlock(zh, `Nǐ hǎo, wǒmen yígòng ${sizePin} wèi.`, `Chào bạn, chúng tôi đi tất cả ${g.size} người.`, 'big')}</div>
      ${table ? `<button type="button" class="sh-btn" data-act="seat" data-id="${g.id}" data-tid="${table.id}"><span class="zh">这边请</span> Dẫn vào ${esc(table.label.split(' (')[0])} · ${esc(table.zoneLabel.split(' (')[0])}</button>` : `<div class="sh-taken warn">Chưa có bàn trống đủ ${g.size} chỗ. Dọn bàn hoặc mở thêm bàn trong Nâng cấp nhé.</div>`}
      ${g.waiting ? '<div class="sh-taken">⏳ Khách đang đợi ở cửa.</div>' : `<button type="button" class="sh-btn ghost" data-act="wait" data-id="${g.id}"><span class="zh">请稍等</span> Mời khách đợi</button>`}
      <button type="button" class="sh-btn ghost" data-close="m-greet">Đóng</button>`;
    this.speak(zh);
    this.showModal('m-greet');
  },

  // --------------------------------------------------------------------------- thanh toán
  openPay(tid) {
    this.payTid = tid;
    this.payDialogue(tid);
    this.showModal('m-pay');
    this.renderPayModal();
    const first = this.tableRT[tid].dlg.log[0];
    if (first) this.speak(first.zh);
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
    titleButtons(this.$('sh-title').querySelector('[data-act="play"]'), {
      hasSave: this.hasSave(), day: s.day, onNew: () => this.newGame(),
      loading: !this.cloud.checked && !!(this.cloudApi.token() || this.cloudApi.localUser())
    });
    this.$('sh-title-progress').innerHTML = s.day > 1 || s.isOpen
      ? `<span>📅 <span class="zh">第${s.day}天</span></span><span>🪙 ${fmt(s.money)} ¥</span><span>⭐ Lv.${s.level}</span>` : '';
  },
  hideTitle() { this.$('sh-title').classList.add('hidden'); document.body.classList.remove('on-title'); },

  // --------------------------------------------------------------------------- ngày bán
  goal() { return Math.min(1000, 250 + 80 * (this.state.day - 1)); },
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

  hasSave() { return this.state.updatedAt > 0 || this.state.day > 1 || this.state.isOpen; },
  newGame() {
    if (this.hasSave()) {
      if (!window.confirm(NEW_GAME_CONFIRM)) return;
      this.wipe();
      this.save();
    }
    this.hideTitle();
    this.showMission();
  },

  resetAll() {
    if (!window.confirm(NEW_GAME_CONFIRM)) return;
    this.wipe();
    this.showTitle();
  },

  wipe() {
    try { localStorage.removeItem(this.saveKey()); } catch (e) { /* bỏ qua */ }
    if (this.cloud.loggedIn) this.cloudApi.post({ resetSave: true }).catch(() => {});
    this.state = this.defaultState();
    this.groups = []; this.orders = []; this.incidents = []; this.dirtyStack = 0; this.pendingDelivery = null; this.closed = false;
    this.initTableRuntime();
    ['m-pause', 'm-mission', 'm-summary', 'rs-modal'].forEach((id) => this.hideModal(id));
    this.renderAll();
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
    this.renderAll();
  },

  // --------------------------------------------------------------------------- thanh toán bằng hội thoại
  payingTables() { return Object.keys(this.tableRT).filter((tid) => this.tableRT[tid].state === 'Table_Payment'); },
  payDialogue(tid) {
    const rt = this.tableRT[tid];
    if (!rt.dlg) rt.dlg = createPayment({ due: rt.bill });
    return rt.dlg;
  },
  choosePay(act, v) {
    const tid = this.payTid;
    const rt = tid && this.tableRT[tid];
    if (!rt || rt.state !== 'Table_Payment' || !rt.dlg || rt.dlg.finished) return;
    const result = payAct(rt.dlg, act, v);
    if (result.ignored) return;
    if (!result.ok) { this.sfx.warn(); this.toast(`❌ ${result.why}`, true); this.renderPayModal(); return; }
    if (result.silent) { if (act === 'add') this.sfx.coin(); this.renderPayModal(); return; }
    this.sfx.pop();
    if (result.spoken && result.spoken.length) this.speak(result.spoken.join('，'));
    this.renderPayModal();
    if (result.finished) {
      setTimeout(() => {
        if (this.tableRT[tid] !== rt) return;
        this.hideModal('m-pay');
        this.completePayment(tid, false);
        this.renderAll();
      }, 1100);
    }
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
    this.renderMap();
    this.renderPayModal();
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

  renderMap() {
    this.paint('rm-layer', this.mapHtml());
    const rev = this.state.isOpen ? this.state.dayStats.revenue : 0;
    this.paint('rm-status', `<span>✅ Đã phục vụ <b>${this.state.isOpen ? this.state.dayStats.served : 0}</b> bàn</span><span>🍳 Đang nấu <b>${this.orders.length}</b> đơn</span><span>🧑‍🤝‍🧑 Khách chờ <b>${this.groups.length}</b></span><span>🪙 Hôm nay <b>${fmt(rev)} ¥</b></span>`);
    this.updateBars();
  },
  updateBars() {
    document.querySelectorAll('[data-bar]').forEach((el) => {
      const rt = this.tableRT[el.dataset.bar];
      if (!rt) return;
      const waiting = rt.state === 'Table_WaitingFood';
      const ratio = waiting ? 1 - rt.waitSec / rt.maxWait : rt.eatSec / rt.eatTotal;
      const u = el.firstElementChild;
      u.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
      u.className = !waiting ? 'eat' : ratio < 0.25 ? 'red' : ratio < 0.55 ? 'amber' : '';
    });
  },

  // cửa sổ thanh toán: khách nói cách trả → chọn đúng → đưa mã QR / nhập số tiền / thối tiền
  renderPayModal() {
    if (!this.visible('m-pay')) return;
    const tid = this.payTid;
    const rt = tid && this.tableRT[tid];
    if (!rt || rt.state !== 'Table_Payment' || !rt.group) { this.hideModal('m-pay'); return; }
    const t = this.tblMap[tid];
    const dlg = this.payDialogue(tid);
    const opts = { showPinyin: this.showPinyin, showVi: this.showVi };
    const rows = (rt.lines || []).map((l) => `<div class="rs-pbill-row"><span>${l.icon} ${esc(l.vi)} <small class="zh">(${esc(l.zh)})</small></span><em>×${l.qty}</em><b>¥${l.unit * l.qty}</b></div>`).join('');
    this.paint('pay-body', `<div class="rs-pay-who"><img src="${rt.group.profile.img}" alt=""><div><b>${esc(t.label.split(' (')[0])}</b><small class="zh">${esc(rt.group.profile.zh)} · ${rt.group.size}位</small></div><button type="button" class="sh-say-btn" data-say="${esc(dlg.log[0].zh)}" title="Nghe lại"><i class="fa-solid fa-volume-high"></i></button></div>`
      + `<div class="rs-pbill">${rows}<div class="rs-pbill-total"><span>合计 Tổng cộng</span><strong>¥${rt.bill}</strong></div></div>`
      + `<div class="rs-pchat">${renderPayChat(dlg, opts)}</div><div class="rs-pact">${renderPayActions(dlg, opts)}</div>`);
  },

  newCustomer() {
    const used = new Set([...this.groups, ...Object.values(this.tableRT).map((r) => r.group).filter(Boolean)].map((g) => g.profile.id));
    return pickOne(CUSTOMERS.filter((c) => !used.has(c.id))) || pickOne(CUSTOMERS);
  }
};
