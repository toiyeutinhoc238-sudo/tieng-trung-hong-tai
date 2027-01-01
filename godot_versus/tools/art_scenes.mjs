// Backgrounds, the wall to climb, the two castles and the small effects.
import { seeded, pick, between, f, svg, linear, radial, blur, path, shape, circle, ellipse, rect, line, group, ridge, heightAt, spline, walker } from './art_lib.mjs';

const STONE = { face: '#e6cfa4', shade: '#c7a878', top: '#f8ead0', seam: '#a98a60', dark: '#7d6245' };

// ---------------------------------------------------------------- sky, clouds, mountains

const skyDefs = [
  linear('sky', [[0, '#3f95ee'], [0.45, '#87cbfb'], [1, '#eef9ff']]),
  radial('sun', [[0, '#fffbe2', 0.95], [0.35, '#fff3bb', 0.55], [1, '#fff3bb', 0]]),
  linear('cloud', [[0, '#ffffff'], [1, '#dcefff']]),
  blur('soft', 2), blur('haze', 14)
].join('');

function cloud(rng, x, y, s) {
  let puffs = ellipse(x, y + 14 * s, 118 * s, 30 * s, 'url(#cloud)');
  for (let i = 0; i < 7; i++) {
    const dx = (i - 3) * 30 * s + between(rng, -10, 10) * s;
    const r = (46 - Math.abs(i - 3) * 8 + between(rng, -6, 8)) * s;
    puffs += circle(x + dx, y - r * 0.32, r, 'url(#cloud)');
  }
  return group(puffs, 'filter="url(#soft)" opacity="0.96"');
}

const sky = (rng, w, h, horizon) => {
  let out = rect(0, 0, w, h, 'url(#sky)') + circle(w * 0.84, horizon * 0.16, Math.min(w, h) * 0.28, 'url(#sun)');
  const spots = [[0.08, 0.2, 1.05], [0.3, 0.09, 0.7], [0.66, 0.24, 0.85], [0.9, 0.43, 1], [0.16, 0.52, 0.75], [0.52, 0.4, 0.55], [0.77, 0.07, 0.6]];
  for (const [fx, fy, s] of spots) out += cloud(rng, w * fx + between(rng, -30, 30), horizon * fy + 20, s * Math.min(w, 1600) / 1500 + 0.15);
  return out;
};

/** One mountain range across the picture, `peaks` as fractions of width / height. */
function range(rng, w, h, peaks, rough, id) {
  const pts = ridge(rng, peaks.map(([x, y]) => [x * w, y * h]), rough);
  return { points: pts, d: `${path(pts, false)} L${w + 40} ${h} L-40 ${h} Z`, id };
}

function trees(rng, count, place, sizes, palette) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const spot = place(rng, i);
    if (spot) list.push({ x: spot[0], y: spot[1], r: between(rng, ...sizes) * (spot[2] || 1) });
  }
  // nearer (lower) trees are drawn last
  list.sort((a, b) => a.y - b.y);
  return list.map(({ x, y, r }) => {
    const [dark, mid, light] = pick(rng, palette);
    return ellipse(x, y + r * 0.55, r * 1.15, r * 0.6, '#1f4d2b', 'opacity="0.35"')
      + circle(x - r * 0.55, y + r * 0.1, r * 0.72, dark) + circle(x + r * 0.6, y + r * 0.15, r * 0.7, dark)
      + circle(x, y - r * 0.25, r * 0.95, mid) + circle(x - r * 0.25, y - r * 0.5, r * 0.55, light)
      + circle(x + r * 0.45, y - r * 0.1, r * 0.34, light, 'opacity="0.8"');
  }).join('');
}

const GREENS = [['#2f7d46', '#48a158', '#86cd6c'], ['#3a8a4f', '#5cb45f', '#a4dc74'], ['#2a6d4c', '#3f9169', '#79c28a']];
const AUTUMN = [...GREENS, ['#6c9b2f', '#93bd3c', '#cfe36b']];

const mist = (w, y, height, opacity) => ellipse(w / 2, y, w * 0.72, height, '#ffffff', `opacity="${opacity}" filter="url(#haze)"`);

// ---------------------------------------------------------------- buildings

function tower(x, y, s, { roof = false, flag = '#e4484f' } = {}) {
  const body = [[x - 46 * s, y], [x - 38 * s, y - 84 * s], [x + 38 * s, y - 84 * s], [x + 46 * s, y]];
  let out = shape(path(body), STONE.face, `stroke="${STONE.dark}" stroke-width="${f(2.5 * s)}"`)
    + shape(path([[x + 8 * s, y], [x + 8 * s, y - 84 * s], [x + 38 * s, y - 84 * s], [x + 46 * s, y]]), STONE.shade);
  for (let i = 1; i < 6; i++) {
    const yy = y - i * 14 * s;
    out += line(x - (46 - i * 1.3) * s, yy, x + (46 - i * 1.3) * s, yy, STONE.seam, 1.2 * s, 'opacity="0.55"');
    for (let k = -2; k <= 2; k++) out += line(x + (k * 17 + (i % 2) * 8) * s, yy, x + (k * 17 + (i % 2) * 8) * s, yy - 14 * s, STONE.seam, 1.1 * s, 'opacity="0.4"');
  }
  const arch = (ax, ay, aw, ah) => shape(`M${f(ax - aw)} ${f(ay)} L${f(ax - aw)} ${f(ay - ah)} Q${f(ax)} ${f(ay - ah - aw * 1.6)} ${f(ax + aw)} ${f(ay - ah)} L${f(ax + aw)} ${f(ay)} Z`, '#5b4632', `stroke="${STONE.top}" stroke-width="${f(2.5 * s)}"`);
  out += arch(x, y, 11 * s, 22 * s) + arch(x - 22 * s, y - 50 * s, 6 * s, 10 * s) + arch(x + 22 * s, y - 50 * s, 6 * s, 10 * s);
  out += rect(x - 46 * s, y - 96 * s, 92 * s, 13 * s, STONE.top, 2, `stroke="${STONE.dark}" stroke-width="${f(2 * s)}"`);
  for (let k = 0; k < 5; k++) out += rect(x + (-44 + k * 20.5) * s, y - 110 * s, 12 * s, 15 * s, STONE.top, 1.5, `stroke="${STONE.dark}" stroke-width="${f(2 * s)}"`);
  let top = y - 110 * s;
  if (roof) {
    out += rect(x - 26 * s, y - 128 * s, 52 * s, 32 * s, '#c4473c') + rect(x - 14 * s, y - 122 * s, 28 * s, 26 * s, '#7c2b26');
    out += shape(`M${f(x - 58 * s)} ${f(y - 122 * s)} Q${f(x - 30 * s)} ${f(y - 130 * s)} ${f(x - 20 * s)} ${f(y - 156 * s)} L${f(x + 20 * s)} ${f(y - 156 * s)} Q${f(x + 30 * s)} ${f(y - 130 * s)} ${f(x + 58 * s)} ${f(y - 122 * s)} Q${f(x)} ${f(y - 134 * s)} ${f(x - 58 * s)} ${f(y - 122 * s)} Z`, '#3f5b66', `stroke="#24353d" stroke-width="${f(2.5 * s)}"`);
    out += line(x - 22 * s, y - 158 * s, x + 22 * s, y - 158 * s, '#2a3f48', 6 * s);
    top = y - 158 * s;
  }
  if (flag) {
    out += line(x, top, x, top - 44 * s, '#6d4a2d', 3.5 * s)
      + shape(`M${f(x)} ${f(top - 44 * s)} Q${f(x + 24 * s)} ${f(top - 50 * s)} ${f(x + 44 * s)} ${f(top - 36 * s)} Q${f(x + 22 * s)} ${f(top - 30 * s)} ${f(x)} ${f(top - 22 * s)} Z`, flag, `stroke="#8f2a2a" stroke-width="${f(1.5 * s)}"`);
  }
  return out;
}

/** A stretch of wall following the top of a ridge. */
function farWall(points, from, to, w, s) {
  const pts = [];
  for (let x = from * w; x <= to * w; x += 14) pts.push([x, heightAt(points, x) - 2]);
  const h = 15 * s;
  let out = shape(path([...pts, ...pts.slice().reverse().map(([x, y]) => [x, y + h])]), STONE.face, `stroke="${STONE.shade}" stroke-width="1.5"`);
  for (let i = 0; i < pts.length - 1; i += 1) out += rect(pts[i][0], pts[i][1] - 5 * s, 7 * s, 7 * s, STONE.top);
  return out;
}

// ---------------------------------------------------------------- cherry blossom

function flower(rng, x, y, r) {
  const colour = pick(rng, ['#ffc2d4', '#ff9dba', '#ffd9e4', '#ff87aa']);
  const turn = rng() * Math.PI;
  let out = '';
  for (let i = 0; i < 5; i++) {
    const a = turn + (i / 5) * Math.PI * 2;
    out += ellipse(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.72, r * 0.6, colour, `transform="rotate(${f(a * 57.3)} ${f(x + Math.cos(a) * r * 0.75)} ${f(y + Math.sin(a) * r * 0.75)})"`);
  }
  return out + circle(x, y, r * 0.34, '#ffd76a') + circle(x, y, r * 0.14, '#c9536d');
}

function blossom(rng, x, y, dir, s, spread = 1) {
  const limbs = [
    [[0, 0], [90, 30], [190, 26], [280, 70]],
    [[60, 18], [110, -26], [175, -48]],
    [[150, 32], [190, 88], [240, 132]],
    [[20, 20], [40, 100], [96, 150]]
  ];
  let out = '';
  const flowers = [];
  for (const limb of limbs) {
    const pts = spline(limb.map(([px, py]) => [x + px * dir * s, y + py * s * spread]), 16);
    for (let i = 1; i < pts.length; i++) out += line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#7a4b35', Math.max(3, 17 * s * (1 - i / pts.length)));
    for (let i = 4; i < pts.length; i += 3) flowers.push(pts[i]);
  }
  for (const [px, py] of flowers) {
    for (let k = 0; k < 4; k++) out += flower(rng, px + between(rng, -30, 30) * s, py + between(rng, -26, 26) * s, between(rng, 9, 16) * s);
  }
  return out;
}

// ---------------------------------------------------------------- the climb

const LANE = { left: ['#aee0ff', '#5cb8f5', '#1f6fc0'], right: ['#ffc4ca', '#ff8090', '#c93650'] };

function climbScene({ w, h, route, startAt, width, name }) {
  const rng = seeded(w + 11);
  const wide = w > h;
  const horizon = h * (wide ? 0.42 : 0.33);
  const top = route[route.length - 1][1];

  // The wall is built from screen rows: its middle and its width are functions of y,
  // so a bend can never fold the walkway over itself.
  let highest = Infinity;
  const rows = spline(route, 60).filter(p => (p[1] < highest ? ((highest = p[1]), true) : false));
  const xAt = (y) => {
    if (y >= rows[0][1]) return rows[0][0];
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][1] > y) continue;
      const [ax, ay] = rows[i - 1];
      const [bx, by] = rows[i];
      return bx + (ax - bx) * ((y - by) / (ay - by));
    }
    return rows[rows.length - 1][0];
  };
  const climbed = y => (startAt - y) / (startAt - top); // 0 at the start line, 1 at the summit
  const wideAt = (y) => {
    const p = climbed(y);
    return p < 0 ? width[0] * (1 - p * 0.5) : width[0] + (width[1] - width[0]) * Math.pow(Math.min(1, p), 0.72);
  };
  const sizeAt = y => wideAt(y) / width[0];
  const bottom = h + 120;
  /** u = 0 below the picture, 1 at the summit; used to place the mountain around the wall. */
  const at = (u) => {
    const y = bottom + (top - bottom) * u;
    return { x: xAt(y), y, wide: wideAt(y) };
  };
  const startU = (bottom - startAt) / (bottom - top);
  const summit = at(1);

  // 20 steps at equal distances when measured in stone sizes, so far ones never pile up
  const STEPS = 20;
  const lastRow = startAt - (startAt - top) * 0.93;
  const trail = [[startAt, 0]];
  for (let y = startAt - 1; y >= lastRow; y--) {
    const s = sizeAt(y);
    trail.push([y, trail[trail.length - 1][1] + Math.hypot((xAt(y) - xAt(y + 1)) / s, 1 / (s * 0.46))]);
  }
  const length = trail[trail.length - 1][1];
  // index 0 is the start platform; it is bigger than a stone, so the first step sits a bit farther on
  const stepRows = Array.from({ length: STEPS + 1 }, (_, i) => trail.find(([, d]) => d >= (i ? length * (i + 0.8) / (STEPS + 0.8) : 0) - 1e-6)[0]);
  const stoneSize = Math.min(44, length / (STEPS + 0.8) / 2.2);
  const spot = (y, side) => ({ x: xAt(y) + side * wideAt(y) * 0.215, y, s: sizeAt(y) });

  const edge = (side) => {
    const out = [];
    for (let y = bottom; y > top; y -= 4) out.push([xAt(y) + side * wideAt(y) / 2, y]);
    out.push([xAt(top) + side * wideAt(top) / 2, top]);
    return out;
  };
  const left = edge(-1);
  const right = edge(1);

  const flat = list => list.map(([x, y]) => [x, wide ? y : y * 0.8]);
  const scaled = list => flat(list).map(([x, y]) => [x * w, y * h]);
  const ridgeOf = (list, rough) => {
    const points = ridge(rng, scaled(list), rough);
    return { points, d: `${path(points, false)} L${w + 40} ${h} L-40 ${h} Z` };
  };
  const far = ridgeOf([[-0.05, 0.42], [0.1, 0.3], [0.22, 0.39], [0.38, 0.27], [0.5, 0.36], [0.68, 0.25], [0.82, 0.37], [0.93, 0.28], [1.05, 0.38]], h * 0.05);
  const middle = ridgeOf([[-0.05, 0.47], [0.09, 0.5], [0.19, 0.43], [0.3, 0.52], [0.42, 0.44], [0.62, 0.5], [0.74, 0.4], [0.86, 0.48], [1.05, 0.42]], h * 0.05);
  const near = ridgeOf([[-0.05, 0.66], [0.12, 0.58], [0.25, 0.68], [0.4, 0.6], [0.6, 0.66], [0.76, 0.57], [0.9, 0.66], [1.05, 0.6]], h * 0.06);

  // the mountain that carries the wall: wide at the foot, a narrow crag under the summit tower
  const flank = (side) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const p = at(1 - i / 10);
      pts.push([p.x + side * (p.wide * 0.62 + 40 + Math.pow(i / 10, 1.4) * w * (wide ? 0.16 : 0.2)), p.y + 26 + i * 6]);
    }
    return ridge(rng, [[summit.x + side * 30, summit.y + 6], ...pts, [summit.x + side * w * 0.62, h + 180]], 60, 4);
  };
  const mountain = [...flank(-1).reverse(), ...flank(1)];

  const onSlopes = (from, to) => (r) => {
    // spots on the mountain, away from the wall itself
    for (let tries = 0; tries < 30; tries++) {
      const u = between(r, from, to);
      const p = at(u);
      const side = r() < 0.5 ? -1 : 1;
      const x = p.x + side * (p.wide * 0.62 + between(r, 6, 60 + (1 - u) * w * 0.2));
      const y = p.y + between(r, 20, 90);
      if (Math.abs(x - xAt(y)) > wideAt(y) * 0.56) return [x, y, 0.45 + sizeAt(p.y) * 0.75];
    }
    return null;
  };

  const rocks = () => {
    let out = '';
    for (let i = 0; i < 26; i++) {
      const p = at(between(rng, startU * 0.5, 0.93));
      const side = rng() < 0.5 ? -1 : 1;
      const s = sizeAt(p.y);
      const x = p.x + side * (p.wide * 0.55 + between(rng, 14, 70) * s);
      const y = p.y + between(rng, 30, 70) * s;
      const rw = between(rng, 26, 60) * s;
      const rh = between(rng, 60, 150) * s;
      out += shape(path([[x - rw, y + rh], [x - rw * 0.7, y + rh * 0.1], [x - rw * 0.1, y - rh * 0.15], [x + rw * 0.6, y + rh * 0.2], [x + rw, y + rh]]), '#a99a86', 'opacity="0.95"')
        + shape(path([[x - rw * 0.1, y - rh * 0.15], [x + rw * 0.6, y + rh * 0.2], [x + rw, y + rh], [x + rw * 0.05, y + rh]]), '#837766')
        + shape(path([[x - rw * 0.7, y + rh * 0.1], [x - rw * 0.1, y - rh * 0.15], [x - rw * 0.25, y + rh * 0.45]]), '#c9bba4');
    }
    return out;
  };

  // walkway: one piece, with a shadowed lip for every stair
  let walkway = shape(path([...left, ...right.slice().reverse()]), 'url(#walk)');
  for (let y = bottom; y > top + 6; y -= 26 * sizeAt(y) + 3) {
    const s = sizeAt(y);
    const half = wideAt(y) / 2 - 2;
    walkway += line(xAt(y) - half, y, xAt(y) + half, y, '#b0895a', Math.max(1, 3.4 * s), 'opacity="0.6"')
      + line(xAt(y) - half, y + 3.6 * s + 0.6, xAt(y) + half, y + 3.6 * s + 0.6, '#fff0cc', Math.max(0.8, 2.6 * s), 'opacity="0.7"');
  }

  // parapets, farthest pieces first so every nearer piece covers what is behind it
  let walls = '';
  const travelled = { '-1': 0, 1: 0 };
  for (let i = left.length - 1; i > 0; i--) {
    for (const side of [-1, 1]) {
      const pts = side < 0 ? left : right;
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const ha = 46 * sizeAt(ay) + 5;
      const hb = 46 * sizeAt(by) + 5;
      const face = side < 0 ? STONE.face : STONE.shade;
      walls += shape(path([[ax, ay], [bx, by], [bx, by - hb], [ax, ay - ha]]), face, `stroke="${face}" stroke-width="1.4" stroke-linejoin="round"`)
        + line(ax, ay - ha, bx, by - hb, STONE.top, Math.max(2, ha * 0.2))
        + line(ax, ay, bx, by, STONE.dark, 2.4);
      const s = sizeAt(ay);
      travelled[side] += Math.hypot(bx - ax, by - ay);
      if (travelled[side] < 50 * s + 7) continue;
      travelled[side] = 0;
      const bw = 30 * s + 4;
      const bh = 26 * s + 3;
      walls += line(ax, ay - ha + 6 * s, ax, ay - 4 * s, STONE.seam, Math.max(1, 2 * s), 'opacity="0.5"')
        + rect(ax - bw / 2, ay - ha - bh, bw, bh + 2, side < 0 ? STONE.top : '#ead7b4', 2, `stroke="${STONE.dark}" stroke-width="${f(Math.max(1, 2.4 * s))}"`)
        + rect(ax + bw * 0.08, ay - ha - bh + 2, bw * 0.34, bh - 2, STONE.shade, 1, 'opacity="0.7"');
    }
  }

  // stepping stones: blue lane for player 1, red lane for player 2
  let stones = '';
  for (let i = STEPS; i >= 1; i--) {
    for (const [side, [fill, rim, deep]] of [[-1, LANE.left], [1, LANE.right]]) {
      const p = spot(stepRows[i], side);
      const rx = stoneSize * p.s + 3;
      const ry = rx * 0.46;
      stones += ellipse(p.x, p.y + ry * 0.38, rx, ry, deep) + ellipse(p.x, p.y, rx, ry, rim)
        + ellipse(p.x, p.y - ry * 0.12, rx * 0.72, ry * 0.62, fill) + ellipse(p.x - rx * 0.3, p.y - ry * 0.35, rx * 0.2, ry * 0.18, '#ffffff', 'opacity="0.85"');
    }
  }
  for (const [side, [fill, rim, deep]] of [[-1, LANE.left], [1, LANE.right]]) {
    const p = spot(startAt, side);
    stones += ellipse(p.x, p.y + 11, 66, 29, deep) + ellipse(p.x, p.y + 4, 66, 29, rim) + ellipse(p.x, p.y, 48, 20, fill)
      + ellipse(p.x, p.y, 62, 26, 'none', 'stroke="#ffffff" stroke-width="3" opacity="0.7"');
  }

  const end = { x: xAt(top), y: top };
  const goalScale = wide ? 1.25 : 1.4;
  const body = [
    sky(rng, w, h, horizon),
    shape(far.d, 'url(#far)'),
    farWall(far.points, 0.02, 0.3, w, 0.55), tower(w * 0.1, heightAt(far.points, w * 0.1) + 8, 0.34, { flag: '' }), tower(w * 0.27, heightAt(far.points, w * 0.27) + 8, 0.28, { flag: '' }),
    mist(w, horizon * 1.04, h * 0.035, 0.75),
    shape(middle.d, 'url(#mid)'),
    trees(rng, 150, r => { const x = between(r, 0, w); return [x, heightAt(middle.points, x) + between(r, 6, h * 0.08)]; }, [8, 15], GREENS),
    farWall(middle.points, 0.66, 0.99, w, 0.8), tower(w * 0.74, heightAt(middle.points, w * 0.74) + 12, 0.55, { roof: true }), tower(w * 0.93, heightAt(middle.points, w * 0.93) + 12, 0.46, { flag: '' }),
    farWall(middle.points, 0.05, 0.24, w, 0.8), tower(w * 0.19, heightAt(middle.points, w * 0.19) + 12, 0.6, { roof: true }),
    // a lake with a village on the left, as on the cover
    shape(`M-20 ${f(h * 0.6)} Q${f(w * 0.12)} ${f(h * 0.54)} ${f(w * 0.27)} ${f(h * 0.6)} Q${f(w * 0.17)} ${f(h * 0.66)} -20 ${f(h * 0.68)} Z`, 'url(#water)'),
    ...[0.04, 0.075, 0.11, 0.15].map((fx, i) => {
      const x = w * fx;
      const y = h * (0.575 + (i % 2) * 0.012);
      return rect(x - 14, y - 12, 28, 18, '#fff3dd', 1) + shape(path([[x - 20, y - 11], [x, y - 26], [x + 20, y - 11]]), '#d6574c');
    }),
    mist(w, h * 0.5, h * 0.03, 0.55),
    shape(near.d, 'url(#near)'),
    trees(rng, 240, r => { const x = between(r, -20, w + 20); return [x, heightAt(near.points, x) + between(r, 8, h * 0.4)]; }, [13, 26], AUTUMN),
    shape(path(mountain), 'url(#peak)'),
    rocks(),
    trees(rng, 620, onSlopes(0.02, 0.97), [13, 27], AUTUMN),
    mist(w, summit.y + (startAt - summit.y) * 0.24, h * 0.018, 0.34),
    walkway, stones, walls,
    tower(end.x, end.y + 14 * goalScale, goalScale, { roof: false, flag: '' }),
    line(end.x, end.y - 96 * goalScale, end.x, end.y - 158 * goalScale, '#6d4a2d', 6),
    shape(`M${f(end.x)} ${f(end.y - 158 * goalScale)} Q${f(end.x + 46)} ${f(end.y - 168 * goalScale)} ${f(end.x + 84)} ${f(end.y - 150 * goalScale)} Q${f(end.x + 46)} ${f(end.y - 138 * goalScale)} ${f(end.x)} ${f(end.y - 120 * goalScale)} Z`, '#e4484f', 'stroke="#8f2a2a" stroke-width="3"'),
    `<text x="${f(end.x + 32)}" y="${f(end.y - 134 * goalScale)}" font-family="Kai" font-size="${f(30 * goalScale)}" fill="#fff3c2" text-anchor="middle">胜</text>`,
    // foreground: bushes and blossom in the corners
    trees(rng, 60, r => [r() < 0.5 ? between(r, -20, w * 0.2) : between(r, w * 0.8, w + 20), between(r, h * 0.86, h + 30)], [26, 46], GREENS),
    blossom(rng, -20, h * (wide ? 0.02 : 0.1), 1, wide ? 0.95 : 0.8), blossom(rng, w + 20, h * (wide ? 0.05 : 0.14), -1, wide ? 0.85 : 0.72),
    blossom(rng, -30, h * 0.66, 1, wide ? 0.8 : 0.66, 0.9), blossom(rng, w + 30, h * 0.6, -1, wide ? 0.9 : 0.7, 1.1)
  ].join('');

  const userY = (id, stops, y1, y2) => linear(id, stops).replace('x1="0" y1="0" x2="0" y2="1"', `gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y2}"`);
  const defs = skyDefs + [
    linear('far', [[0, '#7fb2e6'], [0.5, '#a9d0f2'], [1, '#d9eefc']]),
    linear('mid', [[0, '#5a9fae'], [0.55, '#86c3b4'], [1, '#c4e4cd']]),
    linear('near', [[0, '#4e9e62'], [0.5, '#78bc6c'], [1, '#3f8a55']]),
    linear('peak', [[0, '#78b866'], [0.5, '#4f9c57'], [1, '#2f7044']]),
    userY('walk', [[0, '#d5b886'], [1, '#f0daab']], top, h),
    linear('water', [[0, '#9edcff'], [1, '#4ea8e6']])
  ].join('');

  const lanes = side => stepRows.map((y) => { const p = spot(y, side); return [Math.round(p.x), Math.round(p.y), Math.round(p.s * 1000) / 1000]; });
  return {
    name, w, h, type: 'webp', quality: 84, svg: svg(w, h, body, defs),
    extra: { file: `${name}.json`, json: { w, h, p1: lanes(-1), p2: lanes(1) } }
  };
}

// ---------------------------------------------------------------- the siege background

function siegeScene({ w, h, name }) {
  const rng = seeded(w + 29);
  const wide = w > h;
  const level = wide ? 0.6 : 0.5; // where the lake lies
  const far = range(rng, w, h, [[-0.05, 0.45], [0.12, 0.33], [0.26, 0.44], [0.4, 0.36], [0.55, 0.45], [0.72, 0.31], [0.87, 0.43], [1.05, 0.35]].map(([x, y]) => [x, y + level - 0.6]), h * 0.05);
  const middle = range(rng, w, h, [[-0.05, 0.5], [0.15, 0.47], [0.28, 0.56], [0.5, 0.52], [0.7, 0.57], [0.85, 0.48], [1.05, 0.52]].map(([x, y]) => [x, y + level - 0.6]), h * 0.04);
  const shore = h * (level - 0.03);
  const islands = range(rng, w, h, [[0.2, level + 0.08], [0.34, level - 0.01], [0.43, level - 0.05], [0.57, level - 0.05], [0.66, level - 0.01], [0.8, level + 0.08]], h * 0.02);
  const islandShape = `${path(islands.points, false)} L${f(w * 0.8)} ${f(h * (level + 0.1))} Q${f(w * 0.5)} ${f(h * (level + 0.14))} ${f(w * 0.2)} ${f(h * (level + 0.1))} Z`;
  const gate = (x, y, s) => tower(x, y, s * 1.15, { roof: true });
  const body = [
    sky(rng, w, h, h * (level - 0.12)),
    shape(far.d, 'url(#far)'),
    mist(w, h * (level - 0.15), h * 0.03, 0.7),
    shape(middle.d, 'url(#mid)'),
    trees(rng, 190, r => { const x = between(r, 0, w); return [x, heightAt(middle.points, x) + between(r, 6, h * 0.07)]; }, [8, 15], GREENS),
    // lake
    rect(0, shore, w, h - shore, 'url(#water)'),
    ...Array.from({ length: 60 }, () => line(between(rng, 0, w), between(rng, shore + 20, h * (level + 0.2)), 0, 0, '#ffffff', 0)),
    ...Array.from({ length: 70 }, () => {
      const x = between(rng, 0, w);
      const y = between(rng, shore + 14, h * (level + 0.2));
      return line(x, y, x + between(rng, 14, 60), y, '#ffffff', 3, 'opacity="0.55"');
    }),
    shape(islandShape, 'url(#near)'),
    farWall(islands.points, 0.25, 0.76, w, wide ? 1.4 : 1.1),
    trees(rng, 130, r => { const x = between(r, w * 0.24, w * 0.76); return [x, heightAt(islands.points, x) + between(r, 26, h * 0.06)]; }, [9, 18], AUTUMN),
    gate(w * 0.5, heightAt(islands.points, w * 0.5) + 18, wide ? 0.9 : 0.75),
    tower(w * 0.34, heightAt(islands.points, w * 0.34) + 14, wide ? 0.62 : 0.5, { roof: true }),
    tower(w * 0.665, heightAt(islands.points, w * 0.665) + 14, wide ? 0.62 : 0.5, { flag: '#3d8be0' }),
    // near banks with autumn-gold bushes
    shape(`M-20 ${f(h * (level + 0.05))} Q${f(w * 0.16)} ${f(h * (level + 0.08))} ${f(w * 0.34)} ${f(h + 20)} L-20 ${f(h + 20)} Z`, 'url(#near)'),
    shape(`M${f(w + 20)} ${f(h * (level + 0.04))} Q${f(w * 0.84)} ${f(h * (level + 0.09))} ${f(w * 0.66)} ${f(h + 20)} L${f(w + 20)} ${f(h + 20)} Z`, 'url(#near)'),
    trees(rng, 150, r => {
      const leftSide = r() < 0.5;
      const fx = between(r, -0.02, 0.28);
      return [w * (leftSide ? fx : 1 - fx), between(r, h * (level + 0.12 + fx * 0.6), h * 1.02)];
    }, [18, 36], [...AUTUMN, ['#b98a1f', '#e0b13a', '#ffe17a']]),
    blossom(rng, -30, h * (wide ? 0.05 : 0.12), 1, wide ? 0.62 : 0.55), blossom(rng, w + 30, h * (wide ? 0.03 : 0.1), -1, wide ? 0.55 : 0.5)
  ].join('');
  const defs = skyDefs + [
    linear('far', [[0, '#79ade3'], [0.5, '#a5cdf1'], [1, '#d8edfc']]),
    linear('mid', [[0, '#4f9aa5'], [0.5, '#80bfab'], [1, '#c1e2c9']]),
    linear('near', [[0, '#6fb563'], [1, '#2f7546']]),
    linear('water', [[0, '#bfeaff'], [0.4, '#6cc2f0'], [1, '#3b93d6']])
  ].join('');
  return { name, w, h, type: 'webp', quality: 84, svg: svg(w, h, body, defs) };
}

// ---------------------------------------------------------------- castles of the two players

const BRICK = { face: '#e7d6b4', shade: '#c5ad85', top: '#fbefd6', seam: '#a58a63', dark: '#6f573c' };
const edgeInk = (s = 4) => `stroke="${BRICK.dark}" stroke-width="${s}" stroke-linejoin="round"`;

function bricks(rng, x, y, w, h, rowHeight = 34) {
  let out = '';
  for (let row = 0, yy = y; yy < y + h - 4; row++, yy += rowHeight) {
    out += line(x + 3, yy, x + w - 3, yy, BRICK.seam, 2.5, 'opacity="0.7"');
    for (let xx = x + (row % 2 ? 26 : 56); xx < x + w - 8; xx += 62) {
      out += line(xx, yy, xx, Math.min(y + h, yy + rowHeight), BRICK.seam, 2.5, 'opacity="0.6"');
      if (rng() < 0.22) out += rect(xx - 52, yy + 4, 46, rowHeight - 9, pick(rng, [BRICK.top, BRICK.shade]), 3, 'opacity="0.55"');
    }
  }
  return out;
}

const crack = (rng, x, y, length, width = 5) => {
  let px = x;
  let py = y;
  let out = '';
  for (let i = 0; i < 6; i++) {
    const nx = px + between(rng, -26, 26);
    const ny = py + length / 6 + between(rng, -6, 10);
    out += line(px, py, nx, ny, '#4b3a28', width * (1 - i / 7));
    if (i % 2) out += line(nx, ny, nx + between(rng, -34, 34), ny + between(rng, 6, 30), '#4b3a28', width * 0.4);
    px = nx;
    py = ny;
  }
  return out;
};

const hole = (rng, x, y, r) => {
  const pts = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    const rr = r * between(rng, 0.65, 1.2);
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8];
  });
  let rubble = '';
  for (let i = 0; i < 6; i++) rubble += rect(x + between(rng, -r, r), y + r * 0.7 + between(rng, -6, 22), between(rng, 12, 24), between(rng, 9, 17), BRICK.shade, 2, edgeInk(2.5));
  return shape(path(pts), '#3a2c20', edgeInk(5)) + shape(path(pts.map(([px, py]) => [x + (px - x) * 0.6, y + (py - y) * 0.6 + 6])), '#221a13') + rubble;
};

// towers are 360 wide; the gunner stands at TOP, behind the front battlement. The body is tall enough
// to run off the bottom of the screen in every layout.
export const CASTLE = { w: 360, h: 1000, top: 210 };

function castle(side, damage, part) {
  const rng = seeded(side === 'blue' ? 101 : 202);
  const { w, h, top } = CASTLE;
  const colour = side === 'blue' ? ['#4f9ff0', '#1d5fb5', '龙'] : ['#f2606a', '#b2293f', '凤'];
  if (part === 'battlement') {
    // front merlons and ledge, drawn over the gunner's feet
    let out = rect(18, top + 2, w - 36, 44, 'url(#wall)', 6, edgeInk(5)) + rect(8, top + 40, w - 16, 26, BRICK.top, 6, edgeInk(5));
    for (let i = 0; i < 4; i++) {
      const x = 20 + i * 88;
      const broken = (damage === 1 && i === 2) || (damage === 2 && i !== 0);
      const hh = broken ? (damage === 2 && i === 2 ? 14 : 30) : 54;
      out += broken
        ? shape(path([[x, top + 6], [x, top - hh + 12], [x + 14, top - hh + 20], [x + 26, top - hh], [x + 40, top - hh + 16], [x + 56, top - hh + 6], [x + 56, top + 6]]), BRICK.face, edgeInk(5))
        : rect(x, top - hh, 56, hh + 8, BRICK.face, 5, edgeInk(5)) + rect(x + 6, top - hh + 6, 44, 10, BRICK.top, 3) + rect(x + 34, top - hh + 18, 18, hh - 16, BRICK.shade, 2, 'opacity="0.7"');
    }
    return svg(w, h, out, linear('wall', [[0, BRICK.top], [1, BRICK.face]]));
  }
  let out = '';
  // back merlons, seen behind the gunner
  for (let i = 0; i < 4; i++) {
    if (damage === 2 && (i === 1 || i === 2)) continue;
    out += rect(46 + i * 76, top - 92, 40, 66, BRICK.shade, 4, edgeInk(4));
  }
  out += rect(34, top - 36, w - 68, 44, BRICK.shade, 4, edgeInk(4));
  // body
  const body = path([[36, top + 50], [w - 36, top + 50], [w - 10, h + 10], [10, h + 10]]);
  out += shape(body, 'url(#wall)', edgeInk(5)) + `<clipPath id="inside"><path d="${body}"/></clipPath>`;
  out += group(bricks(rng, 0, top + 66, w, h - top - 60) + rect(w * 0.72, top, w * 0.4, h, '#8a6a44', 0, 'opacity="0.16"'), 'clip-path="url(#inside)"');
  // arched window
  out += shape(`M62 ${top + 150} L62 ${top + 110} Q82 ${top + 80} 102 ${top + 110} L102 ${top + 150} Z`, '#4d3b2a', edgeInk(5))
    + shape(`M${w - 102} ${top + 150} L${w - 102} ${top + 110} Q${w - 82} ${top + 80} ${w - 62} ${top + 110} L${w - 62} ${top + 150} Z`, '#4d3b2a', edgeInk(5));
  // hanging banner with the dragon / phoenix character
  const bx = w / 2;
  const by = top + 86;
  out += line(bx - 66, by, bx + 66, by, '#8a5a2c', 12)
    + shape(`M${bx - 52} ${by} L${bx + 52} ${by} L${bx + 52} ${by + 190} L${bx} ${by + 158} L${bx - 52} ${by + 190} Z`, 'url(#banner)', 'stroke="#f3c65a" stroke-width="8" stroke-linejoin="round"')
    + circle(bx, by + 78, 40, 'none', 'stroke="#fff3c2" stroke-width="5"')
    + `<text x="${bx}" y="${by + 96}" font-family="Kai" font-size="52" fill="#fff8de" text-anchor="middle">${colour[2]}</text>`;
  if (damage >= 1) out += crack(rng, 76, top + 70, 170, 6) + crack(rng, w - 70, top + 210, 150, 5) + hole(rng, w - 78, top + 250, 24);
  if (damage >= 2) {
    out += crack(rng, w - 110, top + 58, 190, 8) + crack(rng, 120, top + 260, 140, 7) + hole(rng, 78, top + 300, 40) + hole(rng, w - 96, top + 130, 34)
      + ellipse(w - 96, top + 100, 44, 54, '#2b2420', 'opacity="0.35" filter="url(#smoke)"') + ellipse(76, top + 262, 50, 60, '#2b2420', 'opacity="0.35" filter="url(#smoke)"');
  }
  // side flag on a pole
  const poleX = side === 'blue' ? 34 : w - 34;
  const dir = side === 'blue' ? -1 : 1;
  out += line(poleX, top - 20, poleX, 22, '#7a532f', 10) + circle(poleX, 20, 9, '#f3c65a', edgeInk(3))
    + shape(`M${poleX} 30 Q${poleX + dir * -44} 22 ${poleX + dir * -92} 46 Q${poleX + dir * -50} 60 ${poleX} 92 Z`, damage >= 2 ? colour[1] : colour[0], `stroke="${colour[1]}" stroke-width="5" stroke-linejoin="round"`);
  return svg(w, h, out, linear('wall', [[0, BRICK.top], [0.25, BRICK.face], [1, BRICK.shade]]) + linear('banner', [[0, colour[0]], [1, colour[1]]]) + blur('smoke', 9));
}

// ---------------------------------------------------------------- effects

const ball = () => svg(128, 128, circle(64, 64, 60, 'url(#glow)') + circle(64, 64, 30, 'url(#gold)', 'stroke="#a05a10" stroke-width="5"') + ellipse(53, 52, 10, 7, '#ffffff', 'opacity="0.9"'),
  radial('glow', [[0, '#fff3a6', 0.95], [0.5, '#ffb52e', 0.55], [1, '#ff8a00', 0]]) + radial('gold', [[0, '#fff1a8'], [0.6, '#ffc02c'], [1, '#e07c12']], 0.4, 0.35, 0.65));

const puff = () => {
  const rng = seeded(9);
  let out = '';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    out += circle(80 + Math.cos(a) * 38 + between(rng, -6, 6), 80 + Math.sin(a) * 38 + between(rng, -6, 6), between(rng, 26, 36), 'url(#grey)');
  }
  return svg(160, 160, out + circle(80, 80, 46, 'url(#grey)'), radial('grey', [[0, '#ffffff', 0.98], [0.7, '#e7e9ee', 0.9], [1, '#c9ccd6', 0]]));
};

const star = (cx, cy, outer, inner, points) => path(Array.from({ length: points * 2 }, (_, i) => {
  const a = (i / (points * 2)) * Math.PI * 2;
  const r = i % 2 ? inner : outer;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
}));

const burst = () => svg(200, 200, circle(100, 100, 96, 'url(#glow)') + shape(star(100, 100, 92, 40, 10), '#ff9a1f') + shape(star(100, 100, 66, 30, 9), '#ffd23c') + shape(star(100, 100, 38, 20, 8), '#fffbe0'),
  radial('glow', [[0, '#ffe9a0', 0.9], [1, '#ff7a00', 0]]));

const padlock = () => svg(256, 256, [
  // chains crossing behind the lock
  ...[[-1, 1], [1, 1]].map(([dir]) => group(Array.from({ length: 9 }, (_, i) => ellipse(128 + dir * (i - 4) * 31, 128 + (i - 4) * 31, 26, 14, 'none', `stroke="#6d7486" stroke-width="10" transform="rotate(45 ${128 + dir * (i - 4) * 31} ${128 + (i - 4) * 31})"`)).join(''), dir < 0 ? 'opacity="0.98"' : '')),
  shape('M84 128 L84 96 Q84 46 128 46 Q172 46 172 96 L172 128', 'none', 'stroke="#c9d0de" stroke-width="24" stroke-linecap="round"'),
  rect(62, 112, 132, 108, 'url(#gold)', 22, 'stroke="#7c4a0c" stroke-width="8"'),
  circle(128, 156, 18, '#5a3608'), shape('M118 160 L138 160 L146 196 L110 196 Z', '#5a3608'),
  rect(76, 124, 104, 16, '#ffffff', 8, 'opacity="0.35"')
].join(''), linear('gold', [[0, '#ffe27a'], [1, '#dd9418']]));

export function sceneSprites() {
  const out = [
    climbScene({ name: 'climb_wide', w: 1600, h: 900, startAt: 570, width: [390, 78], route: [[800, 1080], [800, 660], [756, 538], [742, 466], [822, 398], [866, 340], [822, 288], [806, 238]] }),
    climbScene({ name: 'climb_tall', w: 900, h: 1600, startAt: 905, width: [440, 88], route: [[450, 1720], [450, 965], [372, 830], [362, 735], [500, 635], [554, 550], [478, 470], [452, 400]] }),
    siegeScene({ name: 'siege_wide', w: 1600, h: 900 }),
    siegeScene({ name: 'siege_tall', w: 900, h: 1600 })
  ];
  for (const side of ['blue', 'red']) {
    for (let damage = 0; damage < 3; damage++) {
      out.push({ name: `castle_${side}_${damage}`, svg: castle(side, damage, 'body'), w: CASTLE.w, h: CASTLE.h });
      out.push({ name: `battlement_${side}_${damage}`, svg: castle(side, damage, 'battlement'), w: CASTLE.w, h: CASTLE.h });
    }
  }
  out.push({ name: 'ball', svg: ball(), w: 128, h: 128 });
  out.push({ name: 'puff', svg: puff(), w: 160, h: 160 });
  out.push({ name: 'burst', svg: burst(), w: 200, h: 200 });
  out.push({ name: 'padlock', svg: padlock(), w: 256, h: 256 });
  return out;
}
