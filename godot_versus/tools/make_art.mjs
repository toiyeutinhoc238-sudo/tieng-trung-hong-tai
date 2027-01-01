// Draws every picture of the two versus games from code and saves it into assets/art.
//   node godot_versus/tools/make_art.mjs [preview.png] [name filter]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { kidSprites } from './art_kids.mjs';
import { sceneSprites } from './art_scenes.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const project = join(here, '..');
const require = createRequire(join(project, '..', 'package.json'));
const puppeteer = require('puppeteer-core');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const kai = readFileSync(join(project, 'assets/fonts/HTKai-subset.ttf')).toString('base64');
const head = `<style>@font-face{font-family:Kai;src:url(data:font/ttf;base64,${kai})}html,body{margin:0;padding:0;background:transparent}svg{display:block}</style>`;

const [preview, only] = process.argv.slice(2);
const pictures = [...kidSprites(), ...sceneSprites()].filter(p => !only || p.name.includes(only));

const out = join(project, 'assets/art');
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
try {
  const page = await browser.newPage();
  const made = [];
  for (const p of pictures) {
    const webp = p.type === 'webp';
    await page.setViewport({ width: p.w, height: p.h });
    await page.setContent(head + p.svg);
    await page.evaluate(() => document.fonts.ready);
    const data = await page.screenshot({ type: webp ? 'webp' : 'png', quality: webp ? (p.quality || 86) : undefined, omitBackground: true });
    const file = `${p.name}.${webp ? 'webp' : 'png'}`;
    writeFileSync(join(out, file), data);
    made.push({ ...p, file, bytes: data.length });
    if (p.extra) writeFileSync(join(project, 'data', p.extra.file), JSON.stringify(p.extra.json));
  }
  console.log(made.map(m => `${m.file} ${(m.bytes / 1024).toFixed(0)}KB`).join('  '));
  console.log('total', (made.reduce((s, m) => s + m.bytes, 0) / 1024).toFixed(0), 'KB');
  if (preview) {
    // a contact sheet of what was made, to look at
    const cells = made.map((m) => {
      const url = `data:image/${m.type === 'webp' ? 'webp' : 'png'};base64,${readFileSync(join(out, m.file)).toString('base64')}`;
      const scale = Math.min(1, 780 / m.w);
      return `<figure style="margin:6px;text-align:center;font:14px sans-serif"><img src="${url}" style="width:${m.w * scale}px;background:#9fd0f5"><figcaption>${m.name} ${m.w}×${m.h}</figcaption></figure>`;
    }).join('');
    await page.setViewport({ width: 1660, height: 900 });
    await page.setContent(`<body style="margin:0;background:#e9eef5;display:flex;flex-wrap:wrap;align-items:flex-end;width:1660px">${cells}</body>`);
    await page.screenshot({ path: preview, fullPage: true });
  }
} finally {
  await browser.close();
}
