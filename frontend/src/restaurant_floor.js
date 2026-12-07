/**
 * Mặt bằng nhà hàng nhìn từ trên xuống (trạm Phục vụ): bếp ở trên, mọi bàn cùng nằm trong một màn hình.
 * Toàn bộ hình bàn ghế, nhân vật vẽ bằng SVG nên phóng to / thu nhỏ vẫn nét.
 */
import { esc } from './shop_engine.js';

const SKIN = ['#ffd9b8', '#f2c094', '#d99f6c', '#ffe3c9'];
const HAIR = ['#4a2e1f', '#1f1a17', '#c98a2e', '#8a3f22', '#6b6b70'];
const SHIRT = ['#4f86c6', '#e2718a', '#6cae75', '#e8a33d', '#8d75c9', '#3fa9a2'];
const WOOD = { '1F': ['#d99a5b', '#9c6231'], '2F': ['#b8693f', '#7a3d20'], garden: ['#e6bd7e', '#a67a3f'] };

// mỗi khách một bộ màu cố định theo mã nhóm
const seedOf = (text) => [...String(text)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);

function chair(x, y, facingFront) {
  const back = facingFront ? `<rect x="${x - 11}" y="${y - 20}" width="22" height="20" rx="5" fill="#8c3f2a"/>` : `<rect x="${x - 11}" y="${y + 4}" width="22" height="14" rx="5" fill="#8c3f2a"/>`;
  return `<rect x="${x - 10}" y="${y - 6}" width="20" height="14" rx="5" fill="#b8553a"/>${back}`;
}

function person(x, y, seed, front) {
  const skin = SKIN[seed % SKIN.length];
  const hair = HAIR[(seed >> 1) % HAIR.length];
  const shirt = SHIRT[(seed >> 2) % SHIRT.length];
  const body = `<rect x="${x - 10}" y="${y - 6}" width="20" height="20" rx="9" fill="${shirt}"/>`;
  const head = front
    ? `<circle cx="${x}" cy="${y - 15}" r="12" fill="${skin}"/><path d="M${x - 12} ${y - 16}a12 12 0 0 1 24 0q-7 -2 -11 -7q-4 6 -13 7z" fill="${hair}"/><circle cx="${x - 4}" cy="${y - 13}" r="1.7" fill="#3b2416"/><circle cx="${x + 4}" cy="${y - 13}" r="1.7" fill="#3b2416"/><path d="M${x - 3} ${y - 8}q3 2.5 6 0" stroke="#a04a3a" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
    : `<circle cx="${x}" cy="${y - 13}" r="12" fill="${hair}"/>`;
  return body + head;
}

function seatLayout(seats) {
  if (seats <= 2) return { table: 56, back: [70], front: [70] };
  if (seats <= 4) return { table: 84, back: [50, 90], front: [50, 90] };
  return { table: 128, back: [24, 54, 86, 116], front: [24, 54, 86, 116] };
}

export function tableSvg(table, rt) {
  const { table: width, back, front } = seatLayout(table.seats);
  const [top, edge] = WOOD[table.zone] || WOOD['1F'];
  const spots = [];
  back.forEach((x, i) => { spots.push({ x, y: 42, back: true }); if (front[i] !== undefined) spots.push({ x: front[i], y: 100, back: false }); });
  const guests = rt.group ? Math.min(rt.group.size, spots.length) : 0;
  const seed = rt.group ? seedOf(rt.group.id) : 0;
  const draw = (isBack) => spots.map((s, i) => (s.back === isBack ? chair(s.x, s.y, isBack) + (i < guests ? person(s.x, s.y, seed + i * 53, isBack) : '') : '')).join('');
  const dishes = rt.state === 'Table_Cleaning' ? ['🍽️', '🥢'] : rt.dishesOnTable.slice(0, 4);
  const plates = dishes.map((icon, i) => {
    const x = 70 + (i - (dishes.length - 1) / 2) * 24;
    return `<ellipse cx="${x}" cy="62" rx="11" ry="7" fill="#fff"/><text x="${x}" y="66" font-size="13" text-anchor="middle">${icon}</text>`;
  }).join('');
  const x = 70 - width / 2;
  return `<svg viewBox="0 0 140 124" aria-hidden="true"><ellipse cx="70" cy="104" rx="${width / 2 + 14}" ry="14" fill="rgba(0,0,0,.14)"/>${draw(true)}`
    + `<rect x="${x}" y="52" width="${width}" height="38" rx="10" fill="${edge}"/><rect x="${x}" y="46" width="${width}" height="36" rx="10" fill="${top}"/><rect x="${x + 6}" y="51" width="${width - 12}" height="4" rx="2" fill="rgba(255,255,255,.28)"/>`
    + `${plates}${draw(false)}<circle cx="70" cy="76" r="11" fill="#fff4d6" stroke="${edge}" stroke-width="2"/><text x="70" y="80.5" font-size="12" font-weight="800" text-anchor="middle" fill="#5a3216">${table.num}</text></svg>`;
}

function tableCell(game, table, zoneLabel) {
  const rt = game.tableRT[table.id];
  const order = rt.orderId ? game.orders.find((o) => o.id === rt.orderId) : null;
  let bubble = ''; let act = ''; let tone = 'free';
  if (rt.state === 'Table_Occupied') { tone = 'todo'; act = 'order'; bubble = '📝 Gọi món'; }
  else if (rt.state === 'Table_WaitingFood') {
    if (order && order.status === 'ready') { tone = 'todo'; act = 'serve'; bubble = '🍽️ Bưng món'; }
    else { tone = 'busy'; bubble = `🍳 ${order ? order.items.map((i) => i.icon).join('') : ''}`; }
  } else if (rt.state === 'Table_Dining') {
    tone = rt.thirsty ? 'todo' : 'busy';
    act = rt.thirsty ? 'water' : '';
    bubble = rt.thirsty ? '💧 Rót nước' : '😋';
  } else if (rt.state === 'Table_Payment') { tone = 'todo'; act = 'pay-table'; bubble = '💰 Tính tiền'; }
  else if (rt.state === 'Table_Cleaning') { tone = 'todo'; act = 'clean'; bubble = '🧹 Dọn bàn'; }
  const bar = rt.state === 'Table_WaitingFood' || rt.state === 'Table_Dining' ? `<i class="rs-bar" data-bar="${table.id}"><u></u></i>` : '';
  const attrs = act ? `data-act="${act}" data-tid="${table.id}"${act === 'serve' ? ` data-id="${order.id}"` : ''}` : 'disabled';
  return `<button type="button" class="rs-cell ${tone} zone-${table.zone}" ${attrs} aria-label="${esc(table.label)}">`
    + `${zoneLabel ? `<em>${zoneLabel}</em>` : ''}${bubble ? `<span class="rs-bubble">${bubble}</span>` : ''}${tableSvg(table, rt)}${bar}</button>`;
}

const ZONE_NAMES = { '1F': '🏠 Tầng 1', '2F': '🪟 Tầng 2', garden: '🌿 Sân vườn' };

export function floorHtml(game) {
  const tables = game.data.tables.filter((t) => game.tableRT[t.id].state !== 'Table_Locked');
  const cells = tables.map((t, i) => tableCell(game, t, new Set(tables.map((x) => x.zone)).size > 1 && (i === 0 || tables[i - 1].zone !== t.zone) ? ZONE_NAMES[t.zone] : ''));
  if (tables.length < game.data.tables.length) cells.push('<button type="button" class="rs-cell add" data-act="panel" data-panel="upgrade"><b>➕</b><small>Mở thêm bàn</small></button>');

  const tickets = game.orders.map((o) => {
    const ready = o.status === 'ready';
    return `<button type="button" class="rs-ticket ${ready ? 'ready' : ''}" ${ready ? `data-act="serve" data-id="${o.id}"` : 'disabled'}><b>${o.tableNum}号</b><span>${o.items.map((i) => i.icon).join('')}</span><small>${ready ? 'Bưng ra' : 'Đang nấu'}</small></button>`;
  }).join('');
  const jobs = [
    game.pendingDelivery && game.pendingDelivery.ready ? '<button type="button" class="rs-ticket ready" data-act="receive"><b>📦</b><small>Nhận hàng</small></button>' : '',
    game.dirtyStack > 0 ? `<button type="button" class="rs-ticket ready" data-act="wash"><b>🧼</b><small>Rửa chén (${game.dirtyStack})</small></button>` : '',
    ...game.incidents.map((i) => `<button type="button" class="rs-ticket alert" data-act="incident" data-id="${i.id}"><b>${i.type === 'broken' ? '💥' : '💦'}</b><small>${i.type === 'broken' ? 'Ly vỡ' : 'Sàn đổ'}</small></button>`)
  ].join('');
  const waiting = game.groups.length;
  return '<div class="rs-room">'
    + `<div class="rs-kitchen"><span class="rs-chef">👨‍🍳<small class="zh">厨房</small></span><div class="rs-pass">${tickets || '<span class="rs-idle">Bếp đang rảnh</span>'}${jobs}</div>`
    + `<button type="button" class="rs-door ${waiting ? 'has' : ''}" data-act="station" data-st="greet">🚪<small>${waiting ? `${waiting} nhóm chờ` : 'Cửa'}</small></button></div>`
    + `<div class="rs-floor" id="rs-floor" data-count="${cells.length}">${cells.join('')}</div></div>`;
}

// Chọn số cột sao cho ô bàn to nhất mà vẫn thấy hết, không phải cuộn
export function fitFloor() {
  const floor = document.getElementById('rs-floor');
  if (!floor || !floor.clientWidth) return;
  const count = Number(floor.dataset.count) || 1;
  const width = floor.clientWidth - 8;
  const height = floor.clientHeight - 8;
  const ratio = 140 / 132;   // rộng / cao của một ô
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const size = Math.min(width / cols, (height / Math.ceil(count / cols)) * ratio);
    if (size > best.size) best = { cols, size };
  }
  const size = Math.floor(Math.min(best.size, 240));
  floor.style.gridTemplateColumns = `repeat(${best.cols}, ${size}px)`;
  floor.style.gridAutoRows = `${Math.floor(size / ratio)}px`;
  floor.style.setProperty('--cell', `${size}px`);
}
