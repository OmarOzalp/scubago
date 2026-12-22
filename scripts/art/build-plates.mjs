/**
 * Print the field guide's plates: every species that has a model of its own (assets/models/marine and macro), as a picture of that model in the manner of a
 * tinted lithograph (assets/plates/<id>.webp), with its outline for the pencil drawing (src/lib/plate-outlines.ts) and the app's list of the files.
 *
 *   node scripts/art/build-plates.mjs                      (all of them, about two minutes)
 *   node scripts/art/build-plates.mjs --only=a,b --out=dir (a few, somewhere else, to look at)
 *
 * Needs Playwright's Chromium (as scripts/make-starter-picture.mjs does) and esbuild (Expo brings it). Run it after a model changes.
 */
import { build } from 'esbuild';
import { createReadStream, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { POSES } from './plates/poses.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), MODELS = ['marine', 'macro'].map((folder) => join(ROOT, 'assets/models', folder));
const flag = (name, value) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? value;
const only = flag('only')?.split(','), out = resolve(flag('out', join(ROOT, 'assets/plates'))), width = +flag('width', 720), quality = +flag('quality', .8);
// (the stand-ins for species with no model of their own are no species' portrait)
const STAND_INS = ['reef-fish', 'shark', 'manta'];
const names = MODELS.flatMap((folder) => readdirSync(folder)).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4)).filter((n) => !STAND_INS.includes(n) && (!only || only.includes(n)));

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const { outputFiles: [script] } = await build({ entryPoints: [join(ROOT, 'scripts/art/plates/plate-view.ts')], bundle: true, write: false, format: 'iife', alias: { '@': join(ROOT, 'src') }, define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.bin': 'empty' }, logLevel: 'error' });
const server = createServer((request, response) => {
  const model = /^\/models\/([\w-]+\.glb)$/.exec(request.url)?.[1];
  const file = model && MODELS.map((folder) => join(folder, model)).find(existsSync);
  if (file) { response.setHeader('content-type', 'model/gltf-binary'); createReadStream(file).pipe(response); return; }
  response.setHeader('content-type', 'text/html'); response.end('<!doctype html><title>plates</title>');
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
mkdirSync(out, { recursive: true });
const outlines = {}, sizes = {}, waiting = [...names];
await Promise.all(Array.from({ length: +flag('workers', 2) }, async () => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(base); await page.addScriptTag({ content: script.text });
  for (let name; (name = waiting.shift());) {
    const { webp, outline } = await page.evaluate(([n, pose, w, q]) => window.plate(n, pose, w, q), [name, POSES[name] ?? { view: 'side' }, width, quality]);
    const bytes = Buffer.from(webp, 'base64'); writeFileSync(join(out, `${name}.webp`), bytes); outlines[name] = outline; sizes[name] = bytes.length;
  }
}));
await browser.close(); server.close();
const total = Object.values(sizes).reduce((a, b) => a + b, 0);
console.log(`${names.length} plates, ${(total / 1024).toFixed(0)} KB (${(total / 1024 / names.length).toFixed(1)} each); outlines ${(JSON.stringify(outlines).length / 1024).toFixed(1)} KB`);
if (only || out !== join(ROOT, 'assets/plates')) { writeFileSync(join(out, 'outlines.json'), JSON.stringify(outlines)); process.exit(); }
for (const file of readdirSync(out)) if (!names.includes(file.replace('.webp', ''))) rmSync(join(out, file));
writeFileSync(join(ROOT, 'src/lib/plate-files.ts'), `/** The field guide's plates (written by scripts/art/build-plates.mjs with the pictures themselves: don't edit by hand): each species' picture, clear behind, and its outline in a 200 by 128 box. */
export const PLATE_FILES: Record<string, number> = {
${names.map((n) => `  '${n}': require('@/assets/plates/${n}.webp'),`).join('\n')}
};
export const PLATE_OUTLINES: Record<string, string> = {
${names.map((n) => `  '${n}': '${outlines[n]}',`).join('\n')}
};
`);
