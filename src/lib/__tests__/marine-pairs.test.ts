import { expect, test } from '@jest/globals';
import { explorerFrameZ } from '../explorer-view';
import { createMarineMotion, type MarineMotion } from '../marine-motion';

function swimmers(whale: number, dolphin: number, zen = true) {
  const m = createMarineMotion([
    { model: 'humpback-whale', lane: whale }, { model: 'bottlenose-dolphin', lane: dolphin },
  ], 4, { seed: .37, cadence: 30, frameZ: explorerFrameZ(4), focus: 0, moves: { only: [] }, leap: 0 });
  if (zen) m.watchPairs(true);
  return m;
}

function swim(m: MarineMotion, seconds: number) {
  for (let i = 0; i < seconds * 30; i++) m.step(1 / 30, true);
}

test('a populated island has spontaneous meetings with quiet intervals during regular swimming', () => {
  const m = createMarineMotion([
    { model: 'whale-shark', lane: 0 }, { model: 'reef-manta', lane: 1 },
    { model: 'bottlenose-dolphin', lane: 2 }, { model: 'humpback-whale', lane: 3 },
  ], 4, { seed: .37, cadence: 30, frameZ: explorerFrameZ(4), focus: 0 });
  m.watchPairs(true);
  let last = m.pair(), ended = -Infinity, longest = 0, began = 0, meetings = 0;
  for (let i = 0; i < 180 * 30; i++) {
    m.step(1 / 30, true);
    const pair = m.pair();
    if (pair && !last) {
      expect(i - ended).toBeGreaterThanOrEqual(24 * 30);
      began = i;
      meetings++;
    }
    if (pair) longest = Math.max(longest, i - began);
    if (!pair && last) ended = i;
    last = pair;
  }
  expect(meetings).toBeGreaterThanOrEqual(2);
  expect(longest).toBeGreaterThan(4 * 30);
});

test('a dolphin catches up and travels beside a whale, then leaves the pair on its own clock', () => {
  const m = swimmers(1, 3), passive = swimmers(1, 3, false);
  swim(m, 65);
  swim(passive, 65);
  expect(m.pair()).toEqual({ first: 1, second: 3, kind: 'escort' });
  expect(passive.pair()).toBeNull();
  expect(m.get(3)!.speed).toBeGreaterThan(passive.get(3)!.speed + .035);
  const gap = () => Math.hypot(m.get(1)!.x - m.get(3)!.x, m.get(1)!.z - m.get(3)!.z);
  const before = gap();
  swim(m, 4);
  expect(gap()).toBeLessThan(before - .35);
  expect(Math.cos(m.get(1)!.heading - m.get(3)!.heading)).toBeGreaterThan(.8);
  swim(m, 6);
  expect(m.pair()).toBeNull();
});

test('at a crossing the lower swimmer yields and the pair separate in depth', () => {
  const m = swimmers(0, 2), passive = swimmers(0, 2, false);
  swim(m, 22);
  swim(passive, 22);
  expect(m.pair()).toEqual({ first: 2, second: 0, kind: 'crossing' });
  expect(m.get(0)!.speed).toBeLessThan(passive.get(0)!.speed - .04);
  expect(m.get(0)!.y).toBeLessThan(passive.get(0)!.y - .06);
  const pair = m.pair();
  for (let i = 0; i < 300; i++) m.step(1 / 30, false);
  expect(m.pair()).toBe(pair);
  m.watchPairs(false);
  expect(m.pair()).toBeNull();
});

test('a selection or a new occupant of a lane cannot inherit a meeting', () => {
  const m = swimmers(0, 2);
  m.watchPairs(true, 'humpback-whale');
  swim(m, 22);
  expect(m.pair()).toBeNull();
  const second = swimmers(0, 2);
  swim(second, 22);
  expect(second.pair()).not.toBeNull();
  second.remove(0);
  second.add({ model: 'green-turtle', lane: 0 }, { instant: true });
  expect(second.pair()).toBeNull();
});
