// The picture a link to ScubaGo shows (public/og-image.jpg, 1200 x 630; src/lib/site-meta.ts): the Coral Reef as the explorer draws it in the demo log,
// a print lying on the journal's paper with the name beside it.
//
//   npx expo export -p web --output-dir <dist>
//   node scripts/make-link-picture.mjs <dist> [out.jpg]
//
// Playwright as in scripts/make-island-pictures.mjs (PLAYWRIGHT names its module); the export must show the demo log (no Supabase project of its own).
// Run it again when the reef, the water or the name's look changes.
import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), [dist, out = join(root, 'public/og-image.jpg')] = process.argv.slice(2);
if (!dist) { console.error('usage: node scripts/make-link-picture.mjs <web export dir> [out.jpg]'); process.exit(1); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.bin': 'application/octet-stream', '.css': 'text/css' };
const server = createServer((req, res) => {
  let file = join(resolve(dist), decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try { if (statSync(file).isDirectory()) file = join(file, 'index.html'); } catch { file = extname(file) ? file : `${file}.html`; }
  try { res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cross-origin-embedder-policy': 'credentialless', 'cross-origin-opener-policy': 'same-origin' }); res.end(readFileSync(file)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const data = (path, type) => `data:${type};base64,${readFileSync(join(root, path)).toString('base64')}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const scene = await browser.newContext({ viewport: { width: 1500, height: 1100 }, serviceWorkers: 'block' });
  await scene.addInitScript(() => localStorage.setItem('scubago:demo-log:v1', JSON.stringify({ at: new Date().toISOString(), before: [] })));
  const page = await scene.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/explore`);
  await page.waitForSelector('canvas', { timeout: 120000 });
  await page.waitForTimeout(+(process.env.SETTLE ?? 36000));
  // Only the scene: everything that is not the canvas or around it is hidden.
  await page.evaluate(() => { for (let n = document.querySelector('canvas'); n && n !== document.body; n = n.parentElement) for (const o of n.parentElement.children) if (o !== n) o.style.visibility = 'hidden'; });
  const print = (await page.screenshot({ clip: { x: 0, y: 60, width: 1500, height: 1030 } })).toString('base64');
  await scene.close();
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await card.setContent(`<style>
    @font-face { font-family: Name; src: url(${data('node_modules/@expo-google-fonts/im-fell-english/400Regular/IMFellEnglish_400Regular.ttf', 'font/ttf')}); }
    @font-face { font-family: Line; src: url(${data('node_modules/@expo-google-fonts/alegreya-sans/400Regular/AlegreyaSans_400Regular.ttf', 'font/ttf')}); }
    * { margin: 0 } body { width: 1200px; height: 630px; overflow: hidden; background: #F2E9D6 url(${data('public/paper/page-light.jpg', 'image/jpeg')}); position: relative; color: #2A221A }
    .print { position: absolute; left: 430px; top: -14px; width: 900px; height: 640px; padding: 14px; box-sizing: border-box; background: #FBF6EA; transform: rotate(2.4deg); box-shadow: 0 2px 3px rgba(60,40,15,.25), 0 22px 44px rgba(60,40,15,.28) }
    .print img { width: 100%; height: 100%; object-fit: cover; object-position: 42% 40%; display: block }
    .words { position: absolute; left: 64px; top: 50%; width: 340px; transform: translateY(-50%) } .words img { width: 84px; display: block; margin-bottom: 26px }
    h1 { font: 400 84px/1 Name; letter-spacing: -.5px } p { font: 400 31px/1.3 Line; color: #6A4B32; margin-top: 18px }
  </style><div class="print"><img src="data:image/png;base64,${print}"></div><div class="words"><img src="${data('assets/images/mark.webp', 'image/webp')}"><h1>ScubaGo</h1><p>A dive log that<br>comes alive</p></div>`);
  await card.evaluate(() => document.fonts.ready);
  const bytes = await card.screenshot({ path: out, type: 'jpeg', quality: 84 });
  console.log(`${out}: ${Math.round(Buffer.byteLength(bytes) / 1024)} KB`);
} finally { await browser.close(); server.close(); }
