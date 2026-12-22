import { expect, test } from '@jest/globals';
import { execFileSync } from 'node:child_process';
import { createMarineMotion, type MarineMotion } from '../marine-motion';
import type { MarineModel } from '../swimming';
import { explorerFrameZ } from '../explorer-view';
import { flatSeabed } from '../../test-support/flat-seabed';
import { hullOf, lowestMiddle } from '../marine-bodies';
import { OCEAN } from '../ocean';
import { SWIM_LEVEL } from '../ocean-depth';
import { createSeabed } from '../seabed';
import { swimDrive } from '../../components/home/three/swim-rig-driver';
import { breachFlight, breachHeight, GREAT_WHITE_BREACH } from '../breach';

function run(motion: MarineMotion, seconds: number) {
  for (let frame = 0; frame < seconds * 30; frame++) motion.step(1 / 30, true);
}

function swimmer(model: MarineModel, lane = 0) {
  const motion = createMarineMotion([{ model, lane }], 1, { seed: .37, frameZ: 6.1 });
  run(motion, 1);
  return motion;
}

test('a manta loops where it fits, drives the feeding rig, and cannot be restarted mid-loop', () => {
  const m = swimmer('reef-manta', 2);
  expect(m.encounter(2)).toBe('somersault');
  run(m, 2);
  expect(m.get(2)!.feed).toBeGreaterThan(.9);
  expect(Math.abs(m.get(2)!.pitch)).toBeGreaterThan(1);
  run(m, 7);
  expect(m.encounter(2)).toBeNull();
  expect(m.inspect(2)!.move!.since).toBeCloseTo(9, 1);
  run(m, 5);
  expect(m.inspect(2)!.move).toBeNull();
  expect(m.get(2)!.feed).toBe(0);
});

test('a manta in restricted water opens its lobes, sweeps its wings and settles', () => {
  const m = createMarineMotion([{ model: 'reef-manta', lane: 0 }], 1, { moves: { only: [] } });
  const actions: string[] = [];
  m.encounter(0, (action) => actions.push(action));
  run(m, 5);
  expect(actions).toEqual(['feeding']);
  expect(m.get(0)!.feed).toBeGreaterThan(.85);
  expect(m.inspect(0)!.move).toBeNull();
  run(m, 4);
  expect(m.get(0)!.feed).toBe(0);
});

test('a great white launches over the kelp shelf and varies its next response', () => {
  const seabed = createSeabed(4, 'kelp');
  const m = createMarineMotion([{ model: 'great-white-shark', lane: 0 }], 4, { seabed, shape: 'kelp', seed: .005, frameZ: explorerFrameZ(4), focus: 0 });
  run(m, 1);
  m.encounter(0);
  let airborne = false;
  for (let i = 0; i < 330; i++) {
    m.step(1 / 30, true);
    airborne ||= m.inspect(0)!.leap?.stage === 'air';
    const p = m.get(0)!;
    const limit = lowestMiddle(seabed, hullOf('great-white-shark'), 0, p.x, p.z, p.heading, p.pitch, p.bank);
    expect(p.y + m.dive(0).y).toBeGreaterThanOrEqual(limit);
  }
  expect(airborne).toBe(true);
  expect(m.inspect(0)!.leap).toBeNull();
  expect(m.encounter(0)).toBe('fin');
});

test('a blocked landing blends into a fin pass without snapping at the end of the aborted approach', () => {
  const floor = flatSeabed(4);
  const m = createMarineMotion([{ model: 'great-white-shark', lane: 0 }], 4, { seabed: floor, seed: .005, frameZ: explorerFrameZ(4) });
  run(m, 1);
  const actions: string[] = [];
  m.encounter(0, action => actions.push(action));
  const leap = m.inspect(0)!.leap!;
  expect(leap.stage).toBe('build');
  const original = floor.floor;
  floor.floor = (x, z) => Math.hypot(x - leap.land[0], z - leap.land[1]) < .3 ? -1.65 : original(x, z);
  for (let i = 0; i < 90 && !actions.length; i++) run(m, 1 / 30);
  floor.floor = original;
  expect(actions).toEqual(['fin']);
  let y = m.get(0)!.y;
  for (let i = 0; i < 100; i++) {
    run(m, 1 / 30);
    expect(Math.abs(m.get(0)!.y - y)).toBeLessThan(.1);
    y = m.get(0)!.y;
  }
});

test('the last check accounts for a taller card or a rotation that removes the landing from view', () => {
  let room = 10;
  const m = createMarineMotion([{ model: 'great-white-shark', lane: 0 }], 4, {
    seed: .005, frameZ: explorerFrameZ(4), seabed: flatSeabed(4), fitsAction: span => span <= room,
  });
  run(m, 1);
  const actions: string[] = [];
  m.encounter(0, action => actions.push(action));
  expect(m.inspect(0)!.leap?.stage).toBe('build');
  room = 3;
  run(m, 7);
  expect(actions).toEqual(['fin']);
  expect(m.splashes.filter(s => s.time > 1 && !s.breath)).toHaveLength(0);
});

test('a whale can breach outside its scheduled breath without blowing twice', () => {
  const m = createMarineMotion([{ model: 'humpback-whale', lane: 0 }], 4, { seed: .37, frameZ: explorerFrameZ(4), seabed: flatSeabed(4) });
  run(m, 1);
  const actions: string[] = [];
  m.encounter(0, (action) => actions.push(action));
  run(m, 8);
  expect(actions).toEqual(['humpback-breach']);
  expect(m.splashes.filter((s) => s.time > 1 && s.breath)).toHaveLength(0);
});

test('manual control, pausing and lane reuse cancel preparation before a delayed action', () => {
  for (const reason of ['camera', 'pause', 'reuse']) {
    const m = createMarineMotion([{ model: 'orca', lane: 0 }], 1, { moves: { only: [] } });
    const actions: string[] = [];
    m.encounter(0, (action) => actions.push(action));
    expect(m.framing(0)).toBeTruthy();
    if (reason === 'camera') m.cancelEncounter();
    if (reason === 'pause') m.step(1 / 30, false);
    if (reason === 'reuse') { m.remove(0); m.add({ model: 'great-white-shark', lane: 0 }, { instant: true }); }
    run(m, 6);
    expect(m.framing(0)).toBeFalsy();
    expect(actions).toEqual([]);
  }
});

test('the first tail beat reaches the procedural rig even before the animal has room', () => {
  const m = createMarineMotion([{ model: 'great-white-shark', lane: 0 }], 4, { moves: { only: [] } });
  m.encounter(0);
  run(m, .35);
  const pose = m.get(0)!;
  expect(swimDrive(pose, 1).effort).toBeGreaterThan(pose.pace + .4);
  m.cancelEncounter();
  run(m, 1);
  expect(swimDrive(pose, 1).effort).toBe(pose.pace);
});

test('the shelf approach preserves starting speed and joins the airborne path smoothly', () => {
  const c = { ...GREAT_WHITE_BREACH, shallow: true };
  const start = { y: -.12, speed: .15 };
  expect(breachHeight('build', 0, 0, .82, c, start)).toEqual([start.y, start.speed]);
  const [y, dy] = breachHeight('build', c.build, 0, .82, c, start);
  expect(y).toBeCloseTo(.82, 8);
  expect(dy).toBeCloseTo(breachFlight(c).rise, 8);
});

test('moving away before takeoff cancels a run-up and leaves the signature available', () => {
  const m = createMarineMotion([{ model: 'humpback-whale', lane: 0 }], 4, { seed: .37, frameZ: explorerFrameZ(4), seabed: flatSeabed(4) });
  run(m, 1);
  const actions: string[] = [];
  m.encounter(0, action => actions.push(action));
  expect(m.inspect(0)!.leap?.stage).toBe('build');
  run(m, .3);
  m.cancelEncounter();
  run(m, 9);
  expect(m.splashes.filter(s => !s.breath && s.time > 1)).toHaveLength(0);
  expect(actions).toEqual([]);
  m.encounter(0, action => actions.push(action));
  run(m, 7);
  expect(actions).toContain('humpback-breach');
});

test('a dolphin walks on its tail, and asked again goes porpoising', () => {
  const m = swimmer('bottlenose-dolphin'), told: string[] = [];
  const ask = () => { const now = m.encounter(0, (action) => told.push(action)); if (now && !told.includes(now)) told.push(now); };
  ask();
  let high = -Infinity, upright = 0;
  for (let i = 0; i < 12 * 30; i++) { run(m, 1 / 30); const p = m.get(0)!; if (p.pitch < -1.4 && p.y > high) { high = p.y; upright++; } }
  expect(told).toEqual(['tail-walk']);
  // (its middle over the water, standing on its tail)
  expect(high).toBeGreaterThan(OCEAN.surfaceLevel - SWIM_LEVEL + .1);
  expect(upright).toBeGreaterThan(3);
  expect(m.splashes.filter((s) => s.lane === 0 && !s.breath).length).toBeGreaterThanOrEqual(2);
  run(m, 6);
  ask();
  run(m, 6);
  expect([...new Set(told)]).toEqual(['tail-walk', 'porpoise']);
});

test('a turtle goes down to scrub its shell on the bottom, rocking, and comes back to its depth', () => {
  const m = swimmer('green-turtle');
  const start = m.get(0)!.y;
  expect(m.encounter(0)).toBe('shell-scrub');
  let rocked = 0, low = Infinity;
  for (let i = 0; i < 8 * 30; i++) { run(m, 1 / 30); const p = m.get(0)!; rocked = Math.max(rocked, Math.abs(p.bank)); low = Math.min(low, p.y - (m.inspect(0)!.bottom.lo - SWIM_LEVEL)); }
  expect(rocked).toBeGreaterThan(.25);
  expect(low).toBeLessThan(.03);
  expect(m.puffs.some((p) => p.time > 1 && !p.bubbles)).toBe(true);
  // (and not again until it is done)
  expect(m.encounter(0)).toBeNull();
  run(m, 6);
  expect(m.inspect(0)!.move).toBeNull();
  expect(m.get(0)!.y).toBeGreaterThan(start - .35);
});

test('a tap asks once, its cooldown waits while the simulation is paused, and the animal goes on its way after', () => {
  const m = swimmer('whale-shark');
  const direction = m.inspect(0)!.direction;
  expect(m.encounter(0)).toBe('vertical-feeding');
  for (let i = 0; i < 300; i++) m.step(1 / 30, false);
  expect(m.encounter(0)).toBeNull();
  let upright = 0;
  for (let i = 0; i < 12 * 30; i++) { run(m, 1 / 30); upright = Math.min(upright, m.get(0)!.pitch); }
  expect(upright).toBeLessThan(-1.2);
  expect(m.inspect(0)!.direction).toBe(direction);
  expect(m.encounter(9)).toBeNull();
});

test('nobody only turns: whatever is near, every tap that is answered is answered with the animal\'s own move', () => {
  const m = createMarineMotion([{ model: 'blue-shark', lane: 0 }, { model: 'mola-mola', lane: 1 }, { model: 'hawksbill-turtle', lane: 2 }, { model: 'queen-angelfish', lane: 3 }], 1, { seed: .37 });
  run(m, 2);
  const own: Record<number, string> = { 0: 'snake-back', 1: 'sunbathing', 2: 'brace-tug', 3: 'fin-flick' }, told = new Set<number>();
  for (let second = 0; second < 90; second++) {
    const lane = second % 4, action = m.encounter(lane);
    if (action) { expect([lane, action]).toEqual([lane, own[lane]]); told.add(lane); }
    run(m, 1);
  }
  expect([...told].sort()).toEqual([0, 1, 2, 3]);
});

test('a tap cannot bring an unseen animal out early or leave a move queued', () => {
  const m = createMarineMotion([{ model: 'thresher-shark', lane: 0 }], 1, { arriving: [0] });
  expect(m.encounter(0)).toBeNull();
  m.arrive(0, { instant: true });
  run(m, 1);
  expect(m.inspect(0)!.move).toBeNull();
});

test('clownfish wriggle into their anemone, morays lean out of their den, and dark clouds run over an octopus', () => {
  const fish = swimmer('clownfish');
  expect(fish.encounter(0)).toBe('anemone-wriggle');
  run(fish, 2);
  expect(fish.get(0)!.gesture!.fins).toBeDefined();
  const eel = swimmer('giant-moray'), inside = eel.get(0)!.hide![0];
  expect(eel.encounter(0)).toBe('lean-lunge');
  run(eel, 5.8);
  expect(eel.get(0)!.hide![0]).toBeLessThan(inside - .3);
  expect(eel.get(0)!.gesture!.gape).toBeGreaterThan(.8);
  run(eel, 6);
  expect(eel.get(0)!.hide![0]).toBeCloseTo(inside, 1);
  const octopus = swimmer('day-octopus');
  expect(octopus.encounter(0)).toBe('passing-cloud');
  run(octopus, 4.5);
  expect(octopus.get(0)!.cloud![1]).toBeGreaterThan(.95);
});

test('the school scatters once and regroups on its own', () => {
  const m = createMarineMotion([], 1, { school: true });
  expect(m.encounter('school')).toBe('scatter');
  run(m, .2);
  expect(m.school!.state.mood).toBe('panic');
  expect(m.encounter('school')).toBeNull();
  run(m, 12);
  expect(m.school!.state.mood).toBe('calm');
});

test('a sea lion loops the loop and levels out, a sailfish raises its sail and slashes', () => {
  const lion = swimmer('california-sea-lion');
  expect(lion.encounter(0)).toBe('clap-loop');
  let over = 0;
  for (let i = 0; i < 5 * 30; i++) { run(lion, 1 / 30); over = Math.max(over, Math.abs(lion.get(0)!.pitch)); }
  expect(over).toBeGreaterThan(2.8);
  run(lion, 4);
  expect(Math.abs(lion.get(0)!.bank)).toBeLessThan(.6);
  expect(Math.abs(lion.get(0)!.pitch)).toBeLessThan(.5);
  const sailfish = swimmer('sailfish');
  expect(sailfish.encounter(0)).toBe('sail-slash');
  run(sailfish, 1.2);
  expect(sailfish.get(0)!.sail).toBe(1);
  run(sailfish, 1.7);
  expect(Math.abs(sailfish.get(0)!.gesture!.head)).toBeGreaterThan(.5);
});

test('a barracuda hangs still, then darts; an ordinary ray does not leap as a manta does', () => {
  const fish = swimmer('great-barracuda');
  expect(fish.encounter(0)).toBe('hang-dart');
  run(fish, 3);
  expect(fish.get(0)!.speed).toBeLessThan(.1);
  let quickest = 0;
  for (let i = 0; i < 60; i++) { run(fish, 1 / 30); quickest = Math.max(quickest, fish.get(0)!.pace); }
  expect(quickest).toBeGreaterThan(4);
  const ray = createMarineMotion([{ model: 'manta', speciesId: 'marbled-ray', lane: 0 }]);
  expect(ray.encounter(0)).toBe('snout-plough');
});

test('every small reef creature responds and returns to idle in both graphics modes', () => {
  // Run Three.js outside Jest, on the models the app ships. Hold the idle clock fixed so only the response can move the creature.
  execFileSync(process.execPath, ['--import', 'tsx', '--eval', `
    const { readFileSync } = require('node:fs');
    const { GLTFLoader } = require('three/examples/jsm/loaders/GLTFLoader.js');
    const { unpackMarine } = require('./src/lib/marine-pack.ts');
    const { buildBody } = require('./src/components/home/three/macro-bodies.ts');
    const { buildHome } = require('./src/components/home/three/macro-homes.ts');
    const { standardizeVertexColors } = require('./src/components/home/three/marine-colors.ts');
    const { prepareUnderwater } = require('./src/components/home/three/underwater-material.ts');
    const { MACRO_SPECIES } = require('./src/lib/macro-life.ts');
    (async () => {
      for (const [species, kind] of Object.entries(MACRO_SPECIES)) {
        const { scene } = await new GLTFLoader().parseAsync(unpackMarine(readFileSync('assets/baked/macro/' + species + '.bin')), '');
        standardizeVertexColors(scene);
        for (const lite of [false, true]) {
          const model = buildBody(kind, scene), { home, stir } = buildHome(kind, lite);
          const look = prepareUnderwater(model.body, undefined, lite, { bias: 0, seabed: .08 }, scene);
          function pose(response) {
            stir?.(13);
            model.animate(13, response);
            const data = [];
            for (const root of [model.body, home]) { root.updateMatrixWorld(true); root.traverse((part) => data.push(...part.matrixWorld.elements)); }
            if (!data.every(Number.isFinite)) throw Error(kind + ' has an invalid pose');
            return data;
          }
          const idle = pose(0), peak = pose(1), after = pose(0);
          if (!peak.some((v, i) => v !== idle[i])) throw Error(kind + ' did not react');
          if (after.some((v, i) => v !== idle[i])) throw Error(kind + ' did not settle');
          // And it moves by itself, gently.
          model.animate(14.2); model.body.updateMatrixWorld(true);
          const later = []; model.body.traverse((part) => later.push(...part.matrixWorld.elements));
          if (!later.some((v, i) => v !== idle[i])) throw Error(kind + ' holds still');
          look.dispose();
        }
      }
    })().catch((error) => { console.error(error); process.exit(1); });
  `], { stdio: 'pipe' });
});
