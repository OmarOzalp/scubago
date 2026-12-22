/**
 * Lay an animal's motion out frame by frame, to look at: its swimming stroke, or one of its special moves (special-moves.ts), on its own model and rig.
 *
 *   node scripts/art/motion-strip.mjs --only=a,b [--act=somersault] [--frames=8] [--every=.12] [--rise=35] [--turn=30] [--effort=1] [--zoom=1] --out=dir
 *
 * Writes <dir>/<name>.jpg. Needs Playwright's Chromium and esbuild, as build-plates.mjs does.
 */
import { build } from 'esbuild';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), MODELS = join(ROOT, 'assets/models/marine');
const flag = (name, value) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? value;
const names = flag('only', '').split(',').filter(Boolean), out = resolve(flag('out', '.')), acts = flag('act')?.split(',');
const options = {
  frames: +flag('frames', 8), every: +flag('every', .12), lead: +flag('lead', 3), rise: +flag('rise', 35), turn: +flag('turn', 30), width: +flag('width', 300), columns: +flag('columns', 8), zoom: +flag('zoom', 1),
  drive: { effort: +flag('effort', 1), turn: +flag('bend', 0), curvature: +flag('bend', 0), climb: 0 },
};
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const { outputFiles: [script] } = await build({ entryPoints: [join(ROOT, 'scripts/art/motion/motion-view.ts')], bundle: true, write: false, format: 'iife', alias: { '@': join(ROOT, 'src') }, define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.bin': 'empty', '.webp': 'empty', '.jpg': 'empty', '.png': 'empty' }, logLevel: 'error', external: ['react-native', 'expo-*'] });
const server = createServer((request, response) => {
  const model = /^\/models\/([\w-]+\.glb)$/.exec(request.url)?.[1], file = model && join(MODELS, model);
  if (file && existsSync(file)) { response.setHeader('content-type', 'model/gltf-binary'); createReadStream(file).pipe(response); return; }
  response.setHeader('content-type', 'text/html'); response.end('<!doctype html><title>motion</title>');
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), waiting = names.map((name, i) => [name, acts?.[Math.min(i, acts.length - 1)]]);
mkdirSync(out, { recursive: true });
await Promise.all(Array.from({ length: +flag('workers', 2) }, async () => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.addScriptTag({ content: script.text });
  for (let next; (next = waiting.shift());) {
    const [name, act] = next;
    writeFileSync(join(out, `${name}${act ? `-${act}` : ''}.jpg`), Buffer.from(await page.evaluate(([n, o]) => window.strip(n, o), [name, { ...options, act }]), 'base64'));
  }
}));
await browser.close(); server.close();
