/**
 * Thú cưng chó 🐕 & mèo 🐈 (宠物): mỗi con là một thực thể riêng, tự đi lại / chạy nhẹ / đứng nghỉ / ngồi / nằm trong khu vực của mình.
 *  - Chó sống ở sân nông trại (khu cỏ bên trái vườn rau), mèo sống trong nhà.
 *  - Chỉ đi trên ô trống (không xuyên tường/vật cản), tránh các ô sát vật tương tác (cửa, giường, bếp, chuồng, NPC…).
 *  - Các con giữ khoảng cách với nhau để không chồng lên nhau.
 *  - Dữ liệu lưu chỉ là SỐ LƯỢNG mỗi loại (dog, cat); vị trí sinh lại khi tải game → không thể nhân bản.
 */
export const PET_KINDS = {
  dog: { icon: '🐕', home: 'farm', walk: 1.5, run: 3.6, chn: '狗' },
  cat: { icon: '🐈', home: 'house', walk: 1.2, run: 3.0, chn: '猫' }
};
export const MAX_PET_EACH = 1;

// khu sân cho chó (nông trại): bên trái vườn rau, dưới giếng
const YARD = { x0: 1, x1: 5, y0: 8, y1: 15 };

// Các ô thú cưng được phép đứng / đi vào trong một khung cảnh
export function petTiles(sc, kind) {
  const home = PET_KINDS[kind].home;
  if (sc.id !== home) return [];
  const near = (x, y, d) => sc.objs.some(o => {
    if (o.kind === 'poop') return false;
    const pts = [[o.x, o.y, o.w, o.h]];
    if (o.stand) o.stand.forEach(([sx, sy]) => pts.push([sx, sy, 1, 1]));
    return pts.some(([ox, oy, ow, oh]) => x >= ox - d && x < ox + ow + d && y >= oy - d && y < oy + oh + d);
  });
  const make = (d) => {
    const out = [];
    for (let y = 0; y < sc.rows; y++) for (let x = 0; x < sc.cols; x++) {
      if (sc.block[y][x]) continue;
      if (sc.id === 'farm' && !(x >= YARD.x0 && x <= YARD.x1 && y >= YARD.y0 && y <= YARD.y1)) continue;
      if (sc.id === 'house' && (y < 1 || y > sc.rows - 3 || x < 1 || x > sc.cols - 2)) continue;
      if (d > 0 && near(x, y, d)) continue;
      out.push([x, y]);
    }
    return out;
  };
  let t = make(1);
  if (t.length < 4) t = make(0);
  return t;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// chọn ô đích: ngẫu nhiên, cách các thú cưng khác ≥ 1.2 ô (cả vị trí lẫn đích của chúng)
function pickTarget(pet, tiles, others) {
  const cand = tiles.filter(([x, y]) => others.every(o => Math.hypot(o.x - x, o.y - y) >= 1.2 && Math.hypot((o.tx ?? o.x) - x, (o.ty ?? o.y) - y) >= 1.2));
  const pool = cand.length ? cand : tiles;
  if (!pool.length) return null;
  const near = pool.filter(([x, y]) => Math.hypot(x - pet.x, y - pet.y) <= 5);
  const src = near.length ? near : pool;
  return src[Math.floor(Math.random() * src.length)];
}

export function spawnPet(kind, tiles, others, id) {
  const free = tiles.filter(([x, y]) => others.every(o => Math.hypot(o.x - x, o.y - y) >= 1.2));
  const pool = free.length ? free : tiles;
  const [x, y] = pool.length ? pool[Math.floor(Math.random() * pool.length)] : [3, 3];
  return { id, kind, x, y, tx: null, ty: null, state: 'idle', t: rnd(0.5, 2.5), face: Math.random() < 0.5 ? 1 : -1, seed: Math.random() * 100 };
}

// đảm bảo thú cưng không đứng trong ô bị chặn (ví dụ sau khi đặt thêm nội thất)
export function fixPetPosition(pet, tiles, others) {
  if (!tiles.length) return;
  const ok = tiles.some(([x, y]) => x === Math.round(pet.x) && y === Math.round(pet.y));
  if (ok) return;
  const [x, y] = pickTarget({ x: pet.x, y: pet.y }, tiles, others.filter(o => o !== pet)) || tiles[0];
  pet.x = x; pet.y = y; pet.tx = null; pet.ty = null; pet.state = 'idle'; pet.t = 1;
}

export function updatePet(pet, dt, tiles, others) {
  if (!tiles.length) return;
  const K = PET_KINDS[pet.kind];
  pet.t -= dt;
  if (pet.state === 'walk' || pet.state === 'run') {
    const dx = pet.tx - pet.x;
    const dy = pet.ty - pet.y;
    const d = Math.hypot(dx, dy);
    const sp = pet.state === 'run' ? K.run : K.walk;
    // tránh va vào con khác: nếu sắp chạm thì dừng nghỉ
    const blocked = others.some(o => o !== pet && dist({ x: pet.x + (dx / (d || 1)) * 0.5, y: pet.y + (dy / (d || 1)) * 0.5 }, o) < 0.75);
    if (blocked) { pet.state = 'idle'; pet.t = rnd(0.6, 1.6); pet.tx = null; return; }
    if (d < 0.06) { pet.x = pet.tx; pet.y = pet.ty; pet.tx = null; pet.ty = null; pet.state = 'idle'; pet.t = rnd(0.8, 2.2); return; }
    const k = Math.min(1, (dt * sp) / d);
    // đi theo trục (ô vuông) để không cắt qua vật cản: di chuyển trên trục dài trước
    let nx = pet.x;
    let ny = pet.y;
    if (Math.abs(dx) >= Math.abs(dy) * 0.5 && Math.abs(dx) > 0.06) nx += dx * k; else ny += dy * k;
    const okTile = (x, y) => tiles.some(([tx, ty]) => tx === Math.round(x) && ty === Math.round(y));
    if (okTile(nx, ny)) { if (Math.abs(nx - pet.x) > 0.01) pet.face = nx > pet.x ? 1 : -1; pet.x = nx; pet.y = ny; }
    else { pet.state = 'idle'; pet.t = rnd(0.5, 1.2); pet.tx = null; }
    return;
  }
  if (pet.t > 0) return;
  // chọn hành động kế tiếp
  const r = Math.random();
  if (r < 0.5) {
    const tg = pickTarget(pet, tiles, others);
    if (!tg) { pet.t = 1.5; return; }
    pet.tx = tg[0]; pet.ty = tg[1];
    pet.state = Math.random() < 0.3 ? 'run' : 'walk';
    pet.t = 99;
  } else if (r < 0.75) { pet.state = 'sit'; pet.t = rnd(2.5, 6); }
  else if (r < 0.9) { pet.state = 'lie'; pet.t = rnd(4, 9); }
  else { pet.state = 'idle'; pet.t = rnd(1, 3); }
}

// Vẽ chó/mèo bằng vector Canvas 2D sắc nét (tránh lỗi mờ & nhấp nháy của emoji khi lật/co giãn)
function drawDogVector(ctx, r, state, phase, t, seed) {
  const moving = state === 'walk' || state === 'run';
  const lie = state === 'lie';
  const sit = state === 'sit';
  const wag = Math.sin(t / (moving ? 90 : 180) + seed) * (moving ? 0.45 : 0.3);
  const stride = moving ? Math.sin(phase) * r * 0.22 : 0;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Đuôi cong vẫy nhẹ (phía sau: bên trái vì mặt hướng phải theo mặc định)
  ctx.save();
  ctx.translate(-r * 0.52, lie ? r * 0.14 : -r * 0.06);
  ctx.rotate(wag - 0.35);
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = Math.max(2.5, r * 0.18);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-r * 0.26, -r * 0.22, -r * 0.14, -r * 0.42);
  ctx.stroke();
  ctx.strokeStyle = '#fff5e0';
  ctx.lineWidth = Math.max(1.5, r * 0.1);
  ctx.beginPath();
  ctx.moveTo(-r * 0.17, -r * 0.34);
  ctx.lineTo(-r * 0.14, -r * 0.42);
  ctx.stroke();
  ctx.restore();

  // Chân sau & chân trước
  if (!lie) {
    ctx.strokeStyle = '#6d3b14';
    ctx.lineWidth = Math.max(1.4, r * 0.07);
    const legs = sit
      ? [[-r * 0.32, r * 0.22, r * 0.16, r * 0.24], [r * 0.22, r * 0.26, r * 0.12, r * 0.28]]
      : [
          [-r * 0.34 - stride, r * 0.2, r * 0.11, r * 0.3],
          [-r * 0.16 + stride, r * 0.2, r * 0.11, r * 0.3],
          [r * 0.14 - stride, r * 0.2, r * 0.11, r * 0.3],
          [r * 0.32 + stride, r * 0.2, r * 0.11, r * 0.3]
        ];
    legs.forEach(([lx, ly, lw, lh]) => {
      ctx.fillStyle = '#e5943c';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(lx - lw / 2, ly, lw, lh, lw / 2) : ctx.rect(lx - lw / 2, ly, lw, lh);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5e0';
      ctx.beginPath();
      ctx.arc(lx, ly + lh - lw * 0.35, lw * 0.48, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Thân (cam Shiba + bụng kem)
  ctx.fillStyle = '#f29f44';
  ctx.strokeStyle = '#6d3b14';
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.beginPath();
  if (lie) ctx.ellipse(-r * 0.05, r * 0.22, r * 0.56, r * 0.27, 0, 0, Math.PI * 2);
  else if (sit) ctx.ellipse(-r * 0.08, r * 0.1, r * 0.42, r * 0.34, -0.25, 0, Math.PI * 2);
  else ctx.ellipse(-r * 0.04, r * 0.08, r * 0.5, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bụng kem
  ctx.fillStyle = '#fff4dc';
  ctx.beginPath();
  ctx.ellipse(r * 0.06, lie ? r * 0.28 : r * 0.16, r * 0.28, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vòng cổ đỏ + chuông vàng
  const hx = lie ? r * 0.36 : sit ? r * 0.22 : r * 0.34;
  const hy = lie ? r * 0.06 : sit ? -r * 0.24 : -r * 0.16;
  ctx.strokeStyle = '#e53935';
  ctx.lineWidth = Math.max(2.2, r * 0.12);
  ctx.beginPath();
  ctx.moveTo(hx - r * 0.22, hy + r * 0.24);
  ctx.lineTo(hx + r * 0.1, hy + r * 0.28);
  ctx.stroke();
  ctx.fillStyle = '#ffca28';
  ctx.beginPath();
  ctx.arc(hx + r * 0.06, hy + r * 0.32, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Đầu tròn đáng yêu
  ctx.fillStyle = '#f5a64c';
  ctx.strokeStyle = '#6d3b14';
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.beginPath();
  ctx.arc(hx, hy, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tai vểnh tam giác (2 tai)
  [[-r * 0.2, -r * 0.22, -r * 0.3, -r * 0.54, -r * 0.02, -r * 0.32],
   [r * 0.06, -r * 0.3, r * 0.22, -r * 0.54, r * 0.28, -r * 0.2]].forEach(([x1, y1, x2, y2, x3, y3]) => {
    ctx.fillStyle = '#e5943c';
    ctx.beginPath();
    ctx.moveTo(hx + x1, hy + y1);
    ctx.lineTo(hx + x2, hy + y2);
    ctx.lineTo(hx + x3, hy + y3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Mõm trắng + mũi đen
  ctx.fillStyle = '#fff5e0';
  ctx.beginPath();
  ctx.ellipse(hx + r * 0.2, hy + r * 0.08, r * 0.19, r * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3e2723';
  ctx.beginPath();
  ctx.ellipse(hx + r * 0.33, hy + r * 0.03, r * 0.07, r * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mắt (nhắm khi nằm ngủ, mở to long lanh khi thức)
  if (lie) {
    ctx.strokeStyle = '#3e2723';
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.beginPath();
    ctx.arc(hx + r * 0.1, hy - r * 0.04, r * 0.07, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#2d1a0e';
    ctx.beginPath();
    ctx.arc(hx + r * 0.12, hy - r * 0.05, r * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(hx + r * 0.14, hy - r * 0.07, r * 0.025, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chân trước đặt ra phía trước khi nằm
  if (lie) {
    ctx.fillStyle = '#fff5e0';
    ctx.strokeStyle = '#6d3b14';
    ctx.lineWidth = Math.max(1.3, r * 0.065);
    ctx.beginPath();
    ctx.ellipse(hx + r * 0.26, r * 0.34, r * 0.16, r * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCatVector(ctx, r, state, phase, t, seed) {
  const moving = state === 'walk' || state === 'run';
  const lie = state === 'lie';
  const sit = state === 'sit';
  const sway = Math.sin(t / 280 + seed) * 0.25;
  const stride = moving ? Math.sin(phase) * r * 0.2 : 0;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Đuôi dài uyển chuyển
  ctx.save();
  ctx.translate(-r * 0.45, lie ? r * 0.2 : r * 0.02);
  ctx.rotate(sway);
  ctx.strokeStyle = '#f4a261';
  ctx.lineWidth = Math.max(2.2, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-r * 0.3, -r * 0.1, -r * 0.35, -r * 0.45, -r * 0.12, -r * 0.48);
  ctx.stroke();
  ctx.restore();

  // Chân
  if (!lie) {
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = Math.max(1.3, r * 0.065);
    const legs = sit
      ? [[r * 0.18, r * 0.22, r * 0.1, r * 0.26]]
      : [
          [-r * 0.28 - stride, r * 0.2, r * 0.1, r * 0.26],
          [-r * 0.12 + stride, r * 0.2, r * 0.1, r * 0.26],
          [r * 0.12 - stride, r * 0.2, r * 0.1, r * 0.26],
          [r * 0.28 + stride, r * 0.2, r * 0.1, r * 0.26]
        ];
    legs.forEach(([lx, ly, lw, lh]) => {
      ctx.fillStyle = '#fff8ee';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(lx - lw / 2, ly, lw, lh, lw / 2) : ctx.rect(lx - lw / 2, ly, lw, lh);
      ctx.fill();
      ctx.stroke();
    });
  }

  // Thân tam thể kem-cam
  ctx.fillStyle = '#fff5e4';
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = Math.max(1.5, r * 0.075);
  ctx.beginPath();
  if (lie) ctx.ellipse(-r * 0.02, r * 0.24, r * 0.5, r * 0.24, 0, 0, Math.PI * 2);
  else if (sit) ctx.ellipse(-r * 0.06, r * 0.12, r * 0.36, r * 0.32, -0.15, 0, Math.PI * 2);
  else ctx.ellipse(-r * 0.04, r * 0.08, r * 0.44, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Đốm cam trên lưng
  ctx.fillStyle = '#f4a261';
  ctx.beginPath();
  ctx.ellipse(-r * 0.12, lie ? r * 0.14 : -r * 0.02, r * 0.2, r * 0.12, 0.2, 0, Math.PI * 2);
  ctx.fill();

  const hx = lie ? r * 0.32 : sit ? r * 0.18 : r * 0.3;
  const hy = lie ? r * 0.1 : sit ? -r * 0.22 : -r * 0.14;

  // Đầu
  ctx.fillStyle = '#fff8ee';
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = Math.max(1.5, r * 0.075);
  ctx.beginPath();
  ctx.arc(hx, hy, r * 0.31, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tai nhọn hồng
  [[-r * 0.2, -r * 0.2, -r * 0.26, -r * 0.5, -r * 0.04, -r * 0.28],
   [r * 0.06, -r * 0.28, r * 0.2, -r * 0.5, r * 0.25, -r * 0.18]].forEach(([x1, y1, x2, y2, x3, y3]) => {
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.moveTo(hx + x1, hy + y1);
    ctx.lineTo(hx + x2, hy + y2);
    ctx.lineTo(hx + x3, hy + y3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Mũi hồng & mắt
  ctx.fillStyle = '#f48fb1';
  ctx.beginPath();
  ctx.arc(hx + r * 0.22, hy + r * 0.04, r * 0.045, 0, Math.PI * 2);
  ctx.fill();
  if (lie) {
    ctx.strokeStyle = '#4e342e';
    ctx.lineWidth = Math.max(1.4, r * 0.065);
    ctx.beginPath();
    ctx.arc(hx + r * 0.1, hy - r * 0.04, r * 0.06, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(hx + r * 0.1, hy - r * 0.05, r * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.arc(hx + r * 0.11, hy - r * 0.05, r * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(hx + r * 0.12, hy - r * 0.065, r * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPet(ctx, drawIcon, pet, px, py, T, t) {
  const moving = pet.state === 'walk' || pet.state === 'run';
  const phase = t / (pet.state === 'run' ? 95 : 150) + pet.seed;
  const bob = moving ? Math.abs(Math.sin(phase)) * (pet.state === 'run' ? 3.5 : 2) : 0;
  const rx = Math.round(px);
  const ry = Math.round(py);
  const r = T * 0.42;

  ctx.save();
  // Bóng tiếp đất rõ nét
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(rx, ry + r * 0.44, r * 0.56, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lật theo hướng di chuyển (mặt vẽ gốc hướng phải)
  ctx.translate(rx, Math.round(ry - bob));
  ctx.scale(pet.face >= 0 ? 1 : -1, 1);
  if (pet.kind === 'dog') drawDogVector(ctx, r, pet.state, phase, t, pet.seed);
  else drawCatVector(ctx, r, pet.state, phase, t, pet.seed);
  ctx.restore();

  if (pet.state === 'lie') {
    ctx.save();
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t / 500 + pet.seed);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#5d3a1a';
    ctx.lineWidth = 2;
    ctx.font = `bold ${Math.round(T * 0.25)}px sans-serif`;
    ctx.textAlign = 'center';
    const zy = Math.round(ry - T * 0.32 - ((t / 45) % 8));
    ctx.strokeText('z', rx + T * 0.28, zy);
    ctx.fillText('z', rx + T * 0.28, zy);
    ctx.restore();
  }
}
