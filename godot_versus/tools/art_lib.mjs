// Small helpers for drawing the game art as SVG. Everything is generated from code: no picture files go in.
export function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
}

export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export const between = (rng, low, high) => low + rng() * (high - low);
export const f = n => Math.round(n * 10) / 10;

export const svg = (w, h, body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;

export const linear = (id, stops, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;

export const radial = (id, stops, cx = 0.5, cy = 0.5, r = 0.5) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;

export const blur = (id, amount) => `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${amount}"/></filter>`;

export const path = (points, close = true) => `M${points.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')}${close ? ' Z' : ''}`;

export const shape = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const circle = (cx, cy, r, fill, extra = '') => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}" ${extra}/>`;
export const ellipse = (cx, cy, rx, ry, fill, extra = '') => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${extra}/>`;
export const rect = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${fill}" ${extra}/>`;
export const line = (x1, y1, x2, y2, stroke, width, extra = '') => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${stroke}" stroke-width="${f(width)}" stroke-linecap="round" ${extra}/>`;
export const group = (body, extra = '') => `<g ${extra}>${body}</g>`;

/** A jagged ridge from left to right, by repeatedly pushing midpoints up or down. */
export function ridge(rng, points, rough, depth = 6) {
  let pts = points;
  for (let i = 0; i < depth; i++) {
    const next = [pts[0]];
    for (let j = 1; j < pts.length; j++) {
      const [ax, ay] = pts[j - 1];
      const [bx, by] = pts[j];
      next.push([(ax + bx) / 2, (ay + by) / 2 + (rng() - 0.5) * rough * Math.min(1, Math.abs(bx - ax) / 120)]);
      next.push(pts[j]);
    }
    pts = next;
    rough *= 0.72;
  }
  return pts;
}

export function heightAt(points, x) {
  for (let i = 1; i < points.length; i++) {
    if (points[i][0] >= x) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      return ay + (by - ay) * ((x - ax) / (bx - ax || 1));
    }
  }
  return points[points.length - 1][1];
}

/** Smooth curve through the control points (Catmull-Rom), sampled finely. */
export function spline(points, perSegment = 40) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    for (let s = 0; s < perSegment; s++) {
      const t = s / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Position and direction at a fraction of the curve's length. */
export function walker(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = lengths[lengths.length - 1];
  return (fraction) => {
    const at = Math.max(0, Math.min(1, fraction)) * total;
    let i = 1;
    while (i < points.length - 1 && lengths[i] < at) i++;
    const k = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, dx: (bx - ax) / len, dy: (by - ay) / len };
  };
}
