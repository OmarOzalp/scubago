/** World height the animals swim around while up in the water (their motion adds each one's own offset). */
export const SWIM_LEVEL = -.92;
/** How much deeper the bottom of a dive is (units). */
export const DIVE_DEPTH = 1.65;

/**
 * Seconds from one dive to the next. Each animal spends most of a cycle up in the water and the rest of it going down: a deep pass (a
 * darker, bluer body passing under the others, still in sight), or, for a sounder on every second cycle, a sound-out out of sight.
 */
export const DIVE_CYCLE = 80;
/** A deep pass: how deep it goes at most (a share of DIVE_DEPTH), and how much of it is still seen there (its opacity, at least). */
export const PASS = { depth: .5, opacity: .85 };
/** Where in the cycle a sound-out begins (a share of it): it lasts the rest of the cycle. */
const SOUND_START = .825;
/**
 * A sound-out: where in the cycle it begins (a share of it, the same however many animals are on the island, so that each lane's sound-outs
 * keep their places), and how long it lasts (s): down, a few seconds out of sight, and back up near where it went down, by the cycle's end.
 * (`seconds` follows from `start`: marine-motion.ts keeps two groups' sound-outs apart by it.)
 */
export const SOUND = { start: SOUND_START, seconds: (1 - SOUND_START) * DIVE_CYCLE };
/** Seconds a dive takes to go down (and to come back up). */
const TRANSITION = 5;

const smooth = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

/**
 * How far round its dive cycle a lane's is (a share of the cycle): the lane's number with its binary digits reversed behind the point (0,
 * .5, .25, .75, .125, ...), so that each lane falls in the middle of the widest gap the ones before it left. Lanes 0 to 7 are exactly an
 * eighth of the cycle apart, and no two of them go down together.
 */
export function laneOffset(lane: number) {
  if (lane >= 0 && lane < OFFSETS.length && Number.isInteger(lane)) return OFFSETS[lane];
  return reversed(lane);
}
function reversed(lane: number) {
  let n = Math.floor(Math.abs(lane)), offset = 0, bit = .5;
  while (n > 0) {
    if (n & 1) offset += bit;
    n >>= 1; bit /= 2;
  }
  return offset;
}
/** (the first lanes' offsets, looked up: a dive is sampled many times a step) */
const OFFSETS = Float64Array.from({ length: 256 }, (_, lane) => reversed(lane));

/**
 * The shift of an animal's dive clock (seconds, subtracted from the time it dives on) that starts a
 * full stretch at the surface at `time`: an animal that has just arrived doesn't dive straight away.
 */
export function surfaceShift(time: number, lane: number) {
  return time + DIVE_CYCLE * laneOffset(lane);
}

/** Which of a lane's dive cycles its dive clock is in at `time` (they count up from the one at time 0). */
export const diveIndex = (time: number, lane: number) => Math.floor(time / DIVE_CYCLE + laneOffset(lane));
/**
 * Whether a sounder sounds out on one of its cycles: every second one, lanes 0 to 3 on the even ones and lanes 4 to 7 on the odd ones (and
 * so on in fours), which spreads an island's sound-outs round the two cycles they take turns over (marine-motion.ts never lets two meet).
 */
export const soundingCycle = (index: number, lane: number) => ((index + Math.floor(lane / 4)) & 1) === 0;

/**
 * An animal's dive at `time` on its dive clock. Each lane's cycle is offset from the others' (laneOffset), and it stays up in the water
 * for most of it: the more species on the island (`population`), the shorter that stretch (.8 of the cycle with two, .65 with eight).
 * Then a deep pass: it sinks to PASS.depth of a dive and back, drawn all the while (`fade` 0, `opacity` at least PASS.opacity). A sounder
 * (`sounds`) on every second cycle instead stays up until SOUND.start and then sounds out: all the way down, fading out of sight
 * (`fade`, what the renderer fades it by), and back up. `sound` says which of the two its dive is this cycle; `depth` is how far down
 * it is (0 to 1), whichever it is.
 */
export function sampleDive(time: number, lane: number, population: number, sounds = false) {
  const crowding = Math.max(0, Math.min(1, (population - 2) / 6));
  const surfaceShare = .8 - crowding * .15;
  const t = time / DIVE_CYCLE + laneOffset(lane), index = Math.floor(t), phase = t - index;
  const sound = sounds && soundingCycle(index, lane);
  // Seconds into its dive (negative while up in the water) and left of it: down over TRANSITION seconds, and back up over the last ones.
  const into = (phase - (sound ? SOUND.start : surfaceShare)) * DIVE_CYCLE, left = (1 - phase) * DIVE_CYCLE;
  const shape = into <= 0 ? 0 : Math.min(smooth(into / TRANSITION), smooth(left / TRANSITION));
  const depth = sound ? shape : PASS.depth * shape;
  return {
    depth,
    fade: sound ? depth : 0,
    sound,
    // (on its way back up: the renderer brings it into sight head first)
    surfacing: into > 0 && left < TRANSITION,
    // Even the tallest fin remains under the surface during the shallow phase.
    y: SWIM_LEVEL - depth * DIVE_DEPTH,
    opacity: sound ? 1 - smooth(depth) : 1 - (1 - PASS.opacity) * shape,
    visible: !sound || depth < .995,
  };
}
export type Dive = ReturnType<typeof sampleDive>;
