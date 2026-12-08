import { describe, expect, it } from '@jest/globals';
import { createGovernor, GOVERNOR_LEVELS, JS_LEVELS, swimCadence } from '../quality-governor';

/** Feed `seconds` of frames at `fps` asked, each `ms` apart, with every `missEvery`-th frame late (0: none). */
const feed = (g: ReturnType<typeof createGovernor>, seconds: number, fps: number, ms: number, missEvery = 0, lateMs = 3 * ms) => {
  let t = 0, i = 0;
  while (t < seconds * 1000) {
    const late = missEvery > 0 && i % missEvery === 0;
    const d = late ? lateMs : ms;
    g.frame(d, fps); t += d; i++;
  }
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
    feed(g, 2.05, 30, 60); // one bad window
    expect(g.level()).toBe(0);
    feed(g, 2.1, 30, 33.4); // a good one breaks the run
    feed(g, 2.1, 30, 60);
    expect(g.level()).toBe(0);
    feed(g, 2.1, 30, 60);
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
    feed(g, 4.2, 30, 60);
    expect(g.level()).toBe(1);
    feed(g, 8, 30, 33.4);
    expect(g.level()).toBe(1);
    feed(g, 4, 30, 33.4);
    expect(g.level()).toBe(0);
  });

  it('does not flap: a step up soon undone makes the next step up wait twice as long', () => {
    const g = createGovernor();
    // A phone that misses at full quality and keeps up one level down.
    const cycle = () => { if (g.level() === 0) feed(g, 2, 30, 60); else feed(g, 2, 30, 33.4); };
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
    feed(g, 4.2, 30, 70);
    expect(g.level()).toBe(1);
  });

  it('judges against the rate asked: 20 ms frames are fine at 30 a second and late at 60', () => {
    const at30 = createGovernor(), at60 = createGovernor();
    feed(at30, 10, 30, 26);
    feed(at60, 10, 60, 26);
    expect(at30.level()).toBe(0);
    expect(at60.level()).toBeGreaterThan(0);
  });

  it('tells listeners when the level changes', () => {
    const g = createGovernor(), seen: number[] = [];
    const stop = g.subscribe(() => seen.push(g.level()));
    feed(g, 4.2, 30, 60);
    stop();
    feed(g, 4.2, 30, 60);
    expect(seen).toEqual([1]);
  });
});

describe('quality governor: the JavaScript ladder', () => {
  /** `seconds` of frames `ms` apart whose JavaScript took `jsMs` each. */
  const feedJs = (g: ReturnType<typeof createGovernor>, seconds: number, fps: number, ms: number, jsMs: number) => {
    for (let t = 0; t < seconds * 1000; t += ms) g.frame(ms, fps, jsMs);
  };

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

  it('the swimming steps at the drawn rate: 30 at rest on a paced canvas, 60 under a finger or easing and on a 60 fps canvas', () => {
    const designed = JS_LEVELS[0];
    expect(swimCadence(designed, { fps: 30, quick: false, focused: true })).toBe(30);
    expect(swimCadence(designed, { fps: 30, quick: true, focused: true })).toBe(60);
    expect(swimCadence(designed, { fps: 60, quick: false, focused: true })).toBe(60);
    // As designed, an island off focus steps as the one in focus.
    expect(swimCadence(designed, { fps: 30, quick: false, focused: false })).toBe(30);
    expect(swimCadence(designed, { fps: 30, quick: true, focused: false })).toBe(60);
  });

  it('in the explorer at rest the first JavaScript step reduces work: the islands off focus at 20 steps; Home’s one island (in focus) loses nothing', () => {
    const [designed, first] = JS_LEVELS;
    const atRest = { fps: 30, quick: false };
    expect(swimCadence(first, { ...atRest, focused: false })).toBe(20);
    expect(swimCadence(first, { ...atRest, focused: false })).toBeLessThan(swimCadence(designed, { ...atRest, focused: false }));
    expect(swimCadence(first, { ...atRest, focused: true })).toBe(swimCadence(designed, { ...atRest, focused: true }));
    // Under a finger, off focus stays at 20; the island in focus keeps 60 until the next rung.
    expect(swimCadence(first, { fps: 30, quick: true, focused: false })).toBe(20);
    expect(swimCadence(first, { fps: 30, quick: true, focused: true })).toBe(60);
    expect(swimCadence(JS_LEVELS[2], { fps: 30, quick: true, focused: true })).toBe(30);
  });

  it('late frames with little JavaScript are the GPU’s: the resolution steps', () => {
    const g = createGovernor();
    feedJs(g, 4.2, 30, 60, 6);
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

  it('a GPU-bound phone at the end of the resolution ladder draws a steady 30 under a finger', () => {
    const g = createGovernor();
    feedJs(g, 60, 30, 70, 6);
    expect(g.level()).toBe(GOVERNOR_LEVELS.length - 1);
    expect(g.jsLevel()).toBeGreaterThan(0);
  });

  it('a frame that waited on the GL thread longer than its JavaScript ran is the GPU’s, however long the JavaScript', () => {
    const g = createGovernor();
    for (let t = 0; t < 4200; t += 60) g.frame(60, 30, 22, 30);
    expect(g.level()).toBe(1);
    expect(g.jsLevel()).toBe(0);
    expect(g.judged()).toBe('gpu');
    expect(g.changes()[0]).toMatchObject({ ladder: 'gpu', glMs: 30, jsMs: 22 });
  });

  it('steps back up the latest step first, after the same long run of headroom', () => {
    const g = createGovernor();
    feedJs(g, 4.2, 30, 60, 6); // resolution down
    feedJs(g, 4.2, 30, 60, 45); // then the swimming
    expect([g.level(), g.jsLevel()]).toEqual([1, 1]);
    feedJs(g, 12, 30, 33.4, 10);
    expect([g.level(), g.jsLevel()]).toEqual([1, 0]);
    feedJs(g, 12, 30, 33.4, 10);
    expect([g.level(), g.jsLevel()]).toEqual([0, 0]);
    expect(g.changes().map((c) => c.ladder)).toEqual(['gpu', 'js', 'js', 'gpu']);
  });
});
