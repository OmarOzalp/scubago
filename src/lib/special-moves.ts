/**
 * The special moves (docs/marine-navigation.md, "Special moves"; docs/animal-moves.md for each species'): what every animal does now and
 * then, and when it is tapped. Leaps by a run-up steered to clear water (a whale's breach, a manta's leap, porpoising) are breach.ts's;
 * the rest are acts (acts.ts), the shared ones here and each species' own in species-moves.ts. Which animal does which, and how often, is
 * here too; marine-motion.ts runs them on its own clock, one move at a time in a scene.
 */
import { act, cues, hold, leap, restingPose, type Act, type ActPose, type Cue, type Keys } from './acts';
import { MOVES_OF, SPECIES_MOVES, SPECIES_MOVE_IDS, type SpeciesMoveId } from './species-moves';
import { smoothstep, TAU, variation } from './steering';
import type { MarineModel } from './swimming';

export type { Act, ActPose } from './acts';
/** The moves made in place: those several species share, and each species' own. */
type SharedAct = 'tail-slap' | 'pec-slap' | 'flukes-up' | 'spy-hop' | 'somersault';
export type ActId = SharedAct | SpeciesMoveId;
/** The leaps (breach.ts's configs, given to the species in marine-motion.ts's Movement.leaps). */
export type LeapMove = 'humpback-breach' | 'orca-breach' | 'great-white-breach' | 'manta-leap' | 'porpoise';
export type MoveId = ActId | LeapMove;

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
const at = (start: number, count: number, every: number, offset: number, strength: number, along = 0, out?: number): Cue[] =>
  cues(Array.from({ length: count }, (_, k) => start + k * every + offset), strength, along, out);

/** Slaps: three, each raised over 1.2 s and brought down in .4 s, 2.1 s apart, from 2 s in; a splash as each comes down. */
const SLAP = { start: 2, count: 3, every: 2.1, up: 1.2, down: .4 };
const SLAPS_END = SLAP.start + SLAP.count * SLAP.every;
/** The somersault's loops (backward: nose up and over), each this long (s), how tall each is (units), and the ease in and out of them. */
const LOOPS = 3, LOOP = 3.4, LOOP_UP = 1, LOOP_EASE = 1.6;
const SOMERSAULT = LOOPS * LOOP + 2 * LOOP_EASE;

const SHARED: Record<SharedAct, Act> = {
  // A humpback head down at the surface, lifting its tail stock and slapping its flukes down on the water.
  'tail-slap': act(SLAPS_END + 1.8, { anchor: 'surface', water: 1.6, up: .5, splashes: at(SLAP.start, SLAP.count, SLAP.every, SLAP.up + SLAP.down, .8, -.4) }, {
    pitch: [[0, 0], [2, .5], [SLAPS_END, .5], [SLAPS_END + 1.8, 0]],
    lift: [[0, 0], [2, .15], [SLAPS_END, .15], [SLAPS_END + 1.8, 0]],
    speed: [[0, 1], [1.5, .15], [SLAPS_END, .15], [SLAPS_END + 1.8, 1]],
    lobtail: beats(SLAP.start, SLAP.count, SLAP.every, SLAP.up, SLAP.down, -1),
  }),
  // A humpback rolled onto its side at the surface, raising its long flipper and slapping it down (the motion mirrors it either side).
  'pec-slap': act(SLAPS_END + 2, { anchor: 'surface', water: 1.4, up: .5, splashes: at(SLAP.start, SLAP.count, SLAP.every, SLAP.up + SLAP.down, .6, 0, 1.2) }, {
    roll: [[0, 0], [2, 1.4], [SLAPS_END, 1.4], [SLAPS_END + 2, 0]],
    lift: [[0, 0], [2, .1], [SLAPS_END, .1], [SLAPS_END + 2, 0]],
    speed: [[0, 1], [1.5, .2], [SLAPS_END, .2], [SLAPS_END + 2, 1]],
    pec: beats(SLAP.start, SLAP.count, SLAP.every, SLAP.up, SLAP.down, 0),
  }),
  // As a sound-out begins: it tips nose down, arching, and its flukes rise clear of the water as it goes under (its own height: the
  // breath going down and the dive take it down).
  'flukes-up': act(4.5, { water: 1.6, up: .5, splashes: cues([2.6], .35, -.4) }, {
    pitch: [[0, 0], [1.2, .9], [3.2, .9], [4.5, 0]],
    arch: [[0, 0], [1.2, .75], [3.2, .75], [4.5, 0]],
    speed: [[0, 1], [1.2, .6], [3.2, .6], [4.5, 1]],
  }),
  // An orca rising vertically at the surface until its head is out to the eyes, its flippers spread, turning a little to look round, then
  // sinking straight back.
  'spy-hop': act(8, { anchor: 'surface', water: 2, up: .5, splashes: [...cues([1.4], .35), ...cues([6.4], .3)] }, {
    pitch: [[0, 0], [1.6, -1.45], [5.6, -1.45], [7.2, -.3], [8, 0]],
    lift: [[0, 0], [1.6, -.45], [5.6, -.45], [8, 0]],
    speed: [[0, 1], [1.2, 0], [6, 0], [8, 1]], course: [[2, 0], [3.4, .7], [5.6, 0]], spread: [[1, 0], [2, .7], [5.4, .7], [6.8, 0]],
  }),
  // A manta feeding, its lobes unfurled, looping backward in place, its timeline its own (below).
  somersault: { duration: SOMERSAULT, anchor: 'depth', room: { water: 1.6, up: LOOP_UP / 2 }, splashes: [], sand: [], bubbles: [], response: 2, turns: false, pose: somersault },
};
export const ACTS = { ...SHARED, ...Object.fromEntries(SPECIES_MOVE_IDS.map((id) => [id, SPECIES_MOVES[id].act])) } as Record<ActId, Act>;

/**
 * A manta's somersault: slowed nearly to a stop, its lobes unfurled to feed, it loops backward LOOPS times (nose up and over), each loop
 * LOOP_UP tall and centred on its depth (it sinks half a loop as it starts and comes back up as it ends), easing into and out of the loops.
 * Its pitch goes once round per loop and is given within (-π, π].
 */
const RESTING = restingPose();
function somersault(t: number, out: ActPose) {
  const inside = t > 0 && t < SOMERSAULT;
  const turned = inside ? LOOPS * TAU * (t < LOOP_EASE ? ramp(t) : t > SOMERSAULT - LOOP_EASE ? 1 - ramp(SOMERSAULT - t) : (t - LOOP_EASE / 2) / (SOMERSAULT - LOOP_EASE)) : 0;
  Object.assign(out, RESTING);
  const into = inside ? smoothstep(0, LOOP_EASE, t) * (1 - smoothstep(SOMERSAULT - LOOP_EASE, SOMERSAULT, t)) : 0;
  out.lift = inside ? LOOP_UP * ((1 - Math.cos(turned)) / 2 - into / 2) : 0;
  out.pitch = inside ? Math.atan2(-Math.sin(turned), Math.cos(turned)) : null;
  out.speed = 1 - .8 * into;
  out.feed = into;
  return out;
}
/** The steered leaps as acts, for the close-up (/inspect), which has no sea to run up through: the same shapes as breach.ts's. */
const LEAP_LOOKS: Record<LeapMove, Act> = {
  'humpback-breach': leap({ lead: 2.6, air: 1.4, after: 3.4, apex: .22, exit: 1.25, land: 'side', twist: 1.6 }, {}, { spread: hold(2.2, 4.4, .8, .5) }),
  'orca-breach': leap({ lead: 2, air: 1.2, after: 3, apex: .3, exit: 1.2, land: 'side', twist: 1 }, {}, { kick: hold(.2, 2.2, 1, .4) }),
  'great-white-breach': leap({ lead: 2, air: 1.3, after: 3, apex: .5, exit: 1.35, land: 'side', twist: .8 }, {}, { kick: hold(.2, 2.4, 1.6, .4) }),
  'manta-leap': leap({ lead: 2, air: 1.1, after: 2.8, apex: .35, exit: 1.1, land: 'flat' }, {}, { kick: hold(.2, 2.6, 1.2, .5) }),
  porpoise: leap({ lead: 1, air: .7, after: 1.8, apex: .3, exit: .75, land: 'nose', count: 3, under: .9 }, {}, { kick: hold(.1, 4.8, 1.2, .4) }),
};
/** A move as an act, whichever it is. */
export const actOf = (id: MoveId): Act => (ACTS as Partial<Record<MoveId, Act>>)[id] ?? LEAP_LOOKS[id as LeapMove];
/** One close feeding loop where a three-loop path would leave clear water. */
export const SINGLE_LOOP: Act = {
  ...SHARED.somersault, duration: 5.6, room: { water: 1.6, up: .19 },
  pose(t, out) {
    const s = Math.min(1, Math.max(0, t / this.duration)), angle = TAU * smoothstep(0, 1, s);
    const feed = smoothstep(0, .23, s) * (1 - smoothstep(.77, 1, s));
    Object.assign(out, RESTING);
    out.lift = .19 * (1 - Math.cos(angle) - feed);
    out.pitch = s > 0 && s < 1 ? Math.atan2(-Math.sin(angle), Math.cos(angle)) : null;
    out.speed = 1 - .9 * feed; out.feed = feed;
    return out;
  },
};

/** The share of the loops turned `t` seconds into the ease-in: from rest to the steady rate (matching it at LOOP_EASE). */
function ramp(t: number) {
  const u = t / LOOP_EASE;
  return (u * u * LOOP_EASE / 2) / (SOMERSAULT - LOOP_EASE);
}

/** The moves several species share, and the steered leaps: who makes which, besides its species' own (species-moves.ts). */
const SHARED_MOVES: Partial<Record<MarineModel, readonly MoveId[]>> = {
  'humpback-whale': ['humpback-breach', 'tail-slap', 'pec-slap'],
  orca: ['spy-hop', 'orca-breach', 'tail-slap'],
  'bottlenose-dolphin': ['porpoise'], 'common-dolphin': ['porpoise'], 'spinner-dolphin': ['porpoise'],
  'great-white-shark': ['great-white-breach'],
  'reef-manta': ['somersault', 'manta-leap'], 'oceanic-manta': ['manta-leap', 'somersault'],
};
/** Who does which moves on the schedule. (The sperm whale lifts its flukes on its sound-outs, besides.) */
export const SPECIAL_MOVES: Partial<Record<MarineModel, readonly MoveId[]>> = Object.fromEntries(
  [...new Set([...Object.keys(SHARED_MOVES), ...Object.keys(MOVES_OF)] as MarineModel[])].map((model) => [model, [...(SHARED_MOVES[model] ?? []), ...(MOVES_OF[model] ?? [])]]));
/** How likely each move is, against the others of its species (1 unless set): an orca's breach is rarer than its spy-hop, and dolphins mostly porpoise. */
const WEIGHT: Partial<Record<MoveId, number>> = { 'orca-breach': .5, 'tail-slap': .5, 'pec-slap': .5, 'bubble-net': .7, 'manta-leap': .7, 'tail-walk': .5, 'pitch-poling': .7, 'spinning-leap': 1.5 };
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
