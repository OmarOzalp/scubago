/**
 * What the special moves are made of (special-moves.ts, species-moves.ts; docs/animal-moves.md): an act is a short timeline of where the
 * animal is, how it lies and what its body does, eased in from its own swim and back out to it. marine-motion.ts plays the open water's
 * and reef-life.ts the reef's. Dependency-free but for the steering's curves.
 */
import { noGesture, type Gesture } from './gestures';
import { smoothstep } from './steering';

/**
 * Where an act has the animal at one moment (all but `pitch`, `sail` and `speed` 0 for "as it swims"):
 * - its place: `lift` (units) and `rise` (body lengths) above where the act holds it; `up`, 0 to 1, from its own depth to where its middle
 *   is at the surface; `down`, 0 to 1, from its own depth to lying on the bottom; `ahead`, how far along its heading it has been moved
 *   besides swimming (body lengths; behind for negative); `course`, how far it has turned (rad, positive to its left) from the way it was
 *   going, which it is steered by meanwhile; `speed`, a share of its cruise;
 * - how it lies: `pitch` (rad, positive nose down, as animated-marine.tsx draws it), or null to keep its own, with `tip` added to its own;
 *   `roll`, added to its bank (rad);
 * - its rig's inputs (marine-rigs.ts SwimDrive): `arch`, `pec`, `lobtail`, `whip`, `feed`, `jet`; `kick`, its stroke's effort besides its
 *   pace's; `sail`, a fin that folds, or null to leave it; and the gestures (gestures.ts);
 * - its colours: `flash` (-1 darkest to 1 palest), `vivid` (-1 washed out to 1 brightest), and `cloud`, 0 to 1, dark bands running over
 *   it from tail to head, one a second (the cuttlefish and octopuses only).
 */
export type ActPose = {
  lift: number; rise: number; up: number; down: number; ahead: number; course: number; speed: number;
  pitch: number | null; tip: number; roll: number;
  arch: number; pec: number; lobtail: number; whip: number; feed: number; jet: number; kick: number; sail: number | null;
  flash: number; vivid: number; cloud: number;
} & Gesture;
export const restingPose = (): ActPose => ({
  lift: 0, rise: 0, up: 0, down: 0, ahead: 0, course: 0, speed: 1, pitch: null, tip: 0, roll: 0,
  arch: 0, pec: 0, lobtail: 0, whip: 0, feed: 0, jet: 0, kick: 0, sail: null, flash: 0, vivid: 0, cloud: 0, ...noGesture(),
});
const RESTING = restingPose();
/** What is mirrored when an act is made to the other side (marine-motion.ts and reef-life.ts draw which): turns, rolls and one-sided gestures. */
const SIDED = ['course', 'roll', 'pec', 'curl', 'one', 'head', 'wag'] as const satisfies readonly (keyof ActPose)[];
/** Where `act` has an animal `t` seconds in, made to `side` (1 or -1), written into `out`. */
export function poseAct(act: Act, t: number, side: number, out: ActPose) {
  act.pose(t, out);
  if (side < 0) for (const key of SIDED) out[key] = -out[key];
  return out;
}

/** The colour state an act gives (marine-motion.ts and reef-life.ts poses' `tone`: brightness, saturation, contrast), on top of `own`, written into `out`. */
export function toneOf(act: ActPose | null, out: [number, number, number], own: readonly [number, number, number] = PLAIN) {
  const flash = act?.flash ?? 0, vivid = act?.vivid ?? 0;
  out[0] = own[0] * (1 + (flash > 0 ? .6 : .7) * flash); out[1] = own[1] * (1 + .85 * vivid - .25 * Math.max(0, flash)); out[2] = own[2] * (1 + .3 * vivid);
  return out;
}
const PLAIN = [1, 1, 1] as const;
/** Something an act does to the water or the sand, `at` seconds in: how strong (0 to 1), and where along its body (`along`, body lengths from its middle, positive ahead) and to its side (`out`, half widths). */
export type Cue = { at: number; strength: number; along?: number; out?: number };
export type Act = {
  /** How long it lasts (s). */
  duration: number;
  /** Where it holds the animal: where it swims (`depth`, moved by its own `up` and `down`), or at the top of a breath, held there (`surface`: air-breathers' only). */
  anchor: 'surface' | 'depth';
  /** The room it needs: water over the bottom (units), and how far it rises above where it is held besides what its pose says (units). */
  room: { water: number; up: number };
  splashes: readonly Cue[];
  /** Puffs of sand from the bottom, and of bubbles. */
  sand: readonly Cue[]; bubbles: readonly Cue[];
  /** How readily it takes up the act's pace (1/s). */
  response: number;
  /** Its whole group makes it, each this long (s) after the one before; undefined for the leader alone, the others keeping their places round it. */
  together?: number;
  /** Whether it turns the animal (`course`). */
  turns: boolean;
  /** It stands a great whale on end, longer than the scene's water is deep: its tail may pass the bottom, which is drawn behind every animal. */
  deep?: boolean;
  /** The least it can be made: it swims on as it was, over the ground as it always does. */
  slight?: boolean;
  /** Its pose at `t` seconds, written into `out` (no allocation): resting at 0 and from `duration` on. */
  pose(t: number, out: ActPose): ActPose;
};

/** A timeline of one field: [seconds, value] pairs, eased (smoothstep) from each to the next; held before the first and after the last. */
export type Keys = readonly (readonly [number, number])[];
export function track(keys: Keys, t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t < t1) { const [t0, v0] = keys[i - 1]; return v0 + (v1 - v0) * smoothstep(t0, t1, t); }
  }
  return keys[keys.length - 1][1];
}
export type Tracks = Partial<Record<keyof ActPose, Keys>>;
export type ActOptions = Partial<Pick<Act, 'anchor' | 'splashes' | 'sand' | 'bubbles' | 'response' | 'together' | 'deep'>> & { water?: number; up?: number };

/** An act from its tracks: fields without one stay as the animal swims. `also` writes what no track can say (a leap's arc), over them. */
export function act(duration: number, options: ActOptions, tracks: Tracks, also?: (t: number, out: ActPose) => void): Act {
  const fields = Object.entries(tracks) as [keyof ActPose, Keys][];
  return {
    duration, anchor: options.anchor ?? 'depth', room: { water: options.water ?? 0, up: options.up ?? 0 },
    splashes: options.splashes ?? [], sand: options.sand ?? [], bubbles: options.bubbles ?? [],
    response: options.response ?? 2, together: options.together, deep: options.deep, turns: !!tracks.course,
    pose(t, out) {
      Object.assign(out, RESTING);
      if (!(t > 0 && t < duration)) return out;
      for (let i = 0; i < fields.length; i++) out[fields[i][0]] = track(fields[i][1], t);
      also?.(t, out);
      return out;
    },
  };
}

/** Up to `value` over `ease` s from `from`, held, and back over `out` s (`ease` unless given) by `to`. */
export const hold = (from: number, to: number, value: number, ease = .6, out = ease): Keys => [[from, 0], [from + ease, value], [to - out, value], [to, 0]];
/** To and fro between `value` and its opposite from `from` to `to`, once every `period` s, starting toward `value` and ending at 0. */
export function swing(from: number, to: number, period: number, value: number): Keys {
  const keys: [number, number][] = [[from, 0]], half = period / 2, turns = Math.max(1, Math.round((to - from - half) / half) + 1);
  for (let k = 0; k < turns; k++) keys.push([from + half / 2 + k * half, k % 2 ? -value : value]);
  keys.push([from + turns * half, 0]);
  return keys;
}
/** Quick beats of `value` at each of `times`, up over `up` s and back over `down` s. */
export const beatsAt = (times: readonly number[], up: number, down: number, value: number): Keys =>
  times.flatMap((t) => [[t, 0], [t + up, value], [t + up + down, 0]] as [number, number][]);
/** Timelines one after another. */
export const then = (...parts: readonly Keys[]): Keys => parts.flat();
/** Evenly spaced times: `count` of them from `from`, `every` s apart. */
export const times = (from: number, count: number, every: number) => Array.from({ length: count }, (_, k) => from + k * every);
/** A cue at each of `at`. */
export const cues = (at: readonly number[], strength: number, along = 0, out?: number): Cue[] => at.map((t) => ({ at: t, strength, along, out }));

/** How fast (a share of cruise) covers `lengths` body lengths in `seconds`, for a species that cruises `own` body lengths a second; and once round a circle `across` body lengths wide. */
export const pace = (own: number, lengths: number, seconds: number) => lengths / (own * seconds);
export const round = (own: number, across: number, seconds: number) => pace(own, Math.PI * across, seconds);

export type Leap = {
  /** The run-up (s), its time in the air (s) and, after the last one, the return to its own depth (s). */
  lead: number; air: number; after: number;
  /** How high its middle rises over the water (body lengths), and how steeply it leaves it (rad). */
  apex: number; exit: number;
  /** How it comes down: nose first along its arc, flat on its belly, or on its side. */
  land: 'nose' | 'flat' | 'side';
  /** How far it is rolled over by the landing (rad); how many times it turns end over end, and about its long axis, in the air. */
  twist?: number; flips?: number; spins?: number;
  /** Leaps in a row, `under` seconds under water between them, each `lower` times as high as the one before. */
  count?: number; under?: number; lower?: number;
  /** How far its run-up dips and its plunge goes (body lengths under the surface). */
  deep?: number;
};
/**
 * A leap clear of the water: a dip and a run up to the surface, a true arc through the air (it leaves and meets the water at the same speed),
 * a plunge, and its own depth again. The extra `tracks` run on the same clock.
 */
export function leap(l: Leap, options: ActOptions, tracks: Tracks = {}): Act {
  const count = l.count ?? 1, under = l.under ?? 1.2, lower = l.lower ?? 1, deep = l.deep ?? .5, turn = 2 * Math.PI;
  const leaves = Array.from({ length: count }, (_, k) => l.lead + k * (l.air + under)), last = leaves[count - 1] + l.air, duration = last + l.after;
  const high = (k: number) => l.apex * lower ** k, quick = (k: number) => 4 * high(k) / l.air;
  // A curve from (t0, y0) going at v0 to (t1, y1) going at v1.
  const curve = (t: number, t0: number, y0: number, v0: number, t1: number, y1: number, v1: number) => {
    const w = t1 - t0, s = (t - t0) / w, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * w * v0 + (3 * s2 - 2 * s3) * y1 + (s3 - s2) * w * v1;
  };
  const splashes = leaves.flatMap((t, k): Cue[] => [{ at: t, strength: .55 * lower ** k, along: .2 }, { at: t + l.air, strength: Math.min(1, (l.land === 'nose' ? .7 : 1) * lower ** k), along: 0 }]);
  return act(duration, { response: 3, splashes, ...options }, tracks, (t, out) => {
    // The last leap it has begun its run-up to.
    let k = 0;
    while (k < count - 1 && t > leaves[k] + l.air + under / 2) k++;
    const leave = leaves[k], land = leave + l.air, spun = (l.spins ?? 0) * turn, twist = l.twist ?? 0;
    out.up = smoothstep(0, l.lead * .7, t) * (1 - smoothstep(last + l.after * .25, duration, t));
    if (t < leave) {
      const from = k ? leaves[k - 1] + l.air + under / 2 : 0, low = -deep * (k ? .7 : 1);
      const dip = k ? from : l.lead * .45;
      out.rise = t < dip ? low * smoothstep(0, dip, t) : curve(t, dip, low, 0, leave, 0, quick(k));
      out.pitch = k ? .5 + (-l.exit - .5) * smoothstep(from, leave - .05, t) : t < dip ? .3 * smoothstep(0, dip, t) : .3 + (-l.exit - .3) * smoothstep(dip, leave - .05, t);
      if (l.land !== 'nose' && k) out.pitch = -l.exit * smoothstep(from, leave - .05, t);
      // (corkscrewing already as it climbs, quicker and quicker: out of the water nothing brakes it)
      if (spun) out.roll = turn * Math.max(0, (t - leave + .9) / .9) ** 2;
    } else if (t < land) {
      const s = t - leave, share = s / l.air;
      out.rise = quick(k) * s * (1 - share);
      // (nose first it follows its arc; otherwise it falls back level)
      out.pitch = l.flips ? -l.exit - (l.flips * turn - l.exit) * smoothstep(0, 1, share)
        : l.land === 'nose' ? -l.exit * (1 - 2 * share) : -l.exit * (1 - smoothstep(l.land === 'flat' ? .1 : .45, l.land === 'flat' ? .75 : 1, share));
      out.roll = spun ? turn + spun * share + twist * smoothstep(.5, 1, share) : twist * smoothstep(0, 1, share);
    } else {
      const s = t - land, more = k < count - 1, sink = more ? under / 2 : l.after * .3, low = -deep * (more ? .7 : 1);
      const back = more ? under / 2 : l.after * .5;
      out.rise = s < sink ? curve(t, land, 0, -quick(k) * (l.land === 'nose' ? 1 : .45), land + sink, low, 0) : low * (1 - smoothstep(sink, l.after, s));
      const nose = l.land === 'nose' ? l.exit : 0;
      out.pitch = l.land === 'nose' ? nose + ((more ? .5 : 0) - nose) * smoothstep(0, back, s) : .35 * smoothstep(0, back * .6, s) * (1 - smoothstep(back * .6, back * 1.6, s)) * (more ? 0 : 1);
      out.roll = twist * (1 - smoothstep(0, back, s));
    }
    if (out.speed === 1) out.speed = 1 + .7 * smoothstep(0, l.lead * .6, t) * (1 - smoothstep(last, last + l.after * .5, t));
  });
}

/**
 * An act made smaller, for where all of it has no room: its rises, dives and tilts to `share` of their own, and slower wherever it is quick, so
 * that its dashes are shorter and its circles tighter; small enough (under a half), it turns no circles. The gestures and colours stay whole.
 */
export function smaller(whole: Act, share: number): Act {
  // (one that turns right over still does: half of a loop would only snap back)
  let loops = false;
  const look = restingPose(), turns = whole.turns && share >= .5;
  for (let t = 0; t < whole.duration; t += .1) loops ||= Math.abs(whole.pose(t, look).pitch ?? 0) > 2.2;
  return {
    ...whole, turns, slight: share < .5, room: { water: whole.room.water * share, up: whole.room.up * share }, splashes: share < .5 ? [] : whole.splashes,
    pose(t, out) {
      whole.pose(t, out);
      if (!turns) out.course = 0;
      out.lift *= share; out.rise *= share; out.ahead *= share; out.tip *= share;
      if (share < .5) out.up *= share;
      if (out.pitch !== null && !loops) out.pitch *= share < .5 ? share : .85;
      // (holding still takes no room; nor does it slow below its cruise)
      if (out.speed > 1) out.speed = 1 + (Math.min(out.speed, share < .5 ? 3 : 10) - 1) * (turns ? .45 : share);
      return out;
    },
  };
}
