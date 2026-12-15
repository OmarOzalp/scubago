/**
 * A dolphin's leap clear of the water (see docs/marine-navigation.md): a run-up from its usual
 * depth that dips a little, then sweeps steeply up to the surface; a compact ballistic arc
 * through the air with its heading fixed; and a nose-first plunge that carries it below its depth
 * before it eases back up and slows to its cruise. Rare, and only where there is room for all of
 * it. Heights are above the swimming level (see ocean-depth.ts), as the motion's are.
 */
export const DOLPHIN_BREACH = {
  /**
   * Share of eligible breaths that become a leap, rolled once as the breath begins (never per frame).
   * A breath that rolls a leap takes it as soon as there is room in its first `window` seconds.
   */
  chance: .3, window: 2.5,
  /** No leap for this long after the last one of the same pod (s). */
  cooldown: 60,
  /** The run-up (s): speeding up and diving slightly, then climbing steeply to the surface. */
  build: 1.6,
  /** Share of the run-up after which its heading is fixed and the whole leap is checked a last time. */
  lock: .7,
  /** The leap: its apex above the calm surface and its length over the water (units), and its time in the air (s). */
  apex: .6, length: 1.3, air: 1.05,
  /** How far past the landing the plunge carries it before it can turn again (units): part of the room a leap needs. */
  runOut: .8,
  /** The plunge back under and the return to its depth and cruising pace (s). */
  reentry: 2.8,
  /** When a run-up is called off at the last check, how long it takes to blend into an ordinary breath (s). */
  settle: 1.5,
  /**
   * The room a leap needs: this far (units) beyond the island clearance, inside this much of the
   * frame (the dolphin's water at the Coral Reef is the deep ring beyond the reef, at the edge of the frame: a little
   * outside it still, in its own ocean), and in the clear middle of the view (this share of its half-height from the
   * center), short of the haze at the top and bottom, so it is always seen well.
   */
  islandMargin: .2, frameEdge: 1.06, view: .7,
  /** The water (units over the bottom) it needs wherever it leaves the water, plunges back in and swims on: its plunge goes deeper than it swims. */
  water: .8,
  /**
   * Clear water (units) between the leap's path and any other animal's footprint (its pod swims close,
   * so less for them), and, as it decides, between its own footprint and any other large animal's.
   */
  animalGap: .45, podGap: .25, crowd: .8,
  /** Splash strength (0..1) as it leaves the water and as it plunges back in. */
  splash: { exit: .7, reentry: 1 },
};
/**
 * A leap's settings: the dolphin's, and for the special moves (special-moves.ts) a few more, each optional:
 * - `twist`: how far it rolls onto its side through the air (rad), back again after the landing (`breachRoll`);
 * - `land`: how it comes down: nose first (the dolphin's), on its side or back (a whale's breach) or flat on its belly (a manta's);
 * - `trigger`: what starts it: a breath (the whales and dolphins), or its own time from where it swims (the great white, a manta);
 * - `repeat`: leaps in a row, each straight into the next (porpoising), as a range; one unless set.
 */
export type BreachConfig = typeof DOLPHIN_BREACH & { twist?: number; land?: 'nose' | 'side' | 'flat'; trigger?: 'breath' | 'depth'; repeat?: readonly [number, number]; shallow?: boolean };

/**
 * A humpback's breach: from a breath it drives up nearly vertically, about two thirds of it clear of the water (breachClear), twists
 * onto its side and crashes down. Slow and heavy beside a dolphin's: a long run-up, a short, steep arc, a big landing.
 */
export const HUMPBACK_BREACH: BreachConfig = {
  ...DOLPHIN_BREACH, window: 6, build: 2.2, apex: .45, length: .4, air: 1.4, runOut: 1.6, reentry: 3.6, settle: 2,
  islandMargin: .4, frameEdge: 1.02, view: .65, water: 1.6, animalGap: .8, podGap: .4, crowd: 1.4, splash: { exit: .9, reentry: 1 },
  land: 'side', twist: 1.6,
};
/** An orca's breach: the humpback's, smaller and quicker. */
export const ORCA_BREACH: BreachConfig = {
  ...DOLPHIN_BREACH, window: 6, build: 1.8, apex: .5, length: .5, air: 1.15, runOut: 1.2, reentry: 3, settle: 1.8,
  islandMargin: .3, frameEdge: 1.04, water: 1.2, animalGap: .6, podGap: .35, crowd: 1.1, splash: { exit: .8, reentry: 1 },
  land: 'side', twist: 1,
};
/**
 * A great white's ambush breach, from depth rather than a breath: the long run-up's dip takes it down, then it rockets up nearly vertically,
 * clear of the water, and falls back on its side.
 */
export const GREAT_WHITE_BREACH: BreachConfig = {
  ...DOLPHIN_BREACH, window: 6, build: 2.4, apex: 1.2, length: .6, air: 1.3, runOut: 1.2, reentry: 3, settle: 1.8,
  islandMargin: .3, water: 1.6, animalGap: .6, podGap: .35, crowd: 1.1, splash: { exit: 1, reentry: 1 },
  trigger: 'depth', land: 'side', twist: .8,
};
/** A manta's leap: from where it swims it jumps clear, levels out over the top and belly-flops back with a flat splash. */
export const MANTA_LEAP: BreachConfig = {
  ...DOLPHIN_BREACH, window: 6, build: 1.8, apex: .5, length: 1, air: 1, runOut: .8, reentry: 2.4, settle: 1.6,
  islandMargin: .3, water: 1, animalGap: .6, podGap: .35, crowd: 1.1, splash: { exit: .6, reentry: 1 },
  trigger: 'depth', land: 'flat',
};
/** A dolphin's porpoising: low, quick leaps, several in a row, each straight into the next. Run by its pod's bout, never rolled on a breath. */
export const PORPOISE: BreachConfig = {
  // (low and short: no more room from the shore than it keeps swimming)
  ...DOLPHIN_BREACH, chance: 0, build: .5, apex: .18, length: .65, air: .5, runOut: .5, reentry: .9, settle: .8, islandMargin: 0,
  splash: { exit: .45, reentry: .6 }, repeat: [3, 6],
};

/** How steeply it leaves the water (rad above level): its body's pitch as it breaks the surface. */
const exitAngle = (config: BreachConfig) => Math.atan2(4 * config.apex, config.length);
/**
 * The share of a body `length` long clear of the water at the top of a leap that holds it steep (a side or flat landing's), its middle
 * `apex` up: what of a whale's breach shows.
 */
export const breachClear = (config: BreachConfig, length: number) => Math.min(1, (config.apex + length / 2 * Math.sin(exitAngle(config))) / length);
const smooth = (s: number) => { const t = Math.min(1, Math.max(0, s)); return t * t * (3 - 2 * t); };
/**
 * The body pitch it holds `s` (0..1) of the way through the air (rad, positive nose down), or null to follow its path (a nose-first
 * landing). Landing flat it levels out by the top and comes down level; landing on its side it stays steep through the rise, as a breaching
 * whale does, and falls back to a little nose-up by the landing.
 */
export function breachAirPitch(config: BreachConfig, s: number): number | null {
  if (!config.land || config.land === 'nose') return null;
  const exit = exitAngle(config);
  if (config.land === 'flat') return -exit * (1 - smooth(s / .5));
  return -exit + (exit - .3) * smooth((s - .5) / .5);
}
/** How far its twist has rolled it `s` (0..1) of the way through a stage (rad): none in the run-up, all of it by the landing, gone again halfway through the plunge after. */
export function breachRoll(config: BreachConfig, stage: BreachStage, s: number) {
  const twist = config.twist ?? 0;
  if (!twist || stage === 'build') return 0;
  return stage === 'air' ? twist * smooth(s) : twist * (1 - smooth((s - .5) / .5));
}

/** The leap's motion: vertical speed leaving the water (units/s), gravity (units/s²) and speed over the ground (units/s). */
export function breachFlight(config: BreachConfig = DOLPHIN_BREACH) {
  return { rise: 4 * config.apex / config.air, gravity: 8 * config.apex / config.air ** 2, speed: config.length / config.air };
}
/** Seconds from the start of the run-up to the end of the plunge. */
export const breachDuration = (config: BreachConfig = DOLPHIN_BREACH) => config.build + config.air + config.reentry;

/** Cubic Hermite curve from (y0, slope m0) to (y1, slope m1), slopes per unit of s (0..1): value and slope at s. */
export function hermite(y0: number, m0: number, y1: number, m1: number, s: number): [number, number] {
  const s2 = s * s, s3 = s2 * s;
  return [
    (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * y1 + (s3 - s2) * m1,
    (6 * s2 - 6 * s) * y0 + (3 * s2 - 4 * s + 1) * m0 + (6 * s - 6 * s2) * y1 + (3 * s2 - 2 * s) * m1,
  ];
}

export type BreachStage = 'build' | 'air' | 'reentry';
/**
 * Height (above the swimming level) and vertical speed at `t` seconds into a stage. `level` is the
 * depth it leaves from and returns to; `surface` the calm surface. The stages meet with matching
 * heights and speeds, so the leap has no kinks: the run-up reaches the surface at the leap's rising
 * speed, the arc returns to it falling as fast, and the plunge starts at that speed and ends at rest.
 */
export function breachHeight(stage: BreachStage, t: number, level: number, surface: number, config: BreachConfig = DOLPHIN_BREACH,
  /** Where the run-up starts, if not at rest at `level`: its height and vertical speed (a breath already rising). */
  start?: { y: number; speed: number }): [number, number] {
  const { rise, gravity } = breachFlight(config);
  if (stage === 'air') return [surface + rise * t - gravity * t * t / 2, rise - gravity * t];
  const duration = stage === 'build' ? config.build : config.reentry, s = Math.min(1, Math.max(0, t / duration));
  // Concentrate the push nearer takeoff over a shelf. The quartic and quintic
  // terms give a smaller dip while preserving both endpoint heights and speeds.
  if (stage === 'build' && config.shallow) {
    const y = start?.y ?? level, dy = surface - y, m = (start?.speed ?? 0) * duration;
    const a = 5 * dy - rise * duration, b = dy - a;
    // Spread the shark's climb over more of the approach without changing either endpoint.
    const lift = config.trigger === 'depth' ? 20 : 0;
    return [y + m * s * (1 - s) ** 2 + s ** 4 * (a + b * s) + lift * s ** 5 * (1 - s) ** 2,
      (m * (1 - s) * (1 - 3 * s) + s ** 3 * (4 * a + 5 * b * s) + lift * s ** 4 * (1 - s) * (5 - 7 * s)) / duration];
  }
  const [y, slope] = stage === 'build'
    ? hermite(start?.y ?? level, (start?.speed ?? 0) * duration, surface, rise * duration, s)
    : hermite(surface, -rise * duration, level, 0, s);
  return [y, slope / duration];
}
