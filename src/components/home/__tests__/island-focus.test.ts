import { describe, expect, it } from '@jest/globals';
import { createMarineMotion, type MarineMember, type MarineMotion } from '@/lib/marine-motion';
import { JS_LEVELS, LEAP_CADENCE, swimCadence, type JsLevel } from '@/lib/quality-governor';
import type { MarineModel } from '@/lib/swimming';
import { flatSeabed } from '@/test-support/flat-seabed';
import { createFocusBoard, createSteadySteps, FOCUS_MARGIN, leaping, screenShare } from '../three/island-focus';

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
  type Point = { x: number; y: number; z: number };
  /**
   * A change of cadence as an island's rule makes it (quality-governor.ts `swimCadence`) at a moment `at`: before and after it, whether a finger
   * is down (the canvas then draws at every refresh, 60 frames a second, and otherwise 30) and whether the island is in focus, on a JS level.
   */
  type Change = { from: number; to: number; what: string; level: JsLevel; quick: [boolean, boolean]; focused: [boolean, boolean] };
  const CHANGES: Change[] = [
    { from: 30, to: 60, what: 'a finger landing', level: JS_LEVELS[0], quick: [false, true], focused: [true, true] },
    { from: 60, to: 30, what: 'a finger lifting', level: JS_LEVELS[0], quick: [true, false], focused: [true, true] },
    { from: 30, to: 20, what: 'an island leaving focus', level: JS_LEVELS[1], quick: [false, false], focused: [true, false] },
    { from: 20, to: 30, what: 'an island coming into focus', level: JS_LEVELS[1], quick: [false, false], focused: [false, true] },
    { from: 60, to: 20, what: 'an island leaving focus under a finger', level: JS_LEVELS[1], quick: [true, true], focused: [true, false] },
    { from: 20, to: 60, what: 'an island coming into focus under a finger', level: JS_LEVELS[1], quick: [true, true], focused: [false, true] },
  ];
  /** How long (s) before `at` the control at the new cadence has had it: its own change is over before the one measured begins. */
  const LEAD = .6;
  type Run = { track: Map<string, Point[]>; rates: number[]; busy: boolean[]; cadences: number[]; leaps: boolean[] };
  /**
   * Drawn positions per animal and tuna, a frame at a time, from a little before `at` until `until`. `switch`: the cadence is the island's rule
   * (with its leaps); the controls step at a steady cadence, whatever leaps: `from`, the one before `at` throughout, and `to`, the one after it
   * from LEAD before `at`. All three draw at the same frame rate, frame for frame.
   */
  const run = (make: (cadence: number) => MarineMotion, change: Change, at: number, until: number, as: 'switch' | 'from' | 'to'): Run => {
    const motion = make(change.from), steps = createSteadySteps(motion);
    const result: Run = { track: new Map(), rates: [], busy: [], cadences: [], leaps: [] };
    const put = (key: string, x: number, y: number, z: number) => { let list = result.track.get(key); if (!list) result.track.set(key, list = []); list.push({ x, y, z }); };
    for (let t = 0; t < until;) {
      const after = t >= at ? 1 : 0, rate = change.quick[after] ? 60 : 30, leap = leaping(motion);
      const cadence = as === 'switch' ? swimCadence(change.level, 30, change.quick[after], change.focused[after], leap)
        : as === 'to' && t >= at - LEAD ? change.to : change.from;
      steps.step(1 / rate, true, cadence);
      t += 1 / rate;
      if (t < at - .15) continue;
      result.rates.push(rate); result.busy.push(!steps.settled()); result.cadences.push(steps.cadence()); result.leaps.push(leap);
      for (const s of motion.swimmers) { const p = motion.get(s.lane)!; put(`${s.model}:${s.lane}`, p.x, p.y, p.z); }
      if (motion.school) for (let i = 0; i < motion.school.size; i++) put(`tuna${i}`, motion.school.pose.x[i], motion.school.pose.y[i], motion.school.pose.z[i]);
    }
    // (its mirror of the motion's step is never lost: otherwise every change would be made at once, with a jump)
    expect(steps.mirrored()).toBe(true);
    return result;
  };
  /** A drawn position's change of frame-to-frame change (the change before scaled to this frame's interval). */
  const second = (p: Point[], i: number, rates: number[]) => {
    const s = rates[i - 1] / rates[i];
    return Math.hypot(p[i].x - p[i - 1].x - (p[i - 1].x - p[i - 2].x) * s, p[i].y - p[i - 1].y - (p[i - 1].y - p[i - 2].y) * s, p[i].z - p[i - 1].z - (p[i - 1].z - p[i - 2].z) * s);
  };
  /**
   * Over the frames of each change of cadence the switching run makes (from the frame it is asked until two frames after the new cadence has
   * settled: what the change itself can move), how much more a drawn position's second difference is than the larger of the two controls' (the
   * old cadence's own and the new one's); the worst of all, and how many frames were judged. Outside those frames the two cadences' own
   * swimming drifts apart, which is not the change's doing.
   */
  const excess = (make: (cadence: number) => MarineMotion, change: Change, at: number, until: number) => {
    const A = run(make, change, at, until, 'switch'), from = run(make, change, at, until, 'from'), to = run(make, change, at, until, 'to');
    let worst = 0, judged = 0;
    for (let i = 3; i < A.rates.length; i++) {
      if (!(A.busy[i] || A.busy[i - 1] || A.busy[i - 2] || A.busy[i - 3])) continue;
      judged++;
      for (const [key, a] of A.track) {
        const control = Math.max(second(from.track.get(key)!, i, from.rates), second(to.track.get(key)!, i, to.rates));
        worst = Math.max(worst, second(a, i, A.rates) - control);
      }
    }
    return { worst, judged, A };
  };

  it.each(CHANGES)('$what ($from to $to steps a second) never moves a drawn pose more than .01 units', (change) => {
    // (the rule makes exactly this change)
    expect(swimCadence(change.level, 30, change.quick[0], change.focused[0])).toBe(change.from);
    expect(swimCadence(change.level, 30, change.quick[1], change.focused[1])).toBe(change.to);
    // Cruisers, a dolphin that comes up to breathe, and the tuna school, round the reef.
    const MODELS: MarineModel[] = ['shark', 'manta', 'reef-fish', 'green-turtle', 'bottlenose-dolphin'];
    const members: MarineMember[] = MODELS.map((model, lane) => ({ model, lane, group: 1 }));
    const reef = (cadence: number) => createMarineMotion(members, 3, { shape: 'reef', seed: 3, school: true, cadence });
    for (const at of [4.1, 6.37]) {
      const { worst, judged, A } = excess(reef, change, at, at + .6);
      expect(judged).toBeGreaterThan(2);
      expect(worst).toBeLessThan(.01);
      expect(A.cadences.at(-1)).toBe(change.to);
    }
  });

  // A dolphin's leap (every breath with room for one a leap, over a flat deep seabed, as breach.test.ts has it): its run-up begins at about
  // 2.1 s, it leaves the water at about 3.7 s, plunges back in about 1.05 s later and swims back down to its depth over 2.8 s. (Lane 0: since
  // breaths keep time with the dive cycle, lane 7's first comes at 12 s; the moments below moved with the leap, 1.2 s later than before.)
  const leaper = (cadence: number) => createMarineMotion([{ model: 'bottlenose-dolphin', lane: 0, group: 1 }], 3, { seed: 7, leap: 1, seabed: flatSeabed(3), cadence });

  it.each(CHANGES)('$what in the run-up, the flight or the plunge of a leap never moves a drawn pose more than .01 units', (change) => {
    let leapt = false;
    for (const at of [3.4, 4.1, 4.9]) {
      const { worst, A } = excess(leaper, change, at, at + 3.5);
      leapt ||= A.leaps.some(Boolean);
      expect(worst).toBeLessThan(.01);
      expect(A.cadences.at(-1)).toBe(change.to);
    }
    expect(leapt).toBe(true);
  });

  it('an island off focus steps 30 times a second through a leap of one of its animals, and 20 again once it is over', () => {
    const [leaving] = CHANGES.filter((change) => change.to === 20 && !change.quick[1]);
    for (const at of [3.4, 4.1]) {
      const { A } = excess(leaper, leaving, at, at + 3.5);
      // From .2 s after the leap leaves the water (a change waits for a step, then takes two) until it is over: 30.
      const held = A.leaps.map((leap, i) => leap && A.leaps.slice(Math.max(0, i - 6), i).every(Boolean));
      expect(held.some(Boolean)).toBe(true);
      held.forEach((leap, i) => { if (leap) expect(A.cadences[i]).toBe(LEAP_CADENCE); });
      expect(A.cadences.at(-1)).toBe(20);
    }
  });

  it('a still scene steps nothing, whatever the cadence asked', () => {
    const motion = createMarineMotion([{ model: 'shark', lane: 0, group: 1 }], 3, { shape: 'reef', seed: 3, school: true });
    const steps = createSteadySteps(motion);
    steps.step(1 / 30, false, 30);
    expect(motion.clock()).toBe(0);
  });
});
