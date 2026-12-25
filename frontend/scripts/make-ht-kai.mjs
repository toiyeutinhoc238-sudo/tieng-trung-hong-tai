// Tạo public/fonts/ht-kai.css: font "HTKai" CHỈ phủ mã chữ Hán (Khải thể LXGW WenKai).
// Đứng đầu danh sách font thì chữ Hán thành Khải, tiếng Việt / pinyin vẫn dùng font phía sau.
// Chạy lại: node scripts/make-ht-kai.mjs   (cần mạng để đọc danh sách tệp font)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-lite-webfont@1.1.0';
// Bỏ nét mảnh 300 cho tệp CSS gọn hơn: chữ mảnh tự dùng nét thường
const FILES = [['regular', 400], ['bold', 700]];

// Các khối Unicode của chữ Hán và dấu câu tiếng Trung (không gồm chữ Latin, dấu “ ” … ·)
const CJK = [
  [0x2e80, 0x2fdf], [0x2ff0, 0x303f], [0x3100, 0x312f], [0x31a0, 0x31ef], [0x3200, 0x4dbf], [0x4e00, 0x9fff],
  [0xf900, 0xfaff], [0xfe10, 0xfe1f], [0xfe30, 0xfe4f], [0xff00, 0xffef], [0x20000, 0x3134f]
];
const hex = (n) => n.toString(16).toUpperCase();
const toRange = ([a, b]) => (a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`);

function cjkPart(unicodeRange) {
  const out = [];
  for (const item of unicodeRange.split(',')) {
    const [a, b] = item.trim().replace(/^U\+/i, '').split('-').map(v => parseInt(v, 16));
    const hi = b ?? a;
    for (const [from, to] of CJK) {
      const lo = Math.max(a, from);
      const up = Math.min(hi, to);
      if (lo <= up) out.push([lo, up]);
    }
  }
  // gộp các khoảng liền nhau cho gọn
  out.sort((x, y) => x[0] - y[0]);
  return out.reduce((all, r) => {
    const last = all[all.length - 1];
    if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]);
    else all.push([...r]);
    return all;
  }, []);
}

const face = (weight, src, range) =>
  `@font-face{font-family:HTKai;font-style:normal;font-weight:${weight};font-display:swap;src:${src};unicode-range:${range}}`;

const LOCAL = "local('KaiTi'),local('STKaiti'),local('STKaitiSC-Regular'),local('Kaiti SC Regular'),local('BiauKai'),local('DFKai-SB'),local('AR PL UKai CN')";
const lines = [];
// Dự phòng bằng Khải có sẵn trên máy (khai báo trước nên được xét sau cùng)
for (const [, weight] of FILES) lines.push(face(weight, LOCAL, CJK.map(toRange).join(',')));

for (const [name, weight] of FILES) {
  const res = await fetch(`${BASE}/lxgwwenkailite-${name}.css`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const css = await res.text();
  let kept = 0;
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const url = body.match(/url\('?\.\/([^')]+)'?\)/)?.[1];
    const range = body.match(/unicode-range:\s*([^;]+)/i)?.[1];
    if (!url || !range) continue;
    const part = cjkPart(range);
    if (!part.length) continue;
    lines.push(face(weight, `url(${BASE}/${url}) format('woff2')`, part.map(toRange).join(',')));
    kept++;
  }
  console.log(`${name} (${weight}): ${kept} tệp chữ Hán`);
}

const out = `/* Tự tạo bởi scripts/make-ht-kai.mjs - đừng sửa tay. LXGW WenKai (SIL OFL 1.1). */
${lines.join('\n')}
/* Phần tử không khai báo font riêng cũng hiện chữ Hán bằng Khải (ưu tiên thấp nhất) */
:where(html){font-family:HTKai,serif}
:where(button,input,select,optgroup){font-family:HTKai,Arial,sans-serif}
:where(textarea){font-family:HTKai,monospace}
`;
const target = fileURLToPath(new URL('../public/fonts/ht-kai.css', import.meta.url));
fs.mkdirSync(fileURLToPath(new URL('../public/fonts/', import.meta.url)), { recursive: true });
fs.writeFileSync(target, out);
console.log('ghi', target, (out.length / 1024).toFixed(0), 'KB');
