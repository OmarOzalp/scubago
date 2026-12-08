import { describe, expect, test } from '@jest/globals';
import { DIVE_CYCLE, DIVE_DEPTH, diveIndex, laneOffset, PASS, sampleDive, SOUND, soundingCycle, SWIM_LEVEL } from '../ocean-depth';

// The dive cycle was rewritten for the cast to stay on stage (plan item steady-cast): an 80 s cycle, most of it up in the water, lanes an
// exact eighth of the cycle apart, deep passes that stay in sight for everyone, and a sound-out out of sight on every second cycle only
// for sounders. (The old tests pinned a 38 s cycle with every animal fading out of sight on each dive.)

/** Samples every `step` seconds over `seconds` (600 s at .25 s by default). */
const times = (seconds = 600, step = .25) => Array.from({ length: Math.round(seconds / step) + 1 }, (_, i) => i * step);

test('lanes 0 to 7 go down an exact eighth of the cycle apart, each new lane in the middle of the widest gap', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 7].map(laneOffset)).toEqual([0, .5, .25, .75, .125, .625, .375, .875]);
  const sorted = [0, 1, 2, 3, 4, 5, 6, 7].map(laneOffset).sort((a, b) => a - b);
  sorted.forEach((offset, i) => expect(offset).toBeCloseTo(i / 8, 12));
  // (and the first four a quarter apart, the first two a half)
  expect([0, 1, 2, 3].map(laneOffset).sort((a, b) => a - b)).toEqual([0, .25, .5, .75]);
});

test('each animal stays up in the water for most of its cycle, then passes deep below and comes back, on a continuous loop', () => {
  for (let lane = 0; lane < 8; lane++) {
    const cycle = times(DIVE_CYCLE, .1).map((t) => sampleDive(t, lane, 8));
    expect(cycle.some((p) => p.depth === 0 && p.opacity === 1)).toBe(true);
    // A deep pass: down to PASS.depth of a dive, still drawn, nothing faded.
    expect(Math.max(...cycle.map((p) => p.depth))).toBeCloseTo(PASS.depth, 6);
    expect(cycle.every((p) => p.visible && p.fade === 0 && !p.sound && p.opacity >= PASS.opacity - 1e-9)).toBe(true);
    expect(cycle.every((p) => p.y <= SWIM_LEVEL && p.y >= SWIM_LEVEL - PASS.depth * DIVE_DEPTH - 1e-9)).toBe(true);
    expect(sampleDive(DIVE_CYCLE, lane, 8).y).toBeCloseTo(sampleDive(0, lane, 8).y, 9);
    for (let i = 1; i < cycle.length; i++) expect(Math.abs(cycle[i].depth - cycle[i - 1].depth)).toBeLessThan(.02);
    // Most of it up in the water: .65 of the cycle with eight species, .8 with two.
    const up = (population: number) => times(DIVE_CYCLE, .1).filter((t) => sampleDive(t, lane, population).depth === 0).length / (DIVE_CYCLE * 10 + 1);
    expect(up(8)).toBeCloseTo(.65, 2);
    expect(up(2)).toBeCloseTo(.8, 2);
  }
});

test('a sounder sounds out on every second cycle: all the way down, out of sight, at the same place in the cycle however crowded', () => {
  for (let lane = 0; lane < 8; lane++) {
    const outs = new Set<number>();
    for (const t of times(4 * DIVE_CYCLE, .1)) {
      const p = sampleDive(t, lane, 5, true);
      if (p.sound) outs.add(diveIndex(t, lane));
      if (!p.sound) expect(p.opacity).toBeGreaterThanOrEqual(PASS.opacity - 1e-9);
      // It fades by how deep it is; the renderer hides it at the bottom.
      if (p.sound) expect(p.fade).toBe(p.depth);
      expect(p.visible).toBe(p.depth < .995 || !p.sound);
    }
    expect([...outs].every((index) => soundingCycle(index, lane))).toBe(true);
    const order = [...outs].sort((a, b) => a - b);
    expect(order.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < order.length; i++) expect(order[i] - order[i - 1]).toBe(2);
  }
  // Its deepest: a whole dive down; out of sight, and back up within SOUND.seconds: as long as SOUND.seconds says, which marine-motion.ts
  // keeps two groups' sound-outs apart by.
  const deep = times(2 * DIVE_CYCLE, .1).map((t) => sampleDive(t, 0, 1, true));
  expect(Math.min(...deep.map((p) => p.y))).toBe(SWIM_LEVEL - DIVE_DEPTH);
  expect(deep.some((p) => !p.visible && p.opacity === 0)).toBe(true);
  const under = deep.filter((p) => p.sound && p.depth > 0).length / 10;
  expect(under).toBeLessThanOrEqual(SOUND.seconds + .1);
  expect(under).toBeGreaterThanOrEqual(SOUND.seconds - .2);
  // The same sound-out with two species on the island or eight: it starts SOUND.start of the way through the cycle.
  for (const t of times(2 * DIVE_CYCLE, .5)) expect(sampleDive(t, 3, 2, true).depth === sampleDive(t, 3, 8, true).depth || !sampleDive(t, 3, 8, true).sound).toBe(true);
});

test('the rise is distinct from the descent and ends fully up in the water', () => {
  // Lane 0 sounds out on cycle 0, from SOUND.start of the way through it.
  const begin = SOUND.start * DIVE_CYCLE;
  const descending = sampleDive(begin + 2, 0, 2, true), rising = sampleDive(DIVE_CYCLE - 2, 0, 2, true);
  expect(descending.depth).toBeGreaterThan(0);
  expect(descending.surfacing).toBe(false);
  expect(rising.depth).toBeGreaterThan(0);
  expect(rising.surfacing).toBe(true);
  expect(sampleDive(DIVE_CYCLE, 0, 2, true).depth).toBe(0);
});

describe.each([2, 3, 4, 5, 6, 7, 8])('%i lanes on the island, ten minutes', (count) => {
  const lanes = Array.from({ length: count }, (_, lane) => lane);
  test('every non-sounder stays in sight: never fainter than PASS.opacity', () => {
    for (const t of times()) for (const lane of lanes) expect(sampleDive(t, lane, count).opacity).toBeGreaterThanOrEqual(PASS.opacity - 1e-9);
  });
  test('all of them sounders: at most one out of sight at a time, and no two coming back into sight within 4 s of each other', () => {
    const was = lanes.map(() => 1), back: number[] = [];
    for (const t of times()) {
      const now = lanes.map((lane) => sampleDive(t, lane, count, true).opacity);
      expect(now.filter((o) => o < .5).length).toBeLessThanOrEqual(1);
      now.forEach((o, i) => { if (was[i] < .5 && o >= .5) back.push(t); was[i] = o; });
    }
    back.sort((a, b) => a - b);
    for (let i = 1; i < back.length; i++) expect(back[i] - back[i - 1]).toBeGreaterThanOrEqual(4);
  });
  test('as a species joins or leaves (the motion eases the number over CROWD_EASE), no animal\'s opacity jumps', () => {
    // (marine-motion.ts eases the population toward the number of species at 1/20 per second; here, one joins at 100 s and leaves at 400 s)
    let population = count;
    const was = lanes.map((lane) => sampleDive(0, lane, population, lane % 2 === 0).opacity);
    for (let t = .1; t <= 600; t += .1) {
      const target = t >= 100 && t < 400 ? count + 1 : count;
      population += (target - population) * (1 - Math.exp(-.1 / 20));
      lanes.forEach((lane, i) => {
        const o = sampleDive(t, lane, population, lane % 2 === 0).opacity;
        expect(Math.abs(o - was[i])).toBeLessThan(.05);
        was[i] = o;
      });
    }
  });
});
