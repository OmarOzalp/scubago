/**
 * The big animals' special moves (docs/marine-navigation.md, "Special moves"): rare things they do now and then. Leaps (a whale's
 * breach, a manta's leap, porpoising) are breach.ts's; the moves made in place are "acts" here, each a short timeline of height, pitch,
 * roll, speed and rig inputs that eases in from the animal's own swim and back out to it. Which animal does which, and how often, is here
 * too; marine-motion.ts runs them on its own clock, one move at a time in a scene.
 */
import { smoothstep, TAU, variation } from './steering';
import type { MarineModel } from './swimming';

/** The moves made in place. */
export type ActId = 'tail-slap' | 'pec-slap' | 'flukes-up' | 'spy-hop' | 'tail-whip' | 'somersault';
/** The leaps (breach.ts's configs, given to the species in marine-motion.ts's Movement.leaps). */
export type LeapMove = 'humpback-breach' | 'orca-breach' | 'great-white-breach' | 'manta-leap' | 'porpoise';
export type MoveId = ActId | LeapMove;

/**
 * Where an act has the animal at one moment:
 * - `lift`: its height against where the act holds it (units);
 * - `pitch`: its body pitch (rad, positive nose down, as animated-marine.tsx draws it), or null to keep its own;
 * - `roll`: added to its bank (rad); `speed`: a share of its cruise;
 * - the rig's inputs (marine-rigs.ts SwimDrive): `arch`, `pec`, `lobtail`, `whip` and `feed`.
 */
export type ActPose = { lift: number; pitch: number | null; roll: number; speed: number; arch: number; pec: number; lobtail: number; whip: number; feed: number };
/**
 * An act: how long it lasts (s); where it holds the animal (`surface`: up at the top of a breath, held there; `depth`: where it swims);
 * the room it needs (`water` under it, units, and how far it rises above its depth, `up`); splashes, at seconds into it, with their
 * strength (0..1); and its pose at `t` seconds, written into `out` (no allocation), neutral at 0 and at `duration`.
 */
export type Act = {
  duration: number; anchor: 'surface' | 'depth'; room: { water: number; up: number };
  splashes: readonly { at: number; strength: number }[];
  pose(t: number, out: ActPose): ActPose;
};

/** A timeline of one field: [seconds, value] pairs, eased (smoothstep) from each to the next; held before the first and after the last. */
type Keys = readonly (readonly [number, number])[];
function track(keys: Keys, t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t < t1) { const [t0, v0] = keys[i - 1]; return v0 + (v1 - v0) * smoothstep(t0, t1, t); }
  }
  return keys[keys.length - 1][1];
}
/** `count` beats from `start`, each `every` seconds: up to 1 over `up` s, then down to `to` over `down` s, then 0 by the beat's end. */
function beats(start: number, count: number, every: number, up: number, down: number, to: number): Keys {
  const keys: [number, number][] = [[0, 0]];
  for (let k = 0; k < count; k++) {
    const s = start + k * every;
    keys.push([s, 0], [s + up, 1], [s + up + down, to]);
    if (to !== 0) keys.push([s + every * .999, 0]);
  }
  return keys;
}
const at = (start: number, count: number, every: number, offset: number, strength: number) =>
  Array.from({ length: count }, (_, k) => ({ at: start + k * every + offset, strength }));

type Tracks = Partial<Record<Exclude<keyof ActPose, 'pitch'>, Keys>> & { pitch?: Keys };
/** An act from its tracks: fields without one stay neutral, and pitch is its own (null) outside the act. */
function act(duration: number, anchor: Act['anchor'], room: Act['room'], splashes: Act['splashes'], tracks: Tracks): Act {
  return {
    duration, anchor, room, splashes,
    pose(t, out) {
      const inside = t > 0 && t < duration;
      out.lift = inside && tracks.lift ? track(tracks.lift, t) : 0;
      out.pitch = inside && tracks.pitch ? track(tracks.pitch, t) : null;
      out.roll = inside && tracks.roll ? track(tracks.roll, t) : 0;
      out.speed = inside && tracks.speed ? track(tracks.speed, t) : 1;
      out.arch = inside && tracks.arch ? track(tracks.arch, t) : 0;
      out.pec = inside && tracks.pec ? track(tracks.pec, t) : 0;
      out.lobtail = inside && tracks.lobtail ? track(tracks.lobtail, t) : 0;
      out.whip = inside && tracks.whip ? track(tracks.whip, t) : 0;
      out.feed = inside && tracks.feed ? track(tracks.feed, t) : 0;
      return out;
    },
  };
}

/** Slaps: three, each raised over 1.2 s and brought down in .4 s, 2.1 s apart, from 2 s in; a splash as each comes down. */
const SLAP = { start: 2, count: 3, every: 2.1, up: 1.2, down: .4 };
const SLAPS_END = SLAP.start + SLAP.count * SLAP.every;
/** The somersault's loops (backward: nose up and over), each this long (s), how tall each is (units), and the ease in and out of them. */
const LOOPS = 3, LOOP = 3.4, LOOP_UP = 1, LOOP_EASE = 1.6;
const SOMERSAULT = LOOPS * LOOP + 2 * LOOP_EASE;

export const ACTS: Record<ActId, Act> = {
  // A humpback head down at the surface, lifting its tail stock and slapping its flukes down on the water.
  'tail-slap': act(SLAPS_END + 1.8, 'surface', { water: 1.6, up: .5 }, at(SLAP.start, SLAP.count, SLAP.every, SLAP.up + SLAP.down, .8), {
    pitch: [[0, 0], [2, .5], [SLAPS_END, .5], [SLAPS_END + 1.8, 0]],
    lift: [[0, 0], [2, .15], [SLAPS_END, .15], [SLAPS_END + 1.8, 0]],
    speed: [[0, 1], [1.5, .15], [SLAPS_END, .15], [SLAPS_END + 1.8, 1]],
    lobtail: beats(SLAP.start, SLAP.count, SLAP.every, SLAP.up, SLAP.down, -1),
  }),
  // A humpback rolled onto its side at the surface, raising its long flipper and slapping it down (the motion mirrors it either side).
  'pec-slap': act(SLAPS_END + 2, 'surface', { water: 1.4, up: .5 }, at(SLAP.start, SLAP.count, SLAP.every, SLAP.up + SLAP.down, .6), {
    roll: [[0, 0], [2, 1.4], [SLAPS_END, 1.4], [SLAPS_END + 2, 0]],
    lift: [[0, 0], [2, .1], [SLAPS_END, .1], [SLAPS_END + 2, 0]],
    speed: [[0, 1], [1.5, .2], [SLAPS_END, .2], [SLAPS_END + 2, 1]],
    pec: beats(SLAP.start, SLAP.count, SLAP.every, SLAP.up, SLAP.down, 0),
  }),
  // As a sound-out begins: it tips nose down, arching, and its flukes rise clear of the water as it goes under (its own height: the
  // breath going down and the dive take it down).
  'flukes-up': act(4.5, 'depth', { water: 1.6, up: .5 }, [{ at: 2.6, strength: .35 }], {
    pitch: [[0, 0], [1.2, .9], [3.2, .9], [4.5, 0]],
    arch: [[0, 0], [1.2, .75], [3.2, .75], [4.5, 0]],
    speed: [[0, 1], [1.2, .6], [3.2, .6], [4.5, 1]],
  }),
  // An orca rising vertically at the surface until its head is out to the eyes, holding there, then sinking back.
  'spy-hop': act(8, 'surface', { water: 2, up: .5 }, [{ at: 1.4, strength: .35 }, { at: 6.4, strength: .3 }], {
    pitch: [[0, 0], [1.6, -1.45], [5.6, -1.45], [7.2, -.3], [8, 0]],
    lift: [[0, 0], [1.6, -.45], [5.6, -.45], [8, 0]],
    speed: [[0, 1], [1.2, 0], [6, 0], [8, 1]],
  }),
  // A thresher speeding up, braking, dipping its head and whipping its long upper tail lobe over it, then swimming on.
  'tail-whip': act(5, 'depth', { water: 1.2, up: 0 }, [], {
    speed: [[0, 1], [1, 1.5], [1.6, .3], [3, .3], [5, 1]],
    pitch: [[0, 0], [1.2, 0], [1.6, .4], [2.6, .4], [3.6, 0]],
    whip: [[0, 0], [1.5, 0], [1.75, 1], [1.95, 1], [2.3, 0]],
  }),
  // A manta feeding, its lobes unfurled, looping backward in place, its timeline its own (below).
  somersault: { duration: SOMERSAULT, anchor: 'depth', room: { water: 1.6, up: LOOP_UP / 2 }, splashes: [], pose: somersault },
};

/**
 * A manta's somersault: slowed nearly to a stop, its lobes unfurled to feed, it loops backward LOOPS times (nose up and over), each loop
 * LOOP_UP tall and centred on its depth (it sinks half a loop as it starts and comes back up as it ends), easing into and out of the loops.
 * Its pitch goes once round per loop and is given within (-π, π].
 */
function somersault(t: number, out: ActPose) {
  const inside = t > 0 && t < SOMERSAULT;
  const turned = inside ? LOOPS * TAU * (t < LOOP_EASE ? ramp(t) : t > SOMERSAULT - LOOP_EASE ? 1 - ramp(SOMERSAULT - t) : (t - LOOP_EASE / 2) / (SOMERSAULT - LOOP_EASE)) : 0;
  const into = inside ? smoothstep(0, LOOP_EASE, t) * (1 - smoothstep(SOMERSAULT - LOOP_EASE, SOMERSAULT, t)) : 0;
  out.lift = inside ? LOOP_UP * ((1 - Math.cos(turned)) / 2 - into / 2) : 0;
  out.pitch = inside ? Math.atan2(-Math.sin(turned), Math.cos(turned)) : null;
  out.roll = 0; out.arch = 0; out.pec = 0; out.lobtail = 0; out.whip = 0;
  out.speed = 1 - .8 * into;
  out.feed = into;
  return out;
}
/** One close feeding loop where a three-loop path would leave clear water. */
export const SINGLE_LOOP: Act = {
  ...ACTS.somersault, duration: 5.6, room: { water: 1.6, up: .19 },
  pose(t, out) {
    const s = Math.min(1, Math.max(0, t / this.duration)), angle = TAU * smoothstep(0, 1, s);
    const feed = smoothstep(0, .23, s) * (1 - smoothstep(.77, 1, s));
    out.lift = .19 * (1 - Math.cos(angle) - feed);
    out.pitch = s > 0 && s < 1 ? Math.atan2(-Math.sin(angle), Math.cos(angle)) : null;
    out.speed = 1 - .9 * feed; out.feed = feed;
    out.roll = out.arch = out.pec = out.lobtail = out.whip = 0;
    return out;
  },
};

/** The share of the loops turned `t` seconds into the ease-in: from rest to the steady rate (matching it at LOOP_EASE). */
function ramp(t: number) {
  const u = t / LOOP_EASE;
  return (u * u * LOOP_EASE / 2) / (SOMERSAULT - LOOP_EASE);
}

/** Who does which moves (the special moves' species). The sperm whale has none on the schedule: it lifts its flukes on its sound-outs. */
export const SPECIAL_MOVES: Partial<Record<MarineModel, readonly MoveId[]>> = {
  'humpback-whale': ['humpback-breach', 'tail-slap', 'pec-slap'],
  orca: ['spy-hop', 'orca-breach'],
  'bottlenose-dolphin': ['porpoise'], 'common-dolphin': ['porpoise'], 'spinner-dolphin': ['porpoise'],
  'great-white-shark': ['great-white-breach'],
  'thresher-shark': ['tail-whip'],
  'reef-manta': ['somersault', 'manta-leap'], 'oceanic-manta': ['somersault', 'manta-leap'],
  // (Munk's devil ray leaps as the generic manta does, as mobulas do)
  manta: ['manta-leap'], 'munks-devil-ray': ['manta-leap'],
};
/** How likely each move is, against the others of its species (1 unless set): an orca's breach is rarer than its spy-hop. */
const WEIGHT: Partial<Record<MoveId, number>> = { 'orca-breach': 1 / 3, 'manta-leap': .7 };
/** The sounders that lift their flukes as a sound-out begins (not on the schedule). */
export const FLUKES_UP: readonly MarineModel[] = ['humpback-whale', 'sperm-whale'];

/**
 * The schedule: each animal makes its first move `first` seconds after it is in the scene (so one shows soon after the scene opens), then
 * one every `every` seconds (a range: two and a quarter minutes on average), one at a time in a scene, `gap` seconds at least between the
 * starts of any two. A move waits up to `window` seconds for room, and is otherwise put off by `retry` (`retryFirst` until the scene's
 * first move has shown).
 */
export const SCHEDULE = { first: [20, 45] as const, every: [90, 180] as const, gap: 30, window: 6, retry: [30, 60] as const, retryFirst: [8, 16] as const };

/** Seconds until an animal's next move (its `count`-th; the first, 0, within SCHEDULE.first, the rest SCHEDULE.every): varied, and the same for the same lane and seed. */
export const nextMoveIn = (lane: number, count: number, seed: number) => {
  const [least, most] = count ? SCHEDULE.every : SCHEDULE.first;
  return least + (most - least) * variation(lane * 5.3 + seed * 211 + 17, count);
};
/** Which of its species' moves an animal's `count`-th one is (null for a species without any): weighted, the same for the same lane and seed. */
export function pickMove(model: MarineModel, lane: number, count: number, seed: number): MoveId | null {
  const moves = SPECIAL_MOVES[model];
  if (!moves) return null;
  let total = 0;
  for (const move of moves) total += WEIGHT[move] ?? 1;
  let roll = variation(lane * 7.9 + seed * 173 + 29, count) * total;
  for (const move of moves) { roll -= WEIGHT[move] ?? 1; if (roll < 0) return move; }
  return moves[moves.length - 1];
}
