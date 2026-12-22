import { expect, test } from '@jest/globals';
import { ambientShoal, AMBIENT } from '../ambient-life';
import { explorerFrameZ } from '../explorer-view';
import { createMarineMotion, type MarineMotion } from '../marine-motion';
import { createPursuits } from '../marine-pursuits';
import { createSeabed } from '../seabed';
import type { MarineModel } from '../swimming';

function ocean(models: MarineModel[], level = 1, pursuits = true) {
  const shape = models.includes('harbor-seal') ? 'kelp' : 'reef';
  return createMarineMotion(models.map((model, lane) => ({ model, lane, group: model.endsWith('dolphin') ? 3 : 1 })),
    level, { shape, pursuits, seed: .37, cadence: 30, frameZ: explorerFrameZ(level), focus: 0 });
}

/** Swims for `seconds`, or until `check` says it has seen enough. */
function swim(m: MarineMotion, seconds: number, check?: () => boolean | void) {
  for (let i = 0; i < seconds * 30; i++) { m.step(1 / 30, true); if (check?.()) return; }
}

test('the shark closes, the seal evades at a different depth and both survive', () => {
  const m = ocean(['great-white-shark', 'harbor-seal']);
  m.watchPairs(true);
  let shark = 0, seal = 0, closest = Infinity, depth = 0, started = false;
  swim(m, 25, () => {
    if (m.pursuit()?.kind !== 'ambush') return;
    if (!started) {
      const before = m.pursuit()!.age;
      m.step(.05, false);
      expect(m.pursuit()!.age).toBe(before);
      started = true;
    }
    const a = m.get(0)!, b = m.get(1)!;
    shark = Math.max(shark, a.speed);
    seal = Math.max(seal, b.speed);
    const gap = Math.hypot(a.x - b.x, a.z - b.z);
    if (gap < closest) { closest = gap; depth = Math.abs(a.y - b.y); }
  });
  expect(shark).toBeGreaterThan(.84);
  expect(seal).toBeGreaterThan(.6);
  expect(closest).toBeLessThan(.85);
  expect(depth).toBeGreaterThan(.3);
  expect(m.pursuit()).toBeNull();
  expect(m.swimmers).toHaveLength(2);
});

test.each([
  ['bottlenose-dolphin', 'herd'], ['common-dolphin', 'herd'], ['spinner-dolphin', 'herd'], ['sailfish', 'dash'],
] as const)('%s chases a visible shoal that splits and recovers', (hunter, kind) => {
  const m = ocean([hunter], 4);
  const shoal = ambientShoal('island', 4, AMBIENT.home.fish);
  let peak = 0, split = 0, ended = false;
  // (until one has run its course: a hunter that has to come up for air, or go down, gives a chase up half way)
  swim(m, 480, () => {
    const p = m.pursuit();
    if (p?.kind !== kind) { ended = split > .65; return ended; }
    if (!peak) expect(shoal.fish.some(f => shoal.clouds[f.cloud].x === p.bait?.x && shoal.clouds[f.cloud].z === p.bait.z)).toBe(true);
    peak = Math.max(peak, m.get(0)!.speed);
    split = Math.max(split, p.split);
  });
  expect(peak).toBeGreaterThan(.67);
  expect(split).toBeGreaterThan(.65);
  expect(ended).toBe(true);
});

test('the visiting marlin rises over clear water, scatters fish, and leaves no resident', () => {
  const m = ocean(['bottlenose-dolphin'], 4), bed = createSeabed(4, 'reef');
  let seen = 0, split = 0, distance = 0, lastZ = 0;
  // (its visit waits for a quiet moment, no one making a move: until one has come and gone)
  swim(m, 480, () => {
    const p = m.pursuit(), v = p?.visitor;
    if (!p || !v) return split > 0;
    if (seen++) distance += Math.abs(v.z - lastZ);
    lastZ = v.z;
    expect(v.y - bed.floor(v.x, v.z)).toBeGreaterThan(.3);
    split = Math.max(split, p.split);
  });
  expect(distance).toBeGreaterThan(5);
  expect(split).toBeGreaterThan(.8);
  expect(m.pursuit()?.visitor).toBeFalsy();
  expect(m.swimmers.every(s => s.model === 'bottlenose-dolphin')).toBe(true);
});

test('a tap, a departure or a change of island level releases the chase', () => {
  for (const interrupt of [(m: MarineMotion) => m.encounter(0), (m: MarineMotion) => m.remove(1), (m: MarineMotion) => m.setLevel(2)]) {
    const m = ocean(['great-white-shark', 'harbor-seal']);
    swim(m, 11);
    expect(m.pursuit()?.kind).toBe('ambush');
    interrupt(m);
    expect(m.pursuit()).toBeNull();
  }
});

test('the marlin clears the islets at every level and skips a blocked route', () => {
  const resident = { model: 'reef-manta' as const, x: -4, z: 0, heading: 0, speed: .35, worldY: -1, base: { halfLength: 1 } };
  for (let level = 1; level <= 6; level++) {
    const bed = createSeabed(level, 'reef'), events = createPursuits('reef', level, .3);
    events.step(41, [resident], () => true, { ...bed, floor: () => 0 }, false);
    expect(events.current()).toBeNull();
    let clearance = Infinity;
    for (let frame = 0; frame < 216; frame++) {
      events.step(42 + frame / 30, [resident], () => true, bed, false);
      const v = events.current()!.visitor!;
      for (let k = -4; k <= 4; k++) {
        const floor = bed.floor(v.x + .24 * k * Math.sin(v.heading), v.z + .24 * k * Math.cos(v.heading));
        clearance = Math.min(clearance, v.y - floor);
      }
    }
    expect(clearance).toBeGreaterThan(.3);
  }
});
