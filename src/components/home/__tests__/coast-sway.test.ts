import { expect, test } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// The wind on the coasts (coast-material.ts), measured on the coasts the scene builds, with the shader's JavaScript twin (coastSwayAt). three.js
// can't be loaded under Jest, so the coasts are built and measured by tsx in a child process, and what it found is checked here.
const ROOT = process.cwd();
const MEASURE = `
import { coastSwayAt, COAST_SWAY_GLSL, createCoastMaterial, STILL, WIND } from '@/components/home/three/coast-material';
import { submerge } from '@/components/home/three/islet-material';
import { createOceanUniforms } from '@/components/home/three/ocean-mesh';
import { BufferGeometry, Group, Mesh } from 'three';
import { runAll } from '@/components/home/three/sliced-geometry';
import { palm, reefCoastJob, REEF_WIND } from '@/components/home/three/reef-coast';
import { wreckCoastGeometries, WRECK_WIND } from '@/components/home/three/wreck-coast';
import { mangroveCoastJob, MANGROVE_WIND } from '@/components/home/three/mangrove-coast';
import { kelpCoastJob, KELP_WIND } from '@/components/home/three/kelp-coast';
import { volcanicCoastJob } from '@/components/home/three/volcanic-coast';
import { bankGeometry, BANK_WIND } from '@/components/home/three/archipelago-sea';
import { archipelagoBank } from '@/lib/banks';
import { ISLAND_PLACES } from '@/lib/archipelago';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const out = { x: 0, z: 0 }, times = Array.from({ length: 40 }, (_, k) => k * .61);
// The most each vertex is moved over a stretch of the wind, and the band's foot it must not move under.
function peaks(geometry, wind) {
  const p = geometry.attributes.position, peak = new Float32Array(p.count);
  for (const t of times) for (let i = 0; i < p.count; i++) { coastSwayAt(wind, p.getX(i), p.getY(i), p.getZ(i), t, out); peak[i] = Math.max(peak[i], Math.hypot(out.x, out.z)); }
  return { p, peak };
}
function coast(geometry, wind, top) {
  const { p, peak } = peaks(geometry, wind);
  let below = 0, most = 0, moving = 0;
  for (let i = 0; i < p.count; i++) { if (p.getY(i) < top + .05) below = Math.max(below, peak[i]); most = Math.max(most, peak[i]); if (peak[i] > 0) moving++; }
  const calm = (wind.calm ?? []).map(([x, z, r]) => { let m = 0; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - x, p.getZ(i) - z) < r * .7) m = Math.max(m, peak[i]); return m; });
  return { below, most, moving: moving / p.count, calm };
}
// A palm's frond tips (the farthest from its trunk's top): how far they sway at most.
function tips(parts, wind) {
  const geometry = mergeGeometries(parts), p = geometry.attributes.position;
  let top = -1e9; for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
  const { peak } = peaks(geometry, wind);
  let tip = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > top - .12) tip = Math.max(tip, peak[i]);
  return tip;
}
const bank = archipelagoBank(Object.values(ISLAND_PLACES).map(([x, z]) => ({ x, z })));
// The clock a coast sways on, and an islet's rising copy of a coast's material.
const ocean = createOceanUniforms('island'), material = createCoastMaterial(ocean, REEF_WIND, true);
const fake = () => ({ uniforms: {}, vertexShader: '#include <begin_vertex>\\n#include <project_vertex>', fragmentShader: '#include <opaque_fragment>' });
const own = fake(); material.onBeforeCompile(own, null);
const islet = new Group(); islet.add(new Mesh(new BufferGeometry(), material)); submerge(islet, ocean, false);
const copy = islet.children[0].material, rising = fake(); copy.onBeforeCompile(rising, null);
const result = {
  reef: coast(runAll(reefCoastJob(false)), REEF_WIND, -.085),
  wreck: coast(wreckCoastGeometries(false).coast, WRECK_WIND, -.09),
  mangrove: coast(runAll(mangroveCoastJob(6, false)), MANGROVE_WIND, -.145),
  kelp: coast(runAll(kelpCoastJob(6)), KELP_WIND, .07),
  volcanic: coast(runAll(volcanicCoastJob(6)), STILL, .03),
  bank: coast(bankGeometry(bank), BANK_WIND, -.18 + .005 + .05),
  palmTips: [0, 1, 2, 3].map((k) => tips(palm(.4 * k, -.3, .36 + .06 * k, k, 77 + k), REEF_WIND)),
  levelFourPalm: tips(palm(-.15, .75, .56, 2.2, 77).map((g) => g.translate(.15, 0, -.75)), { ...REEF_WIND, offset: [-.15, .75] }),
  cays: bank.cays.filter((c) => c.palm).length,
  glsl: [WIND.gust.rate, WIND.gust.wave, WIND.swing.rate, WIND.flutter.rate].every((n) => COAST_SWAY_GLSL.includes(String(n).replace(/^0\\./, '0.'))),
  clock: own.uniforms.uCoastTime === ocean.uOceanTime, key: material.customProgramCacheKey(),
  islet: { key: copy.customProgramCacheKey(), sways: rising.vertexShader.includes('uCoastBand'), shared: rising.uniforms.uCoastBand === own.uniforms.uCoastBand },
  // What each coast's vertices in the band pay for: the hill's lift (uCoastRise.z) and the calm circles (as many as uCoastBand.w).
  paid: Object.fromEntries([['reef', REEF_WIND], ['wreck', WRECK_WIND], ['mangrove', MANGROVE_WIND], ['kelp', KELP_WIND], ['bank', BANK_WIND]].map(([name, wind]) => {
    const shader = fake(); createCoastMaterial(ocean, wind, false).onBeforeCompile(shader, null);
    return [name, { rise: shader.uniforms.uCoastRise.value.z > 0, calm: shader.uniforms.uCoastBand.value.w }];
  })),
  guarded: COAST_SWAY_GLSL.includes('if (uCoastRise.z > 0.0) coastLift') && COAST_SWAY_GLSL.includes('if (float(i) >= uCoastBand.w) break;'),
};
console.log('RESULT ' + JSON.stringify(result));
`;

type Coast = { below: number; most: number; moving: number; calm: number[] };
let measured: {
  reef: Coast; wreck: Coast; mangrove: Coast; kelp: Coast; volcanic: Coast; bank: Coast; palmTips: number[]; levelFourPalm: number; cays: number; glsl: boolean;
  clock: boolean; key: string; islet: { key: string; sways: boolean; shared: boolean };
  paid: Record<string, { rise: boolean; calm: number }>; guarded: boolean;
} | null = null;
const measure = () => {
  if (measured) return measured;
  const run = spawnSync(join(ROOT, 'node_modules/.bin/tsx'), ['--eval', MEASURE], { cwd: ROOT, encoding: 'utf8', timeout: 170000 });
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  if (!line) throw new Error(`the coasts could not be measured:\n${run.stderr}`);
  measured = JSON.parse(line.slice(7));
  return measured!;
};

test('nothing moves below the band: the beaches, the jetty and the boat, the hull, the egrets and the boardwalk, the rocks, the volcano', () => {
  const m = measure();
  for (const name of ['reef', 'wreck', 'mangrove', 'kelp', 'volcanic', 'bank'] as const) expect([name, m[name].below]).toEqual([name, 0]);
  // The volcano has nothing that sways: no vertex of it moves.
  expect(m.volcanic.most).toBe(0);
  expect(m.volcanic.moving).toBe(0);
}, 180000);

test('inside the wreck cay\'s calm circles (the lighthouse, the keeper\'s hut, the steamer\'s funnel and her foremast) nothing moves', () => {
  const m = measure();
  expect(m.wreck.calm).toHaveLength(4);
  for (const peak of m.wreck.calm) expect(peak).toBe(0);
}, 180000);

test('the palms\' frond tips sway .015 to .025 units at the height of a gust, the level-4 palm as the others where it stands; the kelp\'s cypresses half as much', () => {
  const m = measure();
  for (const tip of m.palmTips) { expect(tip).toBeGreaterThanOrEqual(.015); expect(tip).toBeLessThanOrEqual(.025); }
  expect(m.levelFourPalm).toBeGreaterThanOrEqual(.015);
  expect(m.levelFourPalm).toBeLessThanOrEqual(.025);
  for (const name of ['reef', 'wreck', 'bank'] as const) { expect(m[name].most).toBeGreaterThanOrEqual(.015); expect(m[name].most).toBeLessThanOrEqual(.025); }
  expect(m.cays).toBeGreaterThan(0);
  expect(m.mangrove.most).toBeGreaterThan(.01);
  expect(m.mangrove.most).toBeLessThanOrEqual(.025);
  expect(m.kelp.most).toBeGreaterThan(.006);
  expect(m.kelp.most).toBeLessThanOrEqual(.0125);
}, 180000);

test('the shader is the twin\'s: the wind\'s rates are written into it', () => {
  expect(measure().glsl).toBe(true);
}, 180000);

test('the wind runs on the island\'s water clock (so Reduce Motion and a pause still it), in the coasts\' one program; a rising islet sways with its coast', () => {
  const m = measure();
  expect(m.clock).toBe(true);
  expect(m.key).toBe('coast-sway-v1');
  expect(m.islet).toEqual({ key: 'coast-sway-v1:islet-rising', sways: true, shared: true });
}, 180000);

test('in the band a coast pays only for what it has: the hill\'s lift on the Kelp Forest alone, the calm circles on the Shipwreck alone', () => {
  const m = measure();
  expect(m.guarded).toBe(true);
  expect(m.paid).toEqual({
    reef: { rise: false, calm: 0 }, wreck: { rise: false, calm: 4 }, mangrove: { rise: false, calm: 0 }, kelp: { rise: true, calm: 0 }, bank: { rise: false, calm: 0 },
  });
}, 180000);
