// Mọi chữ Hán trên web hiện bằng Khải thể.
// Font "HTKai" (public/fonts/ht-kai.css) chỉ phủ mã chữ Hán, nên chỉ cần chèn nó lên đầu mọi danh
// sách font là chữ Hán thành Khải, còn tiếng Việt / pinyin giữ nguyên font cũ.
// Chèn lúc chạy dev / đóng gói (CSS, HTML, style viết trong JS) để không phải sửa tay từng chỗ.

// Bỏ qua: từ khoá inherit/initial..., "monospace" đứng một mình (đổi sẽ lệch cỡ chữ), chỗ đã có HTKai
const DECL = /(?<![-\w])(font-family\s*:\s*)(?!\s*(?:HTKai\b|inherit|initial|unset|revert|monospace\s*(?:!important\s*)?[;"'}]))/gi;
// Viết tắt "font: <đậm> <cỡ>/<dòng> <danh sách font>"
const SHORTHAND = /(?<![-\w])(font\s*:\s*[^;{}"'`\n]*?\d(?:px|rem|em|%|pt|vw|vh)(?:\s*\/\s*[\d.]+(?:px|rem|em|%)?)?[ \t]+)(?=["'a-z])(?!HTKai\b|inherit)/gi;
const SVG_ATTR = /(font-family=")(?!HTKai\b)/gi;
const FONT_FACE = /(@font-face\s*\{[^}]*\})/g; // tên trong @font-face là khai báo font, không được chèn

export function addKai(code) {
  return code
    .split(FONT_FACE)
    .map(part => part.startsWith('@font-face')
      ? part
      : part.replace(DECL, '$1HTKai, ').replace(SHORTHAND, '$1HTKai, ').replace(SVG_ATTR, '$1HTKai, '))
    .join('');
}

export default function kaiFont() {
  let srcDir = '';
  return [
    {
      name: 'ht-kai-rewrite',
      enforce: 'pre',
      configResolved(config) { srcDir = `${config.root.replace(/\\/g, '/')}/src/`; },
      transform(code, id) {
        const file = id.split('?')[0].replace(/\\/g, '/');
        if (!file.startsWith(srcDir) || !/\.(css|js)$/.test(file)) return null;
        const out = addKai(code);
        return out === code ? null : { code: out, map: null };
      },
      transformIndexHtml: { order: 'pre', handler: (html) => addKai(html) }
    },
    {
      name: 'ht-kai-link',
      transformIndexHtml: {
        order: 'post',
        handler: () => [{ tag: 'link', attrs: { rel: 'stylesheet', href: '/fonts/ht-kai.css' }, injectTo: 'head' }]
      }
    }
  ];
}
