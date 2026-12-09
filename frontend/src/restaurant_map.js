/**
 * Bản đồ nhà hàng nhìn từ trên xuống (2 tầng + sân vườn) trên ảnh /assets/restaurant_map.jpg.
 * Người chơi bấm vào bàn / cửa / bếp → nhân vật tự đi tới (tìm đường A* như game Nông Trại) rồi mới làm việc.
 * Toạ độ trong file này là điểm ảnh của ảnh nền (1671 × 941); khung nhìn tự co giãn.
 */
import { esc } from './shop_engine.js';

export const MAP_W = 1671;
export const MAP_H = 941;
const CELL = 16;
const GW = Math.ceil(MAP_W / CELL);
const GH = Math.ceil(MAP_H / CELL);
const SPEED = 380;            // điểm ảnh / giây
const FACES = ['👩', '👨', '👧', '👦', '👵', '👴', '🧑', '👩‍🦰', '🧔', '👱'];

// tâm từng bàn vẽ sẵn trong ảnh
export const TABLE_POS = {
  // tầng 1
  TBL_01: [500, 722], TBL_02: [705, 625], TBL_03: [762, 745], TBL_04: [972, 652], TBL_05: [925, 553], TBL_06: [1013, 765],
  // tầng 2
  TBL_09: [372, 262], TBL_10: [585, 205], TBL_11: [550, 298], TBL_12: [760, 255], TBL_13: [918, 205], TBL_14: [975, 298],
  // sân vườn
  TBL_07: [1330, 688], TBL_08: [1312, 812], TBL_15: [1305, 265], TBL_16: [1510, 315], TBL_17: [1315, 410], TBL_18: [1600, 445], TBL_19: [1420, 540], TBL_20: [1565, 625]
};
const ROUND = new Set(['TBL_07', 'TBL_08', 'TBL_15', 'TBL_16', 'TBL_17', 'TBL_18', 'TBL_19', 'TBL_20']);
// bàn nhân bản từ một bàn vẽ sẵn (ảnh gốc chỉ có 19 bàn, game có 20)
const CLONE = { TBL_08: { src: [1262, 628, 140, 124] } };

// chỗ ngồi quanh bàn (so với tâm bàn)
const SEATS = [[-70, 8], [70, 8], [0, -46], [0, 58], [-44, -40], [44, -40], [-44, 52], [44, 52]];

// vùng đi được (đa giác) — tầng 2, cầu thang, tầng 1, vỉa hè + lối vào, sân vườn
const WALK = [
  [[105, 225], [1150, 215], [1150, 300], [1100, 345], [95, 350]],
  [[1100, 320], [1176, 320], [1238, 615], [1140, 630]],
  [[100, 665], [1270, 650], [1270, 830], [100, 830]],
  [[600, 450], [1085, 450], [1085, 665], [600, 665]],
  [[1085, 600], [1250, 600], [1250, 700], [1085, 700]],
  [[0, 905], [1250, 905], [1250, 941], [0, 941]],
  [[728, 810], [822, 810], [822, 941], [728, 941]],
  [[1250, 205], [1655, 205], [1655, 730], [1395, 735], [1385, 880], [1250, 885]]
];
// vật cản (hình chữ nhật [x1, y1, x2, y2]) ngoài các bàn
const BLOCK = [
  [95, 385, 585, 662],      // khu bếp
  [95, 650, 255, 785],      // kệ + đầu bếp ở quầy
  [85, 775, 392, 872],      // quầy thu ngân
  [130, 215, 205, 290], [70, 295, 130, 355], [1085, 185, 1150, 270],   // cây tầng 2
  [590, 455, 650, 560], [760, 460, 825, 560], [1005, 465, 1075, 560], [1060, 545, 1115, 620],
  [330, 715, 395, 780], [1115, 725, 1195, 860],                           // cây tầng 1
  [1225, 690, 1270, 750], [1365, 765, 1405, 820], [1620, 505, 1671, 570], [1240, 520, 1285, 590], [1570, 235, 1605, 285], [1205, 835, 1250, 890]   // đèn sân vườn
];

const inPoly = (x, y, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]; const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

function tableRect(id) {
  const [x, y] = TABLE_POS[id];
  return ROUND.has(id) ? [x - 78, y - 44, x + 78, y + 62] : [x - 82, y - 58, x + 82, y + 74];
}

// ---------------------------------------------------------------------------- lưới đi được + A*
const walk = new Uint8Array(GW * GH);
(function buildGrid() {
  const rects = [...BLOCK, ...Object.keys(TABLE_POS).map(tableRect)];
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const x = gx * CELL + CELL / 2; const y = gy * CELL + CELL / 2;
      if (!WALK.some((p) => inPoly(x, y, p))) continue;
      if (rects.some((r) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3])) continue;
      walk[gy * GW + gx] = 1;
    }
  }
}());
const cellOf = (v) => Math.max(0, Math.min(v, 1e9));
const toCell = (x, y) => [Math.min(GW - 1, Math.max(0, Math.floor(cellOf(x) / CELL))), Math.min(GH - 1, Math.max(0, Math.floor(cellOf(y) / CELL)))];
const isWalk = (gx, gy) => gx >= 0 && gy >= 0 && gx < GW && gy < GH && walk[gy * GW + gx] === 1;
const center = (gx, gy) => [gx * CELL + CELL / 2, gy * CELL + CELL / 2];

// ô đi được gần điểm (x, y) nhất; reach (nếu có) giới hạn trong vùng nối được với chỗ đứng
function nearestWalk(x, y, reach, maxR = 14) {
  const [cx, cy] = toCell(x, y);
  let best = null; let bd = Infinity;
  for (let r = 0; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const gx = cx + dx; const gy = cy + dy;
        if (!isWalk(gx, gy) || (reach && !reach[gy * GW + gx])) continue;
        const [px, py] = center(gx, gy);
        const d = (px - x) ** 2 + (py - y) ** 2;
        if (d < bd) { bd = d; best = [gx, gy]; }
      }
    }
    if (best && r >= 1) break;
  }
  return best;
}

function floodFrom(gx, gy) {
  const seen = new Uint8Array(GW * GH);
  const stack = [[gx, gy]]; seen[gy * GW + gx] = 1;
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const ny = y + dy;
      if (isWalk(nx, ny) && !seen[ny * GW + nx]) { seen[ny * GW + nx] = 1; stack.push([nx, ny]); }
    }
  }
  return seen;
}

function astar(sx, sy, tx, ty) {
  const n = GW * GH;
  const g = new Float32Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = [];
  const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1; const r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const h = (x, y) => { const dx = Math.abs(x - tx); const dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const s = sy * GW + sx; const t = ty * GW + tx;
  g[s] = 0; push(h(sx, sy), s);
  while (heap.length) {
    const [, cur] = pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === t) break;
    const cx = cur % GW; const cy = (cur / GW) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx; const ny = cy + dy;
        if (!isWalk(nx, ny)) continue;
        if (dx && dy && (!isWalk(cx + dx, cy) || !isWalk(cx, cy + dy))) continue;   // không cắt góc vật cản
        const ni = ny * GW + nx;
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; push(ng + h(nx, ny), ni); }
      }
    }
  }
  if (from[t] < 0 && t !== s) return null;
  const cells = [];
  for (let i = t; i !== -1; i = from[i]) cells.push([i % GW, (i / GW) | 0]);
  return cells.reverse();
}

// đường thẳng giữa hai điểm có đi được không (kiểm tra mỗi nửa ô)
function clearLine(a, b) {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL / 2));
  for (let i = 1; i < steps; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / steps; const y = a[1] + ((b[1] - a[1]) * i) / steps;
    const [gx, gy] = toCell(x, y);
    if (!isWalk(gx, gy)) return false;
  }
  return true;
}
function smooth(points) {
  if (points.length < 3) return points;
  const out = [points[0]];
  let i = 0;
  while (i < points.length - 1) {
    let j = points.length - 1;
    while (j > i + 1 && !clearLine(points[i], points[j])) j--;
    out.push(points[j]); i = j;
  }
  return out;
}

// ---------------------------------------------------------------------------- nhân vật
const WAITER = `<svg viewBox="0 0 60 92" width="60" height="92" aria-hidden="true">
  <ellipse cx="30" cy="86" rx="20" ry="6" fill="rgba(0,0,0,.25)"/>
  <g class="rm-legs"><rect x="19" y="62" width="9" height="22" rx="4" fill="#3c3340"/><rect x="32" y="62" width="9" height="22" rx="4" fill="#3c3340"/></g>
  <rect x="14" y="34" width="32" height="34" rx="12" fill="#fff6e8"/><rect x="18" y="42" width="24" height="26" rx="8" fill="#c2562b"/>
  <rect x="10" y="38" width="9" height="22" rx="4.5" fill="#fff6e8"/><rect x="41" y="38" width="9" height="22" rx="4.5" fill="#fff6e8"/>
  <circle cx="30" cy="24" r="16" fill="#ffd9b8"/>
  <path d="M14 22a16 16 0 0 1 32 0q-9 -3 -14 -10q-5 8 -18 10z" fill="#4a2e1f"/>
  <circle cx="24.5" cy="26" r="2" fill="#3b2416"/><circle cx="35.5" cy="26" r="2" fill="#3b2416"/>
  <path d="M25 32q5 4 10 0" stroke="#a04a3a" stroke-width="2" fill="none" stroke-linecap="round"/>
  <rect x="17" y="3" width="26" height="9" rx="3" fill="#fff"/><rect x="20" y="-3" width="20" height="8" rx="4" fill="#fff"/>
</svg>`;

// ---------------------------------------------------------------------------- phần gắn vào RestaurantGame
export const restaurantMap = {
  initMap() {
    const start = nearestWalk(700, 800);
    const [sx, sy] = center(start[0], start[1]);
    this.mp = { x: sx, y: sy, path: [], after: null, carry: '', scale: 1, face: 1, idle: 0 };
    this.reach = floodFrom(start[0], start[1]);
    // chỗ đứng cạnh từng bàn: ô nối được với lối đi, gần mép dưới bàn nhất
    this.stand = {};
    Object.keys(TABLE_POS).forEach((id) => {
      const [x, y] = TABLE_POS[id];
      const c = nearestWalk(x, y + 96, this.reach, 18) || nearestWalk(x, y, this.reach, 30);
      if (c) this.stand[id] = center(c[0], c[1]);
    });
    const spot = (x, y) => { const c = nearestWalk(x, y, this.reach, 20); return c ? center(c[0], c[1]) : [x, y]; };
    this.spots = { door: spot(775, 860), pass: spot(420, 678), wash: spot(556, 676), parcel: spot(840, 870) };
    const el = this.$('rm-player');
    if (el) { el.innerHTML = `<div class="rm-sprite">${WAITER}</div><span class="rm-carry" id="rm-carry"></span>`; }
    this.placePlayer();
    this.fitMap();
    this.onMapResize = () => this.fitMap();
    window.addEventListener('resize', this.onMapResize);
    this.$('rm-world').addEventListener('click', (e) => {
      if (e.target.closest('[data-act]')) return;
      const r = this.$('rm-world').getBoundingClientRect();
      this.walkToPoint((e.clientX - r.left) / this.mp.scale, (e.clientY - r.top) / this.mp.scale);
    });
  },

  fitMap() {
    const view = this.$('rm-view'); const sizer = this.$('rm-sizer'); const world = this.$('rm-world');
    if (!view || !sizer || !world || !view.clientWidth) return;
    let s = Math.min(view.clientWidth / MAP_W, view.clientHeight / MAP_H);
    if (MAP_W * s < 760) s = Math.max(s, view.clientHeight / MAP_H);     // màn hình hẹp: lấp đầy chiều cao rồi cuộn ngang
    this.mp.scale = s;
    sizer.style.width = `${Math.round(MAP_W * s)}px`;
    sizer.style.height = `${Math.round(MAP_H * s)}px`;
    world.style.transform = `scale(${s})`;
    this.followPlayer(true);
  },

  followPlayer(force = false) {
    const view = this.$('rm-view');
    if (!view || (view.scrollWidth <= view.clientWidth + 2 && view.scrollHeight <= view.clientHeight + 2)) return;
    const s = this.mp.scale;
    const tx = this.mp.x * s - view.clientWidth / 2; const ty = this.mp.y * s - view.clientHeight / 2;
    if (force) { view.scrollLeft = tx; view.scrollTop = ty; return; }
    view.scrollLeft += (tx - view.scrollLeft) * 0.12;
    view.scrollTop += (ty - view.scrollTop) * 0.12;
  },

  placePlayer() {
    const el = this.$('rm-player'); if (!el) return;
    const m = this.mp;
    el.style.transform = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`;
    el.style.zIndex = String(Math.round(m.y));
    el.firstElementChild.style.transform = `scaleX(${m.face})`;
    el.classList.toggle('walking', m.path.length > 0);
  },

  setCarry(icon) {
    this.mp.carry = icon || '';
    const c = this.$('rm-carry'); if (c) c.textContent = this.mp.carry;
  },

  // một lượt đi: danh sách điểm [x, y] (hoặc { at: [x, y], reach() }) nối nhau, tới nơi thì gọi after()
  goTo(points, after) {
    const m = this.mp;
    let from = toCell(m.x, m.y);
    if (!isWalk(from[0], from[1])) { const c = nearestWalk(m.x, m.y, null, 6); if (c) from = c; }
    const out = [];
    let prev = [m.x, m.y];
    for (const p of points) {
      const at = Array.isArray(p) ? p : p.at;
      const t = nearestWalk(at[0], at[1], this.reach, 14);
      const seg = t && astar(from[0], from[1], t[0], t[1]);
      if (!seg) { this.toast('🚫 Chỗ đó không đi tới được.', true); return false; }
      const pts = smooth([prev].concat(seg.slice(1).map(([gx, gy]) => center(gx, gy)))).slice(1);
      if (!pts.length) pts.push([prev[0], prev[1]]);
      const last = pts[pts.length - 1];
      if (!Array.isArray(p) && p.reach) last.reach = p.reach;
      out.push(...pts);
      from = t; prev = [last[0], last[1]];
    }
    m.path = out;
    m.after = after || null;
    if (!m.path.length) { const fn = m.after; m.after = null; if (fn) fn(); }
    this.placePlayer();
    return true;
  },

  walkToPoint(x, y) {
    const t = nearestWalk(x, y, this.reach, 6);
    if (!t) return;
    const [px, py] = center(t[0], t[1]);
    if (this.goTo([[px, py]], null)) this.showMarker(px, py);
  },

  showMarker(x, y) {
    const mk = this.$('rm-marker'); if (!mk) return;
    mk.style.left = `${x}px`; mk.style.top = `${y}px`;
    mk.classList.remove('on'); void mk.offsetWidth; mk.classList.add('on');
  },

  mapTick(dt) {
    const m = this.mp; if (!m || !m.path.length) return;
    let left = SPEED * dt;
    while (left > 0 && m.path.length) {
      const nx = m.path[0];
      const dx = nx[0] - m.x; const dy = nx[1] - m.y;
      const d = Math.hypot(dx, dy);
      if (d <= left) {
        m.x = nx[0]; m.y = nx[1]; left -= d;
        m.path.shift();
        if (nx.reach) nx.reach();
      } else {
        m.x += (dx / d) * left; m.y += (dy / d) * left; left = 0;
        if (Math.abs(dx) > 1) m.face = dx < 0 ? -1 : 1;
      }
    }
    this.placePlayer();
    this.followPlayer();
    if (!m.path.length) { const a = m.after; m.after = null; if (a) a(); }
  },

  // ---------------------------------------------------------------------------- việc cần làm ở từng chỗ
  // đi tới chỗ rồi làm; kiểm tra lại trạng thái bàn lúc tới nơi vì thời gian vẫn trôi
  tableJob(tid) {
    const rt = this.tableRT[tid]; const stand = this.stand[tid];
    if (!rt || !stand) return;
    const same = (st) => this.tableRT[tid] && this.tableRT[tid].state === st;
    if (rt.state === 'Table_Locked') { this.openPanel('upgrade'); return; }
    if (rt.state === 'Table_Available') { this.toast('🪑 Bàn trống. Ra cửa đón khách rồi dẫn vào bàn nhé!'); return; }
    if (rt.state === 'Table_Occupied') { this.goTo([stand], () => { if (same('Table_Occupied')) this.openOrderModal(tid); }); return; }
    if (rt.state === 'Table_WaitingFood') {
      const order = this.orders.find((o) => o.id === rt.orderId);
      if (!order || order.status !== 'ready') { this.toast('🍳 Bếp đang nấu món cho bàn này…'); return; }
      this.goTo([{ at: this.spots.pass, reach: () => this.setCarry('🍽️') }, stand], () => {
        this.setCarry('');
        if (same('Table_WaitingFood')) this.serveOrder(order.id, false);
      });
      return;
    }
    if (rt.state === 'Table_Dining') {
      if (!rt.thirsty) { this.toast('😋 Khách đang ăn, chưa cần gì.'); return; }
      this.goTo([stand], () => { if (this.tableRT[tid].thirsty) this.openWaterModal(tid); });
      return;
    }
    if (rt.state === 'Table_Payment') { this.goTo([stand], () => { if (same('Table_Payment')) this.openPay(tid); }); return; }
    if (rt.state === 'Table_Cleaning') { this.goTo([stand], () => { if (same('Table_Cleaning')) { this.cleanTable(tid, false); this.renderAll(); } }); }
  },

  serveFromPass(orderId) {
    const order = this.orders.find((o) => o.id === orderId);
    if (order) this.tableJob(order.tableId);
  },

  groupJob(gid) {
    this.goTo([this.spots.door], () => { if (this.groups.some((g) => g.id === gid)) this.openGreet(gid); });
  },
  incidentJob(id) {
    const inc = this.incidents.find((x) => x.id === id); if (!inc) return;
    this.goTo([[inc.x, inc.y + 20]], () => { if (this.incidents.some((x) => x.id === id)) this.openIncidentModal(id); });
  },
  washJob() {
    if (this.dirtyStack <= 0) { this.toast('🧼 Khu rửa chén đã sạch bong!'); return; }
    this.goTo([this.spots.wash], () => { this.washDishesManual(); this.renderAll(); });
  },
  parcelJob() {
    this.goTo([this.spots.parcel], () => { this.receiveDelivery(); this.renderAll(); });
  },

  // chỗ trống để làm rơi vỡ / đổ nước: ô sàn nhà thoáng (không sát vật cản)
  floorSpot() {
    const cells = [];
    for (let gy = 0; gy < GH; gy++) {
      for (let gx = 0; gx < GW; gx++) {
        if (!this.reach[gy * GW + gx]) continue;
        const [x, y] = center(gx, gy);
        if (x > 1190 || (y > 345 && y < 440) || y > 820) continue;   // chỉ trong nhà, không phải cầu thang hay vỉa hè
        let clear = true;
        for (let dy = -2; dy <= 2 && clear; dy++) for (let dx = -2; dx <= 2; dx++) if (!isWalk(gx + dx, gy + dy)) { clear = false; break; }
        if (clear) cells.push([x, y]);
      }
    }
    return cells.length ? cells[Math.floor(Math.random() * cells.length)] : [700, 780];
  },

  // ---------------------------------------------------------------------------- vẽ lớp phủ
  mapHtml() {
    const parts = [];
    Object.keys(TABLE_POS).forEach((id) => {
      const t = this.tblMap[id]; const rt = this.tableRT[id];
      if (!t || !rt) return;
      const [x, y] = TABLE_POS[id];
      const locked = rt.state === 'Table_Locked';
      const order = rt.orderId ? this.orders.find((o) => o.id === rt.orderId) : null;
      let tone = 'free'; let bubble = '';
      if (rt.state === 'Table_Occupied') { tone = 'todo'; bubble = '📝 Gọi món'; }
      else if (rt.state === 'Table_WaitingFood') {
        if (order && order.status === 'ready') { tone = 'todo'; bubble = '🍽️ Bưng món'; } else { tone = 'busy'; bubble = `🍳 ${order ? order.items.map((i) => i.icon).join('') : ''}`; }
      } else if (rt.state === 'Table_Dining') { tone = rt.thirsty ? 'todo' : 'busy'; bubble = rt.thirsty ? '💧 Rót nước' : '😋'; }
      else if (rt.state === 'Table_Payment') { tone = 'todo'; bubble = '💰 Tính tiền'; }
      else if (rt.state === 'Table_Cleaning') { tone = 'todo'; bubble = '🧹 Dọn bàn'; }
      const group = rt.group;
      const seed = group ? [...group.id].reduce((s, c) => s + c.charCodeAt(0), 0) : 0;
      const guests = group ? SEATS.slice(0, Math.min(group.size, SEATS.length)).map((p, i) => `<span class="rm-g" style="left:${p[0]}px;top:${p[1]}px">${FACES[(seed + i * 3) % FACES.length]}</span>`).join('') : '';
      const dishes = rt.state === 'Table_Cleaning' ? ['🍽️'] : rt.dishesOnTable.slice(0, 3);
      const dish = dishes.length ? `<span class="rm-dish">${dishes.join('')}</span>` : '';
      const clone = CLONE[id] ? `<span class="rm-clone" style="background-position:-${CLONE[id].src[0]}px -${CLONE[id].src[1]}px;width:${CLONE[id].src[2]}px;height:${CLONE[id].src[3]}px"></span>` : '';
      const bar = rt.state === 'Table_WaitingFood' || rt.state === 'Table_Dining' ? `<i class="rs-bar" data-bar="${id}"><u></u></i>` : '';
      parts.push(`<div class="rm-tbl ${tone} ${locked ? 'locked' : ''} ${ROUND.has(id) ? 'round' : ''}" style="left:${x}px;top:${y}px;z-index:${Math.round(y) + 5}">${clone}`
        + `${locked ? `<span class="rm-veil"></span><span class="rm-lock">🔒<small>Lv.${t.unlockLv}</small></span>` : ''}${guests}${dish}`
        + `<span class="rm-num">${t.num}</span>${bubble ? `<span class="rm-bubble">${bubble}</span>` : ''}${bar}`
        + `<button type="button" class="rm-hit" data-act="table" data-tid="${id}" aria-label="${esc(t.label)}"></button></div>`);
    });

    // cửa vào: khách đang chờ ngoài vỉa hè
    const gs = this.groups;
    parts.push(`<div class="rm-door" style="left:775px;top:905px"><b>🚪 Cửa vào</b></div>`);
    gs.forEach((g, i) => {
      const gx = 775 + (i - (gs.length - 1) / 2) * 96;
      parts.push(`<button type="button" class="rm-grp ${g.waiting ? 'waiting' : ''}" data-act="grp" data-id="${g.id}" style="left:${gx}px;top:922px" title="${esc(g.profile.zh)} · ${g.size} người"><img src="${g.profile.img}" alt=""><b class="zh">${g.size}位</b><span>${g.waiting ? '⏳ Đang đợi' : '🗣️ Đón khách'}</span></button>`);
    });
    if (this.pendingDelivery) {
      parts.push(`<button type="button" class="rm-job ${this.pendingDelivery.ready ? 'ready' : 'wait'}" style="left:870px;top:884px" ${this.pendingDelivery.ready ? 'data-act="receive"' : 'disabled'}>${this.pendingDelivery.ready ? '📦 Nhận hàng' : '🚚 Đang giao…'}</button>`);
    }

    // quầy ra món + khu rửa chén
    const tickets = this.orders.map((o) => {
      const ready = o.status === 'ready';
      return `<button type="button" class="rs-ticket rm-tk ${ready ? 'ready' : ''}" ${ready ? `data-act="serve-order" data-id="${o.id}"` : 'disabled'}><b>${o.tableNum}号</b><span>${o.items.map((i) => i.icon).join('')}</span><small>${ready ? 'Lấy món' : 'Đang nấu'}</small></button>`;
    }).join('');
    parts.push(`<div class="rm-pass" style="left:420px;top:566px"><span class="rm-pass-lb zh">厨房 · Bếp</span>${tickets || '<span class="rs-idle">Bếp đang rảnh</span>'}</div>`);
    if (this.dirtyStack > 0) parts.push(`<button type="button" class="rm-job ready" style="left:556px;top:538px" data-act="wash">🧼 Rửa chén (${this.dirtyStack})</button>`);

    this.incidents.forEach((i) => parts.push(`<button type="button" class="rm-inc" data-act="incident" data-id="${i.id}" style="left:${i.x}px;top:${i.y}px;z-index:${Math.round(i.y)}">${i.type === 'broken' ? '💥' : '💦'}<small>${i.type === 'broken' ? 'Ly vỡ' : 'Sàn đổ'}</small></button>`));
    return parts.join('');
  }
};
