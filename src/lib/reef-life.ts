import { createShoreField, islandScale, seabedProps, shoreDistance, shorePolygons, type IslandShape, type ShoreField } from './island-outline';
import { hullOf, lowestMiddle } from './marine-bodies';
import { followerLane } from './marine-groups';
import { poseAct, restingPose, toneOf, type Act, type ActPose } from './acts';
import { SPECIES_MOVES, type SpeciesMoveId } from './species-moves';
import type { MarinePose } from './marine-motion';
import type { Encounter } from './encounters';
import { OCEAN, seabedProfile, shelfStretch } from './ocean';
import { SWIM_LEVEL } from './ocean-depth';
import { clamp, ease, smoothstep, variation, wrap } from './steering';
import type { MarineModel } from './swimming';

/**
 * Where a species lives: out in the ring of open water around the island (most of them, steered by
 * marine-motion.ts), or on the reef itself (this file): walking the seabed shelf, hovering over the
 * reef edge where the bottom drops away, lying in a crevice, or darting about an anemone.
 */
export type MarineHabitat = 'open-water' | 'seabed' | 'reef-edge' | 'crevice' | 'anemone';

/**
 * The reef's animals (docs/marine-navigation.md, "Reef habitats"). Where the open-water animals roam,
 * these keep to places on the reef found once per level from the island's outline and the seabed's
 * profile: rocks and dens (anchors) and stretches of shelf and reef edge (zones). There is no
 * pathfinding: each animal steers for a target inside its zone, checked along the way for room. The
 * octopus walks the shelf near its rock, rests beside it and now and then jets a short way; the
 * cuttlefish hovers and glides over its stretch of reef edge, higher in the water, and jets away from
 * a predator; the moray lies in its den with its head out and now and then moves to another den
 * nearby; a pair of clownfish dart about their anemone, never far from it, and duck down into its
 * tentacles when a big animal comes close; the garden eels stand in their burrows and the seahorse holds
 * on to its seagrass, and neither ever leaves its place. The open-water animals and the tuna school pay them no
 * attention; they notice large animals passing close above them.
 */
export const REEF_SPECIES = {
  // (the flamboyant cuttlefish walks the bottom as the octopuses do)
  'giant-pacific-octopus': 'octopus', 'blue-ringed-octopus': 'octopus', 'mimic-octopus': 'octopus', 'coconut-octopus': 'octopus', 'flamboyant-cuttlefish': 'octopus', 'broadclub-cuttlefish': 'cuttlefish',
  'day-octopus': 'octopus', 'giant-cuttlefish': 'cuttlefish', 'giant-moray': 'moray', clownfish: 'clownfish', 'garden-eel': 'rooted', 'common-seahorse': 'rooted', 'green-moray': 'moray', 'wolf-eel': 'moray' } as const;
export type ReefModel = keyof typeof REEF_SPECIES;
type Kind = (typeof REEF_SPECIES)[ReefModel];
export const isReefModel = (model: MarineModel): model is ReefModel => Object.hasOwn(REEF_SPECIES, model);

/** How long the scene draws each reef model (world units); MARINE_SIZE (tap-target.ts) takes these. */
export const REEF_SIZE: Record<ReefModel, number> = {
  'giant-pacific-octopus': 1.05, 'blue-ringed-octopus': .6, 'mimic-octopus': 1.15, 'coconut-octopus': .85, 'flamboyant-cuttlefish': .55, 'broadclub-cuttlefish': .72,
  'day-octopus': 1.1, 'giant-cuttlefish': .85, 'giant-moray': 1.65, clownfish: .46, 'garden-eel': .75, 'common-seahorse': .4, 'green-moray': 1.65, 'wolf-eel': 1.65 };

/** A color state as (brightness, saturation, contrast); 1, 1, 1 is the model's own coloring. */
type Tone = readonly [number, number, number];

/**
 * Each reef animal's behavior. Distances are world units; `reach` is the seabed's own distance from
 * the shore (seabedProfile in ocean.ts): the beach slopes down to the shelf by .62, the reef edge
 * drops away past .78. "Apparent" distances are as the camera sees them (see apparentShift).
 */
export const REEF = {
  octopus: {
    /** Its arms' reach: the room it keeps from rocks and corals. */
    radius: .55,
    /** Its patch of shelf: between these reaches, within `spread` (rad) either way of its rock, every arm clear of the beach as seen. */
    reach: [.5, .98], spread: .5, clear: .62,
    /** The giant Pacific octopus stands too tall for the shallowest of it: it keeps this much farther out (reach). */
    tall: .1,
    /** Walking pace (units/s), fastest turn (rad/s) and how high its body sits off the bottom. */
    crawl: .1, turnRate: .9, lift: .005,
    /** Seconds resting by its rock (short enough that it is out on the reef at least once every 30 s); walks per outing; how often a walk ends in a pause, and for how long (s). */
    rest: [5, 11], legs: [2, 4], pause: { chance: .35, time: [1.5, 4] },
    /** Seconds it waits by its rock before trying again, when there was no room to set out. */
    retry: [2, 4],
    /**
     * Now and then a walk is a short jet instead, mantle first: the chance, how far (units), top speed
     * (units/s), the push, glide and settling back down (s), the least time between jets (s), and how
     * high it lifts off the bottom.
     */
    jet: { chance: .4, distance: [.4, .65], speed: .5, push: .6, glide: 1.8, settle: 1.1, cooldown: 30, rise: .1 },
    /** A large shark close above (threat, half-length): within `near` (apparent gap) it goes still, presses flat and darkens, until `far`. */
    wary: { threat: .8, size: .9, near: .55, far: .9 },
    tone: { walk: [1, 1, 1.05], rest: [.82, .85, 1.1], wary: [.7, .78, 1.15], jet: [1.15, 1.18, 1] } satisfies Record<string, Tone>,
  },
  cuttlefish: {
    /** Half its length, and the apparent room it keeps from the island's shore. */
    radius: .43, clear: .55,
    /** Its stretch of reef edge: these reaches, `spread` (rad) either way of its middle; it keeps between these heights (world y), `floor` above the bottom. */
    reach: [.86, 1.28], spread: .5, height: [-.72, -.42], floor: .16,
    /** Gliding speed (units/s) and fastest turn (rad/s); seconds hovering in one place. */
    cruise: .13, turnRate: .55, hover: [3, 7],
    /**
     * Its hover spots, found when it takes up its stretch of reef edge (`spots`: candidates across it, `across` the stretch by `out` from
     * its inner to its outer reach), each a glide of at least `apart` and at most `far` (units) from where it hovers now, those within
     * `ahead` (rad) of the way it faces first (it sets off sooner); with fewer than `fewest` spots that fit, it moves to another stretch
     * of the reef edge.
     */
    spots: { across: 8, out: 3, apart: .5, far: 1.6, ahead: .9, fewest: 2 },
    /** Its jet: top speed (units/s); facing the danger, the push and the glide after it (s); the least time between jets, and how often it jets unprompted (s). */
    jet: { speed: .6, brace: .35, push: .55, glide: 1.4, cooldown: 75, every: [120, 240] },
    /** A predator (threat) within this apparent gap startles it into a jet. */
    startle: { threat: .6, near: .3 },
    tone: { calm: [1, 1, 1], glide: [1, 1.05, 1.22], startled: [.82, 1.1, 1.65] } satisfies Record<string, Tone>,
  },
  moray: {
    /** Seconds in its den between outings, and the chance it then moves to its other den (else it stays another while). */
    den: [35, 80], move: .3,
    /** How much of its body stays in the den (share of its length), and how much when a large animal sends it back in. */
    inside: .5, hidden: .82,
    /** Sliding in and out of a den and swimming between dens (units/s); fastest turn (rad/s); a pause inside a den before coming out (s). */
    slide: .16, swim: .2, turnRate: .75, turnAround: [1.5, 3],
    /** Its body lies this high off the bottom; swimming between dens it keeps to this reach. */
    lift: .005, reach: .88,
    /** A large animal (half-length) passing within `near` (apparent gap) of its head sends it back in; it comes out once all are `far` away for `calm` s. */
    retreat: { size: .9, near: .15, far: .5, calm: 3 },
  },
  clownfish: {
    /** How far from the anemone's middle they keep (units), and how far one now and then ventures before darting back. */
    radius: .36, venture: { chance: .12, reach: .7 },
    /** Heights above the bottom (units): over the tentacle tips, and nestled down among them. */
    height: [.2, .32], nestle: .12,
    /** Darting: top speed (units/s), fastest turn (rad/s), a dart's length (units); seconds hovering between darts. */
    dart: .34, turnRate: 3.2, hop: [.08, .3], hover: [.5, 2.2],
    /** How close the second of the pair keeps to the first's next spot (units). */
    mate: [.1, .2],
    /** A large animal (half-length) within `near` (apparent gap) of the anemone sends them down into it, until all are `far` off for `calm` s. */
    wary: { size: .6, near: .45, far: .75, calm: 2 },
  },
  /**
   * The garden eels' colony and the seahorse, which stay where they stand: how high (units) their foot is off the bottom, a hair, so that it never
   * clips it; how much of the bottom's slope they lie along (a share of it, and at most `most` rad); how often (s) they look at the bottom under them again; and
   * the pace (a share of a cruise) their rigs keep up standing still, for the seahorse's fins, which never rest.
   */
  rooted: { lift: .002, lean: { 'garden-eel': 1, 'common-seahorse': 0 }, most: .25, settle: 1, pace: { 'garden-eel': 0, 'common-seahorse': .55 } },
} as const;

/** Each reef animal's own special move (species-moves.ts), made now and then, and when it is tapped; when (s): its first, then every so often; and how long after its mate a clownfish joins in. */
const REEF_MOVES: Record<ReefModel, SpeciesMoveId> = {
  'day-octopus': 'passing-cloud', 'giant-pacific-octopus': 'web-parachute', 'blue-ringed-octopus': 'ring-flash', 'mimic-octopus': 'flatfish-pose', 'coconut-octopus': 'two-arm-walk',
  'flamboyant-cuttlefish': 'neon', 'broadclub-cuttlefish': 'hypnotic-stripes', 'giant-cuttlefish': 'zebra-display', 'giant-moray': 'lean-lunge', 'green-moray': 'crevice-back', 'wolf-eel': 'den-coil',
  clownfish: 'anemone-wriggle', 'garden-eel': 'sink-away', 'common-seahorse': 'greeting-dance',
};
const REEF_ACTS = { first: [30, 70], every: [90, 180], mate: .35 } as const;
/** The states each kind may begin its move from: settled, or about its everyday business. */
const ACT_FROM: Record<Kind, readonly string[]> = { octopus: ['rest', 'crawl', 'pause', 'home', 'face'], cuttlefish: ['hover', 'cruise', 'coast'], moray: ['den'], clownfish: ['hover', 'dart'], rooted: ['rooted'] };

const O = REEF.octopus, F = REEF.cuttlefish, M = REEF.moray, C = REEF.clownfish, R = REEF.rooted;
/** The moray's body length (units; the green moray and the wolf eel are drawn as long): how far its body reaches into and out of a den. */
const length = REEF_SIZE['giant-moray'];

/**
 * How alarming each open-water species is to reef animals (0 to 1): sharks most, then the dolphin
 * (octopus and cuttlefish are its prey); big animals that eat neither barely count.
 */
export const REEF_THREAT: Partial<Record<MarineModel, number>> = {
  'great-white-shark': 1, 'tiger-shark': 1, 'scalloped-hammerhead': .9, shark: .85, 'california-sea-lion': .75, 'bottlenose-dolphin': .65,
  'great-barracuda': .5, 'whale-shark': .3, sailfish: .25, 'reef-manta': .2, manta: .2, 'spotted-eagle-ray': .15, 'mola-mola': .15, 'green-turtle': .1,
  'oceanic-whitetip': .9, 'sperm-whale': .3, 'oceanic-manta': .2, 'humpback-whale': .15, 'leatherback-turtle': .05, 'blue-shark': .85, 'common-minke-whale': .2, 'short-finned-pilot-whale': .3, 'common-dolphin': .6, 'basking-shark': .1, 'spinner-dolphin': .55, 'great-hammerhead': .9, 'shortfin-mako': 1, 'silvertip-shark': .9, 'weedy-seadragon': 0, 'silky-shark': .8, 'queen-angelfish': 0, 'emperor-angelfish': 0, 'moorish-idol': 0, 'french-angelfish': 0, 'blue-tang': 0, 'bluespotted-ribbontail-ray': 0, 'yellow-boxfish': 0, 'clown-triggerfish': 0, 'porcupinefish': 0, 'stoplight-parrotfish': 0, 'oriental-sweetlips': 0, 'star-puffer': 0, 'queen-triggerfish': 0, 'masked-butterflyfish': 0, 'sea-goldie': 0, 'yellowhead-jawfish': 0, 'mandarinfish': 0, 'stonefish': 0, 'leaf-scorpionfish': 0, 'giant-frogfish': 0, 'crocodilefish': 0, 'flying-gurnard': 0, 'munks-devil-ray': .15, 'marbled-ray': .1, 'giant-guitarfish': .3, 'marbled-electric-ray': 0, 'lingcod': 0, 'pygmy-sweeper': 0, 'longnose-hawkfish': 0, 'trumpetfish': 0, 'titan-triggerfish': 0, 'picasso-triggerfish': 0, 'raccoon-butterflyfish': 0, 'bluestreak-cleaner-wrasse': 0,
  orca: 1, 'harbor-seal': .65, 'sea-otter': .55, garibaldi: .05, 'leafy-seadragon': 0,
  'galapagos-shark': .9, 'thresher-shark': .5, 'giant-trevally': .6, 'king-angelfish': 0, 'marine-iguana': 0,
  'chevron-barracuda': .4, 'bowmouth-guitarfish': .3,
  'lemon-shark': .85, 'bull-shark': .9, 'bull-ray': .1, 'cownose-ray': .1, sawfish: .4, tarpon: .3, 'southern-stingray': .1, dugong: 0,
};

/**
 * An open-water animal as the reef animals see it (filled in by marine-motion.ts every step): where it
 * appears (world x, z as the camera sees it) and which way it is heading (a unit vector), how alarming
 * it is, its footprint (half its length and width) and how present it is (fading on a dive).
 */
export type ReefVisitor = { x: number; z: number; hx: number; hz: number; threat: number; size: number; width: number; presence: number };

/** The gap between a point and a visitor's footprint (a capsule along its heading), as the camera sees them. */
export function visitorGap(v: ReefVisitor, x: number, z: number) {
  const along = clamp((x - v.x) * v.hx + (z - v.z) * v.hz, -v.size, v.size);
  return Math.hypot(x - v.x - v.hx * along, z - v.z - v.hz * along) - v.width;
}

/**
 * Moray dens in pairs along the coast, facing each other: a moray lives in the first and now and then
 * swims to the other (and later back). Degrees around the island (0 to the right of the view, 90 toward
 * the camera), and how far out on the shelf (reach). Clear of the corals, the reef rock and the islets.
 */
const MORAY_DENS = [
  [{ angle: 165, reach: .7 }, { angle: 226, reach: .74 }],
  [{ angle: 256, reach: .92 }, { angle: 310, reach: .95 }],
] as const;
/** The rocks octopuses live by, the roomiest stretches of shelf first (a fourth octopus shares the first's rock, resting on its other side). */
const OCTOPUS_ROCKS = [{ angle: 95, reach: .66 }, { angle: 340, reach: .66 }, { angle: 125, reach: .66 }] as const;
/** The middle of each cuttlefish's stretch of reef edge (degrees; a fourth shares the first's). */
const CUTTLEFISH_REEFS = [0, 205, 100] as const;
/** Anemones clownfish live in, on open stretches of shelf clear of the corals, rocks and dens (a third shares the first). */
const ANEMONES = [{ angle: 70, reach: .7 }, { angle: 195, reach: .7 }] as const;
/**
 * Where the garden eels and the seahorse stand: the nearest open sand to `angle` (degrees, as the dens'), at the first of `reach` that has room:
 * a clear stretch of the shelf (or of the reef's lagoon) between the octopuses' rocks and the dens. They face nearly out to sea, where the current
 * comes from (`face`, rad from it), side on to the camera.
 */
const ROOTS: Record<'garden-eel' | 'common-seahorse', { angle: number; reach: readonly number[]; face: number }> = {
  'garden-eel': { angle: 40, reach: [1.06, 1, .94, .7, .74, .78, .84], face: .35 },
  'common-seahorse': { angle: 20, reach: [.78, .74, .82, .7, .86], face: .15 },
};
type RootedModel = keyof typeof ROOTS;
/**
 * What makes sand open enough for them (`spotFor`): steps (degrees) either way of their own angle, and how many; the water over them (units) above
 * the most any of them stands; the most the bottom may rise and fall under them; how much of their reach nothing may stand in; and the room to the
 * rocks, dens and anemones.
 */
const OPEN_SAND = { step: 3, steps: 9, over: .02, uneven: .15, core: .6, rocks: .05 };
/** The anemone (reef-anemone.tsx draws it): its tentacles' reach from its middle and their tips' height off the bottom (units). */
export const REEF_ANEMONE = { radius: .46, height: .17 };
/**
 * Rocks: the boulder over a moray's den (radius, height) and its mouth's distance from the boulder's
 * middle, which keeps the moray's body entering the rock inside it; an octopus rests this far beside
 * its rock.
 */
export const REEF_ROCK = { radius: .24, height: .34, mouth: .16, rest: .5 };

/** A rock on the reef. */
export type ReefRock = {
  /** Where it sits (world x, z) and the bottom's height there (world y). */
  x: number; z: number; floor: number;
  /** A moray's den, the rock an octopus lives by, or clownfish's anemone. */
  kind: 'den' | 'rock' | 'anemone';
  /** A den's mouth and the way it opens; for a rock, the spot beside it where its octopus rests, facing away; for an anemone, its middle. */
  spotX: number; spotZ: number; dirX: number; dirZ: number;
};

/** A place on the shelf: where it is, the way out to sea (unit), the bottom's height there and its reach. */
export type Place = { x: number; z: number; nx: number; nz: number; floor: number; reach: number };
const reachOn = (polygons: Float32Array[], x: number, z: number) => { const d = shoreDistance(polygons, x, z); return d > 0 ? d / shelfStretch(x, z) : d; };
/**
 * Where `reach` is along the ray at `angle` (degrees) from the main island's middle, and the bottom's
 * height there exactly as the seabed is drawn (islets included; the Coral Reef's lagoon on `shape`'s).
 */
export function locate(polygons: Float32Array[], angle: number, reach: number, shape: IslandShape = 'reef'): Place {
  const main = polygons.slice(0, 1), a = angle * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a);
  let lo = 0, hi = 9;
  for (let i = 0; i < 26; i++) { const mid = (lo + hi) / 2; if (reachOn(main, ux * mid, uz * mid) < reach) lo = mid; else hi = mid; }
  const x = ux * lo, z = uz * lo, h = .02;
  const nx = shoreDistance(main, x + h, z) - shoreDistance(main, x - h, z), nz = shoreDistance(main, x, z + h) - shoreDistance(main, x, z - h);
  const n = Math.hypot(nx, nz) || 1;
  return { x, z, nx: nx / n, nz: nz / n, floor: bottomAt(polygons, x, z, shape), reach };
}
/** The bottom's height at (x, z) in the island's frame, exactly as the seabed is drawn (islets included; the Coral Reef's lagoon on `shape`'s). */
export const bottomAt = (polygons: Float32Array[], x: number, z: number, shape: IslandShape = 'reef') =>
  seabedProfile(reachOn(polygons, x, z), OCEAN, shape === 'reef' ? { x, z } : undefined).floor;

/**
 * The reef's rocks at a level: each moray's pair of dens (mouths facing each other along the coast,
 * turned a little out to sea) and each octopus's rock with its resting spot on the side facing the
 * camera. Islands grow with the level, so the rocks move out with them.
 */
const rockCache = new Map<string, { dens: ReefRock[][]; rocks: ReefRock[]; anemones: ReefRock[] }>();
export function reefRocks(level: number, morays: number, octopuses: number, anemones = 0, shape: IslandShape = 'reef') {
  // Found once per island, level and count (the simulation and the scene's rocks both ask).
  const key = `${shape}:${level}:${morays}:${octopuses}:${anemones}`, cached = rockCache.get(key);
  if (cached) return cached;
  const polygons = shorePolygons(level, 24, shape), main = polygons.slice(0, 1);
  const props = seabedProps(level, shape);
  const clearance = (x: number, z: number) => Math.min(...props.map(([px, pz]) => Math.hypot(px - x, pz - z)));
  // Two dens per moray (only two species share the moray's model; any more would share dens).
  const dens = Array.from({ length: morays }, (_, i) => MORAY_DENS[i % MORAY_DENS.length]).map((pair) => {
    const [a, b] = pair.map((p) => locate(polygons, p.angle, p.reach, shape));
    return [a, b].map((p, i): ReefRock => {
      const other = i ? a : b;
      // Along the coast toward the other den, turned in or out so that the moray, coming straight out of
      // the den along its mouth, keeps to the shelf (the coast curves away from a straight line).
      let tx = -p.nz, tz = p.nx;
      if (tx * (other.x - p.x) + tz * (other.z - p.z) < 0) { tx = -tx; tz = -tz; }
      let dx = tx, dz = tz, best = Infinity;
      for (let turn = -.6; turn <= .3; turn += .05) {
        const c = Math.cos(turn), s = Math.sin(turn), ux = tx * c + p.nx * s, uz = tz * c + p.nz * s;
        const off = Math.max(...[.8, 1.4, 2].map((t) => Math.abs(reachOn(main, p.x + ux * t, p.z + uz * t) - p.reach - .04)));
        if (off < best) { best = off; dx = ux; dz = uz; }
      }
      return { x: p.x, z: p.z, floor: p.floor, kind: 'den', spotX: p.x + dx * REEF_ROCK.mouth, spotZ: p.z + dz * REEF_ROCK.mouth, dirX: dx, dirZ: dz };
    });
  });
  const taken: { x: number; z: number }[] = [];
  const rocks = Array.from({ length: octopuses }, (_, i): ReefRock => {
    const spec = OCTOPUS_ROCKS[i % OCTOPUS_ROCKS.length], p = locate(polygons, spec.angle, spec.reach, shape);
    // Beside the rock along the coast: on the side nearer the camera, unless a coral is in the way there
    // (a second octopus at the same rock takes the other side).
    let tx = -p.nz, tz = p.nx;
    if (tz < 0) { tx = -tx; tz = -tz; }
    const room = (side: number) => clearance(p.x + side * tx * REEF_ROCK.rest, p.z + side * tz * REEF_ROCK.rest);
    if (room(1) < .85 && room(-1) > room(1)) { tx = -tx; tz = -tz; }
    if (Math.floor(i / OCTOPUS_ROCKS.length) % 2) { tx = -tx; tz = -tz; }
    // Nor beside one resting by the next rock along (the first and the third are near each other): then the other side, if that is any farther.
    const near = (side: number) => Math.min(9, ...taken.map((o) => Math.hypot(p.x + side * tx * REEF_ROCK.rest - o.x, p.z + side * tz * REEF_ROCK.rest - o.z)));
    if (near(1) < .9 && near(-1) > near(1)) { tx = -tx; tz = -tz; }
    // And never on a later level's islet, which may come up right beside the rock.
    const wet = (side: number) => (polygons.length > 1 ? shoreDistance(polygons.slice(1), p.x + side * tx * REEF_ROCK.rest, p.z + side * tz * REEF_ROCK.rest) : 9);
    if (wet(1) < .3 && wet(-1) > wet(1)) { tx = -tx; tz = -tz; }
    taken.push({ x: p.x + tx * REEF_ROCK.rest, z: p.z + tz * REEF_ROCK.rest });
    return { x: p.x, z: p.z, floor: p.floor, kind: 'rock', spotX: p.x + tx * REEF_ROCK.rest, spotZ: p.z + tz * REEF_ROCK.rest, dirX: tx, dirZ: tz };
  });
  const homes = Array.from({ length: anemones }, (_, i): ReefRock => {
    const spec = ANEMONES[i % ANEMONES.length], p = locate(polygons, spec.angle, spec.reach, shape);
    return { x: p.x, z: p.z, floor: p.floor, kind: 'anemone', spotX: p.x, spotZ: p.z, dirX: -p.nz, dirZ: p.nx };
  });
  const result = { dens, rocks, anemones: homes };
  rockCache.set(key, result);
  return result;
}

type Arrival = { stage: 'offstage' | 'entering' | 'arrived'; since: number };
type State =
  // Octopus
  | 'rest' | 'crawl' | 'home' | 'face' | 'pause' | 'aim' | 'jet' | 'glide' | 'settle' | 'emerge'
  // Cuttlefish
  | 'hover' | 'cruise' | 'brace' | 'push' | 'coast' | 'enter'
  // Moray
  | 'den' | 'retreat' | 'return' | 'leave' | 'swim' | 'approach' | 'go-in' | 'inside' | 'come-out'
  // Clownfish (and 'hover', as the cuttlefish)
  | 'dart' | 'nestle'
  // The garden eels and the seahorse
  | 'rooted';

type Dweller = {
  kind: Kind; model: ReefModel; lane: number;
  /** World x, z; height above the swimming level (like the open-water animals'); heading (rad); signed speed (negative: backward, as in a jet). */
  x: number; z: number; y: number; heading: number; speed: number; turn: number; climb: number; bank: number; pitch: number;
  previous: { x: number; z: number; y: number; heading: number; bank: number; pitch: number };
  state: State; since: number; length: number;
  /** Where it is going (x, z, and for the cuttlefish a height), and a heading to take (a jet's, a den's). */
  tx: number; tz: number; ty: number; aim: number;
  /** Octopus: walks left in this outing, the jet's speed. Cuttlefish: 1 while it hovers with its next spot chosen. Moray: which of its dens it is at or going to. */
  legs: number; jetSpeed: number; den: number;
  /** No jet before this time (s); how alarmed it is (0 or 1), and since when calm again (s). */
  nextJet: number; alarm: number; calm: number;
  /** Height off the bottom it eases toward (octopus jets), and the rig inputs. */
  lift: number; rest: number; jet: number; ground: number;
  /** Its color now, and how much of its body is out of sight (from the tail, from the head). */
  tone: [number, number, number]; hide: [number, number];
  /** Its zone's middle (rad around the island), and its rock (an octopus's, or clownfish's anemone) or dens. */
  angle: number; rock: ReefRock | null; dens: ReefRock[];
  /** A cuttlefish's hover spots over its stretch of reef edge (x, z, and the heights it may hover at there), found as it takes it up. */
  spots: { x: number; z: number; low: number; high: number }[];
  /** A clownfish's mate: the second of a pair has the first here (null for the first, and every other animal). */
  first: Dweller | null;
  /** Arriving as a new discovery: fading in (0 to 1). */
  arrival: Arrival | null; fade: number;
  /** Its place in its kind's list of dens, rocks, anemones or reef edges (reefRocks); and, leaving the island, seconds since it began to (null otherwise). */
  slot: number; leaving: number | null;
  /**
   * Its special move under way (REEF_MOVES): how long it has run (s), the side it is made to, how far it has turned it (rad) and moved it (body
   * lengths), and where it stood and how it lay as it began. The move's pose now; when its next is due (s), and how many it has made.
   */
  act: { act: Act; since: number; side: number; turned: number; moved: number; y: number; pitch: number; bank: number; rest: number } | null;
  acting: ActPose; nextAct: number; acts: number;
  /** Choices made so far (each roll is indexed by this). */
  rolls: number;
  pose: MarinePose;
};

/** Seconds an arrival may take at most; then it counts as arrived anyway. */
const ARRIVAL_LIMIT = 30;
const OFFSTAGE = { depth: 1, surfacing: false, y: SWIM_LEVEL, opacity: 0, visible: false };

/**
 * The reef's animals on the island. `members` are reef species only (marine-motion.ts hands them
 * over); `arriving` lanes wait out of sight until arrive() brings them in.
 */
export function createReefLife(members: readonly { model: ReefModel; lane: number }[], level: number, options: {
  seed?: number; arriving?: readonly number[]; shape?: IslandShape;
  /** `false`: no special moves of their own accord (tapped, they still make them): for tests of their everyday lives. */
  acts?: boolean;
  /** The bare seabed exactly as it is drawn (seabed.ts, `exact`), for the animals that lie on it; else the formula it is drawn from. */
  bottom?: () => (x: number, z: number) => number;
  /** How much stands on the bottom at a point (units: a coral head, a rock): the garden eels and the seahorse settle where nothing does. */
  stands?: () => (x: number, z: number) => number;
} = {}) {
  const seed = options.seed ?? 0, shape = options.shape ?? 'reef';
  let current = level, scale = islandScale(level);
  let field: ShoreField = createShoreField(level, shape);
  let time = 0;
  const count = (kind: Kind) => members.filter((m) => REEF_SPECIES[m.model] === kind).length;
  /**
   * The places of each kind laid out: those taken now, and those left by animals whose turn ended (`held`, one past the last of each
   * kind). A rock, den or anemone, once an animal has lived there, stays (and stays drawn: `placed`) when its animal's turn ends, for the
   * next of its kind to move in; one whose species is deleted from the collection goes with it, unless another needs it.
   */
  // (the places taken at the start are the first of each kind, in order: see join())
  const placed: Record<Kind, number> = { moray: count('moray'), octopus: count('octopus'), clownfish: count('clownfish'), cuttlefish: count('cuttlefish'), rooted: count('rooted') };
  const held: Record<Kind, number> = { moray: 0, octopus: 0, clownfish: 0, cuttlefish: 0, rooted: 0 };
  let layout = reefRocks(level, placed.moray, placed.octopus, placed.clownfish, shape);
  /** Every rock (each moray's dens, each octopus's rock, each clownfish pair's anemone). */
  let rocks = layout.dens.flat().concat(layout.rocks, layout.anemones);
  /** Corals and the reef rock (always counted, whatever the level shows): reef animals keep clear of them. */
  let props = seabedProps(level, shape).map(([x, z]) => ({ x, z }));
  const range = (d: Dweller, [low, high]: readonly [number, number]) => low + (high - low) * roll(d);
  function roll(d: Dweller) {
    const v = Math.sin((d.lane * 7.31 + seed * 97.3 + 3.7) * 91.7 + d.rolls++ * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  }

  // --- The seabed and the island, as these animals need them ---
  /** The seabed's distance from the shore here (reach) and the bottom's height (world y), as the seabed is drawn (on the field's grid). */
  const reach = (x: number, z: number) => { const d = field.shore(x, z); return d > 0 ? d / shelfStretch(x, z) : d; };
  const formula = (x: number, z: number) => seabedProfile(reach(x, z), OCEAN, shape === 'reef' ? { x, z } : undefined).floor;
  const floor = (x: number, z: number) => (options.bottom ? options.bottom()(x, z) : formula(x, z));
  /**
   * The height (above the swimming level) an animal's middle holds its body clear of the bare bottom: its
   * keel over the bottom under it, its arms, fins and tail over the bottom out at their reach, turned as it
   * is (the hulls are in marine-bodies.ts). The octopus and the moray lie on the bottom by this.
   */
  const ground = { floor };
  const clear = (model: ReefModel, x: number, z: number, heading: number, pitch = 0, roll = 0) => lowestMiddle(ground, hullOf(model), 0, x, z, heading, pitch, roll) - SWIM_LEVEL;
  /** How far toward the viewer something this high (above the swimming level) appears shifted (see apparentShift). */
  const shiftAt = (y: number) => .4 - .5 * (y + .02);
  /**
   * Its apparent distance from the island's shore (what the camera shows against the beach), on the
   * steering field, which blends the islets in: near one, it keeps a little farther off.
   */
  const apparent = (x: number, z: number, y: number) => field.island(x, z + shiftAt(y)).distance;
  /** Where `reach` is along the ray at `angle` (rad) from the island's middle. */
  function pointAt(angle: number, target: number) {
    const ux = Math.cos(angle), uz = Math.sin(angle);
    let lo = .5, hi = 8;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (reach(ux * mid, uz * mid) < target) lo = mid; else hi = mid; }
    return { x: ux * lo, z: uz * lo };
  }

  const dwellers: Dweller[] = [];
  const dweller = (model: ReefModel, lane: number, arriving: boolean): Dweller => ({
    kind: REEF_SPECIES[model], model, lane, x: 0, z: 0, y: 0, heading: 0, speed: 0, turn: 0, climb: 0, bank: 0, pitch: 0,
    previous: { x: 0, z: 0, y: 0, heading: 0, bank: 0, pitch: 0 }, state: 'rest', since: 0, length: 0,
    tx: 0, tz: 0, ty: 0, aim: 0, legs: 0, jetSpeed: 0, den: 0, nextJet: 0, alarm: 0, calm: -Infinity,
    lift: 0, rest: 0, jet: 0, ground: 1, tone: [1, 1, 1], hide: [0, 0],
    angle: 0, rock: null, dens: [], spots: [], first: null, act: null, acting: restingPose(), nextAct: Infinity, acts: 0, arrival: arriving ? { stage: 'offstage', since: 0 } : null, fade: 1, rolls: 0, slot: 0, leaving: null,
    pose: { x: 0, y: 0, z: 0, heading: 0, bank: 0, effort: 1, pace: 0, turn: 0, speed: 0, climb: 0, pitch: 0, air: 0, rest: 0, jet: 0, ground: 1, tone: [1, 1, 1], hide: [0, 0] },
  });
  /** Its den, rock, anemone or stretch of reef edge, by its place in its kind's list (a clownfish's mate shares the first's). */
  function home(d: Dweller) {
    if (d.kind === 'octopus') { d.rock = layout.rocks[d.slot]; d.angle = Math.atan2(d.rock.z, d.rock.x); }
    else if (d.kind === 'moray') { d.dens = layout.dens[d.slot]; d.angle = Math.atan2(d.dens[0].z, d.dens[0].x); }
    else if (d.kind === 'clownfish') { d.rock = d.first ? d.first.rock : layout.anemones[d.slot]; d.angle = Math.atan2(d.rock!.z, d.rock!.x); }
    else if (d.kind === 'rooted') root(d);
    else settleStretch(d);
  }
  /** The open sand each stands on, found once for each level. */
  const plots = new Map<string, Place>();
  function plot(model: RootedModel): Place {
    const key = `${current}:${model}`, found = plots.get(key);
    if (found) return found;
    const { angle, reach: outs } = ROOTS[model], hull = hullOf(model), size = Math.max(hull.width, hull.length), polygons = shorePolygons(current, 24, shape);
    const { dens, rocks: stones, anemones } = reefRocks(current, 2, 3, 2, shape), stands = options.stands?.();
    // (rocks and dens as macro-life.ts counts them, a den's moray lying out of it; its tentacles for an anemone)
    const near = [...dens.flat().flatMap((r) => [{ x: r.x, z: r.z, room: .36 }, { x: r.spotX + r.dirX * .4, z: r.spotZ + r.dirZ * .4, room: .45 }]), ...stones.map((r) => ({ x: r.x, z: r.z, room: .3 })), ...anemones.map((r) => ({ x: r.x, z: r.z, room: REEF_ANEMONE.radius }))];
    const open = (p: Place) => {
      if (near.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.room + size + OPEN_SAND.rocks)) return false;
      let low = Infinity, high = -Infinity;
      for (let k = 0; k < 8; k++) for (const share of [0, .5, 1]) {
        const ux = Math.cos(k * Math.PI / 4) * size * share, uz = Math.sin(k * Math.PI / 4) * size * share, f = floor(p.x + ux, p.z + uz);
        low = Math.min(low, f); high = Math.max(high, f);
        if (stands && stands(p.x + ux * OPEN_SAND.core, p.z + uz * OPEN_SAND.core) > .01) return false;
      }
      return high - low < OPEN_SAND.uneven && OCEAN.surfaceLevel - high > hull.keel + hull.crest + OPEN_SAND.over;
    };
    let best: Place | null = null;
    for (let k = 0; k <= 2 * OPEN_SAND.steps && !best; k++) for (const out of outs) {
      const p = locate(polygons, angle + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * OPEN_SAND.step, out, shape);
      if (open(p)) { best = p; break; }
    }
    // (nowhere: its own angle, on the shelf)
    best ??= locate(polygons, angle, .7, shape);
    plots.set(key, best);
    return best;
  }
  /** The garden eels' or the seahorse's place, facing the way it always does. */
  function root(d: Dweller) {
    const p = plot(d.model as RootedModel), { face } = ROOTS[d.model as RootedModel];
    d.x = d.tx = p.x; d.z = d.tz = p.z; d.angle = Math.atan2(p.z, p.x);
    d.heading = wrap(Math.atan2(p.nx, p.nz) + face);
  }
  /** Set it on the bottom where it stands, lying along its slope as far as it does (REEF.rooted). */
  function stand(d: Dweller) {
    const hull = hullOf(d.model), lean = R.lean[d.model as RootedModel], s = Math.sin(d.heading), c = Math.cos(d.heading);
    // The bottom under its front and back, and either side.
    const rise = (ax: number, az: number, far: number) => Math.atan2(floor(d.x + ax * far, d.z + az * far) - floor(d.x - ax * far, d.z - az * far), 2 * far);
    d.pitch = clamp(-lean * rise(s, c, .75 * hull.length), -R.most, R.most);
    d.bank = clamp(lean * rise(c, -s, .85 * hull.width), -R.most, R.most);
    d.y = clear(d.model, d.x, d.z, d.heading, d.pitch, d.bank) + R.lift;
  }
  /**
   * A cuttlefish's stretch of reef edge, and its hover spots on it: its own stretch (CUTTLEFISH_REEFS), or, where that has too little room
   * for it to glide between (an islet, the beach seen close, the crest's foot), the next stretch round the island that has.
   */
  function settleStretch(d: Dweller) {
    const own = CUTTLEFISH_REEFS[d.slot % CUTTLEFISH_REEFS.length] * Math.PI / 180;
    for (let k = 0; k < 24; k++) {
      // (its own, then a step either way, farther and farther round)
      const angle = own + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI / 12;
      const spots = spotsAt(angle, d.model);
      if (spots.length >= F.spots.fewest) { d.angle = angle; d.spots = spots; return; }
    }
    // (none anywhere: its own stretch, and the middle of it to hover at)
    const p = pointAt(own, (F.reach[0] + F.reach[1]) / 2), [low, high] = heights(d.model, p.x, p.z);
    d.angle = own; d.spots = [{ x: p.x, z: p.z, low, high }];
  }
  /** Each stretch's spots, found once for each level (they depend on the island and the seabed alone; layOut asks again at every change of who is on the reef). */
  const spotsFound = new Map<string, Dweller['spots']>();
  /** The spots a cuttlefish could hover at over the stretch of reef edge about `angle`: over the edge, clear of the island as seen, its body clear of the bottom within its band. */
  function spotsAt(angle: number, model: ReefModel) {
    const key = `${current}:${model}:${angle}`, found = spotsFound.get(key);
    if (found) return found;
    const spots: Dweller['spots'] = [], { across, out } = F.spots;
    spotsFound.set(key, spots);
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < out; j++) {
        const p = pointAt(angle + (i / (across - 1) - .5) * 2 * F.spread * .9, F.reach[0] + (F.reach[1] - F.reach[0]) * (j + .5) / out);
        if (!edgeRoom(angle, p.x, p.z)) continue;
        const [low, high] = heights(model, p.x, p.z);
        // Not where its body must ride above its band to clear the bottom (the foot of the reef's crest, or the lagoon by the beach: its back would be out of the water).
        if (low + SWIM_LEVEL > F.height[1] + .06) continue;
        spots.push({ x: p.x, z: p.z, low, high });
      }
    }
    return spots;
  }
  /** The first place of its kind no animal on the island has: where a newcomer of that kind lives. */
  const freeSlot = (kind: Kind) => { let k = 0; while (dwellers.some((o) => o.kind === kind && !o.first && o.slot === k)) k++; return k; };
  /** How many places of each kind are taken now: up to the last one taken (a place left by an animal that has gone, below another, counts). */
  function counts() {
    const n = { moray: 0, octopus: 0, clownfish: 0, cuttlefish: 0, rooted: 0 };
    for (const d of dwellers) if (!d.first) n[d.kind] = Math.max(n[d.kind], d.slot + 1);
    return n;
  }
  /** The rocks for every place laid out (each place is where it always is, however many there are), and everyone at its own. */
  function layOut() {
    const n = counts();
    for (const kind of Object.keys(placed) as Kind[]) placed[kind] = Math.max(held[kind], n[kind]);
    layout = reefRocks(current, placed.moray, placed.octopus, placed.clownfish, shape);
    rocks = layout.dens.flat().concat(layout.rocks, layout.anemones);
    for (const d of dwellers) home(d);
  }
  /** A species of the reef's (and a clownfish's mate) in the next free place of its kind. */
  function join(model: ReefModel, lane: number, arriving: boolean): Dweller[] {
    const kind = REEF_SPECIES[model], d = dweller(model, lane, arriving);
    d.slot = freeSlot(kind);
    const made = [d];
    // Clownfish live in pairs: the second has a follower's lane, and the first's anemone.
    if (kind === 'clownfish') {
      const mate = dweller(model, followerLane(lane, 1), arriving);
      mate.first = d;
      made.push(mate);
    }
    dwellers.push(...made);
    return made;
  }
  for (const member of members) join(member.model, member.lane, !!options.arriving?.includes(member.lane));
  for (const d of dwellers) home(d);
  /** It begins in its place, settled (or, arriving, out of sight there). */
  function begin(d: Dweller) {
    settleIn(d);
    if (d.arrival) d.fade = 0;
    remember(d);
    publishOne(d, 1);
  }
  for (const d of dwellers) begin(d);
  const byLane = new Map<number, Dweller>();
  const swimmers: { model: MarineModel; lane: number; leader: number; index: number }[] = [];
  /** How many times who is on the reef has changed (an animal joining or gone). */
  let version = 0;
  function roster() {
    byLane.clear();
    for (const d of dwellers) byLane.set(d.lane, d);
    swimmers.length = 0;
    swimmers.push(...dwellers.map((d) => ({ model: d.model as MarineModel, lane: d.lane, leader: d.first?.lane ?? d.lane, index: d.first ? 1 : 0 })));
    version++;
  }
  roster();
  /** Take an animal (and a clownfish's mate) off the reef, its place kept laid out (`keep`: its turn ended) or given up (deleted). */
  function drop(d: Dweller, keep: boolean) {
    if (keep) held[d.kind] = Math.max(held[d.kind], d.slot + 1);
    for (let i = dwellers.length - 1; i >= 0; i--) if (dwellers[i] === d || dwellers[i].first === d) dwellers.splice(i, 1);
    layOut();
    roster();
  }
  /**
   * Seconds a leaving reef animal takes to fade out where it is (a moray into its den), easing: it dims at once, then slowly goes
   * (about a third gone in its first second, an eighth left for its last). Its rock, den or anemone stays.
   */
  const LEAVE_FADE = 3.9;

  /** Place an animal in its usual spot, settled: the octopus resting by its rock, the moray in its den, the cuttlefish hovering. */
  function settleIn(d: Dweller) {
    d.speed = 0; d.turn = 0; d.climb = 0; d.rolls += 1;
    if (d.kind === 'octopus') {
      const r = d.rock!;
      d.x = r.spotX; d.z = r.spotZ; d.heading = Math.atan2(r.dirX, r.dirZ);
      set(d, 'rest', range(d, REEF.octopus.rest));
      d.legs = Math.round(range(d, REEF.octopus.legs));
      d.nextJet = time + range(d, [8, 25]);
      d.rest = 1; d.lift = 0;
    } else if (d.kind === 'moray') {
      inDen(d, REEF.moray.inside);
      set(d, 'den', range(d, REEF.moray.den));
      d.rest = 1;
    } else if (d.kind === 'clownfish') {
      // Hovering over the anemone, the pair a little apart.
      const r = d.rock!, side = d.first ? -1 : 1;
      d.x = r.x + side * r.dirX * .1; d.z = r.z + side * r.dirZ * .1;
      d.ty = C.height[0] + (C.height[1] - C.height[0]) * roll(d);
      d.y = r.floor - SWIM_LEVEL + d.ty;
      d.heading = Math.atan2(r.dirX, r.dirZ) + (roll(d) - .5) * 2;
      d.aim = d.heading;
      set(d, 'hover', range(d, C.hover));
    } else if (d.kind === 'rooted') {
      stand(d);
      set(d, 'rooted');
    } else {
      const spot = hoverSpot(d);
      d.x = spot.x; d.z = spot.z; d.y = spot.y; d.ty = spot.y;
      d.heading = d.angle + Math.PI / 2 + (roll(d) - .5);
      hover(d, range(d, REEF.cuttlefish.hover));
      d.nextJet = time + range(d, REEF.cuttlefish.jet.every);
    }
    d.hide[1] = 0;
    if (d.kind !== 'moray') d.hide[0] = 0;
    if (d.kind === 'octopus' || d.kind === 'moray') d.y = clear(d.model, d.x, d.z, d.heading) + (d.kind === 'moray' ? REEF.moray.lift : REEF.octopus.lift);
    const tone = d.kind === 'octopus' ? REEF.octopus.tone.rest : REEF.cuttlefish.tone.calm;
    d.tone[0] = tone[0]; d.tone[1] = tone[1]; d.tone[2] = tone[2];
  }
  function set(d: Dweller, state: State, length = 0) { d.state = state; d.since = 0; d.length = length; }
  function remember(d: Dweller) {
    const p = d.previous;
    p.x = d.x; p.z = d.z; p.y = d.y; p.heading = d.heading; p.bank = d.bank; p.pitch = d.pitch;
  }

  /** The nearest alarming visitor's apparent gap from `x, z`, among those at least `threat` and `size`. */
  function gap(x: number, z: number, threat: number, size: number, visitors: readonly ReefVisitor[]) {
    let best = Infinity;
    for (const v of visitors) if (v.presence >= .5 && v.threat >= threat && v.size >= size) best = Math.min(best, visitorGap(v, x, z));
    return best;
  }
  /** Turn toward `heading` at up to `rate` (rad/s), easing in and out of turns. */
  function turnToward(d: Dweller, heading: number, rate: number, dt: number, gain = 1.6) {
    const want = clamp(wrap(heading - d.heading) * gain, -rate, rate);
    d.turn += (want - d.turn) * ease(5, dt);
    d.heading = wrap(d.heading + d.turn * dt);
  }
  function move(d: Dweller, dt: number) {
    d.x += Math.sin(d.heading) * d.speed * dt;
    d.z += Math.cos(d.heading) * d.speed * dt;
  }
  /** Ease toward a color state. */
  function look(d: Dweller, tone: Tone, dt: number, rate = 1.2) {
    const k = ease(rate, dt);
    for (let i = 0; i < 3; i++) d.tone[i] += (tone[i] - d.tone[i]) * k;
  }

  // --- Octopus ---
  /** Ground an octopus may be on: its patch of shelf, its arms clear of the beach (as seen), of corals and rocks (it may stay close by its own). */
  function octopusGround(d: Dweller, x: number, z: number) {
    const r = reach(x, z);
    if (r < O.reach[0] + (d.model === 'giant-pacific-octopus' ? O.tall : 0) || r > O.reach[1] || Math.abs(wrap(Math.atan2(z, x) - d.angle)) > O.spread) return false;
    if (apparent(x, z, floor(x, z) - SWIM_LEVEL + O.lift) < O.clear) return false;
    // (its own arms' reach: a small one fits where the day octopus does not)
    const radius = O.radius * REEF_SIZE[d.model] / REEF_SIZE['day-octopus'];
    for (const p of props) if (Math.hypot(p.x - x, p.z - z) < .25 + radius * .8) return false;
    for (const rock of rocks) {
      if (Math.hypot(rock.x - x, rock.z - z) < REEF_ROCK.radius + (rock === d.rock ? .2 : radius * .8)) return false;
    }
    return true;
  }
  /** Room for it here: good ground, and well clear of the other reef animals on the bottom (and where they are going). */
  function octopusRoom(d: Dweller, x: number, z: number) {
    if (!octopusGround(d, x, z)) return false;
    for (const o of dwellers) {
      if (o === d || o.kind === 'cuttlefish' || o.arrival?.stage === 'offstage') continue;
      // (a unit between two day octopuses; smaller ones need less)
      const apart = o.kind === 'octopus' ? (REEF_SIZE[d.model] + REEF_SIZE[o.model]) / (2 * REEF_SIZE['day-octopus']) : 1;
      if (Math.hypot(o.x - x, o.z - z) < apart || (o.kind === 'octopus' && Math.hypot(o.tx - x, o.tz - z) < apart)) return false;
      if (o.kind === 'moray') for (const den of o.dens) if (Math.hypot(den.spotX + den.dirX * .4 - x, den.spotZ + den.dirZ * .4 - z) < .9) return false;
    }
    return true;
  }
  /** Room all along the way from where it is to `x, z` (its first stretch aside: it may be starting beside its rock). */
  function octopusPath(d: Dweller, x: number, z: number) {
    for (const t of [.35, .65, 1]) if (!octopusRoom(d, d.x + (x - d.x) * t, d.z + (z - d.z) * t)) return false;
    return true;
  }
  /** A spot to walk to on its patch (on its own side of its rock, so its walks never cross it), a short way off; false when none has room. */
  function planWalk(d: Dweller) {
    const side = Math.sign(wrap(Math.atan2(d.rock!.spotZ, d.rock!.spotX) - d.angle)) || 1;
    for (let i = 0; i < 10; i++) {
      const p = pointAt(d.angle + side * O.spread * (.15 + .85 * roll(d)), O.reach[0] + .03 + (O.reach[1] - O.reach[0] - .06) * roll(d));
      const distance = Math.hypot(p.x - d.x, p.z - d.z);
      if (distance < .3 || distance > 1.1 || !octopusPath(d, p.x, p.z)) continue;
      d.tx = p.x; d.tz = p.z;
      set(d, 'crawl');
      return true;
    }
    return false;
  }
  /** A short jet, mantle first (backward), if there is room behind it: it first turns a little to line up. */
  function planJet(d: Dweller) {
    // (nor ever with its shell in its arms)
    if (d.model === 'coconut-octopus') return false;
    const distance = range(d, O.jet.distance);
    for (const turn of [0, .35, -.35, .7, -.7]) {
      const heading = d.heading + turn, x = d.x - Math.sin(heading) * distance, z = d.z - Math.cos(heading) * distance;
      if (!octopusPath(d, x, z)) continue;
      d.aim = heading; d.tx = x; d.tz = z;
      // Push and glide together cover about .58 units at the base speed.
      d.jetSpeed = O.jet.speed * distance / .58;
      d.nextJet = time + O.jet.cooldown * (1 + roll(d));
      set(d, 'aim');
      return true;
    }
    return false;
  }
  function goHome(d: Dweller) {
    d.tx = d.rock!.spotX; d.tz = d.rock!.spotZ;
    set(d, 'home');
  }
  /** What next after a walk, a pause or a jet: another walk, a pause, a jet, or back to its rock. */
  function nextLeg(d: Dweller) {
    if (d.legs <= 0) { goHome(d); return; }
    d.legs--;
    if (d.state === 'crawl' && roll(d) < O.pause.chance) { set(d, 'pause', range(d, O.pause.time)); return; }
    if (time >= d.nextJet && roll(d) < O.jet.chance && planJet(d)) return;
    if (!planWalk(d)) goHome(d);
  }
  function stepOctopus(d: Dweller, visitors: readonly ReefVisitor[], dt: number) {
    const danger = gap(d.x, d.z + shiftAt(d.y), O.wary.threat, O.wary.size, visitors);
    d.alarm = d.alarm ? (danger < O.wary.far ? 1 : 0) : (danger < O.wary.near ? 1 : 0);
    const still = d.alarm && d.state !== 'jet' && d.state !== 'glide' && d.state !== 'settle';
    let speed = 0, rest = 0, jet = 0, ground = 1, lift = 0;
    switch (d.state) {
      case 'emerge':
      case 'crawl':
      case 'home': {
        const dx = d.tx - d.x, dz = d.tz - d.z, distance = Math.hypot(dx, dz), heading = Math.atan2(dx, dz);
        turnToward(d, heading, O.turnRate, dt);
        // It turns before it walks off, and slows as it arrives.
        speed = O.crawl * smoothstep(.2, .85, Math.cos(wrap(heading - d.heading))) * smoothstep(0, .12, distance) * (d.state === 'emerge' ? 1.5 : 1);
        if (distance < .03 || d.since > 40) {
          if (d.state === 'crawl') nextLeg(d);
          else { d.aim = Math.atan2(d.rock!.dirX, d.rock!.dirZ); set(d, 'face'); }
        }
        break;
      }
      case 'face':
        turnToward(d, d.aim, O.turnRate * 1.3, dt);
        if (Math.abs(wrap(d.aim - d.heading)) < .12 || d.since > 5) {
          set(d, 'rest', range(d, O.rest));
          d.legs = Math.round(range(d, O.legs));
        }
        break;
      case 'rest':
        rest = 1;
        turnToward(d, d.heading, O.turnRate, dt);
        if (d.since > d.length && !d.alarm) {
          nextLeg(d);
          // No room to set out just now: it rests a while longer and tries again.
          if ((d.state as State) === 'home') { set(d, 'rest', range(d, O.retry)); d.legs = Math.round(range(d, O.legs)); }
        }
        break;
      case 'pause':
        rest = .25;
        turnToward(d, d.heading, O.turnRate, dt);
        if (d.since > d.length) nextLeg(d);
        break;
      case 'aim':
        // Lining up for the jet, drawing water into its mantle.
        jet = .3;
        turnToward(d, d.aim, O.turnRate * 1.4, dt);
        if ((Math.abs(wrap(d.aim - d.heading)) < .06 && d.since > .4) || d.since > 1.5) set(d, 'jet', O.jet.push);
        break;
      case 'jet':
        jet = 1; ground = 0; lift = O.jet.rise;
        turnToward(d, d.heading, O.turnRate, dt);
        d.speed += (-d.jetSpeed - d.speed) * ease(7, dt);
        if (d.since > d.length) set(d, 'glide', O.jet.glide);
        break;
      case 'glide':
        ground = 0; lift = O.jet.rise;
        turnToward(d, d.heading, O.turnRate, dt);
        d.speed += (0 - d.speed) * ease(1.3, dt);
        if (d.since > d.length) set(d, 'settle', O.jet.settle);
        break;
      case 'settle':
        turnToward(d, d.heading, O.turnRate, dt);
        d.speed += (0 - d.speed) * ease(3, dt);
        if (d.since > d.length) nextLeg(d);
        break;
    }
    if (d.state !== 'jet' && d.state !== 'glide' && d.state !== 'settle') {
      // Wary, it stops where it is and presses flat.
      const target = still ? 0 : speed;
      d.speed += (target - d.speed) * ease(still ? 4 : 2, dt);
    }
    if (still) rest = Math.max(rest, .6);
    // A jet heading out of its patch (a rock, the beach) stops short.
    if (d.speed < 0 && !octopusGround(d, d.x - Math.sin(d.heading) * .1, d.z - Math.cos(d.heading) * .1)) {
      d.speed += (0 - d.speed) * ease(6, dt);
    }
    move(d, dt);
    // (a jet lifts it off the bottom, but no higher than the water over its head: the giant Pacific octopus stands nearly as tall as the shelf is deep)
    const low = clear(d.model, d.x, d.z, d.heading) + O.lift;
    lift = Math.min(lift, Math.max(0, OCEAN.surfaceLevel - SWIM_LEVEL - hullOf(d.model).crest - low));
    d.lift += (lift - d.lift) * ease(lift > d.lift ? 5 : 2.2, dt);
    d.rest = rest; d.jet = jet; d.ground = ground;
    const y = low + d.lift;
    d.climb = clamp((y - d.y) / dt / .05, -1, 1);
    d.y = y;
    look(d, d.alarm ? O.tone.wary : jet || ground < 1 ? O.tone.jet : rest > .5 ? O.tone.rest : O.tone.walk, dt, jet ? 4 : 1.2);
  }

  // --- Cuttlefish ---
  /** Over the stretch of reef edge about `angle`, and clear of the island as seen. */
  function edgeRoom(angle: number, x: number, z: number) {
    const r = reach(x, z);
    if (r < F.reach[0] - .04 || r > F.reach[1] + .06 || Math.abs(wrap(Math.atan2(z, x) - angle)) > F.spread + .1) return false;
    return apparent(x, z, -.55 - SWIM_LEVEL) >= F.clear;
  }
  /** Clear of the other cuttlefish. */
  function apart(d: Dweller, x: number, z: number) {
    for (const o of dwellers) if (o !== d && o.kind === 'cuttlefish' && o.arrival?.stage !== 'offstage' && Math.hypot(o.x - x, o.z - z) < 1.1) return false;
    // (nor over the garden eels, whose heads stand as high as it hovers)
    for (const o of dwellers) if (o.kind === 'rooted' && o.arrival?.stage !== 'offstage' && Math.hypot(o.x - x, o.z - z) < hullOf(o.model).length + F.radius) return false;
    return true;
  }
  /** Room for a cuttlefish: over its stretch of reef edge, clear of the island as seen, and of the other cuttlefish. */
  function cuttlefishRoom(d: Dweller, x: number, z: number) { return edgeRoom(d.angle, x, z) && apart(d, x, z); }
  /** Heights it may hover at here (above the swimming level): its band, kept off the bottom. */
  function heights(model: ReefModel, x: number, z: number) {
    // Over the bottom here, and its body clear of it whichever way it points (along the coast, or across).
    const way = Math.atan2(z, x) + Math.PI / 2;
    let low = Math.max(F.height[0], floor(x, z) + F.floor);
    // (either end first, for the broadclub: its arms hang far lower than its tail)
    for (let k = 0; k < (model === 'giant-cuttlefish' ? 4 : 8); k++) low = Math.max(low, clear(model, x, z, way + k * Math.PI / 4) + SWIM_LEVEL);
    return [low - SWIM_LEVEL, Math.max(low, F.height[1]) - SWIM_LEVEL] as const;
  }
  /** One of its hover spots, and a height there, clear of the other cuttlefish (any of them, if none is). */
  function hoverSpot(d: Dweller) {
    const free = d.spots.filter((s) => apart(d, s.x, s.z)), from = free.length ? free : d.spots;
    const spot = from[Math.min(from.length - 1, Math.floor(roll(d) * from.length))];
    return { x: spot.x, z: spot.z, y: spot.low + (spot.high - spot.low) * roll(d) };
  }
  /**
   * Where it glides next: another of its hover spots, one a good way off (`apart`) and not too far (`far`), clear of the other cuttlefish,
   * one ahead of it if there is (`ahead`); failing that, the nearest a good way off. Never where it hovers now (null if there is none).
   */
  function nextSpot(d: Dweller) {
    const { apart: least, far, ahead } = F.spots;
    // How well a spot fits: 2 ahead and within reach, 1 within reach, 0 a good way off only (-1 not at all).
    const fit = (s: Dweller['spots'][number]) => {
      const distance = Math.hypot(s.x - d.x, s.z - d.z);
      if (distance < least || !apart(d, s.x, s.z)) return -1;
      if (distance > far) return 0;
      return Math.abs(wrap(Math.atan2(s.x - d.x, s.z - d.z) - d.heading)) < ahead ? 2 : 1;
    };
    let best = -1, count = 0, nearest = Infinity, near: Dweller['spots'][number] | null = null;
    for (const s of d.spots) {
      const f = fit(s);
      if (f > best) { best = f; count = 0; }
      if (f === best) count++;
      const distance = Math.hypot(s.x - d.x, s.z - d.z);
      if (f === 0 && distance < nearest) { nearest = distance; near = s; }
    }
    let spot = best === 0 ? near : null;
    if (best > 0) {
      let pick = Math.floor(roll(d) * count);
      for (const s of d.spots) if (fit(s) === best && pick-- === 0) { spot = s; break; }
    }
    return spot;
  }
  /**
   * Hover a while (`length` s), looking about. Its next spot is chosen as it begins, and it turns to face it as it hovers (`legs` 1), so
   * that it sets off at once; with none to go to (another cuttlefish in the way), it hovers on and looks again.
   */
  function hover(d: Dweller, length: number) {
    const spot = nextSpot(d);
    d.legs = spot ? 1 : 0;
    if (spot) {
      d.tx = spot.x; d.tz = spot.z; d.ty = spot.low + (spot.high - spot.low) * roll(d);
      d.aim = Math.atan2(spot.x - d.x, spot.z - d.z);
    } else d.aim = d.heading;
    set(d, 'hover', length);
  }
  /** Off to the spot it chose (if it is still clear of the other cuttlefish), or another hover. */
  function planGlide(d: Dweller) {
    if (d.legs && apart(d, d.tx, d.tz)) set(d, 'cruise');
    else hover(d, range(d, F.hover));
  }
  /**
   * A jet away, backward: facing `toward` (the danger), or as near that as leaves it room behind over
   * its reef edge. False (no jet) if there is none.
   */
  function brace(d: Dweller, toward: number) {
    for (const turn of [0, .5, -.5, 1, -1, 1.5, -1.5, 2, -2]) {
      const heading = toward + turn;
      // Room all the way along the push and the glide after it (about .7 units).
      if ([.3, .55, .8].some((t) => !cuttlefishRoom(d, d.x - Math.sin(heading) * t, d.z - Math.cos(heading) * t))) continue;
      d.aim = heading;
      d.nextJet = time + Math.max(F.jet.cooldown, range(d, F.jet.every));
      set(d, 'brace', F.jet.brace);
      return true;
    }
    return false;
  }
  function stepCuttlefish(d: Dweller, visitors: readonly ReefVisitor[], dt: number) {
    const shift = shiftAt(d.y);
    let speed = 0, jet = 0;
    if ((d.state === 'hover' || d.state === 'cruise') && time - d.calm > F.jet.cooldown) {
      // A predator close by: it faces it and jets away.
      let nearest: ReefVisitor | null = null, best: number = F.startle.near;
      for (const v of visitors) {
        if (v.presence < .5 || v.threat < F.startle.threat) continue;
        const g = visitorGap(v, d.x, d.z + shift);
        if (g < best) { best = g; nearest = v; }
      }
      if (nearest) { d.alarm = 1; d.calm = time; brace(d, Math.atan2(nearest.x - d.x, nearest.z - (d.z + shift))); }
    }
    switch (d.state) {
      case 'hover':
        // Hovering in place, it looks about, turning to face where it goes next.
        turnToward(d, d.aim + .35 * Math.sin(time * .23 + d.lane), d.legs ? .45 : .25, dt);
        if (d.since > d.length) {
          if (time >= d.nextJet) {
            d.alarm = 0;
            if (!brace(d, d.heading + (roll(d) - .5))) { d.nextJet = time + 10; planGlide(d); }
          } else planGlide(d);
        }
        break;
      case 'enter':
      case 'cruise': {
        const dx = d.tx - d.x, dz = d.tz - d.z, distance = Math.hypot(dx, dz), heading = Math.atan2(dx, dz);
        turnToward(d, heading, F.turnRate, dt);
        speed = F.cruise * smoothstep(-.2, .8, Math.cos(wrap(heading - d.heading))) * smoothstep(0, .25, distance) * (d.state === 'enter' ? 1.3 : 1);
        if (distance < .06 || d.since > 30) hover(d, range(d, F.hover));
        break;
      }
      case 'brace':
        // It swings round to face the danger (or as near as leaves it room), drawing water in, then jets.
        jet = .3;
        turnToward(d, d.aim, 3.5, dt, 3);
        if ((d.since > d.length && Math.abs(wrap(d.aim - d.heading)) < .15) || d.since > 1.4) set(d, 'push', F.jet.push);
        break;
      case 'push':
        jet = 1;
        turnToward(d, d.aim, F.turnRate, dt);
        d.speed += (-F.jet.speed - d.speed) * ease(9, dt);
        if (d.since > d.length) set(d, 'coast', F.jet.glide);
        break;
      case 'coast':
        turnToward(d, d.heading, F.turnRate, dt);
        d.speed += (0 - d.speed) * ease(1.6, dt);
        if (d.since > d.length) { hover(d, range(d, F.hover) * .6); d.alarm = 0; }
        break;
    }
    if (d.state === 'hover' || d.state === 'cruise' || d.state === 'enter' || d.state === 'brace') d.speed += (speed - d.speed) * ease(d.state === 'brace' ? 6 : 1.2, dt);
    // A jet that would carry it off its reef edge (toward the island, out over the deep) stops short.
    if (d.speed < 0 && !cuttlefishRoom(d, d.x - Math.sin(d.heading) * .15, d.z - Math.cos(d.heading) * .15)) d.speed += (0 - d.speed) * ease(6, dt);
    move(d, dt);
    // Up and down within its band, gently; a jet lifts it a little.
    const [low, high] = heights(d.model, d.x, d.z), goal = clamp(d.ty + (d.state === 'push' || d.state === 'coast' ? .05 : 0), low, high);
    const y = d.y + clamp((goal - d.y) * .8, -.05, .05) * dt;
    d.climb = clamp((y - d.y) / dt / .05, -1, 1);
    // Arriving, it rises into its band from deeper water.
    d.y = d.state === 'enter' ? y : clamp(y, low - .02, high + .05);
    d.bank += (clamp(-d.turn * .35, -.12, .12) - d.bank) * ease(1.5, dt);
    d.rest = 0; d.jet = jet; d.ground = 0;
    const startled = d.alarm && (d.state === 'brace' || d.state === 'push' || d.state === 'coast' || time - d.calm < 3);
    look(d, startled ? F.tone.startled : d.state === 'hover' ? F.tone.calm : F.tone.glide, dt, startled ? 5 : 1);
  }

  // --- Moray ---
  /** Lie in its den, `inside` of its body (from the tail) in the rock, head out along the mouth. */
  function inDen(d: Dweller, inside: number) {
    const den = d.dens[d.den];
    d.heading = Math.atan2(den.dirX, den.dirZ);
    d.x = den.spotX - den.dirX * (inside - .5) * length;
    d.z = den.spotZ - den.dirZ * (inside - .5) * length;
    d.hide[0] = inside; d.hide[1] = 0;
  }
  /** How far along its body (0 tail, 1 head) a den's mouth is, along `heading`. */
  function cut(d: Dweller, den: ReefRock) {
    return .5 + ((den.spotX - d.x) * Math.sin(d.heading) + (den.spotZ - d.z) * Math.cos(d.heading)) / length;
  }
  function stepMoray(d: Dweller, visitors: readonly ReefVisitor[], dt: number) {
    const den = d.dens[d.den];
    const headX = den.spotX + den.dirX * .4, headZ = den.spotZ + den.dirZ * .4;
    const danger = gap(headX, headZ + shiftAt(d.y), 0, M.retreat.size, visitors);
    if (danger < M.retreat.near) { d.alarm = 1; d.calm = time; }
    else if (d.alarm && danger > M.retreat.far && time - d.calm > M.retreat.calm) d.alarm = 0;
    else if (danger <= M.retreat.far) d.calm = time;
    let speed = 0, rest = 0;
    switch (d.state) {
      case 'den': {
        // Its body slides a touch in and out as it breathes and looks about.
        rest = 1;
        const goal = M.inside + .03 * Math.sin(time * .21 + d.lane * 1.7);
        inDen(d, d.hide[0] + clamp(goal - d.hide[0], -.02 * dt, .02 * dt));
        if (d.alarm) set(d, 'retreat');
        else if (d.since > d.length) {
          if (roll(d) < M.move) set(d, 'leave');
          else set(d, 'den', range(d, M.den));
        }
        break;
      }
      case 'retreat':
      case 'return': {
        // Drawn back in (a large animal close by), then out again once it has gone.
        rest = 1;
        const goal = d.state === 'retreat' ? M.hidden : M.inside, rate = (d.state === 'retreat' ? M.slide * 2 : M.slide * .8) / length;
        inDen(d, d.hide[0] + clamp(goal - d.hide[0], -rate * dt, rate * dt));
        if (d.state === 'retreat' && !d.alarm) set(d, 'return');
        else if (d.state === 'return' && d.alarm) set(d, 'retreat');
        else if (d.state === 'return' && Math.abs(d.hide[0] - M.inside) < .002) set(d, 'den', range(d, M.den) * .5);
        break;
      }
      case 'leave':
        // Out of the den along its mouth, the body sliding through it.
        rest = 1 - smoothstep(0, 2, d.since);
        speed = M.slide;
        d.hide[0] = Math.max(0, cut(d, den));
        if (d.alarm && d.hide[0] > .3) set(d, 'retreat');
        else if (d.hide[0] <= 0) { d.den = 1 - d.den; set(d, 'swim'); }
        break;
      case 'swim':
      case 'approach': {
        // Along the shelf toward the other den, then in line with its mouth.
        const to = d.dens[d.den], hx = d.x + Math.sin(d.heading) * length / 2, hz = d.z + Math.cos(d.heading) * length / 2;
        const toMouth = Math.hypot(to.spotX - hx, to.spotZ - hz);
        let heading: number;
        if (d.state === 'swim') {
          const shore = field.island(hx, hz);
          let tx = -shore.nz, tz = shore.nx;
          if (tx * (to.spotX - hx) + tz * (to.spotZ - hz) < 0) { tx = -tx; tz = -tz; }
          const out = clamp((M.reach - reach(hx, hz)) * 2.5, -.8, .8);
          heading = Math.atan2(tx + shore.nx * out, tz + shore.nz * out);
          // Nearing the den, it swings out in front of its mouth to come in straight.
          const lead = Math.min(.7, toMouth * .6), px = to.spotX + to.dirX * lead, pz = to.spotZ + to.dirZ * lead;
          if (toMouth < 1.6) heading = Math.atan2(px - hx, pz - hz);
          if (toMouth < .5) set(d, 'approach');
          // Lost its way (it shouldn't): it slips into the den out of sight.
          if (d.since > 60) { inDen(d, 1); set(d, 'inside', 1); }
        } else {
          const lead = Math.min(.5, toMouth * .8);
          heading = Math.atan2(to.spotX + to.dirX * lead - hx, to.spotZ + to.dirZ * lead - hz);
          if (cut(d, to) < 1) set(d, 'go-in');
        }
        turnToward(d, heading, M.turnRate, dt, 2);
        speed = M.swim * (d.state === 'approach' ? .7 : 1);
        break;
      }
      case 'go-in': {
        // Head first into the den: what has gone in is out of sight.
        const to = d.dens[d.den];
        turnToward(d, Math.atan2(-to.dirX, -to.dirZ), M.turnRate, dt, 2);
        speed = M.slide * 1.1;
        d.hide[1] = clamp(1 - cut(d, to), 0, 1);
        if (d.hide[1] >= 1) { set(d, 'inside', range(d, M.turnAround)); d.hide[0] = 1; d.hide[1] = 0; inDen(d, 1); }
        break;
      }
      case 'inside':
        // Out of sight, it turns round to face out of the mouth.
        rest = 1;
        inDen(d, 1);
        if (d.since > d.length && !d.alarm) set(d, 'come-out');
        break;
      case 'come-out':
        rest = smoothstep(.5, 3, d.since);
        speed = M.slide * .85;
        d.hide[0] = clamp(cut(d, den), M.inside, 1);
        if (d.hide[0] <= M.inside + 1e-3) { inDen(d, M.inside); set(d, 'den', range(d, M.den)); }
        break;
    }
    d.speed += (speed - d.speed) * ease(2.5, dt);
    if (d.state !== 'den' && d.state !== 'retreat' && d.state !== 'return' && d.state !== 'inside') move(d, dt);
    else d.speed = 0;
    d.rest += (rest - d.rest) * ease(2, dt);
    d.jet = 0; d.ground = 1;
    // At a den it lies on the bottom by the den's mouth (most of the rest of it is in the rock); swimming, under its middle.
    const atDen = d.state !== 'swim' && d.state !== 'approach';
    const y = clear(d.model, d.x, d.z, d.heading) + M.lift;
    d.climb = 0;
    d.y += (y - d.y) * ease(3, dt);
  }

  // --- Clownfish ---
  /**
   * Where to dart next: the first of a pair anywhere over the anemone (now and then a little way out,
   * the next dart bringing it back), the second close to the first's next spot; or, wary, down into
   * the tentacles near the middle.
   */
  function planDart(d: Dweller, nestle = false) {
    const home = d.rock!, first = d.first;
    for (let i = 0; i < 8; i++) {
      let x: number, z: number;
      if (nestle) {
        const a = roll(d) * 2 * Math.PI, r = .14 * Math.sqrt(roll(d));
        x = home.x + Math.cos(a) * r; z = home.z + Math.sin(a) * r;
      } else if (first) {
        const a = roll(d) * 2 * Math.PI, r = range(d, C.mate);
        x = first.tx + Math.cos(a) * r; z = first.tz + Math.sin(a) * r;
      } else {
        const out = Math.hypot(d.x - home.x, d.z - home.z) < C.radius && roll(d) < C.venture.chance;
        const a = roll(d) * 2 * Math.PI, r = out ? C.venture.reach : C.radius * Math.sqrt(roll(d));
        x = home.x + Math.cos(a) * r; z = home.z + Math.sin(a) * r;
      }
      // The last try, with nothing found over water it has room in, stays over the anemone.
      if (i === 7 && !nestle) { x = home.x; z = home.z; }
      const distance = Math.hypot(x - d.x, z - d.z);
      // Over water it has room in, not the beach or the island (a venture toward the shore would end there).
      if (i < 7 && !nestle && floor(x, z) > OCEAN.surfaceLevel - .3) continue;
      if (i < 7 && !nestle && (distance < C.hop[0] || (distance > C.hop[1] && Math.hypot(d.x - home.x, d.z - home.z) < C.radius && !first))) continue;
      d.tx = x; d.tz = z;
      d.ty = nestle ? C.nestle : C.height[0] + (C.height[1] - C.height[0]) * roll(d);
      set(d, nestle ? 'nestle' : 'dart');
      return;
    }
  }
  function stepClownfish(d: Dweller, visitors: readonly ReefVisitor[], dt: number) {
    const home = d.rock!, first = d.first;
    // The first keeps watch over the anemone for both: a big animal close by sends them down into it.
    if (!first) {
      const danger = gap(home.x, home.z + shiftAt(d.y), 0, C.wary.size, visitors);
      if (danger < C.wary.near) { d.alarm = 1; d.calm = time; }
      else if (d.alarm && danger > C.wary.far && time - d.calm > C.wary.calm) d.alarm = 0;
      else if (danger <= C.wary.far) d.calm = time;
    } else d.alarm = first.alarm;
    if (d.alarm && d.state !== 'nestle') planDart(d, true);
    else if (!d.alarm && d.state === 'nestle') set(d, 'hover', range(d, C.hover));
    let speed = 0;
    switch (d.state) {
      case 'hover':
        // Rowing in place, it turns to look about.
        turnToward(d, d.aim + .6 * Math.sin(time * .9 + d.lane * 2.1), 1.4, dt);
        if (d.since > d.length) planDart(d);
        break;
      case 'dart':
      case 'nestle':
      case 'enter': {
        const dx = d.tx - d.x, dz = d.tz - d.z, distance = Math.hypot(dx, dz), heading = Math.atan2(dx, dz);
        // A quick turn, then a dash, braking hard as it gets there.
        if (distance > .02) turnToward(d, heading, C.turnRate, dt, 3);
        speed = C.dart * smoothstep(.2, .9, Math.cos(wrap(heading - d.heading))) * smoothstep(0, .07, distance) * (d.state === 'nestle' ? .8 : 1);
        if (distance < .025 || d.since > 6) {
          d.aim = d.heading;
          if (d.state === 'nestle') { d.since = 0; d.length = Infinity; d.tx = d.x; d.tz = d.z; }
          else set(d, 'hover', range(d, C.hover));
        }
        break;
      }
    }
    d.speed += (speed - d.speed) * ease(speed > d.speed ? 7 : 9, dt);
    move(d, dt);
    // Its height over the anemone's floor, and never lower than its belly clears the bottom where it is.
    const bottom = clear(d.model, d.x, d.z, d.heading) + .005;
    const y = Math.max(bottom, d.y + clamp((Math.max(home.floor - SWIM_LEVEL + d.ty, bottom) - d.y) * 3, -.25, .25) * dt);
    d.climb = clamp((y - d.y) / dt / .05, -1, 1);
    d.y = y;
    d.bank += (clamp(-d.turn * .08, -.2, .2) - d.bank) * ease(4, dt);
    d.rest = 0; d.jet = 0; d.ground = 0;
  }

  // --- The garden eels and the seahorse ---
  /** They stay where they stand: only the bottom under them is looked at again now and then (it is drawn anew as the island grows). */
  function stepRooted(d: Dweller) {
    d.speed = 0; d.turn = 0; d.climb = 0; d.rest = 0; d.jet = 0; d.ground = 1;
    if (d.since >= R.settle) { stand(d); set(d, 'rooted'); }
  }

  // --- Their special moves ---
  /** Whether it may begin its move: about its everyday business, nothing alarming near, not arriving or leaving. */
  const mayAct = (d: Dweller) => !d.act && !d.alarm && d.leaving === null && (!d.arrival || d.arrival.stage === 'arrived') && ACT_FROM[d.kind].includes(d.state);
  function beginAct(d: Dweller, delay = 0) {
    const { act } = SPECIES_MOVES[REEF_MOVES[d.model]] as { act: Act };
    d.act = { act, since: -delay, side: variation(d.lane + 61, d.acts) < .5 ? 1 : -1, turned: 0, moved: 0, y: d.y, pitch: d.pitch, bank: d.bank, rest: d.rest };
    if (delay) return;
    d.acts++;
    dueAct(d, act.duration);
    for (const mate of dwellers) if (mate.first === d && mayAct(mate)) beginAct(mate, REEF_ACTS.mate);
  }
  function dueAct(d: Dweller, after = 0) {
    const [least, most] = d.acts ? REEF_ACTS.every : REEF_ACTS.first;
    d.nextAct = time + after + least + (most - least) * variation(d.lane * 5.3 + seed * 131 + 7, d.acts);
  }
  /** One step of its move, in place of its everyday business, which it takes up again after: where it was, or a little way on. */
  function progressAct(d: Dweller, dt: number) {
    const M = d.act!, size = REEF_SIZE[d.model], p = d.acting;
    M.since += dt;
    if (M.since >= M.act.duration) {
      d.act = null; d.y = M.y; d.pitch = M.pitch; d.bank = M.bank; d.turn = 0; d.climb = 0;
      if (d.kind === 'octopus') d.y = clear(d.model, d.x, d.z, d.heading) + O.lift;
      return;
    }
    poseAct(M.act, M.since, M.side, p);
    d.speed += (0 - d.speed) * ease(5, dt);
    const turn = p.course - M.turned, along = (p.ahead - M.moved) * size;
    M.turned = p.course;
    d.heading = wrap(d.heading + turn); d.turn = turn / dt;
    if (along) {
      const x = d.x + Math.sin(d.heading) * along, z = d.z + Math.cos(d.heading) * along;
      // (where there is room to: an octopus on its patch, a cuttlefish over its reef edge; an eel in its den, more or less of it out)
      if (d.kind === 'octopus' ? octopusGround(d, x, z) : d.kind === 'cuttlefish' ? cuttlefishRoom(d, x, z) : d.kind !== 'rooted') {
        d.x = x; d.z = z; M.moved = p.ahead;
        // (its hover's height with the bottom under it, as it glides on)
        if (d.kind === 'cuttlefish') { const [low, high] = heights(d.model, x, z); M.y += (clamp(M.y, low, high) - M.y) * ease(4, dt); }
        if (d.kind === 'moray') d.hide[0] = clamp(d.hide[0] - along / length, 0, .95);
      } else M.moved = p.ahead;
    }
    // Its height: a hop or a hover over where it stood (the octopus's over the bottom under it now), no higher than the water over its head.
    const foot = d.kind === 'octopus' ? clear(d.model, d.x, d.z, d.heading) + O.lift : M.y;
    const top = OCEAN.surfaceLevel - SWIM_LEVEL - hullOf(d.model).crest, y = Math.min(foot + p.rise * size, Math.max(foot, top));
    d.climb = clamp((y - d.y) / dt / .05, -1, 1);
    d.y = y;
    d.pitch = (p.pitch ?? M.pitch) + p.tip; d.bank = M.bank + p.roll;
    if (d.kind === 'octopus') { d.rest += (0 - d.rest) * ease(3, dt); d.lift = 0; }
    d.jet = p.jet; d.ground = d.kind === 'octopus' ? 1 - Math.max(p.jet, smoothstep(0, .1, p.rise)) : d.ground;
  }

  /** A new discovery arriving: the octopus edges out from beside its rock, the cuttlefish glides in from the deep side of the reef edge, the moray comes out of its den; the garden eels and the seahorse come into view where they stand. */
  function enter(d: Dweller) {
    settleIn(d);
    d.arrival = { stage: 'entering', since: 0 };
    d.fade = 0;
    if (d.kind === 'octopus') {
      const r = d.rock!;
      d.tx = r.spotX; d.tz = r.spotZ;
      d.x = r.spotX - r.dirX * .3; d.z = r.spotZ - r.dirZ * .3;
      set(d, 'emerge');
    } else if (d.kind === 'cuttlefish') {
      d.tx = d.x; d.tz = d.z;
      const shore = field.island(d.x, d.z);
      d.x += shore.nx * .9; d.z += shore.nz * .9; d.y -= .25;
      d.heading = Math.atan2(d.tx - d.x, d.tz - d.z);
      set(d, 'enter');
    } else if (d.kind === 'clownfish') {
      // The pair dart in over the anemone from a little way off.
      const r = d.rock!, side = d.first ? -1 : 1;
      d.x = r.x + side * r.dirX * .8; d.z = r.z + side * r.dirZ * .8;
      d.tx = r.x + side * r.dirX * .1; d.tz = r.z + side * r.dirZ * .1;
      d.heading = Math.atan2(d.tx - d.x, d.tz - d.z);
      set(d, 'enter');
    } else if (d.kind === 'moray') {
      inDen(d, 1);
      set(d, 'inside', .6);
    }
    remember(d);
  }
  function progressArrival(d: Dweller, dt: number) {
    const A = d.arrival;
    if (!A || A.stage === 'offstage') return;
    A.since += dt;
    if (A.stage !== 'entering') return;
    d.fade = Math.min(1, d.fade + dt / (d.kind === 'moray' ? .5 : 2.6));
    const done = d.kind === 'octopus' ? d.state !== 'emerge' : d.kind === 'cuttlefish' || d.kind === 'clownfish' ? d.state !== 'enter' : d.kind === 'rooted' || d.state === 'den';
    if ((done && d.fade >= 1) || A.since > ARRIVAL_LIMIT) { A.stage = 'arrived'; A.since = 0; d.fade = 1; }
  }

  /** Leaving: it fades out where it is, a moray drawing back into its den as it does. */
  function leave(d: Dweller, dt: number) {
    if (d.leaving === null) return;
    d.leaving += dt;
    d.fade = Math.min(d.fade, Math.max(0, 1 - d.leaving / LEAVE_FADE) ** 1.5);
    if (d.kind === 'moray') { d.alarm = 1; d.calm = time; }
  }

  function publishOne(d: Dweller, t: number) {
    const p = d.previous, pose = d.pose;
    pose.x = p.x + (d.x - p.x) * t;
    pose.z = p.z + (d.z - p.z) * t;
    pose.y = p.y + (d.y - p.y) * t;
    pose.heading = p.heading + wrap(d.heading - p.heading) * t;
    pose.bank = p.bank + (d.bank - p.bank) * t;
    pose.pitch = p.pitch + (d.pitch - p.pitch) * t;
    const cruise = d.kind === 'octopus' ? O.crawl : d.kind === 'cuttlefish' ? F.cruise : d.kind === 'clownfish' ? C.dart / 2 : M.swim;
    pose.turn = d.turn; pose.speed = Math.abs(d.speed); pose.climb = d.climb; pose.air = 0;
    pose.pace = d.kind === 'rooted' ? R.pace[d.model as RootedModel] : Math.abs(d.speed) / cruise;
    pose.effort = .65 + .35 * Math.min(pose.pace, 1.5);
    pose.rest = d.rest; pose.jet = d.jet; pose.ground = d.ground;
    pose.tone![0] = d.tone[0]; pose.tone![1] = d.tone[1]; pose.tone![2] = d.tone[2];
    pose.hide![0] = d.hide[0]; pose.hide![1] = d.hide[1];
    // Its special move: what its body does, and its colours over the ones it had.
    const act = d.act ? d.acting : null;
    pose.gesture = act ?? undefined; pose.kick = act?.kick ?? 0;
    if (act) toneOf(act, pose.tone!, d.tone);
    pose.cloud ??= [0, 0];
    pose.cloud[0] = d.act?.since ?? 0; pose.cloud[1] = act?.cloud ?? 0;
  }

  return {
    /** The reef animals to draw (each a lone animal, a group of one). */
    swimmers,
    /** The rocks the scene draws for them: each moray's two dens, each octopus's rock and each clownfish pair's anemone. */
    get rocks() { return rocks; },
    get(lane: number): MarinePose | undefined { return byLane.get(lane)?.pose; },
    /** Use the same local routes and hideouts as a spontaneous reef encounter. */
    encounter(lane: number): Encounter | null {
      const d = byLane.get(lane);
      if (!d || d.first || d.leaving !== null || d.alarm || (d.arrival && d.arrival.stage !== 'arrived')) return null;
      // Its species' own move; caught in the middle of something else, what it would do anyway.
      if (d.act) return null;
      if (mayAct(d)) { beginAct(d); return REEF_MOVES[d.model]; }
      if (d.kind === 'octopus' && ['rest', 'crawl', 'pause'].includes(d.state)) {
        if (planJet(d)) return 'jet';
        if (planWalk(d)) return 'crawl';
      }
      if (d.kind === 'cuttlefish' && (d.state === 'hover' || d.state === 'cruise') && brace(d, d.heading)) return 'jet';
      if (d.kind === 'moray' && d.state === 'den') {
        d.alarm = 1; d.calm = time;
        set(d, 'retreat');
        return 'retreat';
      }
      if (d.kind === 'clownfish' && d.state === 'hover') {
        planDart(d);
        return 'dart';
      }
      return null;
    },
    /** Reef animals never dive; an arriving one fades in (as from the deep), and one deep in its den counts as out of sight. */
    dive(lane: number) {
      const d = byLane.get(lane);
      if (!d || d.arrival?.stage === 'offstage') return OFFSTAGE;
      const hidden = Math.max(d.hide[0], d.hide[1]);
      return { depth: 1 - d.fade, surfacing: d.fade < 1, y: SWIM_LEVEL, opacity: d.fade * (hidden > .9 ? 0 : 1), visible: hidden < .999 };
    },
    arrive(lane: number, how: { instant?: boolean } = {}) {
      const d = byLane.get(lane);
      if (!d?.arrival || d.arrival.stage !== 'offstage') return false;
      // A clownfish's mate arrives with it.
      for (const o of dwellers.filter((o) => o === d || o.first === d)) {
        if (how.instant) { settleIn(o); o.arrival = { stage: 'arrived', since: 0 }; o.fade = 1; remember(o); }
        else enter(o);
      }
      return true;
    },
    arrival(lane: number): Readonly<Arrival> | null { return byLane.get(lane)?.arrival ?? null; },
    /** What it is doing, for tests and tuning. */
    inspect(lane: number) {
      const d = byLane.get(lane);
      return d && { state: d.state, x: d.x, z: d.z, y: d.y, heading: d.heading, aim: d.aim, alarm: d.alarm, den: d.den, rock: d.rock, dens: d.dens, reach: reach(d.x, d.z), angle: d.angle, spots: d.spots.length };
    },
    /** One fixed step (s) with the open-water animals as they are now. */
    step(dt: number, visitors: readonly ReefVisitor[]) {
      time += dt;
      for (const d of dwellers) {
        remember(d);
        if (d.arrival?.stage === 'offstage') continue;
        if (d.nextAct === Infinity && !d.first) dueAct(d);
        if (!d.act && time >= d.nextAct) { if (mayAct(d) && options.acts !== false) beginAct(d); else d.nextAct = time + 4; }
        if (d.act) { progressAct(d, dt); progressArrival(d, dt); leave(d, dt); continue; }
        d.since += dt;
        if (d.kind === 'octopus') stepOctopus(d, visitors, dt);
        else if (d.kind === 'cuttlefish') stepCuttlefish(d, visitors, dt);
        else if (d.kind === 'clownfish') stepClownfish(d, visitors, dt);
        else if (d.kind === 'rooted') stepRooted(d);
        else stepMoray(d, visitors, dt);
        progressArrival(d, dt);
        leave(d, dt);
      }
      const gone = dwellers.find((d) => !d.first && d.leaving !== null && d.fade <= 0);
      if (gone) drop(gone, true);
    },
    /** A species of the reef's joining it (another's turn on the island ends): it arrives the reef's way (arrive()), unless `waiting`. */
    add(member: { model: ReefModel; lane: number }, how: { instant?: boolean; waiting?: boolean } = {}) {
      if (byLane.has(member.lane)) return false;
      const made = join(member.model, member.lane, true);
      layOut();
      for (const d of made) begin(d);
      roster();
      if (!how.waiting) this.arrive(member.lane, how);
      return true;
    },
    /** A species' turn on the reef ends: it fades out where it is (a moray drawing back into its den), and is gone (`instant`: at once). */
    depart(lane: number, how: { instant?: boolean } = {}) {
      const d = byLane.get(lane);
      if (!d || d.first || d.leaving !== null) return false;
      if (how.instant || d.arrival?.stage === 'offstage') { drop(d, true); return true; }
      for (const o of dwellers) if (o === d || o.first === d) o.leaving = 0;
      return true;
    },
    /**
     * Take a species off the reef at once (its last sighting deleted): its place goes with it. One already leaving at the end of its turn
     * (its time to swim off up before it had faded, the island out of view) keeps its place, as when it fades.
     */
    remove(lane: number) {
      const d = byLane.get(lane);
      if (!d || d.first) return false;
      drop(d, d.leaving !== null);
      return true;
    },
    /** How many dens (pairs, one per moray), octopus rocks and anemones are taken now: up to the last place taken. */
    get counts() { const n = counts(); return { morays: n.moray, octopuses: n.octopus, anemones: n.clownfish }; },
    /**
     * How many the scene should draw: every place laid out (taken now, or left at the end of a turn), so a rock, den or anemone stays put
     * when its animal's turn ends (and the reef animals keep clear of it); a deleted species' place goes. marine-swimmers.tsx mounts the
     * rocks from this (docs/island-cast.md).
     */
    get placed() { return { morays: placed.moray, octopuses: placed.octopus, anemones: placed.clownfish }; },
    /** Counts the changes to who is on the reef (`swimmers`). */
    get version() { return version; },
    /** Poses `t` of the way from the last step to this one. */
    publish(t: number) { for (const d of dwellers) publishOne(d, t); },
    /** A new level: the island grows a little, and the rocks (and everyone with them) move out with it. */
    setLevel(next: number) {
      if (next === current) return;
      const ratio = islandScale(next) / scale;
      current = next; scale = islandScale(next); field = createShoreField(next, shape);
      layOut();
      props = seabedProps(next, shape).map(([x, z]) => ({ x, z }));
      for (const d of dwellers) {
        d.x *= ratio; d.z *= ratio; d.tx *= ratio; d.tz *= ratio;
        if (d.kind === 'moray' && (d.state === 'den' || d.state === 'retreat' || d.state === 'return' || d.state === 'inside')) inDen(d, d.hide[0]);
        if (d.kind === 'octopus' && d.state === 'rest') { d.x = d.rock!.spotX; d.z = d.rock!.spotZ; }
        if (d.kind === 'rooted') { root(d); d.since = R.settle; }
        remember(d);
      }
    },
  };
}
export type ReefLife = ReturnType<typeof createReefLife>;
