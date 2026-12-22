import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, createElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { AMBIENT, AMBIENT_PALETTES, ambientFishAt, ambientPopulation, ambientShoal, ambientView, scatters, startleAt, STARTLE, type Mover } from '../ambient-life';
import { coralHeads } from '../reef-coast';
import { createMarineMotion, MOVEMENT, type MarineMember } from '../marine-motion';
import { isReefModel } from '../reef-life';
import { OCEAN } from '../ocean';
import { SWIM_LEVEL } from '../ocean-depth';
import { frame, worldFor } from '../steering';
import type { Habitat } from '../home';
import { SanctuaryEnvironment } from '@/components/home/three/sanctuary-environment';

// SanctuaryEnvironment's pieces that load three.js (which Jest can't), as island-arrival.test.js has them; the fish as a host element that says how many.
jest.mock('@react-three/fiber', () => ({ useFrame: () => {}, useThree: (select: (s: object) => unknown) => select({ invalidate: () => {}, size: { width: 390, height: 844 } }) }));
jest.mock('@/components/home/three/water-surface', () => ({ useOcean: () => ({ uniforms: {}, field: { bank: null }, meshes: [] }), WaterSurface: () => null }));
jest.mock('@/components/home/three/land/island-land', () => ({ IslandLand: () => null, Afloat: () => null, Gift: () => null }));
jest.mock('@/components/home/three/land/reef-corals', () => ({ ReefCorals: () => null, ReefShowpieces: () => null, SunkenWreck: () => null }));
jest.mock('@/components/home/three/volcano-air', () => ({ VolcanoAir: () => null }));
jest.mock('@/components/home/three/seabirds', () => ({ Seabirds: () => null }));
jest.mock('@/components/home/three/night-lights', () => ({ NightLights: () => null }));
jest.mock('@/components/home/three/ocean-mesh', () => ({ islandOceanUniforms: () => ({}) }));
jest.mock('@/components/home/three/island-shape', () => ({ islandScale: () => 1 }));
jest.mock('@/components/home/three/kelp-movers', () => ({ createKelpMovers: () => ({ value: [] }), KelpMoversContext: jest.requireActual<typeof import('react')>('react').createContext(null) }));
jest.mock('@/components/home/three/islet-material', () => ({ submerge: () => () => undefined }));
jest.mock('@/components/home/three/kelp-forest', () => ({ KelpForest: () => null }));
jest.mock('@/components/home/three/seagrass-meadow', () => ({ SeagrassMeadow: () => null }));
jest.mock('@/components/home/three/archipelago-sea', () => ({ ArchipelagoSea: () => null }));
jest.mock('@/components/home/three/ambient-fish', () => ({ AmbientFish: (props: { habitat: string; count: number }) => jest.requireActual<typeof import('react')>('react').createElement('fish', { 'data-habitat': props.habitat, 'data-count': props.count }) }));

const SHORES: Habitat[] = ['island', 'wreck', 'kelp', 'volcanic', 'mangrove'];

test('an island with nothing logged on it has no fish; otherwise 40, and 12 more for each species shown there, up to 150 (75 in lite quality)', () => {
  expect(ambientPopulation(0, false)).toBe(0);
  expect(ambientPopulation(0, true)).toBe(0);
  expect(ambientPopulation(1, false)).toBe(52);
  expect(ambientPopulation(8, false)).toBe(136);
  expect(ambientPopulation(9, false)).toBe(148);
  expect(ambientPopulation(12, false)).toBe(150);
  expect(ambientPopulation(8, true)).toBe(75);
  for (const habitat of SHORES) expect(ambientShoal(habitat, 1, 0).fish).toEqual([]);
});

test("Home's card shows the first 30 of them at about 31 points a unit, .14 units long; zoomed in from 60 points a unit the rest come in, smaller", () => {
  expect(ambientView(31, 136)).toEqual({ shown: 30, near: 0 });
  // (written into the answer it is given: nothing is made as each frame draws them)
  const out = { shown: 0, near: 0 };
  expect(ambientView(100, 136, out)).toBe(out);
  expect(out).toEqual({ shown: 136, near: 1 });
  expect(ambientView(60, 136)).toEqual({ shown: 30, near: 0 });
  expect(ambientView(100, 136)).toEqual({ shown: 136, near: 1 });
  expect(ambientView(80, 136).shown).toBeGreaterThan(60);
  expect(ambientView(31, 20).shown).toBe(20);
  let last = 0;
  for (let zoom = 20; zoom <= 160; zoom += 5) { const { shown } = ambientView(zoom, 150); expect(shown).toBeGreaterThanOrEqual(last); last = shown; }
  expect(AMBIENT.home.size).toBe(.14);
  for (const habitat of SHORES) {
    for (const f of ambientShoal(habitat, 3, 150).fish) { expect(f.size).toBeGreaterThanOrEqual(.07); expect(f.size).toBeLessThanOrEqual(.09); }
  }
});

test("Home's fish gather in 4 tight clouds: three over the reef's biggest coral heads, and a bait ball out over the drop-off, where the open-water animals swim", () => {
  for (let level = 1; level <= 6; level++) {
    const shoal = ambientShoal('island', level, ambientPopulation(8, false)), home = shoal.fish.slice(0, AMBIENT.home.fish);
    const clouds = [...new Set(home.map((f) => f.cloud))];
    expect(clouds).toHaveLength(AMBIENT.home.clouds);
    // Three round the lagoon's biggest heads.
    const big = [...coralHeads(level)].filter((h) => !h.crest).sort((a, b) => b.radius - a.radius).slice(0, 10);
    const [bait, ...lagoon] = [...clouds].sort((a, b) => Number(!!shoal.clouds[b].bait) - Number(!!shoal.clouds[a].bait));
    expect(lagoon.map((c) => shoal.clouds[c].bait)).toEqual([undefined, undefined, undefined]);
    for (const c of lagoon) expect(big.some((h) => h.x === shoal.clouds[c].x && h.z === shoal.clouds[c].z)).toBe(true);
    // The bait ball: off the island's side (toward AMBIENT.bait.angles[0]), as far out as the animals' frame measures AMBIENT.bait.edge, at
    // their cruising depth, over the deep.
    const ball = shoal.clouds[bait];
    expect(frame(ball.x, ball.z, worldFor(level)).edge).toBeCloseTo(AMBIENT.bait.edge, 3);
    expect(Math.abs(Math.atan2(ball.z, ball.x) * 180 / Math.PI - AMBIENT.bait.angles[0])).toBeLessThanOrEqual(30);
    expect(ball.y).toBeCloseTo(SWIM_LEVEL - AMBIENT.bait.below, 6);
    expect(ball.floor).toBeLessThan(ball.y - .5);
    // A ring of a dozen out over the blue (twice a lagoon cloud's share), six round each head.
    expect(home.filter((f) => f.cloud === bait)).toHaveLength(12);
    for (const c of lagoon) expect(home.filter((f) => f.cloud === c)).toHaveLength(6);
    // The explorer has the other too.
    expect(shoal.clouds.filter((c) => c.bait)).toHaveLength(AMBIENT.bait.angles.length);
    const at = { x: 0, y: 0, z: 0, hx: 0, hz: 0 };
    for (const f of home) {
      const c = shoal.clouds[f.cloud];
      for (let t = 0; t < 120; t += .37) { ambientFishAt(f, c, t, at); expect(Math.hypot(at.x - c.x, at.z - c.z)).toBeLessThan(.3); }
    }
    // Clouds apart, so they never run together.
    for (const one of shoal.clouds) for (const other of shoal.clouds) if (one !== other) expect(Math.hypot(one.x - other.x, one.z - other.z)).toBeGreaterThanOrEqual(AMBIENT.apart);
  }
});

test('on every shore and level the fish swim under the surface and above the bottom, in their shore\'s colours, the same fish every time', () => {
  for (const habitat of SHORES) {
    for (const level of [1, 3, 6]) {
      const shoal = ambientShoal(habitat, level, 150), at = { x: 0, y: 0, z: 0, hx: 0, hz: 0 };
      expect(shoal.clouds.length).toBeGreaterThanOrEqual(AMBIENT.home.clouds);
      expect(shoal.clouds.length).toBeLessThanOrEqual(AMBIENT.clouds);
      expect(ambientShoal(habitat, level, 150)).toEqual(shoal);
      for (const f of shoal.fish) {
        expect(AMBIENT_PALETTES[shoal.shape]).toContain(f.color);
        for (const t of [0, 7.3, 19.1]) {
          ambientFishAt(f, shoal.clouds[f.cloud], t, at);
          expect(at.y).toBeLessThan(OCEAN.surfaceLevel - .02);
          // (over what its cloud is over: a coral head's top, the sand by the wreck, the bottom)
          expect(at.y).toBeGreaterThanOrEqual(shoal.clouds[f.cloud].floor + AMBIENT.above - 1e-9);
        }
      }
    }
  }
});

test('a fish inside an animal swimming by is pushed out of its way (at least .1 units) and down; one beyond twice its reach does not move', () => {
  // A shark along +x at the origin, a little under the surface: girth .25, half its length .6; the fish scatter for it (its spine's w 1).
  const shark: Mover[] = [{ x: 0, y: -.4, z: 0, w: .25 }, { x: 1, y: 0, z: .6, w: 1 }];
  const movers = [...shark, ...Array.from({ length: 22 }, (_, i) => ({ x: 0, y: -100 * (1 - i % 2), z: 0, w: 0 }))];
  const reach = .25 + STARTLE.margin;
  const out = { x: 0, y: 0, z: 0 };
  for (const [x, y, z] of [[0, -.4, .05], [.4, -.35, .15], [-.5, -.45, -.2], [.2, -.4, .3]]) {
    startleAt(x, y, z, movers, out);
    expect(Math.hypot(out.x, out.y, out.z)).toBeGreaterThanOrEqual(.1);
    expect(out.y).toBeLessThan(0);
    // Away from its body: the push on z has the side's sign.
    expect(Math.sign(out.z)).toBe(Math.sign(z));
  }
  for (const [x, y, z] of [[0, -.4, 2 * reach + .01], [.6 + 2 * reach + .01, -.4, 0], [0, -.4 + 2 * reach + .01, 0], [3, -.4, 3]]) {
    startleAt(x, y, z, movers, out);
    expect([out.x, out.y, out.z]).toEqual([0, 0, 0]);
  }
  // Empty slots push nothing.
  startleAt(0, -.4, 0, movers.slice(2), out);
  expect([out.x, out.y, out.z]).toEqual([0, 0, 0]);
  // Nor does one of the reef's own animals (its spine's w 0: an octopus resting by its rock, a cuttlefish hovering), however big.
  const octopus: Mover[] = [{ x: 0, y: -.4, z: 0, w: .435 }, { x: 1, y: 0, z: .43, w: 0 }];
  startleAt(0, -.4, .05, octopus, out);
  expect([out.x, out.y, out.z]).toEqual([0, 0, 0]);
  expect([scatters(undefined), scatters('open-water'), scatters('seabed'), scatters('reef-edge'), scatters('crevice'), scatters('anemone')]).toEqual([1, 1, 0, 0, 0, 0]);
  expect([scatters(MOVEMENT['day-octopus'].habitat), scatters(MOVEMENT['giant-cuttlefish'].habitat), scatters(MOVEMENT['grey-reef-shark'].habitat)]).toEqual([0, 0, 1]);
  // Never down nearer what its cloud is over than AMBIENT.above (it still goes aside); already that near, not down at all.
  startleAt(0, -.4, .05, movers, out, -.5);
  expect(out.y).toBeCloseTo(-.5 + AMBIENT.above + .4, 9);
  expect(Math.abs(out.z)).toBeGreaterThanOrEqual(.1);
  startleAt(0, -.4, .05, movers, out, -.38);
  expect(out.y).toBe(0);
});

test("the fish scatter only for the animals swimming through the water, and never down into the coral or the sand: the demo log's Coral Reef for 300 s at levels 1, 3 and 5", () => {
  // The demo log's Coral Reef (as the per-arc simulation has it): two octopuses and a cuttlefish living on the reef, and the open-water cast.
  const models = ['day-octopus', 'day-octopus', 'giant-cuttlefish', 'oceanic-whitetip', 'reef-fish', 'grey-reef-shark', 'whale-shark', 'bumphead-parrotfish'] as const;
  const at = { x: 0, y: 0, z: 0, hx: 0, hz: 0 }, push = { x: 0, y: 0, z: 0 }, alone = { x: 0, y: 0, z: 0 }, reefOnly = { x: 0, y: 0, z: 0 };
  const slots = () => Array.from({ length: 24 }, (_, i): Mover => ({ x: 0, y: i % 2 ? 0 : -100, z: 0, w: 0 }));
  for (const level of [1, 3, 5]) {
    const members: MarineMember[] = models.map((model, lane) => ({ model, lane, group: model === 'bumphead-parrotfish' ? 3 : 1 }));
    const motion = createMarineMotion(members, level, { shape: 'reef', seed: .37, school: true, cadence: 30 });
    const shoal = ambientShoal('island', level, ambientPopulation(models.length, false)), home = shoal.fish.slice(0, AMBIENT.home.fish);
    // The island's movers as marine-swimmers.tsx writes them (setMover, with `scatters`); the same without the reef's own animals (those
    // reef-life.ts steps); and those alone, as if the fish scattered for them.
    const movers = slots(), open = slots(), dwellers = slots();
    let below = 0, unlike = 0, nearDwellers = 0, baitScatters = 0, wasScattered = false;
    for (let step = 1; step <= 300 * 30; step++) {
      motion.step(1 / 30, true);
      if (step % 3) continue;
      let slot = 0;
      for (const { model, lane } of motion.swimmers) {
        if (slot >= 12) break;
        const pose = motion.get(lane), dive = motion.dive(lane), m = MOVEMENT[model];
        if (!pose || !m || dive.opacity < .3) continue;
        const reef = isReefModel(model) ? 1 : 0;
        for (const [list, present, w] of [[movers, 1, scatters(m.habitat)], [open, 1 - reef, 1], [dwellers, reef, 1]] as const) {
          Object.assign(list[slot * 2], { x: pose.x, y: pose.y + dive.y, z: pose.z, w: present * (m.halfWidth * .7 + .05) });
          Object.assign(list[slot * 2 + 1], { x: Math.sin(pose.heading), y: Math.cos(pose.heading), z: m.halfLength * .85, w });
        }
        slot++;
      }
      for (; slot < 12; slot++) for (const list of [movers, open, dwellers]) list[slot * 2].w = 0;
      let scattered = false;
      for (const f of home) {
        const c = shoal.clouds[f.cloud];
        ambientFishAt(f, c, step / 30, at);
        startleAt(at.x, at.y, at.z, movers, push, c.floor);
        startleAt(at.x, at.y, at.z, open, alone, c.floor);
        startleAt(at.x, at.y, at.z, dwellers, reefOnly, c.floor);
        if (at.y + push.y < c.floor + AMBIENT.above - 1e-9) below++;
        if (push.x !== alone.x || push.y !== alone.y || push.z !== alone.z) unlike++;
        if (Math.hypot(reefOnly.x, reefOnly.z) > .1) nearDwellers++;
        if (c.bait && Math.hypot(push.x, push.y, push.z) > .1) scattered = true;
      }
      if (scattered && !wasScattered) baitScatters++;
      wasScattered = scattered;
    }
    // The reef's animals do come by Home's fish (an octopus out on the reef, a cuttlefish gliding over it), and the fish pay them no heed.
    // The bait ball scatters each time an open-water animal swims through it (about twice a minute: docs/ambient-life.md).
    expect({ level, below, unlike, reefAnimalsBy: nearDwellers > 0, baitScatters: baitScatters >= 4 })
      .toEqual({ level, below: 0, unlike: 0, reefAnimalsBy: true, baitScatters: true });
  }
}, 90000);

let root: ReactTestRenderer | null = null;
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; });
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; });

test('in the scene an island with nothing logged on it mounts no fish; one with species shown has its own', async () => {
  const islands = [
    { key: 'coral-reef', habitat: 'island' as const, x: 0, z: 0, life: 8 },
    { key: 'kelp-forest', habitat: 'kelp' as const, x: -1.6, z: -24.8, life: 0 },
    { key: 'shipwreck', habitat: 'wreck' as const, x: -.2, z: 24.8 },
  ];
  await act(async () => { root = create(createElement(SanctuaryEnvironment, { habitat: 'island', level: 1, active: true, islands })); });
  const fish = root!.root.findAll((node) => node.type === ('fish' as never));
  expect(fish.map((f) => [f.props['data-habitat'], f.props['data-count']])).toEqual([['island', 136]]);
});

test('the anemones sway in the shader: nothing is uploaded after the mesh is made, and the sway is in their program alone', () => {
  const source = readFileSync(join(process.cwd(), 'src/components/home/three/reef-anemone.tsx'), 'utf8');
  expect(source).not.toMatch(/useFrame|needsUpdate/);
  // Built and rendered for real (three.js under tsx, in a child process), the mesh's positions are never touched again.
  const probe = `
import { act, createElement } from 'react';
import { create } from 'react-test-renderer';
import { ReefAnemones } from '@/components/home/three/reef-anemone';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root;
act(() => { root = create(createElement(ReefAnemones, { level: 1, count: 2 })); });
const mesh = root.root.findByType('primitive').props.object, position = mesh.geometry.attributes.position;
let uploads = 0;
const version = position.version;
act(() => { root.update(createElement(ReefAnemones, { level: 1, count: 2 })); });
uploads = position.version - version;
const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>\\n#include <project_vertex>', fragmentShader: '#include <color_fragment>\\n#include <opaque_fragment>\\n#include <colorspace_fragment>' };
mesh.material.onBeforeCompile(shader);
console.log('RESULT ' + JSON.stringify({ uploads, version, sway: !!mesh.geometry.attributes.aSway && !!mesh.geometry.attributes.aPhase, key: mesh.material.customProgramCacheKey(), chunk: /ANEMONE_SWAY/.test(shader.vertexShader) }));
`;
  const run = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), ['--eval', probe], { cwd: process.cwd(), encoding: 'utf8', timeout: 120000 });
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  if (!line) throw new Error(`the anemones could not be built:\n${run.stderr}`);
  const found = JSON.parse(line.slice(7));
  expect(found).toEqual({ uploads: 0, version: 0, sway: true, key: 'marine-ocean-water-v6-anemone', chunk: true });
}, 130000);

test('the fish mesh, built for real: one instanced draw on the island\'s water clock, never tapped, left out of the kept picture, culled with its island', () => {
  const source = readFileSync(join(process.cwd(), 'src/components/home/three/ambient-fish.tsx'), 'utf8');
  // No frame callback: everything moves in the shader on the water clock, which stills under Reduce Motion and a pause.
  expect(source).not.toMatch(/useFrame|needsUpdate/);
  const probe = `
import { act, createElement } from 'react';
import { create } from 'react-test-renderer';
import { OrthographicCamera } from 'three';
import { AmbientFish } from '@/components/home/three/ambient-fish';
import { createMovers } from '@/components/home/three/kelp-movers';
import { OceanContext } from '@/components/home/three/ocean-context';
import { createOceanUniforms } from '@/components/home/three/ocean-mesh';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const ocean = createOceanUniforms('island');
let root;
act(() => { root = create(createElement(OceanContext.Provider, { value: ocean }, createElement(AmbientFish, { habitat: 'island', level: 1, count: 136, movers: createMovers() }))); });
const mesh = root.root.findByType('primitive').props.object, geometry = mesh.geometry;
const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>\\n#include <project_vertex>', fragmentShader: '#include <color_fragment>\\n#include <opaque_fragment>\\n#include <colorspace_fragment>' };
mesh.material.onBeforeCompile(shader);
const shown = (zoom) => { const camera = new OrthographicCamera(); camera.zoom = zoom; mesh.onBeforeRender(null, null, camera); return shader.uniforms.uAmbientView.value.x; };
// (and how many are sent to be drawn at that zoom: only those that show)
const sent = (zoom) => { shown(zoom); return geometry.instanceCount; };
const index = geometry.index.count / 3;
console.log('RESULT ' + JSON.stringify({
  instances: geometry.instanceCount, triangles: index, picture: mesh.userData.hideInPicture, order: mesh.renderOrder, tap: mesh.raycast() === undefined,
  bounds: !!geometry.boundingSphere && geometry.boundingSphere.radius > 1, clock: shader.uniforms.uOceanTime === ocean.uOceanTime, time: /uOceanTime/.test(shader.vertexShader),
  home: shown(31), close: shown(120), key: mesh.material.customProgramCacheKey(), transparent: mesh.material.transparent,
  sent: [sent(31), sent(120), sent(31)],
}));
`;
  const run = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), ['--eval', probe], { cwd: process.cwd(), encoding: 'utf8', timeout: 120000 });
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  if (!line) throw new Error(`the fish could not be built:\n${run.stderr}`);
  expect(JSON.parse(line.slice(7))).toEqual({
    instances: 136, triangles: 10, picture: true, order: 1, tap: true, bounds: true, clock: true, time: true, home: 30, close: 136, key: 'ambient-fish-v2', transparent: false,
    sent: [30, 136, 30],
  });
}, 130000);

test('drift and flight share the water clock and scale down on busy GPUs, at night and in lite mode', () => {
  const probe = `
import { act, createElement } from 'react';
import { create } from 'react-test-renderer';
import { LivingOcean } from '@/components/home/three/living-ocean';
import { SceneQualityContext } from '@/components/home/three/scene-quality';
import { GovernorContext } from '@/components/home/three/governor';
import { buildDepthField, createOceanUniforms } from '@/components/home/three/ocean-mesh';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const ocean = { uniforms: createOceanUniforms(), field: buildDepthField(1) };
let root, notify, full = true;
const governor = { current: () => ({ caustics: full }), subscribe: fn => { notify = fn; return () => {}; } };
const scene = (quality, night) => createElement(GovernorContext.Provider, { value: governor },
  createElement(SceneQualityContext.Provider, { value: quality }, createElement(LivingOcean, { ocean, night })));
act(() => { root = create(scene('full', false)); });
const meshes = () => root.root.findAllByType('primitive').map(n => n.props.object);
const [drift, birds] = meshes();
const clock = meshes().every(m => m.material.uniforms.uOceanTime === ocean.uniforms.uOceanTime);
const counts = () => meshes().map(m => m.geometry.drawRange.count);
const day = counts();
act(() => { full = false; notify(); });
const busy = counts();
act(() => { full = true; root.update(scene('full', true)); });
const night = counts(), kept = meshes()[0] === drift && meshes()[1] === birds;
act(() => root.update(scene('lite', false)));
const lite = counts();
act(() => root.unmount());
console.log('RESULT ' + JSON.stringify({ clock, day, busy, kept, night, lite }));
`;
  const run = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), ['--eval', probe], { cwd: process.cwd(), encoding: 'utf8', timeout: 120000 });
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  if (!line) throw new Error(run.stderr);
  const { clock, day, busy, kept, night, lite } = JSON.parse(line.slice(7));
  expect(clock && kept).toBe(true);
  expect(day[0]).toBeGreaterThan(0);
  expect(day[1]).toBeGreaterThan(0);
  expect(busy).toEqual([Math.floor(day[0] / 4), 0]);
  expect(night).toEqual([day[0], 0]);
  expect(lite).toHaveLength(1);
  expect(lite[0]).toBeGreaterThan(0);
  expect(lite[0]).toBeLessThan(day[0] / 2);
}, 130000);
