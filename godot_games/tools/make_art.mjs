// Sinh toàn bộ sprite SVG (phong cách hoạt hình, viền đậm) cho các game trong godot_games.
// Chạy: node godot_games/tools/make_art.mjs   -> ghi vào godot_games/assets/art/*.svg
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'art');
fs.mkdirSync(OUT, { recursive: true });

const O = '#3b2f3a'; // màu viền
const SW = 5;
const stroke = `stroke="${O}" stroke-width="${SW}" stroke-linejoin="round" stroke-linecap="round"`;

const lg = (id, c1, c2, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
const rg = (id, c1, c2, cx = 0.35, cy = 0.3) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.85"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`;
const shine = (cx, cy, rx, ry, rot = 0, op = 0.55) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${op}" transform="rotate(${rot} ${cx} ${cy})"/>`;
const leaf = (x, y, rot = 0, s = 1, fill = '#4ade80') => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 0 C 8 -22 34 -26 44 -14 C 36 4 12 12 0 0Z" fill="${fill}" ${stroke} stroke-width="4"/><path d="M4 -2 C 14 -8 26 -12 38 -14" fill="none" stroke="${O}" stroke-width="2.5" stroke-linecap="round" opacity=".5"/></g>`;

function write(name, body, defs = '', size = 96) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128"><defs>${defs}</defs>${body}</svg>`;
  fs.writeFileSync(path.join(OUT, name + '.svg'), svg);
}

// ===================== NUÔI RẮN =====================
write('snake_head', `
  <path d="M64 26 L64 8 M64 8 L56 0 M64 8 L72 0" fill="none" stroke="#e11d48" stroke-width="6" stroke-linecap="round"/>
  <rect x="14" y="24" width="100" height="98" rx="46" ry="46" fill="url(#g)" ${stroke}/>
  <ellipse cx="64" cy="104" rx="30" ry="12" fill="#d9f99d" opacity=".55"/>
  <ellipse cx="52" cy="42" rx="5" ry="3.5" fill="${O}" opacity=".65"/><ellipse cx="76" cy="42" rx="5" ry="3.5" fill="${O}" opacity=".65"/>
  <circle cx="40" cy="68" r="17" fill="#fff" ${stroke} stroke-width="4"/><circle cx="88" cy="68" r="17" fill="#fff" ${stroke} stroke-width="4"/>
  <circle cx="42" cy="64" r="9" fill="${O}"/><circle cx="90" cy="64" r="9" fill="${O}"/>
  <circle cx="45" cy="60" r="3.5" fill="#fff"/><circle cx="93" cy="60" r="3.5" fill="#fff"/>
  <circle cx="24" cy="92" r="8" fill="#fb7185" opacity=".5"/><circle cx="104" cy="92" r="8" fill="#fb7185" opacity=".5"/>
  <path d="M50 98 Q64 110 78 98" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/>
  ${shine(40, 38, 14, 6, -20, 0.5)}`,
  lg('g', '#86efac', '#22c55e'));

write('snake_body', `
  <rect x="10" y="10" width="108" height="108" rx="40" fill="url(#g)" ${stroke}/>
  <rect x="26" y="26" width="76" height="76" rx="28" fill="#bbf7d0" opacity=".5"/>
  <path d="M64 30 L84 64 L64 98 L44 64Z" fill="#15803d" opacity=".35"/>
  ${shine(40, 34, 16, 6, -25, 0.5)}`,
  lg('g', '#4ade80', '#16a34a'));

write('snake_tail', `
  <path d="M16 12 H112 C112 56 96 92 80 110 Q64 126 48 110 C32 92 16 56 16 12Z" fill="url(#g)" ${stroke}/>
  <path d="M64 28 L80 54 L64 80 L48 54Z" fill="#15803d" opacity=".35"/>
  ${shine(36, 28, 12, 5, -25, 0.5)}`,
  lg('g', '#4ade80', '#16a34a'));

write('fruit_apple', `
  <path d="M64 40 C30 22 4 54 16 88 C26 116 50 124 64 114 C78 124 102 116 112 88 C124 54 98 22 64 40Z" fill="url(#r)" ${stroke}/>
  <path d="M64 40 C64 26 70 16 80 10" fill="none" stroke="#7c4a1e" stroke-width="7" stroke-linecap="round"/>
  ${leaf(70, 22, -20, 0.8)}${shine(36, 62, 10, 18, 25, 0.6)}`,
  rg('r', '#fb7185', '#dc2626'));

write('fruit_orange', `
  <circle cx="64" cy="70" r="48" fill="url(#r)" ${stroke}/>
  <circle cx="64" cy="26" r="6" fill="#16a34a" ${stroke} stroke-width="3"/>
  ${leaf(66, 28, -10, 0.7)}
  <g fill="#ea580c" opacity=".4"><circle cx="48" cy="80" r="2.5"/><circle cx="76" cy="62" r="2.5"/><circle cx="86" cy="88" r="2.5"/><circle cx="58" cy="100" r="2.5"/><circle cx="40" cy="58" r="2.5"/></g>
  ${shine(42, 52, 10, 16, 30, 0.6)}`,
  rg('r', '#fed7aa', '#f97316'));

write('fruit_grape', `
  <path d="M64 30 C64 18 70 12 78 8" fill="none" stroke="#7c4a1e" stroke-width="7" stroke-linecap="round"/>
  ${leaf(66, 22, -30, 0.8)}
  <g fill="url(#r)" ${stroke} stroke-width="4">
    <circle cx="34" cy="52" r="19"/><circle cx="70" cy="48" r="19"/><circle cx="100" cy="56" r="17"/>
    <circle cx="50" cy="82" r="19"/><circle cx="84" cy="80" r="19"/><circle cx="66" cy="108" r="18"/></g>
  ${shine(28, 46, 5, 8, 25)}${shine(64, 42, 5, 8, 25)}${shine(44, 76, 5, 8, 25)}${shine(78, 74, 5, 8, 25)}${shine(60, 102, 5, 7, 25)}`,
  rg('r', '#c4b5fd', '#7c3aed'));

write('fruit_pear', `
  <path d="M64 30 C44 30 44 56 36 72 C22 98 36 122 64 122 C92 122 106 98 92 72 C84 56 84 30 64 30Z" fill="url(#r)" ${stroke}/>
  <path d="M64 30 C64 20 68 14 76 8" fill="none" stroke="#7c4a1e" stroke-width="7" stroke-linecap="round"/>
  ${leaf(66, 22, -25, 0.75)}
  <g fill="#65a30d" opacity=".45"><circle cx="54" cy="96" r="2.5"/><circle cx="76" cy="104" r="2.5"/><circle cx="82" cy="84" r="2.5"/></g>
  ${shine(46, 82, 8, 16, 18, 0.6)}`,
  rg('r', '#fef08a', '#84cc16'));

write('fruit_strawberry', `
  <path d="M20 44 C20 36 108 36 108 44 C108 80 84 116 64 122 C44 116 20 80 20 44Z" fill="url(#r)" ${stroke}/>
  <g fill="#fde047" ${stroke} stroke-width="1.6"><ellipse cx="44" cy="62" rx="3.2" ry="4.6"/><ellipse cx="68" cy="58" rx="3.2" ry="4.6"/><ellipse cx="88" cy="68" rx="3.2" ry="4.6"/><ellipse cx="54" cy="84" rx="3.2" ry="4.6"/><ellipse cx="78" cy="88" rx="3.2" ry="4.6"/><ellipse cx="64" cy="106" rx="3.2" ry="4.6"/></g>
  <path d="M64 40 L40 28 L52 42 L28 40 L50 50 Z M64 40 L88 28 L76 42 L100 40 L78 50Z M64 38 L64 18" fill="#22c55e" ${stroke} stroke-width="4"/>
  ${shine(36, 56, 6, 12, 20, 0.55)}`,
  rg('r', '#fda4af', '#e11d48'));

write('fruit_melon', `
  <path d="M8 56 A56 56 0 0 0 120 56 Z" fill="#22c55e" ${stroke}/>
  <path d="M18 56 A46 46 0 0 0 110 56 Z" fill="#bbf7d0"/>
  <path d="M24 56 A40 40 0 0 0 104 56 Z" fill="url(#r)"/>
  <g fill="${O}"><ellipse cx="46" cy="72" rx="3" ry="5" transform="rotate(-20 46 72)"/><ellipse cx="64" cy="82" rx="3" ry="5"/><ellipse cx="82" cy="72" rx="3" ry="5" transform="rotate(20 82 72)"/><ellipse cx="56" cy="64" rx="2.6" ry="4.4"/><ellipse cx="74" cy="64" rx="2.6" ry="4.4"/></g>
  <path d="M8 56 H120" stroke="${O}" stroke-width="${SW}" stroke-linecap="round"/>
  ${shine(40, 66, 5, 3, 0, 0.5)}`,
  rg('r', '#fda4af', '#ef4444', 0.5, 0.1));

write('item_heart', `
  <path d="M64 112 C14 76 12 38 40 30 C54 26 62 36 64 44 C66 36 74 26 88 30 C116 38 114 76 64 112Z" fill="url(#r)" ${stroke}/>
  ${shine(42, 48, 8, 12, 30, 0.65)}
  <path d="M104 18 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#fde047" ${stroke} stroke-width="3"/>`,
  rg('r', '#fda4af', '#e11d48'));

write('item_coin', `
  <circle cx="64" cy="64" r="50" fill="url(#r)" ${stroke}/>
  <circle cx="64" cy="64" r="38" fill="none" stroke="#b45309" stroke-width="4" opacity=".6"/>
  <path d="M64 30 L73 53 L98 55 L79 71 L85 96 L64 82 L43 96 L49 71 L30 55 L55 53Z" fill="#fff7ae" stroke="#b45309" stroke-width="4" stroke-linejoin="round"/>
  ${shine(40, 38, 10, 5, -35, 0.6)}`,
  rg('r', '#fde68a', '#f59e0b'));

write('item_shield', `
  <path d="M64 8 L110 24 C112 70 94 104 64 122 C34 104 16 70 18 24Z" fill="url(#g)" ${stroke}/>
  <path d="M64 22 L98 33 C99 68 86 94 64 108Z" fill="#1d4ed8" opacity=".35"/>
  <path d="M64 36 L68 48 L82 48 L71 56 L75 69 L64 61 L53 69 L57 56 L46 48 L60 48Z" fill="#fff" opacity=".9"/>
  ${shine(40, 36, 8, 14, 20, 0.5)}`,
  lg('g', '#93c5fd', '#2563eb'));

write('deco_rock', `
  <path d="M10 108 C6 74 28 36 64 30 C98 28 124 62 118 108 Z" fill="url(#g)" ${stroke}/>
  <path d="M30 108 C30 84 44 66 60 62 C48 78 48 94 52 108Z" fill="#fff" opacity=".2"/>
  <path d="M70 46 L84 64 L76 84 M44 56 L52 76" fill="none" stroke="${O}" stroke-width="3" opacity=".4" stroke-linecap="round"/>
  <path d="M14 108 q4 -14 10 0 q4 -16 12 0 M90 108 q4 -14 10 0 q4 -16 12 0" fill="#22c55e" ${stroke} stroke-width="3"/>
  ${shine(46, 48, 14, 6, -30, 0.45)}`,
  lg('g', '#cbd5e1', '#64748b'));

write('deco_bush', `
  <g fill="url(#g)" ${stroke}><circle cx="36" cy="80" r="28"/><circle cx="92" cy="80" r="28"/><circle cx="64" cy="58" r="34"/><rect x="24" y="86" width="80" height="26" rx="13" stroke="none"/></g>
  <g fill="#fff" ${stroke} stroke-width="2.5"><circle cx="50" cy="52" r="5"/><circle cx="78" cy="72" r="5"/><circle cx="34" cy="88" r="5"/><circle cx="96" cy="94" r="5"/></g>
  <g fill="#fde047"><circle cx="50" cy="52" r="2"/><circle cx="78" cy="72" r="2"/><circle cx="34" cy="88" r="2"/><circle cx="96" cy="94" r="2"/></g>
  ${shine(48, 40, 12, 5, -25, 0.35)}`,
  lg('g', '#86efac', '#16a34a'));

write('deco_flower_pink', `
  <g ${stroke} stroke-width="4"><ellipse cx="64" cy="30" rx="16" ry="22" fill="#f9a8d4"/><ellipse cx="64" cy="98" rx="16" ry="22" fill="#f9a8d4"/><ellipse cx="30" cy="64" rx="22" ry="16" fill="#f9a8d4"/><ellipse cx="98" cy="64" rx="22" ry="16" fill="#f9a8d4"/><circle cx="64" cy="64" r="18" fill="#fde047"/></g>`);
write('deco_flower_white', `
  <g ${stroke} stroke-width="4"><ellipse cx="64" cy="30" rx="16" ry="22" fill="#fff"/><ellipse cx="64" cy="98" rx="16" ry="22" fill="#fff"/><ellipse cx="30" cy="64" rx="22" ry="16" fill="#fff"/><ellipse cx="98" cy="64" rx="22" ry="16" fill="#fff"/><circle cx="64" cy="64" r="18" fill="#fb923c"/></g>`);
write('deco_tuft', `
  <path d="M20 112 Q26 60 36 30 Q46 70 54 112 M48 112 Q58 50 70 18 Q80 66 86 112 M80 112 Q92 72 110 44 Q108 84 104 112" fill="#4ade80" ${stroke} stroke-width="4"/>`);


// ===================== MẠT CHƯỢC =====================
function writeWH(name, body, defs, w, h) {
  fs.writeFileSync(path.join(OUT, name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 96 136"><defs>${defs}</defs>${body}</svg>`);
}
// quân bài: thân xanh (độ dày) + mặt ngà
writeWH('mj_tile', `
  <rect x="6" y="12" width="84" height="120" rx="14" fill="url(#side)" ${stroke}/>
  <rect x="6" y="4" width="84" height="116" rx="14" fill="url(#face)" ${stroke}/>
  <rect x="13" y="11" width="70" height="102" rx="9" fill="none" stroke="#d6c9a6" stroke-width="2.5"/>
  <ellipse cx="30" cy="16" rx="16" ry="4" fill="#fff" opacity=".7"/>`,
  lg('face', '#fffdf3', '#efe6c8') + lg('side', '#22a06b', '#0e6b47'), 144, 204);
writeWH('mj_tile_sel', `
  <rect x="6" y="12" width="84" height="120" rx="14" fill="url(#side)" ${stroke}/>
  <rect x="6" y="4" width="84" height="116" rx="14" fill="url(#face)" stroke="#f59e0b" stroke-width="7" stroke-linejoin="round"/>
  <rect x="13" y="11" width="70" height="102" rx="9" fill="none" stroke="#f5c97a" stroke-width="2.5"/>`,
  lg('face', '#fff7cf', '#ffe38a') + lg('side', '#22a06b', '#0e6b47'), 144, 204);
write('item_magnifier', `
  <circle cx="54" cy="54" r="34" fill="#bfe9ff" opacity=".85" ${stroke}/>
  <path d="M80 80 L112 112" stroke="${O}" stroke-width="18" stroke-linecap="round"/>
  <path d="M80 80 L112 112" stroke="#b45309" stroke-width="10" stroke-linecap="round"/>
  ${shine(40, 40, 12, 6, -40, 0.8)}`);
write('item_wind', `
  <path d="M16 44 H80 a16 16 0 1 0 -16 -16 M16 68 H100 a16 16 0 1 1 -16 16 M16 92 H56 a12 12 0 1 1 -12 12" fill="none" stroke="${O}" stroke-width="16" stroke-linecap="round"/>
  <path d="M16 44 H80 a16 16 0 1 0 -16 -16 M16 68 H100 a16 16 0 1 1 -16 16 M16 92 H56 a12 12 0 1 1 -12 12" fill="none" stroke="#7dd3fc" stroke-width="8" stroke-linecap="round"/>`);
write('item_bomb', `
  <path d="M82 30 Q96 14 108 22" fill="none" stroke="#a16207" stroke-width="7" stroke-linecap="round"/>
  <circle cx="64" cy="76" r="40" fill="url(#r)" ${stroke}/>
  <rect x="52" y="30" width="26" height="16" rx="4" fill="#64748b" ${stroke} stroke-width="4"/>
  <path d="M110 12 l4 10 10 3 -10 4 -4 10 -4 -10 -10 -4 10 -3z" fill="#fde047" ${stroke} stroke-width="3"/>
  ${shine(46, 58, 10, 16, 30, 0.45)}`,
  rg('r', '#64748b', '#0f172a'));


// ===================== BẮN TỪ VỰNG =====================
write('char_ninja', `
  <path d="M30 70 C22 100 26 122 64 124 C102 122 106 100 98 70Z" fill="url(#b)" ${stroke}/>
  <path d="M64 78 L54 124 L74 124Z" fill="#fde047" opacity=".9" ${stroke} stroke-width="3"/>
  <circle cx="64" cy="48" r="40" fill="#1e293b" ${stroke}/>
  <path d="M26 44 Q64 20 102 44 L100 64 Q64 80 28 64Z" fill="#fcd9b0" ${stroke} stroke-width="4"/>
  <rect x="22" y="30" width="84" height="15" rx="7" fill="#e11d48" ${stroke} stroke-width="4"/>
  <path d="M104 36 L124 24 M104 40 L126 44" stroke="#e11d48" stroke-width="7" stroke-linecap="round"/>
  <circle cx="46" cy="58" r="7" fill="${O}"/><circle cx="82" cy="58" r="7" fill="${O}"/>
  <circle cx="48" cy="55" r="2.5" fill="#fff"/><circle cx="84" cy="55" r="2.5" fill="#fff"/>
  <path d="M56 72 Q64 78 72 72" fill="none" stroke="${O}" stroke-width="3.5" stroke-linecap="round"/>`,
  lg('b', '#475569', '#1e293b'));

write('dagger', `
  <path d="M64 4 L82 74 H46Z" fill="url(#bl)" ${stroke}/>
  <path d="M64 12 L64 70" stroke="#fff" stroke-width="3" opacity=".7"/>
  <rect x="34" y="72" width="60" height="12" rx="6" fill="#f59e0b" ${stroke}/>
  <rect x="55" y="84" width="18" height="30" rx="5" fill="#b91c1c" ${stroke}/>
  <circle cx="64" cy="118" r="8" fill="#f59e0b" ${stroke} stroke-width="4"/>`,
  lg('bl', '#f8fafc', '#94a3b8', 1, 0));

write('skill_ice', `
  <g stroke="${O}" stroke-width="18" stroke-linecap="round"><path d="M64 14V114M21 39L107 89M21 89L107 39"/></g>
  <g stroke="#bae6fd" stroke-width="9" stroke-linecap="round"><path d="M64 14V114M21 39L107 89M21 89L107 39"/></g>
  <g stroke="${O}" stroke-width="14" stroke-linecap="round" fill="none"><path d="M50 26L64 40L78 26M50 102L64 88L78 102"/></g>
  <g stroke="#e0f2fe" stroke-width="6" stroke-linecap="round" fill="none"><path d="M50 26L64 40L78 26M50 102L64 88L78 102"/></g>`);

write('skill_star', `
  <path d="M64 8 L81 46 L122 50 L91 77 L100 118 L64 97 L28 118 L37 77 L6 50 L47 46Z" fill="url(#r)" ${stroke}/>
  ${shine(52, 44, 8, 4, -35, 0.7)}`,
  rg('r', '#fef08a', '#f59e0b'));

write('deco_moon', `
  <circle cx="64" cy="64" r="50" fill="url(#r)"/>
  <circle cx="44" cy="52" r="9" fill="#e2e8f0" opacity=".7"/><circle cx="82" cy="78" r="12" fill="#e2e8f0" opacity=".6"/><circle cx="70" cy="40" r="5" fill="#e2e8f0" opacity=".6"/>`,
  rg('r', '#fffbe6', '#fde68a', 0.4, 0.4));

write('deco_pagoda', `
  <g fill="#1b1f4a">
    <path d="M64 4 L72 22 H56Z"/>
    <path d="M18 44 Q64 36 110 44 L102 54 H26Z"/><rect x="44" y="52" width="40" height="16"/>
    <path d="M10 76 Q64 66 118 76 L108 88 H20Z"/><rect x="36" y="86" width="56" height="16"/>
    <path d="M2 112 Q64 100 126 112 L124 126 H4Z"/>
  </g>
  <g fill="#fcd34d" opacity=".85"><rect x="56" y="55" width="6" height="9"/><rect x="66" y="55" width="6" height="9"/><rect x="46" y="90" width="7" height="10"/><rect x="60" y="90" width="7" height="10"/><rect x="74" y="90" width="7" height="10"/></g>`);

write('deco_lantern', `
  <rect x="58" y="4" width="12" height="14" rx="3" fill="#92400e" ${stroke} stroke-width="4"/>
  <ellipse cx="64" cy="64" rx="42" ry="40" fill="url(#r)" ${stroke}/>
  <path d="M64 24 C46 44 46 84 64 104 M64 24 C82 44 82 84 64 104" fill="none" stroke="#7f1d1d" stroke-width="3" opacity=".5"/>
  <rect x="48" y="100" width="32" height="12" rx="4" fill="#92400e" ${stroke} stroke-width="4"/>
  <path d="M64 112 V124" stroke="#f59e0b" stroke-width="6" stroke-linecap="round"/>`,
  rg('r', '#fca5a5', '#dc2626'));


// ===================== QUIZZY (phong cách anime) =====================
const AO = '#34486f'; // nét viền anime mảnh, màu nâu tím
const ast = `stroke="${AO}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
function writeVB(name, body, defs) {
  fs.writeFileSync(path.join(OUT, name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="270" height="330" viewBox="-10 0 180 220"><defs>${defs}</defs>${body}</svg>`);
}
function girl(name, expr) {
  const eyes = expr === 'happy'
    ? `<path d="M42 92 Q52 78 64 92" fill="none" stroke="${AO}" stroke-width="5" stroke-linecap="round"/><path d="M96 92 Q108 78 118 92" fill="none" stroke="${AO}" stroke-width="5" stroke-linecap="round"/>`
    : `<g>
        <ellipse cx="53" cy="94" rx="14" ry="19" fill="#fff" ${ast}/>
        <ellipse cx="107" cy="94" rx="14" ry="19" fill="#fff" ${ast}/>
        <ellipse cx="53" cy="97" rx="11" ry="15" fill="url(#iris)"/><ellipse cx="107" cy="97" rx="11" ry="15" fill="url(#iris)"/>
        <ellipse cx="53" cy="99" rx="5.5" ry="8" fill="#2b1a3a"/><ellipse cx="107" cy="99" rx="5.5" ry="8" fill="#2b1a3a"/>
        <circle cx="48" cy="89" r="4.6" fill="#fff"/><circle cx="102" cy="89" r="4.6" fill="#fff"/>
        <circle cx="58" cy="105" r="2.2" fill="#fff"/><circle cx="112" cy="105" r="2.2" fill="#fff"/>
        <path d="M38 80 Q52 70 68 80 M92 80 Q108 70 122 80" fill="none" stroke="${AO}" stroke-width="4.5" stroke-linecap="round"/>
      </g>`;
  const brows = expr === 'sad'
    ? `<path d="M40 66 L64 72 M120 66 L96 72" stroke="${AO}" stroke-width="3.5" stroke-linecap="round"/>`
    : `<path d="M40 70 Q52 62 66 68 M94 68 Q108 62 120 70" fill="none" stroke="${AO}" stroke-width="3.5" stroke-linecap="round"/>`;
  const mouth = expr === 'happy'
    ? `<path d="M66 124 Q80 142 94 124 Z" fill="#e8546e" ${ast} stroke-width="2.4"/><path d="M71 130 Q80 136 89 130" fill="#ff9aa9" stroke="none"/>`
    : expr === 'sad'
      ? `<path d="M70 132 Q80 122 90 132" fill="none" stroke="${AO}" stroke-width="3.2" stroke-linecap="round"/>`
      : `<path d="M72 126 Q80 133 88 126" fill="none" stroke="${AO}" stroke-width="3.2" stroke-linecap="round"/>`;
  const extra = expr === 'sad' ? `<path d="M128 78 q8 14 0 20 q-8 -6 0 -20z" fill="#9bdcff" ${ast} stroke-width="2"/>` : (expr === 'happy' ? `<g fill="#e6f8ff" ${ast} stroke-width="1.6"><path d="M18 40 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z"/><path d="M142 30 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z"/></g>` : '');
  writeVB(name, `
  <path d="M30 70 C0 90 -2 160 22 196 C34 170 36 130 40 100Z" fill="url(#hair)" ${ast}/>
  <path d="M130 70 C160 90 162 160 138 196 C126 170 124 130 120 100Z" fill="url(#hair)" ${ast}/>
  <path d="M12 168 C16 196 36 206 52 196 C42 186 30 176 22 160Z" fill="url(#hair)" ${ast}/>
  <path d="M148 168 C144 196 124 206 108 196 C118 186 130 176 138 160Z" fill="url(#hair)" ${ast}/>
  <path d="M28 70 C28 22 132 22 132 70 L132 118 L28 118Z" fill="url(#hair)" ${ast}/>
  <path d="M46 150 L34 214 L126 214 L114 150Z" fill="#fff" ${ast}/>
  <path d="M46 150 L80 176 L114 150 L126 214 L34 214Z" fill="#fff" stroke="none"/>
  <path d="M34 214 L46 150 L80 178 L72 214Z" fill="#8ec5ff" ${ast}/><path d="M126 214 L114 150 L80 178 L88 214Z" fill="#8ec5ff" ${ast}/>
  <path d="M68 162 L80 190 L92 162 L80 154Z" fill="#fb7185" ${ast}/>
  <rect x="68" y="136" width="24" height="22" rx="8" fill="#ffe6d5" ${ast}/>
  <path d="M28 70 C26 120 40 146 80 148 C120 146 134 120 132 70 C132 40 28 40 28 70Z" fill="#ffe9db" ${ast}/>
  <path d="M26 74 C26 28 134 28 134 74 C120 56 106 52 96 40 C90 56 70 62 52 56 C42 62 34 66 26 74Z" fill="url(#hair)" ${ast}/>
  <path d="M80 30 C74 52 64 62 56 68 M80 30 C86 52 96 62 104 68" fill="none" stroke="#fff" stroke-width="2.4" opacity=".4"/>
  <g transform="translate(112 30) rotate(-12)"><path d="M0 0 C-30 -26 -66 -6 -52 22 C-38 14 -18 12 0 0Z" fill="#4aa8f0" ${ast}/><path d="M-14 -4 C-30 -12 -44 -6 -48 6" fill="none" stroke="#bfe6ff" stroke-width="2"/></g>
  <g transform="translate(112 28)"><g fill="#f4616f" ${ast}><ellipse cx="0" cy="-15" rx="8" ry="15"/><ellipse cx="14" cy="-5" rx="8" ry="15" transform="rotate(72 14 -5)"/><ellipse cx="9" cy="12" rx="8" ry="15" transform="rotate(144 9 12)"/><ellipse cx="-9" cy="12" rx="8" ry="15" transform="rotate(216 -9 12)"/><ellipse cx="-14" cy="-5" rx="8" ry="15" transform="rotate(288 -14 -5)"/></g><circle r="5" fill="#ffd54a" ${ast} stroke-width="1.8"/></g>
  <ellipse cx="38" cy="116" rx="11" ry="6.5" fill="#ff9aa9" opacity=".6"/><ellipse cx="122" cy="116" rx="11" ry="6.5" fill="#ff9aa9" opacity=".6"/>
  ${brows}${eyes}
  <path d="M80 108 l-2 6 h5" fill="none" stroke="${AO}" stroke-width="2" stroke-linecap="round" opacity=".6"/>
  ${mouth}${extra}`,
    lg('hair', '#ffffff', '#9ec3ee', 0, 1) + rg('iris', '#d5f3ff', '#2f7de1', 0.5, 0.2));
}
girl('mascot_idle', 'idle');
girl('mascot_happy', 'happy');
girl('mascot_sad', 'sad');

write('deco_petal', `<path d="M64 8 C100 20 118 60 96 100 C84 120 70 124 64 118 C58 124 44 120 32 100 C10 60 28 20 64 8Z" fill="url(#p)" stroke="#e879a8" stroke-width="3" stroke-linejoin="round"/><path d="M64 118 V70" stroke="#f9a8d4" stroke-width="3" opacity=".6"/><path d="M64 8 L64 24" stroke="#fff" stroke-width="3" opacity="0"/>`, lg('p', '#ffe4f0', '#fda4c8'));
write('deco_cloud', `<path d="M20 96 C0 96 0 66 24 64 C26 40 56 34 68 52 C78 36 112 40 112 66 C132 66 134 96 112 96Z" fill="#fff" opacity=".9"/>`);
write('deco_torii', `<g fill="#e5484d" stroke="#8a2330" stroke-width="3" stroke-linejoin="round"><path d="M4 30 Q64 22 124 30 L120 44 Q64 36 8 44Z"/><rect x="14" y="52" width="100" height="10"/><rect x="26" y="44" width="12" height="80"/><rect x="90" y="44" width="12" height="80"/><rect x="56" y="40" width="16" height="14" fill="#8a2330"/></g>`);
write('ui_ribbon', `<path d="M4 34 H124 L112 64 L124 94 H4 L16 64Z" fill="url(#r)" stroke="#9d3a60" stroke-width="4" stroke-linejoin="round"/>`, lg('r', '#ff9ec4', '#f0629a'));


write('deco_bubble', `<circle cx="64" cy="64" r="54" fill="url(#b)" stroke="#e8f8ff" stroke-width="5" opacity=".95"/><ellipse cx="44" cy="40" rx="14" ry="8" fill="#fff" opacity=".9" transform="rotate(-35 44 40)"/><circle cx="88" cy="88" r="6" fill="#fff" opacity=".6"/>`, `<radialGradient id="b" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="0.05"/><stop offset="0.75" stop-color="#bfe9ff" stop-opacity="0.25"/><stop offset="1" stop-color="#9fdcff" stop-opacity="0.6"/></radialGradient>`);
write('deco_fish', `<path d="M16 64 C40 28 84 30 106 64 C84 98 40 100 16 64Z" fill="url(#f)" stroke="#2a5aa8" stroke-width="4"/><path d="M104 64 L128 40 L124 64 L128 88Z" fill="#5fb8ff" stroke="#2a5aa8" stroke-width="4" stroke-linejoin="round"/><circle cx="40" cy="58" r="6" fill="#fff" stroke="#1e3a6e" stroke-width="3"/><circle cx="38" cy="58" r="2.5" fill="#1e3a6e"/><path d="M60 40 Q70 64 60 88" fill="none" stroke="#fff" stroke-width="4" opacity=".5"/>`, lg('f', '#9be4ff', '#3b8de8'));
write('deco_ray', `<path d="M40 0 H88 L128 128 H0Z" fill="url(#r)"/>`, `<linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.5"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`);
console.log('đã ghi', fs.readdirSync(OUT).length, 'sprite vào', OUT);
