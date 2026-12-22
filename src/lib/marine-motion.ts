import { breachAirPitch, breachDuration, breachFlight, breachHeight, breachRoll, DOLPHIN_BREACH, GREAT_WHITE_BREACH, HUMPBACK_BREACH, MANTA_LEAP, ORCA_BREACH, PORPOISE, type BreachConfig, type BreachStage } from './breach';
import { KELP } from './kelp';
import { ENCOUNTER_COOLDOWN, PREPARE_SECONDS, SIGNATURES, type Encounter } from './encounters';
import { createShoreField, type IslandShape, type ShoreField, type ShoreSample } from './island-outline';
import { hullOf, hullTop, landReach, lowestMiddle, marginOf, POKE, shallowClearOf, stanceOf, tooShallowSteps, type Hull, type Stance } from './marine-bodies';
import { followerLane, GROUP_STYLES, type GroupStyle } from './marine-groups';
import { createPursuits, type Pursuit } from './marine-pursuits';
import { SWIM_RIGS, type SwimRigModel } from './marine-rigs';
import { OCEAN } from './ocean';
import { perfReport } from './perf-report';
import { DIVE_CYCLE, DIVE_DEPTH, diveIndex, laneOffset, PASS, sampleDive, SOUND, soundingCycle, surfaceShift, SWIM_LEVEL, type Dive } from './ocean-depth';
import { createReefLife, isReefModel, REEF_THREAT, type MarineHabitat, type ReefVisitor } from './reef-life';
import { SCHOOL_SHELF, shelfWater, type ShelfInput } from './shelf-water';
import { poseAct, restingPose, smaller, toneOf, type Act, type ActPose, type Cue } from './acts';
import { ACTS, FLUKES_UP, nextMoveIn, pickMove, SCHEDULE, SINGLE_LOOP, SPECIAL_MOVES, type LeapMove, type MoveId } from './special-moves';
import type { Gesture } from './gestures';
import { finish, type Steps } from './slices';
import { avoidShallows, createSeabed, edgeSide, FIELD_GRID, openedCells, SURFACE_Y, type OceanIsland, type Seabed, type Shallows } from './seabed';
import type { WaterExtent } from './seabed-lattice';
import { apparentShift, CARD_FOCUS_Z, clamp, ease, frame, OCEAN_GROWTH, roamFor, smoothstep, TAU, variation, viewBounds, viewHeight, WORLD, worldFor, wrap, type World } from './steering';
import type { MarineModel } from './swimming';
import { attackRoll, createTunaSchool, GREAT_WHITE_HUNT, SCHOOL_REACTIONS, SCHOOL_SLACK, SCHOOL_WATER, TUNA_MARGIN, TUNA_SCHOOL, type SchoolNeighbor } from './tuna-school';

export { WORLD } from './steering';

/**
 * One species on the island. `group` animals of it swim together as one (see marine-groups.ts):
 * the species' own animal leads, and the rest follow it. 1, the default, is a lone animal.
 */
export type MarineMember = {
  model: MarineModel; lane: number; group?: number;
  /** The species' id, for one that lives differently from its model's family (a nurse shark on the shark model, a guitarfish on the manta's): see stanceOf. */
  speciesId?: string;
};
/** An animal the scene draws: a species' leader (`index` 0, `leader` its own lane) or a follower in its group. */
export type MarineSwimmer = { model: MarineModel; lane: number; leader: number; index: number };
export { followerLane } from './marine-groups';
/**
 * `effort` drives artist swim clips (never below .65); `pace` is speed relative to the
 * species' cruise and drives procedural rigs. `turn` is the heading change in rad/s
 * (positive toward the animal's left), `speed` in world units/s, `climb` -1..1. `pitch` is the
 * body's pitch (rad, positive nose down) and `air` how far it is out of the water (0..1).
 * `speed` and `pace` are what it really covers over the ground (an animal held at the edge of its water slows its stroke, never beating its
 * tail at full pace against nothing). `thrust` is how hard it is speeding up (+) or easing off (-) toward the pace it is aiming for, a share
 * of its cruise (-1..2), and `intent` the turn it is setting itself to make (rad, -.8 to .8, positive to its left): both change smoothly, for
 * rigs that lean into what comes next.
 */
export type MarinePose = {
  x: number; y: number; z: number; heading: number; bank: number; effort: number; pace: number; turn: number; speed: number; climb: number;
  pitch: number; air: number;
  /**
   * Reef animals (reef-life.ts), and a floating sea otter: how settled, jetting and on the bottom it is (0..1, for its rig);
   * its color as (brightness, saturation, contrast); how much of its body is out of sight in a den
   * (shares of its length from the tail and from the head).
   */
  rest?: number; jet?: number; ground?: number; tone?: [number, number, number]; hide?: [number, number];
  /** The open water's animals: see above. */
  thrust?: number; intent?: number;
  /** Additional stroke effort while reacting, independent of ground speed. */
  kick?: number;
  /** A sailfish's sail, 0 (folded flat for a dash) to 1 (raised in a display); its rig's cruising setting unless set. */
  sail?: number;
  /**
   * 1 while passing deep under another group's animal that is drawn over it on screen (their footprints overlap), else 0: mostly hidden by
   * it, so the renderer may spare its swimming strokes for now, and on the lite tier not draw it (animated-marine.tsx).
   */
  covered?: number;
  /** A special move's rig inputs (special-moves.ts; marine-rigs.ts SwimDrive): a whale's arch, flipper and fluke slaps, a thresher's tail-whip, a manta feeding. */
  arch?: number; pec?: number; lobtail?: number; whip?: number; feed?: number;
  /** What its body does besides in a special move (gestures.ts). */
  gesture?: Readonly<Gesture>;
  /** Dark bands running over it from tail to head (the reef's cephalopods): how far they have run (bands), and how strong they are (0..1). */
  cloud?: [number, number];
};

/**
 * What an act asks for, worked out once per act: how far it takes an animal (`travel`, in seconds of its cruise: its pace through the act,
 * added up); the lowest and highest its lift takes it from where it starts (units), and its rise (body lengths); and its way at PATH_STEPS + 1
 * moments through it: how far on it is (`f`) and to its left (`s`), in seconds of its cruise, how far it has been moved along besides (body
 * lengths, `mf` and `ms`), its height then (acts.ts `up`, `down` and `rise`), and how far it has turned and rolled (rad).
 */
type ActProfile = { travel: number; lowest: number; highest: number; deepest: number; tallest: number; surfaces: boolean; path: { f: number; s: number; mf: number; ms: number; up: number; down: number; rise: number; turned: number; roll: number }[] };
const ACT_PROFILE = new Map<Act, ActProfile>(), PATH_STEPS = 20;
function profileOf(act: Act) {
  let profile = ACT_PROFILE.get(act);
  if (!profile) {
    const pose = restingPose(), each = 5, steps = each * PATH_STEPS;
    profile = { travel: 0, lowest: 0, highest: 0, deepest: 0, tallest: 0, surfaces: false, path: [{ f: 0, s: 0, mf: 0, ms: 0, up: 0, down: 0, rise: 0, turned: 0, roll: 0 }] };
    let f = 0, s = 0, mf = 0, ms = 0, ahead = 0;
    for (let k = 0; k < steps; k++) {
      act.pose((k + .5) / steps * act.duration, pose);
      const way = pose.speed * act.duration / steps, moved = pose.ahead - ahead, c = Math.cos(pose.course), n = Math.sin(pose.course);
      ahead = pose.ahead;
      f += way * c; s += way * n; mf += moved * c; ms += moved * n;
      profile.travel += way;
      profile.lowest = Math.min(profile.lowest, pose.lift); profile.highest = Math.max(profile.highest, pose.lift);
      profile.deepest = Math.min(profile.deepest, pose.rise); profile.tallest = Math.max(profile.tallest, pose.rise);
      if (pose.up > .5) profile.surfaces = true;
      if ((k + 1) % each === 0) profile.path.push({ f, s, mf, ms, up: pose.up, down: pose.down, rise: pose.rise, turned: pose.course, roll: pose.roll });
    }
    ACT_PROFILE.set(act, profile);
  }
  return profile;
}
/** An act made smaller for where it has no room (acts.ts `smaller`), made once for each: half as big, then a third. */
const SMALLER = new Map<Act, readonly Act[]>();
function smallerOf(act: Act) {
  let made = SMALLER.get(act);
  if (!made) SMALLER.set(act, made = [smaller(act, .6), smaller(act, .35)]);
  return made;
}
/**
 * How a species moves through the scene; its swimming gait (stroke rate and amplitude) lives in
 * src/lib/marine-rigs.ts. Distances are world units: the island is about 4.3 across.
 */
export type Movement = {
  /** Cruising speed (units/s), slow speed changes (fraction and period in s) and occasional surges (fraction of cruise). */
  cruise: number; swing: number; swingPeriod: number; surge: number;
  /** Top turn rate (rad/s), and how quickly its heading settles onto a new course (1/s): low values give wide, lazy arcs. */
  turnRate: number; turnEase: number;
  /** Roll into turns: rad per rad/s of turn, the largest roll, how quickly roll follows (1/s), and an occasional lazy roll (rad). */
  bank: number; bankMax: number; bankEase: number; lazyRoll: number;
  /** Resting roll (rad): the ocean sunfish drifts tilted onto its side (its keel toward the open sea, whichever way round it goes: `tiltOf`). */
  tilt: number;
  /**
   * It swims rolled onto its side, one side and then the other: a great hammerhead spends most of its time 50 to 75 degrees over, its tall
   * dorsal fin lifting it like a wing (Payne et al. 2016). How far (rad), and seconds to a side; upright for a moment as it changes over.
   */
  sideways?: { roll: number; every: number };
  /** Footprint seen from above, most of the fins included: half its length and half its width (units). */
  halfLength: number; halfWidth: number;
  /** Gap it tries to keep between its footprint and other animals' (units), and how readily it steers for it (0–1). */
  personalSpace: number; avoidance: number;
  /** Closest its center comes to the island's shore (units), and how much farther out it likes to roam: [inner, outer]. */
  islandClearance: number; roam: readonly [number, number];
  /** How the roaming distance changes: period (s), and 0 (smooth drift) to 1 (hold a line, then cross over decisively). */
  roamPeriod: number; patrol: number;
  /** Depth offset (units, negative is deeper) and vertical drift: amplitude (units) and period (s). */
  depth: number; bob: number; bobPeriod: number;
  /** A slow meander of its course (rad either way) and its period (s): curious, curving paths instead of a steady line. */
  weave?: number; weavePeriod?: number;
  /**
   * Air-breathers come up to the surface now and then: a breath every `every` seconds (skipped while
   * a dive is near), rising and sinking back over `rise` seconds each and staying up for `hold`,
   * with its middle `clearance` units below the calm surface. With `float` (0 to 1) it rolls onto its
   * back once it is up and rests there, drifting (a sea otter): most of its time, with a long `hold`.
   */
  breathe?: { every: number; rise: number; hold: number; clearance: number; float?: number };
  /**
   * The blow a whale or dolphin sends up as it breaks the surface for a breath (marine-splashes.tsx draws it, over its breath's ring):
   * how high the spray rises (units) and how wide it spreads at the top (units), leaning `lean` (rad from upright) forward and to its
   * left (a sperm whale's one blowhole is at the front left of its head, and its low, bushy blow angles forward-left).
   */
  blow?: { height: number; width: number; lean?: number };
  /**
   * A sounder (the whales, dolphins, seals and sea lions, the dugong, the turtles): on every second dive cycle it sounds out (ocean-depth.ts),
   * right after a breath at the surface: all the way down out of sight, slowing to half its cruise down there, and back up near where it
   * went down. Never two groups at once, and not in a scene's first FIRST_SOUND seconds. Its other dives are deep passes, as everyone's are.
   */
  sounds?: boolean;
  /** How far its body pitches with its rise and fall (rad per unit/s; the default is .35). */
  pitch?: number;
  /** Now and then a breath becomes a leap clear of the water (see breach.ts). */
  breach?: BreachConfig;
  /** Its special moves' leaps (special-moves.ts), each with its own settings (breach.ts): made on the schedule, not rolled on a breath. */
  leaps?: Partial<Record<LeapMove, BreachConfig>>;
  /**
   * Now and then it stops, then dashes away: every `every` seconds it slows to `slow` of its cruise
   * and hangs there for `hold` seconds (a pause ends and it swims on a while before the next: `hold + dash + 2 < every`) (a barracuda lurking; a sailfish rolling `roll` rad onto its side
   * to show off its sail), then dashes off at `burst` times its cruise for `dash` seconds. With `sail`
   * the sail stands fully raised while it slows and folds flat for the dash. A group pauses with its leader.
   */
  pause?: { every: number; hold: number; slow: number; burst: number; dash: number; roll?: number; sail?: boolean };
  /** A playful full roll about its own length, now and then (about every `every` seconds), taking `time` seconds (a sea lion). */
  barrel?: { every: number; time: number };
  /**
   * How far it rocks back and forth with the surge (units): small animals in the shallows sway with
   * the water, in step with the kelp (see kelp-forest.tsx). Only how it is drawn, not where it steers.
   */
  sway?: number;
  /**
   * Where it lives: the open water around the island (the default, steered here), or on the reef
   * itself (reef-life.ts, which has the reef animals' behavior; the fields above only give their size).
   */
  habitat?: MarineHabitat;
};

const FAMILY: Movement = {
  cruise: .36, swing: .17, swingPeriod: TAU / .19, surge: 0, turnRate: .38, turnEase: .5, bank: .48, bankMax: .3, bankEase: 2, lazyRoll: 0, tilt: 0,
  halfLength: 1.1, halfWidth: .4, personalSpace: .25, avoidance: .8, islandClearance: .95, roam: [.3, 1], roamPeriod: 60, patrol: 0,
  depth: 0, bob: .045, bobPeriod: TAU / .31,
};
export const MOVEMENT: Record<MarineModel, Movement> = {
  // Enormous and unhurried: steady speed, very wide arcs, stays well offshore and barely yields to anything.
  'whale-shark': {
    cruise: .27, swing: .06, swingPeriod: 44, surge: 0, turnRate: .17, turnEase: .25, bank: .35, bankMax: .09, bankEase: .6, lazyRoll: 0, tilt: 0,
    halfLength: 1.4, halfWidth: .6, personalSpace: .2, avoidance: .35, islandClearance: 1.3, roam: [.4, .95], roamPeriod: 90, patrol: 0,
    depth: -.18, bob: .065, bobPeriod: 27,
  },
  // Medium cruise with confident curves, happy closer to shore, and the occasional lazy roll onto one side.
  'tiger-shark': {
    cruise: .41, swing: .14, swingPeriod: 30, surge: 0, turnRate: .38, turnEase: .5, bank: .5, bankMax: .2, bankEase: 1.3, lazyRoll: .16, tilt: 0,
    halfLength: 1.1, halfWidth: .42, personalSpace: .25, avoidance: .8, islandClearance: .85, roam: [.2, .8], roamPeriod: 55, patrol: .2,
    depth: -.04, bob: .04, bobPeriod: 19,
  },
  // Fast and maneuverable (only the mako is quicker): holds a line, then turns decisively, with powerful surges and,
  // now and then, a brief gather and a sudden burst of speed.
  'great-white-shark': {
    cruise: .54, swing: .07, swingPeriod: 26, surge: .35, turnRate: .5, turnEase: .7, bank: .42, bankMax: .2, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: 1.15, halfWidth: .45, personalSpace: .3, avoidance: .9, islandClearance: .95, roam: [.4, 1.1], roamPeriod: 45, patrol: .85,
    depth: -.08, bob: .03, bobPeriod: 21, pause: { every: 38, hold: .8, slow: .75, burst: 2.3, dash: 1.8 }, leaps: { 'great-white-breach': GREAT_WHITE_BREACH },
  },
  // The fastest shark: it cruises fast through open water in long, straight runs, with sudden bursts of speed, banking
  // hard into quick turns.
  'shortfin-mako': {
    cruise: .62, swing: .06, swingPeriod: 24, surge: .3, turnRate: .6, turnEase: .75, bank: .5, bankMax: .26, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: 1.15, halfWidth: .4, personalSpace: .3, avoidance: .9, islandClearance: .95, roam: [.45, 1.15], roamPeriod: 40, patrol: .85,
    depth: -.06, bob: .03, bobPeriod: 19,
  },
  // A bold patroller of the outer reef's drop-offs: it cruises the wall at mid-depth in long, confident passes and comes
  // in close to look, then turns away.
  'silvertip-shark': {
    cruise: .5, swing: .1, swingPeriod: 24, surge: .16, turnRate: .5, turnEase: .65, bank: .5, bankMax: .22, bankEase: 1.8, lazyRoll: .03, tilt: 0,
    halfLength: .98, halfWidth: .4, personalSpace: .28, avoidance: .85, islandClearance: .95, roam: [.4, 1.1], roamPeriod: 38, patrol: .65,
    depth: -.08, bob: .03, bobPeriod: 18, weave: .1, weavePeriod: 14,
  },
  // A gentle giant cruising slowly near the surface, mouth agape to sieve the plankton, in long, lazy straight runs and
  // wide, slow turns.
  'basking-shark': {
    cruise: .26, swing: .06, swingPeriod: 40, surge: 0, turnRate: .2, turnEase: .3, bank: .35, bankMax: .1, bankEase: .7, lazyRoll: 0, tilt: 0,
    halfLength: 1.3, halfWidth: .55, personalSpace: .2, avoidance: .4, islandClearance: 1.2, roam: [.4, 1], roamPeriod: 80, patrol: 0,
    depth: .1, bob: .04, bobPeriod: 25,
  },
  // Underwater flight: wide weaving turns with deep banks, long climbs and descents, fairly close to the reef.
  'reef-manta': {
    cruise: .33, swing: .2, swingPeriod: 12, surge: 0, turnRate: .3, turnEase: .45, bank: 1.9, bankMax: .38, bankEase: 1.1, lazyRoll: 0, tilt: 0,
    halfLength: .7, halfWidth: 1, personalSpace: .25, avoidance: .8, islandClearance: 1.2, roam: [.1, .8], roamPeriod: 50, patrol: 0,
    depth: .06, bob: .12, bobPeriod: 17, leaps: { 'manta-leap': MANTA_LEAP },
  },
  // Slow, heavy and a little clumsy: drifts tilted on its side through deeper water, turning reluctantly.
  'mola-mola': {
    cruise: .23, swing: .1, swingPeriod: 37, surge: 0, turnRate: .16, turnEase: .25, bank: .25, bankMax: .07, bankEase: .5, lazyRoll: 0, tilt: .95,
    halfLength: .8, halfWidth: .95, personalSpace: .2, avoidance: .5, islandClearance: 1.25, roam: [.3, .85], roamPeriod: 80, patrol: 0,
    depth: -.12, bob: .085, bobPeriod: 23,
  },
  // Calm and fairly agile: cruises over the shallows close to shore, yielding readily to bigger animals.
  'green-turtle': {
    cruise: .37, swing: .12, swingPeriod: 20, surge: 0, turnRate: .4, turnEase: .55, bank: .6, bankMax: .14, bankEase: 1.5, lazyRoll: 0, tilt: 0,
    halfLength: .55, halfWidth: .6, personalSpace: .2, avoidance: 1, islandClearance: .9, roam: [0, .45], roamPeriod: 45, patrol: 0,
    depth: .12, bob: .06, bobPeriod: 15,
    breathe: { every: 55, rise: 3.4, hold: 2.6, clearance: .12 }, pitch: .6, sounds: true,
  },
  // Agile and curious: medium speed with smooth, fairly tight arcs that meander in and out, a moderate
  // bank, mid-water, a little closer to shore than the whale shark.
  'scalloped-hammerhead': {
    cruise: .43, swing: .12, swingPeriod: 24, surge: .08, turnRate: .52, turnEase: .82, bank: .62, bankMax: .24, bankEase: 1.8, lazyRoll: 0, tilt: 0,
    halfLength: 1.05, halfWidth: .36, personalSpace: .25, avoidance: .85, islandClearance: 1, roam: [.25, 1], roamPeriod: 36, patrol: 0,
    depth: -.1, bob: .05, bobPeriod: 16, weave: .26, weavePeriod: 13,
  },
  // A solitary hunter low over the sand: it cruises in long sweeps, swinging its hammer to scan the bottom for rays,
  // and turns tight and sudden when it finds one.
  'great-hammerhead': {
    cruise: .4, swing: .14, swingPeriod: 22, surge: .1, turnRate: .58, turnEase: .85, bank: .65, bankMax: .28, bankEase: 1.8, lazyRoll: 0, tilt: 0,
    halfLength: 1.15, halfWidth: .4, personalSpace: .3, avoidance: .85, islandClearance: 1, roam: [.25, 1.05], roamPeriod: 40, patrol: .4,
    depth: -.16, bob: .04, bobPeriod: 18, weave: .3, weavePeriod: 12, sideways: { roll: 1.02, every: 40 },
  },
  // Playful and athletic: medium-fast with short bursts, the most agile turns, gentle banks, swimming
  // highest and rising and falling the most, and coming up to breathe now and then.
  'bottlenose-dolphin': {
    cruise: .47, swing: .16, swingPeriod: 14, surge: .3, turnRate: .62, turnEase: .9, bank: .75, bankMax: .3, bankEase: 1.6, lazyRoll: .08, tilt: 0,
    halfLength: .8, halfWidth: .26, personalSpace: .25, avoidance: 1, islandClearance: .85, roam: [.1, .9], roamPeriod: 30, patrol: 0,
    depth: .16, bob: .1, bobPeriod: 11, weave: .2, weavePeriod: 9,
    breathe: { every: 26, rise: 3.2, hold: 1.8, clearance: .2 }, blow: { height: .14, width: .1 }, pitch: 1.3, breach: DOLPHIN_BREACH, sounds: true, leaps: { porpoise: PORPOISE },
  },
  // Fast and restless, racing in a tight pod: quick, short breaths at the surface, sharp turns and leaps, never still.
  'common-dolphin': {
    cruise: .55, swing: .16, swingPeriod: 12, surge: .35, turnRate: .7, turnEase: 1, bank: .8, bankMax: .32, bankEase: 1.8, lazyRoll: .08, tilt: 0,
    halfLength: .78, halfWidth: .24, personalSpace: .22, avoidance: 1, islandClearance: .85, roam: [.15, .95], roamPeriod: 26, patrol: 0,
    depth: .14, bob: .1, bobPeriod: 9, weave: .2, weavePeriod: 8,
    breathe: { every: 20, rise: 3, hold: 1.4, clearance: .2 }, pitch: 1.4, breach: DOLPHIN_BREACH, sounds: true, leaps: { porpoise: PORPOISE },
  },
  // A pod resting by day in a sheltered bay: they swim slowly together, close and in step, rolling over now and then
  // (the spin they are named for, made underwater), and leap clear as they wake.
  'spinner-dolphin': {
    cruise: .42, swing: .14, swingPeriod: 13, surge: .25, turnRate: .62, turnEase: .9, bank: .75, bankMax: .3, bankEase: 1.6, lazyRoll: .06, tilt: 0,
    halfLength: .74, halfWidth: .22, personalSpace: .2, avoidance: 1, islandClearance: .85, roam: [.1, .9], roamPeriod: 28, patrol: 0,
    depth: .15, bob: .09, bobPeriod: 10, weave: .2, weavePeriod: 9,
    breathe: { every: 22, rise: 3, hold: 1.5, clearance: .2 }, pitch: 1.3, breach: DOLPHIN_BREACH, barrel: { every: 22, time: 1.2 }, sounds: true, leaps: { porpoise: PORPOISE },
  },
  // A lurker: hangs almost motionless in mid-water for long spells (only its fins scull), then shoots
  // off in a short, fast dash before settling into an easy cruise. Alone, slender and silver.
  'great-barracuda': {
    cruise: .34, swing: .1, swingPeriod: 21, surge: 0, turnRate: .45, turnEase: .6, bank: .4, bankMax: .14, bankEase: 1.6, lazyRoll: 0, tilt: 0,
    halfLength: .8, halfWidth: .13, personalSpace: .25, avoidance: .85, islandClearance: .8, roam: [.1, .75], roamPeriod: 40, patrol: .5,
    depth: -.04, bob: .025, bobPeriod: 24,
    pause: { every: 24, hold: 7, slow: .07, burst: 2.6, dash: 1.4 },
  },
  // The fastest fish: cruises fast and straight high in the water, far offshore, the sail half raised.
  // Now and then it slows, raises the sail fully and rolls onto its side to show it off, then folds it
  // flat and bursts away.
  sailfish: {
    cruise: .55, swing: .08, swingPeriod: 25, surge: .15, turnRate: .5, turnEase: .65, bank: .55, bankMax: .22, bankEase: 1.8, lazyRoll: 0, tilt: 0,
    halfLength: 1.1, halfWidth: .18, personalSpace: .3, avoidance: .85, islandClearance: 1.05, roam: [.35, 1.1], roamPeriod: 50, patrol: .6,
    depth: .12, bob: .03, bobPeriod: 18,
    pause: { every: 32, hold: 4.5, slow: .42, burst: 2.3, dash: 2.2, roll: .5, sail: true },
  },
  // Playful and acrobatic: quick, twisting, with tight turns and deep banks, swimming high in the water,
  // a full barrel roll now and then, and up to the surface to breathe; usually two or three together.
  'california-sea-lion': {
    cruise: .46, swing: .2, swingPeriod: 10, surge: .25, turnRate: .75, turnEase: 1, bank: .9, bankMax: .45, bankEase: 2.2, lazyRoll: 0, tilt: 0,
    halfLength: .7, halfWidth: .3, personalSpace: .2, avoidance: 1, islandClearance: .8, roam: [0, .8], roamPeriod: 26, patrol: 0,
    depth: .15, bob: .09, bobPeriod: 9, weave: .3, weavePeriod: 7,
    breathe: { every: 30, rise: 2.6, hold: 1.4, clearance: .18 }, pitch: 1, barrel: { every: 16, time: 1.5 }, sounds: true,
  },
  // Flies with steady, deep wingbeats in mid-water, banking gracefully through wide turns; usually a
  // squadron of three or four keeping formation.
  'spotted-eagle-ray': {
    cruise: .36, swing: .1, swingPeriod: 16, surge: 0, turnRate: .34, turnEase: .5, bank: 1.4, bankMax: .32, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .5, halfWidth: .7, personalSpace: .25, avoidance: .8, islandClearance: 1, roam: [.15, .9], roamPeriod: 44, patrol: 0,
    depth: -.02, bob: .07, bobPeriod: 15,
  },
  // Drifts slowly just under the surface, pulsing along on lazy, meandering courses; a swarm of them,
  // yielding to everything.
  'golden-jellyfish': {
    cruise: .08, swing: .3, swingPeriod: 9, surge: 0, turnRate: .14, turnEase: .3, bank: 0, bankMax: 0, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .25, halfWidth: .25, personalSpace: .1, avoidance: 1, islandClearance: .7, roam: [0, .75], roamPeriod: 70, patrol: 0,
    depth: .2, bob: .05, bobPeriod: 8, weave: .45, weavePeriod: 23,
  },
  // The Open Ocean's animals keep well out from the island, in the deep blue around it.
  // The biggest animal here and a graceful one: slow, sweeping arcs banked on its long flippers, an
  // occasional lazy roll that shows a flipper, and up to the surface now and then to breathe.
  'humpback-whale': {
    cruise: .3, swing: .1, swingPeriod: 34, surge: 0, turnRate: .2, turnEase: .3, bank: .55, bankMax: .2, bankEase: .7, lazyRoll: .14, tilt: 0,
    halfLength: 1.55, halfWidth: .75, personalSpace: .3, avoidance: .4, islandClearance: 1.45, roam: [.45, 1.05], roamPeriod: 95, patrol: 0,
    depth: -.14, bob: .07, bobPeriod: 26,
    breathe: { every: 30, rise: 3.6, hold: 2, clearance: .26 }, blow: { height: .95, width: .5 }, pitch: .55, sounds: true, leaps: { 'humpback-breach': HUMPBACK_BREACH },
  },
  // Sleek and quick for a whale, a loner far offshore: it travels in long, gently curving lines, comes up briefly, rolling its
  // pointed head and hooked dorsal fin through the surface, and slips back down without lifting its flukes.
  'common-minke-whale': {
    cruise: .38, swing: .1, swingPeriod: 28, surge: .05, turnRate: .26, turnEase: .36, bank: .5, bankMax: .18, bankEase: .8, lazyRoll: .06, tilt: 0,
    halfLength: 1.25, halfWidth: .5, personalSpace: .3, avoidance: .45, islandClearance: 1.35, roam: [.45, 1.1], roamPeriod: 80, patrol: 0,
    depth: -.1, bob: .06, bobPeriod: 24,
    breathe: { every: 24, rise: 3.2, hold: 1.4, clearance: .24 }, pitch: .5, sounds: true,
  },
  // Slow and straight, the least inclined to turn of all: holds its course in long lines far offshore,
  // deep down, and lingers at the surface longest of the air-breathers when it comes up to breathe.
  'sperm-whale': {
    cruise: .26, swing: .06, swingPeriod: 40, surge: 0, turnRate: .15, turnEase: .25, bank: .3, bankMax: .08, bankEase: .6, lazyRoll: 0, tilt: 0,
    halfLength: 1.5, halfWidth: .35, personalSpace: .3, avoidance: .4, islandClearance: 1.5, roam: [.5, 1.1], roamPeriod: 100, patrol: .5,
    depth: -.2, bob: .05, bobPeriod: 30,
    breathe: { every: 34, rise: 3.8, hold: 3.2, clearance: .24 }, blow: { height: .55, width: .42, lean: .75 }, pitch: .45, sounds: true,
  },
  // A slow, persistent, inquisitive cruiser of the surface waters: its great pectorals held out like
  // wings, it meanders in wide curves high in the water, far out, now and then rolling a little to look.
  'oceanic-whitetip': {
    cruise: .38, swing: .08, swingPeriod: 28, surge: .06, turnRate: .36, turnEase: .45, bank: .45, bankMax: .16, bankEase: 1.2, lazyRoll: .06, tilt: 0,
    halfLength: 1.05, halfWidth: .55, personalSpace: .3, avoidance: .75, islandClearance: 1.15, roam: [.4, 1.15], roamPeriod: 50, patrol: .3,
    depth: .06, bob: .035, bobPeriod: 20, weave: .16, weavePeriod: 17,
  },
  // A slender, graceful wanderer of the open ocean: it cruises slowly in long, meandering sweeps high in the water, far out,
  // its long pectorals held out like wings, now and then putting on a little burst of speed.
  'blue-shark': {
    cruise: .36, swing: .1, swingPeriod: 24, surge: .12, turnRate: .4, turnEase: .48, bank: .5, bankMax: .18, bankEase: 1.2, lazyRoll: .04, tilt: 0,
    halfLength: 1.05, halfWidth: .5, personalSpace: .3, avoidance: .75, islandClearance: 1.15, roam: [.4, 1.15], roamPeriod: 46, patrol: .3,
    depth: .08, bob: .035, bobPeriod: 20, weave: .2, weavePeriod: 15,
  },
  // An ocean wanderer: powerful, steady strokes of its long front flippers carry it in long, gently
  // curving lines well offshore, deeper than the green turtle and much less inclined to turn.
  'leatherback-turtle': {
    cruise: .4, swing: .08, swingPeriod: 24, surge: 0, turnRate: .3, turnEase: .42, bank: .5, bankMax: .12, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .7, halfWidth: .8, personalSpace: .25, avoidance: .9, islandClearance: 1.2, roam: [.4, 1.1], roamPeriod: 70, patrol: 0,
    depth: -.03, bob: .07, bobPeriod: 22,
    breathe: { every: 70, rise: 4, hold: 2.6, clearance: .12 }, pitch: .6, sounds: true,
  },
  // The reef manta's flight, larger and statelier, out in the open water: wide weaving turns on deep
  // banks, long climbs and descents.
  'oceanic-manta': {
    cruise: .3, swing: .16, swingPeriod: 16, surge: 0, turnRate: .25, turnEase: .4, bank: 1.7, bankMax: .34, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .83, halfWidth: 1.18, personalSpace: .25, avoidance: .75, islandClearance: 1.35, roam: [.3, 1], roamPeriod: 60, patrol: 0,
    depth: -.04, bob: .085, bobPeriod: 20, leaps: { 'manta-leap': MANTA_LEAP },
  },
  // The Kelp Forest's animals (they live at its island; docs/kelp-forest.md).
  // Curious and supple: glides in long arcs through the kelp in mid-water, banking and twisting, and
  // comes up to breathe now and then.
  'harbor-seal': {
    cruise: .36, swing: .18, swingPeriod: 13, surge: .2, turnRate: .62, turnEase: .85, bank: .85, bankMax: .4, bankEase: 2, lazyRoll: .1, tilt: 0,
    halfLength: .65, halfWidth: .22, personalSpace: .2, avoidance: .95, islandClearance: .75, roam: [0, .9], roamPeriod: 30, patrol: 0,
    depth: .02, bob: .08, bobPeriod: 10, weave: .28, weavePeriod: 9,
    breathe: { every: 36, rise: 2.8, hold: 2.4, clearance: .14 }, pitch: .9, sounds: true,
  },
  // Floats on its back in the canopy most of the time, drifting and grooming, then rolls over and dives
  // to forage on the bottom, and comes back up to float again; usually a few rafting together.
  'sea-otter': {
    cruise: .3, swing: .2, swingPeriod: 9, surge: .15, turnRate: .7, turnEase: .9, bank: .7, bankMax: .35, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .5, halfWidth: .2, personalSpace: .15, avoidance: 1, islandClearance: .6, roam: [0, .7], roamPeriod: 34, patrol: 0,
    depth: -.06, bob: .06, bobPeriod: 8, weave: .3, weavePeriod: 8,
    // Its breath is its whole time up between dives (see floatBreath): `every` and `hold` go unused.
    breathe: { every: 30, rise: 2.6, hold: 0, clearance: .03, float: 1 }, pitch: 1,
  },
  // Guards its patch of reef: hovers in place among the kelp near the rocks, rowing with its pectorals,
  // darts a little way and hangs again; it rocks with the surge.
  garibaldi: {
    cruise: .14, swing: .3, swingPeriod: 7, surge: 0, turnRate: 1.2, turnEase: 1.2, bank: .3, bankMax: .15, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .25, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 26, patrol: 0,
    depth: .2, bob: .03, bobPeriod: 6, weave: .5, weavePeriod: 5, sway: .05,
    pause: { every: 9, hold: 4, slow: .1, burst: 2.6, dash: .7 },
  },
  // Hardly swims: drifts slowly near the bottom by the kelp, swaying with the surge like the weed it
  // pretends to be.
  'leafy-seadragon': {
    cruise: .04, swing: .4, swingPeriod: 11, surge: 0, turnRate: .2, turnEase: .35, bank: .2, bankMax: .1, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .28, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .4], roamPeriod: 60, patrol: 0,
    depth: .2, bob: .03, bobPeriod: 12, weave: .5, weavePeriod: 21, sway: .07,
  },
  // Drifts through the weed like a stray frond: barely moving, swaying with the swell, turning slowly to hunt.
  'weedy-seadragon': {
    cruise: .05, swing: .4, swingPeriod: 12, surge: 0, turnRate: .22, turnEase: .35, bank: .2, bankMax: .1, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .3, halfWidth: .08, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .45], roamPeriod: 60, patrol: 0,
    depth: .2, bob: .03, bobPeriod: 13, weave: .5, weavePeriod: 19, sway: .07,
  },
  // A pod on patrol: strong and purposeful, holding a line along the outside of the kelp, surfacing
  // together to breathe.
  orca: {
    cruise: .5, swing: .1, swingPeriod: 20, surge: .2, turnRate: .42, turnEase: .65, bank: .5, bankMax: .22, bankEase: 1.6, lazyRoll: .06, tilt: 0,
    halfLength: 1.15, halfWidth: .45, personalSpace: .3, avoidance: .6, islandClearance: 1.25, roam: [.35, 1.1], roamPeriod: 45, patrol: .5,
    depth: -.06, bob: .06, bobPeriod: 16,
    breathe: { every: 30, rise: 3.2, hold: 2.2, clearance: .2 }, blow: { height: .45, width: .24 }, pitch: .8, sounds: true, leaps: { 'orca-breach': ORCA_BREACH },
  },
  // A family pod far offshore: they travel steadily side by side, come up together and lie at the surface a while (logging),
  // their round heads and hooked fins showing, then dive deep for squid.
  'short-finned-pilot-whale': {
    cruise: .36, swing: .08, swingPeriod: 30, surge: .05, turnRate: .32, turnEase: .42, bank: .5, bankMax: .18, bankEase: .9, lazyRoll: .06, tilt: 0,
    halfLength: 1.05, halfWidth: .5, personalSpace: .25, avoidance: .5, islandClearance: 1.2, roam: [.4, 1.1], roamPeriod: 70, patrol: 0,
    depth: -.06, bob: .05, bobPeriod: 22,
    breathe: { every: 26, rise: 3.2, hold: 2.8, clearance: .2 }, pitch: .7, sounds: true,
  },
  // The Volcanic Pinnacle's animals (they live at its island; docs/volcanic-pinnacle.md).
  // Swims at the surface close to the shore, head held high, sweeping its tail; dives briefly, comes
  // back up and lingers there, and now and then hangs still, drifting with the swell.
  'marine-iguana': {
    cruise: .15, swing: .25, swingPeriod: 11, surge: 0, turnRate: .55, turnEase: .7, bank: .25, bankMax: .1, bankEase: 1.5, lazyRoll: 0, tilt: 0,
    halfLength: .46, halfWidth: .13, personalSpace: .15, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 30, patrol: 0,
    depth: .48, bob: .03, bobPeriod: 9, weave: .35, weavePeriod: 10, sway: .04,
    breathe: { every: 14, rise: 1.8, hold: 8, clearance: .05 }, pitch: .7,
    pause: { every: 21, hold: 5, slow: .15, burst: 1.6, dash: 1.2 },
  },
  // A confident patroller of the island's drop-offs: steady and purposeful, close in along the reef
  // edge, swinging out and back, the occasional surge.
  'galapagos-shark': {
    cruise: .45, swing: .1, swingPeriod: 26, surge: .15, turnRate: .45, turnEase: .6, bank: .5, bankMax: .2, bankEase: 1.6, lazyRoll: .05, tilt: 0,
    halfLength: 1.05, halfWidth: .42, personalSpace: .28, avoidance: .85, islandClearance: .9, roam: [.15, .95], roamPeriod: 40, patrol: .45,
    depth: -.06, bob: .035, bobPeriod: 19, weave: .12, weavePeriod: 15,
  },
  // Graceful and unhurried: long, wide arcs out in the blue and deeper down, the great tail sweeping
  // behind; it swings in toward the island now and then.
  'thresher-shark': {
    cruise: .38, swing: .1, swingPeriod: 30, surge: .1, turnRate: .34, turnEase: .45, bank: .5, bankMax: .2, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: 1.35, halfWidth: .48, personalSpace: .3, avoidance: .8, islandClearance: 1.1, roam: [.3, 1.05], roamPeriod: 55, patrol: .3,
    depth: -.12, bob: .04, bobPeriod: 21, weave: .14, weavePeriod: 19,
  },
  // A hunting pack: fast and direct, cutting across in tight formation, easing off, then charging in a
  // burst after prey.
  'giant-trevally': {
    cruise: .5, swing: .14, swingPeriod: 15, surge: .2, turnRate: .62, turnEase: .85, bank: .45, bankMax: .2, bankEase: 2.2, lazyRoll: 0, tilt: 0,
    halfLength: .46, halfWidth: .16, personalSpace: .2, avoidance: .9, islandClearance: .75, roam: [.1, .85], roamPeriod: 34, patrol: .4,
    depth: .02, bob: .04, bobPeriod: 13, weave: .18, weavePeriod: 11,
    pause: { every: 22, hold: 2.5, slow: .55, burst: 2.2, dash: 1.3 },
  },
  // Keeps to the rocks in the shallows: rows slowly along them on its pectorals, turns on the spot to
  // look, hangs a while, and swims on; it rocks with the surge.
  'king-angelfish': {
    cruise: .13, swing: .3, swingPeriod: 8, surge: 0, turnRate: 1.1, turnEase: 1.1, bank: .3, bankMax: .14, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .25, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .32], roamPeriod: 24, patrol: 0,
    depth: .18, bob: .03, bobPeriod: 7, weave: .45, weavePeriod: 6, sway: .04,
    pause: { every: 10, hold: 3.5, slow: .12, burst: 2.2, dash: .6 },
  },
  // The Mangroves & Seagrass' animals (they live at its island; docs/mangroves.md).
  // A sea cow grazing the meadows: slow and gentle, close in over the seagrass, now and then hanging
  // nose-down to feed, and up to the surface to breathe every minute or so.
  dugong: {
    cruise: .2, swing: .15, swingPeriod: 18, surge: 0, turnRate: .35, turnEase: .45, bank: .3, bankMax: .12, bankEase: 1.2, lazyRoll: .05, tilt: 0,
    halfLength: .72, halfWidth: .32, personalSpace: .25, avoidance: .9, islandClearance: .75, roam: [0, .55], roamPeriod: 50, patrol: 0,
    depth: -.08, bob: .03, bobPeriod: 16, weave: .22, weavePeriod: 14,
    breathe: { every: 42, rise: 3.4, hold: 2.6, clearance: .12 }, pitch: .55, sounds: true,
    pause: { every: 20, hold: 8, slow: .12, burst: 1.2, dash: 1 },
  },
  // Slower still than the dugong, a gentle giant of the warm shallows: it drifts along, stops to graze or rest for long
  // spells near the bottom, and rises now and then to put just its nostrils out for a breath.
  'west-indian-manatee': {
    cruise: .16, swing: .15, swingPeriod: 20, surge: 0, turnRate: .3, turnEase: .4, bank: .3, bankMax: .12, bankEase: 1, lazyRoll: .05, tilt: 0,
    halfLength: .78, halfWidth: .36, personalSpace: .25, avoidance: .9, islandClearance: .75, roam: [0, .5], roamPeriod: 55, patrol: 0,
    depth: -.08, bob: .03, bobPeriod: 18, weave: .2, weavePeriod: 16,
    breathe: { every: 46, rise: 3.6, hold: 2.4, clearance: .1 }, pitch: .5, sounds: true,
    pause: { every: 18, hold: 11, slow: .1, burst: 1.1, dash: 1 },
  },
  // Slow and stately, low over the bottom: long sinuous sweeps of the tail, the saw held out in front;
  // now and then it settles and lies still a while.
  sawfish: {
    cruise: .3, swing: .1, swingPeriod: 28, surge: 0, turnRate: .34, turnEase: .45, bank: .3, bankMax: .12, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: 1.25, halfWidth: .42, personalSpace: .28, avoidance: .8, islandClearance: .9, roam: [.1, .85], roamPeriod: 60, patrol: .3,
    depth: -.22, bob: .02, bobPeriod: 24,
    pause: { every: 40, hold: 6, slow: .12, burst: 1.3, dash: 1.5 },
  },
  // A shark of the shallows: easy cruising close in along the mangroves and over the flats, curious,
  // swinging in and out; sometimes two together.
  'lemon-shark': {
    cruise: .4, swing: .12, swingPeriod: 24, surge: .1, turnRate: .45, turnEase: .6, bank: .5, bankMax: .2, bankEase: 1.6, lazyRoll: .04, tilt: 0,
    halfLength: 1.02, halfWidth: .42, personalSpace: .28, avoidance: .85, islandClearance: .75, roam: [0, .85], roamPeriod: 40, patrol: .3,
    depth: -.03, bob: .035, bobPeriod: 18, weave: .14, weavePeriod: 15,
  },
  // Glides low over the sand on its rippling disc, close in over the flats, turning slowly; now and
  // then it settles on the bottom and rests.
  'southern-stingray': {
    cruise: .24, swing: .15, swingPeriod: 14, surge: 0, turnRate: .4, turnEase: .5, bank: .45, bankMax: .14, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .42, halfWidth: .45, personalSpace: .2, avoidance: .9, islandClearance: .7, roam: [0, .7], roamPeriod: 40, patrol: 0,
    depth: -.34, bob: .015, bobPeriod: 20, weave: .25, weavePeriod: 12,
    pause: { every: 30, hold: 9, slow: .05, burst: 1.5, dash: 1 },
  },
  // The silver king: a small group hanging in the shade by the roots, cruising off with slow beats of
  // the tail, and rolling up to the surface to gulp air now and then.
  tarpon: {
    cruise: .36, swing: .12, swingPeriod: 20, surge: .1, turnRate: .4, turnEase: .55, bank: .35, bankMax: .15, bankEase: 1.6, lazyRoll: .06, tilt: 0,
    halfLength: .72, halfWidth: .16, personalSpace: .2, avoidance: .9, islandClearance: .65, roam: [0, .6], roamPeriod: 34, patrol: .2,
    depth: .04, bob: .03, bobPeriod: 14,
    breathe: { every: 34, rise: 2.2, hold: .8, clearance: .08 }, pitch: .7,
    pause: { every: 26, hold: 6, slow: .15, burst: 1.8, dash: 1 },
  },
  // The Coral Reef's own animals (Home's island; docs/archipelago.md).
  // Quick and alert: patrols the outer reef and its crest at mid-depth, swinging out over the drop-off.
  'grey-reef-shark': {
    cruise: .46, swing: .12, swingPeriod: 22, surge: .15, turnRate: .5, turnEase: .65, bank: .5, bankMax: .2, bankEase: 1.7, lazyRoll: .04, tilt: 0,
    halfLength: .88, halfWidth: .36, personalSpace: .26, avoidance: .85, islandClearance: .9, roam: [.35, 1.05], roamPeriod: 36, patrol: .55,
    depth: -.05, bob: .03, bobPeriod: 17, weave: .12, weavePeriod: 13,
  },
  // A shark of the lagoon's shallows: quick, weaving close in, high in the water.
  'blacktip-reef-shark': {
    cruise: .44, swing: .16, swingPeriod: 16, surge: .12, turnRate: .58, turnEase: .7, bank: .5, bankMax: .2, bankEase: 1.8, lazyRoll: .04, tilt: 0,
    halfLength: .74, halfWidth: .3, personalSpace: .24, avoidance: .85, islandClearance: .6, roam: [0, .55], roamPeriod: 30, patrol: .25,
    depth: .06, bob: .03, bobPeriod: 14, weave: .2, weavePeriod: 11,
  },
  // Rests on the bottom for long spells, then sets off along the reef, slow and sinuous, low down.
  'whitetip-reef-shark': {
    cruise: .32, swing: .12, swingPeriod: 20, surge: 0, turnRate: .45, turnEase: .6, bank: .4, bankMax: .16, bankEase: 1.4, lazyRoll: 0, tilt: 0,
    halfLength: .8, halfWidth: .3, personalSpace: .24, avoidance: .85, islandClearance: .75, roam: [.15, .75], roamPeriod: 44, patrol: .2,
    depth: -.3, bob: .015, bobPeriod: 20,
    pause: { every: 26, hold: 14, slow: .03, burst: 1.4, dash: 1 },
  },
  // Flies along the reef from one sponge to the next, stopping to feed, quicker than the green turtle.
  'hawksbill-turtle': {
    cruise: .34, swing: .14, swingPeriod: 16, surge: 0, turnRate: .45, turnEase: .6, bank: .6, bankMax: .14, bankEase: 1.5, lazyRoll: 0, tilt: 0,
    halfLength: .52, halfWidth: .55, personalSpace: .2, avoidance: 1, islandClearance: .8, roam: [.15, .65], roamPeriod: 38, patrol: 0,
    depth: -.04, bob: .05, bobPeriod: 14,
    breathe: { every: 50, rise: 3.4, hold: 2.6, clearance: .12 }, pitch: .6, sounds: true,
    pause: { every: 20, hold: 5, slow: .1, burst: 1.3, dash: 1 },
  },
  // Big and curious: rows slowly over the reef on its pectorals, turns to look, hangs a while.
  'napoleon-wrasse': {
    cruise: .2, swing: .2, swingPeriod: 14, surge: 0, turnRate: .5, turnEase: .6, bank: .3, bankMax: .12, bankEase: 1.6, lazyRoll: 0, tilt: 0,
    halfLength: .65, halfWidth: .2, personalSpace: .22, avoidance: .9, islandClearance: .7, roam: [.1, .7], roamPeriod: 40, patrol: .1,
    depth: -.1, bob: .025, bobPeriod: 12, weave: .25, weavePeriod: 10,
    pause: { every: 16, hold: 5, slow: .15, burst: 1.6, dash: .8 },
  },
  // A herd grazing the reef: slow, side by side, pausing together to bite at the coral.
  'bumphead-parrotfish': {
    cruise: .24, swing: .14, swingPeriod: 15, surge: 0, turnRate: .5, turnEase: .6, bank: .3, bankMax: .12, bankEase: 1.6, lazyRoll: 0, tilt: 0,
    halfLength: .52, halfWidth: .18, personalSpace: .2, avoidance: .9, islandClearance: .65, roam: [.05, .6], roamPeriod: 34, patrol: .1,
    depth: -.12, bob: .025, bobPeriod: 11,
    pause: { every: 14, hold: 4, slow: .2, burst: 1.4, dash: .8 },
  },
  // The Shipwreck's animals (they live at its island).
  // Hangs almost motionless in mid-water by the wreck, then drifts on with slow sweeps of the tail.
  'sand-tiger-shark': {
    cruise: .2, swing: .08, swingPeriod: 30, surge: 0, turnRate: .3, turnEase: .4, bank: .35, bankMax: .14, bankEase: 1.1, lazyRoll: 0, tilt: 0,
    halfLength: 1.12, halfWidth: .4, personalSpace: .28, avoidance: .8, islandClearance: .85, roam: [.15, .7], roamPeriod: 60, patrol: .2,
    depth: -.1, bob: .02, bobPeriod: 24,
    pause: { every: 22, hold: 10, slow: .1, burst: 1.2, dash: 1 },
  },
  // A nurse shark lies on the bottom for long spells, pumping at its gills, then pads slowly along it.
  'nurse-shark': {
    cruise: .2, swing: .1, swingPeriod: 28, surge: 0, turnRate: .35, turnEase: .5, bank: .2, bankMax: .08, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: 1, halfWidth: .34, personalSpace: .26, avoidance: .85, islandClearance: .8, roam: [.05, .6], roamPeriod: 50, patrol: .1,
    depth: -.3, bob: .01, bobPeriod: 22,
    pause: { every: 28, hold: 14, slow: .02, burst: 1.3, dash: 1 },
  },
  // A zebra shark rests on the sand, propped on its pectorals, then glides off on long, slow sweeps of its tail.
  'zebra-shark': {
    cruise: .22, swing: .1, swingPeriod: 26, surge: 0, turnRate: .38, turnEase: .5, bank: .25, bankMax: .1, bankEase: 1.3, lazyRoll: 0, tilt: 0,
    halfLength: 1, halfWidth: .36, personalSpace: .26, avoidance: .85, islandClearance: .8, roam: [.1, .7], roamPeriod: 46, patrol: .15,
    depth: -.3, bob: .012, bobPeriod: 22,
    pause: { every: 22, hold: 16, slow: .02, burst: 1.3, dash: 1 },
  },
  // A wobbegong lies like a rug on the reef for long spells, then crawls on to a new spot.
  'tasselled-wobbegong': {
    cruise: .12, swing: .08, swingPeriod: 30, surge: 0, turnRate: .3, turnEase: .45, bank: .1, bankMax: .05, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .72, halfWidth: .34, personalSpace: .2, avoidance: .9, islandClearance: .7, roam: [.05, .5], roamPeriod: 60, patrol: 0,
    depth: -.4, bob: .005, bobPeriod: 24,
    pause: { every: 34, hold: 18, slow: .01, burst: 1.2, dash: 1 },
  },
  // Heavy and steady, round the wreck and out over the sand, up for a breath now and then.
  'loggerhead-turtle': {
    cruise: .32, swing: .1, swingPeriod: 22, surge: 0, turnRate: .36, turnEase: .5, bank: .55, bankMax: .13, bankEase: 1.3, lazyRoll: 0, tilt: 0,
    halfLength: .62, halfWidth: .62, personalSpace: .22, avoidance: 1, islandClearance: .9, roam: [.1, .7], roamPeriod: 50, patrol: 0,
    depth: .04, bob: .06, bobPeriod: 17,
    breathe: { every: 60, rise: 3.4, hold: 2.6, clearance: .12 }, pitch: .6, sounds: true,
  },
  // A small turtle of the open ocean: it flies steadily in long, drifting arcs well off the reef and comes up to breathe
  // a little more often than the loggerhead.
  'olive-ridley-turtle': {
    cruise: .34, swing: .1, swingPeriod: 22, surge: 0, turnRate: .38, turnEase: .5, bank: .55, bankMax: .14, bankEase: 1.3, lazyRoll: 0, tilt: 0,
    halfLength: .56, halfWidth: .66, personalSpace: .2, avoidance: 1, islandClearance: .9, roam: [.2, .9], roamPeriod: 50, patrol: 0,
    depth: .02, bob: .06, bobPeriod: 16,
    breathe: { every: 50, rise: 3, hold: 2.4, clearance: .12 }, pitch: .6, sounds: true,
  },
  // Hangs by the wreck, barely moving, and turns slowly to watch.
  'goliath-grouper': {
    cruise: .14, swing: .1, swingPeriod: 20, surge: 0, turnRate: .3, turnEase: .4, bank: .2, bankMax: .08, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .8, halfWidth: .3, personalSpace: .26, avoidance: .9, islandClearance: .7, roam: [0, .45], roamPeriod: 50, patrol: 0,
    depth: -.18, bob: .015, bobPeriod: 18,
    pause: { every: 20, hold: 9, slow: .05, burst: 1.2, dash: .6 },
  },
  // A gentle giant of the kelp: it hangs in the water among the stalks, curious, then drifts on a little way.
  'giant-sea-bass': {
    cruise: .15, swing: .12, swingPeriod: 22, surge: 0, turnRate: .3, turnEase: .4, bank: .2, bankMax: .08, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .82, halfWidth: .26, personalSpace: .26, avoidance: .9, islandClearance: .7, roam: [.1, .55], roamPeriod: 50, patrol: 0,
    depth: -.12, bob: .02, bobPeriod: 18,
    pause: { every: 22, hold: 10, slow: .05, burst: 1, dash: .5 },
  },
  // Flies low over the sand and between the kelp stalks, banking in easy turns, now and then dropping to the bottom
  // to dig for clams.
  'bat-ray': {
    cruise: .32, swing: .1, swingPeriod: 17, surge: 0, turnRate: .32, turnEase: .5, bank: 1.3, bankMax: .3, bankEase: 1.1, lazyRoll: 0, tilt: 0,
    halfLength: .45, halfWidth: .6, personalSpace: .25, avoidance: .8, islandClearance: .9, roam: [.1, .85], roamPeriod: 46, patrol: 0,
    depth: -.1, bob: .05, bobPeriod: 16,
  },
  // Out in the blue, quick and curious: long, sweeping passes that swing in close and out again, often with company.
  'silky-shark': {
    cruise: .52, swing: .12, swingPeriod: 22, surge: .2, turnRate: .5, turnEase: .6, bank: .55, bankMax: .22, bankEase: 1.6, lazyRoll: .05, tilt: 0,
    halfLength: 1.05, halfWidth: .42, personalSpace: .28, avoidance: .85, islandClearance: 1, roam: [.3, 1], roamPeriod: 36, patrol: .7,
    depth: -.05, bob: .035, bobPeriod: 19, weave: .14, weavePeriod: 14,
  },
  // Lies in wait on the sand, all but buried, for long spells, then glides off low to a new spot.
  angelshark: {
    cruise: .14, swing: .08, swingPeriod: 30, surge: 0, turnRate: .3, turnEase: .45, bank: .15, bankMax: .06, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .72, halfWidth: .45, personalSpace: .2, avoidance: .9, islandClearance: .7, roam: [.05, .55], roamPeriod: 60, patrol: 0,
    depth: -.4, bob: .005, bobPeriod: 24,
    pause: { every: 30, hold: 20, slow: .01, burst: 1.2, dash: 1 },
  },
  // Keeps close to the coral, rowing slowly along it, turning on the spot to look, hanging a while, then on again.
  'queen-angelfish': {
    cruise: .13, swing: .3, swingPeriod: 8, surge: 0, turnRate: 1.1, turnEase: 1.1, bank: .3, bankMax: .14, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .25, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .32], roamPeriod: 24, patrol: 0,
    depth: .12, bob: .03, bobPeriod: 7, weave: .45, weavePeriod: 6, sway: .04,
    pause: { every: 11, hold: 3.5, slow: .12, burst: 2.2, dash: .6 },
  },
  // Patrols its stretch of reef close to the coral, rowing slowly, turning on the spot to look, hanging a while.
  'emperor-angelfish': {
    cruise: .14, swing: .3, swingPeriod: 9, surge: 0, turnRate: 1.05, turnEase: 1.1, bank: .3, bankMax: .14, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .26, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .36], roamPeriod: 26, patrol: 0,
    depth: .15, bob: .03, bobPeriod: 7, weave: .4, weavePeriod: 6, sway: .04,
    pause: { every: 12, hold: 3, slow: .12, burst: 2.2, dash: .6 },
  },
  // Drifts along the reef face in no hurry, picking at the coral, turning to look, swinging out and back.
  'moorish-idol': {
    cruise: .16, swing: .28, swingPeriod: 9, surge: 0, turnRate: 1, turnEase: 1, bank: .3, bankMax: .14, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .24, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .4], roamPeriod: 26, patrol: 0,
    depth: .2, bob: .03, bobPeriod: 7, weave: .4, weavePeriod: 6, sway: .04,
    pause: { every: 13, hold: 3, slow: .14, burst: 2, dash: .6 },
  },
  // Patrols its stretch of reef close to the coral, rowing slowly, turning on the spot to look, hanging a while.
  'french-angelfish': {
    cruise: .14, swing: .3, swingPeriod: 9, surge: 0, turnRate: 1.05, turnEase: 1.1, bank: .3, bankMax: .14, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .26, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .36], roamPeriod: 26, patrol: 0,
    depth: .14, bob: .03, bobPeriod: 7, weave: .4, weavePeriod: 6, sway: .04,
    pause: { every: 12, hold: 3.5, slow: .12, burst: 2.2, dash: .6 },
  },
  // Busy over the coral heads: quick runs, sharp turns, short hovers, never far from a crevice to dart into.
  'blue-tang': {
    cruise: .22, swing: .32, swingPeriod: 7, surge: 0, turnRate: 1.25, turnEase: 1.2, bank: .3, bankMax: .14, bankEase: 2.6, lazyRoll: 0, tilt: 0,
    halfLength: .22, halfWidth: .08, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .4], roamPeriod: 22, patrol: 0,
    depth: .22, bob: .03, bobPeriod: 6, weave: .45, weavePeriod: 5, sway: .04,
    pause: { every: 9, hold: 2, slow: .15, burst: 2.6, dash: .8 },
  },
  // Glides low over the sand between the coral heads, settling for long rests under ledges, then rippling off again.
  'bluespotted-ribbontail-ray': {
    cruise: .22, swing: .18, swingPeriod: 12, surge: 0, turnRate: .5, turnEase: .6, bank: .45, bankMax: .14, bankEase: 1.3, lazyRoll: 0, tilt: 0,
    halfLength: .34, halfWidth: .3, personalSpace: .16, avoidance: .9, islandClearance: .6, roam: [0, .6], roamPeriod: 34, patrol: 0,
    depth: -.34, bob: .015, bobPeriod: 18, weave: .25, weavePeriod: 10,
    pause: { every: 26, hold: 10, slow: .05, burst: 1.5, dash: 1 },
  },
  // Bumbles slowly round the coral, hovering to pick at it, turning on the spot, never in a hurry.
  'yellow-boxfish': {
    cruise: .1, swing: .25, swingPeriod: 8, surge: 0, turnRate: .9, turnEase: 1, bank: .2, bankMax: .1, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .2, halfWidth: .1, personalSpace: .1, avoidance: 1, islandClearance: .55, roam: [0, .3], roamPeriod: 24, patrol: 0,
    depth: .15, bob: .03, bobPeriod: 6, weave: .3, weavePeriod: 5, sway: .03,
    pause: { every: 8, hold: 4, slow: .1, burst: 1.6, dash: .4 },
  },
  // Patrols its own patch of reef at a steady glide, stopping to pick at the coral, darting off when crowded.
  'clown-triggerfish': {
    cruise: .16, swing: .25, swingPeriod: 9, surge: 0, turnRate: .9, turnEase: 1, bank: .2, bankMax: .12, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .25, halfWidth: .07, personalSpace: .14, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 26, patrol: 0,
    depth: .2, bob: .03, bobPeriod: 7, weave: .25, weavePeriod: 6, sway: .03,
    pause: { every: 12, hold: 4, slow: .1, burst: 1.8, dash: .6 },
  },
  // Hangs about under ledges and drifts slowly out over the reef, turning on the spot to look about.
  'porcupinefish': {
    cruise: .09, swing: .2, swingPeriod: 9, surge: 0, turnRate: .8, turnEase: 1, bank: .15, bankMax: .08, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .25, halfWidth: .12, personalSpace: .14, avoidance: 1, islandClearance: .55, roam: [0, .3], roamPeriod: 28, patrol: 0,
    depth: .2, bob: .03, bobPeriod: 7, weave: .25, weavePeriod: 6, sway: .03,
    pause: { every: 9, hold: 5, slow: .08, burst: 1.5, dash: .4 },
  },
  // Roams the reef top from coral head to coral head, stopping to scrape algae off the rock with its beak.
  'stoplight-parrotfish': {
    cruise: .2, swing: .2, swingPeriod: 11, surge: 0, turnRate: .8, turnEase: .9, bank: .25, bankMax: .12, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .36, halfWidth: .08, personalSpace: .16, avoidance: 1, islandClearance: .55, roam: [0, .45], roamPeriod: 26, patrol: 0,
    depth: .1, bob: .025, bobPeriod: 8,
    pause: { every: 10, hold: 4, slow: .12, burst: 1.6, dash: .7 },
  },
  // Hovers under the coral for long spells, facing into the current, then drifts a little way and settles again.
  'oriental-sweetlips': {
    cruise: .13, swing: .18, swingPeriod: 12, surge: 0, turnRate: .7, turnEase: .9, bank: .2, bankMax: .1, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .36, halfWidth: .08, personalSpace: .16, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 30, patrol: 0,
    depth: .1, bob: .02, bobPeriod: 9,
    pause: { every: 12, hold: 7, slow: .06, burst: 1.4, dash: .5 },
  },
  // Cruises slowly over sand and rubble between the coral, stopping to nose at the bottom.
  'star-puffer': {
    cruise: .11, swing: .2, swingPeriod: 10, surge: 0, turnRate: .7, turnEase: 1, bank: .15, bankMax: .08, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .3, halfWidth: .1, personalSpace: .16, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 28, patrol: 0,
    depth: .3, bob: .025, bobPeriod: 8, weave: .2, weavePeriod: 7, sway: .03,
    pause: { every: 9, hold: 5, slow: .08, burst: 1.5, dash: .5 },
  },
  // Glides over the reef and sand, stopping to blow sand off the bottom and turn over rocks for urchins.
  'queen-triggerfish': {
    cruise: .16, swing: .25, swingPeriod: 9, surge: 0, turnRate: .9, turnEase: 1, bank: .2, bankMax: .12, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .3, halfWidth: .07, personalSpace: .14, avoidance: 1, islandClearance: .55, roam: [0, .4], roamPeriod: 26, patrol: 0,
    depth: .25, bob: .03, bobPeriod: 7, weave: .25, weavePeriod: 6, sway: .03,
    pause: { every: 11, hold: 4, slow: .1, burst: 1.8, dash: .6 },
  },
  // Hangs in the shade under coral overhangs by day, drifting out and back, turning neatly on the spot.
  'masked-butterflyfish': {
    cruise: .14, swing: .26, swingPeriod: 9, surge: 0, turnRate: 1, turnEase: 1, bank: .3, bankMax: .14, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .22, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 26, patrol: 0,
    depth: .15, bob: .03, bobPeriod: 7, weave: .35, weavePeriod: 6, sway: .04,
    pause: { every: 10, hold: 5, slow: .1, burst: 1.8, dash: .5 },
  },
  // Hovers in the current off the reef face, darting up to snap plankton and back down to the coral.
  'sea-goldie': {
    cruise: .2, swing: .3, swingPeriod: 7, surge: 0, turnRate: 1.2, turnEase: 1.2, bank: .3, bankMax: .14, bankEase: 2.6, lazyRoll: 0, tilt: 0,
    halfLength: .2, halfWidth: .06, personalSpace: .1, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 22, patrol: 0,
    depth: .3, bob: .05, bobPeriod: 5, weave: .3, weavePeriod: 5, sway: .03,
    pause: { every: 8, hold: 3, slow: .12, burst: 2.2, dash: .6 },
  },
  // Keeps to a cleaning station on the reef, darting out and back, now and then hanging still for a client.
  'bluestreak-cleaner-wrasse': {
    cruise: .2, swing: .3, swingPeriod: 6, surge: 0, turnRate: 1.3, turnEase: 1.2, bank: .3, bankMax: .14, bankEase: 2.6, lazyRoll: 0, tilt: 0,
    halfLength: .2, halfWidth: .04, personalSpace: .1, avoidance: 1, islandClearance: .55, roam: [0, .3], roamPeriod: 20, patrol: 0,
    depth: .12, bob: .05, bobPeriod: 5, weave: .3, weavePeriod: 5, sway: .03,
    pause: { every: 12, hold: 4, slow: .1, burst: 2.2, dash: .6 },
  },
  // Drifts over the reef top in a loyal pair, in and out of the coral.
  'raccoon-butterflyfish': {
    cruise: .14, swing: .26, swingPeriod: 9, surge: 0, turnRate: 1, turnEase: 1, bank: .3, bankMax: .14, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .22, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 26, patrol: 0,
    depth: .15, bob: .03, bobPeriod: 7, weave: .35, weavePeriod: 6, sway: .04,
    pause: { every: 10, hold: 5, slow: .1, burst: 1.8, dash: .5 },
  },
  // Patrols its patch of lagoon and reef in a steady glide, stopping to turn over the bottom.
  'picasso-triggerfish': {
    cruise: .16, swing: .25, swingPeriod: 9, surge: 0, turnRate: .9, turnEase: 1, bank: .2, bankMax: .12, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .3, halfWidth: .07, personalSpace: .14, avoidance: 1, islandClearance: .55, roam: [0, .4], roamPeriod: 26, patrol: 0,
    depth: .25, bob: .03, bobPeriod: 7, weave: .25, weavePeriod: 6, sway: .03,
    pause: { every: 11, hold: 4, slow: .1, burst: 1.8, dash: .6 },
  },
  // Patrols its patch of reef in a steady glide, sweeping close over its nest.
  'titan-triggerfish': {
    cruise: .16, swing: .25, swingPeriod: 9, surge: 0, turnRate: .9, turnEase: 1, bank: .2, bankMax: .12, bankEase: 2.5, lazyRoll: 0, tilt: 0,
    halfLength: .3, halfWidth: .07, personalSpace: .14, avoidance: 1, islandClearance: .55, roam: [0, .4], roamPeriod: 26, patrol: 0,
    depth: .25, bob: .03, bobPeriod: 7, weave: .25, weavePeriod: 6, sway: .03,
    pause: { every: 11, hold: 4, slow: .1, burst: 1.8, dash: .6 },
  },
  // Drifts slowly along the reef, stiff as a stick, with a short lunge now and then.
  'trumpetfish': {
    cruise: .14, swing: .22, swingPeriod: 10, surge: 0, turnRate: .8, turnEase: 1, bank: .15, bankMax: .1, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .5, halfWidth: .05, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .4], roamPeriod: 28, patrol: 0,
    depth: .2, bob: .04, bobPeriod: 8, weave: .3, weavePeriod: 7, sway: .03,
    pause: { every: 14, hold: 5, slow: .06, burst: 2, dash: .5 },
  },
  // Perches in one spot on a sea fan or coral head for long spells, darting a short way to another perch.
  'longnose-hawkfish': {
    cruise: .12, swing: .2, swingPeriod: 8, surge: 0, turnRate: 1.2, turnEase: 1.2, bank: .2, bankMax: .1, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .22, halfWidth: .05, personalSpace: .1, avoidance: 1, islandClearance: .55, roam: [0, .2], roamPeriod: 24, patrol: 0,
    depth: .12, bob: .03, bobPeriod: 6, weave: .2, weavePeriod: 6, sway: .03,
    pause: { every: 9, hold: 6, slow: .04, burst: 2, dash: .4 },
  },
  // Hangs in a drifting cloud in the shade of a wreck or cave, easing in and out of the dark.
  'pygmy-sweeper': {
    cruise: .12, swing: .3, swingPeriod: 7, surge: 0, turnRate: 1.2, turnEase: 1.2, bank: .3, bankMax: .14, bankEase: 2.6, lazyRoll: 0, tilt: 0,
    halfLength: .2, halfWidth: .06, personalSpace: .1, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 22, patrol: 0,
    depth: .3, bob: .05, bobPeriod: 5, weave: .3, weavePeriod: 5, sway: .03,
    pause: { every: 8, hold: 3, slow: .12, burst: 2.2, dash: .6 },
  },
  // A stonefish lies like a stone for very long spells, then shuffles a short way.
  'stonefish': {
    cruise: .05, swing: .1, swingPeriod: 12, surge: 0, turnRate: .6, turnEase: .8, bank: .1, bankMax: .05, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .31, halfWidth: .11, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .15], roamPeriod: 30, patrol: 0,
    depth: -.2, bob: .005, bobPeriod: 9, weave: .15, weavePeriod: 8, sway: .02,
    pause: { every: 40, hold: 24, slow: .02, burst: 1.4, dash: .4 },
  },
  // A leaf scorpionfish perches in one place for long spells, rocking, and drifts a short way to another.
  'leaf-scorpionfish': {
    cruise: .06, swing: .1, swingPeriod: 12, surge: 0, turnRate: .6, turnEase: .8, bank: .1, bankMax: .05, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .17, halfWidth: .06, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .15], roamPeriod: 26, patrol: 0,
    depth: -.1, bob: .01, bobPeriod: 9, weave: .15, weavePeriod: 8, sway: .06,
    pause: { every: 30, hold: 18, slow: .03, burst: 1.5, dash: .4 },
  },
  // A frogfish sits in one spot for long spells, then walks a short way on its fins.
  'giant-frogfish': {
    cruise: .05, swing: .1, swingPeriod: 12, surge: 0, turnRate: .6, turnEase: .8, bank: .1, bankMax: .05, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .21, halfWidth: .13, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .15], roamPeriod: 30, patrol: 0,
    depth: -.1, bob: .005, bobPeriod: 9, weave: .15, weavePeriod: 8, sway: .03,
    pause: { every: 36, hold: 22, slow: .02, burst: 1.5, dash: .4 },
  },
  // A crocodilefish lies flat on the bottom for long spells, then crawls on a short way.
  'crocodilefish': {
    cruise: .12, swing: .12, swingPeriod: 12, surge: 0, turnRate: 1, turnEase: 1, bank: .1, bankMax: .05, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .61, halfWidth: .26, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .2], roamPeriod: 28, patrol: 0,
    depth: -.2, bob: .005, bobPeriod: 9, weave: .15, weavePeriod: 8, sway: .02,
    pause: { every: 36, hold: 22, slow: .02, burst: 1.4, dash: .5 },
  },
  // A flying gurnard walks slowly over the sand on its pelvic fins, stopping often, its wings held out.
  'flying-gurnard': {
    cruise: .1, swing: .15, swingPeriod: 12, surge: 0, turnRate: .6, turnEase: .8, bank: .1, bankMax: .05, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .33, halfWidth: .24, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .25], roamPeriod: 24, patrol: 0,
    depth: -.1, bob: .01, bobPeriod: 9, weave: .15, weavePeriod: 8, sway: .03,
    pause: { every: 14, hold: 7, slow: .04, burst: 1.5, dash: .4 },
  },
  // A small devil ray flying in open water on quick wingbeats, banking in tight turns, and leaping clear of the surface now and then.
  'munks-devil-ray': {
    cruise: .42, swing: .12, swingPeriod: 14, surge: 0, turnRate: .4, turnEase: .55, bank: 1.5, bankMax: .34, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .45, halfWidth: .55, personalSpace: .2, avoidance: .8, islandClearance: .9, roam: [.2, 1], roamPeriod: 44, patrol: 0,
    depth: -.02, bob: .06, bobPeriod: 14, leaps: { 'manta-leap': MANTA_LEAP },
  },
  // A big round stingray gliding low over the sand and reef, turning slowly, settling now and then to rest.
  'marbled-ray': {
    cruise: .26, swing: .15, swingPeriod: 14, surge: 0, turnRate: .4, turnEase: .5, bank: .45, bankMax: .14, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .5, halfWidth: .6, personalSpace: .22, avoidance: .9, islandClearance: .75, roam: [0, .7], roamPeriod: 40, patrol: 0,
    depth: -.34, bob: .015, bobPeriod: 20, weave: .25, weavePeriod: 12,
    pause: { every: 28, hold: 10, slow: .05, burst: 1.5, dash: 1 },
  },
  // A ray built like a shark, cruising slowly close over the sand, now and then settling to lie still.
  'giant-guitarfish': {
    cruise: .3, swing: .1, swingPeriod: 24, surge: 0, turnRate: .34, turnEase: .45, bank: .3, bankMax: .12, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .9, halfWidth: .3, personalSpace: .25, avoidance: .85, islandClearance: .8, roam: [.05, .8], roamPeriod: 50, patrol: .2,
    depth: -.2, bob: .02, bobPeriod: 22,
    pause: { every: 36, hold: 8, slow: .1, burst: 1.3, dash: 1.2 },
  },
  // An electric ray lies half-buried and still for long spells, then paddles off a short way over the sand.
  'marbled-electric-ray': {
    cruise: .16, swing: .1, swingPeriod: 14, surge: 0, turnRate: .5, turnEase: .6, bank: .3, bankMax: .1, bankEase: 1.5, lazyRoll: 0, tilt: 0,
    halfLength: .22, halfWidth: .26, personalSpace: .15, avoidance: 1, islandClearance: .55, roam: [0, .3], roamPeriod: 30, patrol: 0,
    depth: -.3, bob: .005, bobPeriod: 12, weave: .15, weavePeriod: 9,
    pause: { every: 24, hold: 16, slow: .03, burst: 1.4, dash: .5 },
  },
  // Lies low on the rock and among the kelp for long spells, then cruises off close over the bottom.
  'lingcod': {
    cruise: .16, swing: .25, swingPeriod: 10, surge: 0, turnRate: .9, turnEase: 1, bank: .2, bankMax: .1, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .4, halfWidth: .09, personalSpace: .15, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 28, patrol: 0,
    depth: .06, bob: .02, bobPeriod: 8, weave: .25, weavePeriod: 7, sway: .03,
    pause: { every: 12, hold: 6, slow: .06, burst: 1.8, dash: .5 },
  },
  // Shuffles about among the rubble and coral, hovering low and ducking back into cover.
  'mandarinfish': {
    cruise: .1, swing: .2, swingPeriod: 8, surge: 0, turnRate: 1, turnEase: 1, bank: .2, bankMax: .1, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .2, halfWidth: .05, personalSpace: .1, avoidance: 1, islandClearance: .55, roam: [0, .2], roamPeriod: 20, patrol: 0,
    depth: .05, bob: .04, bobPeriod: 5, weave: .2, weavePeriod: 6, sway: .03,
    pause: { every: 10, hold: 5, slow: .06, burst: 1.6, dash: .4 },
  },
  // Hovers just over its burrow in the sand, picking plankton, and never strays far from it.
  'yellowhead-jawfish': {
    cruise: .1, swing: .2, swingPeriod: 8, surge: 0, turnRate: 1, turnEase: 1, bank: .2, bankMax: .1, bankEase: 2.4, lazyRoll: 0, tilt: 0,
    halfLength: .2, halfWidth: .05, personalSpace: .1, avoidance: 1, islandClearance: .55, roam: [0, .2], roamPeriod: 20, patrol: 0,
    depth: .05, bob: .04, bobPeriod: 5, weave: .2, weavePeriod: 6, sway: .03,
    pause: { every: 10, hold: 5, slow: .06, burst: 1.6, dash: .4 },
  },
  // Hovers by the wreck with its fins spread, edging along it now and then.
  lionfish: {
    cruise: .08, swing: .25, swingPeriod: 9, surge: 0, turnRate: .8, turnEase: .9, bank: .2, bankMax: .1, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .23, halfWidth: .25, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .35], roamPeriod: 24, patrol: 0,
    depth: -.15, bob: .02, bobPeriod: 8,
    pause: { every: 12, hold: 6, slow: .05, burst: 1.5, dash: .5 },
  },
  // A small school gliding gently round the wreck, close together.
  // Reef animals keep to the reef: the octopus on the seabed shelf, the cuttlefish over the reef edge,
  // the moray in its crevice, the clownfish in their anemone (their behavior is in reef-life.ts).
  'day-octopus': { ...FAMILY, cruise: .075, turnRate: .9, halfLength: .5, halfWidth: .55, habitat: 'seabed' },
  'giant-pacific-octopus': { ...FAMILY, cruise: .075, turnRate: .9, halfLength: .48, halfWidth: .45, habitat: 'seabed' },
  'blue-ringed-octopus': { ...FAMILY, cruise: .075, turnRate: .9, halfLength: .29, halfWidth: .22, habitat: 'seabed' },
  'mimic-octopus': { ...FAMILY, cruise: .075, turnRate: .9, halfLength: .45, halfWidth: .5, habitat: 'seabed' },
  'coconut-octopus': { ...FAMILY, cruise: .075, turnRate: .9, halfLength: .36, halfWidth: .36, habitat: 'seabed' },
  // (a cuttlefish that walks the bottom as they do)
  'flamboyant-cuttlefish': { ...FAMILY, cruise: .075, turnRate: .9, halfLength: .27, halfWidth: .12, habitat: 'seabed' },
  'broadclub-cuttlefish': { ...FAMILY, cruise: .13, turnRate: .55, halfLength: .36, halfWidth: .16, habitat: 'reef-edge' },
  'giant-cuttlefish': { ...FAMILY, cruise: .13, turnRate: .55, halfLength: .43, halfWidth: .2, habitat: 'reef-edge' },
  'giant-moray': { ...FAMILY, cruise: .2, turnRate: .75, halfLength: .83, halfWidth: .09, habitat: 'crevice' },
  'green-moray': { ...FAMILY, cruise: .2, turnRate: .75, halfLength: .83, halfWidth: .09, habitat: 'crevice' },
  'wolf-eel': { ...FAMILY, cruise: .2, turnRate: .75, halfLength: .83, halfWidth: .11, habitat: 'crevice' },
  clownfish: { ...FAMILY, cruise: .16, turnRate: 3, halfLength: .25, halfWidth: .1, habitat: 'anemone' },
  // Two that never leave their place: the garden eels in their burrows, the seahorse holding on to its seagrass.
  'garden-eel': { ...FAMILY, cruise: .02, turnRate: .2, halfLength: .4, halfWidth: .4, habitat: 'seabed' },
  'common-seahorse': { ...FAMILY, cruise: .02, turnRate: .2, halfLength: .1, halfWidth: .05, habitat: 'seabed' },
  // Hangs in the water over the seagrass with a few of its own kind, all facing one way, drifts on with its fin rippling, and hangs again; startled, it is off in a dash.
  'bigfin-reef-squid': {
    cruise: .2, swing: .16, swingPeriod: 11, surge: 0, turnRate: .7, turnEase: .8, bank: .25, bankMax: .1, bankEase: 1.8, lazyRoll: 0, tilt: 0,
    halfLength: .38, halfWidth: .14, personalSpace: .16, avoidance: 1, islandClearance: .6, roam: [.05, .6], roamPeriod: 30, patrol: .1,
    depth: 0, bob: .03, bobPeriod: 7, weave: .2, weavePeriod: 9,
    pause: { every: 13, hold: 6, slow: .12, burst: 2, dash: .5 },
  },
  // A thumb-sized hoverer, close over the sand on its two round fins: a little way, a stop, a little way.
  'bobtail-squid': {
    cruise: .09, swing: .25, swingPeriod: 7, surge: 0, turnRate: 1, turnEase: 1, bank: .2, bankMax: .1, bankEase: 2.2, lazyRoll: 0, tilt: 0,
    halfLength: .2, halfWidth: .15, personalSpace: .11, avoidance: 1, islandClearance: .55, roam: [0, .25], roamPeriod: 22, patrol: 0,
    depth: -.2, bob: .02, bobPeriod: 5, weave: .25, weavePeriod: 6, sway: .02,
    pause: { every: 9, hold: 5, slow: .06, burst: 1.8, dash: .4 },
  },
  // Drifts along the drop-off shell first, pumped on by its funnel, slow and rocking, never quite still.
  'chambered-nautilus': {
    cruise: .1, swing: .22, swingPeriod: 9, surge: 0, turnRate: .3, turnEase: .45, bank: .08, bankMax: .04, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .34, halfWidth: .13, personalSpace: .16, avoidance: 1, islandClearance: .75, roam: [.1, .7], roamPeriod: 46, patrol: 0,
    depth: 0, bob: .05, bobPeriod: 8, weave: .2, weavePeriod: 15,
  },
  // Family representatives stand in for species without their own model.
  shark: FAMILY,
  manta: { ...FAMILY, cruise: .31, turnRate: .3, turnEase: .45, halfLength: .9, halfWidth: .8, islandClearance: 1.05, leaps: { 'manta-leap': MANTA_LEAP } },
  'reef-fish': { ...FAMILY, cruise: .44, turnRate: .45, turnEase: .65, halfLength: .4, halfWidth: .1, personalSpace: .2, avoidance: 1, islandClearance: .5, roam: [0, .8] },
  // A heavy, bold shark of the shallows: slow and powerful, cruising close in over the flats and along
  // the drop-off, turning wide, with a sudden surge now and then.
  'bull-shark': {
    cruise: .36, swing: .1, swingPeriod: 24, surge: .18, turnRate: .38, turnEase: .5, bank: .45, bankMax: .18, bankEase: 1.5, lazyRoll: .03, tilt: 0,
    halfLength: 1.02, halfWidth: .42, personalSpace: .28, avoidance: .85, islandClearance: .8, roam: [.05, .9], roamPeriod: 42, patrol: .35,
    depth: -.04, bob: .03, bobPeriod: 20, weave: .1, weavePeriod: 16,
  },
  // A big eagle ray flying slowly over the flats and the reef edge on deep wingbeats, alone or with one
  // other, banking in wide, lazy turns.
  'bull-ray': {
    cruise: .3, swing: .1, swingPeriod: 18, surge: 0, turnRate: .3, turnEase: .45, bank: 1.3, bankMax: .3, bankEase: 1.1, lazyRoll: 0, tilt: 0,
    halfLength: .5, halfWidth: .6, personalSpace: .25, avoidance: .8, islandClearance: .9, roam: [.1, .85], roamPeriod: 48, patrol: 0,
    depth: -.01, bob: .06, bobPeriod: 16,
  },
  // A school's quick, steady cruise: small, pointed wings beating fast, a tight group turning together.
  'cownose-ray': {
    cruise: .42, swing: .08, swingPeriod: 14, surge: 0, turnRate: .4, turnEase: .6, bank: 1.5, bankMax: .34, bankEase: 1.4, lazyRoll: 0, tilt: 0,
    halfLength: .45, halfWidth: .5, personalSpace: .2, avoidance: .8, islandClearance: .9, roam: [.15, .9], roamPeriod: 38, patrol: 0,
    depth: -.02, bob: .06, bobPeriod: 13,
  },
  // Never still: a fast, straight cruise far out in the blue, stiff-bodied, with sudden, harder runs. (On the islands the tuna swim as a school, tuna-school.ts:
  // this is for one on its own.)
  'yellowfin-tuna': {
    cruise: .58, swing: .08, swingPeriod: 20, surge: .3, turnRate: .55, turnEase: .75, bank: .5, bankMax: .24, bankEase: 2.2, lazyRoll: 0, tilt: 0,
    halfLength: .78, halfWidth: .18, personalSpace: .25, avoidance: .9, islandClearance: .95, roam: [.4, 1.1], roamPeriod: 40, patrol: .7,
    depth: .02, bob: .04, bobPeriod: 16,
  },
  // It patrols the reef wall in easy passes, comes in for a look, then is off in a burst.
  'dogtooth-tuna': {
    cruise: .46, swing: .12, swingPeriod: 22, surge: .2, turnRate: .5, turnEase: .7, bank: .48, bankMax: .22, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .74, halfWidth: .15, personalSpace: .25, avoidance: .9, islandClearance: .85, roam: [.25, 1], roamPeriod: 38, patrol: .55,
    depth: -.02, bob: .035, bobPeriod: 17, weave: .1, weavePeriod: 14,
    pause: { every: 28, hold: 3, slow: .5, burst: 2.2, dash: 1.4 },
  },
  // A ribbon eel loops along close over the sand, stops often with its head up and its jaws agape, and goes on.
  'ribbon-eel': {
    cruise: .09, swing: .2, swingPeriod: 11, surge: 0, turnRate: .5, turnEase: .7, bank: .1, bankMax: .05, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .58, halfWidth: .1, personalSpace: .12, avoidance: 1, islandClearance: .55, roam: [0, .25], roamPeriod: 28, patrol: 0,
    depth: -.2, bob: .01, bobPeriod: 9, weave: .2, weavePeriod: 9, sway: .02,
    pause: { every: 20, hold: 9, slow: .15, burst: 1.3, dash: .5 },
  },
  // It walks: over the reef flat on its paired fins, slowly, winding its way between the rocks, and stops often, propped on them.
  'epaulette-shark': {
    cruise: .12, swing: .2, swingPeriod: 12, surge: 0, turnRate: .55, turnEase: .7, bank: .06, bankMax: .03, bankEase: 1.5, lazyRoll: 0, tilt: 0,
    halfLength: .56, halfWidth: .16, personalSpace: .15, avoidance: 1, islandClearance: .6, roam: [0, .35], roamPeriod: 34, patrol: 0,
    depth: -.4, bob: .002, bobPeriod: 14, weave: .3, weavePeriod: 9,
    pause: { every: 18, hold: 7, slow: .04, burst: 1.5, dash: .6 },
  },
  // Asleep under the coral for most of the day; then off along the bottom, slim and sinuous, to another ledge.
  'brownbanded-bamboo-shark': {
    cruise: .19, swing: .12, swingPeriod: 20, surge: 0, turnRate: .45, turnEase: .6, bank: .2, bankMax: .08, bankEase: 1.3, lazyRoll: 0, tilt: 0,
    halfLength: .65, halfWidth: .2, personalSpace: .18, avoidance: .95, islandClearance: .65, roam: [.05, .5], roamPeriod: 40, patrol: .1,
    depth: -.35, bob: .006, bobPeriod: 18, weave: .15, weavePeriod: 11,
    pause: { every: 26, hold: 15, slow: .02, burst: 1.4, dash: .8 },
  },
  // Big and solid, a shark's tail behind a ray's wings: it cruises close over the sand in long, slow, straight runs.
  'bowmouth-guitarfish': {
    cruise: .28, swing: .1, swingPeriod: 26, surge: 0, turnRate: .32, turnEase: .45, bank: .3, bankMax: .12, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .97, halfWidth: .4, personalSpace: .26, avoidance: .85, islandClearance: .85, roam: [.05, .8], roamPeriod: 52, patrol: .25,
    depth: -.2, bob: .02, bobPeriod: 23,
    pause: { every: 38, hold: 8, slow: .1, burst: 1.3, dash: 1.2 },
  },
  // The giant of the wreck: it hangs in its shade, moves off a little way with a few heavy beats, and hangs again.
  'giant-grouper': {
    cruise: .13, swing: .1, swingPeriod: 22, surge: 0, turnRate: .28, turnEase: .4, bank: .18, bankMax: .07, bankEase: 1, lazyRoll: 0, tilt: 0,
    halfLength: .9, halfWidth: .3, personalSpace: .26, avoidance: .9, islandClearance: .75, roam: [0, .45], roamPeriod: 54, patrol: 0,
    depth: -.16, bob: .015, bobPeriod: 20,
    pause: { every: 20, hold: 10, slow: .05, burst: 1.2, dash: .6 },
  },
  // Bold and curious: it comes along the reef to look, hangs a while on its dark fins, and goes on.
  'potato-cod': {
    cruise: .17, swing: .14, swingPeriod: 18, surge: 0, turnRate: .4, turnEase: .5, bank: .22, bankMax: .09, bankEase: 1.2, lazyRoll: 0, tilt: 0,
    halfLength: .7, halfWidth: .24, personalSpace: .22, avoidance: .9, islandClearance: .7, roam: [.05, .55], roamPeriod: 44, patrol: 0,
    depth: -.14, bob: .02, bobPeriod: 16, weave: .15, weavePeriod: 12,
    pause: { every: 16, hold: 6, slow: .07, burst: 1.3, dash: .6 },
  },
  // A school on the move, all turning together: never hanging still as the great barracuda does, never dashing.
  'chevron-barracuda': {
    cruise: .32, swing: .1, swingPeriod: 19, surge: 0, turnRate: .45, turnEase: .6, bank: .4, bankMax: .14, bankEase: 1.7, lazyRoll: 0, tilt: 0,
    halfLength: .66, halfWidth: .1, personalSpace: .2, avoidance: .9, islandClearance: .75, roam: [.1, .75], roamPeriod: 34, patrol: .5,
    depth: 0, bob: .025, bobPeriod: 17, weave: .12, weavePeriod: 13,
  },
  // Tame and nosy, a few together round the wreck and up over it.
  'circular-batfish': {
    cruise: .22, swing: .16, swingPeriod: 13, surge: 0, turnRate: .5, turnEase: .6, bank: .25, bankMax: .1, bankEase: 1.6, lazyRoll: 0, tilt: 0,
    halfLength: .28, halfWidth: .12, personalSpace: .14, avoidance: 1, islandClearance: .6, roam: [.05, .6], roamPeriod: 28, patrol: .1,
    depth: -.02, bob: .03, bobPeriod: 10,
  },
  // A sea snake at work: it winds along low over the coral, nosing into one hole after another, and every so often goes up, head first, for a breath.
  'banded-sea-krait': {
    cruise: .2, swing: .2, swingPeriod: 10, surge: 0, turnRate: .6, turnEase: .8, bank: .08, bankMax: .04, bankEase: 2, lazyRoll: 0, tilt: 0,
    halfLength: .7, halfWidth: .14, personalSpace: .13, avoidance: 1, islandClearance: .6, roam: [0, .45], roamPeriod: 26, patrol: 0,
    depth: -.1, bob: .02, bobPeriod: 10, weave: .35, weavePeriod: 9, sway: .03,
    breathe: { every: 32, rise: 2.8, hold: 1.6, clearance: .05 }, pitch: .8,
  },
};

/**
 * How each species swims in when it arrives as a new discovery (see arrive()): its pace while entering,
 * as a share of its cruise. A great white comes in with powerful strokes and a dolphin pod briskly; the
 * whale shark, manta, turtle and sunfish at their own unhurried pace. Its own movement (MOVEMENT) and
 * rig (marine-rigs.ts) do the rest: the manta's wings, the turtle's flippers, the pod swimming together.
 */
export const ARRIVAL_PACE: Partial<Record<MarineModel, number>> = {
  'great-white-shark': 1.35, 'tiger-shark': 1.15, 'scalloped-hammerhead': 1.15, 'bottlenose-dolphin': 1.25, shark: 1.1, 'reef-fish': 1.1,
  sailfish: 1.3, 'california-sea-lion': 1.25, 'great-barracuda': 1.2, 'oceanic-whitetip': 1.1, orca: 1.2, 'harbor-seal': 1.15,
  'galapagos-shark': 1.2, 'thresher-shark': 1.1, 'giant-trevally': 1.3, 'lemon-shark': 1.15, tarpon: 1.2,
  'grey-reef-shark': 1.25, 'blacktip-reef-shark': 1.2, 'whitetip-reef-shark': 1.1, 'sand-tiger-shark': 1.05,
  'bull-shark': 1.2, 'bull-ray': 1.05, 'cownose-ray': 1.15,
  'nurse-shark': 1, 'zebra-shark': 1, 'tasselled-wobbegong': .9, 'blue-shark': 1.15, 'common-minke-whale': 1.1, 'short-finned-pilot-whale': 1.1, 'west-indian-manatee': 1.1, 'common-dolphin': 1.3, 'basking-shark': 1.15, 'spinner-dolphin': 1.25, 'great-hammerhead': 1.15, 'shortfin-mako': 1.2, 'silvertip-shark': 1.15, 'olive-ridley-turtle': 1.1, 'weedy-seadragon': 1, 'giant-sea-bass': 1, 'bat-ray': 1, 'silky-shark': 1, 'angelshark': .9, 'queen-angelfish': 1, 'emperor-angelfish': 1, 'moorish-idol': 1, 'french-angelfish': 1, 'blue-tang': 1.1, 'bluespotted-ribbontail-ray': .9, 'yellow-boxfish': .9, 'clown-triggerfish': 1, 'porcupinefish': .9, 'stoplight-parrotfish': 1, 'oriental-sweetlips': 1, 'star-puffer': .9, 'queen-triggerfish': 1, 'masked-butterflyfish': 1, 'sea-goldie': 1.1, 'yellowhead-jawfish': .9, 'mandarinfish': .9, 'stonefish': 1, 'leaf-scorpionfish': 1, 'giant-frogfish': 1, 'crocodilefish': 1.3, 'flying-gurnard': 1, 'munks-devil-ray': 1.1, 'marbled-ray': 1, 'giant-guitarfish': 0.9, 'marbled-electric-ray': 0.9, 'lingcod': 1, 'pygmy-sweeper': 1, 'longnose-hawkfish': 1, 'trumpetfish': .9, 'titan-triggerfish': 1, 'picasso-triggerfish': 1, 'raccoon-butterflyfish': 1, 'bluestreak-cleaner-wrasse': 1.1,
  'yellowfin-tuna': 1.25, 'dogtooth-tuna': 1.2, 'ribbon-eel': 1.2,
  'bigfin-reef-squid': 1.2, 'bobtail-squid': 1.2, 'chambered-nautilus': 1.2,
  'epaulette-shark': 1.1, 'brownbanded-bamboo-shark': 1.1, 'bowmouth-guitarfish': 1, 'giant-grouper': 1, 'potato-cod': 1, 'chevron-barracuda': 1.15, 'circular-batfish': 1, 'banded-sea-krait': 1.15,
};
/**
 * What a camera shows at a world height, in the island's own frame (the animals' x and z): x within `x` of `cx` (0 unless given), z from
 * `top` (far) to `bottom` (near). steering.ts's viewBounds is the card's.
 */
export type ShownView = { x: number; top: number; bottom: number; cx?: number };
/** How long (s) a newcomer with nowhere out of sight near enough to swim in from takes to rise into view where it lives (`arrive`). */
export const EMERGE_SECONDS = 3;
/** An arrival that takes longer than this (s) counts as arrived anyway. */
const ARRIVAL_LIMIT = 30;
/** How far outside the view (units, beyond its body) an arriving animal starts; the view's edges are hazy anyway. */
const ARRIVAL_MARGIN = .25;
/**
 * How far from its place (units) an arriving animal may start out of sight, and the ways round it looks for somewhere to (turns, rad, from
 * straight out from the island's middle: the first alone on the card, where straight out always leaves the view).
 */
const ARRIVAL_REACH = 20, ARRIVAL_WAYS = [0, .5, -.5, 1, -1, 1.6, -1.6, 2.2, -2.2, Math.PI];
/** Out of sight, an arriving animal covers the distance this much quicker (nothing to see until it's in view). */
const UNSEEN_PACE = 1.5;
/**
 * A new discovery arriving: waiting out of sight (`offstage`: not drawn, and the others pay it no
 * attention), swimming in from the edge of the view toward its place (`entering`), then one of the
 * island's animals like any other (`arrived`). A group arrives together.
 */
export type ArrivalStage = 'offstage' | 'entering' | 'arrived';
type Arrival = { stage: ArrivalStage; since: number; homeX: number; homeZ: number; aspect: number };
const OFFSTAGE_DIVE: Dive = { depth: 1, fade: 1, sound: false, surfacing: false, y: SWIM_LEVEL, opacity: 0, visible: false };
const ENTERING_DIVE: Dive = { depth: 0, fade: 0, sound: false, surfacing: false, y: SWIM_LEVEL, opacity: 1, visible: true };
/**
 * One of the island's animals leaving it (`depart()`: another takes its turn on the island, swimming.ts): it swims out to sea past
 * the edge of the view, fading into the deep as it goes beyond the frame (a wider canvas, the explorer's, sees farther), and is gone
 * once out of sight. `aspect` is the canvas's (width / height), for where the edge of the view is.
 */
type Departure = { since: number; aspect: number; gone: boolean };
/** How far past the frame (its edge measure, 1 at the frame) a leaving animal has faded into the deep, from not at all to wholly. */
const DEPART_FADE = [1.1, 1.4] as const;
/** A departure that takes longer than this (s) dives away where it is, over `DEPART_SINK` seconds. */
const DEPART_LIMIT = 24, DEPART_SINK = 3;
/** How quickly (1/s) the dive cycle's crowding follows the number of species on the island as they come and go. */
const CROWD_EASE = 1 / 20;

/** The surge's direction (see Movement.sway and kelp.ts). */
const SWAY_FLOW = { x: Math.cos(KELP.current), z: Math.sin(KELP.current) };
/**
 * Simulation steps a second: fixed, so a 20 fps simulator and a 60 fps phone move animals identically. A motion can be asked for half as
 * many (`cadence: 30`, `setCadence`): the quality governor's lever for a phone whose JavaScript cannot keep up (the swimming is about half
 * of the explorer's frame there), checked by `SWIM_CADENCE=30 npm run verify:swim`. What is drawn is interpolated between steps either way.
 */
export const MOTION_CADENCE = 60;
/** How far ahead (s) animals look for another animal crossing their path, and for one they will pass. */
const LOOKAHEAD = 3, LANE_LOOKAHEAD = 14;
/**
 * Where the water lets a body swim (`waterFor`): it keeps this share of its turning room (`shallowClearOf`) off the shallows, judged
 * where the camera shows it (`SHALLOWS_SHIFT` units nearer the viewer than the map, the usual apparent shift of an animal swimming a
 * little below the surface). Where the shelf leaves it no water in the view, shelf-water.ts widens its ocean a little, and it rides over
 * the shallows at the frame's bound (`HOLD_GIVE`).
 */
const KEEP_OFF_SHALLOWS = .6, SHALLOWS_SHIFT = .4;
/**
 * How much nearer the reef a body is let come where it is drawn than under it (`own`): the water between the Coral Reef's crest and the frame's
 * bound is narrow, and steered off the crest by all its room where it is drawn too, a manta beats its tail in place there and a green turtle
 * turns back.
 */
const SEEN_GIVE = .3;
// (The narrowest a place too shallow for a body is to count as shore to it is one cell of the steering fields' grid, a quarter unit: see
// `waterFor` and seabed.ts, `openedCells`.)
/** The steepest bottom (units under its body, nose to wingtip) a bottom-dweller lies along: it keeps off steeper slopes. */
export const STEEPEST_BOTTOM = .35;
/** How quickly (per step) the room an animal has to sink on a dive follows the bottom, and its body's pitch follows its path. */
/** A floor with a rounded edge: `height` where it is well over `floor`, `floor` far under it, and between them (within `FLOOR_ROUND`) a
 *  smooth bend a little above both, so a path meeting the floor runs along it without a corner. Never under `floor`. */
const FLOOR_ROUND = .3;
function softFloor(height: number, floor: number) {
  const h = Math.max(FLOOR_ROUND - Math.abs(height - floor), 0) / FLOOR_ROUND;
  return Math.max(height, floor) + h * h * FLOOR_ROUND / 4;
}
const HELD_RATE = 20, ROOM_EASE = ease(2, 1 / 60), RISE_EASE = ease(5, 1 / 60), HELD_EASE = ease(HELD_RATE, 1 / 60), PITCH_EASE = { flying: ease(30, 1 / 60), leap: ease(9, 1 / 60), bottom: ease(4, 1 / 60), free: ease(1.6, 1 / 60) };
/** With less room than this (units) between the lowest its middle may be and the highest, a body swimming in the water levels out (see settleHeight). */
const LEVEL_ROOM = .3;
/**
 * How far above the lowest its body may be (units) when it was last surveyed for that to be more than the bottom can rise
 * by under it before the next frame: slopes of up to 2.6 (the Coral Reef's crest) at its speed, and its turning.
 */
const CLEAR_WELL = .2;
/** How far (units) into the land a drawn body may be put right in one frame. */
const NUDGE = .06;
/** How fast (units/s) an animal is eased out of dry land it finds itself in. */
const EASE_OUT = 1.2;
/** The farthest out (a share of the usual frame) a body may be, whatever its ocean (`FRAME_HOLD`: the frame's bound, 1.15, with some to spare for the lift a body rising over the bottom gets between two looks) and in its own ocean (1.09), and a pod's follower, swinging a little wide of its leader, is held to 1.11 (its bound is 1.12). */
const FRAME_HOLD = 1.13, FOLLOWER_HOLD = 1.11, FRAME_HOLD_OWN = 1.09;
/**
 * Within this much (a share of the frame) of the farthest out it may be, a body is no longer turned out of the shallows: where the water it
 * fits in lies on out past the view (an islet's shelf at the edge of the view at the Coral Reef's top levels), it goes on round along the
 * frame, riding over them, rather than leave the view or turn back.
 */
const HOLD_GIVE = .02;
/** How far apart in depth (units) a pod's follower keeps from a larger animal it passes (a back and a keel between them), and how far ahead (footprint gap, units) it starts to. */
const FOLLOWER_CLEAR = .2, FOLLOWER_SEE = 1.6;
/**
 * An open-water animal riding with more of its back out of the water than is natural (the bottom under it lifting it more than `POKE` of its height
 * above where its back stays under the surface), by how much more (units) it heads out to sea as hard as it can: the field of the water it fits in
 * is a quarter-unit grid, and at the Coral Reef's top levels, where that water is a strip along the edge of the view round the islets' reefs, its
 * edge can be a little inside the place where a span of two units clears their wall. The frame's bound still holds it.
 */
const RIDING_OUT = .15;
/**
 * The stall watchdog (`watch`): an animal that over the last `window` seconds (smoothed) has got less than `ratio` of the way its swimming
 * should have taken it, while it swam at more than `pace` of its cruise, has stalled (beating its tail in place against the edge of its
 * water, or dithering in a pinch too narrow for it); so has one that over the last `long` seconds has got less than `ratio` of the way it
 * swam (back and forth in a dead end of its water, slowly). It steers for the deep side of its water for `push` seconds; stalled still then, it turns
 * about and goes round the island the other way (`turnAbout`), and is left be for `push` seconds once round. Steps of a fixed length, so the
 * same at any cadence.
 */
const STALL = { window: 2, ratio: .3, pace: .5, push: 4, long: 10 };
/** How quickly (1/s) the speed an animal is seen to make over the ground follows its steps (its pose's `speed` and `pace`). */
const TRAVEL_EASE = 5;
/** How far short of the middle of water narrower than its clearance (units) an animal's clearance and nearest lane there are (see steer()). */
const PINCH = .1;
/** How near the edge of the water it fits in (units) an animal's way starts to slide along it (see steer()). */
const WALL_SLIDE = .15;
/** The least share of where an animal is steering that is onward round the island (so it never turns back): a little over a quarter (75° from its way round at most). */
const ONWARD = .26;
/** The least share of it that is onward round the island's middle (the circle's way): so it never goes back round, even where the shore field's line does. */
const ONWARD_ROUND = .12;
/**
 * Banking (`roll`): the quickest a body banks (rad/s); how far ahead (s) the turn it leans into is (the turn it is easing into, not the one
 * it is in, so it leans as it begins a turn); the least a fish or shark leans (rad, its own bankMax at most) in a turn of `floorTurn` rad/s
 * or more (`slowTurn` of its top turn rate, if less), so a turn reads; and the spring its bank follows: `damping` (a little under critical, so it settles without a wobble) at
 * `rate` times its species' bankEase.
 */
const BANK_SLEW = .8, BANK = { lead: 1, floor: .13, floorTurn: .15, slowTurn: .4, damping: .7, rate: 2 };
/** The quickest a body's pace may be, swimming and being eased out of land together (a share of its cruising pace). */
const MOST_PACE = 2.2, ACT_PACE = 12;

/** How many steps apart an animal looks for how far out the water lets it go. */
const RIDGE_EVERY = 6;
/** How many steps apart an animal looks ahead for the bottom rising under it. */
const LOOK_EVERY = 10;
/** How quickly (a second) an animal climbs for a wall rising in front of it. */
const CLIMB = 2.4;
/** How far ahead (s) an animal looks along its way for the bottom rising under it, and how fast (units/s) its aim sinks back after it has risen over something. */
const LOOK_AHEAD = [.4, .8, 1.2, 1.7, 2.6] as const;
/** How fast (units/s) the envelope of the bottom under an animal sinks back after a rise: slowly, for most, which then ride over broken ground; quickly for a bottom-dweller, which follows it. */
const ENVELOPE_FALL = .3, ENVELOPE_FALL_BOTTOM = 1;
/** How long (s) before an animal returns from a dive (see ocean-depth.ts) the others start making room for it. */
const SURFACING_LEAD = 6;
/** How far inside its water (units) an animal starts: never pressed against the edge of it (`makeLeader`). */
const START_FREE = .1;
/** Islets are small sandbars without a wet-sand fringe: animals keep just their footprint plus this much (units) clear of them. */
const ISLET_MARGIN = .25;
/**
 * The world height at which the camera shows a point where an animal's apparent place is (its place shifted toward the viewer by
 * `apparentShift`, .4 at the swimming level): the view drops .8966 per unit of z for every .4428 per unit of height (steering.ts, viewHeight).
 */
const SEEN_Y = SWIM_LEVEL + apparentShift(0) * .8966 / .4428;
/** The calm surface as a height above the swimming level, like the animals' heights here (see ocean-depth.ts). */
const SURFACE = OCEAN.surfaceLevel - SWIM_LEVEL;
/**
 * Seconds each member of a group dives after the one before it: enough that a pod sounding out never has three of its members go out of
 * sight, or come back, within two seconds of each other.
 */
const DIVE_STAGGER = 1.4;
/**
 * Sound-outs (Movement.sounds): none in a scene's first `first` seconds on show, and none within `gap` seconds of another group's; down
 * past a deep pass's depth, a sounder slows to `slow` of its cruise (so it comes up near where it went down).
 */
export const SOUNDING = { first: 30, gap: 2, slow: .5 };
/**
 * An air-breather's breaths (Movement.breathe) keep time with its dive cycle: as many a cycle as fit `every` seconds apart (one at least),
 * the first `lead` seconds into it, and those that would meet a dive skipped; a sounder's last before a sound-out ends as it begins. One that
 * would end within `gap` seconds of that one is left out.
 */
const BREATHS = { lead: 2, gap: 3 };
/** Breaths counted to a dive cycle (`breathCycle`): more than fit in one, the last of them a sounder's before its sound-out. */
const BREATH_SLOTS = 8;
/**
 * A breath shows on the water as a ring (`ring`, drawn by marine-splashes.tsx): one, as the breath first comes `at` of the way up; the next
 * once it has sunk back below `reset`. Its strength (the ring's size) by the body's half length (marine-bodies.ts): `least` for the
 * smallest, `most` from `length` units.
 */
const BREATH_RING = { at: .85, reset: .3, least: .3, most: .65, length: 1.9 };
/** How long a splash lasts on the water (s): marine-splashes.tsx draws it for this long, and the pool keeps it as long. */
export const SPLASH_LIFE = 1.1;
/** How many splashes the water keeps at once (a leap's two and the breaths' rings). */
const SPLASH_POOL = 12;
/** How long a blow hangs over the water (s), and how many the air keeps at once (Movement.blow): marine-splashes.tsx draws them. */
export const BLOW_LIFE = 2.4;
const BLOW_POOL = 6, PUFF_POOL = 36;
/** How deep a deep pass sinks a body at most (units): half as much nearer the viewer it is then drawn (apparentShift). */
const PASS_SINK = PASS.depth * DIVE_DEPTH;
/**
 * How far it may sink for what is drawn of it (`reach`, `viewReach`): looked for at `looks` places along the way, every `every` steps
 * while a dive is under way or due within `ahead` seconds; easing up to a deeper reach over a second, and rising back at no more than
 * `fall` units a second (about a breath's rise). Over water no shallower than `crest` (or than where it is drawn now). In the explorer,
 * whose frame has no haze at its edges, no farther out than `edge` of it either (or than where it is drawn now): its outer tenth. And, on
 * every island, no farther out in the level's frame than `frame` of it (or than where its swimming has it): a pass never draws a body out
 * against the frame. Nor down onto another animal it is over, or will be `meets` seconds on.
 */
const REACH = { looks: 4, ahead: 3, ease: 1, fall: .5, crest: .5, every: 3, edge: .9, frame: .93, meets: [0, 1, 2] as const };
/**
 * How far (units) a body passing deep under another it overlaps on screen keeps below it (`holdUnder`), and above one under it (`viewReach`):
 * enough that the two are drawn one over the other, not through each other (crowding is judged at one depth within .3: docs/marine-navigation.md).
 */
const UNDER_CLEAR = .35;
/**
 * The cast spread round the island (steer(), on Home's card): every group's leader going the same way round as others eases its pace toward
 * the middle of the water between the one ahead of it and the one behind it (the free water, nose to tail, along the way round), so that
 * those going one way keep apart instead of bunching on one side of the ring and passing each other in clumps. It slows by `slower` of its
 * pace at most, and quickens by `faster` at most but never past the top of its own cruising pace (Movement's swing and surge); either in
 * full where the free water on one side is `full` times the other's. Eased over `ease` seconds or so: a body's change of pace, not a jerk.
 * (With every animal in sight through its deep passes, the cast on the card is about twice what the dives left in sight:
 * docs/marine-navigation.md, "The cast on the card".)
 */
const SPACING = { faster: .25, slower: .39, full: 1.5, ease: .5 };
/**
 * The cast as a carousel (Home's card, with SPACING; docs/marine-navigation.md, "The cast on the card"): those going one way round are a
 * ring of their own, the others a second ring going the other way.
 * - A newcomer joins its ring in the middle of its widest free stretch (`freeAngle`; `join` of the room from everyone else breaks a tie),
 *   but never within `apart` rad of another group, whichever way round (where none is so far off, as far from all of them as it can): one
 *   joining right beside a group of the other ring could fall in with it and ride along for minutes. One still swimming in to its place
 *   already counts in its ring's spacing.
 * - One that cannot keep back from the one ahead of it in its ring (still within `zone` units of it, nose to tail, after `wait` seconds of
 *   easing off as much as it may) passes it instead of trailing it, if the one ahead stops to rest now and then (Movement.pause) and the
 *   other is `quicker` by nature for it (paceOf): the two leave each other out of their spacing, the passer quickening and the other easing
 *   off, until the passer is `zone` clear ahead (or `limit` seconds have gone by). A pass is brief, never a long ride nose to tail behind
 *   one resting. (One held up behind a quicker one that has only paused keeps back, and the other moves on. Passing any slower one was
 *   tried: two going side by side across the ring's water left no room for those coming the other way, and a pod crossing them clashed
 *   with them four times as often.)
 * - Where its stretch of the ring (`reach` rad either way, everyone there counted whichever way round they go, the school too, but never
 *   the reef's own animals: the open water pays them no attention) is more crowded than an even spread would make it, it moves on through:
 *   up to `crowd` of its pace's quickening, in full where it is `full` times as crowded, and only in open water: eased off as much as it is
 *   making room for another in its lane (`busy`, where hurrying would leave the two no time to part in depth), and not at all by the hunt,
 *   neither the hunter itself (its stalking decides its pace) nor one within `reach` of the hunter or of the school it hunts (hurried
 *   past them, the great white met the school less often). It never lingers for it: slowing down in the empty stretches would take the
 *   lean out of its turns (a slower body banks less for the same curve).
 */
const CAROUSEL = { apart: .6, join: .25, zone: 1, wait: 8, limit: 30, quicker: 1.15, reach: .87, full: 3, crowd: .6 };
/** A species' pace round the island by nature (units/s): its cruise, less the time it spends stopped in its pauses (Movement.pause). */
const paceOf = (m: Movement) => m.cruise * (m.pause ? 1 - m.pause.hold / m.pause.every * (1 - m.pause.slow) : 1);
/** Which way round the island a species goes: +1 or -1 by its lane (about two in three the one way), always (`turnAbout` aside). */
const wayRound = (lane: number) => variation(lane, 0) < .68 ? 1 : -1;
/**
 * Crossing another group's animal on screen (`part`): from `near` units apart (their footprints, as drawn) the higher of the two rises up to
 * `up` and the lower sinks up to `down`, so that one is drawn passing over the other, never through it at its depth.
 */
const PART = { near: .6, up: .2, down: .35 };
/** The most a leap's run-up turns to line up (rad), and how much nimbler it turns while doing so. */
const LEAP_TURN = .85, LINE_UP = 2;

/** A sideways swimmer (Movement.sideways) takes this long to roll up from a side, or over onto one (s). */
const SIDE_OVER = 4;
/** Whether a species swims on a fish's or shark's rig (marine-rigs.ts): what banking's floor is for. */
const isFinned = (model: MarineModel) => (SWIM_RIGS as Partial<Record<string, { kind: string }>>)[model as SwimRigModel]?.kind === 'shark';
/** How far a footprint (half-length a along heading h, half-width b across it) reaches toward the unit direction u. */
const reachToward = (a: number, b: number, hx: number, hz: number, ux: number, uz: number) =>
  Math.hypot(a * (ux * hx + uz * hz), b * (ux * hz - uz * hx));

/** Where (x, z) sits in an ocean area, 1 at its edge: `frame(x, z, world).edge` (steering.ts) without the inward direction or an object made. */
function frameEdge(x: number, z: number, world: World) {
  const u = x / world.x, v = (z - (world.cz ?? 0)) / world.z, u2 = u * u, v2 = v * v;
  return Math.pow(u2 * u2 * u2 + v2 * v2 * v2, 1 / 6);
}

/** A footprint seen from above: half its length and half its width (units). */
type Footprint = { halfLength: number; halfWidth: number };
/**
 * Clear water between two footprints (negative where they overlap): the widest gap across a few
 * axes (between their centers, and along and across each), a close lower bound that is cheap.
 * `qx, qz` runs from the first to the second.
 */
function footprintGap(a: Footprint, ah: number, b: Footprint, bh: number, qx: number, qz: number) {
  const d = Math.hypot(qx, qz) || 1e-6, ahx = Math.sin(ah), ahz = Math.cos(ah), bhx = Math.sin(bh), bhz = Math.cos(bh);
  return Math.max(axisGap(a, ahx, ahz, b, bhx, bhz, qx, qz, qx / d, qz / d), axisGap(a, ahx, ahz, b, bhx, bhz, qx, qz, ahz, -ahx),
    axisGap(a, ahx, ahz, b, bhx, bhz, qx, qz, bhz, -bhx), axisGap(a, ahx, ahz, b, bhx, bhz, qx, qz, ahx, ahz), axisGap(a, ahx, ahz, b, bhx, bhz, qx, qz, bhx, bhz));
}
/** footprintGap's gap along one axis (unit `ux, uz`): asked often, so a plain function rather than a closure made each time. */
function axisGap(a: Footprint, ahx: number, ahz: number, b: Footprint, bhx: number, bhz: number, qx: number, qz: number, ux: number, uz: number) {
  return Math.abs(qx * ux + qz * uz) - reachToward(a.halfLength, a.halfWidth, ahx, ahz, ux, uz) - reachToward(b.halfLength, b.halfWidth, bhx, bhz, ux, uz);
}

/** How far through its drift in and out of its lane an animal is right now, -1 (in) to 1 (out): over `roamPeriod`, `patrol` holding a line, then crossing over decisively. */
function laneDrift(m: Movement, time: number, lane: number) {
  const wave = Math.sin(time * TAU / m.roamPeriod + lane * 1.71);
  return (1 - m.patrol) * wave + m.patrol * Math.tanh(2.5 * wave) / Math.tanh(2.5);
}
/**
 * Each animal goes round the whole island in a lane of its own, all the way round, never turning back (some one way, some the other:
 * `direction`). Its lane is its own distance offshore in its species' range (`islandClearance` plus `roam`, the outer end farther out as
 * the ocean grows: reef fish close in, the sharks farther out, the biggest animals farthest out of all, and for a body too big for
 * them the shallows, the lagoon and the crest count as shore), a share of the way out across it for each animal (`least` to `most`,
 * drifting gently in and out by `drift` of it over its `roamPeriod`). Where the water is narrower than the range (the frame, `edge` of
 * it, so that the frame only ever turns back one pressed out of its lane; or the middle of a lagoon), the lanes squeeze into what there
 * is, each keeping its share. It follows the island's shape (the shore field's lines), so a lane is a loop round the island; and two
 * animals that would meet in theirs pass, one moving out and the other in (or one over the other where the water is too narrow), and
 * then go back to their lanes.
 */
const LANE = { least: .12, most: .88, drift: .14, edge: .88, frameEdge: .92 };
/**
 * The clear view the animals keep to (`clear` and `ovalEdge` in createMarineMotion): a soft oval round the island. On the far and near
 * sides it reaches out to where the card's haze would take `past` more than its start (OCEAN.edgeFade, read when the motion is made),
 * where an animal is all but clear of it; at the sides, where there is no haze, out past the frame, so that its lanes (`LANE.edge` of it)
 * reach `sides` of the frame there. An inward pull grows from `pull` of it. Where the water a body fits in leaves it less than `need`
 * (units) of lane inside it, it gives way for that body there, as far as it needs and no farther than `LANE.frameEdge` of the frame, nor
 * up or down the view past where the haze would take `cap` more than its start (`short` of the clear view's height short of it), where the
 * pull back in is firm whatever its lane: still an oval. Its height is the view's, the same for every body (a big body's
 * wider ocean, `factor`, widens its frame, not the clear view). In the explorer (no haze) it is the frame's own oval.
 */
export const CLEAR_VIEW = { past: .04, cap: .06, short: .03, pull: .8, need: .35, sides: .9 };
/**
 * An animal's share of the way across its range (0 its nearest, 1 its farthest) where its lane runs now. (The island's species, lanes 0, 1, 2
 * and on, are spread across their ranges by the golden ratio: the first in the middle, the next two near either end, and so on, each new one
 * between those already there.)
 */
function laneShare(m: Movement, lane: number, time: number) {
  const spread = (lane * GOLDEN + .5) % 1;
  return clamp(LANE.least + (LANE.most - LANE.least) * spread + LANE.drift * laneDrift(m, time, lane), 0, 1);
}
const GOLDEN = (Math.sqrt(5) - 1) / 2;

/**
 * A hunter's stalking of the tuna school (GREAT_WHITE_HUNT in tuna-school.ts): swimming as usual
 * (`normal`), near the school (`encounter`, which may become a charge: decided once, when it
 * begins), charging through it (`charge`), then easing back to its cruise (`exit`).
 */
export type HuntPhase = 'normal' | 'encounter' | 'charge' | 'exit';
type Hunt = {
  phase: HuntPhase;
  /** Seconds in this phase; encounters so far (each one's roll is indexed by this); whether this one becomes a charge; charges so far. */
  since: number; encounters: number; attack: boolean; charges: number;
  /** It has left the school's surroundings since its last encounter, so its next approach is a new one. */
  away: boolean;
  /** No new encounter before this time (s): the cooldown after a charge. */
  rested: number;
  /** Where the charge is aimed; close to the school it commits to a heading and drives straight through. */
  aimX: number; aimZ: number; committed: boolean; line: number;
  /** Why an encounter that will become a charge has not yet (for tuning): 'dive', 'range', 'bearing' or 'line'. */
  waiting: string;
};

/**
 * A leap clear of the water (DOLPHIN_BREACH in breach.ts): the run-up (`build`), the arc through the
 * air (`air`), the plunge back under and the return to its depth (`reentry`); or a run-up called
 * off at its last check, blending into an ordinary breath (`settle`). One stage at a time, in order.
 */
type Leap = {
  stage: BreachStage | 'settle';
  /** Seconds into this stage; its speed when the run-up began; the heading it lines up on, and whether that is now fixed. */
  since: number; from: number; heading: number; locked: boolean;
  /** Where it leaves the water and lands again, as last judged (for tuning overlays). */
  exitX: number; exitZ: number; landX: number; landZ: number;
  /** A called-off run-up: its height's difference from the breath it blends into, fading out. */
  offset: number;
  /** Where the run-up started: its height and vertical speed (a breath may already be rising). */
  start: { y: number; speed: number };
  /** Its settings (the species' breach, or a special move's leap), and which way its twist rolls it (±1). */
  config: BreachConfig; side: number;
  /** How fast its path climbs now (units/s): the body pitches along it, not along a height the bottom may hold up. */
  rate: number;
  /** How far over its path the bottom holds it now (units), eased. */
  held?: number;
  /** The same for what is drawn between two steps, and when that was last worked out (s). */
  lifted?: number; liftedAt?: number;
};
/** A follower's place beside and behind its leader: across and behind (units), moving `from` one `to` another in a trade. */
type Place = { from: readonly [number, number]; to: readonly [number, number]; since: number; dip: number };
/** Animals that swim together: the leader first (a lone animal is a group of one). */
type Group = {
  /** How it swims together (null for a lone animal), how many it has, and its members, the leader first. */
  style: GroupStyle | null; size: number; members: Animal[];
  /** When its last leap ended (s); the next time two members trade places; trades so far and when the last began. */
  lastLeap: number; nextSwap: number; swaps: number; traded: number;
  /** A follower's place ran up against the island: the group swings its places to the open side. */
  blocked: boolean;
  /** Arriving as a new discovery (null for the rest), and how far its dive clock is shifted after arriving (s); when it began to rise into view where it lives, if it did (`arrive`). */
  arrival: Arrival | null; diveShift: number; emerged: number;
  /**
   * A sounder's dive cycle it last decided on (`decideSound`), whether it sounds out on it, whether it did on the one before, and whether its
   * last turn to sound out was given up for another group's (it goes first next time).
   */
  sound: { index: number; on: boolean; before: boolean; refused: boolean };
  /** Leaving the island (null for the rest). */
  departure: Departure | null;
};

/**
 * An act under way: how far it has turned the animal so far (`turned`, rad) and moved it along (`moved`, body lengths), and how much of its
 * rises and dips there is room for where it is made (`high` and `low`, shares), how quickly it is rising (`rate`, units/s, eased), and how high it lies on
 * the bottom (`foot`, eased). An `echo` is a follower's, made with its leader's.
 */
type ActMove = { id: MoveId; since: number; act: Act; side: number; turned: number; moved: number; rate: number; foot?: number; high: number; low: number; echo?: boolean };
type Animal = {
  model: MarineModel; lane: number;
  /** How it moves. The species' own (`base`) for most; a group's leader steers with a footprint wide enough for all of it. */
  m: Movement; base: Movement;
  group: Group;
  /** 0 for the leader, 1 on for followers; a follower's place, and where that is in the water now (for overlays). */
  index: number; place: Place | null; slotX: number; slotZ: number;
  /** Seconds its dive and breaths run behind its leader's. */
  delay: number;
  /** The breath cycle it last decided on, the one in which it leapt (that breath is skipped), and until when a leap it rolled may still begin. */
  cycle: number; leapt: number; waiting: number;
  /** How far into a breath at the surface it is as of its last step (0 to 1: `breathing`), and whether this breath has left its ring yet. */
  breath: number; ringed: boolean;
  /** An extra breath begun in Explorer, in simulation seconds. */
  surfaceAt?: number;
  cueAt?: number;
  /** Ease out of a visible deep pass for a tap, never out of a sound-out. */
  riseForTap?: { start: number; end: number };
  gesture?: { action: Encounter; at: number };
  invited?: { notify?: (action: Encounter) => void; launched: boolean };
  /** During a close pass a manta unfurls its lobes and a sailfish raises its sail. */
  displayAt?: number;
  rollAt?: number;
  dashAt?: number;
  speciesId?: string;
  leap: Leap | null;
  /**
   * A special move under way (special-moves.ts): which, how long it has run (s), the act it plays (null for a leap, which `leap` runs) and
   * which side it is mirrored to (±1), and how far it has turned and been moved by it (ActMove); the act's pose now (`acting`). Whether its species has moves (`mover`); when its next one is due
   * (s), how many it has drawn, the one waiting for its moment and until when it may wait; the breath it last lifted its flukes on.
   */
  move: ActMove | { id: MoveId; since: number; act: null; side: number } | null;
  acting: ActPose; mover: boolean; nextMove: number; moveCount: number; pending: MoveId | null; moveWait: number; fluked: number;
  /** In a pod's porpoising bout: its settings, the leaps it has still to make, and when it may make its first (until a while after). */
  bout: { config: BreachConfig; left: number; next: number } | null;
  /** Body pitch (rad, positive nose down), how far out of the water it is (0..1), and its world height last step. */
  /** How far it has turned over onto its back to float (0..1), eased (Movement.breathe.float). */
  floated?: number;
  pitch: number; air: number; worldY: number;
  /** A barrel roll's progress (rad, 0 between rolls), on top of its bank; and whether the water had room for the roll of the time that has come round. */
  spin: number; rolled: { index: number; room: boolean };
  x: number; z: number; y: number; heading: number; speed: number; turn: number; bank: number; climb: number;
  /** Apparent offset toward the viewer (see apparentShift), and how much closer than its island clearance it may pass islets. */
  shift: number; allowance: number;
  /** +1 or -1: which way it goes round the island (always). A half turn keeps to one side (+1 or -1, as `turn`) until it is done. */
  direction: number; halfTurn: number;
  /** Smoothed desired change of heading (rad), relative to the current heading. */
  want: number;
  /**
   * How it is really getting on (`watch`): its velocity over the last couple of seconds (units/s, smoothed), against the pace it swam at,
   * smoothed alike; and where it is in being freed when it has stalled (0 swimming freely, 1 steering for the deep side of its water, 2 turned
   * about), since when (s).
   */
  vx: number; vz: number; swum: number; stall: number; stallSince: number; stallX: number; stallZ: number;
  /** Where it was STALL.long seconds ago at most, when, and how far it has swum since (units). */
  anchorX: number; anchorZ: number; anchorAt: number; path: number;
  /** Its speed over the ground as it is seen to swim (units/s, smoothed over a few steps), and the speed it was aiming for in its last step. */
  travel: number; target: number;
  /** Slowing (0..1) and rise (units) while making room for another animal; the pace of one it waits behind; how involved it is with others (0..1). */
  brake: number; lift: number; follow: number; followSpeed: number; busy: number;
  /** How much faster (or, negative, slower) it goes to keep its place in the cast round the island (-1..1: SPACING): leaders only. */
  spacing: number;
  /**
   * Its place in the carousel (CAROUSEL, leaders only): the lane of the one it is passing (-1 for none) and since when (s), and how long it
   * has been pressed up behind the one ahead of it while easing off all it may (s).
   */
  passing: number; passSince: number; pressed: number;
  /** The pass it is in after this step's spacing (`passing` once every leader's spacing is decided). */
  passingNext: number;
  previous: { x: number; z: number; y: number; heading: number; bank: number; pitch: number; spin: number; travel: number; thrust: number; intent: number };
  /** How hard it is speeding up or easing off toward the pace it aims for, and the turn it sets itself to (its pose's `thrust` and `intent`), as of its last step. */
  thrust: number; intent: number;
  /** How fast its bank is changing (rad/s), and whether it is a fish or a shark (its rig's: they lean visibly into every turn). */
  bankRate: number; finned: boolean;
  /** Its depth before any breath at the surface (air-breathers rise from it and settle back to it). */
  level: number;
  /** Its body, how it lives in the water and the room it keeps from the bottom (marine-bodies.ts). */
  hull: Hull; stance: Stance; margin: number;
  /** The island's steering field with the water too shallow for this animal counted as shore (seabed.ts). */
  field: ShoreField;
  /**
   * The ocean it keeps to: the usual one (OCEAN_GROWTH: widening as the island levels up), never lower than its clear view (a later haze
   * leaves more of the view clear: a follower's place and its turning back are judged in it), wider by this factor where the shelf leaves a
   * big body no water in the view (shelf-water.ts).
   */
  world: World; factor: number;
  /** Where its body fits: signed distance to the places too shallow for it (negative in them), where the camera shows it. */
  free: Shallows;
  /**
   * Where the bottom puts it (heights above the swimming level): the lowest its middle may be right now,
   * the lowest it will need to be a few seconds ahead, and the highest (its back just under the surface);
   * and how far it may sink on a dive from where it is (units).
   */
  lo: number; ahead: number; hi: number; room: number;
  /** The highest the bottom puts its middle at the points ahead of it, as of its last look. */
  seen: number;
  /** How far it sinks on a dive as of the last step (units below its height). */
  sunk: number;
  /** How far it may sink for what is drawn of it to stay where its swimming keeps it (`viewReach`, units: PASS_SINK at most), easing. */
  reach: number;
  /** How deep it is held for now, under an animal it is passing under (`holdUnder`, units: the least it sinks). */
  hold: number;
  /** Its dive, and how much it counts for the others (`presence`), as of the start of the step: worked out once a step for all who ask. */
  now: Dive; present: number;
  /** The bottom's envelope it aims over (heights above the swimming level): never lower than the lowest it needs to be ahead, falling back slowly. */
  envelope: number;
  /** How much farther out from the shore the water lets it go (units, as of its last look; negative before the first). */
  ridge: number;
  /** How fast its swimming height is climbing (units/s, smoothed): the slope it follows, for its pitch. */
  slope: number;
  pose: MarinePose;
  steering: { roam: [number, number]; island: [number, number]; animals: [number, number]; frame: [number, number]; band: number; lane: number; low: number; high: number; gives: number };
  /** Only for species that hunt the tuna school, when there is one. */
  hunt: Hunt | null;
};

/** A group's leader steers for all of it: its footprint and island clearance widen to take in its followers' places. */
function spread(m: Movement, style: GroupStyle, followers: number): Movement {
  const places = style.places.slice(0, followers);
  const across = Math.max(...places.map(([x]) => Math.abs(x))) + style.wander;
  const behind = Math.max(...places.map(([, z]) => z)) + style.wander;
  return { ...m, halfWidth: m.halfWidth + .7 * across, halfLength: m.halfLength + .5 * behind, islandClearance: m.islandClearance + .25 * across };
}

/**
 * A body's water as one sea (`cells` on seabed.ts's FIELD_GRID, 1 where the water is too shallow for it, its thin streaks opened): only
 * the water that joins the open sea round the island by a way at least three cells wide (three quarters of a unit, room to turn) is the
 * body's. Water cut off from it, or joined to it only by a passage a cell or two wide (a lagoon's deep holes and channels behind the reef's
 * crest, for a small body), counts as too shallow too: a body in one would go round and round its edge, or up and down a dead end, or press
 * against it. The open sea is wherever the grid ends, the same far out round every island whatever its level or the frame the animals keep
 * to (the grid is the last level's frame and more), so the water found is too. The cells as they were, where none of the body's water
 * reaches the open sea.
 */
export function seaWater(cells: Uint8Array) {
  const { columns, rows } = FIELD_GRID, count = columns * rows;
  // The water with water all round it (the grid's edge is open sea): a passage a cell or two wide has none.
  const wide = new Uint8Array(count), sea = new Uint8Array(count), queue = new Int32Array(count);
  for (let j = 0, n = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++, n++) {
      if (cells[n]) continue;
      let open = 1;
      for (let b = Math.max(0, j - 1); b <= Math.min(rows - 1, j + 1) && open; b++) for (let a = Math.max(0, i - 1); a <= Math.min(columns - 1, i + 1); a++) if (cells[b * columns + a]) { open = 0; break; }
      wide[n] = open;
    }
  }
  // Out from the open sea through it, side to side (never only corner to corner).
  let head = 0, tail = 0;
  const reach = (n: number) => { if (wide[n] && !sea[n]) { sea[n] = 1; queue[tail++] = n; } };
  for (let i = 0; i < columns; i++) { reach(i); reach((rows - 1) * columns + i); }
  for (let j = 1; j < rows - 1; j++) { reach(j * columns); reach(j * columns + columns - 1); }
  while (head < tail) {
    const n = queue[head++], i = n % columns;
    if (i > 0) reach(n - 1);
    if (i < columns - 1) reach(n + 1);
    if (n >= columns) reach(n - columns);
    if (n < count - columns) reach(n + columns);
  }
  if (!tail) return cells;
  // And back out to the edge of the water by the cell it was taken in by.
  const out = new Uint8Array(count);
  for (let j = 0, n = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++, n++) {
      let near = 0;
      if (!cells[n]) for (let b = Math.max(0, j - 1); b <= Math.min(rows - 1, j + 1) && !near; b++) for (let a = Math.max(0, i - 1); a <= Math.min(columns - 1, i + 1); a++) if (sea[b * columns + a]) { near = 1; break; }
      out[n] = near ? 0 : 1;
    }
  }
  return out;
}

/**
 * What is kept with a seabed of each body's water, by the body's key: which side of the edge of the water too shallow for it each place is
 * (seabed.ts, `edgeSide`), and the field of the water it keeps to (`free`).
 */
const bodyFields = new WeakMap<Seabed, Map<string, { side?: (x: number, z: number) => number; free?: Shallows }>>();
function keptFor(seabed: Seabed, key: string) {
  let bodies = bodyFields.get(seabed);
  if (!bodies) bodyFields.set(seabed, bodies = new Map());
  let store = bodies.get(key);
  if (!store) bodies.set(key, store = {});
  return store;
}

/**
 * A small shared simulation (see docs/marine-navigation.md). Each animal blends a few steering
 * influences into one desired direction: roaming along the coast at its own distance offshore,
 * passing other animals in lanes (smaller, nimbler ones making most of the room), keeping its
 * species' clearance from the island and islets, and staying in frame. The result is smoothed,
 * and turning is rate-limited and damped per species, so course changes read as intentional.
 * A species that swims in a group (marine-groups.ts) is steered by its leader, with the others
 * following in loose places of their own; air-breathers now and then leap clear of the water
 * (breach.ts). The ocean area grows with the island's level (OCEAN_GROWTH in steering.ts). Species
 * that live on the reef (`habitat`) are handed to reef-life.ts, stepped and published with the rest.
 */
export function createMarineMotion(everyMember: readonly MarineMember[], level = 1, options: {
  /** Add the tuna school: true for TUNA_SCHOOL.size fish (0 leaves it out), or a number of fish. */
  school?: boolean | number;
  /** Varies the school's start, the hunter's rolls and the leaps (0..1); the same seed replays the same scene. */
  seed?: number;
  /** Replaces every leaper's chance that a breath becomes a leap (0..1), for reviewing leaps. */
  leap?: number;
  /** The special moves (special-moves.ts), for reviewing them: `rate` times as often (1 unless set), and only these (all unless set). */
  moves?: { rate?: number; only?: readonly MoveId[] };
  /** Species (their lanes) that wait out of sight until arrive() brings them in: new discoveries. */
  arriving?: readonly number[];
  /** Which island they swim around (its own outline and size): the reef's unless told. */
  shape?: IslandShape;
  /**
   * With several islands in one ocean (the explorer), all of them and which this is, and how far the water reaches: the bank between them
   * and the open sea's floor shape the seabed under the animals, as the water draws it.
   */
  world?: { islands: readonly OceanIsland[]; index: number; reach?: WaterExtent };
  /** The bottom they swim over instead of the island's (the tests': a flat one to see how an animal moves by itself, a rough one to see it never clip). */
  seabed?: Seabed;
  /** Simulation steps a second (MOTION_CADENCE unless given; 30 halves the work). */
  cadence?: number;
  /**
   * The explorer's (no haze, a camera of its own): how far up and down from the island's middle its animals' frame reaches (units: the
   * frame's half-height, the level's own unless given), which the clear view they keep to then fills; and what its camera shows now (world
   * x and z, for arrivals and departures) and where it looks along z when that is not given. Home leaves them out.
   */
  frameZ?: number;
  /** Explorer's spontaneous hunts. Home and isolated motion studies stay quiet. */
  pursuits?: boolean;
  /** Whether the selected animal's projected action fits above the Explorer card. */
  fitsAction?: (span: number) => boolean;
  view?: (y: number) => ShownView;
  focus?: number;
} = {}) {
  /** The simulation's step (s), and the tuna school's: it steps every other step (interpolated like the animals): smooth for small fish, half the cost. */
  let STEP = 1 / (options.cadence ?? MOTION_CADENCE), SCHOOL_STEP = STEP * 2;
  const shape = options.shape ?? 'reef';
  let field = createShoreField(level, shape), current = level;
  // The bottom they swim over (seabed.ts), baked once per island and level.
  let reach = options.world?.reach;
  const bake = () => options.seabed ?? createSeabed(current, shape, options.world && { ...options.world, reach });
  let seabed = bake();
  /** The bare bottom as it is drawn, with the big things on it (the steamer), for the animals that lie on it: the reef's own (reef-life.ts). */
  const underReef = (x: number, z: number) => seabed.exact(x, z) + Math.max(0, seabed.solid(x, z) - seabed.ground(x, z));
  /** How much stands on the bottom at a point (coral heads, rocks, the steamer), for the animals of the reef that settle on open sand. */
  const standing = (x: number, z: number) => seabed.floor(x, z) - seabed.ground(x, z);
  const seed = options.seed ?? 0;
  const hunts = options.pursuits && (shape === 'reef' || shape === 'kelp') ? createPursuits<Animal>(shape, level, seed) : null;
  // The reef's animals keep to the reef (reef-life.ts); everything here is the open water's, which pays them no attention.
  const onReef = (m: MarineMember) => (MOVEMENT[m.model].habitat ?? 'open-water') !== 'open-water' && isReefModel(m.model);
  const members = everyMember.filter((m) => !onReef(m));
  const reefMembers = everyMember.flatMap((m) => (onReef(m) && isReefModel(m.model) ? [{ model: m.model, lane: m.lane }] : []));
  // (made when the first of them joins the island, if none is there to begin with)
  const reefLife = (start: typeof reefMembers, at: number) => createReefLife(start, at, { seed, arriving: options.arriving, shape, acts: !options.moves?.only, bottom: () => underReef, stands: () => standing });
  let reef = reefMembers.length ? reefLife(reefMembers, level) : null, reefVersion = reef?.version ?? 0;
  /**
   * Species on the island: dives are staggered among them (see ocean-depth.ts); group members count once. As species come and go
   * (`add()`, `depart()`) it eases to their number, so no animal's dive jumps.
   */
  let population = members.length;
  // The ocean area animals keep to and their extra roaming room: this level's, easing to a new level's after setLevel().
  /**
   * The clear view the animals keep to (CLEAR_VIEW), at the ocean's current scale: an oval about (0, `cz`) (apparent places, as the
   * steering judges them) with half-sizes the frame's across (`x`, a body's own frame's: see `ovalEdge`) and `z` up and down the view.
   * On the card, up and down it reaches to where the haze begins to take an animal (`clearAt` of the view's half-height, at the height its
   * apparent place is seen at: `SEEN_Y`), centred where the camera shows the swimming (the frame's middle too); in the explorer, the frame's own.
   */
  // (several islands in one ocean, or the explorer's frame: the explorer's camera, which looks at the island's middle and has no haze)
  const card = !options.frameZ && !options.world;
  const focus = options.focus ?? (options.world ? 0 : CARD_FOCUS_Z), clearAt = OCEAN.edgeFade.start + CLEAR_VIEW.past;
  const seen = viewBounds(SEEN_Y, 1, 1, focus), middle = card ? (seen.top + seen.bottom) / 2 : 0;
  /** How far up and down from its middle the clear view reaches at an ocean scale. */
  // (never lower than the frame: with the haze starting low, the clear view's lanes at the frame's height are already at its start)
  const clearZ = (scale: number) => options.frameZ ?? Math.max(clearAt * (seen.bottom - seen.top) / 2, WORLD.z) * scale;
  const clear = { cz: middle, z: 0 };
  /**
   * The card's haze lies along the top and bottom of the view, so a body giving way past its clear view where its water leaves it too little
   * lane inside it (CLEAR_VIEW.need) is held out of it by a band: no farther up or down the view from the clear view's middle than where the
   * haze would take `CLEAR_VIEW.cap` more than its start (as the clear view's edge is where it takes `past` more: both no lower than the
   * frame), a share of the clear view's height (`capAt`: `clear.z` times it). Its pull back in is firm there whatever its lane. The sides,
   * where there is no haze, and the explorer, which has none, have no such bound.
   */
  const capAt = options.frameZ ? Infinity : (OCEAN.edgeFade.start + CLEAR_VIEW.cap) / clearAt;
  /**
   * The frame animals keep to at a level: the level's own, centred where the camera shows the swimming; the explorer's, `frameZ` high. Only
   * the last resort now (the clear view is what they keep to), and the same whatever the haze (the school's and every hold are judged in it);
   * each animal's own (`world`) is never lower than its clear view, so that a later haze, which widens the clear view, never leaves the
   * clear view reaching past the frame its followers keep their places in.
   */
  const frameFor = (at: number): World => ({ x: worldFor(at).x, z: options.frameZ ?? worldFor(at).z, cz: middle });
  const ocean = { world: frameFor(level), roam: roamFor(level) };
  let goal = { world: frameFor(level), roam: roamFor(level) };
  const fitClear = () => { clear.z = clearZ(ocean.world.x / WORLD.x); };
  fitClear();
  const size = typeof options.school === 'number' ? options.school : options.school ? TUNA_SCHOOL.size : 0;
  /**
   * Where the water lets an animal swim, for its body (marine-bodies.ts tooShallow): its steering field, the island's with the
   * places too shallow for it counted as shore, so the steering that follows the coast follows the lagoon, the crest and the shelf
   * too. Where the shelf leaves a big body no water inside the view, shelf-water.ts decides what it does (`factor`: how much wider
   * than the usual its ocean is). Animals of a kind share them. `free` is how far a place is from the shore.
   */
  type Water = { field: ShoreField; factor: number; free: Shallows; offset: number };
  const waters = new Map<string, Water>();
  /**
   * What a body's water is at this level whatever room it keeps (`waterSteps`): how much wider than the usual its ocean is, and the field
   * of the water it keeps to. Worked out at once when a body needs it, or ahead, a slice at a time (`prepare`), for one about to join.
   * (`generation` counts the seabeds: a step left from before a new one finishes into nothing.)
   */
  type Base = { factor: number; free: Shallows };
  const bases = new Map<string, Base>(), making = new Map<string, Steps<void>>();
  let generation = 0;
  const keyOf = (hull: Hull, margin: number, tilt: number, steepest: number) => `${hull.keel},${hull.wing},${hull.nose},${hull.tail},${hull.crest},${hull.width},${hull.length},${margin},${tilt},${steepest}`;
  function* waterSteps(id: string, key: string, hull: Hull, margin: number, tilt: number, steepest: number, fit: ShelfInput['fit']): Steps<void> {
    const bed = seabed, coast = field, level = current, made = generation, store = keptFor(bed, key);
    // The places too shallow for the body, judged where it is drawn (nearer the viewer than the map: shallows are judged there).
    // (worked out for the whole grid at once, the first time a body of this size is seen on this seabed: and only which side of their edge
    // a place is, which is all that is asked of them, not how far)
    if (!store.side) { const cells = yield* tooShallowSteps(bed, coast, hull, margin, tilt, steepest); store.side ??= edgeSide(cells); yield; }
    const side = store.side, shallow = (x: number, z: number) => side(x, z - SHALLOWS_SHIFT) < 0;
    // (judged in the frame the animals keep to: shelf-water.ts looks out from its middle, `middle` along z where the camera shows the swimming)
    const shelf = shelfWater({ world: frameFor(level), fit, shallow: middle ? (x, z) => shallow(x, z + middle) : shallow });
    // A thin streak of them is no shore (one cell of the field's grid: where the coast's direction turns between two of the field's
    // cells, a body heading along it swings its tail over a slope at one and not the next): the places too shallow are opened by that much,
    // so that what the steering follows is the water's shape, not its specks. (A body passing one is held clear of the bottom as always.)
    if (!store.free) {
      yield;
      const { columns, rows, step, x0, z0 } = FIELD_GRID, seen = new Uint8Array(columns * rows);
      for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < columns; i++, k++) seen[k] = shallow(x0 + i * step, z0 + j * step) ? 1 : 0;
      // (and only the water that joins the open sea by a way wide enough to swim: `seaWater`)
      const open = seaWater(openedCells(seen));
      yield;
      store.free ??= bed.distanceTo(`${key}|sea`, (_x, _z, n) => open[n] === 1);
    }
    if (made === generation) bases.set(id, { factor: shelf.factor, free: store.free });
    making.delete(id);
  }
  /** Its water's steps (the same ones for everyone who asks while they run), or null once it is known. */
  function stepsFor(hull: Hull, margin: number, tilt: number, stance: Stance, fit?: ShelfInput['fit']) {
    const steepest = stance.kind === 'bottom' ? STEEPEST_BOTTOM : Infinity, key = keyOf(hull, margin, tilt, steepest), id = `${key}|${fit?.ring}|${current}|${generation}`;
    if (bases.has(id)) return { id, steps: null };
    let steps = making.get(id);
    if (!steps) making.set(id, steps = waterSteps(id, key, hull, margin, tilt, steepest, fit));
    return { id, steps };
  }
  function waterFor(islandClearance: number, roamInner: number, tilt: number, hull: Hull, margin: number, stance: Stance, fit?: ShelfInput['fit']): Water {
    const { id: base, steps } = stepsFor(hull, margin, tilt, stance, fit), id = `${base}|${islandClearance}|${roamInner}`, kept = waters.get(id);
    if (kept) return kept;
    if (steps) finish(steps);
    const { factor, free } = bases.get(base)!;
    // (the room it keeps off the shallows is steering's: they count that much nearer than they are)
    const offset = islandClearance + roamInner - shallowClearOf(hull) * KEEP_OFF_SHALLOWS, water = { field: avoidShallows(field, free, offset), factor, free, offset };
    waters.set(id, water);
    return water;
  }
  // The school keeps to water of its own the same way (SCHOOL_WATER is the least it lives in), in an ocean as wide as that water asks.
  const schoolWater = () => waterFor(TUNA_SCHOOL.fishClearance + SCHOOL_SLACK, 0, 0, SCHOOL_WATER, TUNA_MARGIN, { kind: 'open', band: .5 }, SCHOOL_SHELF);
  /**
   * An animal's own view of its water (`field` and `free`, looked up where the camera shows it): the places too shallow for it judged under its
   * body at whatever depth it is. A water's fields are judged for a body at the usual depth, seen `SHALLOWS_SHIFT` nearer the viewer than the
   * bottom under it; one nearer the surface is seen less far from it (`apparentShift`), and judged so, it would keep that much too near the
   * shallows on the far side of the island and too far off them on the near side.
   */
  function own(a: Animal, water: Water) {
    const under = (z: number) => z + SHALLOWS_SHIFT - a.shift, seen = (z: number) => z + SHALLOWS_SHIFT;
    const free: Shallows = Object.assign((x: number, z: number) => water.free(x, under(z)), { sample: (x: number, z: number, out: ShoreSample) => water.free.sample(x, under(z), out) });
    // Steered off them where it is drawn too, against the reef that reaches the surface (the crest, a shelf's lip: drawn where they are), a
    // little nearer there (`SEEN_GIVE`): on the far side of a wall a body is drawn toward it, and kept to the bottom's room alone it slips
    // behind it. Only steered so: held (`free`, and where it starts) by the room under its body, which its depth does not change.
    const drawnNearer = (x: number, z: number) => water.free(x, seen(z)) + SEEN_GIVE < water.free(x, under(z));
    const drawn: Shallows = Object.assign((x: number, z: number) => Math.min(water.free(x, under(z)), water.free(x, seen(z)) + SEEN_GIVE), {
      sample: (x: number, z: number, out: ShoreSample) => {
        const nearer = drawnNearer(x, z);
        water.free.sample(x, nearer ? seen(z) : under(z), out);
        if (nearer) out.distance += SEEN_GIVE;
      },
    });
    return { free, field: avoidShallows(field, drawn, water.offset) };
  }
  /** A field of the water an animal keeps to (looked up where the camera shows it) at the bottom's own places (SHALLOWS_SHIFT nearer the viewer). */
  const atBottom = (free: Shallows): Shallows => Object.assign((x: number, z: number) => free(x, z + SHALLOWS_SHIFT), { sample: (x: number, z: number, out: ShoreSample) => free.sample(x, z + SHALLOWS_SHIFT, out) });
  const firstWater = size > 0 ? schoolWater() : null;
  let schoolFactor = firstWater?.factor ?? 1;
  // (its frame is the level's, as wide as its water asks, about the island's middle: with the haze from .70 its middle never reaches the
  // haze, at most .67 of the view's half-height from its middle; centred where the animals' is, a split of the school in the scenes
  // tuna-school.test watches left its tap target off its middle 7% of the calm time)
  const schoolOcean = { world: { x: ocean.world.x * schoolFactor, z: ocean.world.z * schoolFactor }, get roam() { return ocean.roam; } };
  const school = firstWater ? createTunaSchool(firstWater.field, { seed, size, ocean: schoolOcean, seabed, keepOut: atBottom(firstWater.free) }) : null;
  /** Where the bottom puts an animal at (x, z), `ahead` seconds along its way; heights above the swimming level, which the motion works in. */
  function survey(a: Animal, now = false) {
    // The bottom under it is read every other step and the slope ahead of it every tenth (staggered, so they are not all in one step):
    // the bottom changes slowly under a swimmer, and what is drawn is checked against it again every frame (publish).
    // (leaping, or with the bottom close under what is drawn of it, every step: read every other step, a wall would hold it up in steps)
    const tick = Math.round(time / STEP) + a.lane;
    if (now || tick % 2 === 0 || (a.leap && a.leap.stage !== 'settle') || a.y - a.sunk < a.lo + CLEAR_WELL) {
      const roll = a.bank + a.spin;
      a.lo = lowestMiddle(seabed, a.hull, a.margin, a.x, a.z, a.heading, a.pitch, roll) - SWIM_LEVEL;
      a.hi = SURFACE_Y - hullTop(a.hull, a.pitch, roll) - SWIM_LEVEL;
      // Looking ahead along its heading, so it rises for a slope before it reaches it.
      if (now || tick % LOOK_EVERY === 0) {
        // (round the turn it is in, as far as it will have turned by then: straight ahead, the wall it turns over is not there until it is on it)
        // (one dodging under a hunter turns too hard for where it would be in seconds to be where it is going: it looks only just ahead, and keeps down)
        // (nor in a move that turns it: which way it goes is the move's, looked over before it began, not where its nose points on the way round)
        const dodging = hunts?.current()?.prey === a || !!a.move?.act?.turns;
        // (in a special move, as it swims, level: stood on end or rolled over, its own depth would rise to clear its tail, and it would come out of the move
        // too high, sinking back through whoever is passing under it. The move itself keeps over the bottom: rise)
        const swims = !a.move?.act, pitch = swims ? a.pitch : 0, lean = swims ? roll : tiltOf(a);
        let ahead = -Infinity;
        for (const seconds of LOOK_AHEAD) {
          if (dodging && seconds > LOOK_AHEAD[0]) break;
          const turned = clamp(a.turn * seconds, -1.2, 1.2), way = a.heading + turned / 2, far = a.speed * seconds;
          ahead = Math.max(ahead, lowestMiddle(seabed, a.hull, a.margin, a.x + Math.sin(way) * far, a.z + Math.cos(way) * far, a.heading + turned, pitch, lean) - SWIM_LEVEL);
        }
        a.seen = ahead;
      }
    }
    a.ahead = a.move?.act ? a.seen : Math.max(a.lo, a.seen);
  }
  /** The pitch (nose down positive) that lays a body along the bottom under it: from where its nose and tail end are over it. */
  function groundPitch(a: Animal) {
    const end = .75 * a.hull.length, hx = Math.sin(a.heading), hz = Math.cos(a.heading);
    return clamp(-Math.atan2(seabed.floor(a.x + hx * end, a.z + hz * end) - seabed.floor(a.x - hx * end, a.z - hz * end), 2 * end), -.4, .4);
  }
  /**
   * A turn can take a big body into the places too shallow for it (a half turn of a whale shark is three units across, and where the
   * deep water is a narrow ring it swings out over the shelf, or past the edge of its ocean): it is held to the edge of the water it
   * fits in, sliding along it, by taking back the step that went into it. Not while it is leaping or arriving from beyond the view.
   */
  const way: ShoreSample = { distance: 0, nx: 0, nz: 1 };
  /**
   * A unit direction (x, z) with `share` of what of it points into an edge (its normal `n` pointing out of it) taken out, as a unit
   * direction again, in `slid`; the direction as it was where little but the part into the edge was left of it.
   */
  const slid = { x: 0, z: 0 };
  function slideAlong(x: number, z: number, n: ShoreSample, share: number) {
    const into = x * n.nx + z * n.nz;
    slid.x = x; slid.z = z;
    if (into >= 0) return;
    const sx = x - into * n.nx * share, sz = z - into * n.nz * share, length = Math.hypot(sx, sz);
    if (length > .2) { slid.x = sx / length; slid.z = sz / length; }
  }
  /**
   * Where an apparent place (x, z) sits in an animal's clear view (1 at its edge: CLEAR_VIEW, `clear`), and the inward direction there
   * (`towardIn`, written in place). Its oval is as wide as its own frame (a big body's ocean may be wider than the usual: `factor`), and on
   * the card as high as the view's clear middle whatever the body (the haze is the view's); in the explorer, its frame's own.
   */
  const towardIn = { nx: 0, nz: 0 };
  function ovalEdge(a: Animal, x: number, z: number) {
    const ex = a.world.x * (options.frameZ ? 1 : CLEAR_VIEW.sides / LANE.edge), ez = options.frameZ ? clear.z * a.factor : clear.z, u = x / ex, v = (z - clear.cz) / ez, gx = u / ex, gz = v / ez, g = Math.sqrt(gx * gx + gz * gz) || 1;
    towardIn.nx = -gx / g; towardIn.nz = -gz / g;
    return Math.sqrt(u * u + v * v);
  }
  /** The farthest out (a share of the usual frame) it may be: see FRAME_HOLD. */
  const holdOf = (a: Animal) => Math.min(a.index ? FOLLOWER_HOLD : FRAME_HOLD, FRAME_HOLD_OWN * a.factor);
  /**
   * How far (units) it may sink on a dive, a deep pass's PASS_SINK at most, for what is drawn of it to stay where its swimming keeps it.
   * Sinking draws it nearer the viewer (apparentShift: half a unit for each unit down): on the island's far side toward the island, on its
   * near side toward the bottom of the view. So it sinks no farther than keeps what is drawn of it, from where it is drawn at its swimming
   * height, no nearer the shore than its island clearance (or where it is, if nearer), no nearer the shallows it keeps off than its swimming
   * keeps it, over water no shallower than REACH.crest (the reef's crest, drawn where it is: near the surface; or than where it is drawn now,
   * if shallower), and inside its clear view (CLEAR_VIEW: none at all outside it; in the explorer, whose frame is its clear view, out of
   * its outer tenth, REACH.edge, unless its swimming has it there already), and no farther out in the level's frame than REACH.frame of it
   * (unless its swimming has it there already). All judged from where it is drawn at its swimming height, not where a pass has it now (a
   * pass's reach then holds steady as it sinks). Looked at REACH.looks places along the way.
   * Nor does it sink down into another animal it is over on screen: it stays UNDER_CLEAR above any body under it there (its own group's
   * aside, which dive one after another), so a pass is always under the others or over them, never through.
   */
  function viewReach(a: Animal) {
    const x = a.x, z = a.z + apparentShift(a.level), under = a.z + a.shift;
    const edge = ovalEdge(a, x, z), outer = card ? 1 : Math.max(REACH.edge, edge), band = Math.max(REACH.frame, frameEdge(x, z, ocean.world));
    if (edge > 1) return 0;
    const land = Math.min(field.shore(x, z), a.m.islandClearance) - .02, keep = Math.min(a.free(x, z), shallowClearOf(a.hull) * KEEP_OFF_SHALLOWS) - .02;
    const water = Math.min(SURFACE_Y - seabed.floor(x, z), REACH.crest) - .02;
    let reach = 0;
    for (let k = 1; k <= REACH.looks; k++) {
      const s = k / REACH.looks * PASS_SINK / 2;
      if (field.shore(x, z + s) < land || a.free(x, z + s) < keep || SURFACE_Y - seabed.floor(x, z + s) < water || ovalEdge(a, x, z + s) > outer
        || frameEdge(x, z + s, ocean.world) > band) break;
      reach = 2 * s;
    }
    for (const o of everyone) {
      if (reach <= 0) break;
      // (one drawn below it now: one it is already under, holdUnder keeps it under)
      if (o === a || o.group === a.group || o.y - o.sunk >= a.y - a.sunk || o.present < .1) continue;
      // (under it now, or about to be: two swimming to meet close quicker than it comes back up)
      let meets = false;
      for (const soon of REACH.meets) {
        const qx = o.x - a.x + (Math.sin(o.heading) * o.speed - Math.sin(a.heading) * a.speed) * soon, qz = o.z + o.shift - under + (Math.cos(o.heading) * o.speed - Math.cos(a.heading) * a.speed) * soon;
        if ((meets ||= footprintGap(a.base, a.heading, o.base, o.heading, qx, qz) <= FOLLOWER_CLEAR)) break;
      }
      if (!meets) continue;
      reach = Math.min(reach, Math.max(0, a.y - o.y + o.sunk - UNDER_CLEAR));
    }
    return reach;
  }
  function leaveShallows(a: Animal, fromX: number, fromZ: number) {
    if (a.leap || !settled(a)) return;
    // (as it appears now, and as it will when it comes up to breathe, or rides over shallows: the nearer the surface, the farther up the screen)
    const here = frame(a.x, a.z + a.shift, ocean.world), up = frame(a.x, a.z + apparentShift(Math.max(a.hi, a.lo, a.ahead, SURFACE)), ocean.world), edge = up.edge > here.edge ? up : here;
    // Out of the shallows; but at the farthest out it may be (an islet's shelf reaching on past the view: `HOLD_GIVE`), it rides over them.
    const inside = a.free(a.x, a.z + a.shift), bound = holdOf(a);
    if (inside < 0 && edge.edge < bound - HOLD_GIVE) {
      a.free.sample(a.x, a.z + a.shift, way);
      takeBack(a, way.nx, way.nz, -inside);
    }
    // It keeps to the frame's bounds all the same (swinging wide behind its leader, or pressed out by others, steering alone lets it drift out),
    // a charge through the school aside, which runs its line.
    if (a.hunt?.phase === 'charge') return;
    const past = edge.edge - bound;
    if (past <= 0) return;
    takeBack(a, edge.nx, edge.nz, past * Math.min(ocean.world.x, ocean.world.z), true);
    // Eased in, it slides along the bound the less, so it goes no faster than it swims: all of the way in kept, the rest of its step along.
    const step = a.speed * STEP, dx = a.x - fromX, dz = a.z - fromZ;
    if (dx * dx + dz * dz <= step * step) return;
    const inward = Math.min(step, Math.max(0, dx * edge.nx + dz * edge.nz)), tx = dx - inward * edge.nx, tz = dz - inward * edge.nz;
    const slide = Math.sqrt(step * step - inward * inward) / (Math.hypot(tx, tz) || 1);
    a.x = fromX + inward * edge.nx + tx * slide; a.z = fromZ + inward * edge.nz + tz * slide;
  }
  /**
   * Back from where its step took it, away along (nx, nz), by `deficit` at most, no farther than the step went, and so that it moves no
   * faster than it swims: heading into the edge of its water it is turned aside (the step reflected), heading along it, it slides. Past
   * the frame's bound (`along`), where sinking (it is seen nearer the viewer the deeper it is) or swinging wide carries it out while it
   * swims along the edge, it is eased back in at no more than its pace even then.
   */
  function takeBack(a: Animal, nx: number, nz: number, deficit: number, along = false) {
    const step = a.speed * STEP, into = -(Math.sin(a.heading) * nx + Math.cos(a.heading) * nz);
    const push = Math.min(deficit, step, along ? Math.max(.5 * step, 2 * into * step) : 2 * into * step);
    if (push > 0) { a.x += nx * push; a.z += nz * push; }
  }
  /** However it is moved (swimming, eased out of land, held to its water), a body goes no faster than `MOST_PACE` times its cruising pace: nobody is suddenly moved. */
  function capStep(a: Animal, fromX: number, fromZ: number) {
    const dx = a.x - fromX, dz = a.z - fromZ, d = Math.hypot(dx, dz), most = (a.move?.act ? ACT_PACE : MOST_PACE) * a.m.cruise * STEP;
    if (d > most) { a.x = fromX + dx / d * most; a.z = fromZ + dz / d * most; }
  }
  function leaveLand(a: Animal) {
    if (field.shore(a.x, a.z) >= a.hull.length + .1) return;
    const reach = landReach(field, a.hull, a.x, a.z, a.heading, a.pitch, a.bank + a.spin);
    if (!reach) return;
    const push = Math.min(reach.depth + .01, EASE_OUT * STEP);
    a.x += reach.nx * push; a.z += reach.nz * push;
  }
  /**
   * The height (above the swimming level) an animal swims at over this bottom, with `extra` on top (its
   * drift, a lift, a dip): its place in the water between the bottom and the surface, never lower than
   * its body clears the bottom (looking ahead, so it climbs a slope in good time) or higher than its back
   * stays under the surface. Where the water is too shallow for it, it rides the bottom.
   */
  function swimHeight(a: Animal, extra: number, now = false) {
    survey(a, now);
    // Over broken ground its aim is the bottom's envelope: it climbs as soon as the bottom does, and settles back down slowly, so it never zigzags with the ground.
    // The look-ahead never lifts it above where its back stays under the surface (the steering is what turns it from a shoal ahead).
    const ceiling = Math.max(a.lo, a.hi);
    a.envelope = Math.max(a.move?.act ? a.seen : a.lo, Math.min(Math.max(a.ahead, a.envelope - (a.stance.kind === 'bottom' ? ENVELOPE_FALL_BOTTOM : ENVELOPE_FALL) * STEP), ceiling));
    const low = a.envelope, high = Math.max(low, a.hi), { kind, band } = a.stance;
    return clamp((kind === 'bottom' ? low + band : low + band * (high - low)) + extra, low, high);
  }
  /** The bottom is another (a new level, or a wider sea): its shallows move, so every animal's water is found again, and it looks at once at what is under it. */
  function rebuild() {
    seabed = bake();
    waters.clear(); bases.clear(); making.clear(); generation++;
    for (const a of everyone) {
      const water = waterFor(a.m.islandClearance, a.m.roam[0], a.m.tilt, a.hull, a.margin, a.stance);
      Object.assign(a, own(a, water)); a.factor = water.factor;
      survey(a, true);
    }
    if (school) { const water = schoolWater(); schoolFactor = water.factor; school.setField(water.field, seabed, atBottom(water.free)); }
  }
  let time = 0, accumulator = 0, schoolTick = 0;
  // The special moves: how much more often than usual (for reviewing), which are allowed, when the last began and which animal makes one now.
  const moveRate = options.moves?.rate ?? 1, moveOnly = options.moves?.only;
  let lastMoveStart = -Infinity, moving: Animal | null = null;
  /** A new animal's special-move state: none under way, its first scheduled one (a leader of a species with moves) a few minutes off. */
  function stillness(model: MarineModel, lane: number, leads: boolean) {
    const mover = !!SPECIAL_MOVES[model] || FLUKES_UP.includes(model);
    return {
      move: null, acting: restingPose(), mover, moveCount: 0, pending: null,
      nextMove: leads && SPECIAL_MOVES[model] ? time + nextMoveIn(lane, 0, seed) / moveRate : Infinity, moveWait: -Infinity, fluked: NaN, bout: null,
    };
  }
  /**
   * The last few splashes (a leap's exit and re-entry, a breath's ring), oldest overwritten first: where, when (s) and how strong (0..1),
   * whether it is a breath's ring, whose (its lane), and how big (1 a dolphin's, more for a larger body: splashSize).
   */
  const splashes = Array.from({ length: SPLASH_POOL }, () => ({ x: 0, z: 0, time: -Infinity, strength: 0, breath: false, lane: -1, size: 1 }));
  let splashHead = 0;
  /** The last few blows (Movement.blow), oldest overwritten first: from where (its blowhole), when (s), how high and wide, and its lean's way. */
  const blows = Array.from({ length: BLOW_POOL }, () => ({ x: 0, z: 0, time: -Infinity, height: 0, width: 0, lean: 0, heading: 0 }));
  /** The last few puffs of sand or bubbles a special move made (puff), oldest overwritten first: where, when (s), and how big. */
  const puffs = Array.from({ length: PUFF_POOL }, () => ({ x: 0, y: 0, z: 0, time: -Infinity, size: 0, bubbles: false }));
  let puffHead = 0;
  let blowHead = 0;
  /**
   * A species' own animal (its group's leader, followers apart: `makeFollowers`), starting round the island from the angle `first` (rad)
   * in the middle of the species' roaming band, heading along the coast; or, `arriving`, waiting out of sight to swim in to there.
   */
  function makeLeader(member: MarineMember, first: number, arriving: boolean): Animal {
    const base = MOVEMENT[member.model], style = GROUP_STYLES[member.model] ?? null;
    const count = style ? clamp(Math.round(member.group ?? 1), 1, 1 + style.places.length) : 1;
    const m = count > 1 ? spread(base, style!, count - 1) : base;
    const hull = hullOf(member.model), margin = marginOf(hull), water = waterFor(m.islandClearance, m.roam[0], m.tilt, hull, margin, stanceOf(member.model, member.speciesId)), { field: steering, free: open, factor } = water;
    const world = { x: ocean.world.x * factor, z: Math.max(ocean.world.z, clear.z) * factor, cz: middle };
    const shift = apparentShift(m.depth);
    const direction = wayRound(member.lane);
    const target = m.islandClearance + (m.roam[0] + m.roam[1]) / 2;
    const allowance = Math.max(0, m.islandClearance - m.halfWidth - ISLET_MARGIN);
    // Out from the island to the first water it fits in with the room it likes, or where there is most room if never that much
    // (a lagoon narrower than its band: it starts in the middle of the lagoon, not out beyond the reef); never in water too shallow
    // for it, or cut off from the open sea (`seaWater`), while there is any other; and well within the usual frame, round the island from
    // its own angle to the first where there is.
    let angle = first, radius = 1.5, fallback: { angle: number; radius: number } | null = null;
    for (let turn = 0, found = false; turn < 12 && !found; turn++) {
      angle = first + (turn % 2 ? -1 : 1) * Math.ceil(turn / 2) * TAU / 12;
      const best = { free: { room: -Infinity, at: NaN }, any: { room: -Infinity, at: 1.5 } };
      radius = 1.5;
      while (frame(radius * Math.cos(angle), radius * Math.sin(angle), ocean.world).edge < .9) {
        const px = radius * Math.cos(angle), pz = radius * Math.sin(angle), here = steering.island(px, pz, allowance), room = here.distance;
        // Never where some part of its body, heading along the coast there, would be in the island's dry land.
        const dry = !landReach(field, hull, px, pz - shift, Math.atan2(-here.nz * direction, here.nx * direction), 0, m.tilt * direction);
        // (in its water as it will judge it, from where the bottom under it is seen: `own`; and not pressed against the edge of it)
        const free = open(px, pz - shift + SHALLOWS_SHIFT) >= START_FREE;
        if (dry && free && room >= target) { best.free = { room, at: radius }; break; }
        if (dry && free && room > best.free.room) best.free = { room, at: radius };
        if (dry && room > best.any.room) best.any = { room, at: radius };
        radius += .05;
      }
      found = !Number.isNaN(best.free.at);
      radius = found ? best.free.at : best.any.at;
      fallback ??= { angle, radius };
      if (!found && turn === 11) ({ angle, radius } = fallback);
    }
    const x = radius * Math.cos(angle), apparentZ = radius * Math.sin(angle), z = apparentZ - shift;
    const shore = steering.island(x, apparentZ, allowance);
    const heading = Math.atan2(-shore.nz * direction, shore.nx * direction);
    const y = -.02 + m.depth + Math.sin(member.lane * 1.7) * m.bob;
    const group: Group = {
      style: count > 1 ? style : null, size: count, members: [], lastLeap: -Infinity, nextSwap: Infinity, swaps: 0, traded: -Infinity, blocked: false,
      arrival: arriving ? { stage: 'offstage', since: 0, homeX: x, homeZ: z, aspect: 1 } : null, diveShift: 0, emerged: -Infinity, departure: null,
      sound: { index: NaN, on: false, before: false, refused: false },
    };
    const animal: Animal = {
      model: member.model, lane: member.lane, group, m, base, x, z, y, heading, speed: m.cruise, turn: 0, bank: m.tilt * direction, climb: 0, shift, allowance,
      speciesId: member.speciesId, direction, halfTurn: 0,
      want: 0, brake: 0, lift: 0, follow: 0, followSpeed: m.cruise, busy: 0, spacing: 0, passing: -1, passSince: 0, pressed: 0, passingNext: -1,
      vx: Math.sin(heading) * m.cruise, vz: Math.cos(heading) * m.cruise, swum: m.cruise, stall: 0, stallSince: -Infinity, stallX: x, stallZ: z, anchorX: x, anchorZ: z, anchorAt: time, path: 0, travel: m.cruise, target: m.cruise,
      previous: { x, z, y, heading, bank: m.tilt * direction, pitch: 0, spin: 0, travel: m.cruise, thrust: 0, intent: 0 }, level: y, thrust: 0, intent: 0,
      bankRate: 0, finned: isFinned(member.model),
      hull, stance: stanceOf(member.model, member.speciesId), margin, field: steering, world, factor, free: open, lo: 0, ahead: 0, seen: -Infinity, sunk: 0, reach: PASS_SINK, hold: 0, now: ENTERING_DIVE, present: 1, hi: 0, room: Infinity, envelope: -Infinity, ridge: -1, slope: 0,
      pose: { x, y, z, heading, bank: m.tilt * direction, effort: 1, pace: 1, turn: 0, speed: m.cruise, climb: 0, pitch: 0, air: 0 },
      steering: { roam: [0, 0], island: [0, 0], animals: [0, 0], frame: [0, 0], band: target, lane: target, low: 0, high: 0, gives: 0 },
      hunt: school && SCHOOL_REACTIONS[member.model].hunts
        ? { phase: 'normal' as HuntPhase, since: 0, encounters: 0, attack: false, charges: 0, away: true, rested: 0, aimX: 0, aimZ: 0, committed: false, line: 0, waiting: '' }
        : null,
      index: 0, place: null, slotX: x, slotZ: z, delay: 0, cycle: NaN, leapt: NaN, waiting: -Infinity, breath: 0, ringed: false, leap: null, pitch: 0, air: 0, worldY: NaN, spin: 0, rolled: { index: NaN, room: true },
      ...stillness(member.model, member.lane, true),
    };
    // It starts where the water puts it, not at a height of its own.
    animal.y = animal.level = animal.previous.y = animal.pose.y = swimHeight(animal, Math.sin(member.lane * 1.7) * m.bob, true);
    animal.shift = apparentShift(animal.y);
    Object.assign(animal, own(animal, water));
    group.members.push(animal);
    if (group.style) group.nextSwap = time + (group.style.swapEvery ? group.style.swapEvery * (.5 + variation(member.lane + 17, 0)) : Infinity);
    return animal;
  }
  /** A group's other members (none for a lone animal), starting in their places behind its leader. */
  function makeFollowers(head: Animal): Animal[] {
    const style = head.group.style, made: Animal[] = [];
    for (let index = 1; style && index < head.group.size; index++) {
      const m = head.base, [across, behind] = style.places[index - 1], hull = head.hull, water = waterFor(m.islandClearance, m.roam[0], m.tilt, hull, head.margin, head.stance), { field: steering, free } = water;
      const hx = Math.sin(head.heading), hz = Math.cos(head.heading), allowance = Math.max(0, m.islandClearance - m.halfWidth - ISLET_MARGIN);
      let x = head.x + hz * across - hx * behind, z = head.z - hx * across - hz * behind;
      const shore = steering.island(x, z + head.shift, allowance);
      if (shore.distance < m.islandClearance) { x += shore.nx * (m.islandClearance - shore.distance); z += shore.nz * (m.islandClearance - shore.distance); }
      const y = head.y + style.depthSpread * (index % 2 ? -1 : 1), lane = followerLane(head.lane, index);
      const follower: Animal = {
        model: head.model, lane, group: head.group, m, base: m, x, z, y, heading: head.heading, speed: head.speed, turn: 0, bank: m.tilt * head.direction, climb: 0,
        shift: head.shift, allowance, direction: head.direction, halfTurn: 0,
        want: 0, brake: 0, lift: 0, follow: 0, followSpeed: m.cruise, busy: 0, spacing: 0, passing: -1, passSince: 0, pressed: 0, passingNext: -1,
        vx: head.vx, vz: head.vz, swum: head.swum, stall: 0, stallSince: -Infinity, stallX: x, stallZ: z, anchorX: x, anchorZ: z, anchorAt: time, path: 0, travel: head.travel, target: head.speed,
        previous: { x, z, y, heading: head.heading, bank: m.tilt * head.direction, pitch: 0, spin: 0, travel: head.travel, thrust: 0, intent: 0 }, level: y, thrust: 0, intent: 0,
        bankRate: 0, finned: head.finned,
        hull, stance: head.stance, margin: head.margin, field: steering, world: { ...head.world }, factor: head.factor, free, lo: 0, ahead: 0, seen: -Infinity, sunk: 0, reach: PASS_SINK, hold: 0, now: ENTERING_DIVE, present: 1, hi: 0, room: Infinity, envelope: -Infinity, ridge: -1, slope: 0,
        pose: { x, y, z, heading: head.heading, bank: m.tilt * head.direction, effort: 1, pace: 1, turn: 0, speed: m.cruise, climb: 0, pitch: 0, air: 0 },
        steering: { roam: [0, 0], island: [0, 0], animals: [0, 0], frame: [0, 0], band: 0, lane: 0, low: 0, high: 0, gives: 0 },
        hunt: null,
        index, place: { from: style.places[index - 1], to: style.places[index - 1], since: Infinity, dip: 0 }, slotX: x, slotZ: z,
        delay: index * DIVE_STAGGER, cycle: NaN, leapt: NaN, waiting: -Infinity, breath: 0, ringed: false, leap: null, pitch: 0, air: 0, worldY: NaN, spin: 0, rolled: { index: NaN, room: true },
        ...stillness(head.model, lane, false),
      };
      follower.y = follower.level = follower.previous.y = follower.pose.y = swimHeight(follower, style.depthSpread * (index % 2 ? -1 : 1), true);
      follower.shift = apparentShift(follower.y);
      Object.assign(follower, own(follower, water));
      head.group.members.push(follower);
      made.push(follower);
    }
    return made;
  }
  const animals: Animal[] = members.map((member, index) => makeLeader(member, index * TAU / Math.max(1, members.length) + .3, !!options.arriving?.includes(member.lane)));
  const followers: Animal[] = animals.flatMap(makeFollowers);
  /** Everyone drawn: the species' animals, then the followers; their groups; and the scene's list of them (the reef's animals too). */
  const everyone: Animal[] = [], groups: Group[] = [], swimmers: MarineSwimmer[] = [];
  /** What the reef animals see of the open water's animals (refreshed in place every step), when there are any. */
  const visitors: ReefVisitor[] = [];
  /** What the school sees of the animals (every one of them, as itself), refreshed in place every step. */
  const neighbors: SchoolNeighbor[] = [];
  const byLane = new Map<number, Animal>();
  /** How many times who is on the island has changed (an animal added, gone or removed): the scene redraws its list then. */
  let version = 0;
  /** Everyone as they are now (after an animal came or went), in the lists above. */
  function roster() {
    everyone.length = 0; everyone.push(...animals, ...followers);
    groups.length = 0; groups.push(...animals.map((a) => a.group));
    swimmers.length = 0; swimmers.push(...everyone.map((a) => ({ model: a.model, lane: a.lane, leader: a.group.members[0].lane, index: a.index })));
    if (reef) swimmers.push(...reef.swimmers);
    visitors.length = 0;
    if (reef) visitors.push(...everyone.map(() => ({ x: 0, z: 0, hx: 0, hz: 1, threat: 0, size: 0, width: 0, presence: 0 })));
    neighbors.length = 0;
    neighbors.push(...everyone.map((a) => ({
      model: a.model, x: a.x, y: a.y, z: a.z, heading: a.heading, speed: a.speed, halfLength: a.base.halfLength, halfWidth: a.base.halfWidth, presence: 1, charging: false,
    })));
    byLane.clear();
    for (const a of everyone) byLane.set(a.lane, a);
    version++;
  }
  roster();
  /** For each pair in an encounter (by their lanes), which side the first of the two (the lower lane) keeps (+1 outside), decided once for the whole encounter. */
  const encounters = new Map<number, number>();
  const pairKey = (i: number, j: number) => { const p = animals[i].lane, q = animals[j].lane; return p < q ? p * 4096 + q : q * 4096 + p; };
  /**
   * Whether a group sounds out on one of its dive cycles (`index`, on its leader's dive clock): as decided when the cycle began
   * (`decideSound`), or for the one before; never for one not yet decided (a cycle's dive comes at its end, long after it begins).
   */
  const soundsOn = (g: Group, index: number) => (index === g.sound.index ? g.sound.on : index === g.sound.index - 1 && g.sound.before);
  /**
   * Its dive (see ocean-depth.ts): a group dives together on its leader's cycle, each member a little
   * after the one before; a sounder's group sounds out on the cycles it decided to. An arriving group waits out of sight, then stays up in
   * the water until it has arrived (and for a full stretch after).
   */
  const diveOf = (a: Animal, at: number): Dive => {
    const g = a.group, stage = g.arrival?.stage, lane = g.members[0].lane;
    if (stage === 'offstage') return OFFSTAGE_DIVE;
    if (stage === 'entering') return ENTERING_DIVE;
    const clock = at - a.delay - g.diveShift;
    let dive = sampleDive(clock, lane, population, !!a.base.sounds && soundsOn(g, diveIndex(clock, lane)));
    const D = g.departure;
    const lift = a.riseForTap;
    if (lift && !dive.sound && at > lift.start && at < lift.end + 3) {
      const up = smoothstep(lift.start, lift.start + 2, at) * (1 - smoothstep(lift.end, lift.end + 3, at));
      dive.depth *= 1 - up; dive.opacity += (1 - dive.opacity) * up;
      dive.y = SWIM_LEVEL - dive.depth * DIVE_DEPTH;
    }
    // Rising into view where it lives (an arrival with nowhere out of sight to come in from): up out of the deep over EMERGE_SECONDS.
    const rising = 1 - smoothstep(0, EMERGE_SECONDS, at - a.delay - g.emerged);
    if (rising > dive.depth) dive = { depth: rising, fade: rising, sound: false, surfacing: true, y: SWIM_LEVEL - rising * DIVE_DEPTH, opacity: 1 - smoothstep(0, 1, rising), visible: rising < .995 };
    if (!D) return dive;
    // Leaving: it fades into the deep as it goes on past the frame (or, taking too long about it, where it is).
    const fade = Math.max(smoothstep(DEPART_FADE[0], DEPART_FADE[1], frame(a.x, a.z + a.shift, ocean.world).edge),
      smoothstep(DEPART_LIMIT, DEPART_LIMIT + DEPART_SINK, D.since + at - time));
    if (fade <= dive.fade && fade <= dive.depth) return dive;
    return { depth: Math.max(fade, dive.depth), fade: Math.max(fade, dive.fade), sound: dive.sound, surfacing: false, y: SWIM_LEVEL - Math.max(fade, dive.depth) * DIVE_DEPTH, opacity: Math.min(dive.opacity, 1 - smoothstep(0, 1, fade)), visible: fade < .995 && dive.visible };
  };
  /** How far up in the water a dive leaves it (1 up, 0 a whole dive down), whether in sight or not: what a breath, a leap or a hunt waits for. */
  const upIn = (dive: Dive) => 1 - smoothstep(0, 1, dive.depth);
  /** Whether a dive has it below its swimming height at all (a deep pass or a sound-out). */
  const below = (dive: Dive) => dive.depth > 1e-6;
  /** Where a group's sound-out on a cycle of its leader's dive clock begins (scene seconds), and how long it lasts with every member's. */
  const soundStart = (g: Group, index: number) => (index + SOUND.start - laneOffset(g.members[0].lane)) * DIVE_CYCLE + g.diveShift;
  const soundLength = (g: Group) => SOUND.seconds + (g.members.length - 1) * DIVE_STAGGER;
  /**
   * As a sounder's group's dive cycle begins (its sound-out comes at its end), it decides whether it sounds out on it: on every second cycle
   * (`soundingCycle`, which spreads an island's lanes round two cycles), never in the scene's first SOUNDING.first seconds, not while arriving
   * or leaving, and never while another group's sound-out (decided before it: the one that begins first) is under way, SOUNDING.gap apart.
   * Turns are fair: a group that gave up its last sound-out for another's goes first the next time the two would meet (the other skips
   * that cycle), so two lanes whose sound-outs fall close together take turns rather than one of them never sounding out. (No one share of
   * the cycle for every lane spreads eight lanes' sound-outs evenly: lanes 0 and 7 fall ten seconds apart.) Stepped, so the same at any
   * frame rate.
   */
  function decideSound(g: Group) {
    const head = g.members[0];
    if (!head.base.sounds) return;
    const index = diveIndex(time - g.diveShift, head.lane);
    if (index === g.sound.index) return;
    const start = soundStart(g, index), end = start + soundLength(g);
    const due = soundingCycle(index, head.lane) && start >= SOUNDING.first && settled(head);
    let on = due;
    for (const h of groups) {
      if (!on) break;
      if (h === g || !h.members[0].base.sounds) continue;
      const meets = (from: number) => from < end + SOUNDING.gap && start < from + soundLength(h) + SOUNDING.gap;
      // One decided before it whose sound-out (under way or to come) it would meet; or one that gave up its last turn and would meet it
      // with its next, and goes first this time (unless this one gave up its own last turn too: then the one deciding first goes).
      if (h.sound.on) on = !meets(soundStart(h, h.sound.index));
      else if (h.sound.refused && !g.sound.refused && settled(h.members[0])) on = !meets(soundStart(h, nextSounding(h)));
    }
    g.sound.before = index === g.sound.index + 1 && g.sound.on;
    g.sound.index = index; g.sound.on = on;
    if (due) g.sound.refused = !on;
  }
  /** A sounder's group's next dive cycle (after the one it has decided on) on which it is due to sound out (`soundingCycle`). */
  const nextSounding = (h: Group) => (soundingCycle(h.sound.index + 1, h.members[0].lane) ? h.sound.index + 1 : h.sound.index + 2);
  /**
   * How far it sinks on a dive now (units below its height): its dive's depth, but never past what the
   * bottom leaves it, so in shallow water it fades out where it swims (ocean-depth.ts has the dive itself); and,
   * where what is drawn of it would come too near the shore or the shallows or leave its clear view (`reach`),
   * its whole dive less deep for it: a deep pass shallower, a sound-out fading out higher up.
   */
  const sink = (a: Animal, at: number) => {
    const dive = diveOf(a, at);
    return dive === OFFSTAGE_DIVE || dive === ENTERING_DIVE ? 0 : Math.min(Math.max(dive.depth * DIVE_DEPTH * clamp(a.reach / PASS_SINK, 0, 1), a.hold), a.room);
  };
  /**
   * Where it is drawn, nearer the viewer the deeper it is (apparentShift): how deep it is now, a deep pass included, and how far it has
   * sunk on a dive. (Deeper than its reach, a sounder fading out of sight is judged at its reach: what is drawn of it is fading.)
   */
  function sinkTo(a: Animal) {
    a.sunk = sink(a, time);
    a.shift = apparentShift(a.level - Math.min(a.sunk, a.reach));
  }
  /**
   * Passing deep (or sounding out) under another animal it overlaps on screen, it keeps UNDER_CLEAR under it until it is past (`hold`: it
   * sinks to that no quicker than REACH.fall, and stays), then rises no quicker than that: a pass goes under the others, never up through
   * them (the pass's `reach` keeps it from sinking down through one, and caps the hold too).
   */
  function holdUnder(a: Animal) {
    let hold = Math.max(0, a.hold - REACH.fall * STEP), covered = false;
    if (a.sunk > .05) {
      const at = a.y - a.sunk, under = a.z + a.shift;
      for (const o of everyone) {
        if (o === a || o.group === a.group || o.y - o.sunk <= at || o.present < .1) continue;
        const qx = o.x - a.x, qz = o.z + o.shift - under, near = Math.max(a.base.halfLength, a.base.halfWidth) + Math.max(o.base.halfLength, o.base.halfWidth) + FOLLOWER_CLEAR;
        if (qx * qx + qz * qz > near * near) continue;
        const gap = footprintGap(a.base, a.heading, o.base, o.heading, qx, qz);
        if (gap > FOLLOWER_CLEAR) continue;
        hold = Math.max(hold, Math.min(a.sunk + REACH.fall * STEP, a.y - (o.y - o.sunk) + UNDER_CLEAR));
        // (drawn over it: one that is up in the water, not passing deep itself)
        if (gap < 0 && o.present >= .5) covered = true;
      }
    }
    a.pose.covered = covered ? 1 : 0;
    // (never deeper than its reach: what is drawn of it stays where its swimming keeps it first)
    a.hold = Math.min(hold, a.reach);
  }
  /** Swimming as usual: not waiting to arrive or on its way in, nor leaving. */
  const settled = (a: Animal) => (!a.group.arrival || a.group.arrival.stage === 'arrived') && !a.group.departure;
  /**
   * How much an animal counts for the others: 1 near the surface, fading to 0 while it is deep
   * below them on a dive, and back to 1 a few seconds before it returns.
   */
  const presence = (a: Animal) => Math.max(diveOf(a, time).opacity, diveOf(a, time + SURFACING_LEAD).opacity);
  /** Its dive now and its presence, once a step (`now`, `present`). */
  function look(a: Animal) {
    a.now = diveOf(a, time);
    a.present = Math.max(a.now.opacity, diveOf(a, time + SURFACING_LEAD).opacity);
  }
  /** (the breath `breathCycle` found last: read at once, never kept) */
  const breath = { index: 0, into: 0, length: 0, sounding: false };
  const found = (index: number, into: number, length: number, sounding: boolean) => {
    breath.index = index; breath.into = into; breath.length = length; breath.sounding = sounding;
    return breath;
  };
  /**
   * An air-breather's latest breath begun: which one it is (they count up through its dive cycles, BREATH_SLOTS to a cycle), how far into
   * it (s), how long a breath lasts (s), and whether it is the one before a sound-out. Its breaths keep time with its dive cycle (BREATHS):
   * as many a cycle as fit `breathe.every` seconds apart, one at least, so that every breather comes up within a cycle or so however its
   * dives fall; a sounder's last before a sound-out ends as its own sound-out begins, or before. A group's members breathe one after another,
   * `stagger` seconds apart (each member's dive clock already runs DIVE_STAGGER behind the one before), those before a sound-out too: the
   * earlier members end theirs that much before going down.
   */
  function breathCycle(a: Animal) {
    const b = a.m.breathe!, g = a.group, lane = g.members[0].lane, length = 2 * b.rise + b.hold;
    const n = Math.max(1, Math.floor(DIVE_CYCLE / b.every)), every = DIVE_CYCLE / n, later = Math.max(0, (g.style?.stagger ?? 0) - DIVE_STAGGER);
    const first = BREATHS.lead + a.index * later, last = SOUND.start * DIVE_CYCLE - length - (g.members.length - 1 - a.index) * later;
    const t = (time - a.delay - g.diveShift) / DIVE_CYCLE + laneOffset(lane), cycle = Math.floor(t), into = (t - cycle) * DIVE_CYCLE;
    for (let c = cycle; c >= cycle - 1; c--) {
      const at = c === cycle ? into : into + DIVE_CYCLE;
      const sounding = a.base.sounds && soundsOn(g, c) ? last : Infinity;
      if (at >= sounding) return found(c * BREATH_SLOTS + BREATH_SLOTS - 1, at - sounding, length, true);
      for (let k = n - 1; k >= 0; k--) {
        const start = first + k * every;
        if (start <= at && start + length + BREATHS.gap <= sounding) return found(c * BREATH_SLOTS + k, at - start, length, false);
      }
    }
    return found((cycle - 1) * BREATH_SLOTS, Infinity, length, false);
  }
  /** A third member of a group now and then stays under for a breath, decided per breath. */
  const skips = (a: Animal, cycle: number) => a.index >= 2 && variation(a.group.members[0].lane * 3.1 + a.index, cycle) < (a.group.style?.skip ?? 0);
  /**
   * 0 to 1: how far an air-breather is into a breath at the surface, eased in and out: only while it
   * is up in the water for the whole of one (never next to a dive), and not in a breath it leapt in.
   */
  function breathing(a: Animal) {
    const b = a.m.breathe;
    if (!b) return 0;
    if (b.float) return floatBreath(a);
    const { index, into, length } = breathCycle(a);
    if (into >= length || index === a.leapt || skips(a, index)) return 0;
    const start = time - into;
    if (below(diveOf(a, start)) || below(diveOf(a, start + length))) return 0;
    return smoothstep(0, b.rise, into) * (1 - smoothstep(b.rise + b.hold, length, into));
  }
  /**
   * A floater's breath (Movement.breathe.float) is its whole stretch up in the water between its dives
   * (its foraging trips): it rises for `rise` seconds after it surfaces and goes down over the `rise`
   * seconds before its next dive. Not while arriving.
   */
  function floatBreath(a: Animal) {
    const rise = a.m.breathe!.rise, step = .4;
    if (!settled(a) || below(diveOf(a, time))) return 0;
    const dives = (t: number) => below(diveOf(a, time + t)) || below(diveOf(a, time - t));
    let clear = 0;
    for (let t = step; t <= rise + step; t += step) {
      if (dives(t)) {
        // (to the hundredth of a second, so it goes down smoothly, not by steps)
        for (let part = step / 2; part > .01; part /= 2) if (!dives(clear + part)) clear += part;
        break;
      }
      clear = t;
    }
    return smoothstep(0, rise, clear);
  }
  /** 0 to 1: how far a floater (Movement.breathe.float) has rolled onto its back to rest, once fully up for a breath. */
  function floating(a: Animal) {
    const f = a.m.breathe?.float;
    return f ? f * smoothstep(.7, 1, breathing(a)) : 0;
  }
  /** Its height with any breath: from its depth up to just below the surface and back (how far into one it is is kept: `breath`). */
  function breathHeight(a: Animal) {
    let breath = breathing(a);
    if (a.surfaceAt !== undefined) {
      const { rise, hold } = a.m.breathe!, t = time - a.surfaceAt;
      if (t >= 2 * rise + hold) a.surfaceAt = undefined;
      else breath = Math.max(breath, smoothstep(0, rise, t) * (1 - smoothstep(rise + hold, 2 * rise + hold, t)));
    }
    a.breath = breath;
    return breath > 0 ? a.level + (SURFACE - a.m.breathe!.clearance - a.level) * breath : a.level;
  }
  /** Where its dive and breaths start, for an animal joining the scene now. */
  function startDive(a: Animal) {
    decideSound(a.group);
    look(a);
    a.reach = viewReach(a);
    sinkTo(a);
    a.worldY = a.y + SWIM_LEVEL - a.sunk;
    if (a.m.breathe) { a.cycle = breathCycle(a).index; a.ringed = breathing(a) > BREATH_RING.reset; }
  }
  for (const a of everyone) startDive(a);

  /**
   * Leave a splash on the water: where a leap breaks the surface, or a breath's ring. It takes the oldest place whose splash is over
   * (SPLASH_LIFE); a leap's, if none is, the oldest breath's ring still spreading, and the oldest of all only if every one is a leap's. With
   * every place taken, a breath's ring is left out: a leap's re-entry is never dropped for one.
   */
  function splash(x: number, z: number, strength: number, lane: number, breath = false, size = 1) {
    let at = -1, ring = -1;
    for (let k = 0; k < splashes.length && at < 0; k++) {
      const i = (splashHead + k) % splashes.length;
      if (time - splashes[i].time >= SPLASH_LIFE) at = i;
      else if (splashes[i].breath && ring < 0) ring = i;
    }
    if (at < 0) {
      if (breath) return;
      at = ring >= 0 ? ring : splashHead;
    }
    const s = splashes[at];
    s.x = x; s.z = z; s.time = time; s.strength = strength; s.breath = breath; s.lane = lane; s.size = size;
    splashHead = (at + 1) % splashes.length;
  }
  /** How big a splash its body throws as it hits the water: by its length against a dolphin's (.87), a dolphin's and anything smaller 1, a humpback's about twice that. */
  const splashSize = (a: Animal) => clamp(a.hull.length / .9, 1, 2.2);
  /** One ring on the water as each of its breaths comes up to the surface (BREATH_RING): none for a leap's, which splashes of its own. */
  function ring(a: Animal) {
    if (a.breath > BREATH_RING.at && !a.ringed) {
      a.ringed = true;
      splash(a.x, a.z, BREATH_RING.least + (BREATH_RING.most - BREATH_RING.least) * clamp(a.hull.length / BREATH_RING.length, 0, 1), a.lane, true);
      // And its blow, from the blowhole up on the head, well forward of its middle.
      const blow = a.m.blow;
      if (blow) {
        const b = blows[blowHead], forward = a.hull.length * .5;
        blowHead = (blowHead + 1) % blows.length;
        b.x = a.x + Math.sin(a.heading) * forward; b.z = a.z + Math.cos(a.heading) * forward; b.time = time;
        b.height = blow.height; b.width = blow.width; b.lean = blow.lean ?? 0; b.heading = a.heading;
      }
    } else if (a.breath < BREATH_RING.reset) a.ringed = false;
  }
  /**
   * Whether a leap along `heading` fits, `progress` of the way through the run-up (0 when deciding,
   * `lock` at the last check; deciding asks for a little more room, as the run-up may drift): the
   * rest of the run-up, the arc and the plunge after it (which carries on a little while it slows)
   * stay clear of the island and islets by the species' clearance and a margin, and inside the frame;
   * and every other animal, its own group included, is well clear of it at each point of the leap
   * when it gets there (judged from where each is and where it is heading). Writes the exit and
   * landing it judged.
   */
  function leapFits(a: Animal, c: BreachConfig, progress: number, heading: number, into: Leap | null, deciding = progress === 0) {
    const { speed } = breachFlight(c), hx = Math.sin(heading), hz = Math.cos(heading);
    const rest = (1 - progress) * c.build, reach = c.length + c.runOut;
    const selected = !!framing(a.lane);
    if (selected && options.fitsAction && !options.fitsAction(projectedSpan(a, c))) return false;
    const runUp = selected ? checkedApproach(a, c, hx, hz, progress) : rest * (a.speed + speed) / 2;
    if (runUp < 0) return false;
    const ex = a.x + hx * runUp, ez = a.z + hz * runUp;
    if (into) { into.exitX = ex; into.exitZ = ez; into.landX = ex + hx * c.length; into.landZ = ez + hz * c.length; }
    if (deciding && ((!selected && !(c.trigger === 'depth' ? approachClear : runUpClear)(a, c, hx, hz, into?.start)) || !plungeSmooth(a, c, ex + hx * c.length, ez + hz * c.length, hx, hz))) return false;
    // Deciding asks for a little more room than the last check, as the run-up may drift a little.
    const margin = c.islandMargin + (deciding ? .1 : 0), edge = c.frameEdge + (deciding ? -.03 : .02), view = c.view + (deciding ? 0 : .04);
    const { rise, gravity } = breachFlight(c), scale = ocean.world.x / WORLD.x;
    // The run-up's last stretch, the arc and the plunge (it lines up on the heading through the rest of the run-up).
    for (let k = -1; k <= 6; k++) {
      const t = k < 0 ? runUp * k / 3 : reach * k / 6, x = ex + hx * t, z = ez + hz * t + a.shift;
      if (field.island(x, z, a.allowance).distance < a.base.islandClearance + margin || frame(x, z, a.world).edge > edge) return false;
      // Water to plunge into: well over its depth where it leaves the water, comes down and swims on.
      if (k >= 0 && OCEAN.surfaceLevel - seabed.floor(x, z - a.shift) < c.water) return false;
      // The arc and the splashes stay in the clear middle of the view (judged at the leap's height).
      // (a breach that holds its body steep shows its head above that, most of half its length up: both ends stay in it)
      const air = Math.min(Math.max(t, 0), c.length) / speed, top = c.land === 'side' ? a.base.halfLength * .9 : 0;
      const arc = OCEAN.surfaceLevel + Math.max(0, rise * air - gravity * air * air / 2);
      // A selected swimmer has its own tracking camera, centred over the flight.
      if (k >= 0 && !selected && Math.max(Math.abs(viewHeight(arc, ez + hz * t, scale, focus)), Math.abs(viewHeight(arc + top, ez + hz * t, scale, focus))) > view) return false;
    }
    for (let k = 0; k <= 6; k++) {
      // Where the leap is at this point, and when (s from now): the arc at the leap's speed, the plunge slowing.
      const t = reach * k / 6, x = ex + hx * t, z = ez + hz * t;
      const when = rest + Math.min(t, c.length) / speed + Math.max(0, t - c.length) / speed;
      for (const o of everyone) {
        // (a porpoising pod leaps side by side)
        if (o === a || presence(o) < .1 || (c.repeat && o.group === a.group)) continue;
        const ox = o.x + Math.sin(o.heading) * o.speed * when, oz = o.z + Math.cos(o.heading) * o.speed * when;
        // (a breach on its side or a belly-flop lands its whole length: clear by its size)
        const own = c.land === 'side' || c.land === 'flat' ? a.base.halfLength * .6 : a.base.halfWidth;
        const room = o.group === a.group ? o.base.halfWidth + a.base.halfWidth + c.podGap : (o.base.halfLength + o.base.halfWidth) / 2 + own + c.animalGap;
        if (Math.hypot(ox - x, oz - z) < room) return false;
      }
    }
    return true;
  }
  /**
   * Deciding on a leap: it needs open water around it now (no other large animal's footprint within
   * `crowd` of its own, its group aside), and a heading close to its own along which all of the leap
   * fits (it then lines up on that through the run-up, turning away from its group if need be). Null
   * when there is none.
   */
  function leapHeading(a: Animal, c: BreachConfig, into: Leap) {
    // (not out of a hard turn: it would go on round past the line it was judged along before it straightened, and by the reef that is into the wall)
    if (c.trigger === 'depth' && Math.abs(a.turn) > LEAP_STRAIGHT) return null;
    // (nor while it climbs or sinks fast, over a wall or off one: tipped to that path at once, its body would snap to it)
    if (c.trigger === 'depth' && Math.abs(a.y - a.previous.y) > LEAP_LEVEL * STEP) return null;
    for (const o of everyone) {
      if (o === a || o.group === a.group || o.base.halfLength < .7 || presence(o) < .1) continue;
      if (footprintGap(a.base, a.heading, o.base, o.heading, o.x - a.x, o.z - a.z) < c.crowd) return null;
    }
    // The smallest turn that fits, among headings the run-up can still turn onto: either way from its own,
    // and along the coastline either way (where the ring of water is usually longest).
    const shore = a.field.island(a.x, a.z + a.shift, a.allowance), coast = Math.atan2(-shore.nz, shore.nx);
    const turns = [0, .15, -.15, .3, -.3, .45, -.45, .6, -.6, .8, -.8];
    for (const way of [coast, coast + Math.PI]) for (const off of [0, .15, -.15]) turns.push(wrap(way + off - a.heading));
    turns.sort((p, q) => Math.abs(p) - Math.abs(q) || (a.turn < 0 ? p - q : q - p));
    for (const turn of turns) {
      if (Math.abs(turn) > LEAP_TURN) break;
      const heading = wrap(a.heading + turn);
      if (leapFits(a, c, 0, heading, into)) return heading;
    }
    return null;
  }
  /**
   * As each of its breaths begins, an air-breather that leaps rolls, once, whether this breath becomes
   * a leap (`chance`, shared out in a pod). It needs nobody in its group already leaping (one leap per group at a time) or
   * within the group's cooldown after the last one, and no dive near; then, within the breath's first
   * `window` seconds, room for all of it (checked a few times a second). Otherwise the breath is an
   * ordinary one. A leap is never forced.
   */
  function considerLeap(a: Animal) {
    const c = a.m.breach;
    if (!c || !a.m.breathe || !settled(a)) return;
    const cycle = breathCycle(a), g = a.group;
    if (cycle.index !== a.cycle) {
      a.cycle = cycle.index;
      a.waiting = -Infinity;
      // (only as a breath begins, not one found under way, as when its dive clock is set on arriving; and not the one before a sound-out)
      if (cycle.into > 1 || cycle.sounding) return;
      if (g.members.some((o) => o.leap) || time - g.lastLeap < c.cooldown || skips(a, cycle.index)) return;
      if (below(diveOf(a, time)) || below(diveOf(a, time + cycle.length))) return;
      // In a pod the followers leap more often than the leader, which steers for them all; the pod's
      // breaths still average `chance`.
      const n = g.members.length, share = n === 1 ? 1 : a.index ? (n - .5) / (n - 1) : .5;
      if (variation(a.lane * 3.7 + seed * 131 + 5, cycle.index) >= (options.leap ?? c.chance) * share) return;
      a.waiting = time + c.window;
    }
    if (a.leap || time > a.waiting || Math.round(time / STEP) % 6 || g.members.some((o) => o.leap)) return;
    const leap = newLeap(a, c!);
    const heading = leapHeading(a, c!, leap);
    if (heading === null) return;
    leap.heading = heading;
    a.leap = leap;
    a.waiting = -Infinity;
  }
  /** A leap about to begin its run-up from where it is now. */
  function newLeap(a: Animal, config: BreachConfig): Leap {
    return {
      stage: 'build', since: 0, from: a.speed, heading: a.heading, locked: false, exitX: 0, exitZ: 0, landX: 0, landZ: 0, offset: 0,
      start: { y: a.y, speed: (a.y - a.previous.y) / STEP }, config, side: variation(a.lane + 83, a.moveCount) < .5 ? 1 : -1, rate: 0,
    };
  }
  /** A leap on the schedule (special-moves.ts) over: its move is too. */
  function leapDone(a: Animal) {
    if (a.invited?.launched && a.m.breathe) {
      a.leapt = a.cycle = breathCycle(a).index;
      a.waiting = -Infinity;
    }
    a.leap = null; a.bout = null;
    a.invited = undefined;
    if (a.move && !a.move.act) { a.move = null; if (moving === a) moving = null; }
  }
  /**
   * One step through a leap's stages. At the last check of the run-up the heading is fixed and the
   * whole leap judged again: clear, it commits (from here the arc always completes); otherwise it
   * blends into an ordinary breath. Breaking the surface on the way out and back in leaves splashes.
   */
  function progressLeap(a: Animal) {
    const L = a.leap!, c = L.config;
    L.since += STEP;
    if (L.stage === 'build') {
      if (!L.locked && L.since >= c.lock * c.build) {
        // It may still be turning onto the heading it lined up for: both that and where it points now must fit.
        if (leapFits(a, c, c.lock, a.heading, null) && leapFits(a, c, c.lock, L.heading, L)) L.locked = true;
        else {
          L.stage = 'settle'; L.offset = a.y - breathHeight(a); L.since = 0;
          if (a.invited && !a.invited.launched) {
            stopRunUp(a);
            compactResponse(a, a.invited.notify);
          }
          return;
        }
      }
      if (L.since >= c.build) {
        L.stage = 'air'; L.since -= c.build; a.leapt = a.cycle;
        if (a.invited && a.move && !a.invited.launched) {
          a.invited.launched = true;
          if (a.move.id === 'porpoise' && displays.get(displayKey(a)) === 'porpoise') displays.delete(displayKey(a));
          else rememberDisplay(a, a.move.id);
          a.invited.notify?.(a.move.id);
        }
        splash(a.x, a.z, c.splash.exit, a.lane, false, splashSize(a));
      }
    } else if (L.stage === 'air') {
      if (L.since >= c.air) { L.stage = 'reentry'; L.since -= c.air; splash(a.x, a.z, c.splash.reentry, a.lane, false, splashSize(a)); }
    } else if (L.stage === 'reentry') {
      if (L.since >= c.reentry) { a.group.lastLeap = time; if (!boutLeap(a)) leapDone(a); }
    } else if (L.since >= c.settle) leapDone(a);
  }
  /** A leap's own speed over the ground: up to the leap's through the run-up, steady in the air, easing back to cruise after (null otherwise). */
  function leapSpeed(a: Animal) {
    const L = a.leap;
    if (!L || L.stage === 'settle') return null;
    const c = L.config, { speed } = breachFlight(c);
    if (L.stage === 'build') return L.from + (speed - L.from) * smoothstep(0, .85, L.since / c.build);
    if (L.stage === 'air') return speed;
    return speed + (a.base.cruise - speed) * smoothstep(0, .5, L.since / c.reentry);
  }
  /** How firmly a leap holds its heading: fixed through the arc (the run-up lines up on it), freed gradually after the plunge. */
  function leapLock(a: Animal) {
    const L = a.leap;
    if (!L) return 0;
    if (L.stage === 'air') return 1;
    if (L.stage === 'reentry') return 1 - smoothstep(0, .3, L.since / L.config.reentry);
    return 0;
  }
  /** The most a body may be pitched (rad) for an act to begin. */
  const ACT_LEVEL = .1;
  /** Whether this scene allows a special move (options.moves.only). */
  const allowed = (id: MoveId) => !moveOnly || moveOnly.includes(id);
  /** How far over the bottom a leap's run-up keeps at its lowest (units, on top of what its body needs there). */
  const LEAP_FLOOR = .05, PLUNGE_STEEP = 1.5;
  /** The hardest turn (rad/s), and the quickest rise or fall (units/s), a rush from depth starts out of. */
  const LEAP_STRAIGHT = .3, LEAP_LEVEL = .15;
  /** How far off its line a plunge may drift (units) as its heading is freed (leapLock): its bottom is judged that far to either side too. */
  const PLUNGE_DRIFT = .25;
  // In shallow water lift the body before rotating the long tail down.
  // The nose meets the flight angle as the centre reaches the surface.
  function approachPitch(c: BreachConfig, height: number, path: number) {
    if (!c.shallow || path >= 0) return path;
    const lift = clamp(1 - (SURFACE - height), 0, 1);
    return path * (.12 + .88 * lift ** 3);
  }
  // Trace the selected body's eased acceleration and pitch at the simulation cadence.
  // Repeat from its actual pose at lock, including the tail as the nose rises.
  function checkedApproach(a: Animal, c: BreachConfig, hx: number, hz: number, progress: number) {
    const { speed } = breachFlight(c), heading = Math.atan2(hx, hz);
    const active = progress > 0 ? a.leap : null;
    const start = active?.start ?? { y: a.y, speed: (a.y - a.previous.y) / STEP };
    const from = active?.from ?? a.speed;
    let pitch = a.pitch, distance = 0;
    for (let t = active?.since ?? STEP; t < c.build + 1e-6; t += STEP) {
      const pace = from + (speed - from) * smoothstep(0, .85, t / c.build);
      distance += pace * STEP;
      const [height, rate] = breachHeight('build', t, a.level, SURFACE, c, start);
      pitch += (approachPitch(c, height, -Math.atan2(rate, Math.max(pace, .05))) - pitch) * PITCH_EASE.flying;
      const floor = lowestMiddle(seabed, a.hull, a.margin, a.x + hx * distance, a.z + hz * distance, heading, pitch, a.bank);
      if (height + SWIM_LEVEL < floor + LEAP_FLOOR) return -1;
    }
    return distance;
  }
  /**
   * Whether the whole run-up of a leap from depth onto (hx, hz) keeps over the bottom: along that way, along the way it points now and half way between (it turns from
   * the one to the other as it goes), both level and tipped as it will be, when its tail reaches far below where a level body's would.
   */
  function approachClear(a: Animal, c: BreachConfig, hx: number, hz: number, start?: { y: number; speed: number }) {
    const turn = wrap(Math.atan2(hx, hz) - a.heading);
    for (const share of Math.abs(turn) > .05 ? [1, .5, 0] : [1]) {
      const way = a.heading + turn * share, x = Math.sin(way), z = Math.cos(way);
      if (!runUpClear(a, c, x, z, start) || checkedApproach(a, c, x, z, 0) < 0) return false;
    }
    return true;
  }
  /** Whether a run-up along (hx, hz) from here keeps over the bottom (by `LEAP_FLOOR`), sampled through it. */
  function runUpClear(a: Animal, c: BreachConfig, hx: number, hz: number, start = { y: a.y, speed: (a.y - a.previous.y) / STEP }) {
    const { speed } = breachFlight(c);
    for (let k = 0; k <= 12; k++) {
      // (its speed over the ground eases from its own to the leap's through the run-up)
      const t = c.build * k / 12, along = a.speed * t + (speed - a.speed) * t * t / (2 * c.build);
      const height = breachHeight('build', t, a.level, SURFACE, c, start)[0], x = a.x + hx * along, z = a.z + hz * along;
      const floor = lowestMiddle(seabed, a.hull, a.margin, x, z, Math.atan2(hx, hz), 0, 0) - SWIM_LEVEL;
      if (height < floor + LEAP_FLOOR) return false;
    }
    return true;
  }
  /**
   * Whether a leap's plunge, from where it lands (lx, lz) along (hx, hz), meets only a gentle bottom: where its dip comes down to the bottom
   * (within FLOOR_ROUND, judged level) it rounds off along it (settleHeight), but over a shelf's wall or a cleft it would ride down and snap
   * up again. The bottom there rises or falls no more than PLUNGE_STEEP (units a unit) from one sample to the next, along its line and
   * PLUNGE_DRIFT to either side of it.
   */
  function plungeSmooth(a: Animal, c: BreachConfig, lx: number, lz: number, hx: number, hz: number) {
    const { speed } = breachFlight(c), heading = Math.atan2(hx, hz);
    for (const side of [0, -PLUNGE_DRIFT, PLUNGE_DRIFT]) {
      const sx = lx + hz * side, sz = lz - hx * side;
      let last = NaN, lastAlong = 0;
      for (let k = 0; k <= 24; k++) {
        // (its speed over the ground eases from the leap's to its own through the plunge)
        const t = c.reentry * k / 24, along = speed * t - (speed - a.speed) * t * t / (2 * c.reentry);
        const floor = lowestMiddle(seabed, a.hull, a.margin, sx + hx * along, sz + hz * along, heading, 0, 0) - SWIM_LEVEL;
        const near = breachHeight('reentry', t, a.level, SURFACE, c)[0] < floor + FLOOR_ROUND;
        if (near && k > 0 && Math.abs(floor - last) > PLUNGE_STEEP * Math.max(along - lastAlong, 1e-3)) return false;
        last = floor; lastAlong = along;
      }
    }
    return true;
  }
  /** In a porpoising bout, each pod member's first leap comes this long after the one before's (s), and is given up this long after its moment. */
  const BOUT_STAGGER = .3, BOUT_JOIN = 1.5;
  /** The room an act keeps (special-moves.ts): beyond its island clearance, inside the frame (a little past it, as a leap may), in the clear middle of the view, from its own group. */
  /** The most turning (rad/s) an act's way is judged to carry on with. */
  const ACT_BEND = .3;
  /** How far (of its half length) to either side of its way an act that turns is judged clear of the ground. */
  const ACT_DRIFT = .35;
  /** How steep the ground may be under an act on the bottom (rise over run, from its middle to its nose and tail). */
  const EVEN_GROUND = .3;
  const MOVE_ROOM = { margin: .2, edge: 1.06, view: .7, pod: .1, near: .75 };
  /** The room the least of an act keeps (acts.ts, `slight`): it swims on as it was, so nearer the picture's edge and its group. */
  const SLIGHT_ROOM = { ...MOVE_ROOM, edge: 1.15, view: .8, near: .5 };
  /**
   * Whether an act fits from here, made to `side`, all along the way it takes the animal (straight on, or round its turns): the water it needs
   * under it, clear of the island and islets by its clearance and a margin, inside the frame, its highest and lowest points (world y) in the
   * clear middle of the view; and every other animal clear of it now and on to the act's end as it swims now (a somersault lasts 13 s: a
   * whale four units off coming round the island toward it is through it by then), its own group alongside, any other by both their sizes
   * (a whale's move needs a whale's room).
   */
  function moveFits(a: Animal, act: Act, side: number, high: number, low = high) {
    const room = act.room, keep = act.slight ? SLIGHT_ROOM : MOVE_ROOM;
    if (framing(a.lane) && options.fitsAction && !options.fitsAction(projectedSpan(a, undefined, act))) return false;
    const hx = Math.sin(a.heading), hz = Math.cos(a.heading), scale = ocean.world.x / WORLD.x, { path } = profileOf(act), size = 2 * a.base.halfLength;
    // (half its own half length farther on, by the end: its nose goes first. An act that does not turn it leaves it steering, round the island
    // as it was going: the turn it is in bends its way, as survey looks ahead)
    const bend = act.turns ? 0 : clamp(a.turn, -ACT_BEND, ACT_BEND) * act.duration;
    const { low: lowest } = headroom(a, act);
    for (let k = 0; k <= PATH_STEPS; k++) {
      const p = path[k], bent = clamp(bend * k / PATH_STEPS, -1.2, 1.2) / 2, c = Math.cos(bent), n = Math.sin(bent);
      const on = p.f * a.base.cruise + p.mf * size + a.base.halfLength * .5 * k / PATH_STEPS, aside = (p.s * a.base.cruise + p.ms * size) * side, f = on * c - aside * n, l = on * n + aside * c;
      const x = actWay.x[k] = a.x + hx * f + hz * l, z = actWay.z[k] = a.z + hz * f - hx * l;
      if (field.island(x, z + a.shift, a.allowance).distance < a.base.islandClearance + keep.margin) return false;
      if (frame(x, z + a.shift, a.world).edge > keep.edge) return false;
      const bottom = seabed.floor(x, z);
      if (OCEAN.surfaceLevel - bottom < room.water) return false;
      // (nor, turned as it will be, any of it over ground higher than it is: a tail swung round over the reef's wall would throw it up)
      if (!act.deep && !act.slight && act.anchor === 'depth' && p.down < .2) {
        const y = a.worldY + (OCEAN.surfaceLevel - a.worldY) * p.up + Math.min(0, p.rise) * lowest * size;
        const way = a.heading + p.turned * side + 2 * bent, over = Math.max(y - .04, a.lo + SWIM_LEVEL + .12), lean = p.roll * side + tiltOf(a) * (1 - Math.min(1, Math.abs(p.roll) / 1.4));
        // (round its turns it swims a little off the way worked out for it: clear a little to either side of it too)
        for (const off of act.turns && k > 0 ? [0, -ACT_DRIFT, ACT_DRIFT] : [0]) {
          const gone = off * a.base.halfLength;
          if (lowestMiddle(seabed, a.hull, a.margin, x + Math.cos(way) * gone, z - Math.sin(way) * gone, way, 0, lean) > over) return false;
        }
      }
      // (what it does on the bottom, on even ground: not over a shelf's wall, its nose swung into it)
      if (p.down > .4) {
        const way = a.heading + p.turned * side, nx = Math.sin(way) * a.base.halfLength, nz = Math.cos(way) * a.base.halfLength;
        if (Math.max(Math.abs(seabed.floor(x + nx, z + nz) - bottom), Math.abs(seabed.floor(x - nx, z - nz) - bottom)) > EVEN_GROUND * a.base.halfLength) return false;
      }
      if (!framing(a.lane) && Math.max(Math.abs(viewHeight(high, z, scale, focus)), Math.abs(viewHeight(low, z, scale, focus))) > keep.view) return false;
    }
    for (const o of everyone) {
      if (o === a || presence(o) < .1) continue;
      // (its own pod keeps station round it, slowing as it does: clear of it where they are now, side by side in their formation)
      if (o.group === a.group) {
        // (making it with it, one after another, as they swim)
        if (act.together === undefined && Math.hypot(o.x - a.x, o.z - a.z) < keep.near * (o.base.halfWidth + a.base.halfWidth) + keep.pod) return false;
        continue;
      }
      const clear = (o.base.halfLength + o.base.halfWidth) / 2 + a.base.halfLength * .6 + .3;
      // (as it swims now: straight on, or on round the turn it is in for as long as a turn round the island's side lasts)
      const turning = clamp(o.turn, -ACT_BEND, ACT_BEND);
      let ox = o.x, oz = o.z;
      for (let ahead = 0; ahead <= act.duration + 2; ahead += 2) {
        if (ahead) { const way = o.heading + clamp(turning * (ahead - 1), -1.2, 1.2); ox += Math.sin(way) * o.speed * 2; oz += Math.cos(way) * o.speed * 2; }
        for (let k = 0; k <= PATH_STEPS; k += 4) if (Math.hypot(ox - actWay.x[k], oz - actWay.z[k]) < clear) return false;
      }
    }
    return true;
  }
  /** moveFits' scratch, made once: the way an act takes the animal. */
  const actWay = { x: new Float64Array(PATH_STEPS + 1), z: new Float64Array(PATH_STEPS + 1) };
  /**
   * Whether an act may begin now, made to `side`: no other move under way in the scene and the last begun SCHEDULE.gap ago (tapped, only no
   * leap); its group swimming about as usual (not arriving or leaving, leaping or hunting) and no dive coming while it lasts; at the
   * surface, at the top of a breath (not the one before a sound-out); at depth, room above it to rise; and room for all of it (moveFits).
   * `sure`: tapped, and this the smallest it can be made: made where it is, its height kept to the water there is.
   */
  function moveReady(a: Animal, act: Act, tapped: boolean, side = 1, sure = false) {
    if (moving && (!tapped || moving.leap)) return false;
    if ((!tapped && time - lastMoveStart < SCHEDULE.gap) || !settled(a) || (a.hunt && a.hunt.phase !== 'normal')) return false;
    for (const o of a.group.members) if (o.leap || o.move) return false;
    // (nor half way through a barrel roll)
    if (Math.abs(wrap(a.spin)) > .02) return false;
    if (sure && act.anchor === 'depth') return true;
    // (from level: an act's own pitch starts there, and one begun nose down or up would snap to it)
    if (Math.abs(a.pitch) > ACT_LEVEL) return false;
    if (below(diveOf(a, time)) || below(diveOf(a, time + act.duration / 2)) || below(diveOf(a, time + act.duration + 1))) return false;
    const { lowest, highest, surfaces, path } = profileOf(act);
    if (act.anchor === 'surface') {
      const b = a.m.breathe;
      if (!b) return false;
      const cycle = breathCycle(a);
      if (a.breath < .999 || (!tapped && (cycle.sounding || cycle.into < b.rise || cycle.into > b.rise + b.hold))) return false;
      // (its body's whole height: a spy-hop's middle sinks as it stands up)
      return moveFits(a, act, side, OCEAN.surfaceLevel + Math.max(act.room.up, highest), OCEAN.surfaceLevel + Math.min(0, lowest));
    }
    if (a.breath > 0 || (!surfaces && a.y + act.room.up > a.hi)) return false;
    // (all of its height: the top of a loop and the bottom too)
    const size = 2 * a.base.halfLength, { high, low } = headroom(a, act);
    let top = a.worldY + Math.max(act.room.up, highest), foot = a.worldY + lowest;
    for (const p of path) {
      const y = a.worldY + (OCEAN.surfaceLevel - a.worldY) * p.up + (p.rise > 0 ? high : low) * p.rise * size, down = y + (a.lo - a.y) * p.down;
      top = Math.max(top, down); foot = Math.min(foot, down);
    }
    return moveFits(a, act, side, top, foot);
  }
  /** How much of an act's rises and dips (body lengths) there is water for here: shares of them. A leap rises as high as it does; so does one that comes up to the surface. */
  function headroom(a: Animal, act: Act) {
    const { tallest, deepest, surfaces } = profileOf(act), size = 2 * a.base.halfLength;
    const above = surfaces ? Infinity : a.hi - a.y - .02, under = act.deep ? Infinity : (surfaces ? SURFACE : a.y) - a.lo - .02;
    return { high: tallest > 0 ? clamp(above / (tallest * size), 0, 1) : 1, low: deepest < 0 ? clamp(under / (-deepest * size), 0, 1) : 1 };
  }
  /** The move an animal's next turn brings (pickMove), or the first of its species' that this scene allows if that one is not. */
  function nextOf(a: Animal) {
    const pick = pickMove(a.model, a.lane, a.moveCount, seed);
    if (!pick || allowed(pick)) return pick;
    for (const id of SPECIAL_MOVES[a.model] ?? []) if (allowed(id)) return id;
    return null;
  }
  /** Seconds before trying again when a move found no moment or room (SCHEDULE.retry; sooner while the scene has shown none yet). */
  const retryIn = (a: Animal) => {
    const [least, most] = lastMoveStart === -Infinity ? SCHEDULE.retryFirst : SCHEDULE.retry;
    return (least + (most - least) * variation(a.lane * 2.3 + seed * 61, a.moveCount)) / moveRate;
  };
  /**
   * The special moves' schedule, for a group's leader: a sounder lifts its flukes as a sound-out begins (fluke); otherwise, its next move
   * due, it draws which (nextOf) and waits for its moment (a surface act for the top of a breath, two breaths at most; others SCHEDULE.window)
   * and room; finding none it tries again a little later. A leap is not made here yet: it tries again too.
   */
  function considerMove(a: Animal) {
    if (a.move || a.index !== 0 || !a.mover) return;
    if (a.m.breathe && FLUKES_UP.includes(a.model) && allowed('flukes-up') && !moving) fluke(a);
    // (nor in the middle of a chase, anyone's: a move would end it)
    if (a.move || time < a.nextMove || hunts?.current()) return;
    if (!a.pending) {
      a.pending = nextOf(a);
      a.moveCount++;
      if (!a.pending) { a.nextMove = Infinity; return; }
      // (a surface act, and a leap from a breath (a breach's default) as against from depth or a pod's bout, wait for one)
      const leap = a.base.leaps?.[a.pending as LeapMove];
      const surface = (ACTS as Partial<Record<MoveId, Act>>)[a.pending]?.anchor === 'surface' || (!!leap && leap.trigger !== 'depth' && !leap.repeat);
      a.moveWait = time + (surface ? 2 * (a.m.breathe?.every ?? 0) : 0) + SCHEDULE.window;
    }
    if (time > a.moveWait) {
      // (no room for all of it in that time: a smaller one, as soon as there is for that, for as long again)
      if (Math.round(time / STEP) % 6 === 0) tryMove(a, a.pending, false, true);
      if (!a.move && time > a.moveWait + SCHEDULE.window) { a.pending = null; a.nextMove = time + retryIn(a); }
      return;
    }
    tryMove(a, a.pending, false);
  }
  /** Taps and spontaneous moves use the same room, timing and group checks. */
  function tryMove(a: Animal, id: MoveId, tapped: boolean, anyway = false) {
    const act = (ACTS as Partial<Record<MoveId, Act>>)[id];
    if (!tapped && !anyway && Math.round(time / STEP) % (act ? 3 : 6)) return;
    if (!act) {
      const config = a.base.leaps?.[id as LeapMove];
      if (config) leapMove(a, id as LeapMove, config, tapped);
      else if (!tapped) { a.pending = null; a.nextMove = time + retryIn(a); }
      return;
    }
    // To one side or the other (drawn; the other where only that has room). With no room for all of it (`anyway`), a smaller one; tapped, the
    // smallest wherever it is, so that what it does when tapped is always its own.
    // (one that lives tilted, its keel to the open sea, keeps to that side)
    const first = Math.sign(tiltOf(a)) || (variation(a.lane + 61, a.moveCount) < .5 ? 1 : -1);
    const start = (choice: Act, sure = false) => {
      const side = moveReady(a, choice, tapped, first, sure) ? first : choice.turns && moveReady(a, choice, tapped, -first, sure) ? -first : 0;
      if (!side) return false;
      startMove(a, id, choice, side);
      lastMoveStart = time; a.pending = null;
      a.nextMove = time + choice.duration + nextMoveIn(a.lane, a.moveCount, seed) / moveRate;
      return true;
    };
    if (start(act) || (!tapped && !anyway)) return;
    if (id === 'somersault') { if (tapped) start(SINGLE_LOOP); return; }
    if (!anyway || act.anchor === 'surface') return;
    const [half, least] = smallerOf(act);
    if (!start(half)) start(least, tapped);
  }
  /**
   * A leap on the schedule, once its moment comes: as a breath begins (its first `window` seconds; not the one before a sound-out), or from
   * where it swims (`trigger: 'depth'`, not mid-breath); as for any move, none other under way, its group as usual, no dive while it lasts;
   * then a heading along which all of it fits (leapHeading). From there it runs as any leap does.
   */
  function leapMove(a: Animal, id: LeapMove, c: BreachConfig, tapped: boolean) {
    if (moving || (!tapped && time - lastMoveStart < SCHEDULE.gap) || !settled(a) || (a.hunt && a.hunt.phase !== 'normal')) return;
    for (const o of a.group.members) if (o.leap || o.move) return;
    if (c.repeat) {
      const single = tapped && displays.get(displayKey(a)) === 'porpoise';
      bout(a, id, c, tapped ? (single ? [1, 1] : [2, 2]) : c.repeat);
      // A full porpoising run needs a long stretch of open sea. Near the reef,
      // ask for a single arc per dolphin, with the same checks through landing.
      if (tapped && !single && !a.move) bout(a, id, c, [1, 1]);
      return;
    }
    if (below(diveOf(a, time)) || below(diveOf(a, time + breachDuration(c) + 1))) return;
    if (c.trigger === 'depth') { if (a.breath > 0) return; } else {
      const b = a.m.breathe, cycle = b && breathCycle(a);
      if (!cycle || (!tapped && (cycle.sounding || cycle.into > c.window || cycle.index === a.leapt || skips(a, cycle.index)))) return;
    }
    const leap = newLeap(a, c);
    let heading = leapHeading(a, c, leap);
    if (heading === null && tapped && (c === GREAT_WHITE_BREACH || c === HUMPBACK_BREACH || c === ORCA_BREACH)) {
      leap.config = { ...c, shallow: true };
      heading = leapHeading(a, leap.config, leap);
    }
    if (heading === null) return;
    leap.heading = heading;
    a.leap = leap;
    // (the breath it leaps from is spent: breathing takes up the next one after, not this one part way through)
    if (c.trigger !== 'depth' && a.m.breathe) {
      a.cycle = breathCycle(a).index;
      if (tapped) { a.leapt = a.cycle; a.surfaceAt = undefined; }
    }
    a.move = { id, since: 0, act: null, side: leap.side };
    moving = a; lastMoveStart = time; a.pending = null;
    a.nextMove = time + breachDuration(c) + nextMoveIn(a.lane, a.moveCount, seed) / moveRate;
  }
  /**
   * A pod's porpoising bout (`repeat`): from where it swims (not on a sound-out), with no dive while it lasts and room for the whole of it
   * ahead (`repeat[1]` leaps and their plunges in a row, its pod aside, which leaps alongside). The leader leaps first; each of the others
   * a moment after the one before it; each makes `repeat[0]` to `repeat[1]` leaps, every one straight into the next (boutLeap).
   */
  function bout(a: Animal, id: LeapMove, c: BreachConfig, [fewest, most]: readonly [number, number]) {
    const length = most * breachDuration(c) + a.group.members.length * BOUT_STAGGER;
    if (a.m.breathe && breathCycle(a).sounding) return;
    if (below(diveOf(a, time)) || below(diveOf(a, time + length + 1))) return;
    const leap = newLeap(a, c), heading = leapHeading(a, { ...c, runOut: most * (c.length + c.runOut) - c.length }, leap);
    if (heading === null) return;
    leap.heading = heading;
    a.leap = leap;
    a.move = { id, since: 0, act: null, side: leap.side };
    moving = a; lastMoveStart = time; a.pending = null;
    a.nextMove = time + length + nextMoveIn(a.lane, a.moveCount, seed) / moveRate;
    a.group.members.forEach((o, k) => {
      const leaps = Math.min(most, fewest + Math.floor(variation(o.lane * 3.1 + 41, a.moveCount) * (most - fewest + 1)));
      o.bout = { config: c, left: leaps - (o === a ? 1 : 0), next: o === a ? Infinity : time + k * BOUT_STAGGER };
    });
  }
  /**
   * A bout's next leap, if it has one left and it fits ahead as it swims (leapFits): as it starts (a pod member's first,
   * tried for a while after its moment) or as the last plunge ends (straight on into the run-up). False when there is none to make.
   */
  function boutLeap(a: Animal) {
    const B = a.bout;
    if (!B || B.left <= 0 || below(diveOf(a, time + breachDuration(B.config)))) return false;
    // (the pod's leader decided on the bout: each leap of it is checked as a leap's run-up is once under way)
    const leap = newLeap(a, B.config);
    if (!leapFits(a, B.config, 0, a.heading, leap, false)) return false;
    a.leap = leap; B.left--;
    return true;
  }
  /** A pod member's first leap of a bout, from its moment on (given up a while after: it swims on). */
  function joinBout(a: Animal) {
    const B = a.bout!;
    if (time > B.next + BOUT_JOIN) { a.bout = null; return; }
    if (!settled(a) || Math.round(time / STEP) % 3) return;
    boutLeap(a);
  }
  /** A sounder's flukes-up (FLUKES_UP), once per sound-out, as the breath before it goes down: not while another move is under way, and only with room for it (moveFits). */
  function fluke(a: Animal) {
    const b = a.m.breathe!, cycle = breathCycle(a);
    if (!cycle.sounding || a.fluked === cycle.index || cycle.into < b.rise + b.hold || a.breath <= 0) return;
    a.fluked = cycle.index;
    const act = ACTS['flukes-up'];
    if (!settled(a) || a.leap || !moveFits(a, act, 1, a.worldY + act.room.up, a.worldY)) return;
    startMove(a, 'flukes-up', act, 1);
  }
  function startMove(a: Animal, id: MoveId, act: Act, side: number) {
    a.move = { id, since: 0, act, side, turned: 0, moved: 0, rate: 0, ...headroom(a, act) };
    moving = a;
    if (act.together === undefined) return;
    // The rest of its group with it, one after another.
    a.group.members.forEach((o, k) => {
      if (o !== a && settled(o)) o.move = { id, since: -k * act.together!, act, side, turned: 0, moved: 0, rate: 0, ...headroom(o, act), echo: true };
    });
  }
  /** One step through an act: its pose now (mirrored to its side), a splash, a puff of sand or bubbles at each of its cues, and done at its end. */
  function progressMove(a: Animal) {
    const M = a.move as ActMove, act = M.act, was = M.since;
    M.since += STEP;
    poseAct(act, M.since, M.side, a.acting);
    for (const cue of act.splashes) if (was < cue.at && M.since >= cue.at) {
      const [x, z] = cuePlace(a, cue, M.side);
      splash(x, z, cue.strength, a.lane, false, clamp(a.hull.length / .9, .4, 2.2));
    }
    // (sand only where it is by the bottom)
    if (a.y - a.lo < .35) for (const cue of act.sand) if (was < cue.at && M.since >= cue.at) {
      const [x, z] = cuePlace(a, cue, M.side);
      puff(x, seabed.floor(x, z) + .03, z, cue.strength * clamp(a.hull.length / 1.2, .22, 1), false);
    }
    for (const cue of act.bubbles) if (was < cue.at && M.since >= cue.at) {
      const [x, z] = cuePlace(a, cue, M.side);
      puff(x, a.worldY - Math.sin(a.pitch) * (cue.along ?? 0) * 2 * a.base.halfLength, z, cue.strength * clamp(a.hull.length / 1.4, .25, 1), true);
    }
    if (M.since >= act.duration) { if (!M.echo) a.invited = undefined; a.move = null; if (moving === a) moving = null; }
  }
  /** Where over the water a cue is: so far along its body, as it lies, and to the side it is mirrored to. */
  function cuePlace(a: Animal, cue: Cue, side: number) {
    const hx = Math.sin(a.heading), hz = Math.cos(a.heading), along = (cue.along ?? 0) * 2 * a.base.halfLength * Math.cos(a.pitch), out = (cue.out ?? 0) * side * a.base.halfWidth;
    return [a.x + hx * along + hz * out, a.z + hz * along - hx * out] as const;
  }
  /** A puff of sand off the bottom, or of bubbles (marine-splashes.tsx draws them), over the oldest one. */
  function puff(x: number, y: number, z: number, size: number, bubbles: boolean) {
    const p = puffs[puffHead];
    p.x = x; p.y = y; p.z = z; p.time = time; p.size = size; p.bubbles = bubbles;
    puffHead = (puffHead + 1) % puffs.length;
  }
  /** How far an act turns it in this step (rad), or null while it steers itself. */
  function actTurn(a: Animal) {
    const M = a.move;
    if (!M?.act?.turns) return null;
    const turn = a.acting.course - M.turned;
    M.turned = a.acting.course;
    return turn;
  }
  /** How much of its steering it has: all of it, but none while a move holds it still (lying on the sand, stood on end), so it never swivels where it is. */
  const underWay = (a: Animal) => (a.move?.act ? smoothstep(.1, .6, a.speed / a.base.cruise) : 1);
  /** Moved along by an act besides its swimming (a tug, a recoil, a hop). */
  function actShift(a: Animal) {
    const M = a.move;
    if (!M?.act) return;
    const by = (a.acting.ahead - M.moved) * 2 * a.base.halfLength;
    M.moved = a.acting.ahead;
    a.x += Math.sin(a.heading) * by; a.z += Math.cos(a.heading) * by;
  }
  /** The lowest its middle may be: over the bottom (what lies on it a little into the room it keeps, `actHeight`), but for a great whale upright, which is longer than the scene's water is deep (acts.ts `deep`). */
  const footing = (a: Animal) => (a.move?.act?.deep ? -Infinity : a.move?.act ? a.lo - .45 * a.margin * a.acting.down : a.lo);
  /** Its height through an act: at depth its own with the act's lift; at the surface held up at the top of its breath, the breath going on as it ends. */
  function actHeight(a: Animal) {
    const own = breathHeight(a), M = a.move as ActMove, act = M.act, now = a.acting, size = 2 * a.base.halfLength;
    if (act.anchor === 'depth') {
      let y = own + (SURFACE - own) * now.up;
      // (rocking on the bottom, what it stands on goes from one edge of it to the other: its middle follows softly, not in hops)
      M.foot = M.foot === undefined || now.down < .01 ? a.lo : M.foot + (a.lo - .2 * a.margin - M.foot) * ease(9, STEP);
      y += (M.foot - y) * now.down;
      y += (now.rise > 0 ? M.high : M.low) * now.rise * size + now.lift;
      return now.up > 0 ? y : Math.min(y, Math.max(own, a.hi));
    }
    const top = SURFACE - a.m.breathe!.clearance, hold = 1 - smoothstep(act.duration - 1.5, act.duration, M.since);
    return own + (top + now.lift - own) * hold;
  }
  /**
   * Its new height: easing toward `target` (its depth and drift), with a breath or a leap on top. A
   * leap follows breach.ts's curves; a called-off one fades into the breath.
   */
  function rise(a: Animal, target: number) {
    const was = a.level;
    // (quicker up where the bottom ahead comes up to it: a wall it has seen is climbed before it is there. In open water it rises as gently as it sinks)
    a.level += (target - a.level) * ease(target > a.level ? .9 + (CLIMB - .9) * smoothstep(-.12, .1, a.ahead - a.level) : .9, STEP);
    // However gently it eases, never lower than its body clears the bottom here.
    if (!a.move?.act && a.level < a.lo) a.level = a.lo;
    a.slope += ((a.level - was) / STEP - a.slope) * ease(3, STEP);
    const L = a.leap;
    if (L && L.stage !== 'settle') {
      a.breath = 0;
      const [height, rate] = breachHeight(L.stage, L.since, a.level, SURFACE, L.config, L.start);
      L.rate = rate;
      return height;
    }
    let height = a.move?.act ? actHeight(a) : breathHeight(a);
    if (a.gesture?.action === 'fin') {
      const t = time - a.gesture.at;
      height = a.level + (SURFACE - hullTop(a.hull, 0, 0) * .7 - a.level) * smoothstep(0, 1.2, t) * (1 - smoothstep(2, 4, t));
    }
    return L ? height + L.offset * (1 - smoothstep(0, L.config.settle, L.since)) : height;
  }
  /**
   * A leap's body pitch, from the path it flies (`path`): a nose-first leap follows it; one landing on its side or flat holds its own
   * through the air (breachAirPitch) and comes down at that, levelling out through the first part of the plunge.
   */
  function leapPitch(a: Animal, path: number) {
    const L = a.leap!, c = L.config;
    if (L.stage === 'build') return approachPitch(c, a.y, path);
    if (!c.land || c.land === 'nose') return path;
    if (L.stage === 'air') return breachAirPitch(c, L.since / c.air) ?? path;
    return (breachAirPitch(c, 1) ?? 0) * (1 - smoothstep(0, .5, L.since / c.reentry));
  }
  /** Take a new height: climb for the rig, body pitch following its path through the water (and air), and how far out it is. */
  function settleHeight(a: Animal, height: number) {
    const m = a.m;
    // Whatever a breath, a leap's plunge or a dive does, no part of it goes below the bottom: the bottom is the floor of every height here.
    // (a leap's plunge meeting it rounds off along it, a little above, rather than turning a corner at it: eased in and out at the leap's ends)
    const L = a.leap, round = !L || L.stage === 'settle' ? 0 : L.stage === 'build' ? smoothstep(0, .5, L.since)
      : L.stage === 'reentry' ? 1 - smoothstep(L.config.reentry - .5, L.config.reentry, L.since) : 1;
    const floor = Math.max(height, footing(a));
    let y = round ? floor + (softFloor(height, a.lo) - floor) * round : floor;
    // (tipped steeply through its run-up or its plunge, a long body's tail sweeps over every bump of the bottom: what holds it up comes and goes softly)
    if (L) { L.held = L.held === undefined ? y - height : L.held + (y - height - L.held) * HELD_EASE; y = height + L.held; }
    a.climb = clamp((y - a.y) / STEP / (m.bob * TAU / m.bobPeriod + .02), -1, 1);
    a.y = y;
    // A dive may take it only as far down as the water leaves it, easing as the bottom rises under it and never more than it has.
    // (it looks where it is going, so it has begun to come up before the bottom does: the bottom's steps never lift it all at once)
    const room = Math.max(0, y - a.lo), soon = Math.max(0, y - a.ahead);
    a.room = Number.isFinite(a.room) ? Math.min(room, a.room + (soon - a.room) * (soon < a.room ? RISE_EASE : ROOM_EASE)) : soon;
    // How far it may sink for what is drawn of it, looked at while a dive is under way or about to be (staggered, every few steps).
    if ((Math.round(time / STEP) + a.lane) % REACH.every === 0 && (below(diveOf(a, time)) || below(diveOf(a, time + REACH.ahead)))) {
      const reach = viewReach(a);
      a.reach = reach > a.reach ? a.reach + (reach - a.reach) * ease(REACH.ease, STEP * REACH.every) : Math.max(reach, a.reach - REACH.fall * STEP * REACH.every);
    }
    // Where the camera sees it against the island depends on how high it is, a deep pass included: the apparent shift follows its height.
    holdUnder(a);
    sinkTo(a);
    const world = y + SWIM_LEVEL - a.sunk, rate = (world - a.worldY) / STEP;
    a.worldY = world;
    const flying = !!a.leap && a.leap.stage !== 'settle';
    // (in a move its rise and fall are felt gently: tipping with them there and then, a body on the bottom swings its nose down into it, is lifted off,
    // tips back and comes down again, shaking)
    const M = a.move?.act ? a.move : null, felt = M ? (M.rate += (clamp(rate, -1.5, 1.5) - M.rate) * ease(3, STEP)) : rate;
    // The body follows the slope it swims along (the part of its climb that is the bottom rising or falling) as a fish does, and tips with a breath's rise or a dive's fall more gently.
    const bottom = a.stance.kind === 'bottom';
    const terrain = bottom ? groundPitch(a) : clamp(-Math.atan2(a.slope, Math.max(a.speed, .12)) * .6, -.3, .3);
    // (with no room left between the bottom and the surface, riding over the shallows round an islet's shelf at the edge of the view, it keeps
    // level: tipped, a long body's nose would stand out of the water or its tail dip to the bottom)
    // (leaping, along its path: were it along its height, a bottom holding up the run-up's dip would set the two shaking each other)
    const target = flying ? leapPitch(a, -Math.atan2(a.leap!.rate, Math.max(a.speed, .05)))
      : bottom ? clamp(clamp(-(felt - a.slope) * (m.pitch ?? .35), -.1, .1) + terrain, -.4, .4)
      : clamp(clamp(-(felt - a.slope) * (m.pitch ?? .35), -.22, .22) + terrain, -.34, .34) * smoothstep(0, LEVEL_ROOM, a.hi - a.lo);
    // Leaping, the body follows its path closely (level at the apex, nose first back in); a bottom-dweller lies along the bottom quickly.
    // (an act that sets its own pitch eases to it as quickly, the short way round: a somersault turns it right over)
    // (coming into it from its own way of lying, and out of it back to that; a tilt on top of its own follows as readily)
    if (a.move?.act) {
      const { since, act: { duration } } = a.move, { pitch, tip } = a.acting, blend = smoothstep(0, .4, since) * (1 - smoothstep(duration - .4, duration, since));
      const to = pitch === null ? target + tip : target + wrap(pitch - target) * blend + tip;
      a.pitch = wrap(a.pitch + wrap(to - a.pitch) * (pitch === null && !tip ? PITCH_EASE.leap : PITCH_EASE.flying));
    }
    else a.pitch += (target - a.pitch) * (flying ? PITCH_EASE.flying : a.leap ? PITCH_EASE.leap : bottom ? PITCH_EASE.bottom : PITCH_EASE.free);
    a.air = smoothstep(SURFACE - .05, SURFACE + .3, y);
  }
  /**
   * Where it is in a pause (Movement.pause): how far it has slowed (0..1), how hard it is dashing
   * (0..1), and which way a display rolls it. Only while its group swims as usual, up in the water:
   * not arriving, hunting or on a dive. A group pauses on its leader's clock, never joining one part way through, nor within PAUSE_REST
   * seconds of a hunt's end.
   */
  const NO_PAUSE = { slow: 0, dash: 0, side: 1 }, PAUSE_REST = 10;
  function pausing(a: Animal) {
    const p = a.base.pause, head = a.group.members[0];
    // (nor in the middle of a special move, whose pace is its own)
    if (!p || head.move?.act || !settled(head) || (head.hunt && head.hunt.phase !== 'normal') || head.leap || hunts?.current()?.hunter === head) return NO_PAUSE;
    const at = time + head.lane * 5.3, index = Math.floor(at / p.every), into = at - index * p.every;
    // (after a hunt it cruises a while first: a charge's sprint is its burst)
    if (head.hunt && head.hunt.since < into + PAUSE_REST) return NO_PAUSE;
    const up = 1 - clamp(diveOf(head, time).depth * 4, 0, 1);
    if (head.dashAt !== undefined) {
      const age = time - head.dashAt;
      if (age >= p.dash + 1.6) head.dashAt = undefined;
      else return { slow: 0, dash: up * smoothstep(0, .4, age) * (1 - smoothstep(p.dash, p.dash + 1.6, age)), side: 1 };
    }
    return {
      slow: up * smoothstep(0, 1.8, into) * (1 - smoothstep(p.hold, p.hold + .5, into)),
      dash: up * smoothstep(p.hold, p.hold + .4, into) * (1 - smoothstep(p.hold + p.dash, p.hold + p.dash + 1.6, into)),
      side: variation(head.lane, index) < .5 ? 1 : -1,
    };
  }
  function roomToRoll(a: Animal) {
    const lo = lowestMiddle(seabed, a.hull, a.margin, a.x, a.z, a.heading, a.pitch, 0), hi = SURFACE_Y - hullTop(a.hull, a.pitch, 0);
    return hi - lo >= 2 * a.hull.width;
  }
  /** A barrel roll's progress (rad): now and then (not every time), up in the water and not breathing or leaping. */
  function barrel(a: Animal) {
    const b = a.base.barrel;
    if (!b) return 0;
    if (a.rollAt !== undefined) {
      const age = time - a.rollAt;
      if (age < b.time) return (a.lane % 2 ? -1 : 1) * TAU * smoothstep(0, b.time, age);
      a.rollAt = undefined;
    }
    const at = time + a.lane * 3.7, index = Math.floor(at / b.every), into = at - index * b.every, R = a.rolled;
    // Only where there is water to roll in (its span over the bottom and under the surface), and not busy, breathing or diving, all decided as
    // the roll's time comes round: the water under it changes as it swims, and a roll never starts or stops half way round.
    // (judged as the body lies level, whatever it is banked at now: a roll turns it through every angle)
    if (R.index !== index) {
      R.index = index;
      R.room = into < .1 && !a.move && settled(a) && !a.leap && breathing(a) === 0 && variation(a.lane + 31, index) <= .6 && !below(diveOf(a, time)) && roomToRoll(a);
    }
    if (!R.room || into > b.time) return 0;
    return (variation(a.lane + 47, index) < .5 ? 1 : -1) * TAU * smoothstep(0, b.time, into);
  }
  /**
   * Its resting roll (the sunfish's, on its side), to the side that puts its keel toward the open sea the way it goes round the island: going
   * round, its belly is away from the island's reef, never swung in over its shelf (marine-bodies.ts, tooShallow, judges it so).
   */
  function tiltOf(a: Animal) {
    return a.m.tilt * a.direction;
  }
  /** How far over onto its side a sideways swimmer is now (Movement.sideways): the same way for `every` seconds, then over to the other. */
  function sidewaysOf(a: Animal) {
    const s = a.m.sideways;
    if (!s) return 0;
    const at = time / s.every + a.lane * .37, into = (at - Math.floor(at)) * s.every, side = Math.floor(at) % 2 ? -1 : 1;
    return side * s.roll * smoothstep(0, SIDE_OVER, into) * (1 - smoothstep(s.every - SIDE_OVER, s.every, into));
  }
  /** How far a leap's twist rolls it now (breachRoll), to its side. */
  function twisted(L: Leap) {
    if (L.stage === 'settle') return 0;
    const span = L.stage === 'build' ? L.config.build : L.stage === 'air' ? L.config.air : L.config.reentry;
    return L.side * breachRoll(L.config, L.stage, L.since / span);
  }
  /** Roll into turns (a slow lazy roll for some species, a sailfish's display), settling around any resting tilt; a barrel roll on top. */
  function roll(a: Animal) {
    const m = a.m, lazy = m.lazyRoll * Math.sin(time * TAU / 27 + a.lane * 2.1) ** 5;
    const pause = m.pause?.roll ? pausing(a) : NO_PAUSE;
    const display = (m.pause?.roll ?? 0) * pause.slow * pause.side;
    // A floater lies on its back, its turns hardly rolling it.
    // (rolled right over in a move, it settles back onto it gently)
    const float = a.base.breathe?.float ? (a.floated = (a.floated ?? 0) + ((a.move?.act ? 0 : floating(a)) - (a.floated ?? 0)) * ease(3, STEP)) : 0;
    // (with no room left between the bottom and the surface, riding over the shallows round an islet's reef at the edge of the view, it keeps
    // level as it turns, as it does as it climbs: banked, a wide body's lower wingtip would touch the bottom and its upper one stand out of the water)
    const level = smoothstep(0, LEVEL_ROOM, a.hi - a.lo);
    // It leans into the turn it is easing into about a second ahead (its turn eases toward what it wants: see advance()), and a fish or a
    // shark turning at all leans enough to read (BANK.floor, its bankMax at most).
    const wants = clamp(a.want * m.turnEase, -m.turnRate, m.turnRate), ahead = wants + (a.turn - wants) * Math.exp(-3.2 * m.turnEase * BANK.lead);
    let lean = -ahead * m.bank;
    if (a.finned) {
      // (a slow turner's turns are slower: its floor comes at a share of its top turn rate)
      const full = Math.min(BANK.floorTurn, BANK.slowTurn * m.turnRate), least = BANK.floor * smoothstep(full * .25, full * .8, Math.abs(ahead));
      if (Math.abs(lean) < least) lean = -Math.sign(ahead) * least;
    }
    // (an act starts from upright, or from its tilt for one that lives tilted, all of it the act's own roll by the time that is flat on its side)
    const acts = a.move?.act ? 1 - Math.min(1, Math.abs(a.acting.roll) / 1.4) : 1;
    const rests = tiltOf(a) * acts * (1 + .12 * Math.sin(time * TAU / 31 + a.lane)) + (a.move?.act ? 0 : sidewaysOf(a) * level);
    const bank = clamp(lean + lazy, -m.bankMax, m.bankMax) * (1 - float) * level + display + rests + Math.PI * float;
    if (float > 0 || display !== 0) {
      // Turning over onto its back, or rolling onto its side for a display, as before.
      a.bank += (bank - a.bank) * ease(float > 0 ? Math.max(m.bankEase, 1.6) : m.bankEase, STEP);
      a.bankRate = 0;
    } else {
      // A spring a little under critical damping (it settles without a wobble), never quicker than a body banks (an S-bend where the water
      // is tight reverses it in a moment).
      const w = BANK.rate * m.bankEase, push = w * w * (bank - a.bank) - 2 * BANK.damping * w * a.bankRate;
      a.bankRate = clamp(a.bankRate + push * STEP, -BANK_SLEW, BANK_SLEW);
      // (and the spring never carries it past its deepest bank; where that shrinks, its room to the bottom going, the bank comes back to
      // it no quicker either: the whole change in a step is BANK_SLEW's at most)
      const most = m.bankMax * level, next = a.bank + a.bankRate * STEP, off = next - rests;
      const to = Math.abs(off) > most ? rests + Math.sign(off) * most : next;
      if (to !== next) a.bankRate = 0;
      a.bank += clamp(to - a.bank, -BANK_SLEW * STEP, BANK_SLEW * STEP);
    }
    // (and an act's roll, onto its side or back, on top of that)
    a.spin = a.move?.act ? barrel(a) + a.acting.roll : a.leap?.config.twist ? barrel(a) + twisted(a.leap) : barrel(a);
  }
  function remember(a: Animal) {
    const p = a.previous;
    p.x = a.x; p.z = a.z; p.y = a.y; p.heading = a.heading; p.bank = a.bank; p.pitch = a.pitch; p.spin = a.spin;
    p.travel = a.travel; p.thrust = a.thrust; p.intent = a.intent;
  }

  /**
   * How much room a half turn toward `side` (+1 or -1, as `turn`) has: the least clearance, from the
   * island and from the frame, at the far side of its turning circle and halfway round.
   */
  function turnRoom(a: Animal, side: number) {
    const hx = Math.sin(a.heading), hz = Math.cos(a.heading), r = .9 * a.speed / a.m.turnRate;
    let room = Infinity;
    for (const [along, across] of [[r, r], [0, 2 * r]]) {
      const x = a.x + hx * along + side * hz * across, z = a.z + a.shift + hz * along - side * hx * across;
      room = Math.min(room, a.field.island(x, z, a.allowance).distance - a.m.islandClearance, (1 - frame(x, z, a.world).edge) * 4);
    }
    return room;
  }
  /** Which way to swing a half turn: toward the side with more room, keeping a turn already under way unless it is cramped. */
  function halfTurnSide(a: Animal) {
    const left = turnRoom(a, 1), right = turnRoom(a, -1), bias = Math.abs(a.turn) > .03 ? Math.sign(a.turn) * .3 : 0;
    return left + bias >= right - bias ? 1 : -1;
  }

  /** Where a charge aims: the school's middle, a little toward its front, leading it by where it will be. */
  function aim(a: Animal, hunt: Hunt) {
    const s = school!.state, speed = Math.hypot(s.velocityX, s.velocityZ) || 1e-6;
    const lead = .6 * Math.min(3, Math.hypot(s.centerX - a.x, s.centerZ - a.z) / (a.m.cruise * GREAT_WHITE_HUNT.chargeSpeed));
    hunt.aimX = s.centerX + s.velocityX * lead + s.velocityX / speed * s.spread * .35;
    hunt.aimZ = s.centerZ + s.velocityZ * lead + s.velocityZ / speed * s.spread * .35;
  }
  /**
   * Whether a charge fits now: the hunter stays in view for all of it (no dive due), the school is
   * within about 90° of its heading and far enough off to build up speed, and the line through it,
   * and 1.5 units beyond, is clear of the island and inside the frame.
   */
  function chargeFits(a: Animal, hunt: Hunt) {
    const H = GREAT_WHITE_HUNT;
    // (in sight now, not only about to be: a shark still sunk and surfacing mid-charge would run through the school unseen and unfeared;
    // and up in the water, not passing deep below it)
    if (presence(a) < .95 || upIn(diveOf(a, time)) < .9 || upIn(diveOf(a, time + H.chargeDuration)) < .9) { hunt.waiting = 'dive'; return false; }
    aim(a, hunt);
    const dx = hunt.aimX - a.x, dz = hunt.aimZ - a.z, d = Math.hypot(dx, dz);
    if (d < .7 || d > H.encounterRadius + 2.5) { hunt.waiting = 'range'; return false; }
    // (and the two closing, or near: a school already past it, swimming away round the island the other way, it would only chase)
    const s = school!.state, closing = ((Math.sin(a.heading) * a.speed - s.velocityX) * dx + (Math.cos(a.heading) * a.speed - s.velocityZ) * dz) / d;
    if (closing < 0 && d > 2) { hunt.waiting = 'range'; return false; }
    if (Math.abs(wrap(Math.atan2(dx, dz) - a.heading)) > 1.6) { hunt.waiting = 'bearing'; return false; }
    for (let k = 1; k <= 4; k++) {
      const t = (d + 1.5) * k / 4, x = a.x + dx / d * t, z = a.z + a.shift + dz / d * t;
      if (a.field.island(x, z, a.allowance).distance < a.m.islandClearance * .6 || frame(x, z, a.world).edge > 1.02) { hunt.waiting = 'line'; return false; }
    }
    hunt.waiting = '';
    return true;
  }
  /**
   * One step of a hunter's stalking. An encounter begins when it comes within `encounterRadius` of
   * the school after having been away (beyond `releaseRadius`, or deep on a dive), and not during
   * the cooldown after a charge. Whether the encounter becomes a charge is rolled once, then.
   */
  function stalk(a: Animal, hunt: Hunt) {
    const H = GREAT_WHITE_HUNT, s = school!.state, visible = presence(a);
    const distance = Math.hypot(s.centerX - a.x, s.centerZ - a.z);
    hunt.since += STEP;
    if (distance > H.releaseRadius + s.spread || visible < .2) hunt.away = true;
    if (hunt.phase === 'normal') {
      // It must be in sight and staying so for a while (not about to dive): an encounter, not a glimpse.
      // (and not in the middle of a leap or a special move)
      if (hunt.away && distance < H.encounterRadius + s.spread && visible > .9 && time >= hunt.rested
        && upIn(diveOf(a, time + 10)) > .9 && !a.leap && !a.move) {
        hunt.phase = 'encounter'; hunt.since = 0; hunt.away = false; hunt.encounters++;
        hunt.attack = attackRoll(a.lane, seed, hunt.encounters);
      }
    } else if (hunt.phase === 'encounter') {
      if (hunt.away) { hunt.phase = 'normal'; hunt.since = 0; }
      // (a long pass alongside the school, both going round the island together: over, and the next step a new one, decided afresh)
      else if (!hunt.attack && hunt.since > H.encounterLongest) { hunt.phase = 'normal'; hunt.since = 0; hunt.away = true; }
      else if (hunt.attack && hunt.since > .6 && chargeFits(a, hunt)) { hunt.phase = 'charge'; hunt.since = 0; hunt.charges++; hunt.committed = false; }
      // The moment passed without a clear line: this encounter stays a pass.
      else if (hunt.attack && hunt.since > 15) hunt.attack = false;
    } else if (hunt.phase === 'charge') {
      // Close to the school it commits to a straight line through it and stops following the fish: a
      // charge, not a chase.
      if (!hunt.committed) {
        aim(a, hunt);
        if (Math.hypot(hunt.aimX - a.x, hunt.aimZ - a.z) < 1.3) { hunt.committed = true; hunt.line = Math.atan2(hunt.aimX - a.x, hunt.aimZ - a.z); }
      }
      const past = hunt.committed && (hunt.aimX - a.x) * Math.sin(hunt.line) + (hunt.aimZ - a.z) * Math.cos(hunt.line) < -.6;
      if (past || hunt.since > H.chargeDuration) { hunt.phase = 'exit'; hunt.since = 0; hunt.rested = time + H.cooldown; }
    } else if (a.speed < a.m.cruise * 1.1 || hunt.since > 10) { hunt.phase = 'normal'; hunt.since = 0; }
  }

  /**
   * Where it swims (world y) for others to pass over or under it: where it is drawn. One in the middle of a special move is at the depth it makes it at
   * (its own, the surface or the bottom), its dips and rises aside: by those, another would pass over it as it dips, and meet it as it comes back up.
   * A giant stood on end fills the water from top to bottom: at its own depth, which it comes back to.
   */
  const NOWHERE = { up: 0, down: 0 };
  function swimsAt(a: Animal) {
    if (!a.move?.act) return a.worldY;
    const { up, down } = a.move.act.deep ? NOWHERE : a.acting, y = a.level + (SURFACE - a.level) * up;
    return y + (a.lo - y) * down + SWIM_LEVEL - a.sunk;
  }
  /** Whether it swims higher than another; the higher lane where they are level. */
  const above = (a: Animal, o: Animal) => { const apart = swimsAt(a) - swimsAt(o); return Math.abs(apart) <= 1e-3 ? a.lane > o.lane : apart > 0; };
  /**
   * Its lift (units, added to its height) with what crossing another group's animal on screen asks of it (PART): the higher of the two
   * rises and the lower sinks as their footprints, where each is drawn, come within PART.near of each other.
   */
  function part(a: Animal, lift: number) {
    if (!settled(a) || a.leap) return lift;
    const x = a.x, z = a.z + a.shift;
    for (const o of everyone) {
      if (o.group === a.group || o.present < .5) continue;
      const qx = o.x - x, qz = o.z + o.shift - z, near = a.base.halfLength + o.base.halfLength + PART.near;
      if (qx * qx + qz * qz > near * near) continue;
      const w = smoothstep(PART.near, 0, footprintGap(a.base, a.heading, o.base, o.heading, qx, qz));
      if (w <= 0) continue;
      const higher = above(a, o);
      lift = higher ? Math.max(lift, PART.up * w) : Math.min(lift, -PART.down * w);
    }
    return lift;
  }
  /** Whether a leader keeps its place in the cast round the island (SPACING): swimming about as usual, not leaping, hunting or stalled. */
  const spreads = (a: Animal) => settled(a) && !a.leap && (!a.hunt || a.hunt.phase === 'normal') && a.stall === 0;

  // A chance meeting in Zen Mode. Ease two compatible swimmers into step, or
  // let one dip under the other as they pass. Keep their independent lanes,
  // avoidance, turn limits and bottom clearance in charge of actual movement.
  type Pair = { first: number; second: number; kind: 'escort' | 'crossing' };
  let watching = false, selected: string | undefined, nextPair = 0;
  let together: { lanes: Pair; a: Animal; b: Animal; start: number; duration: number; strength: number; passSide: number } | null = null;
  function watchPairs(enabled: boolean, species?: string) {
    if (!enabled || (species && together && (displayKey(together.a) === species || displayKey(together.b) === species))) together = null;
    if (enabled && !watching) nextPair = Math.max(nextPair, time + 2);
    watching = enabled;
    selected = species;
  }
  const freeToMeet = (a: Animal) => spreads(a) && displayKey(a) !== selected && !a.move && !a.gesture && !a.halfTurn &&
    !a.hold && !a.now.depth && a.stance.kind !== 'bottom' && !a.m.breathe?.float &&
    a.surfaceAt === undefined && a.rollAt === undefined && a.dashAt === undefined && !a.spin && !a.bout && a.speed > .1;
  const freeToHunt = (a: Animal) => freeToMeet(a) && a.breath < .25 && !below(diveOf(a, time + 2));
  function meetNearby(leaping: boolean) {
    if (moving || request || leaping) { together = null; return; }
    if (together) {
      const { a, b, start, duration } = together;
      const age = time - start;
      if (age >= duration || !freeToMeet(a) || !freeToMeet(b) || Math.hypot(a.x - b.x, a.z - b.z) > 4.8) {
        together = null;
      } else together.strength = smoothstep(0, 1.8, age) * smoothstep(duration, duration - 2.5, age);
      return;
    }
    if (time < nextPair) return;
    nextPair = time + 1;
    for (const a of animals) {
      if (!freeToMeet(a)) continue;
      const hx = Math.sin(a.heading), hz = Math.cos(a.heading);
      for (const b of animals) {
        if (a === b || !freeToMeet(b)) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const gap = Math.hypot(dx, dz), behind = -(dx * hx + dz * hz);
        if (gap > 3.6 || gap < a.m.halfWidth + b.m.halfWidth + .2) continue;
        const alignment = Math.cos(a.heading - b.heading);
        const escort = a.direction === b.direction;
        if (escort) {
          // A smaller swimmer can come up alongside a larger one, or wait
          // just ahead as it draws level. Keep both within their normal pace.
          if (a.base.halfLength < b.base.halfLength || alignment < .55 || behind < -1.25 || behind > 2.5 ||
            b.m.cruise < a.m.cruise * .85 || b.m.cruise > a.m.cruise * 2.8) continue;
        } else {
          // A converging pair, with the lower animal yielding in depth.
          if (alignment > -.5 || behind > -.5 || a.worldY < b.worldY || b.y - b.lo < .18) continue;
          const vx = b.speed * Math.sin(b.heading) - a.speed * hx, vz = b.speed * Math.cos(b.heading) - a.speed * hz;
          const passing = -(dx * vx + dz * vz) / (vx * vx + vz * vz);
          if (passing < 1.5 || passing > 5 || Math.hypot(dx + vx * passing, dz + vz * passing) > a.m.halfWidth + b.m.halfWidth + .65) continue;
        }
        const duration = escort ? 12 : 8;
        if (below(diveOf(a, time + duration)) || below(diveOf(b, time + duration))) continue;
        const lanes: Pair = { first: a.lane, second: b.lane, kind: escort ? 'escort' : 'crossing' };
        together = { lanes, a, b, start: time, duration, strength: 0, passSide: 0 };
        nextPair = time + duration + 24 + variation(a.lane + seed * 11, b.lane + Math.floor(time)) * 20;
        return;
      }
    }
  }
  /** How far behind a leader its group reaches (units): its own half length, or its last follower's tail. */
  const tailOf = (a: Animal) => {
    let tail = a.base.halfLength;
    for (let k = 1; k < a.group.members.length; k++) {
      const f = a.group.members[k];
      tail = Math.max(tail, (f.place?.to[1] ?? 0) + f.base.halfLength);
    }
    return tail;
  };
  /** Decide every animal's desired direction from one snapshot, so the result never depends on update order. */
  function steer() {
    for (const a of animals) if (a.hunt && settled(a)) stalk(a, a.hunt);
    // (how far up or down the view from the clear view's middle a lane may give way to: see `capAt`)
    const lanesTo = (capAt - CLEAR_VIEW.short) * clear.z, middleZ = clear.cz;
    const snapshot = animals.map((a) => {
      const m = a.m, hx = Math.sin(a.heading), hz = Math.cos(a.heading), x = a.x, z = a.z + a.shift, r2 = x * x + z * z || 1;
      // The way to the shore as it runs along a stretch of its way round, not at the one spot it is at: the field's line bends a little from
      // cell to cell of its grid, and a lane held to it at every step put a slight wobble into every turn. (half its turning circle either
      // way, the spot itself counted twice; how far it is from the shore is the spot's own)
      const spot = a.field.island(x, z, a.allowance), span = clamp(a.speed / m.turnRate, .3, 2.5) * .5;
      const oneWay = a.field.island(x - spot.nz * span, z + spot.nx * span, a.allowance), otherWay = a.field.island(x + spot.nz * span, z - spot.nx * span, a.allowance);
      const sx = 2 * spot.nx + oneWay.nx + otherWay.nx, sz = 2 * spot.nz + oneWay.nz + otherWay.nz, sn = Math.hypot(sx, sz) || 1;
      const shore = { distance: spot.distance, nx: sx / sn, nz: sz / sn };
      // The farthest out it may go here: just inside the frame (a group's leader keeps its whole group inside).
      const edge = frame(x, z, a.world).edge, outward = frame(x + shore.nx * .5, z + shore.nz * .5, a.world).edge;
      const spread = m.halfWidth - a.base.halfWidth;
      // How far out the water lets it go here besides the frame: its distance from the shore (and the shallows it keeps off) stops growing
      // out at sea at a ridge, as in a lagoon narrower than its band, where the middle is as far as it can be from both sides.
      // (looked for every few steps: it changes slowly, and is asked about by every animal in each of them)
      if ((Math.round(time / STEP) + a.lane) % RIDGE_EVERY === 0 || a.ridge < 0) {
        let ridge = shore.distance;
        for (let k = 1; k <= 3; k++) {
          const out = a.field.island(x + shore.nx * .35 * k, z + shore.nz * .35 * k, a.allowance).distance;
          if (out < ridge) break;
          ridge = out;
          if (k === 3) ridge += 3;
        }
        a.ridge = ridge - shore.distance;
      }
      // Where the water is narrower than its clearance from the shore (a channel between the beach and the reef's shallows, for a small
      // body), the middle of it, as far as it can be from both sides, is as clear of them as it can keep: its clearance and its nearest lane
      // there are the ridge's, a little short of it, so the two sides never take turns turning it back and forth in a pinch.
      const room = shore.distance + a.ridge, clear = Math.min(m.islandClearance, room - PINCH), low = Math.min(m.islandClearance + .2, Math.max(clear, room - PINCH / 2));
      // The farthest out its lane goes: `LANE.edge` of its clear view (CLEAR_VIEW), by angle round the island.
      // (an edge measure grows outward along the shore field's line at `slope` per unit, never taken as less than a little: where the
      // field's line bends back in toward the edge, the edge still bounds the lane)
      const oval = ovalEdge(a, x, z), toOval = Math.max(.08, (ovalEdge(a, x + shore.nx * .5, z + shore.nz * .5) - oval) / .5);
      const inOval = Math.min(shore.distance + a.ridge, shore.distance + (LANE.edge - oval) / toOval) - spread;
      // Where the water it fits in leaves it less lane than CLEAR_VIEW.need inside that, the clear view gives way for it there, as far out
      // as it needs and no farther than it went before the clear view (`LANE.frameEdge` of the frame), nor up or down the view into the
      // haze (`capAt`, `CLEAR_VIEW.short` of the clear view short of it: its pull in is firm there), still an oval.
      const off = Math.abs(z - middleZ), toBand = Math.max(.08, (Math.abs(z + shore.nz * .5 - middleZ) - off) / .5);
      const inFrame = Math.min(shore.distance + a.ridge, shore.distance + (LANE.frameEdge - edge) / Math.max(.08, (outward - edge) / .5),
        shore.distance + (lanesTo - off) / toBand) - spread;
      const high = Math.max(low, Math.min(Math.max(inOval, low + CLEAR_VIEW.need), Math.max(inOval, inFrame)));
      // (how far out in its clear view its lane reaches: LANE.edge, or past it where it gives way; its pull in begins there)
      const limit = Math.max(LANE.edge, oval + (high + spread - shore.distance) * toOval), gives = smoothstep(LANE.edge, LANE.edge + .1, limit);
      // Its lane: its share of its species' range offshore (see LANE), squeezed into the water there is.
      const near = Math.min(high, Math.max(low, m.islandClearance + m.roam[0])), far = Math.min(high, m.islandClearance + m.roam[1] + ocean.roam);
      return {
        x, z, hx, hz, vx: hx * a.speed, vz: hz * a.speed, a: m.halfLength, b: m.halfWidth, space: m.personalSpace, speed: a.speed,
        // How much of the room-making it leaves to others: bigger and less nimble animals move less.
        heft: m.halfLength * m.halfWidth / m.turnRate,
        // (passing another, it may swing out as far as it went before the clear view: `wide`)
        shore, low, high, wide: Math.max(high, inFrame), clear, gives, limit, oval, toOval, spread, depth: m.depth, presence: a.present,
        // Its lane (where it would like to be offshore right now), and its position and angular speed around the island.
        band: near + laneShare(m, a.lane, time) * Math.max(0, far - near),
        angle: Math.atan2(z, x), spin: a.speed * (x * hz - z * hx) / r2, radius: Math.sqrt(r2),
      };
    });
    /**
     * The lanes of a pair passing, animal i on the outside (`out` +1) or the inside (-1): a body's width apart (with room between), the
     * move shared by heft about the heft-weighted middle of where each would like to be, then fitted between the island and the frame
     * if possible (the outer one swinging out past its clear view for the pass, as far as its lane went before it: `wide`). Pinned against the island (or the frame), one leaves the other some slack to take up, but never more than as much
     * again as its own share: a whale shark barely moves aside for a turtle.
     */
    const split = (i: number, j: number, out: number) => {
      const self = snapshot[i], o = snapshot[j], lateral = self.b + o.b + (self.space + o.space) / 2;
      const mine = o.presence * o.heft / (o.presence * o.heft + self.presence * self.heft);
      const middle = self.band * (1 - mine) + o.band * mine;
      const [inner, outer] = out > 0 ? [o, self] : [self, o];
      const innerShare = out > 0 ? 1 - mine : mine, outerShare = 1 - innerShare;
      let innerLane = middle - lateral * innerShare, outerLane = middle + lateral * outerShare;
      const pinned = Math.max(0, inner.low - innerLane);
      innerLane += pinned;
      outerLane += Math.min(pinned, lateral * outerShare);
      const crowded = Math.max(0, outerLane - outer.wide);
      outerLane -= crowded;
      innerLane -= Math.min(crowded, lateral * innerShare, innerLane - inner.low);
      return { mine: out > 0 ? outerLane : innerLane, theirs: out > 0 ? innerLane : outerLane, lateral, gap: outerLane - innerLane };
    };
    /**
     * Which side of a pair animal i keeps when they pass: +1 the outside (farther offshore), -1 the inside. The side that moves the
     * heavier of the two less (so the smaller, nimbler one makes most of the room, even pinned against the island in a lane close in);
     * where that is the same either way, or for a group (its followers trail a big move across, so it keeps to its side), the one that
     * will be farther out by the time they meet (mostly where each is heading, partly where each is now) takes the outside. The pair
     * keeps that until the encounter is over. (A close call outside an encounter, `quick`, takes the side by where they are heading alone.)
     */
    const side = (i: number, j: number, quick = false) => {
      const key = pairKey(i, j), [first, second] = animals[i].lane < animals[j].lane ? [i, j] : [j, i];
      let kept = encounters.get(key);
      if (kept === undefined) {
        const f = snapshot[first], g = snapshot[second], heavy = f.heft >= g.heft;
        const moved = (out: number) => { const l = split(first, second, out); return heavy ? Math.abs(l.mine - f.band) : Math.abs(l.theirs - g.band); };
        const outside = quick ? 0 : moved(1), inside = quick ? 0 : moved(-1), grouped = animals[first].group.members.length > 1 || animals[second].group.members.length > 1;
        const ahead = .65 * (f.band - g.band) + .35 * (f.shore.distance - g.shore.distance);
        kept = !quick && !grouped && Math.abs(outside - inside) > .05 ? (outside < inside ? 1 : -1) : ahead >= 0 ? 1 : -1;
      }
      return i === first ? kept : -kept;
    };
    // The cast spread round the island (SPACING): each leader going the same way round as others eases its pace toward the middle of the
    // free water between the one ahead of it and the one behind it, nose to tail (a group's tail is its last follower's). On Home's card:
    // the explorer's islands, seen whole and from farther off, keep their own pace (spread, their big bodies swam its frame's edges more).
    // Each keeps the pace it has while a leap is under way: the leap's room was judged with everyone going on as they were.
    let leaping = false;
    for (const o of everyone) if (o.leap && o.leap.stage !== 'settle') { leaping = true; break; }
    hunts?.step(time, animals, freeToHunt, seabed, !!(moving || request || leaping || together));
    const chase = hunts?.current();
    if (watching && !chase) meetNearby(leaping);
    // (the school round the island besides the leaders, by angle, for CAROUSEL's crowding, never the reef's own animals; and whether one
    // hunts it)
    const schoolAngle = card && school ? Math.atan2(school.state.centerZ, school.state.centerX) : 0;
    let hunted = false;
    for (const a of animals) if (a.hunt) { hunted = true; break; }
    for (let i = 0; i < animals.length && !leaping; i++) {
      const a = animals[i], self = snapshot[i];
      // (passes begun or ended here take hold once every leader has been seen to: see below)
      let want = 0, pass = 0, still = false, passing = a.passing;
      if (card && spreads(a) && self.presence >= .5) {
        // How crowded its stretch of the ring is (everyone there, either way round), against an even spread: it moves on through a crowd.
        // (and whether the hunt is in its stretch: the hunter, or the school it hunts)
        let crowd = 0, others = school ? 1 : 0, byHunt = hunted && Math.abs(wrap(schoolAngle - self.angle)) < CAROUSEL.reach;
        for (let j = 0; j < animals.length; j++) {
          if (j === i) continue;
          const off = Math.abs(wrap(snapshot[j].angle - self.angle));
          if (animals[j].hunt && off < CAROUSEL.reach) byHunt = true;
          if (snapshot[j].presence < .5) continue;
          others++;
          crowd += Math.max(0, 1 - off / CAROUSEL.reach) * snapshot[j].presence;
        }
        if (school) crowd += Math.max(0, 1 - Math.abs(wrap(schoolAngle - self.angle)) / CAROUSEL.reach);
        const even = others * CAROUSEL.reach / TAU, crowding = clamp(Math.log((crowd + .5) / (even + .5)) / Math.log(CAROUSEL.full), -1, 1);
        let ahead = Infinity, behind = Infinity, next = -1;
        for (let j = 0; j < animals.length; j++) {
          const b = animals[j], o = snapshot[j];
          // (one swimming in to its place in the ring counts already: the others make room for it)
          if (j === i || b.direction !== a.direction || o.presence < .5 || !(spreads(b) || b.group.arrival?.stage === 'entering')) continue;
          const turn = wrap(o.angle - self.angle) * a.direction, r = (self.radius + o.radius) / 2;
          const forward = (turn >= 0 ? turn : turn + TAU) * r, back = (turn >= 0 ? TAU - turn : -turn) * r;
          const before = forward - a.base.halfLength - tailOf(b), after = back - tailOf(a) - b.base.halfLength;
          // (passing one, or being passed: the two leave each other out of their spacing, the passer quickening and the other easing off,
          // until the passer is clear ahead: CAROUSEL)
          if (a.passing === b.lane) {
            if (turn >= 0 || after < CAROUSEL.zone) { still = true; pass = 1; }
            continue;
          }
          if (b.passing === a.lane) { if (pass <= 0) pass = -1; continue; }
          if (before < ahead) { ahead = before; next = j; }
          behind = Math.min(behind, after);
        }
        // (free water either side, never taken as less than a little: overlapping one, it still eases away from it)
        if (ahead < Infinity) want = clamp(Math.log(Math.max(ahead, .1) / Math.max(behind, .1)) / Math.log(SPACING.full), -1, 1);
        // (in open water only: eased off as much as it is making room for another in its lane, as of its last step's lanes (`busy`); and
        // never by the hunt, its own or another's: CAROUSEL)
        if (!a.hunt && !byHunt) want = clamp(want + CAROUSEL.crowd * Math.max(0, crowding) * (1 - a.busy), -1, 1);
        // Pressed up behind the one ahead while easing off all it may: after a while it passes it instead.
        a.pressed = ahead < CAROUSEL.zone && a.spacing < -.8 ? a.pressed + STEP : 0;
        // (only one that rests now and then is passed, and only by one quicker by nature: one held up behind a quicker one that has only
        // stopped for a while keeps back, and the other moves on)
        const slow = next >= 0 ? animals[next].base : null;
        if (passing < 0 && slow?.pause && a.pressed > CAROUSEL.wait && paceOf(a.base) > paceOf(slow) * CAROUSEL.quicker) {
          passing = animals[next].lane; a.passSince = time; still = true; pass = 1;
        }
      }
      if (passing >= 0 && (!still || time - a.passSince > CAROUSEL.limit)) { passing = -1; a.pressed = 0; }
      a.passingNext = passing;
      if (pass) want = pass;
      a.spacing += (want - a.spacing) * ease(1 / SPACING.ease, STEP);
    }
    // (every leader's spacing above read the passes as they stood after the last step, whoever came first in the list: the passes begun or
    // ended in this one take hold now)
    if (!leaping) for (const a of animals) a.passing = a.passingNext;
    const ongoing = new Set<number>();
    animals.forEach((a, i) => {
      const m = a.m, self = snapshot[i], { hx, hz, shore: here } = self, px = self.x, pz = self.z;
      const arrival = a.group.arrival;
      if (arrival?.stage === 'offstage') return;

      // Lanes: when another animal will soon come alongside with too little room between them, the two
      // settle into lanes a body's width apart (measured offshore) well before they meet, the smaller one
      // moving more, and drift back afterward. Passing side by side replaces slowing down behind or
      // swerving at the last moment. Where the water is too narrow for both, they also part in depth.
      // An animal deep on a dive is passed over; if it pays no attention, the other makes all the room.
      let laneSum = 0, laneTotal = 0, laneWeight = 0, lift = 0, follow = 0, followSpeed = m.cruise;
      for (let j = 0; j < snapshot.length; j++) {
        const o = snapshot[j];
        if (j === i || o.presence < .01) continue;
        const space = (self.space + o.space) / 2, lateral = m.halfWidth + o.b + space;
        const now = here.distance - o.shore.distance;
        if (Math.abs(now) >= lateral && Math.abs(self.band - o.band) >= lateral) continue;
        const turn = wrap(o.angle - self.angle), gap = Math.abs(turn) * (self.radius + o.radius) / 2;
        const length = m.halfLength + o.a + space, closing = -Math.sign(turn) * (o.spin - self.spin) * (self.radius + o.radius) / 2;
        const soon = closing > 1e-3 ? smoothstep(LANE_LOOKAHEAD, LANE_LOOKAHEAD * .45, Math.max(0, gap - length) / closing) : 0;
        const weight = Math.max(soon, smoothstep(length + 1.5, length, gap)) * o.presence;
        if (weight <= 0) continue;
        // Keep to their sides (see side()) in their lanes (split()).
        const out = side(i, j), key = pairKey(i, j);
        if (!encounters.has(key)) encounters.set(key, a.lane < animals[j].lane ? out : -out);
        ongoing.add(key);
        const lanes = split(i, j, out);
        laneSum += lanes.mine * weight;
        laneTotal += weight;
        laneWeight = Math.max(laneWeight, weight);
        // Too narrow to pass side by side: the one swimming higher rises a little, the other sinks a little.
        const shortfall = lateral - lanes.gap;
        const squeeze = weight * Math.max(smoothstep(0, .35, shortfall), smoothstep(lateral + .5, lateral * .6, Math.abs(now)) * smoothstep(length + .5, length * .8, gap));
        // (by where each is in the water now: how it lives there, marine-bodies.ts, is not its species' usual depth)
        // (as each is drawn: a deep pass included)
        const other = animals[j], higher = above(a, other);
        lift = higher ? Math.max(lift, .16 * squeeze) : Math.min(lift, -.1 * squeeze);
        // Catching up with one it cannot pass here: ease to its pace for a while and pass where the water widens.
        const behind = (o.x - px) * hx + (o.z - pz) * hz > 0 && hx * o.hx + hz * o.hz > .5 && closing > 0;
        const wait = behind && a.passing !== other.lane ? smoothstep(.1, .45, shortfall) * smoothstep(length + 2.5, length + .6, gap) * o.presence : 0;
        if (wait > follow) { follow = wait; followSpeed = o.speed; }
      }
      if (together?.lanes.kind === 'crossing') {
        if (a === together.a) lift = Math.max(lift, .2 * together.strength);
        if (a === together.b) lift = Math.min(lift, -.34 * together.strength);
      }
      if (chase?.prey === a) lift = Math.min(lift, -.52 * chase.dodge);
      if (chase?.hunter === a) lift += (chase.prey ? -.26 + .43 * chase.dodge : -.23) * chase.strength;
      a.lift = part(a, lift);
      a.follow = follow; a.followSpeed = followSpeed; a.busy = laneWeight;
      let target = self.band;
      if (laneTotal > 0) target += (laneSum / laneTotal - target) * laneWeight;
      // Stalled (`watch`): it steers for the deep side of its water, out to the farthest of its lane or in to the nearest, whichever way its
      // water deepens from here.
      if (a.stall === 1) { a.free.sample(px, pz, way); target = way.nx * here.nx + way.nz * here.nz >= 0 ? self.high : self.low; }

      // Its way round the island: along the shore field's line it is on (the coast's shape at its distance offshore), the way it goes round,
      // never turning back, easing into its lane.
      // (at the edge of its clear view, where the shore field's line it would follow runs on out of it, it follows the clear view's edge round
      // instead, the same way round)
      const ovalHere = ovalEdge(a, px, pz), usual = frame(px, pz, ocean.world), atFrame = smoothstep(.95, 1.02, ovalHere);
      let tx = -here.nz * a.direction, tz = here.nx * a.direction;
      if (atFrame > 0) {
        const fx = tx + (towardIn.nz * a.direction - tx) * atFrame, fz = tz + (-towardIn.nx * a.direction - tz) * atFrame, f = Math.hypot(fx, fz) || 1;
        tx = fx / f; tz = fz / f;
      }
      // Out to sea briskly, in toward the island gently, so it settles into an inner lane without overshooting (and never so steeply
      // that it would not go on round).
      // (and out to sea as hard as it can while the bottom lifts it more than its back may stand out of the water: RIDING_OUT)
      // (an open-water animal, that is: a bottom-dweller lives on the bottom and a reef fish in the shallows wherever they are)
      const riding = a.stance.kind === 'open' ? smoothstep(0, RIDING_OUT, a.lo - a.hi - POKE * hullTop(a.hull, a.pitch, a.bank + a.spin)) : 0;
      // Fan out along the same sides the passing planner picked, then bank
      // back toward the usual lanes. Leave tighter turns to avoidance below.
      if (together?.lanes.kind === 'crossing' && (a === together.a || a === together.b)) {
        const pair = together;
        if (!pair.passSide) pair.passSide = side(animals.indexOf(pair.a), animals.indexOf(pair.b));
        target += (a === pair.a ? 1 : -1) * pair.passSide * pair.strength * .48;
      }
      const radial = clamp((target - here.distance) * 1.1 + riding * 1.3, -.7, .6);
      let rx = tx + radial * here.nx, rz = tz + radial * here.nz;
      if (together?.lanes.kind === 'escort' && together.b === a) {
        const lead = together.a, weight = .7 * together.strength;
        rx += (Math.sin(lead.heading) - rx) * weight;
        rz += (Math.cos(lead.heading) - rz) * weight;
      }
      if (m.weave) {
        const w = m.weave * Math.sin(time * TAU / (m.weavePeriod ?? 10) + a.lane * 2.3), c = Math.cos(w), sw = Math.sin(w);
        [rx, rz] = [rx * c + rz * sw, -rx * sw + rz * c];
      }
      // Arriving: straight in from the edge of the view toward its place offshore; then it joins the others.
      if (arrival?.stage === 'entering') {
        const dx = arrival.homeX - a.x, dz = arrival.homeZ - a.z, d = Math.hypot(dx, dz) || 1e-6;
        rx = dx / d * 1.3; rz = dz / d * 1.3;
      } else if (a.group.departure) {
        // Leaving: out to sea, away from the island, swinging out from its way round it, on past the edge of the view.
        rx = tx * .45 + here.nx * 1.3; rz = tz * .45 + here.nz * 1.3;
      } else if (a.hunt?.phase === 'charge') {
        const h = a.hunt, dx = h.aimX - a.x, dz = h.aimZ - a.z, d = Math.hypot(dx, dz) || 1e-6;
        rx = h.committed ? Math.sin(h.line) * 1.6 : dx / d * 1.6; rz = h.committed ? Math.cos(h.line) * 1.6 : dz / d * 1.6;
      } else if (a.hunt?.phase === 'encounter' && a.hunt.attack && school) {
        // It has picked out the school: it swings toward it before the rush.
        const dx = school.state.centerX - a.x, dz = school.state.centerZ - a.z, d = Math.hypot(dx, dz) || 1e-6;
        rx += dx / d * 2; rz += dz / d * 2;
      }

      if (chase?.hunter === a) {
        const dx = chase.aimX - a.x, dz = chase.aimZ - a.z;
        const lead = 2.35 * chase.strength / Math.max(.4, Math.hypot(dx, dz));
        rx += dx * lead; rz += dz * lead;
      } else if (chase?.prey === a) {
        const cut = chase.side * chase.dodge * 1.8;
        rx += chase.hz * cut; rz -= chase.hx * cut;
      }

      // Island and islets: if its course would bring it inside its clearance within a few seconds (coast
      // bends ahead included), turn to run along the coast, harder the sooner that would happen. Swimming
      // parallel to the shore, however close, triggers nothing.
      // Slow turners look further ahead and react sooner. Three points along the way, so a small islet is
      // not jumped over, each weighing in by its own urgency so the response never switches abruptly.
      const reach = m.halfLength * .5 + a.speed * (1.5 + .8 / m.turnRate);
      let threat = 0, nx = 0, nz = 0;
      for (const part of [.35, .7, 1]) {
        const sample = a.field.island(px + hx * reach * part, pz + hz * reach * part, a.allowance);
        const closing = (here.distance - sample.distance) * a.speed / (reach * part);
        if (closing <= 1e-3) continue;
        const urgency = smoothstep(4 + 1 / m.turnRate, 1 + .3 / m.turnRate, (here.distance - self.clear) / closing);
        threat = Math.max(threat, urgency);
        nx += sample.nx * urgency; nz += sample.nz * urgency;
      }
      const normal = Math.hypot(nx, nz) || 1;
      nx /= normal; nz /= normal;
      // Slide along the coast the way it is already heading (straight at the shore, just push away).
      // (the way it goes round the island, so a bend never turns it back; charging the school, the way to the school, so the coast between
      // never turns a charge off round the island away from it)
      const rushing = a.hunt?.phase === 'charge', sx = rushing ? rx : tx, sz = rushing ? rz : tz;
      const slide = clamp((nx * sz - nz * sx) * 4, -1, 1);
      // Held at the frame's bound with the water too shallow for it close inside (an islet's shelf at the edge of the view): it goes on round
      // along the frame, the shallows no longer turning it (it rides over them there: HOLD_GIVE), though the land still does.
      const bound = holdOf(a);
      const held = smoothstep(bound - .04, bound - .005, usual.edge) * smoothstep(m.islandClearance + .3, m.islandClearance + .8, field.shore(px, pz));
      let ix = (nx * 1.2 - nz * slide) * threat * 2 * (1 - held);
      let iz = (nz * 1.2 + nx * slide) * threat * 2 * (1 - held);
      if (here.distance < self.clear + .05) {
        const push = (self.clear + .05 - here.distance) * 8 * (1 - held);
        ix += here.nx * push; iz += here.nz * push;
      }
      // Its clear view: a pull straight in (never along its edge, which would run it along a line that isn't there), growing from
      // CLEAR_VIEW.pull of it ahead of it, firmer at its edge and past it. It goes on round all the same (ONWARD), so it swings round in an oval.
      // (where its clear view gives way for it, from as far out as its lane reaches: `limit`)
      // (and from as far out as its lane is for now, swinging out to pass another)
      const reaches = Math.max(self.limit, self.oval + (target + self.spread - here.distance) * self.toOval);
      const ovalAhead = ovalEdge(a, px + hx * reach, pz + hz * reach), from = Math.max(CLEAR_VIEW.pull, reaches - .02), edgeOut = Math.max(1, reaches + .12);
      // (charging the school it runs its line, and is only turned back at the clear view's edge, as at the frame's before)
      const ahead = rushing ? 0 : smoothstep(from, from + .22, ovalAhead) * 1.2;
      const pull = ahead + smoothstep(edgeOut - .08, edgeOut + .03, ovalHere) * 1.5 + Math.max(0, ovalHere - edgeOut) * 10;
      // (and straight back down or up the view, firm whatever its lane, from where its lane may give way to on to where the haze would take
      // it: `capAt`)
      const off = (pz - clear.cz) / clear.z, band = Math.abs(off), firm = capAt < Infinity ? smoothstep(capAt - CLEAR_VIEW.short, capAt + .03, band) * 1.5 + Math.max(0, band - capAt) * 10 : 0;
      const bx = towardIn.nx * pull, bz = towardIn.nz * pull - Math.sign(off) * firm;

      // Close calls the lanes do not settle (an animal cutting across, a reversal): find when footprints would
      // touch on the current courses and, if that is soon, step sideways. Each yields by the other's share of heft.
      let ax = 0, az = 0, brake = 0;
      for (let j = 0; j < snapshot.length; j++) {
        const o = snapshot[j];
        if (j === i || o.presence < .01) continue;
        const qx = o.x - px, qz = o.z - pz, distance = Math.hypot(qx, qz) || 1e-6;
        const vx = o.vx - self.vx, vz = o.vz - self.vz, vv = vx * vx + vz * vz;
        if (distance > m.halfLength + o.a + m.personalSpace + Math.sqrt(vv) * LOOKAHEAD) continue;
        const closestAt = vv > 1e-8 ? clamp(-(qx * vx + qz * vz) / vv, 0, LOOKAHEAD) : 0;
        const cx = qx + vx * closestAt, cz = qz + vz * closestAt, closest = Math.hypot(cx, cz);
        const ux = closest > 1e-3 ? cx / closest : qx / distance, uz = closest > 1e-3 ? cz / closest : qz / distance;
        const room = reachToward(m.halfLength, m.halfWidth, hx, hz, ux, uz) + reachToward(o.a, o.b, o.hx, o.hz, ux, uz) + m.personalSpace;
        // How close the pass will be and how soon, as one smooth measure.
        const urgency = smoothstep(room * 1.25, room * .75, closest) * (1 - closestAt / LOOKAHEAD) ** 2;
        if (urgency <= 0) continue;
        const share = o.presence * o.heft / (o.presence * o.heft + self.presence * self.heft);
        // It watches what is ahead of it; something catching up from behind matters less.
        const front = (qx * hx + qz * hz) / distance;
        const attention = .35 + .65 * smoothstep(-.6, .2, front);
        // Sideways relative to its own heading, toward the side of the pair it keeps (out to sea or in toward
        // the island, as the lanes above), leaning away from where the other will be.
        const out = side(i, j, true);
        let sx = here.nx * out - ux * .35, sz = here.nz * out - uz * .35;
        const forward = sx * hx + sz * hz;
        sx -= forward * hx; sz -= forward * hz;
        const norm = Math.hypot(sx, sz) || 1;
        const push = urgency * share * attention * 1.6;
        ax += sx / norm * push; az += sz / norm * push;
        if (distance < room) {
          // Already too close: ease apart directly (never backward).
          const closeness = 1 - distance / room;
          let ex = -qx / distance, ez = -qz / distance;
          const back = ex * hx + ez * hz;
          if (back < 0) { ex -= back * hx; ez -= back * hz; }
          ax += ex * closeness * share * 2; az += ez * closeness * share * 2;
        }
        if (front > .3) brake = Math.max(brake, urgency * share * attention);
      }
      ax *= m.avoidance; az *= m.avoidance;
      const avoidLength = Math.hypot(ax, az);
      if (avoidLength > 1.8) { ax *= 1.8 / avoidLength; az *= 1.8 / avoidLength; }
      a.brake = clamp(brake * m.avoidance, 0, 1);

      // On its way in from outside the view, or out past it, the frame doesn't turn it back.
      const inward = arrival?.stage === 'entering' || a.group.departure ? 0 : 1;
      let wx = rx + ix + ax + bx * inward, wz = rz + iz + az + bz * inward;
      // Pressed against the edge of the water it fits in (where every step into it is taken back: leaveShallows), what of its way points
      // into that edge is taken out, and so is what of its way on round does: it slides along the edge. Heading on into it, it would beat
      // its tail in place against nothing it can be seen to meet (`WALL_SLIDE`). (not on its way in or out of the scene, or leaping)
      const wall = settled(a) && !a.leap ? smoothstep(WALL_SLIDE, WALL_SLIDE * .15, a.free(px, pz)) : 0;
      const r = self.radius || 1;
      let ox = tx, oz = tz, ux = -pz / r * a.direction, uz = px / r * a.direction;
      if (wall > 0) {
        a.free.sample(px, pz, way);
        const into = wx * way.nx + wz * way.nz;
        if (into < 0) { wx -= into * way.nx * wall; wz -= into * way.nz * wall; }
        slideAlong(tx, tz, way, wall); ox = slid.x; oz = slid.z;
        slideAlong(ux, uz, way, wall); ux = slid.x; uz = slid.z;
      }
      // Whatever it makes room for, it goes on round the island, never back the way it came: in or out, over or under, but on.
      // (not on its way in or out of the scene, charging the school, or lining up a leap, which have their own ways)
      // (onward is along the shore field's line it is on, which goes round the island, out round an islet's shelf as it does)
      if (settled(a) && !a.leap && (!a.hunt || a.hunt.phase === 'normal' || a.hunt.phase === 'exit' || (a.hunt.phase === 'encounter' && !a.hunt.attack))) {
        const on = wx * ox + wz * oz, least = (ONWARD + (.75 - ONWARD) * held) * Math.hypot(wx, wz);
        if (on < least) { wx += (least - on) * ox; wz += (least - on) * oz; }
        // (and on round the island's middle a little, so where the line it follows turns back on itself, into a bay between an islet's
        // shelf and the island's, it cuts across rather than going back the way it came)
        const round = wx * ux + wz * uz, little = ONWARD_ROUND * Math.hypot(wx, wz);
        if (round < little) { wx += (little - round) * ux; wz += (little - round) * uz; }
      }
      // When a diver singles out a swimmer the neighbours turn a little early,
      // leaving water along the approach. Ordinary shore and frame forces still apply.
      const star = request?.animal ?? (moving?.invited ? moving : undefined);
      if (star && star.group !== a.group && settled(a) && !a.leap && !a.move && !rushing) {
        const h = star.leap?.heading ?? star.heading;
        const dx = px - star.x - Math.sin(h) * .9, dz = pz - star.z - star.shift - Math.cos(h) * .9;
        const distance = Math.hypot(dx, dz) || .01;
        const radius = star.base.halfLength + m.halfLength + 1.6;
        const push = 3.1 * smoothstep(radius + 1, radius * .6, distance) / distance;
        wx += dx * push; wz += dz * push;
      }
      // How far to turn. A half turn (a reversal, or anything close to one) keeps to the side with more
      // room while the new course is still nearly behind, so an animal never hesitates between left and
      // right; once the course swings well round to the other side, it takes the short way after all.
      let change = wx * wx + wz * wz > 1e-8 ? wrap(Math.atan2(wx, wz) - a.heading) : 0;
      // Lining up for a leap: the heading it was judged along (the leap checks its room again before it commits).
      if (request?.animal === a && request.heading !== undefined && a.brake < .75 && wall === 0)
        change = wrap(change + .8 * wrap(request.heading - a.heading - change));
      if (a.leap?.stage === 'build') change = wrap(a.leap.heading - a.heading);
      if (!a.halfTurn && Math.abs(change) > 2.6) a.halfTurn = halfTurnSide(a);
      // Midway, if its turning circle now runs into the island or the frame and the other side is clear, switch.
      if (a.halfTurn && turnRoom(a, a.halfTurn) < -.3 && turnRoom(a, -a.halfTurn) > turnRoom(a, a.halfTurn) + .5) a.halfTurn = -a.halfTurn;
      if (a.halfTurn && Math.sign(change) !== a.halfTurn) {
        if (Math.abs(change) > 2) change += a.halfTurn * TAU;
        else a.halfTurn = 0;
      }
      if (Math.abs(change) < 1.2) a.halfTurn = 0;
      // Blend toward the new desire rather than jumping to it, so competing influences never flicker.
      a.want += (change - a.want) * ease(2, STEP);
      a.steering.roam = [rx, rz]; a.steering.island = [ix, iz]; a.steering.animals = [ax, az]; a.steering.frame = [bx, bz];
      a.steering.band = self.band; a.steering.lane = target; a.steering.low = self.low; a.steering.high = self.high; a.steering.gives = self.gives;
    });
    for (const key of encounters.keys()) if (!ongoing.has(key)) encounters.delete(key);
  }

  /** How many stalled animals the watchdog has freed (`watch`): steered for deeper water, and turned about. */
  const unstuck = { pushes: 0, flips: 0 };
  /**
   * After its step (from where it was, `fromX, fromZ`): how it is really getting on, and the stall watchdog (STALL) for a species' own
   * animal (`lead`: its followers keep their places by it). Its velocity and the pace it swam at are smoothed over STALL.window seconds, so
   * swimming back and forth in one place, or into the edge of its water and taken back, counts for as little as swimming nowhere.
   */
  function watch(a: Animal, fromX: number, fromZ: number, lead: boolean) {
    const k = ease(1 / STALL.window, STEP), vx = (a.x - fromX) / STEP, vz = (a.z - fromZ) / STEP;
    a.vx += (vx - a.vx) * k; a.vz += (vz - a.vz) * k; a.swum += (a.speed - a.swum) * k;
    a.travel += (Math.sqrt(vx * vx + vz * vz) - a.travel) * ease(TRAVEL_EASE, STEP);
    a.thrust = clamp((a.target - a.speed) / a.base.cruise, -1, 2); a.intent = clamp(a.move?.act?.turns ? a.turn / a.m.turnEase : a.want, -.8, .8);
    if (!lead) return;
    // (only swimming about as usual: not on its way in or out of the scene, leaping, making a special move, or after the school)
    const usual = settled(a) && !a.leap && !a.move && (!a.hunt || a.hunt.phase === 'normal');
    let stalled = usual && a.swum > STALL.pace * a.base.cruise && a.vx * a.vx + a.vz * a.vz < STALL.ratio * STALL.ratio * a.swum * a.swum;
    a.path += a.speed * STEP;
    if (time - a.anchorAt >= STALL.long) {
      stalled ||= usual && a.path > STALL.pace * a.base.cruise * STALL.long && Math.hypot(a.x - a.anchorX, a.z - a.anchorZ) < STALL.ratio * a.path;
      a.anchorX = a.x; a.anchorZ = a.z; a.anchorAt = time; a.path = 0;
    }
    if (!a.stall) {
      if (!stalled) return;
      a.stall = 1; a.stallSince = time; a.stallX = a.x; a.stallZ = a.z; unstuck.pushes++;
      perfReport.count('animals unstuck: steered for deeper water');
    } else if (time - a.stallSince >= STALL.push && (a.stall === 1 || !a.halfTurn)) {
      // (stalled still: it has got less than that share of the way since, over the whole of its push, back and forth or not; or it is not yet
      // getting half as much again of the way it swims as when it stalled)
      if (a.stall === 1 && (Math.hypot(a.x - a.stallX, a.z - a.stallZ) < STALL.ratio * a.swum * STALL.push || a.vx * a.vx + a.vz * a.vz < (1.5 * STALL.ratio * a.swum) ** 2)) {
        turnAbout(a);
        a.stall = 2; a.stallSince = time; unstuck.flips++;
        perfReport.count('animals unstuck: turned about');
      } else a.stall = 0;
    }
  }
  /**
   * A group turns about: from now on it goes round the island the other way, its leader swinging round in a half turn to the side with more
   * room (rate-limited like any turn, so it reads as a smooth U-turn), its followers with it. What the watchdog does with an animal that has
   * stalled; a scene may ask for it too (`turnAbout` on the motion).
   */
  function turnAbout(a: Animal) {
    const g = a.group, head = g.members[0];
    for (const o of g.members) o.direction = -o.direction;
    head.halfTurn = halfTurnSide(head);
    // (its smoothed velocity starts over: it is a new way round, and not stalled)
    for (const o of g.members) { o.vx = Math.sin(o.heading) * o.speed; o.vz = Math.cos(o.heading) * o.speed; o.swum = o.speed; }
  }

  // Key by the actual swimmer, not its lane. A later arrival can reuse the same lane.
  const lastEncounter = new WeakMap<object, number>();
  // One diver, one invitation. Moving on cancels the search, never a flight in progress.
  type Notice = (action: Encounter) => void;
  type Request = { animal: Animal; id: MoveId; until: number; next: number; heading?: number; notify?: Notice };
  let request: Request | undefined;
  const displays = new Map<string, MoveId>();
  const displayKey = (a: Animal) => a.speciesId ?? a.model;
  const rememberDisplay = (a: Animal, id: MoveId) => displays.set(displayKey(a), id);
  function stopRunUp(a: Animal) {
    for (const o of a.group.members) {
      o.bout = null;
      if (o.leap?.stage === 'build' && !o.leap.locked) {
        o.leap.stage = 'settle'; o.leap.since = 0;
        o.leap.offset = o.y - breathHeight(o);
      }
    }
  }
  function cancelEncounter() {
    if (request) {
      const a = request.animal;
      a.cueAt = undefined;
      // Wind an interrupted rise back down from its current height, without a delayed blow.
      if (a.surfaceAt !== undefined && a.m.breathe) {
        const { rise, hold } = a.m.breathe, elapsed = time - a.surfaceAt;
        a.surfaceAt = time - (2 * rise + hold - Math.min(rise, elapsed));
      }
      if (a.riseForTap) a.riseForTap.end = time;
      request = undefined;
    }
    if (moving?.invited) {
      moving.invited.notify = undefined;
      // After the last clearance check a jump must land. Until then the
      // swimmer can level out exactly as it does for an obstructed approach.
      if (!moving.invited.launched && moving.leap?.stage === 'build' && !moving.leap.locked) {
        stopRunUp(moving);
        if (moving.riseForTap) moving.riseForTap.end = time;
      }
    }
  }
  // Bound either screen axis by the body, the exit-to-landing distance and
  // the projected height above the water (camera slope < .5), plus spray.
  function projectedSpan(a: Animal, flight?: BreachConfig, act?: Act) {
    const body = 2 * Math.max(a.base.halfWidth, a.base.halfLength);
    return body + (flight ? flight.length + flight.apex : act ? act.room.up + profileOf(act).tallest * 2 * a.base.halfLength : 0) + .35;
  }
  function actionSpan(lane: number) {
    const a = byLane.get(lane);
    return a && projectedSpan(a, a.leap?.config, a.move?.act ?? undefined);
  }
  function framing(lane: number) {
    const a = byLane.get(lane);
    if (!a || (request?.animal !== a && !a.invited)) return null;
    return a.leap ?? true;
  }

  function compactResponse(a: Animal, notify?: Notice): Encounter {
    const canRise = !below(diveOf(a, time)) && !below(diveOf(a, time + 4)) && !a.hold;
    let action: Encounter;
    if (a.model === 'great-white-shark') {
      action = canRise && a.hi - a.lo > .25 ? 'fin' : 'dash';
      a.dashAt = time;
    } else if (a.model === 'reef-manta' || a.model === 'oceanic-manta') {
      action = 'feeding';
      a.displayAt = time;
    } else {
      action = a.model === 'humpback-whale' ? 'arch' : a.model === 'orca' ? 'glide' : 'pod';
      for (const o of a.group.members) {
        const b = o.m.breathe;
        if (b && canRise && (!o.leap || o.leap.stage === 'settle') && !o.breath && o.surfaceAt === undefined && !below(diveOf(o, time)) &&
          !below(diveOf(o, time + 2 * b.rise + b.hold))) o.surfaceAt = time;
      }
    }
    a.gesture = { action, at: time };
    lastEncounter.set(a, time);
    notify?.(action);
    return action;
  }

  /** The move asked for is under way. */
  function begun(r: Request): Encounter {
    const a = r.animal, move = a.move!;
    if (a.riseForTap) a.riseForTap.end = time + (move.act?.duration ?? (a.leap ? breachDuration(a.leap.config) * (1 + (a.bout?.left ?? 0)) : 0)) + 1;
    request = undefined;
    lastEncounter.set(a, time);
    a.invited = { notify: r.notify, launched: !!move.act };
    a.moveCount++;
    if (move.act) {
      rememberDisplay(a, r.id);
      r.notify?.(r.id);
    }
    return r.id;
  }
  function prepare(r: Request): Encounter | null {
    const a = r.animal;
    if (!settled(a) || a.group.members.some(o => o.leap || o.move || o.bout) ||
        (a.hunt && a.hunt.phase !== 'normal') || diveOf(a, time).opacity < .5) {
      cancelEncounter();
      return null;
    }
    if (allowed(r.id) && a.sunk < .01) tryMove(a, r.id, true);
    if (a.move) return begun(r);
    if (time >= r.until - 1e-6) {
      // No clear water for that one: one of its acts, as much of it as fits here, before a sign of it only.
      for (const id of [r.id, ...SIGNATURES[a.model]!]) {
        if (!(id in ACTS) || !allowed(id)) continue;
        tryMove(a, id, true, true);
        if (a.move) { r.id = id; return begun(r); }
      }
      if (a.riseForTap) a.riseForTap.end = time + 4;
      request = undefined;
      return compactResponse(a, r.notify);
    }
    // Bias the ordinary steering toward deeper, clear water. Keep collision avoidance
    // and terrain constraints in charge. Search at most four times per second.
    r.next = time + .25;
    let best = -Infinity;
    for (const turn of [0, -.45, .45, -.9, .9]) {
      const h = a.heading + turn, reach = a.base.cruise * 4;
      const x = a.x + Math.sin(h) * reach, z = a.z + Math.cos(h) * reach;
      if (frame(x, z + a.shift, a.world).edge > 1.02 || a.free(x, z + a.shift) <= 0) continue;
      let space = 5;
      for (const o of everyone) {
        if (o.group === a.group || presence(o) < .1) continue;
        const dx = o.x + Math.sin(o.heading) * o.speed * 2 - x, dz = o.z + Math.cos(o.heading) * o.speed * 2 - z;
        space = Math.min(space, Math.hypot(dx, dz) - o.base.halfWidth);
      }
      const clearance = Math.min(3, a.field.island(x, z + a.shift, a.allowance).distance);
      const score = -seabed.floor(x, z) + space * 1.7 + .7 * clearance - .18 * Math.abs(turn);
      if (score > best) { best = score; r.heading = h; }
    }
    return null;
  }

  function invite(a: Animal, moves: readonly MoveId[], notify?: Notice): Encounter | null {
    const previous = displays.get(displayKey(a));
    a.cueAt = time;
    lastEncounter.set(a, time);
    if (previous === 'great-white-breach') {
      displays.delete(displayKey(a));
      return compactResponse(a, notify);
    }
    const id = previous ? moves[(moves.indexOf(previous) + 1) % moves.length] : moves[0];
    const surface = id === 'spy-hop' || id === 'tail-slap' || id === 'pec-slap';
    if (!surface && !a.now.sound) a.riseForTap = { start: time, end: time + PREPARE_SECONDS + 15 };
    if (surface && !a.breath && !below(diveOf(a, time)) && !below(diveOf(a, time + 4))) a.surfaceAt = time;
    // (about to go deep, it has no time to look for clear water: now, as much as fits)
    request = { animal: a, id, until: below(diveOf(a, time + PREPARE_SECONDS)) ? time : time + PREPARE_SECONDS, next: time, notify };
    return prepare(request);
  }

  function encounter(lane: number | 'school', notify?: Notice): Encounter | null {
    const head = lane === 'school' ? undefined : byLane.get(lane);
    if (head) hunts?.cancel(head);
    if (together && (head === together.a || head === together.b)) together = null;
    const subject = lane === 'school' ? school : head ?? reef?.get(lane);
    if ((request && request.animal !== head) || (moving?.invited && moving !== head)) cancelEncounter();
    if (!subject || time - (lastEncounter.get(subject) ?? -Infinity) < ENCOUNTER_COOLDOWN) return null;
    const action = lane === 'school' ? (school?.scatter() ? 'scatter' : null)
      : head ? respond(head, notify) : reef?.encounter(lane) ?? null;
    if (action) lastEncounter.set(subject, time);
    return action;
  }
  function respond(a: Animal, notify?: Notice): Encounter | null {
    if (a.index !== 0 || !settled(a) || a.surfaceAt !== undefined || a.spin !== 0 || diveOf(a, time).opacity < .5 ||
      (a.hunt && a.hunt.phase !== 'normal') || a.group.members.some((o) => o.move || o.leap || o.bout)) return null;
    const signature = SIGNATURES[a.model];
    if (signature) return invite(a, signature, notify);
    // Its species' own move, one after another where it has several, now: as much of it as there is room for (tryMove). Never leave an action
    // queued after the diver moves on.
    const moves = SPECIAL_MOVES[a.model] ?? [];
    for (let k = 0; k < moves.length; k++) {
      const id = moves[(a.moveCount + k) % moves.length];
      if (!allowed(id)) continue;
      tryMove(a, id, true, true);
      if (a.move) { a.moveCount++; return id; }
    }
    // (another animal's leap under way: a sea lion rolls, a breather comes up; anyone else swims on)
    const breath = a.m.breathe, up = !below(diveOf(a, time)), roll = a.base.barrel;
    if (roll && a.model === 'california-sea-lion' && up && !a.breath && !below(diveOf(a, time + roll.time)) &&
      (time + a.lane * 3.7) % roll.every < roll.every - roll.time && roomToRoll(a)) {
      a.rollAt = time;
      return 'roll';
    }
    if (breath && !breath.float && !roll && up && a.breath === 0 && !a.leap &&
      !below(diveOf(a, time + breath.rise)) && !below(diveOf(a, time + 2 * breath.rise + breath.hold))) { a.surfaceAt = time; return 'breathe'; }
    return null;
  }

  /** Move every species' animal one fixed step toward its desired direction. */
  function advance() {
    time += STEP;
    if (request && (time >= request.next || time >= request.until - 1e-6)) prepare(request);
    for (const a of animals) {
      if (a.group.arrival?.stage === 'offstage') { remember(a); continue; }
      if (a.riseForTap && time > a.riseForTap.end + 3) a.riseForTap = undefined;
      const m = a.m, phase = a.lane * 1.71, hunt = a.hunt?.phase;
      const chase = hunts?.current();
      const pursuing = chase?.hunter === a, evading = chase?.prey === a;
      if (!pursuing && !evading && a.surfaceAt === undefined && request?.animal !== a && !a.invited && !a.gesture) considerLeap(a);
      if (a.leap) progressLeap(a);
      if (!pursuing && !evading && a.surfaceAt === undefined && request?.animal !== a && !a.gesture) considerMove(a);
      if (a.move?.act) progressMove(a);
      else if (a.move) a.move.since += STEP;
      remember(a);
      // Turn toward the desired heading: rate-limited and damped, so turns build and settle without overshoot.
      // A charge turns a little more sharply, never like a missile. A leap holds its heading.
      const star = request?.animal ?? (moving?.invited && moving.leap?.stage === 'build' ? moving : undefined);
      const yielding = star && star !== a && !a.leap && !a.move && settled(a) && (!hunt || hunt === 'normal')
        ? smoothstep(5, 2, Math.hypot(star.x - a.x, star.z - a.z)) : 0;
      const agility = evading ? 1 + 1.25 * chase.dodge : pursuing ? 1 + .45 * chase.strength
        : hunt === 'charge' ? GREAT_WHITE_HUNT.chargeTurn : a.leap?.stage === 'build' ? (a.invited ? 3.2 : LINE_UP)
        : request?.animal === a ? 2.2 : 1 + yielding;
      const turnRate = m.turnRate * agility, turnEase = m.turnEase * agility;
      const lock = leapLock(a), wanted = clamp(a.want * turnEase, -turnRate, turnRate) * (1 - lock) * underWay(a);
      const made = actTurn(a);
      if (made !== null) a.turn = made / STEP;
      else a.turn += (wanted - a.turn) * ease(turnEase * 3.2 + 10 * lock, STEP);
      a.heading = wrap(a.heading + a.turn * STEP);
      if (made === null) a.want -= a.turn * STEP;
      // Cruise with slow changes of pace and, for some, rare surges; ease off in tight turns and when making room.
      const surge = m.surge * Math.max(0, Math.sin(time * TAU / 23 + phase)) ** 8;
      const cruise = m.cruise * (1 + m.swing * Math.sin(time * TAU / m.swingPeriod + phase) + .08 * Math.sin(time * .071 + phase)) * (1 + surge);
      // A big course change ahead slows it, which tightens the turn (as animals do).
      const paced = cruise + (Math.min(cruise, Math.max(cruise * .5, a.followSpeed)) - cruise) * a.follow;
      const turning = Math.max(.15 * Math.abs(a.turn) / m.turnRate, .3 * smoothstep(.4, 1.6, Math.abs(a.want)));
      // Keeping its place in the cast round the island (SPACING) eases it off, or on, but never past the top of its own cruising pace.
      const usual = paced * (1 - .3 * a.brake) * (1 - turning), spaced = usual * (1 + (a.spacing > 0 ? SPACING.faster : SPACING.slower) * a.spacing);
      let target = a.spacing > 0 ? Math.max(usual, Math.min(spaced, m.cruise * (1 + m.swing + .08) * (1 + m.surge))) : spaced, response = 1.2;
      if (together?.lanes.kind === 'escort' && together.b === a) {
        const lead = together.a;
        const behind = (lead.x - a.x) * Math.sin(lead.heading) + (lead.z - a.z) * Math.cos(lead.heading);
        const pace = clamp(lead.speed + .3 * (behind - .25), .5 * m.cruise, 1.25 * m.cruise);
        target += (pace * (1 - turning) - target) * together.strength * (1 - a.brake) * (1 - a.follow);
      } else if (together?.lanes.kind === 'crossing' && together.b === a) {
        target *= 1 - .25 * together.strength;
      }
      if (pursuing || evading) {
        const burst = evading ? 1.45 * chase.dodge : chase.strength * (chase.kind === 'dash' ? 1.32 : chase.kind === 'herd' ? .83 : 1.06);
        target += m.cruise * burst * (1 - a.brake) * (1 - a.follow) * (1 - turning);
        response = 2.4;
      }
      // A charge lines up on the school first, then accelerates hard; afterwards it slows back to its cruise gradually.
      if (hunt === 'charge') { target = m.cruise * (1 + (GREAT_WHITE_HUNT.chargeSpeed - 1) * smoothstep(.7, .25, Math.abs(a.want))); response = 1.6; }
      else if (hunt === 'exit') response = .45;
      // Arriving: the species' own entrance (ARRIVAL_PACE), easing to its cruise as it nears its place.
      else if (a.group.arrival?.stage === 'entering') {
        const A = a.group.arrival, near = smoothstep(.8, 2.5, Math.hypot(A.homeX - a.x, A.homeZ - a.z));
        const unseen = unseenAt(a.x, a.z, a.shift, m.halfLength, SWIM_LEVEL + a.y, A.aspect);
        target *= (1 + ((ARRIVAL_PACE[a.model] ?? 1) - 1) * near) * (unseen ? UNSEEN_PACE : 1);
      } else if (a.group.departure) {
        // Leaving: its entrance's pace, and quicker once nothing of it is seen.
        target *= (ARRIVAL_PACE[a.model] ?? 1) * (outOfView(a, a.group.departure.aspect) ? UNSEEN_PACE : 1);
      }
      // A pause (Movement.pause): it slows to hang in the water, then dashes off.
      const pause = pausing(a);
      if (pause.slow > 0 || pause.dash > 0) {
        target *= (1 - (1 - m.pause!.slow) * pause.slow) * (1 + (m.pause!.burst - 1) * pause.dash);
        response = pause.dash > .05 ? 2.8 : 1.4;
      }
      if (request?.animal === a) {
        const age = PREPARE_SECONDS - (request.until - time);
        target *= 1 + 1.15 * smoothstep(0, 1, age) * (1 - a.brake);
      } else if (yielding && star) {
        // Leave a gap by slowing before crossing the approach, or swimming
        // through it promptly if already on the way out.
        const away = (a.x - star.x) * Math.sin(a.heading) + (a.z - star.z) * Math.cos(a.heading);
        target *= 1 + yielding * (1.45 * smoothstep(-.6, .6, away) - .7);
      }
      // Floating on its back it only drifts.
      target *= 1 - .85 * floating(a);
      // A special move sets its own pace (a share of its cruise), easing in and out with it.
      if (a.move?.act) { target = m.cruise * a.acting.speed; response = a.move.act.response; }
      // Sounding out, down past a deep pass, it slows (SOUNDING.slow), and so comes back up near where it went down.
      if (a.now.sound) target += (SOUNDING.slow * m.cruise - target) * smoothstep(PASS.depth, PASS.depth + .2, a.now.depth);
      const leaping = leapSpeed(a);
      // A big body gathers and sheds its pace slowly: past a half length of .8 (a dolphin's), its changes of pace take as much longer as it
      // is longer, and a whale never lurches. (not a surge past the top of its cruising pace, nor while it hunts or pauses, which keep
      // their own)
      if (response === 1.2 && !hunt && target <= m.cruise * (1 + m.swing + .08)) response /= Math.max(1, m.halfLength / .8);
      a.speed = leaping ?? a.speed + (target - a.speed) * ease(response, STEP);
      const fromX = a.x, fromZ = a.z;
      a.x += Math.sin(a.heading) * a.speed * STEP;
      a.z += Math.cos(a.heading) * a.speed * STEP;
      actShift(a);
      leaveLand(a);
      leaveShallows(a, fromX, fromZ);
      capStep(a, fromX, fromZ);
      a.target = target;
      watch(a, fromX, fromZ, true);
      // Gentle vertical drift around its place in the water over the bottom (swimHeight); an air-breather
      // rises from there to just below the surface for a breath, or now and then leaps (heights here are
      // above the swimming level, see ocean-depth.ts).
      const liningUp = request?.animal === a && request.id === 'somersault';
      const level = swimHeight(a, liningUp ? 0 : m.bob * Math.sin(time * TAU / m.bobPeriod + a.lane * 1.7) + a.lift);
      settleHeight(a, rise(a, liningUp ? clamp(level, a.lo, Math.max(a.lo, a.hi - .24)) : level));
      if (m.breathe) ring(a);
      roll(a);
    }
  }

  /**
   * One step of a follower. It keeps a loose place beside and behind its leader (wandering a little,
   * now and then trading places with another member, the one dropping back passing beneath), and
   * steers for a point just ahead of that place, so on its place it swims alongside. It keeps its own
   * clearance from the island, islets and frame, and room from its group and other animals at its
   * depth; the leader steers for the group as a whole. A place against the island moves out to the
   * follower's clearance, and the group then swings its places to the open side.
   */
  function follow(a: Animal) {
    const head = a.group.members[0], style = a.group.style!, m = a.m, place = a.place!;
    if (a.group.arrival?.stage === 'offstage') { remember(a); return; }
    // On its way in, or out with its group, the frame doesn't hold it.
    const entering = a.group.arrival?.stage === 'entering' || !!a.group.departure;
    if (a.bout && !a.leap && time >= a.bout.next) joinBout(a);
    considerLeap(a);
    if (a.leap) progressLeap(a);
    if (a.move?.act) progressMove(a);
    remember(a);
    place.since += STEP;
    const k = smoothstep(0, style.swapTime, place.since);
    const across = place.from[0] + (place.to[0] - place.from[0]) * k + style.wander * Math.sin(time * TAU / style.wanderPeriod + a.lane * 1.9);
    const behind = place.from[1] + (place.to[1] - place.from[1]) * k + style.wander * .7 * Math.sin(time * TAU / (style.wanderPeriod * 1.37) + a.lane * 2.7);
    const lx = Math.sin(head.heading), lz = Math.cos(head.heading);
    let px = head.x + lz * across - lx * behind, pz = head.z - lx * across - lz * behind;
    const spot = a.field.island(px, pz + a.shift, a.allowance);
    if (spot.distance < m.islandClearance + .1) {
      if (spot.distance < m.islandClearance - .15) a.group.blocked = true;
      px += spot.nx * (m.islandClearance + .1 - spot.distance); pz += spot.nz * (m.islandClearance + .1 - spot.distance);
    }
    const inView = frame(px, pz + a.shift, a.world);
    if (inView.edge > .94 && !entering) { px += inView.nx * (inView.edge - .94) * a.world.z; pz += inView.nz * (inView.edge - .94) * a.world.z; }
    a.slotX = px; a.slotZ = pz;
    // Swim the leader's course, turning in toward the place's side the farther off it is (so the group
    // turns together), and catch up with it or drop back to it by pace. Lining up for a leap, its own heading.
    const side = (px - a.x) * lz - (pz - a.z) * lx, forward = (px - a.x) * lx + (pz - a.z) * lz;
    const course = a.leap?.stage === 'build' ? a.leap.heading : head.heading + (head.leap ? 0 : clamp(Math.atan2(side, 1.2), -.8, .8));
    // Fallen well away from its place (squeezed out by another animal, or after a leap), it heads straight back.
    const strayed = a.leap ? 0 : smoothstep(1.5, 3, Math.hypot(px - a.x, pz - a.z)), homing = Math.atan2(px - a.x, pz - a.z);
    let rx = Math.sin(course) * (1 - strayed) + Math.sin(homing) * strayed, rz = Math.cos(course) * (1 - strayed) + Math.cos(homing) * strayed;
    const toward = Math.hypot(rx, rz) || 1;
    rx /= toward; rz /= toward;
    // Room from the others at its depth (one passing beneath or above is left be), its own group
    // closest: it sidesteps (never turning back for it) and eases off behind one just ahead. Crowding
    // a member ahead of it in the group (its leader, or a follower before it), or a bigger animal, it
    // slips beneath.
    const hx = Math.sin(a.heading), hz = Math.cos(a.heading);
    let ax = 0, az = 0, wait = 0, under = 0, over = 0, sink = 0;
    for (const o of everyone) {
      // Only animals whose footprints could come within the room it keeps (0.6 at most) are measured.
      const qx = o.x - a.x, qz = o.z - a.z, near = m.halfLength + o.base.halfLength + .6;
      if (o === a || qx * qx + qz * qz > near * near) continue;
      const gap = footprintGap(a.base, a.heading, o.base, o.heading, qx, qz);
      if (o.group === a.group ? o.index < a.index : o.base.halfLength >= a.base.halfLength) {
        const coming = smoothstep(.2, -.1, gap);
        if (o.group === a.group) under = Math.max(under, coming);
        else {
          // Another's: it passes over it if it is the higher, beneath it if the lower, by the depth between them as they are in the water
          // now (a body's stance, marine-bodies.ts, is not its species' usual depth), and no more.
          // (well before they meet: it changes its depth slowly)
          const apart = a.worldY - o.worldY, ahead = smoothstep(FOLLOWER_SEE, .1, gap);
          if (apart >= 0) over = Math.max(over, ahead * Math.max(0, FOLLOWER_CLEAR - apart)); else sink = Math.max(sink, ahead * Math.max(0, FOLLOWER_CLEAR + apart));
        }
      }
      const apart = Math.abs(o.worldY - a.worldY);
      if (apart > .3) continue;
      // Its own group swims close, flank to flank: only nearly touching counts, and gently, so two side by side never shove each other back
      // and forth. Each push fades out with the depth between them (not cut off at once) and leans by how far to one side the other is.
      const push = (o.group === a.group ? smoothstep(.3, -.1, gap) * .6 : smoothstep(m.personalSpace + .3, m.personalSpace - .05, gap)) * smoothstep(.3, .14, apart);
      if (push <= 0) continue;
      const sideways = -clamp((qx * hz - qz * hx) / Math.max(.05, m.halfWidth + o.base.halfWidth), -1, 1);
      ax += hz * sideways * push; az -= hx * sideways * push;
      if (qx * hx + qz * hz > 0) wait = Math.max(wait, push);
    }
    // Room bends its path, never turns it away from its group: slipping beneath and easing off do the rest.
    const pushed = Math.hypot(ax, az);
    if (pushed > .75) { ax *= .75 / pushed; az *= .75 / pushed; }
    // Island and islets, looking a little ahead, and the frame.
    const shores = a.field, here = shores.island(a.x, a.z + a.shift, a.allowance), look = m.halfLength * .5 + a.speed * 1.5;
    const ahead = shores.island(a.x + hx * look, a.z + a.shift + hz * look, a.allowance);
    let ix = 0, iz = 0;
    // (its place is kept that far off already: only straying in from it pushes)
    if (ahead.distance < m.islandClearance) { const push = (m.islandClearance - ahead.distance) * 3; ix += ahead.nx * push; iz += ahead.nz * push; }
    if (here.distance < m.islandClearance + .05) { const push = (m.islandClearance + .05 - here.distance) * 8; ix += here.nx * push; iz += here.nz * push; }
    // The frame: before reaching it, turn back in toward the group (not along the edge, as a leader does), and back in if past it.
    const reach = m.halfLength * .5 + a.speed * (1.5 + .8 / m.turnRate);
    const edgeHere = frame(a.x, a.z + a.shift, a.world), edgeAhead = frame(a.x + hx * reach, a.z + a.shift + hz * reach, a.world);
    const inward = entering ? 0 : smoothstep(.93, 1.02, edgeAhead.edge) * 2 + smoothstep(.97, 1.02, edgeHere.edge) * 2 + Math.max(0, edgeHere.edge - 1) * 10;
    const bx = edgeAhead.nx * inward, bz = edgeAhead.nz * inward;
    const wx = rx + ax + ix + bx, wz = rz + az + iz + bz;
    // (lining up for a leap it holds the line that was judged clear, as a leader does: bent off it by the frame, it came down on its leader)
    const lining = a.leap?.stage === 'build' ? a.leap.heading : wx * wx + wz * wz > 1e-8 ? Math.atan2(wx, wz) : a.heading;
    a.want += (wrap(lining - a.heading) - a.want) * ease(2, STEP);
    // It turns as its leader turns, plus what it takes to hold its course, a little nimbler than the species
    // usually is; a leap holds its heading.
    const nimble = a.leap?.stage === 'build' ? LINE_UP : 1.3, lock = leapLock(a), turnRate = m.turnRate * nimble, turnEase = m.turnEase * nimble;
    const withLeader = a.leap ? 0 : head.turn;
    const made = actTurn(a);
    if (made !== null) a.turn = made / STEP;
    else a.turn += (clamp(a.want * turnEase + withLeader, -turnRate, turnRate) * (1 - lock) * underWay(a) - a.turn) * ease(turnEase * 3.2 + 10 * lock, STEP);
    a.heading = wrap(a.heading + a.turn * STEP);
    if (made === null) a.want -= a.turn * STEP;
    // The leader's pace, faster while its place is ahead of it and slower while it is behind. While the
    // leader leaps, the others keep their own cruising pace and let it go (and catch up after).
    const flying = !!head.leap && head.leap.stage !== 'settle';
    // A big course change ahead slows it, which tightens the turn (as for the leaders), and so does the frame ahead.
    const turning = Math.max(.3 * smoothstep(.4, 1.6, Math.abs(a.want)), .4 * smoothstep(.95, 1.05, edgeAhead.edge));
    const giveWay = head.model === 'orca' && (request?.animal === head || (head.invited && flying));
    const act = a.move?.act;
    const target = act ? m.cruise * a.acting.speed : (giveWay ? .4 * m.cruise : flying ? m.cruise : Math.min(m.cruise * 2.2, head.speed * clamp(1 + forward, .5, 1.9))) * (1 - .4 * wait) * (1 - turning);
    const leaping = leapSpeed(a);
    a.speed = leaping ?? a.speed + (target - a.speed) * ease(act?.response ?? 1.6, STEP);
    const fromX = a.x, fromZ = a.z;
    a.x += Math.sin(a.heading) * a.speed * STEP;
    a.z += Math.cos(a.heading) * a.speed * STEP;
    actShift(a);
    leaveLand(a);
    leaveShallows(a, fromX, fromZ);
    capStep(a, fromX, fromZ);
    a.target = target;
    watch(a, fromX, fromZ, false);
    // Its own depth, a little apart from the others', and deeper while passing beneath one.
    const dip = Math.max(place.dip * Math.sin(Math.PI * k), style.dip * under);
    const apart = style.depthSpread * (a.index % 2 ? -1 : 1) + m.bob * Math.sin(time * TAU / m.bobPeriod + a.lane * 1.7) - dip + over - sink + part(a, 0);
    settleHeight(a, rise(a, swimHeight(a, apart)));
    if (m.breathe) ring(a);
    roll(a);
    a.steering.roam = [rx, rz]; a.steering.island = [ix, iz]; a.steering.animals = [ax, az]; a.steering.frame = [bx, bz];
  }

  /**
   * Now and then two members of a group trade places (a pair's follower crosses to the leader's other
   * side), the one dropping back passing beneath; and when a follower's place runs up against the
   * island, the whole group swings its places to the open side. Never while one is leaping or mid-trade.
   */
  function trade(g: Group) {
    const style = g.style;
    if (!style || (g.arrival && g.arrival.stage !== 'arrived')) return;
    const n = g.members.length - 1;
    let idle = true;
    for (let i = 1; i <= n; i++) if (g.members[i].leap || g.members[i].place!.since < style.swapTime) idle = false;
    const begin = (f: Animal, to: readonly [number, number], dip: number) => {
      const p = f.place!;
      p.from = p.to; p.to = to; p.since = 0; p.dip = dip;
    };
    if (g.blocked && idle && time - g.traded > 6) mirror(g);
    g.blocked = false;
    if (time < g.nextSwap) return;
    g.swaps++;
    const lane = g.members[0].lane;
    g.nextSwap = time + style.swapEvery * (.6 + .8 * variation(lane * 2.9 + 1, g.swaps));
    if (!idle || time - g.traded < style.swapTime + 2) return;
    if (n === 1) {
      const f = g.members[1];
      begin(f, [-f.place!.to[0], f.place!.to[1]], style.dip);
    } else {
      const i = 1 + Math.floor(variation(lane * 4.3, g.swaps) * n) % n;
      const j = 1 + (i + Math.floor(variation(lane * 6.1, g.swaps) * (n - 1))) % n;
      const a = g.members[i], b = g.members[j], pa = a.place!.to, pb = b.place!.to;
      begin(a, pb, pb[1] > pa[1] ? style.dip : 0);
      begin(b, pa, pa[1] > pb[1] ? style.dip : 0);
    }
    g.traded = time;
  }

  /** Swing a group's places to the leader's other side, those crossing close behind it passing beneath. */
  function mirror(g: Group) {
    const style = g.style!, n = g.members.length - 1;
    for (let i = 1; i <= n; i++) {
      const p = g.members[i].place!;
      p.from = p.to; p.to = [-p.to[0], p.to[1]]; p.since = 0; p.dip = style.dip * (n > 1 ? (i === 1 ? .7 : 1.4) : 1);
    }
    g.traded = time;
  }

  /**
   * Put a group at (x, z) heading along `heading`: its leader there, the others in their places
   * behind it (as when the scene starts), with nothing left to interpolate from where they were.
   */
  function place(g: Group, x: number, z: number, heading: number) {
    const hx = Math.sin(heading), hz = Math.cos(heading);
    for (const a of g.members) {
      const [across, behind] = a.place ? a.place.to : [0, 0];
      a.x = x + hz * across - hx * behind; a.z = z - hx * across - hz * behind;
      a.heading = heading; a.turn = 0; a.want = 0; a.halfTurn = 0; a.bank = tiltOf(a); a.spin = 0;
      if (a.move) { a.move = null; if (moving === a) moving = null; }
      a.bout = null;
      a.speed = a.base.cruise; a.slotX = a.x; a.slotZ = a.z;
      a.vx = hx * a.speed; a.vz = hz * a.speed; a.swum = a.travel = a.target = a.speed; a.stall = 0;
      a.anchorX = a.x; a.anchorZ = a.z; a.anchorAt = time; a.path = 0; a.thrust = a.intent = a.bankRate = 0;
      a.reach = viewReach(a); a.hold = 0;
      sinkTo(a);
      a.worldY = a.y + SWIM_LEVEL - a.sunk;
      remember(a);
      Object.assign(a.pose, { x: a.x, y: a.y, z: a.z, heading, bank: a.bank, turn: 0, speed: a.speed });
    }
  }
  /** It has arrived: one of the island's animals from now on, starting a full stretch up in the water. */
  function settle(g: Group) {
    const A = g.arrival!, last = Math.max(...g.members.map((a) => a.delay));
    A.stage = 'arrived'; A.since = 0;
    g.diveShift = surfaceShift(time - last, g.members[0].lane);
  }
  /** An arriving group has arrived once its leader is in view and near its place (or after ARRIVAL_LIMIT). */
  function progressArrival(g: Group) {
    const A = g.arrival;
    if (!A) return;
    A.since += STEP;
    if (A.stage !== 'entering') return;
    const head = g.members[0];
    // In the usual frame, not only in its own wider ocean: that is where its place is.
    const inside = frame(head.x, head.z + head.shift, ocean.world).edge < .92;
    if ((inside && Math.hypot(A.homeX - head.x, A.homeZ - head.z) < 1.2) || A.since > ARRIVAL_LIMIT) settle(g);
  }

  /**
   * Whether a body reaching `r` round (x, z) (its place; `shift` toward the viewer as the card judges it) at world height `y` is wholly out
   * of what the camera shows: the explorer's view when it gives one (`options.view`, judged where the body is), or the card's
   * (`aspect`: its canvas's width / height).
   */
  function unseenAt(x: number, z: number, shift: number, r: number, y: number, aspect: number) {
    if (options.view) { const v = options.view(y); return Math.abs(x - (v.cx ?? 0)) - r > v.x || z + r < v.top || z - r > v.bottom; }
    const v = viewBounds(y, ocean.world.x / WORLD.x, aspect, focus), seen = z + shift;
    return Math.abs(x) - r > v.x || seen + r < v.top || seen - r > v.bottom;
  }
  /** Whether nothing of an animal is in the camera's view (`aspect`: the canvas's width / height), at the height it swims at. */
  function outOfView(a: Animal, aspect: number) {
    return unseenAt(a.x, a.z, a.shift, Math.max(a.m.halfLength, a.m.halfWidth), SWIM_LEVEL + a.y, aspect);
  }
  /** A leaving group is gone once nothing of it is to be seen: all of it out of the view or faded into the deep (or after DEPART_LIMIT and its sinking). */
  function progressDeparture(g: Group) {
    const D = g.departure;
    if (!D) return;
    D.since += STEP;
    if (g.members.every((a) => outOfView(a, D.aspect) || !diveOf(a, time).visible) || D.since > DEPART_LIMIT + DEPART_SINK) D.gone = true;
  }
  /** Take a group off the island (the lists are made again by `roster()`), with any pass it was in. */
  function drop(g: Group) {
    hunts?.cancel(g.members[0]);
    if (together && (together.a.group === g || together.b.group === g)) together = null;
    const gone = new Set(g.members), lanes = new Set(g.members.map((a) => a.lane));
    for (const list of [animals, followers]) for (let i = list.length - 1; i >= 0; i--) if (gone.has(list[i])) list.splice(i, 1);
    for (const key of [...encounters.keys()]) if (lanes.has(Math.floor(key / 4096)) || lanes.has(key % 4096)) encounters.delete(key);
    // (taken away mid-move, it frees the scene for the next one)
    if (moving && gone.has(moving)) moving = null;
    if (request?.animal.group === g) cancelEncounter();
  }
  /** freeAngle's scratch, made once: each animal's angle round the island and its way round. */
  const joinAngles: number[] = [], joinWays: number[] = [];
  /**
   * Where a newcomer joins, round the island (rad, about its middle, as the camera shows it): never within `apart` of another group (or,
   * where the island has no such room, as far from them all as it can), and of the rest in the middle of the widest stretch free of those
   * going its way round (`direction`), where it keeps its place among them (the carousel: CAROUSEL), `join` of the room from everyone else
   * breaking a tie (the others only pass it).
   */
  function freeAngle(direction: number) {
    let n = 0;
    for (const a of animals) {
      if (a.group.departure) continue;
      joinAngles[n] = Math.atan2(a.z + a.shift, a.x); joinWays[n] = a.direction; n++;
    }
    if (!n) return .3;
    let best = .3, room = -Infinity;
    for (let k = 0; k < 72; k++) {
      const angle = k * TAU / 72;
      let near = Math.PI, own = Math.PI;
      for (let t = 0; t < n; t++) {
        const d = Math.abs(wrap(angle - joinAngles[t]));
        near = Math.min(near, d);
        if (joinWays[t] === direction) own = Math.min(own, d);
      }
      const score = near < CAROUSEL.apart ? near - TAU : own + CAROUSEL.join * near;
      if (score > room) { room = score; best = angle; }
    }
    return best;
  }

  /** Ease the ocean area and roaming room toward the level's (see setLevel), and the dive cycle's crowding toward the species there now. */
  function grow() {
    let species = 0;
    for (const a of animals) if (!a.group.departure) species++;
    population += (species - population) * ease(CROWD_EASE, STEP);
    const k = ease(OCEAN_GROWTH.ease, STEP), w = ocean.world;
    w.x += (goal.world.x - w.x) * k; w.z += (goal.world.z - w.z) * k;
    ocean.roam += (goal.roam - ocean.roam) * k;
    fitClear();
    for (const a of everyone) { a.world.x = w.x * a.factor; a.world.z = Math.max(w.z, clear.z) * a.factor; }
    schoolOcean.world.x = w.x * schoolFactor; schoolOcean.world.z = w.z * schoolFactor;
  }

  /** Poses between the last two simulation steps, so motion stays smooth at any frame rate. */
  function publish() {
    const t = accumulator / STEP;
    for (const a of everyone) {
      const p = a.previous, pose = a.pose;
      pose.x = p.x + (a.x - p.x) * t;
      pose.z = p.z + (a.z - p.z) * t;
      pose.y = p.y + (a.y - p.y) * t;
      pose.heading = p.heading + wrap(a.heading - p.heading) * t;
      // A barrel roll ends a full turn round, where it began: interpolated the short way.
      pose.bank = p.bank + (a.bank - p.bank) * t + p.spin + wrap(a.spin - p.spin) * t;
      // (the short way round across a somersault's half turn)
      const dp = a.pitch - p.pitch;
      pose.pitch = p.pitch + (dp > Math.PI || dp < -Math.PI ? wrap(dp) : dp) * t;
      pose.turn = a.turn;
      // (what it really covers over the ground, after the land, its water and its frame have had their say: see watch())
      pose.speed = p.travel + (a.travel - p.travel) * t;
      pose.climb = a.climb;
      pose.air = a.air;
      pose.pace = pose.speed / a.base.cruise;
      pose.thrust = p.thrust + (a.thrust - p.thrust) * t;
      pose.intent = p.intent + (a.intent - p.intent) * t;
      pose.effort = .65 + .35 * pose.pace;
      if (a.base.pause?.sail) {
        const pause = pausing(a);
        pose.sail = hunts?.current()?.hunter === a || pause.dash > .05 ? 0 : pause.slow > .05 ? 1 : undefined;
      }
      if (a.base.breathe?.float) pose.rest = floating(a);
      if (a.mover) {
        const act = a.move?.act ? a.acting : null;
        pose.arch = act?.arch ?? 0; pose.pec = act?.pec ?? 0; pose.lobtail = act?.lobtail ?? 0; pose.whip = act?.whip ?? 0; pose.feed = act?.feed ?? 0;
        pose.gesture = act ?? undefined; pose.jet = act?.jet || undefined;
        if (act?.sail !== undefined && act?.sail !== null) pose.sail = act.sail;
        else if (!a.base.pause?.sail) pose.sail = undefined;
        // (its colours, the first time it changes them on: its own again as the act ends)
        if (act && (act.flash || act.vivid)) { pose.tone ??= [1, 1, 1]; pose.hide ??= [0, 0]; }
        if (pose.tone) toneOf(act, pose.tone);
      }
      if (a.displayAt !== undefined) {
        const age = time - a.displayAt;
        if (age >= 4 || a.move?.act || (a.leap && a.leap.stage !== 'settle')) a.displayAt = undefined;
        else if (a.model === 'sailfish') pose.sail = 1;
        else pose.feed = smoothstep(0, .8, age) * (1 - smoothstep(2.4, 4, age));
      }
      pose.kick = a.move?.act ? a.acting.kick : 0;
      if (a.cueAt !== undefined) {
        const t = time - a.cueAt;
        if (t > 1.2) a.cueAt = undefined;
        else pose.kick += .65 * smoothstep(0, .32, t) * (1 - smoothstep(.32, 1.2, t));
      }
      if (a.gesture) {
        const t = time - a.gesture.at;
        const beat = smoothstep(0, 1.25, t) * (1 - smoothstep(2, 4, t));
        const side = a.lane % 2 ? -1 : 1;
        if (a.gesture.action === 'arch') pose.arch = .8 * beat;
        if (a.gesture.action === 'feeding' || a.gesture.action === 'glide') {
          const tilt = a.gesture.action === 'feeding' ? .42 : .8;
          pose.bank += side * tilt * beat * smoothstep(0, a.base.halfWidth, a.hi - a.lo);
        }
        pose.kick += beat * .55;
        if (t >= 4) a.gesture = undefined;
      }
      // Rocking with the surge, in step with the kelp (the same travelling wave as its shader).
      if (a.base.sway) {
        const swing = a.base.sway * Math.sin(TAU / KELP.surge.period * time - (SWAY_FLOW.x * pose.x + SWAY_FLOW.z * pose.z) * .55 + a.lane);
        pose.x += SWAY_FLOW.x * swing; pose.z += SWAY_FLOW.z * swing;
      }
      // No part of the body is inside the island's dry land (a ray's tail over the tip of a beach, between two steps): nudged out along
      // the shore (only looked for where the land is within a body's reach; more than a nudge is for the steps, which ease it out).
      if (field.shore(pose.x, pose.z) < a.hull.length + .1) {
        const reach = landReach(field, a.hull, pose.x, pose.z, pose.heading, pose.pitch, pose.bank);
        if (reach && reach.depth < NUDGE) { pose.x += reach.nx * (reach.depth + .01); pose.z += reach.nz * (reach.depth + .01); }
      }
      // Whatever the interpolation between steps and the surge's rocking did, what is drawn clears the bottom
      // under it (with the dive's sinking, which the scene adds): half the margin it keeps in the steps. An animal well
      // above where the bottom last put it (more than it can have come up to in a few steps) needs no looking at.
      if (pose.y - a.sunk < a.lo + CLEAR_WELL && !a.move?.act?.deep) {
        const lowest = lowestMiddle(seabed, a.hull, a.margin / 2, pose.x, pose.z, pose.heading, pose.pitch, pose.bank) - SWIM_LEVEL + a.sunk;
        // (tipped steeply through a leap's run-up or its plunge, a fin or the tail sweeps over the reef's bumps faster than a body moves: lifted over them softly,
        // as in the steps, rather than thrown up and down: L.held)
        const L = a.leap, lift = Math.max(0, lowest - pose.y);
        if (!L) pose.y += lift;
        else { const now = time + accumulator; L.lifted = L.lifted === undefined ? lift : L.lifted + (lift - L.lifted) * (1 - Math.exp(-HELD_RATE * Math.max(0, now - L.liftedAt!))); L.liftedAt = now; pose.y += L.lifted; }
      }
    }
    if (reef) {
      reef.publish(t);
      // The reef's own animals lie on the bare bottom as it is drawn (exactly: the baked bottom is never lower than that, and over a steep slope a good deal higher): whatever the interpolation did, their bodies clear it (by a hair).
      const drawn = { floor: underReef };
      for (const swimmer of reef.swimmers) {
        const pose = reef.get(swimmer.lane);
        if (!pose) continue;
        const hull = hullOf(swimmer.model);
        // Nothing of it inside the island's dry land, but what is out of sight inside a den (its tail: point 2) is no matter.
        const reach = landReach(field, hull, pose.x, pose.z, pose.heading, pose.pitch, pose.bank, pose.hide && pose.hide[0] > .3 ? 4 : 0);
        if (reach) { pose.x += reach.nx * (reach.depth + .01); pose.z += reach.nz * (reach.depth + .01); }
        const lowest = lowestMiddle(drawn, hull, .004, pose.x, pose.z, pose.heading, pose.pitch, pose.bank) - SWIM_LEVEL;
        if (pose.y < lowest) pose.y = lowest;
      }
    }
    // The school's last step is up to one simulation step older than the animals'.
    school?.publish((schoolTick * STEP + accumulator) / SCHOOL_STEP);
  }

  /** Show the reef animals the open water's: where each appears (as the camera sees it), how alarming and how big it is, whether in sight. */
  function refreshVisitors() {
    for (let i = 0; i < everyone.length; i++) {
      const a = everyone[i], v = visitors[i];
      v.x = a.x; v.z = a.z + a.shift; v.hx = Math.sin(a.heading); v.hz = Math.cos(a.heading);
      v.threat = REEF_THREAT[a.model] ?? 0; v.size = a.base.halfLength; v.width = a.base.halfWidth; v.presence = a.present;
    }
  }

  /** Show the school the animals as they are now: where, how fast, whether in sight, whether charging. */
  function refreshNeighbors() {
    for (let i = 0; i < everyone.length; i++) {
      const a = everyone[i], o = neighbors[i], dive = diveOf(a, time);
      o.x = a.x; o.z = a.z; o.y = a.y + SWIM_LEVEL - a.sunk; o.heading = a.heading; o.speed = a.speed; o.presence = dive.opacity;
      // The fish read a charge from the rush itself: lined up and accelerating, not while it turns in.
      o.charging = !!a.hunt && (a.hunt.phase === 'charge' || a.hunt.phase === 'exit') && a.speed > a.m.cruise * 1.3;
    }
  }

  /**
   * Bring in a species that is waiting out of sight (created with `arriving`, or added waiting). It starts just beyond
   * what the camera shows (`aspect`, the canvas's width / height), straight out from the island past
   * its place, heading in, and swims to its place in its own way (ARRIVAL_PACE, its movement and
   * rig), its group with it. `instant` (reduced motion, or the scene paused) puts it straight there.
   * Returns false if it wasn't waiting.
   */
  function arrive(lane: number, how: { aspect?: number; instant?: boolean } = {}) {
    if (!byLane.has(lane) && reef?.get(lane)) return reef.arrive(lane, how);
    const g = byLane.get(lane)?.group, A = g?.arrival;
    if (!g || !A || A.stage !== 'offstage') return false;
    const head = g.members[0];
    if (how.instant) {
      place(g, A.homeX, A.homeZ, head.heading);
      settle(g);
      return true;
    }
    A.aspect = how.aspect ?? 1;
    const ax = A.homeX, az = A.homeZ + head.shift, r = Math.hypot(ax, az) || 1, y = SWIM_LEVEL + head.y;
    // The leader's footprint takes in its group's places.
    const reach = Math.max(head.m.halfLength, head.m.halfWidth) + ARRIVAL_MARGIN;
    // Straight out from the island past its place to the first point out of sight; or, with the explorer's own view, out along the nearest
    // way round that has one within ARRIVAL_REACH of its place.
    const ways = options.view ? ARRIVAL_WAYS : ARRIVAL_WAYS.slice(0, 1), home = Math.atan2(az, ax);
    for (const turn of ways) {
      const ux = Math.cos(home + turn), uz = Math.sin(home + turn);
      for (let t = turn ? 0 : r; t < (turn ? 0 : r) + ARRIVAL_REACH; t += .1) {
        const x = (turn ? ax : 0) + ux * t, z = (turn ? az : 0) + uz * t - head.shift;
        if (!unseenAt(x, z, head.shift, reach, y, A.aspect)) continue;
        place(g, x, z, Math.atan2(A.homeX - x, A.homeZ - z));
        A.stage = 'entering'; A.since = 0;
        return true;
      }
    }
    // Nowhere out of sight near enough (the explorer's view of the whole archipelago, say: swimming in from far off it would arrive long
    // after its turn began, and in plain sight): it rises into view where it lives instead, out of the deep.
    if (options.view) {
      place(g, A.homeX, A.homeZ, head.heading);
      settle(g);
      g.emerged = time;
      for (const a of g.members) { sinkTo(a); a.worldY = a.y + SWIM_LEVEL - a.sunk; }
      return true;
    }
    // (the card's view always has somewhere: straight out past the edge of the view)
    const x = ax / r * (r + ARRIVAL_REACH), z = az / r * (r + ARRIVAL_REACH) - head.shift;
    place(g, x, z, Math.atan2(A.homeX - x, A.homeZ - z));
    A.stage = 'entering'; A.since = 0;
    return true;
  }

  return {
    encounter, cancelEncounter, framing, actionSpan,
    watchPairs,
    pursuit: (): Readonly<Pursuit> | null => hunts?.current() ?? null,
    pair: (): Readonly<Pair> | null => together?.lanes ?? null,
    /** Every animal to draw: each species' own, then its group's followers. */
    swimmers,
    get(lane: number): MarinePose | undefined { return byLane.get(lane)?.pose ?? reef?.get(lane); },
    /**
     * An animal's dive at the scene clock (or at `at`): followers dive with their group, a little behind
     * their leader. Reef animals never dive (see reef-life.ts).
     */
    dive(lane: number, at = time + accumulator): Dive {
      const a = byLane.get(lane);
      // Its depth and fade as the dive has them, its height as far down as the bottom lets it sink (and keeps half its margin clear: what is drawn
      // is not where the last step put it).
      // (diveOf's dive is made for this call: its height is set on it, nothing new is made, as it is asked for every animal every frame)
      if (a) { const dive = diveOf(a, at); if (dive !== OFFSTAGE_DIVE && dive !== ENTERING_DIVE) dive.y = SWIM_LEVEL - Math.min(sink(a, at), Math.max(0, a.room - a.margin / 2)); return dive; }
      // (a reef animal's fading in and out is its whole depth: it never passes deep. reef.dive's is made for this call too)
      if (reef?.get(lane)) { const dive = reef.dive(lane) as Dive; dive.fade = dive.depth; dive.sound = false; return dive; }
      return sampleDive(at, lane, population);
    },
    /** The reef's animals and their rocks (null when there are none). */
    get reef() { return reef; },
    /** The bare seabed's height (world y) at (x, z), in the island's frame: what the animals' shadows lie on (marine-shadows.tsx). */
    ground(x: number, z: number) { return seabed.ground(x, z); },
    /**
     * Steering state for tuning overlays: the species' movement, its apparent position (and the shift
     * toward the viewer it was judged with), desired heading, target distance offshore and each
     * influence; its group (leader's lane, its place in it and where that place is now) and any leap.
     */
    inspect(lane: number) {
      const a = byLane.get(lane);
      if (!a) return undefined;
      const L = a.leap;
      return {
        m: a.m, x: a.x, z: a.z + a.shift, shift: a.shift, speed: a.speed, allowance: a.allowance, heading: a.heading, want: a.heading + a.want, halfTurn: a.halfTurn, brake: a.brake, ...a.steering,
        leader: a.group.members[0].lane, index: a.index, slot: [a.slotX, a.slotZ + a.shift] as [number, number],
        factor: a.factor, free: a.free, field: a.field, direction: a.direction,
        // The stall watchdog's view of it: 0 swimming freely, 1 steering for deeper water, 2 turned about; and how much of the way its swimming should take it it is getting.
        stall: { phase: a.stall, ratio: Math.hypot(a.vx, a.vz) / Math.max(a.swum, 1e-6) },
        // Where it is in its clear view (CLEAR_VIEW: 1 at its edge), and in its frame.
        clearView: ovalEdge(a, a.x, a.z + a.shift), inFrame: frame(a.x, a.z + a.shift, a.world).edge,
        // What the bottom allows (world y): the lowest its middle may be, the lowest it will need to be shortly, the highest, and the room it has to sink on a dive.
        bottom: { lo: a.lo + SWIM_LEVEL, ahead: a.ahead + SWIM_LEVEL, hi: a.hi + SWIM_LEVEL, room: a.room, level: a.level + SWIM_LEVEL },
        leap: L && { stage: L.stage, since: L.since, locked: L.locked, exit: [L.exitX, L.exitZ] as [number, number], land: [L.landX, L.landZ] as [number, number], config: L.config },
        // A special move under way (special-moves.ts): which, and how long it has run (s).
        move: a.move && { id: a.move.id, since: a.move.since },
      };
    },
    /** How many stalled animals the watchdog has freed so far: steered for deeper water (`pushes`) and turned about (`flips`). */
    unstuck() { return { pushes: unstuck.pushes, flips: unstuck.flips }; },
    /** Turn a species' group about, to go round the island the other way in a smooth half turn (false if it isn't on the island, or leaving). */
    turnAbout(lane: number) {
      const head = byLane.get(lane);
      if (!head || head.index !== 0 || !settled(head)) return false;
      turnAbout(head);
      return true;
    },
    /** A hunter's stalking of the school (null for other species, or without a school). */
    hunt(lane: number): Readonly<Hunt> | null { return byLane.get(lane)?.hunt ?? null; },
    /** Bring in a species waiting out of sight (see the function). */
    arrive,
    /**
     * A species joining the island (another's turn ends: `depart()`): it arrives from the open sea as a new discovery does (`arrive()`),
     * in its own way, its group with it, to a place round the island away from the others, and joins its way round. `waiting`, it waits
     * out of sight until `arrive()` brings it in. Nobody else is moved. False if its lane is taken.
     */
    /**
     * Work out ahead the water of a species about to join (its body's fields, the costly part of joining), a few milliseconds at a time:
     * run it with slices.ts `runSliced` well before `add`, and the animal joins without a long task. Nothing to do for one whose water is
     * known, or a reef animal (reef-life.ts keeps them).
     */
    *prepare(member: Pick<MarineMember, 'model' | 'speciesId'>): Steps<void> {
      if (onReef(member as MarineMember)) return;
      const hull = hullOf(member.model), { steps } = stepsFor(hull, marginOf(hull), MOVEMENT[member.model].tilt, stanceOf(member.model, member.speciesId));
      if (steps) yield* steps;
    },
    add(member: MarineMember, how: { aspect?: number; instant?: boolean; waiting?: boolean } = {}) {
      if (byLane.has(member.lane) || reef?.get(member.lane)) return false;
      if (onReef(member) && isReefModel(member.model)) {
        // A reef animal arrives the reef's way, in the next free place of its kind.
        reef ??= reefLife([], current);
        reef.add({ model: member.model, lane: member.lane }, how);
        reefVersion = reef.version;
        roster();
        return true;
      }
      const head = makeLeader(member, freeAngle(wayRound(member.lane)), true), joining = makeFollowers(head);
      animals.push(head); followers.push(...joining);
      for (const a of head.group.members) startDive(a);
      roster();
      if (!how.waiting) arrive(member.lane, how);
      return true;
    },
    /**
     * A species' turn on the island ends: it swims out to sea past the edge of the view (`aspect`, the canvas's width / height), its
     * group with it, fading into the deep beyond the frame, and is gone once out of sight. One out of sight already (waiting to arrive,
     * or deep on a dive), or `instant`, is gone at once. The others carry on as they were. False if it is not on the island or already leaving.
     */
    depart(lane: number, how: { aspect?: number; instant?: boolean } = {}) {
      const head = byLane.get(lane), g = head?.group;
      if (!head && reef?.get(lane)) return reef.depart(lane, how);
      if (!head || !g || head.index !== 0 || g.departure) return false;
      hunts?.cancel(head);
      if (together && (head === together.a || head === together.b)) together = null;
      if (how.instant || g.arrival?.stage === 'offstage' || g.members.every((a) => presence(a) < .01)) { drop(g); roster(); return true; }
      if (g.arrival && g.arrival.stage !== 'arrived') settle(g);
      if (head.hunt) { head.hunt.phase = 'normal'; head.hunt.since = 0; }
      g.departure = { since: 0, aspect: how.aspect ?? 1, gone: false };
      return true;
    },
    /** Take a species off the island at once (its last sighting deleted), its group with it. */
    remove(lane: number) {
      const head = byLane.get(lane);
      if (!head && reef?.remove(lane)) { reefVersion = reef.version; roster(); return true; }
      if (!head || head.index !== 0) return false;
      drop(head.group);
      roster();
      return true;
    },
    /** A leaving species (null for one that isn't): seconds since it began to leave. */
    departure(lane: number): Readonly<{ since: number }> | null {
      const D = byLane.get(lane)?.group.departure;
      return D ? { since: D.since } : null;
    },
    /** Counts the changes to who is on the island (`swimmers`): an animal joining, leaving or removed. */
    get version() { return version; },
    /**
     * The tuna school as a new discovery: it waits out of sight beyond the side of the view it is on
     * (call this only while the scene isn't shown), then swims back in once released.
     */
    holdSchool(aspect = 1) {
      if (!school) return false;
      const lead = school.lead, r = Math.hypot(lead.x, lead.z) || 1, ux = lead.x / r, uz = lead.z / r;
      const reach = TUNA_SCHOOL.shape[0] + ARRIVAL_MARGIN;
      let t = r;
      for (; t < r + ARRIVAL_REACH; t += .1) if (unseenAt(ux * t, uz * t, 0, reach, TUNA_SCHOOL.depth, aspect)) break;
      school.hold({ x: ux * t, z: uz * t, heading: Math.atan2(-ux, -uz), goalX: lead.x, goalZ: lead.z });
      return true;
    },
    /** Let a held school swim in. */
    releaseSchool() { school?.release(); },
    /** Where an arriving species is (null for one that isn't arriving): its stage and seconds in it. */
    arrival(lane: number): Readonly<{ stage: ArrivalStage; since: number }> | null {
      return byLane.get(lane)?.group.arrival ?? reef?.arrival(lane) ?? null;
    },
    /** The tuna school, when there is one: stepped with the animals, its poses published with theirs. */
    school,
    /** How much wider than the usual the school's ocean is (1: the usual; shelf-water.ts). */
    get schoolFactor() { return schoolFactor; },
    /** The island's shape at the current level, which decides where animals may swim. */
    get field() { return field; },
    /** The level the ocean is growing (or shrinking) toward. */
    get level() { return current; },
    /** The ocean area animals keep to right now, easing to a new level's (half-sizes in units), and extra roaming room. */
    ocean,
    /**
     * The clear view they keep to now (CLEAR_VIEW), for a body of the usual ocean: its half-sizes across (`x`) and up and down the view
     * (`z`) about its middle (`cz`), and how far up or down the view from there a body may give way to (`band`: Infinity without a haze).
     */
    get clearView() { return { x: ocean.world.x * (options.frameZ ? 1 : CLEAR_VIEW.sides / LANE.edge), z: clear.z, cz: clear.cz, band: capAt * clear.z }; },
    /** Recent splashes where a leap broke the surface (times on the scene clock). */
    splashes,
    /** Recent blows of the whales and dolphins breathing at the surface (times on the scene clock). */
    blows,
    /** The last few puffs of sand off the bottom, and of bubbles, from the special moves (acts.ts): where, when (s) and how big (0..1). */
    puffs,
    /** Seconds simulated so far: the school's clock, which the dive cycle follows too. */
    clock() { return time + accumulator; },
    /**
     * Move to another level without starting over: the island's new shape applies at once (it grows a
     * little, so animals ease out of the way), while the ocean area and roaming room widen gradually.
     */
    setLevel(next: number) {
      if (next === current) return;
      current = next;
      hunts?.resize(next);
      field = createShoreField(next, shape);
      rebuild();
      reef?.setLevel(next);
      goal = { world: frameFor(next), roam: roamFor(next) };
    },
    /** The explorer's water reaches another distance (its window changed size): the open sea's floor under the animals is another. */
    setReach(next?: WaterExtent) {
      if (JSON.stringify(next ?? null) === JSON.stringify(reach ?? null)) return;
      reach = next;
      rebuild();
    },
    /** Steps a second from now on (MOTION_CADENCE or 30): what is still to step is carried over in time, so nothing jumps. */
    setCadence(cadence: number) {
      const next = 1 / cadence;
      if (next === STEP) return;
      // (the school's progress between its own steps is kept as a share of its step)
      STEP = next; SCHOOL_STEP = STEP * 2; schoolTick = 0;
      accumulator = Math.min(accumulator, STEP * .999);
    },
    cadence: () => Math.round(1 / STEP),
    step(delta: number, active: boolean) {
      if (!active) { cancelEncounter(); return; }
      // A long background frame never teleports the school: at most 0.05 s is simulated per frame.
      accumulator += Math.max(0, Math.min(delta, .05));
      while (accumulator >= STEP) {
        accumulator -= STEP;
        grow();
        for (const g of groups) decideSound(g);
        for (const a of everyone) look(a);
        steer();
        advance();
        for (const f of followers) follow(f);
        for (const g of groups) trade(g);
        for (const g of groups) progressArrival(g);
        for (const g of groups) progressDeparture(g);
        if (groups.some((g) => g.departure?.gone)) { for (const g of groups) if (g.departure?.gone) drop(g); roster(); }
        if (reef) {
          refreshVisitors(); reef.step(STEP, visitors);
          // (a reef animal that has left is gone from its list)
          if (reef.version !== reefVersion) { reefVersion = reef.version; roster(); }
        }
        if (school && (schoolTick ^= 1) === 0) { refreshNeighbors(); school.step(SCHOOL_STEP, neighbors); }
      }
      publish();
    },
  };
}
export type MarineMotion = ReturnType<typeof createMarineMotion>;
