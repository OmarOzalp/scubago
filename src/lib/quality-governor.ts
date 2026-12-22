/**
 * The adaptive quality governor: it watches the frame times a scene really gets on the device and steps the scene's cost down when it
 * keeps missing its rate, and back up when there has been headroom for a while. Pure: the canvas feeds it frames and reads its levels
 * (three/governor.tsx). Hysteresis keeps it from flapping: a step down needs two bad windows in a row, a step up needs a long run of good
 * ones, and that run doubles each time a step up is soon followed by a step down again (so a phone that sits on the edge settles below it).
 * Long stalls (a build step, a program compile, the app coming back) are not load and are not counted, and the governor can be held (while
 * the scene builds) so it only judges the steady scene.
 *
 * First of all, whichever thread is behind, the scene at rest draws 30 times a second rather than 60 (REST_RATES): half the work, every pixel as
 * sharp, and an even 30 looks better than a rate that wobbles between the two. Only a scene that cannot hold 30 goes on down the ladders below.
 *
 * Two ladders, each shedding the cheapest loss first. A window of late frames whose JavaScript took most of the time the rate allows, and
 * whose lateness is not mostly the GL thread's, is the JavaScript's: fewer pixels would not help, so only the JS ladder steps (the islands off
 * focus at 20 steps a second, then the swimming at 30 steps under a finger too, then a steady 30 frames a second under a finger), and once it
 * is at its end nothing more is shed: the resolution never drops for a JavaScript problem, so the animals stay sharp. Otherwise it is the
 * GPU's (or the GL thread's), and the resolution ladder steps: first a little resolution with the caustics kept, then the caustics, then more
 * resolution; a phone far over its budget (twice the share of late frames that makes a window bad) takes two rungs at once. A step up undoes
 * the latest step down first, one rung at a time.
 *
 * The GL thread (a phone with back-pressure on, scene-canvas.native.tsx): one frame in a few waits at its start for the GL thread to work
 * through what was queued. That frame is not judged late for its wait, which is the measurement's own cost (on it the JavaScript and the GL
 * thread run one after the other). The wait judges the GL thread instead: what the GL thread still had to do beyond the JavaScript it
 * overlaps with, shared out over the frames since the last wait, is how far it falls behind the pace each frame (none while it keeps up).
 * Over GL_BEHIND of a frame, the waiting frame counts late; as late as a missed frame, so do all the frames since the last wait. Late frames
 * of the GL thread's are the GPU's, however long the JavaScript.
 */

/** How far (a share of a frame's time, each frame) the GL thread may fall behind the pace before the frame that measured it counts late. */
export const GL_BEHIND = .1;

/** How often (a second) an ambient scene draws while nothing moves the view: as designed, and on a device that cannot hold that. */
export const REST_RATES: readonly number[] = [60, 30];
/** The faster rate is tried again only after this many times the good windows a step up of quality takes: each try that fails is seen. */
const REST_PATIENCE = 3;

export type GovernorLevel = {
  name: string;
  /**
   * Drawing-buffer pixels per point on a phone (2 as designed: scene-canvas.native.tsx). What a frame costs the GPU goes with the pixels: 1.5 is
   * 56% of them. The web scales its own 1.25 by the same share.
   */
  dpr: number;
  /** Whether the light's caustics play on the sand and the animals (water-surface.tsx): the look as designed, and a cost on every pixel of the sea. */
  caustics: boolean;
};

/** The resolution ladder, from the look as designed to the cheapest. A phone that keeps up never leaves the first. */
export const GOVERNOR_LEVELS: readonly GovernorLevel[] = [
  { name: 'full', dpr: 2, caustics: true },
  { name: 'dpr 1.75', dpr: 1.75, caustics: true },
  { name: 'dpr 1.75, no caustics', dpr: 1.75, caustics: false },
  { name: 'dpr 1.5', dpr: 1.5, caustics: false },
  { name: 'dpr 1.25', dpr: 1.25, caustics: false },
];

/**
 * The JavaScript ladder. The swimming steps 30 times a second while nothing moves the view (`swimCadence`; what is drawn between two steps is
 * worked out from both, so a picture drawn 60 times a second moves in each), 60 under a finger and while the view eases. `offFocus`: the steps a second of
 * an island that is not the one filling most of the screen (island-focus.ts; 0: as the one in focus). `quick`: the steps a second while the
 * canvas draws at every refresh. `touchFps`: how often the explorer draws under a finger or a glide (an even 30 looks smoother than a rate that
 * wobbles in the 40s). What is drawn is interpolated between steps, and `npm run verify:swim` at SWIM_CADENCE 30 and 20 finds 0 clipped.
 */
export type JsLevel = { name: string; offFocus: number; quick: number; touchFps: number };
export const JS_LEVELS: readonly JsLevel[] = [
  { name: 'as designed', offFocus: 0, quick: 60, touchFps: 60 },
  { name: 'islands off focus at 20 steps', offFocus: 20, quick: 60, touchFps: 60 },
  { name: 'swimming at 30 steps', offFocus: 20, quick: 30, touchFps: 60 },
  { name: 'steady 30 fps', offFocus: 20, quick: 30, touchFps: 30 },
];

/** The fewest steps a second an island off focus takes while one of its animals leaps (island-focus.ts `leaping`): its arc is a showpiece. */
export const LEAP_CADENCE = 30;

/** The swimming's steps a second while nothing moves the view. */
export const REST_CADENCE = 30;
/**
 * The swimming's steps a second on a JS level: REST_CADENCE at rest (never more than the picture is drawn, `fps`), the level's own while `quick`
 * (a finger is down or the view eases, and the canvas draws at every refresh), and for an island off focus no more than its level allows, or LEAP_CADENCE while
 * one of its animals is `leaping`. Home's one island is always in focus. (Positional: it is asked every frame for every island.)
 */
export function swimCadence(level: JsLevel, fps: number, quick: boolean, focused: boolean, leaping = false) {
  const drawn = quick ? level.quick : Math.min(level.quick, fps, REST_CADENCE);
  if (focused || level.offFocus <= 0) return drawn;
  return Math.min(drawn, leaping ? Math.max(level.offFocus, LEAP_CADENCE) : level.offFocus);
}

export type GovernorOptions = {
  /** Length of a judging window (ms of frames). */
  windowMs?: number;
  /** A frame is a miss when it comes this many times later than the rate asks. */
  missFactor?: number;
  /** A window is bad when more than this share of its frames miss... */
  badShare?: number;
  /** ...and good when fewer than this share do. */
  goodShare?: number;
  /**
   * A bad window is the JavaScript's when its frames' mean JS time is over this share of the frame time the rate allows, and fewer than half
   * of its late frames are the GL thread's.
   */
  jsShare?: number;
  /** Bad windows in a row before a step down. */
  downAfter?: number;
  /** Good windows in a row before a step up (doubled after each flap, up to maxUpAfter). */
  upAfter?: number;
  maxUpAfter?: number;
  /** A step down within this long (ms of frames) after a step up is a flap. */
  flapMs?: number;
  /** Frame intervals longer than this (ms) are stalls, not load. */
  stallMs?: number;
  levels?: readonly GovernorLevel[];
  jsLevels?: readonly JsLevel[];
  restRates?: readonly number[];
  /** Start at this one of the rest rates (what another canvas of the visit has found the device holds: governor.tsx). */
  startRest?: number;
  /** Start the resolution ladder at this level. */
  start?: number;
};

export type Ladder = 'rest' | 'gpu' | 'js';
/** What the last window was judged: late frames the GPU's (or the GL thread's), late frames the JavaScript's, or on time. */
export type Judged = 'gpu' | 'js' | 'ok';
export type GovernorChange = { ladder: Ladder; from: number; to: number; at: number; missShare: number; jsMs: number; glMs: number };

export function createGovernor(options: GovernorOptions = {}) {
  const {
    windowMs = 2000, missFactor = 1.5, badShare = .2, goodShare = .03, jsShare = .6, downAfter = 2, upAfter = 5, maxUpAfter = 40, flapMs = 20000, stallMs = 250,
    levels = GOVERNOR_LEVELS, jsLevels = JS_LEVELS, restRates = REST_RATES,
  } = options;
  const at: Record<Ladder, number> = { rest: Math.max(0, Math.min(restRates.length - 1, options.startRest ?? 0)), gpu: Math.max(0, Math.min(levels.length - 1, options.start ?? 0)), js: 0 };
  const top: Record<Ladder, number> = { rest: restRates.length - 1, gpu: levels.length - 1, js: jsLevels.length - 1 };
  let elapsed = 0, frames = 0, misses = 0, glMisses = 0, js = 0, gl = 0, waits = 0, sinceWait = 0;
  let bad = 0, badJs = 0, far = 0, good = 0, needUp = upAfter, clock = 0, lastUp = -Infinity, held = false;
  const restart = () => { elapsed = 0; frames = 0; misses = 0; glMisses = 0; js = 0; gl = 0; waits = 0; };
  let judged: Judged = 'ok';
  /** The ladders stepped down, a rung each, the latest last: a step up undoes the latest first. */
  const lowered: Ladder[] = Array.from({ length: at.rest }, () => 'rest');
  const changes: GovernorChange[] = [];
  const listeners = new Set<() => void>();
  const reset = () => { bad = 0; badJs = 0; far = 0; good = 0; };
  const set = (ladder: Ladder, to: number, missShare: number, jsMs: number, glMs: number) => {
    changes.push({ ladder, from: at[ladder], to, at: clock, missShare, jsMs, glMs });
    if (changes.length > 20) changes.shift();
    at[ladder] = to; reset();
    listeners.forEach((listener) => listener());
  };
  const down = (ladder: Ladder, rungs: number, share: number, jsMean: number, glMean: number) => {
    // Down soon after going up: that step up was one too many, so wait longer before the next.
    if (clock - lastUp < flapMs) needUp = Math.min(maxUpAfter, needUp * 2);
    const to = Math.min(top[ladder], at[ladder] + rungs);
    for (let rung = at[ladder]; rung < to; rung++) lowered.push(ladder);
    set(ladder, to, share, jsMean, glMean);
  };
  return {
    /**
     * One frame: ms since the previous one, the rate the scene asks for (a second), the JS ms the frame took (0: unknown, the GPU's; without
     * its wait), and the ms it waited for the GL thread to work through what was queued before it (negative: not measured this frame;
     * scene-canvas.native.tsx measures one frame in GL_WAIT_EVERY with back-pressure on). See above for how a wait is judged.
     */
    frame(intervalMs: number, fps: number, jsMs = 0, glWaitMs = -1) {
      // (the frames since the last wait, this one included: what that wait's GL work was queued over)
      const waited = glWaitMs >= 0, span = ++sinceWait;
      if (waited) sinceWait = 0;
      const own = waited ? intervalMs - glWaitMs : intervalMs;
      if (!(intervalMs > 0) || own > stallMs) return;
      clock += intervalMs;
      if (held) return;
      const budget = 1000 / fps;
      elapsed += intervalMs; frames++; js += jsMs;
      if (waited) {
        waits++; gl += glWaitMs;
        // How far the GL thread fell behind the pace a frame (a share of a frame): late past GL_BEHIND, and every frame since the last wait late
        // once it is as far behind as a missed frame is.
        const behind = (glWaitMs - jsMs) / span / budget;
        if (behind > GL_BEHIND) { const late = behind >= missFactor - 1 ? span : 1; misses += late; glMisses += late; } else if (own > missFactor * budget) misses++;
      } else if (intervalMs > missFactor * budget) misses++;
      if (elapsed < windowMs) return;
      const share = Math.min(1, misses / frames), jsMean = js / frames, glMean = waits ? gl / waits : 0;
      // (the JavaScript's: most of the frame time the rate allows, and fewer than half of the late frames the GL thread's)
      const jsBound = jsMean > jsShare * budget && glMisses * 2 < misses;
      restart();
      if (share > badShare) {
        bad++; good = 0;
        if (jsBound) badJs++;
        if (share >= 2 * badShare) far++;
        judged = jsBound ? 'js' : 'gpu';
      } else {
        judged = 'ok';
        if (share < goodShare) { good++; bad = 0; badJs = 0; far = 0; } else reset();
      }
      // (the latest step down is the first undone; the rate at rest waits longest, and only where the JavaScript would fit in the faster one)
      const latest = lowered[lowered.length - 1], faster = restRates[at.rest - 1] ?? 0;
      const ready = latest === 'rest' ? good >= needUp * REST_PATIENCE && jsMean <= jsShare * 1000 / faster : !!latest && good >= needUp;
      if (bad >= downAfter) {
        if (at.rest < top.rest && fps > restRates[at.rest + 1]) {
          // Cheapest of all: half as many pictures a second while nothing moves the view, each as sharp as before.
          down('rest', 1, share, jsMean, glMean);
        } else if (badJs * 2 >= bad) {
          // Mostly the JavaScript's: its own ladder while it has a step left, and never the resolution (fewer pixels would not help).
          if (at.js < top.js) down('js', 1, share, jsMean, glMean);
          else reset();
        } else if (at.gpu < top.gpu) {
          // The GPU's: a rung of the resolution ladder, or two for a phone far over its budget in every window of the run.
          down('gpu', far >= downAfter ? 2 : 1, share, jsMean, glMean);
        } else if (at.js < top.js) {
          // At the end of the resolution ladder: a steady 30 frames a second under a finger draws less too. The rungs before it draw no less,
          // so it goes straight there (a step up still undoes one rung at a time).
          let to = at.js + 1;
          while (to < top.js && jsLevels[to].touchFps >= jsLevels[at.js].touchFps) to++;
          down('js', to - at.js, share, jsMean, glMean);
        } else reset();
      } else if (ready) {
        lastUp = clock;
        const ladder = lowered.pop()!;
        set(ladder, at[ladder] - 1, share, jsMean, glMean);
      }
    },
    /** Hold judging (the scene is building, hidden or still): what was counted of the window is dropped. */
    hold(on: boolean) {
      if (on === held) return;
      held = on; restart(); reset(); judged = 'ok';
    },
    /** The resolution ladder's level and step. */
    level: () => at.gpu,
    current: () => levels[at.gpu],
    /** The JavaScript ladder's. */
    jsLevel: () => at.js,
    jsCurrent: () => jsLevels[at.js],
    /** How often (a second) the scene draws at rest, and which of the rates that is (0: as designed). */
    restRate: () => restRates[at.rest],
    restLevel: () => at.rest,
    /** How the last window was judged. */
    judged: () => judged,
    /** Both, for the report: "full", or e.g. "dpr 1.5, swimming at 30 steps". */
    describe: () => [at.rest ? `${restRates[at.rest]} a second at rest` : '', at.gpu ? levels[at.gpu].name : '', at.js ? jsLevels[at.js].name : ''].filter(Boolean).join(', ') || 'full',
    /** Good windows in a row it now takes to step up. */
    upAfter: () => needUp,
    changes: () => changes.slice(),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

export type Governor = ReturnType<typeof createGovernor>;
