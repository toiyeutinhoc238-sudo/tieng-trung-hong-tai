// The two players: a boy in blue with a straw hat and a girl in pink with a flower hat (as on the covers).
import { svg, linear, radial, shape, circle, ellipse, rect, line, group } from './art_lib.mjs';

const INK = '#4a2b1d';
const ink = (w = 6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

const LOOKS = {
  boy: {
    shirt: ['#6fc3ff', '#2f7fd6'], trim: '#1f5fa8', pants: ['#3e5f9e', '#263f72'], shoes: '#7a4a2a',
    hair: ['#8a5433', '#5a321d'], hat: ['#ffe49a', '#eab54a'], band: '#2f7fd6', pack: ['#c98d52', '#96602f']
  },
  girl: {
    shirt: ['#ff9dbd', '#e8588c'], trim: '#c23a6d', pants: ['#f57aa5', '#d24a80'], shoes: '#a8344f',
    hair: ['#7c4630', '#4f291a'], hat: ['#ffc4d6', '#f2809f'], band: '#d6336c', pack: ['#ffd27a', '#e59a35']
  }
};

const defsFor = (c) => [
  linear('shirt', [[0, c.shirt[0]], [1, c.shirt[1]]]), linear('pants', [[0, c.pants[0]], [1, c.pants[1]]]),
  linear('hair', [[0, c.hair[0]], [1, c.hair[1]]]), linear('hat', [[0, c.hat[0]], [1, c.hat[1]]]),
  linear('pack', [[0, c.pack[0]], [1, c.pack[1]]]), radial('skin', [[0, '#ffe8cf'], [1, '#fbc79a']], 0.45, 0.4, 0.7)
].join('');

const legs = (c, y = 300) => [
  rect(92, y, 34, 54, 'url(#pants)', 12, ink()), rect(140, y, 34, 54, 'url(#pants)', 12, ink()),
  ellipse(106, y + 58, 26, 15, c.shoes, ink()), ellipse(160, y + 58, 26, 15, c.shoes, ink())
].join('');

const skirt = c => shape('M88 262 L178 262 L196 318 Q133 336 70 318 Z', 'url(#pants)', ink())
  + line(112, 276, 104, 318, c.trim, 4) + line(154, 276, 162, 318, c.trim, 4);

// an arm from the shoulder to the hand
const arm = (sx, sy, hx, hy) => line(sx, sy, hx, hy, INK, 40) + line(sx, sy, hx, hy, 'url(#shirt)', 28) + line(sx, sy, hx, hy, 'none', 0)
  + circle(hx, hy, 16, 'url(#skin)', ink(5));

// gradients do not paint a perfectly straight stroke: arms use plain colours
const armPlain = (c, sx, sy, hx, hy) => line(sx, sy, hx, hy, INK, 40) + line(sx, sy, hx, hy, c.shirt[1], 28) + circle(hx, hy, 17, 'url(#skin)', ink(5));

const torso = kind => shape('M86 214 Q133 192 180 214 L190 306 Q133 322 76 306 Z', 'url(#shirt)', ink())
  + (kind === 'boy' ? line(133, 214, 133, 306, '#ffffff', 5, 'opacity="0.55"') : '');

function strawHat(c, y = 78) {
  return ellipse(133, y + 26, 106, 34, 'url(#hat)', ink())
    + shape(`M72 ${y + 20} Q76 ${y - 52} 133 ${y - 54} Q190 ${y - 52} 194 ${y + 20} Q133 ${y + 44} 72 ${y + 20} Z`, 'url(#hat)', ink())
    + shape(`M74 ${y + 4} Q133 ${y + 28} 192 ${y + 4} L194 ${y + 20} Q133 ${y + 46} 72 ${y + 20} Z`, c.band, ink(4))
    + line(96, y - 30, 108, y - 40, '#fff6cf', 6, 'opacity="0.9"') + line(104, y - 18, 128, y - 40, '#fff6cf', 4, 'opacity="0.7"');
}

function flower(x, y, r, petal = '#ffffff', heart = '#ffd24a') {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    out += circle(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, petal, ink(2.5));
  }
  return out + circle(x, y, r * 0.55, heart, ink(2.5));
}

function flowerHat(c, y = 80) {
  return ellipse(133, y + 24, 100, 31, 'url(#hat)', ink())
    + shape(`M70 ${y + 20} Q70 ${y - 56} 133 ${y - 56} Q196 ${y - 56} 196 ${y + 20} Q133 ${y + 44} 70 ${y + 20} Z`, 'url(#hat)', ink())
    + shape(`M70 ${y + 2} Q133 ${y + 28} 196 ${y + 2} L196 ${y + 20} Q133 ${y + 46} 70 ${y + 20} Z`, c.band, ink(4))
    + flower(182, y + 2, 14);
}

const hatFor = (kind, c, y) => (kind === 'boy' ? strawHat(c, y) : flowerHat(c, y));

// ---------------- back view: how the players are seen while climbing

function back(kind) {
  const c = LOOKS[kind];
  const pigtails = kind === 'girl'
    ? shape('M72 146 Q34 190 50 246 Q66 268 82 244 Q74 204 96 176 Z', 'url(#hair)', ink())
      + shape('M194 146 Q232 190 216 246 Q200 268 184 244 Q192 204 170 176 Z', 'url(#hair)', ink())
      + circle(66, 188, 12, c.band, ink(3)) + circle(200, 188, 12, c.band, ink(3))
    : '';
  const backpack = rect(94, 222, 78, 74, 'url(#pack)', 22, ink()) + rect(104, 258, 58, 28, c.pack[1], 10, ink(4))
    + line(112, 232, 154, 232, '#fff1d6', 5, 'opacity="0.7"') + circle(133, 262, 6, '#ffe49a', ink(3));
  return svg(266, 376, [
    ellipse(133, 362, 78, 12, '#000000', 'opacity="0.18"'),
    legs(c), kind === 'girl' ? skirt(c) : '',
    armPlain(c, 94, 230, 60, 286), armPlain(c, 172, 230, 206, 286),
    torso(kind), backpack,
    circle(133, 148, 70, 'url(#hair)', ink()),
    ellipse(64, 160, 13, 17, 'url(#skin)', ink(5)), ellipse(202, 160, 13, 17, 'url(#skin)', ink(5)),
    pigtails,
    hatFor(kind, c, 92)
  ].join(''), defsFor(c));
}

// ---------------- front view: avatars, winner and loser

function face(mood) {
  const eye = (x) => ellipse(x, 158, 11, 15, '#3a2016') + circle(x + 4, 152, 4.5, '#ffffff') + circle(x - 3, 165, 2.2, '#ffffff');
  const happyEye = x => shape(`M${x - 13} 160 Q${x} 142 ${x + 13} 160`, 'none', ink(6));
  const sadEye = (x, tilt) => eye(x) + line(x - 14, 138 + tilt, x + 14, 138 - tilt, INK, 5);
  const blush = ellipse(86, 180, 13, 8, '#ff8a8a', 'opacity="0.55"') + ellipse(180, 180, 13, 8, '#ff8a8a', 'opacity="0.55"');
  if (mood === 'cheer') return happyEye(106) + happyEye(160) + blush + shape('M112 182 Q133 216 154 182 Z', '#b3343c', ink(5)) + shape('M122 196 Q133 206 144 196 Q133 190 122 196 Z', '#ff8f8f');
  if (mood === 'sad') {
    return sadEye(106, 6) + sadEye(160, -6) + shape('M118 198 Q133 184 148 198', 'none', ink(6))
      + shape('M94 172 Q84 192 94 198 Q104 192 94 172 Z', '#8fd3ff', ink(2.5)) + blush;
  }
  return eye(106) + eye(160) + blush + shape('M117 188 Q133 202 149 188', 'none', ink(5.5));
}

function front(kind, mood) {
  const c = LOOKS[kind];
  const behind = kind === 'girl'
    ? shape('M70 130 Q40 210 58 262 Q84 276 96 250 L96 196 Z', 'url(#hair)', ink())
      + shape('M196 130 Q226 210 208 262 Q182 276 170 250 L170 196 Z', 'url(#hair)', ink())
      + circle(70, 226, 12, c.band, ink(3)) + circle(196, 226, 12, c.band, ink(3))
    : '';
  const raised = mood === 'cheer';
  const arms = raised
    ? armPlain(c, 96, 228, 40, 176) + armPlain(c, 170, 228, 226, 176)
    : armPlain(c, 94, 230, 70, 292) + armPlain(c, 172, 230, 196, 292);
  const fringe = kind === 'boy'
    ? shape('M72 140 Q76 96 133 92 Q190 96 194 140 Q176 126 160 132 Q152 112 136 130 Q118 110 108 134 Q92 124 72 140 Z', 'url(#hair)', ink(5))
    : shape('M72 150 Q70 96 133 92 Q196 96 194 150 Q182 124 164 122 Q150 140 118 130 Q92 132 72 150 Z', 'url(#hair)', ink(5));
  const straps = line(104, 216, 100, 272, c.pack[1], 11) + line(162, 216, 166, 272, c.pack[1], 11);
  return svg(266, 376, [
    ellipse(133, 362, 78, 12, '#000000', 'opacity="0.18"'),
    behind, legs(c), kind === 'girl' ? skirt(c) : '', arms, torso(kind), straps,
    ellipse(68, 158, 14, 18, 'url(#skin)', ink(5)), ellipse(198, 158, 14, 18, 'url(#skin)', ink(5)),
    circle(133, 150, 66, 'url(#skin)', ink()), face(mood), fringe, hatFor(kind, c, 78)
  ].join(''), defsFor(c));
}

// ---------------- head and shoulders in a round frame, for the score panels

function avatar(kind) {
  const ring = kind === 'boy' ? ['#bfe6ff', '#4aa8f0'] : ['#ffd3e0', '#f26b95'];
  const inner = front(kind, 'happy').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  return svg(256, 256, [
    circle(128, 128, 122, 'url(#back)', 'stroke="#ffffff" stroke-width="10"'),
    `<clipPath id="round"><circle cx="128" cy="128" r="117"/></clipPath>`,
    group(`<svg x="-21" y="-20" width="298" height="421" viewBox="0 0 266 376">${inner}</svg>`, 'clip-path="url(#round)"')
  ].join(''), linear('back', [[0, ring[0]], [1, ring[1]]]));
}

// ---------------- behind the parapet with a cannon (siege); the boy aims right, the girl left

function gunner(kind) {
  const c = LOOKS[kind];
  const head = [
    kind === 'girl'
      ? shape('M70 130 Q38 200 60 246 Q86 258 96 232 L96 190 Z', 'url(#hair)', ink()) + circle(68, 212, 12, c.band, ink(3))
      : '',
    ellipse(68, 158, 14, 18, 'url(#skin)', ink(5)),
    circle(133, 150, 66, 'url(#skin)', ink()),
    face('happy'),
    kind === 'boy'
      ? shape('M72 140 Q76 96 133 92 Q190 96 194 140 Q176 126 160 132 Q152 112 136 130 Q118 110 108 134 Q92 124 72 140 Z', 'url(#hair)', ink(5))
      : shape('M72 150 Q70 96 133 92 Q196 96 194 150 Q182 124 164 122 Q150 140 118 130 Q92 132 72 150 Z', 'url(#hair)', ink(5)),
    hatFor(kind, c, 78)
  ].join('');
  const cannon = group([
    // wooden cheeks and wheel
    shape('M166 322 L196 258 L262 262 L286 322 Z', '#a8672f', ink()),
    // barrel, tilted up towards the other castle
    group([
      shape('M146 226 Q150 208 172 210 L338 220 L340 270 L172 282 Q148 280 146 258 Z', 'url(#iron)', ink()),
      rect(322, 212, 30, 66, 'url(#iron)', 8, ink()), ellipse(352, 245, 11, 27, '#20242e', ink(5)),
      rect(196, 213, 16, 68, '#e7b64b', 5, ink(4)), rect(268, 218, 16, 58, '#e7b64b', 5, ink(4)),
      line(170, 222, 310, 230, '#c9d3e6', 7, 'opacity="0.65"'), circle(146, 244, 13, '#e7b64b', ink(5))
    ].join(''), 'transform="rotate(-9 200 250)"'),
    circle(226, 304, 40, '#8a4f24', ink()), circle(226, 304, 22, '#c98d52', ink(4)), circle(226, 304, 7, '#4a2b1d'),
    ...[0, 45, 90, 135].map(a => line(226 - 30, 304, 226 + 30, 304, INK, 5, `transform="rotate(${a} 226 304)"`))
  ].join(''));
  const picture = [
    torso(kind), armPlain(c, 96, 230, 150, 262),
    head, cannon, armPlain(c, 166, 232, 208, 240)
  ].join('');
  const mirrored = kind === 'girl' ? group(picture, 'transform="translate(380 0) scale(-1 1)"') : picture;
  return svg(380, 352, mirrored, defsFor(c) + linear('iron', [[0, '#7d879c'], [0.45, '#49505f'], [1, '#262b36']]));
}

export const kidSprites = () => {
  const out = [];
  for (const kind of ['boy', 'girl']) {
    out.push({ name: `${kind}_back`, svg: back(kind), w: 266, h: 376 });
    out.push({ name: `${kind}_cheer`, svg: front(kind, 'cheer'), w: 266, h: 376 });
    out.push({ name: `${kind}_sad`, svg: front(kind, 'sad'), w: 266, h: 376 });
    out.push({ name: `${kind}_avatar`, svg: avatar(kind), w: 256, h: 256 });
    out.push({ name: `${kind}_gunner`, svg: gunner(kind), w: 380, h: 352 });
  }
  return out;
};
