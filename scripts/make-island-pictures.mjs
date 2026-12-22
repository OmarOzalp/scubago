// The islands' pictures (assets/images/islands/<habitat>.webp): each island of the archipelago as Home's card shows it in the demo log, the real scene from a
// web export, photographed with its animals about it. They stand for an island where its live scene is not drawn: the Islands rewards, the Archipelago share card, and Home where 3D
// drawing is not to be had.
//
//   npx expo export -p web --output-dir <dist>
//   node scripts/make-island-pictures.mjs <dist> [out dir]
//
// Playwright as in scripts/art/build-plates.mjs (PLAYWRIGHT names its module). The export must show the demo log (no Supabase project of its own), whose five
// islands are all raised. Run it again when the islands or the water change.
import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [dist, out = fileURLToPath(new URL('../assets/images/islands', import.meta.url))] = process.argv.slice(2);
if (!dist) { console.error('usage: node scripts/make-island-pictures.mjs <web export dir> [out dir]'); process.exit(1); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
/** The pill that shows each island on Home, and the island's habitat (src/lib/home.ts). */
const ISLANDS = { 'Coral Reef': 'island', Shipwreck: 'wreck', 'Mangroves & Seagrass': 'mangrove', 'Kelp Forest': 'kelp', 'Volcanic Pinnacle': 'volcanic' };
const SIZE = 640, QUALITY = .8, SETTLE = 16000;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.bin': 'application/octet-stream', '.css': 'text/css' };
const server = createServer((req, res) => {
  let file = join(resolve(dist), decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try { if (statSync(file).isDirectory()) file = join(file, 'index.html'); } catch { file = extname(file) ? file : join(resolve(dist), 'index.html'); }
  try { res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cross-origin-embedder-policy': 'credentialless', 'cross-origin-opener-policy': 'same-origin' }); res.end(readFileSync(file)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
await context.addInitScript(() => localStorage.setItem('scubago:demo-log:v1', JSON.stringify({ at: new Date().toISOString(), before: [] })));
mkdirSync(out, { recursive: true });
try {
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => performance.getEntriesByName('scubago:scene-built').length > 0, null, { timeout: 120000 });
  let first = true;
  for (const [name, habitat] of Object.entries(ISLANDS)) {
    if (!first) await page.getByRole('button', { name: new RegExp(`^${name}, .*Show this island`) }).click();
    first = false;
    // (built, its animals in, and the frame held while it was built let go)
    await page.waitForTimeout(SETTLE);
    const canvas = page.locator('canvas').first();
    // The print leans on the page a little (journal/print.tsx): photographed straight. What lies over it is left out.
    await canvas.evaluate((el) => {
      for (let node = el; node instanceof HTMLElement; node = node.parentElement) { node.style.transform = 'none'; for (const other of node.parentElement?.children ?? []) if (other !== node && node.parentElement.getBoundingClientRect().height < 500) other.style.visibility = 'hidden'; }
    });
    const shot = (await canvas.screenshot({ type: 'png' })).toString('base64');
    const picture = await page.evaluate(async ([data, size, quality]) => {
      const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode();
      const square = document.createElement('canvas'), side = Math.min(image.width, image.height); square.width = square.height = size;
      const pen = square.getContext('2d'); pen.imageSmoothingQuality = 'high';
      pen.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      return square.toDataURL('image/webp', quality);
    }, [shot, SIZE, QUALITY]);
    const bytes = Buffer.from(picture.split(',')[1], 'base64');
    writeFileSync(join(out, `${habitat}.webp`), bytes);
    console.log(`${habitat}: ${Math.round(bytes.length / 1024)} KB`);
  }
} finally { await browser.close(); server.close(); }
