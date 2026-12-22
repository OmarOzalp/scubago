import { createContext } from 'react';
import type { Camera } from 'three';
import { DOLPHIN_BREACH } from '@/lib/breach';
import type { MarineMotion } from '@/lib/marine-motion';
import { projectPoint } from './project-point';

/**
 * Which island is in focus, and how an island's swimming steps without what is drawn ever jumping.
 *
 * Focus: of the islands a canvas draws (the explorer's archipelago; Home's card has one), the one whose frame fills most of the screen. The
 * quality governor's first JavaScript rung (quality-governor.ts) steps the others' swimming 20 times a second, where it cannot be seen: they
 * are small at the edges of the view. Each island's MarineSwimmers judges its frame's share of the screen every frame, with the camera that
 * view-cull.ts's `onScreen` uses. The island in focus keeps it until another fills a quarter more of the screen than it does, so panning
 * between two never flickers between them. A leap is the exception (`leaping`): its island steps at least 30 times a second while it lasts.
 */
export type IslandFocus = { readonly focused: boolean };
/**
 * The island what is drawn belongs to is in focus (always, where nothing says otherwise: Home's one island, the close-up, the tests). Each
 * island's MarineSwimmers provides it. AnimatedMarine and MarineShadows read it in frame callbacks (it changes without a render): an island
 * off the explorer's focus fades its animals' deep passes, and their shadows, out rather than drawing them all.
 */
export const IslandFocusContext = createContext<IslandFocus>({ focused: true });

/** How much more of the screen (a factor) another island must fill than the one in focus to take the focus from it. */
export const FOCUS_MARGIN = 1.25;

export type FocusEntry = { share: number; focused: boolean };

/** The islands of one canvas and which of them is in focus. */
export function createFocusBoard() {
  const islands = new Set<FocusEntry>();
  let holder: FocusEntry | null = null;
  const hand = (to: FocusEntry | null) => {
    if (holder) holder.focused = false;
    holder = to;
    if (holder) holder.focused = true;
  };
  return {
    /** An island joins (in focus if it is the first; otherwise once it has judged its share of the screen). */
    join(entry: FocusEntry = { share: 0, focused: false }): FocusEntry {
      islands.add(entry);
      if (!holder) hand(entry);
      else if (holder !== entry) entry.focused = false;
      return entry;
    },
    /** An island leaves: the focus goes to the one that filled most of the screen when last judged. */
    leave(entry: FocusEntry) {
      islands.delete(entry);
      entry.focused = false;
      if (holder !== entry) return;
      let best: FocusEntry | null = null;
      for (const other of islands) if (!best || other.share > best.share) best = other;
      holder = null;
      hand(best);
    },
    /** This island's frame fills `share` of the screen now: whether it is in focus (it takes the focus if it fills enough more than the holder). */
    judge(entry: FocusEntry, share: number) {
      entry.share = share;
      if (!holder) hand(entry);
      else if (entry !== holder && share > holder.share * FOCUS_MARGIN) hand(entry);
      return entry.focused;
    },
    get size() { return islands.size; },
  };
}
export type FocusBoard = ReturnType<typeof createFocusBoard>;

/** One board per canvas (keyed by its scene: every island of a canvas is in the same scene). */
const boards = new WeakMap<object, FocusBoard>();
/** (what stands in for a scene where there is none: a renderer stood in for in tests) */
const NO_SCENE = {};
export function focusBoardFor(scene: object | undefined) {
  const key = scene ?? NO_SCENE;
  let board = boards.get(key);
  if (!board) { board = createFocusBoard(); boards.set(key, board); }
  return board;
}

/**
 * Whether a canvas is drawing at every refresh for a finger or an eased move: the explorer's camera says so every frame, and the swimming steps
 * at that rate while it does (quality-governor.ts `swimCadence`), 30 times a second otherwise. One for each canvas, keyed by its scene.
 */
export type DrawPace = { quick: boolean };
const paces = new WeakMap<object, DrawPace>();
export function drawPaceOf(scene: object | undefined): Readonly<DrawPace> {
  const key = scene ?? NO_SCENE;
  let pace = paces.get(key);
  if (!pace) { pace = { quick: false }; paces.set(key, pace); }
  return pace;
}
/** The explorer's camera, every frame: whether its canvas draws at every refresh now. */
export const drawQuick = (scene: object | undefined, quick: boolean) => { (drawPaceOf(scene) as DrawPace).quick = quick; };

/**
 * How long (s) after a leap breaks the surface (as it leaves the water, and as it plunges back in: marine-motion.ts `splashes`) its island
 * counts as leaping: past the flight, to the plunge's splash, which renews it, and through the plunge's fastest part.
 */
export const LEAP_HOLD = DOLPHIN_BREACH.air + .25;
/**
 * Whether one of an island's animals is in a leap, from leaving the water until a little after its plunge. An island off focus then steps
 * at least 30 times a second (quality-governor.ts `swimCadence`): the leap is a showpiece, and 20 steps would draw its arc coarser (a second
 * difference of .0073 units in the flight against .0050 at 30, the flight from 30 steps on). Eight numbers read, nothing made: every frame.
 */
export function leaping(motion: Pick<MarineMotion, 'splashes' | 'clock'>) {
  const now = motion.clock(), splashes = motion.splashes;
  for (let i = 0; i < splashes.length; i++) if (now - splashes[i].time < LEAP_HOLD) return true;
  return false;
}

const corner = { x: 0, y: 0 };
/**
 * The share of the screen (0 to 1) that a frame `halfX` by `halfZ` units round a point fills, as the camera last drew: its corners' place on
 * screen, as a box, within the screen. (Exact for the islands' cameras, which look straight along the frame's depth; four projections.)
 */
export function screenShare(camera: Camera, at: { x: number; y: number; z: number }, halfX: number, halfZ: number) {
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  for (let i = 0; i < 4; i++) {
    projectPoint(camera, at.x + (i & 1 ? halfX : -halfX), at.y, at.z + (i & 2 ? halfZ : -halfZ), corner);
    left = Math.min(left, corner.x); right = Math.max(right, corner.x); bottom = Math.min(bottom, corner.y); top = Math.max(top, corner.y);
  }
  const width = Math.max(0, Math.min(1, right) - Math.max(-1, left)), height = Math.max(0, Math.min(1, top) - Math.max(-1, bottom));
  return width * height / 4;
}

/** A frame's clock ahead of a step it is sure to reach (s): what lands exactly on a step could fall short of it by a rounding. */
const PAST = 1e-7;
/** The cadence a change between 60 and 20 steps a second goes by. */
const HALFWAY = 30;
type Stepped = Pick<MarineMotion, 'step' | 'setCadence' | 'cadence' | 'clock'> & { readonly school: unknown };

/**
 * Steps a motion at a cadence that may change from one frame to the next (30 at rest, 60 under a finger, 20 off focus) without moving what is
 * drawn. What is drawn is interpolated between the last two steps, one step behind the simulation (the school, which steps every other step,
 * two): a new cadence changes that lag, and marine-motion.ts's `setCadence` alone would show it as a jump (up to .03 units for a tuna, more
 * for one off focus). Here the change waits for the frame in which the school (or, without one, any animal) next steps at the old cadence, lands
 * on that step exactly, and then feeds the motion its clock a little slower or faster until the lag is the new cadence's: what is drawn moves at
 * its own pace throughout (the animals exactly, the school within half a step's drift). It follows the motion's clock with a mirror of
 * marine-motion.ts's step (what is still to step, and the school's every other step); should the two ever disagree it falls back to switching
 * at once.
 */
export function createSteadySteps(motion: Stepped) {
  let step = 1 / motion.cadence(), acc = 0, time = 0, tick = 0, trusted = true, asked = motion.cadence();
  /** While a new cadence takes over: the share of a frame's time fed to the motion, and how many steps at the new cadence it lasts. */
  let scale = 1, later = 1, steps = 0;
  const feed = (delta: number) => {
    acc += Math.max(0, Math.min(delta, .05));
    while (acc >= step) {
      acc -= step; time += step;
      if (motion.school) tick ^= 1;
      if (steps > 0) steps--;
    }
    motion.step(delta, true);
  };
  const setCadence = (cadence: number) => {
    const next = 1 / cadence;
    if (next !== step) { step = next; tick = 0; acc = Math.min(acc, step * .999); }
    motion.setCadence(cadence);
  };
  return {
    /** One frame of `delta` seconds at `cadence` steps a second (unless the scene is still, when nothing steps). */
    step(delta: number, active: boolean, cadence: number) {
      asked = cadence;
      if (!active) { motion.step(delta, false); return; }
      if (trusted && Math.abs(motion.clock() - time - acc) > 1e-6) trusted = false;
      let frame = Math.max(0, Math.min(delta, .05));
      const now = Math.round(1 / step);
      // (a change of more than twice, 60 to 20, goes by way of 30: the drift is half the size twice)
      if (Math.max(now, cadence) > 2 * Math.min(now, cadence)) cadence = HALFWAY;
      if (steps === 0 && cadence !== now) {
        if (!trusted || (time === 0 && acc === 0)) {
          // (nothing drawn yet, or no mirror to go by: at once)
          setCadence(cadence);
        } else {
          // The next step after which the school's own step comes (or any step, without a school): if this frame reaches it, land on it.
          const reach = (motion.school && tick === 0 ? 2 : 1) * step - acc;
          if (reach <= frame + PAST) {
            feed(reach + PAST);
            frame = Math.max(0, frame - reach - PAST);
            const before = step;
            setCadence(cadence);
            // Until the first step at the new cadence the drawn poses are spread over the old step's span: fed at the ratio of the steps, they
            // move at their own pace. Until the school's next step (the second) it is the school's span that is stretched: a rate between the
            // two keeps both within half a step of drift.
            const ratio = before / step;
            scale = step / before; later = 2 / (1 + ratio); steps = motion.school ? 2 : 1;
          }
        }
      }
      while (frame > 0 && steps > 0) {
        // (within a transition: to the next step at the current scale, then on)
        const rate = steps === 2 || !motion.school ? scale : later, until = step - acc;
        if (frame * rate < until) { feed(frame * rate); frame = 0; break; }
        feed(until + PAST);
        frame -= (until + PAST) / rate;
      }
      if (frame > 0) feed(frame);
    },
    /** The cadence it steps at now (the new one once a change has begun). */
    cadence: () => Math.round(1 / step),
    /** Whether it steps at the cadence last asked for, with no change still waiting for its step or feeding the clock at another rate. */
    settled: () => steps === 0 && Math.round(1 / step) === asked,
    /**
     * Whether its mirror of marine-motion.ts's step still agrees with the motion's clock. Should the motion's step change (its clamp, the
     * school's every other step, setCadence's carry), this turns false and every change of cadence is made at once, with a jump: the tests
     * hold it true.
     */
    mirrored: () => trusted,
  };
}
export type SteadySteps = ReturnType<typeof createSteadySteps>;
