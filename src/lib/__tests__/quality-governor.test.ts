import { describe, expect, it } from '@jest/globals';
import { createGovernor, GOVERNOR_LEVELS, JS_LEVELS, LEAP_CADENCE, REST_CADENCE, REST_RATES, swimCadence } from '../quality-governor';

/** Feed `seconds` of frames at `fps` asked, each `ms` apart, with every `missEvery`-th frame late (0: none). */
const feed = (g: ReturnType<typeof createGovernor>, seconds: number, fps: number, ms: number, missEvery = 0, lateMs = 3 * ms) => {
  let t = 0, i = 0;
  while (t < seconds * 1000) {
    const late = missEvery > 0 && i % missEvery === 0;
    const d = late ? lateMs : ms;
    g.frame(d, fps); t += d; i++;
  }
};

/**
 * A phone a little over its budget: every third frame of a 30 fps scene 100 ms late (a third of the frames miss: a bad window, but not twice
 * the share that makes one bad), its JavaScript `jsMs` a frame and its wait on the GL thread `glMs`.
 */
const over = (g: ReturnType<typeof createGovernor>, seconds: number, jsMs = 0, glMs = -1) => {
  let t = 0, i = 0;
  while (t < seconds * 1000) { const d = i++ % 3 === 0 ? 100 : 33.4; g.frame(d, 30, jsMs, glMs); t += d; }
};

describe('quality governor', () => {
  it('stays at full quality while the phone keeps up', () => {
    const g = createGovernor();
    feed(g, 60, 30, 33.4);
    expect(g.level()).toBe(0);
    expect(g.changes()).toEqual([]);
  });

  it('steps down after two bad windows in a row, not after one', () => {
    const g = createGovernor();
    over(g, 2.05); // one bad window
    expect(g.level()).toBe(0);
    feed(g, 2.1, 30, 33.4); // a good one breaks the run
    over(g, 2.1);
    expect(g.level()).toBe(0);
    over(g, 2.1);
    expect(g.level()).toBe(1);
    expect(g.current()).toBe(GOVERNOR_LEVELS[1]);
  });

  it('goes on down while it keeps missing, and never past the last level', () => {
    const g = createGovernor();
    feed(g, 60, 30, 70);
    expect(g.level()).toBe(GOVERNOR_LEVELS.length - 1);
  });

  it('steps back up only after a long run of headroom', () => {
    const g = createGovernor();
    over(g, 4.2);
    expect(g.level()).toBe(1);
    feed(g, 8, 30, 33.4);
    expect(g.level()).toBe(1);
    feed(g, 4, 30, 33.4);
    expect(g.level()).toBe(0);
  });

  it('does not flap: a step up soon undone makes the next step up wait twice as long', () => {
    const g = createGovernor();
    // A phone that misses at full quality and keeps up one level down.
    const cycle = () => { if (g.level() === 0) over(g, 2); else feed(g, 2, 30, 33.4); };
    for (let i = 0; i < 120; i++) cycle(); // four minutes
    const changes = g.changes();
    // Each flap doubles the wait, so in four minutes it went up only a few times.
    expect(changes.filter((c) => c.to < c.from).length).toBeLessThanOrEqual(4);
    expect(g.upAfter()).toBeGreaterThanOrEqual(20);
  });

  it('ignores stalls and anything while held', () => {
    const g = createGovernor();
    for (let i = 0; i < 100; i++) g.frame(400, 30); // build steps, compiles
    expect(g.level()).toBe(0);
    g.hold(true);
    feed(g, 30, 30, 70);
    expect(g.level()).toBe(0);
    g.hold(false);
    over(g, 4.2);
    expect(g.level()).toBe(1);
  });

  it('judges against the rate asked: 20 ms frames are fine at 30 a second and late at 60', () => {
    const at30 = createGovernor(), at60 = createGovernor(), only60 = createGovernor({ restRates: [60] });
    feed(at30, 10, 30, 26);
    feed(at60, 10, 60, 26);
    feed(only60, 10, 60, 26);
    expect(at30.describe()).toBe('full');
    expect(at60.restLevel()).toBe(1);
    expect(only60.level()).toBeGreaterThan(0);
  });

  it('tells listeners when the level changes', () => {
    const g = createGovernor(), seen: number[] = [];
    const stop = g.subscribe(() => seen.push(g.level()));
    over(g, 4.2);
    stop();
    over(g, 4.2);
    expect(seen).toEqual([1]);
  });
});

describe('quality governor: the resolution ladder', () => {
  it('from the look as designed: a little resolution with the caustics kept, then the caustics, then more resolution', () => {
    expect(GOVERNOR_LEVELS.map((l) => [l.dpr, l.caustics])).toEqual([[2, true], [1.75, true], [1.75, false], [1.5, false], [1.25, false]]);
  });

  it('a phone a little over its GPU budget keeps the caustics through its first step down in resolution', () => {
    const g = createGovernor();
    over(g, 4.2, 6);
    expect(g.level()).toBe(1);
    expect(g.current()).toMatchObject({ dpr: 1.75, caustics: true });
    over(g, 4.2, 6);
    expect(g.current()).toMatchObject({ dpr: 1.75, caustics: false });
  });

  it('a window at least twice over the threshold takes two rungs at once, and a step up undoes one at a time', () => {
    const g = createGovernor();
    feed(g, 4.2, 30, 70); // every frame late
    expect(g.level()).toBe(2);
    expect(g.changes()).toEqual([expect.objectContaining({ ladder: 'gpu', from: 0, to: 2 })]);
    feed(g, 12, 30, 33.4);
    expect(g.level()).toBe(1);
    feed(g, 12, 30, 33.4);
    expect(g.level()).toBe(0);
  });

  it('a phone far over its budget settles no slower than on the old four-rung ladder (three steps, 12 s)', () => {
    const g = createGovernor();
    feed(g, 8.5, 30, 70);
    expect(g.level()).toBe(GOVERNOR_LEVELS.length - 1);
  });

  it('with no GL-thread wait and a low JS share, the old GPU behaviour is reproduced: the same steps at the same times', () => {
    // The change log of the governor before the caustics rung (fb227db) for the same frames: a phone a little over, headroom, over again.
    const BEFORE = ['gpu 0->1 @4003', 'gpu 1->2 @8006', 'gpu 2->3 @12010', 'gpu 3->2 @24031', 'gpu 2->1 @34051', 'gpu 1->2 @42129', 'gpu 2->1 @64171',
      'gpu 1->0 @84211', 'gpu 0->1 @108320', 'gpu 1->2 @112324', 'gpu 2->1 @134367', 'gpu 1->0 @154407'];
    const OLD_LADDER = [{ name: 'full', dpr: 2, caustics: true }, { name: 'dpr 1.75', dpr: 1.75, caustics: false }, { name: 'dpr 1.5', dpr: 1.5, caustics: false }, { name: 'dpr 1.25', dpr: 1.25, caustics: false }];
    const scenario = (g: ReturnType<typeof createGovernor>) => {
      over(g, 14, 6); feed(g, 24, 30, 33.4); over(g, 6, 6); feed(g, 60, 30, 33.4); over(g, 9, 6); feed(g, 100, 30, 33.4);
      return g.changes().map((c) => `${c.ladder} ${c.from}->${c.to} @${Math.round(c.at)}`);
    };
    expect(scenario(createGovernor({ levels: OLD_LADDER }))).toEqual(BEFORE);
    // The new ladder steps at the same times; only what each rung gives up differs.
    expect(scenario(createGovernor())).toEqual(BEFORE);
  });
});

/** `seconds` of frames `ms` apart whose JavaScript took `jsMs` each. */
const feedJs = (g: ReturnType<typeof createGovernor>, seconds: number, fps: number, ms: number, jsMs: number) => {
  for (let t = 0; t < seconds * 1000; t += ms) g.frame(ms, fps, jsMs);
};

describe('quality governor: how often the scene draws at rest', () => {
  /** The frames a phone that can draw one every `ms` gives a scene at rest, at whatever rate the governor asks. */
  const rest = (g: ReturnType<typeof createGovernor>, seconds: number, ms: number, jsMs = 4) => {
    for (let t = 0; t < seconds * 1000;) { const d = Math.max(1000 / g.restRate(), ms); g.frame(d, g.restRate(), jsMs); t += d; }
  };

  it('60 a second as designed, and 30 on a phone that cannot hold it, before anything else is given up', () => {
    expect(REST_RATES).toEqual([60, 30]);
    const fast = createGovernor(), slow = createGovernor();
    rest(fast, 60, 12);
    expect(fast.describe()).toBe('full');
    rest(slow, 60, 28);
    expect(slow.restRate()).toBe(30);
    // Within a few seconds, with every pixel and every step of the swimming kept.
    expect(slow.changes()[0]).toMatchObject({ ladder: 'rest', from: 0, to: 1 });
    expect(slow.changes()[0].at).toBeLessThan(5000);
    expect([slow.level(), slow.jsLevel()]).toEqual([0, 0]);
    expect(slow.describe()).toBe('30 a second at rest');
  });

  it('a phone that cannot hold 30 either goes on down the ladders, and comes back up them before it tries 60 again', () => {
    const g = createGovernor();
    rest(g, 14, 60);
    expect(g.restRate()).toBe(30);
    expect(g.level()).toBeGreaterThan(0);
    const lowest = g.level();
    rest(g, 14, 10);
    expect(g.level()).toBeLessThan(lowest);
    expect(g.restRate()).toBe(30);
    rest(g, 240, 10);
    expect(g.describe()).toBe('full');
  });

  it('tries 60 again seldom, and more and more seldom each time it fails', () => {
    const g = createGovernor(), tries: number[] = [];
    g.subscribe(() => { if (g.restLevel() === 0) tries.push(g.changes().at(-1)!.at); });
    rest(g, 600, 28);
    expect(g.restRate()).toBe(30);
    expect(tries.length).toBeGreaterThan(0);
    expect(tries.length).toBeLessThan(6);
    expect(tries[0]).toBeGreaterThan(30000);
    for (let i = 2; i < tries.length; i++) expect(tries[i] - tries[i - 1]).toBeGreaterThan(tries[i - 1] - tries[i - 2]);
  });

  it('does not try 60 where the JavaScript alone would not fit in it', () => {
    const g = createGovernor();
    rest(g, 10, 28, 14);
    expect(g.restRate()).toBe(30);
    rest(g, 300, 10, 14);
    expect(g.restRate()).toBe(30);
  });

  it('starts where another canvas of the visit left off, and can come back from there', () => {
    const g = createGovernor({ startRest: 1 });
    expect(g.restRate()).toBe(30);
    rest(g, 60, 10);
    expect(g.restRate()).toBe(60);
  });
});

describe('quality governor: the JavaScript ladder', () => {
  it('late frames whose JavaScript took most of the frame shed the cheapest unseen work first, never the resolution', () => {
    const g = createGovernor();
    feedJs(g, 4.2, 30, 60, 45);
    expect(g.jsLevel()).toBe(1);
    expect(g.level()).toBe(0);
    expect(g.describe()).toBe('islands off focus at 20 steps');
    feedJs(g, 4.2, 30, 60, 45);
    expect(g.describe()).toBe('swimming at 30 steps');
    feedJs(g, 4.2, 30, 60, 45);
    expect(g.jsCurrent().touchFps).toBe(30);
    expect(g.describe()).toBe('steady 30 fps');
    expect(g.level()).toBe(0);
  });

  it('the rungs in order: islands off focus at 20 steps, then the swimming at 30 under a finger too, then a steady 30 fps under a finger', () => {
    expect(JS_LEVELS.map((l) => [l.offFocus, l.quick, l.touchFps])).toEqual([[0, 60, 60], [20, 60, 60], [20, 30, 60], [20, 30, 30]]);
    // Each rung sheds something the one before kept, and gives nothing back.
    for (let i = 1; i < JS_LEVELS.length; i++) {
      const [was, is] = [JS_LEVELS[i - 1], JS_LEVELS[i]];
      expect((is.offFocus || 60) <= (was.offFocus || 60) && is.quick <= was.quick && is.touchFps <= was.touchFps).toBe(true);
      expect((is.offFocus || 60) < (was.offFocus || 60) || is.quick < was.quick || is.touchFps < was.touchFps).toBe(true);
    }
  });

  it('the swimming steps 30 times a second at rest, however often the picture is drawn, and 60 under a finger or easing', () => {
    const designed = JS_LEVELS[0];
    expect(swimCadence(designed, 30, false, true)).toBe(30);
    expect(swimCadence(designed, 30, true, true)).toBe(60);
    expect(swimCadence(designed, 60, false, true)).toBe(REST_CADENCE);
    expect(swimCadence(designed, 60, true, true)).toBe(60);
    expect(swimCadence(designed, 20, false, true)).toBe(20);
    // As designed, an island off focus steps as the one in focus.
    expect(swimCadence(designed, 30, false, false)).toBe(30);
    expect(swimCadence(designed, 30, true, false)).toBe(60);
  });

  it('in the explorer at rest the first JavaScript step reduces work: the islands off focus at 20 steps; Home’s one island (in focus) loses nothing', () => {
    const [designed, first] = JS_LEVELS;
    expect(swimCadence(first, 30, false, false)).toBe(20);
    expect(swimCadence(first, 30, false, false)).toBeLessThan(swimCadence(designed, 30, false, false));
    expect(swimCadence(first, 30, false, true)).toBe(swimCadence(designed, 30, false, true));
    // Under a finger, off focus stays at 20; the island in focus keeps 60 until the next rung.
    expect(swimCadence(first, 30, true, false)).toBe(20);
    expect(swimCadence(first, 30, true, true)).toBe(60);
    expect(swimCadence(JS_LEVELS[2], 30, true, true)).toBe(30);
  });

  it('an island off focus whose animal leaps steps at least 30 times a second, never more than the picture is drawn', () => {
    for (const level of JS_LEVELS.slice(1)) {
      expect(swimCadence(level, 30, false, false, true)).toBe(LEAP_CADENCE);
      expect(swimCadence(level, 30, true, false, true)).toBe(LEAP_CADENCE);
      // (the island in focus, and every island as designed, are not slowed by a leap or sped up by one)
      expect(swimCadence(level, 30, false, true, true)).toBe(swimCadence(level, 30, false, true));
    }
    expect(swimCadence(JS_LEVELS[0], 30, true, false, true)).toBe(60);
    expect(swimCadence(JS_LEVELS[1], 20, false, false, true)).toBe(20);
  });

  it('late frames with little JavaScript are the GPU’s: the resolution steps', () => {
    const g = createGovernor();
    over(g, 4.2, 6);
    expect(g.level()).toBe(1);
    expect(g.jsLevel()).toBe(0);
  });

  it('JavaScript windows never step the resolution, even with the JavaScript ladder at its end', () => {
    const g = createGovernor();
    feedJs(g, 120, 30, 60, 45);
    expect(g.jsLevel()).toBe(JS_LEVELS.length - 1);
    expect(g.level()).toBe(0);
    expect(g.current()).toBe(GOVERNOR_LEVELS[0]);
    expect(g.changes().every((c) => c.ladder === 'js')).toBe(true);
    expect(g.judged()).toBe('js');
  });

  it('a GPU-bound phone at the end of the resolution ladder goes straight to a steady 30 under a finger, and back one rung at a time', () => {
    const g = createGovernor();
    feedJs(g, 13, 30, 70, 6);
    expect(g.level()).toBe(GOVERNOR_LEVELS.length - 1);
    // (the rungs before it draw no less: not two dead steps first)
    expect(g.jsCurrent().touchFps).toBe(30);
    expect(g.changes().map((c) => `${c.ladder} ${c.from}->${c.to}`)).toEqual(['gpu 0->2', 'gpu 2->4', `js 0->${JS_LEVELS.length - 1}`]);
    feedJs(g, 12, 30, 33.4, 6);
    expect(g.jsLevel()).toBe(JS_LEVELS.length - 2);
  });
});

describe('quality governor: the GL thread (a phone with back-pressure)', () => {
  /**
   * A phone at 30 fps whose JavaScript takes `jsMs` a frame and whose GL thread `glMs`, each frame's from the end of its JavaScript (Expo GL
   * hands a frame to the GL thread at endFrameEXP) and in order. One frame in `every` waits, just after the pacer has timed the next frame,
   * until the GL thread has done what is queued (scene-canvas.native.tsx), and the next frame starts when it is due or when this one is done:
   * the frames as FrameReport hands them on (the JS without the wait; the wait, or -1 on a frame that did not wait).
   */
  const pipeline = (g: ReturnType<typeof createGovernor>, seconds: number, jsMs: number, glMs: number, every = 3) => {
    const pace = 1000 / 30;
    let start = 0, glFree = 0, last = -1, n = 0;
    while (start < seconds * 1000) {
      const wait = ++n % every === 0 ? Math.max(0, glFree - start) : -1, end = start + Math.max(0, wait) + jsMs;
      glFree = Math.max(glFree, end) + glMs;
      if (last >= 0) g.frame(end - last, 30, jsMs, wait);
      last = end;
      start = Math.max(start + pace, end);
    }
  };

  it('a GL thread that cannot keep up is the GPU’s, even with the JavaScript most of the frame: the wait on one frame in three says so', () => {
    const g = createGovernor();
    pipeline(g, 4.3, 22, 40);
    expect(g.level()).toBe(1);
    expect(g.jsLevel()).toBe(0);
    expect(g.judged()).toBe('gpu');
    // (the wait reported is the waiting frames' own, not shared out over the others)
    expect(g.changes()[0]).toMatchObject({ ladder: 'gpu', jsMs: 22 });
    expect(g.changes()[0].glMs).toBeGreaterThan(30);
  });

  it('a GL thread far behind (later each frame than a missed frame is) takes two rungs at once', () => {
    const g = createGovernor();
    pipeline(g, 4.3, 2, 60);
    expect(g.level()).toBe(2);
  });

  it('a frame is not late for its own wait: a phone whose GL thread keeps up stays as designed, however much the wait serialises', () => {
    for (const [js, gl] of [[22, 30], [15, 25], [10, 20], [20, 28]]) {
      const g = createGovernor();
      pipeline(g, 30, js, gl);
      expect([js, gl, g.describe(), g.judged()]).toEqual([js, gl, 'full', 'ok']);
    }
  });

  it('a JavaScript-bound phone is still the JavaScript’s with back-pressure on', () => {
    const g = createGovernor();
    pipeline(g, 4.3, 55, 10);
    expect([g.level(), g.jsLevel(), g.judged()]).toEqual([0, 1, 'js']);
  });
});

describe('quality governor: both ladders', () => {

  it('steps back up the latest step first, after the same long run of headroom', () => {
    const g = createGovernor();
    over(g, 4.2, 6); // resolution down
    feedJs(g, 4.2, 30, 60, 45); // then the swimming
    expect([g.level(), g.jsLevel()]).toEqual([1, 1]);
    feedJs(g, 12, 30, 33.4, 10);
    expect([g.level(), g.jsLevel()]).toEqual([1, 0]);
    feedJs(g, 12, 30, 33.4, 10);
    expect([g.level(), g.jsLevel()]).toEqual([0, 0]);
    expect(g.changes().map((c) => c.ladder)).toEqual(['gpu', 'js', 'js', 'gpu']);
  });
});
