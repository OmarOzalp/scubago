import { describe, expect, it } from '@jest/globals';
import { createMarineMotion, type MarineMember } from '@/lib/marine-motion';
import type { MarineModel } from '@/lib/swimming';
import { createFocusBoard, createSteadySteps, FOCUS_MARGIN, screenShare } from '../three/island-focus';

describe('island focus', () => {
  it('the one island of a canvas is always in focus', () => {
    const board = createFocusBoard(), home = board.join();
    expect(home.focused).toBe(true);
    for (const share of [0, .2, 1, 0]) expect(board.judge(home, share)).toBe(true);
  });

  it('hands over while panning only once another island fills clearly more of the screen, never back and forth', () => {
    const board = createFocusBoard(), a = board.join(), b = board.join();
    board.judge(a, .6); board.judge(b, .1);
    expect([a.focused, b.focused]).toEqual([true, false]);
    // Panning from a to b: the shares cross at the middle; the focus moves a little after, and once.
    const holders: string[] = [];
    for (let x = 0; x <= 1.0001; x += .05) {
      board.judge(a, .6 * (1 - x) + .1 * x);
      board.judge(b, .1 * (1 - x) + .6 * x);
      holders.push(a.focused ? 'a' : 'b');
      expect(a.focused !== b.focused).toBe(true);
    }
    const switchAt = holders.indexOf('b');
    expect(switchAt).toBeGreaterThan(10);
    expect(holders.slice(switchAt).every((h) => h === 'b')).toBe(true);
    // At the switch b fills more than FOCUS_MARGIN times what a does.
    const x = switchAt * .05;
    expect((.1 * (1 - x) + .6 * x) / (.6 * (1 - x) + .1 * x)).toBeGreaterThan(FOCUS_MARGIN);
    // Panning back a little does not hand it back.
    board.judge(a, .32); board.judge(b, .3);
    expect(b.focused).toBe(true);
  });

  it('an island leaving hands the focus to the one that filled most of the screen', () => {
    const board = createFocusBoard(), a = board.join(), b = board.join(), c = board.join();
    board.judge(a, .5); board.judge(b, .1); board.judge(c, .3);
    board.leave(a);
    expect([b.focused, c.focused]).toEqual([false, true]);
  });

  it('a frame’s share of the screen, as an orthographic camera looking down the frame’s depth draws it', () => {
    // A camera whose view is two units each way: identity matrices, then a projection that halves.
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const projection = [.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const camera = { matrixWorldInverse: { elements: identity }, projectionMatrix: { elements: projection } } as never;
    // (x across, z up the screen here: the frame spans y on screen only through z's place in the view's rows, so a flat frame is a line)
    expect(screenShare(camera, { x: 0, y: 0, z: 0 }, 2, 2)).toBe(0);
    const tilted = [1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
    const looking = { matrixWorldInverse: { elements: tilted }, projectionMatrix: { elements: projection } } as never;
    expect(screenShare(looking, { x: 0, y: 0, z: 0 }, 2, 2)).toBeCloseTo(1);
    expect(screenShare(looking, { x: 0, y: 0, z: 0 }, 1, 1)).toBeCloseTo(.25);
    expect(screenShare(looking, { x: 3, y: 0, z: 0 }, 2, 2)).toBeCloseTo(.25);
    expect(screenShare(looking, { x: 9, y: 0, z: 0 }, 2, 2)).toBe(0);
  });
});

describe('steady steps: a change of cadence never moves what is drawn', () => {
  // Cruisers (no leaps or breaths at the surface, whose own jumps differ by cadence) and the tuna school.
  const MODELS: MarineModel[] = ['shark', 'manta', 'reef-fish', 'green-turtle'];
  const members: MarineMember[] = MODELS.map((model, lane) => ({ model, lane, group: 1 }));
  const rateFor = (cadence: number) => (cadence === 60 ? 60 : 30);
  type Point = { x: number; y: number; z: number };
  /** Drawn positions per animal and tuna, a frame at a time, from a little before `at`; the cadence changes to `to` at `at` if `switching`. */
  const run = (from: number, to: number, at: number, switching: boolean) => {
    const motion = createMarineMotion(members, 3, { shape: 'reef', seed: 3, school: true, cadence: from });
    const steps = createSteadySteps(motion), track = new Map<string, Point[]>(), rates: number[] = [];
    let t = 0, cadence = from, rate = rateFor(from);
    const put = (key: string, x: number, y: number, z: number) => { let list = track.get(key); if (!list) track.set(key, list = []); list.push({ x, y, z }); };
    while (t < at + .5) {
      if (t >= at && rate === rateFor(from) && cadence === from) { rate = rateFor(to); if (switching) cadence = to; }
      steps.step(1 / rate, true, cadence);
      t += 1 / rate;
      if (t < at - .15) continue;
      rates.push(rate);
      for (const s of motion.swimmers) { const p = motion.get(s.lane)!; put(`${s.model}`, p.x, p.y, p.z); }
      for (let i = 0; i < motion.school!.size; i++) put(`tuna${i}`, motion.school!.pose.x[i], motion.school!.pose.y[i], motion.school!.pose.z[i]);
    }
    expect(steps.cadence()).toBe(switching ? to : from);
    return { track, rates };
  };
  /** How much more a drawn position's frame-to-frame change changes than without the switch (the frame before scaled to this frame's interval). */
  const excess = (from: number, to: number, at: number) => {
    const A = run(from, to, at, true), B = run(from, to, at, false);
    const second = (p: Point[], i: number, rates: number[]) => {
      const s = rates[i - 1] / rates[i];
      return Math.hypot(p[i].x - p[i - 1].x - (p[i - 1].x - p[i - 2].x) * s, p[i].y - p[i - 1].y - (p[i - 1].y - p[i - 2].y) * s, p[i].z - p[i - 1].z - (p[i - 1].z - p[i - 2].z) * s);
    };
    let worst = 0;
    for (const [key, a] of A.track) {
      const b = B.track.get(key)!;
      for (let i = 2; i < Math.min(a.length, b.length); i++) worst = Math.max(worst, second(a, i, A.rates) - second(b, i, B.rates));
    }
    return worst;
  };

  it.each([[30, 60], [60, 30], [30, 20], [20, 30], [60, 20], [20, 60]])('from %i to %i steps a second, a finger landing or an island leaving focus: under .01 units', (from, to) => {
    for (const at of [4.1, 6.37]) expect(excess(from, to, at)).toBeLessThan(.01);
  });

  it('a still scene steps nothing, whatever the cadence asked', () => {
    const motion = createMarineMotion(members, 3, { shape: 'reef', seed: 3, school: true });
    const steps = createSteadySteps(motion);
    steps.step(1 / 30, false, 30);
    expect(motion.clock()).toBe(0);
  });
});
