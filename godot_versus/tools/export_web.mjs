// Xuất bản web của hai game đối kháng, rồi cho dùng chung bộ máy Godot (32 MB) đã có ở godot_games:
// người chơi không phải tải thêm bản thứ hai.
//   GODOT=/đường/dẫn/godot node godot_versus/tools/export_web.mjs
//   node godot_versus/tools/export_web.mjs --patch-only     (đã xuất sẵn bằng trình biên tập Godot)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const project = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(project, '../frontend/public/godot_versus');
const shared = join(project, '../frontend/public/godot_games');
const ENGINE = ['index.js', 'index.wasm', 'index.audio.worklet.js', 'index.audio.position.worklet.js'];

if (!process.argv.includes('--patch-only')) {
  mkdirSync(out, { recursive: true });
  const godot = process.env.GODOT || 'godot';
  execFileSync(godot, ['--headless', '--path', project, '--import'], { stdio: 'inherit' });
  execFileSync(godot, ['--headless', '--path', project, '--export-release', 'Web'], { stdio: 'inherit' });
}

const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const own = ENGINE.filter(name => existsSync(join(out, name)));
const different = own.filter(name => hash(join(out, name)) !== hash(join(shared, name)));
if (different.length) {
  console.log(`Giữ nguyên bộ máy riêng: ${different.join(', ')} khác với godot_games (hãy xuất lại godot_games bằng cùng phiên bản Godot).`);
  process.exit(0);
}

const htmlFile = join(out, 'index.html');
let html = readFileSync(htmlFile, 'utf8');
if (!html.includes('"executable":"../godot_games/index"')) {
  const swaps = [
    ['<script src="index.js"></script>', '<script src="../godot_games/index.js"></script>'],
    ['"executable":"index"', '"executable":"../godot_games/index","mainPack":"index.pck"'],
    ['"index.wasm":', '"../godot_games/index.wasm":']
  ];
  for (const [from, to] of swaps) {
    if (!html.includes(from)) throw new Error(`index.html không có ${from} (mẫu xuất của Godot đã đổi?)`);
    html = html.replace(from, to);
  }
  html = html.replace(/<title>[^<]*<\/title>/, '<title>Game đối kháng</title>');
  writeFileSync(htmlFile, html);
}
own.forEach(name => rmSync(join(out, name)));
console.log('Xong: dùng chung bộ máy ở ../godot_games');
