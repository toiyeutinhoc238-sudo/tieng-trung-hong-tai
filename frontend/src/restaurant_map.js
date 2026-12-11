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
  // tầng 1 (TBL_08 là bản nhân bản của một bàn vẽ sẵn vì ảnh chỉ có 19 bàn, game có 20)
  TBL_01: [440, 700], TBL_02: [662, 575], TBL_03: [712, 690], TBL_04: [918, 612], TBL_05: [868, 520], TBL_06: [958, 715], TBL_08: [255, 704],
  // tầng 2
  TBL_09: [348, 247], TBL_10: [517, 278], TBL_11: [550, 205], TBL_12: [715, 240], TBL_13: [865, 200], TBL_14: [918, 283],
  // sân vườn
  TBL_07: [1255, 643], TBL_15: [1330, 500], TBL_16: [1470, 585], TBL_17: [1235, 382], TBL_18: [1500, 412], TBL_19: [1230, 242], TBL_20: [1425, 290]
};
const ROUND = new Set(['TBL_07', 'TBL_15', 'TBL_16', 'TBL_17', 'TBL_18', 'TBL_19', 'TBL_20']);
const CLONE = { TBL_08: { src: [358, 636, 164, 136] } };

// chỗ ngồi quanh bàn (so với tâm bàn)
const SEATS = [[-70, 8], [70, 8], [0, -46], [0, 58], [-44, -40], [44, -40], [-44, 52], [44, 52]];

// vùng đi được (đa giác) — tầng 2, cầu thang, tầng 1, vỉa hè + lối vào, sân vườn
const WALK = [
  [[118, 214], [1092, 206], [1092, 332], [96, 336]],
  [[1035, 300], [1108, 300], [1162, 590], [1072, 590]],
  [[155, 625], [1182, 625], [1182, 860], [155, 860]],
  [[550, 498], [1052, 498], [1052, 630], [550, 630]],
  [[1050, 585], [1215, 585], [1215, 700], [1050, 700]],
  [[60, 856], [1445, 856], [1445, 941], [60, 941]],
  [[1190, 200], [1655, 200], [1655, 690], [1330, 690], [1325, 884], [1190, 884]]
];
// vật cản (hình chữ nhật [x1, y1, x2, y2]) ngoài các bàn
const BLOCK = [
  [120, 180, 192, 280], [66, 262, 120, 334], [1022, 165, 1088, 258],                 // cây tầng 2
  [555, 495, 620, 528], [712, 495, 776, 528], [955, 495, 1022, 528], [995, 500, 1055, 590],   // cây tầng 1 sát tường
  [1050, 690, 1148, 810], [1135, 750, 1186, 838],                                       // cây + đèn cuối tầng 1
  [425, 785, 540, 864], [560, 785, 675, 864], [780, 785, 895, 864], [925, 785, 1035, 864],   // chậu hoa trước quán
  [1325, 695, 1612, 862],                                                                 // hồ nước
  [1358, 160, 1402, 225], [1473, 200, 1517, 265], [1120, 245, 1164, 310], [1618, 345, 1662, 410], [1171, 480, 1215, 545],
  [1528, 460, 1572, 525], [1145, 645, 1189, 710], [1366, 605, 1410, 670], [1283, 705, 1327, 770]      // đèn sân vườn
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
// ---------------------------------------------------------------------------- nhân vật chibi (cùng một bộ vẽ cho phục vụ + khách)
const OL = 'stroke="#7a4426" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"';
const SKINS = ['#ffdcbc', '#f7c9a0', '#e9b48a', '#fbe3cf', '#d9a07a'];
const HAIRS = ['#3a2a22', '#5b3a29', '#1f1a1a', '#8a5a2b', '#b9783a', '#2e2e3a', '#6b3b2e'];
const TOPS = ['#e0675a', '#5b9bd5', '#6dbb7a', '#f0b84a', '#a679c9', '#ef8fb0', '#4fb3b3', '#ff9b52', '#8fa6e8', '#c9784a'];
const BOTTOMS = ['#4a4a63', '#5a3b2a', '#3f5a6b', '#6a5a4a'];
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join(''); };
const HAIR_FRONT = 'M14 24C13 13 20 8 30 8s17 5 16 16c-4-5-8-8-13-9-4 4-12 7-19 9z';

function hairBack(st, hr) {
  if (st === 1) return '<path d="M12 27C10 12 18 6 30 6s20 6 18 21c0 8-1 14-4 16-1-6-3-10-4-12H20c-1 2-3 6-4 12-3-2-4-8-4-16z" fill="' + hr + '" ' + OL + '/>';
  if (st === 2) return '<path d="M43 13c10-1 12 12 7 22-2-5-4-8-8-11z" fill="' + hr + '" ' + OL + '/>';
  if (st === 4) return '<circle cx="14" cy="27" r="6" fill="' + hr + '" ' + OL + '/><circle cx="46" cy="27" r="6" fill="' + hr + '" ' + OL + '/>';
  return '';
}
function hairFront(st, hr, cap) {
  const hi = '<path d="M20 13q5-3 11-3" stroke="rgba(255,255,255,.38)" stroke-width="2" fill="none" stroke-linecap="round"/>';
  if (st === 5) return '<path d="M14 25c-3 3-3 9 0 13 1-5 2-9 3-12zM46 25c3 3 3 9 0 13-1-5-2-9-3-12z" fill="' + hr + '" ' + OL + '/>';
  if (st === 4) return '<g fill="' + hr + '" ' + OL + '><circle cx="17" cy="15" r="6.5"/><circle cx="25" cy="9.5" r="7"/><circle cx="35" cy="9.5" r="7"/><circle cx="43" cy="15" r="6.5"/><path d="M15 22c4 1 8-1 11-5 4 4 11 6 19 5-1-4-3-6-6-8H21c-3 2-5 5-6 8z"/></g>' + hi;
  if (st === 1) return '<path d="M15 23c2-9 8-14 15-14s13 5 15 14c-5-1-10-4-14-9-3 5-9 8-16 9z" fill="' + hr + '" ' + OL + '/>' + hi;
  let o = '<path d="' + HAIR_FRONT + '" fill="' + hr + '" ' + OL + '/>' + hi;
  if (st === 3) o += '<circle cx="30" cy="5.5" r="6" fill="' + hr + '" ' + OL + '/><path d="M26 4q4-2 8 0" stroke="rgba(255,255,255,.35)" stroke-width="1.6" fill="none"/>';
  if (st === 6) o += '<path d="M13 20c1-10 8-15 17-15s16 5 17 15z" fill="' + cap + '" ' + OL + '/><path d="M9 21h30q4 0 4 3H11q-4-1-2-3z" fill="' + shade(cap, 0.82) + '" ' + OL + '/>';
  return o;
}

// o: { skin, hair, st (kiểu tóc 0-6), top, bottom, role: 'waiter' | 'guest', bust, mood: 'smile' | 'eat' | 'flat', w }
function person(o) {
  const sk = o.skin; const hr = o.hair; const st = o.st || 0; const top = o.top; const waiter = o.role === 'waiter';
  const eyes = ['24', '36'].map((x) => '<ellipse cx="' + x + '" cy="28.5" rx="2.4" ry="3" fill="#3b2416" class="rm-eye"/><circle cx="' + (x - 0.8) + '" cy="27.4" r=".95" fill="#fff"/>').join('');
  const brows = '<path d="M20.5 22.5q3.5-2.4 7 0M32.5 22.5q3.5-2.4 7 0" stroke="' + shade(hr, 0.75) + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
  const mouth = o.mood === 'eat' ? '<ellipse class="rm-mouth" cx="30" cy="35" rx="2.8" ry="2.2" fill="#8a3a2e"/>' : o.mood === 'flat' ? '<path d="M27 35.500h6" stroke="#a04a3a" stroke-width="1.8" fill="none" stroke-linecap="round"/>' : '<path d="M26 34.500q4 3.800 8 0" stroke="#a04a3a" stroke-width="1.9" fill="none" stroke-linecap="round"/>';
  const glasses = st === 5 ? '<g fill="rgba(255,255,255,.28)" stroke="#6a4a36" stroke-width="1.4"><circle cx="24" cy="28.5" r="4.6"/><circle cx="36" cy="28.5" r="4.6"/><path d="M28.600 28h2.800" fill="none"/></g>' : '';
  const arm = (cls, x, ox) => '<g class="ar ' + cls + '" style="transform-origin:' + ox + 'px 46px"><rect x="' + x + '" y="44" width="8" height="17" rx="4" fill="' + (waiter ? '#fff6e8' : top) + '" ' + OL + '/><circle cx="' + (x + 4) + '" cy="62" r="3.6" fill="' + sk + '" ' + OL + '/></g>';
  const leg = (cls, x) => '<g class="lg ' + cls + '" style="transform-origin:' + (x + 4) + 'px 62px"><rect x="' + x + '" y="61" width="8" height="16" rx="4" fill="' + o.bottom + '" ' + OL + '/><ellipse cx="' + (x + 4) + '" cy="77.500" rx="6" ry="3.200" fill="#5a3b2a" ' + OL + '/></g>';
  const torso = '<path d="M15 66c0-14 4-25 15-25s15 11 15 25c0 2-4 3-15 3s-15-1-15-3z" fill="' + top + '" ' + OL + '/><path d="M30 41c11 0 15 11 15 25 0 2-4 3-15 3z" fill="rgba(90,40,10,.13)"/>'
    + (waiter
      ? '<path d="M22 52h16l2.500 16c-4 1.200-8 1.600-10.500 1.600S23.500 69.200 19.500 68z" fill="#fff6e8" ' + OL + '/><path d="M23 42q7 6.500 14 0l-2 7q-5 3-10 0z" fill="#d83a35" ' + OL + '/><rect x="27" y="56" width="6" height="5" rx="1.500" fill="#f1d9b8" ' + OL + '/>'
      : '<path d="M24 41.500l6 7 6-7z" fill="' + shade(top, 1.18) + '" ' + OL + '/>');
  const toque = waiter ? '<path d="M17 13c-3-9 4-12 8-9 2-4 8-4 10 0 4-3 11 0 8 9z" fill="#fff" ' + OL + '/><rect x="17" y="11" width="26" height="7" rx="3" fill="#fff" ' + OL + '/><path d="M24 6v5M30 4v7M36 6v5" stroke="#e6d6c0" stroke-width="1.200" fill="none"/>' : '';
  const hairLayer = waiter ? '<path d="M15 22c2-6 7-8 15-8s13 2 15 8c-5-1-10-3-15-5-5 2-10 4-15 5z" fill="' + hr + '" ' + OL + '/>' : hairFront(st, hr, o.cap || '#c2562b');
  const head = hairBack(waiter ? 0 : st, hr)
    + '<circle cx="14" cy="29" r="3.200" fill="' + sk + '" ' + OL + '/><circle cx="46" cy="29" r="3.200" fill="' + sk + '" ' + OL + '/>'
    + '<circle cx="30" cy="26" r="16.500" fill="' + sk + '" ' + OL + '/><path d="M30 9.500a16.500 16.500 0 0 1 0 33c8-3 11-13 8-21z" fill="rgba(160,80,30,.10)"/>'
    + hairLayer + toque + brows + eyes
    + '<ellipse cx="19" cy="33" rx="3.200" ry="2.200" fill="#ff8f86" opacity=".5"/><ellipse cx="41" cy="33" rx="3.200" ry="2.200" fill="#ff8f86" opacity=".5"/>'
    + glasses + mouth;
  const vb = o.bust ? '5 3 50 58' : '0 0 60 84';
  const w = o.w || (o.bust ? 40 : 54); const h = Math.round(w * (o.bust ? 58 / 50 : 84 / 60));
  return '<svg viewBox="' + vb + '" width="' + w + '" height="' + h + '" aria-hidden="true">'
    + (o.bust ? '' : '<ellipse cx="30" cy="79" rx="17" ry="4.500" fill="rgba(70,35,10,.28)"/>' + leg('lg-l', 21) + leg('lg-r', 31))
    + arm('ar-l', 11, 15) + arm('ar-r', 41, 45) + torso + '<g class="rm-gh">' + head + '</g></svg>';
}
// dáng từng người từ một hạt giống: mọi nơi (ngồi / đi / phục vụ) cùng một diện mạo
function lookOf(seed) {
  const k = Math.abs(seed | 0);
  const elder = k % 11 === 0;
  return { skin: SKINS[k % SKINS.length], hair: elder ? '#d6d6d6' : HAIRS[(k >> 2) % HAIRS.length], st: elder ? 5 : [0, 1, 2, 3, 4, 0, 1, 6][(k >> 3) % 8], top: TOPS[(k >> 1) % TOPS.length], bottom: BOTTOMS[(k >> 4) % BOTTOMS.length], role: 'guest' };
}
const WAITER = person({ skin: '#ffdcbc', hair: '#6a3f26', st: 0, top: '#fff6e8', bottom: '#5a3b2a', role: 'waiter', w: 56 });
const guestSvg = (seed, eating) => person({ ...lookOf(seed), bust: true, mood: eating ? 'eat' : 'smile', w: 40 });
const walkerSvg = (seed) => person({ ...lookOf(seed), mood: 'smile', w: 46 });

// lớp "sống động" đặt trên ảnh nền: hơi nước bếp, đèn lồng nhấp nháy, cánh hoa rơi, gợn nước, đom đóm, mèo đi dạo
const LANTERNS = [[348, 92], [490, 52], [581, 20], [765, 40], [917, 55], [1057, 115], [1085, 160], [92, 222], [182, 400], [592, 400], [740, 402], [973, 398], [73, 470], [22, 605], [1380, 195], [1495, 235], [1142, 280], [1640, 380], [1193, 515], [1550, 495], [1167, 680], [1388, 640], [1305, 740], [1160, 800]];
// các vùng của ảnh nền được cắt ra rồi đung đưa rất nhẹ (tán cây, chậu cây, đèn treo, ô, hoa) để cảnh không đứng yên
// [x, y, rộng, cao, gốc xoay, biên độ (độ), chu kỳ (giây)]
const SWAY = [
  [1400, 0, 271, 235, '55% 92%', 0.7, 7], [1480, 735, 191, 206, '60% 8%', 0.8, 8], [1010, 0, 245, 125, '50% 100%', 0.6, 9], [0, 0, 235, 150, '40% 100%', 0.7, 8.5],
  [0, 828, 125, 113, '50% 100%', 1.0, 6.5], [1560, 250, 111, 330, '50% 100%', 0.6, 7.5],
  // chậu cây trong nhà
  [118, 176, 76, 76, '50% 100%', 1.4, 4.6], [66, 262, 56, 54, '50% 100%', 1.6, 5.1], [324, 122, 62, 66, '50% 100%', 1.4, 5.5], [676, 98, 78, 78, '50% 100%', 1.3, 4.9],
  [1020, 163, 72, 72, '50% 100%', 1.4, 5.3], [552, 430, 66, 60, '50% 100%', 1.5, 4.7], [706, 428, 72, 62, '50% 100%', 1.4, 5.2], [948, 428, 74, 62, '50% 100%', 1.5, 4.8],
  [994, 488, 62, 52, '50% 100%', 1.5, 5.6], [1048, 676, 100, 80, '50% 100%', 1.3, 5], [0, 722, 78, 62, '50% 100%', 1.5, 5.4],
  // chậu hoa trước quán
  [424, 778, 118, 54, '50% 100%', 0.9, 4.2], [558, 778, 118, 54, '50% 100%', 0.9, 4.6], [778, 778, 118, 54, '50% 100%', 0.9, 4.4], [922, 778, 116, 54, '50% 100%', 0.9, 4.8],
  // ô che sân vườn
  [1165, 140, 120, 70, '50% 100%', 0.8, 6], [1360, 197, 120, 70, '50% 100%', 0.8, 6.6], [1175, 290, 120, 70, '50% 100%', 0.8, 5.8], [1450, 325, 120, 70, '50% 100%', 0.8, 6.3], [1280, 395, 120, 70, '50% 100%', 0.8, 6.1], [1425, 490, 120, 70, '50% 100%', 0.8, 6.8], [1200, 535, 120, 70, '50% 100%', 0.8, 5.9],
  // dây đèn trong vườn
  [1140, 92, 250, 58, '50% 0%', 0.4, 5]
];
const HANG = [[348, 92], [490, 52], [581, 20], [765, 40], [917, 55], [1057, 115], [1085, 160], [92, 222], [182, 400], [592, 400], [740, 402], [973, 398], [73, 470]];   // đèn lồng treo: đu đưa
function swayHtml() {
  let h = '';
  SWAY.forEach(([x, y, w, ht, o, a, d], i) => { h += '<i class="am-sw" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + ht + 'px;background-position:-' + x + 'px -' + y + 'px;--o:' + o + ';--a:' + a + 'deg;--d:' + d + 's;--dl:' + (-(i * 0.9) % d).toFixed(2) + 's"></i>'; });
  HANG.forEach(([x, y], i) => { h += '<i class="am-sw am-lan" style="left:' + (x - 20) + 'px;top:' + (y - 30) + 'px;width:40px;height:56px;background-position:-' + (x - 20) + 'px -' + (y - 30) + 'px;--o:50% 0%;--a:' + (2.2 + (i % 3) * 0.5) + 'deg;--d:' + (3.2 + (i % 4) * 0.5) + 's;--dl:' + (-i * 0.7).toFixed(2) + 's"></i>'; });
  return h;
}
const CHEF = person({ skin: '#f3c49c', hair: '#2e2e3a', st: 0, top: '#fff6e8', bottom: '#4a4a63', role: 'waiter', w: 58 });

function ambientHtml() {
  let h = swayHtml();
  h += '<span class="am-chef" style="left:366px;top:548px">' + CHEF + '</span>';
  LANTERNS.forEach(([x, y], i) => { h += `<i class="am-glow" style="left:${x}px;top:${y}px;animation-delay:${-((i * 0.73) % 4)}s;animation-duration:${3 + (i % 4) * 0.7}s"></i>`; });
  [[330, 487], [402, 487]].forEach(([x, y], k) => { for (let i = 0; i < 4; i++) h += `<i class="am-steam" style="left:${x + (i - 1.5) * 9}px;top:${y}px;animation-delay:${-(i * 0.9 + k * 0.4)}s"></i>`; });
  for (let i = 0; i < 12; i++) h += `<i class="am-petal" style="left:${1380 + (i * 53) % 290}px;top:${-20 - (i * 37) % 60}px;animation-delay:${-(i * 1.3)}s;animation-duration:${7 + (i % 5)}s;--dx:${-60 - (i % 4) * 35}px"></i>`;
  for (let i = 0; i < 3; i++) h += `<i class="am-ripple" style="left:${1420 + i * 70}px;top:${765 + (i % 2) * 28}px;animation-delay:${-i * 1.1}s"></i>`;
  for (let i = 0; i < 9; i++) h += `<i class="am-fly" style="left:${1250 + (i * 71) % 380}px;top:${300 + (i * 97) % 380}px;animation-delay:${-i * 0.9}s;animation-duration:${5 + (i % 4)}s"></i>`;
  h += '<span class="am-cat"><svg viewBox="0 0 60 40" width="60" height="40"><path class="am-tail" d="M6 24c-8-2-6-14 0-14" fill="none" stroke="#e8923a" stroke-width="5" stroke-linecap="round"/><ellipse cx="26" cy="26" rx="19" ry="10" fill="#f0a24c"/><path d="M14 20q4-4 8 0M24 18q4-4 8 0" stroke="#d9822e" stroke-width="2.5" fill="none"/><circle cx="46" cy="18" r="9" fill="#f0a24c"/><path d="M39 12l1-8 6 5zM53 12l-1-8-6 5z" fill="#f0a24c"/><circle cx="43" cy="17" r="1.4" fill="#3a2418"/><circle cx="50" cy="17" r="1.4" fill="#3a2418"/><path d="M44.5 21q1.5 1.5 3 0" stroke="#a04a3a" stroke-width="1.2" fill="none"/><g class="am-legs"><rect x="14" y="31" width="5" height="8" rx="2.5" fill="#e8923a"/><rect x="31" y="31" width="5" height="8" rx="2.5" fill="#e8923a"/></g></svg></span>';
  return h;
}

// ---------------------------------------------------------------------------- phần gắn vào RestaurantGame
export const restaurantMap = {
  initMap() {
    const start = nearestWalk(730, 800);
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
    this.spots = { door: spot(730, 890), pass: spot(400, 652), wash: spot(250, 652), parcel: spot(840, 890) };
    const world = this.$('rm-world');
    if (world && !world.querySelector('.rm-amb')) { const amb = document.createElement('div'); amb.className = 'rm-amb'; amb.innerHTML = ambientHtml(); world.insertBefore(amb, this.$('rm-layer')); }
    if (world && !this.$('rm-walk')) { const wk = document.createElement('div'); wk.id = 'rm-walk'; wk.className = 'rm-walk'; world.insertBefore(wk, this.$('rm-player')); }
    this.walkers = []; this.arriving = {};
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

  // đường đi giữa hai điểm (cho khách); trả về mảng điểm hoặc null
  routeBetween(a, b) {
    const f = nearestWalk(a[0], a[1], this.reach, 14); const t = nearestWalk(b[0], b[1], this.reach, 14);
    if (!f || !t) return null;
    const seg = astar(f[0], f[1], t[0], t[1]); if (!seg) return null;
    return smooth([a].concat(seg.slice(1).map(([gx, gy]) => center(gx, gy)))).slice(1);
  },

  // khách đi vào (dir 'in': từ vỉa hè tới bàn) hoặc đi ra (dir 'out': từ bàn ra cửa) — chỉ là hiệu ứng, không đổi luật chơi
  spawnWalkers(tid, group, dir) {
    const stand = this.stand && this.stand[tid]; const door = this.spots && this.spots.door; const host = this.$('rm-walk');
    if (!group || !stand || !door || !host) return;
    const street = [door[0], 946];
    const route = dir === 'in' ? this.routeBetween(street, stand) : this.routeBetween(stand, door);
    if (!route || !route.length) return;
    if (dir === 'out') route.push([door[0] + 6, 950]);
    const seed = [...group.id].reduce((q, ch) => q + ch.charCodeAt(0), 0);
    const n = Math.min(group.size, 4);
    if (dir === 'in') this.arriving[tid] = n;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div'); el.className = 'rm-wk walking'; el.style.opacity = '0';
      el.innerHTML = walkerSvg(seed * 7 + i * 13 + 5);
      host.appendChild(el);
      const start = dir === 'in' ? street : stand;
      this.walkers.push({ el, x: start[0] + (i % 2 ? 14 : -14), y: start[1], path: route.map((p) => [p[0] + (i % 2 ? 10 : -10) * (i ? 1 : 0), p[1] + i * 3]), delay: i * 0.55 + (dir === 'out' ? 0.2 : 0), v: 0, sp: 150 + ((seed + i * 5) % 5) * 12, face: 1, tid, dir });
    }
  },

  tickWalkers(dt) {
    const arrived = [];
    this.walkers = this.walkers.filter((w) => {
      if (w.delay > 0) { w.delay -= dt; return true; }
      w.v = Math.min(w.sp, w.v + w.sp * dt / 0.25);
      let left = w.v * dt;
      while (left > 0 && w.path.length) {
        const nx = w.path[0]; const dx = nx[0] - w.x; const dy = nx[1] - w.y; const d = Math.hypot(dx, dy);
        if (d <= left) { w.x = nx[0]; w.y = nx[1]; left -= d; w.path.shift(); } else { w.x += dx / d * left; w.y += dy / d * left; left = 0; if (Math.abs(dx) > 1) w.face = dx < 0 ? -1 : 1; }
      }
      const fade = w.dir === 'out' ? (w.path.length ? 1 : 0) : 1;
      w.el.style.opacity = fade ? '1' : '0';
      w.el.style.transform = 'translate(' + w.x.toFixed(1) + 'px,' + w.y.toFixed(1) + 'px)';
      w.el.style.zIndex = String(Math.round(w.y));
      w.el.firstElementChild.style.transform = 'scaleX(' + w.face + ')';
      if (w.path.length) return true;
      w.el.remove();
      if (w.dir === 'in') arrived.push(w.tid);
      return false;
    });
    if (arrived.length) {
      arrived.forEach((tid) => { if (this.arriving[tid] > 0) this.arriving[tid] -= 1; if (this.arriving[tid] <= 0) delete this.arriving[tid]; });
      if (this.renderMap) this.renderMap();
    }
  },

  mapTick(dt) {
    if (this.walkers && this.walkers.length) this.tickWalkers(dt);
    const m = this.mp; if (!m) return;
    if (!m.path.length) { m.v = 0; return; }
    m.v = Math.min(SPEED, (m.v || 0) + SPEED * dt / 0.16);
    const lastP = m.path[m.path.length - 1];
    const toEnd = Math.hypot(lastP[0] - m.x, lastP[1] - m.y);
    let left = m.v * Math.max(0.4, Math.min(1, toEnd / 70)) * dt;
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
      const arriving = this.arriving && this.arriving[id] > 0;
      const guests = group && !arriving ? SEATS.slice(0, Math.min(group.size, SEATS.length)).map((p, i) => `<span class="rm-g ${rt.state === 'Table_Dining' ? 'eat' : ''}" style="left:${p[0]}px;top:${p[1]}px;animation-delay:${-(((seed + i) % 7) * 0.4)}s">${guestSvg(seed * 7 + i * 13 + 5, rt.state === 'Table_Dining')}</span>`).join('') : '';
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
      parts.push(`<button type="button" class="rm-job ${this.pendingDelivery.ready ? 'ready' : 'wait'}" style="left:870px;top:894px" ${this.pendingDelivery.ready ? 'data-act="receive"' : 'disabled'}>${this.pendingDelivery.ready ? '📦 Nhận hàng' : '🚚 Đang giao…'}</button>`);
    }

    // quầy ra món + khu rửa chén
    const tickets = this.orders.map((o) => {
      const ready = o.status === 'ready';
      return `<button type="button" class="rs-ticket rm-tk ${ready ? 'ready' : ''}" ${ready ? `data-act="serve-order" data-id="${o.id}"` : 'disabled'}><b>${o.tableNum}号</b><span>${o.items.map((i) => i.icon).join('')}</span><small>${ready ? 'Lấy món' : 'Đang nấu'}</small></button>`;
    }).join('');
    parts.push(`<div class="rm-pass" style="left:400px;top:582px"><span class="rm-pass-lb zh">厨房 · Bếp</span>${tickets || '<span class="rs-idle">Bếp đang rảnh</span>'}</div>`);
    if (this.dirtyStack > 0) parts.push(`<button type="button" class="rm-job ready" style="left:240px;top:530px" data-act="wash">🧼 Rửa chén (${this.dirtyStack})</button>`);

    this.incidents.forEach((i) => parts.push(`<button type="button" class="rm-inc" data-act="incident" data-id="${i.id}" style="left:${i.x}px;top:${i.y}px;z-index:${Math.round(i.y)}">${i.type === 'broken' ? '💥' : '💦'}<small>${i.type === 'broken' ? 'Ly vỡ' : 'Sàn đổ'}</small></button>`));
    return parts.join('');
  }
};
