import type { ShoreField } from './island-outline';
import { lowestMiddle, type Hull } from './marine-bodies';
import { SURFACE_Y, type Seabed, type Shallows } from './seabed';
import { apparentShift, clamp, ease, smoothstep, TAU, variation, WORLD, type World } from './steering';
import type { MarineModel } from './swimming';

/**
 * One school of tuna around the island, and how it reacts to the large animals. Everything to
 * tune lives in the three objects below; docs/tuna-school.md explains each and how to change them.
 * Distances are world units (the island is about 4.3 across), times seconds.
 */
export const TUNA_SCHOOL = {
  /** Fish in the school: dense enough to read as a school, light enough for phones. */
  size: 28,
  /** Length of one tuna (a whale shark is 3), and how much fish differ (fraction). */
  length: .52, lengthVariation: .08,
  /** Cruising and top escape speeds (units/s), and how quickly a fish changes speed (units/s²), calm and fleeing. */
  cruiseSpeed: .46, panicSpeed: 1.25, acceleration: 1.2, panicAcceleration: 3.2,
  /** How sharply one fish turns (rad/s), calm and fleeing, and how the school turns as a whole (rad/s). */
  turnRate: 2, panicTurnRate: 4.5, schoolTurnRate: .42,
  /** Gap fish keep from one another (units), and how strongly they hold the school's shape and heading. */
  separationRadius: .34, cohesionStrength: 1, alignmentStrength: 1,
  /** The calm school: length, half-width and half-height (units). It breathes, tighter and looser, around this. */
  shape: [2.6, .62, .18] as const,
  /** How far offshore the lead of the school roams (units), and the closest one fish comes to the shore. */
  roam: [1.35, 2.2] as const, fishClearance: .5,
  /** The school's usual depth (world height) and how far it wanders up and down (units). */
  depth: -.96, depthRange: .22,
  /** A threat this close to the school's center puts it on alert (units). */
  alertRadius: 3.4,
  /** A charging shark sends fish this close to its path into flight (units). */
  panicRadius: 1.1,
  /** How long panic lasts once the danger has passed (s), and how long the school takes to fully regroup (s). */
  panicFade: 1.4, regroupTime: 7,
  /** Tail beats per second at cruising speed (faster when fleeing). */
  tailBeat: 2.4,
  /**
   * The school's tap target: an oval over the fish reaching twice their spread each way from their
   * middle, plus this padding (units), with half-sizes kept between these (units): the smallest is
   * comfortable under a finger, the largest never covers much more than the school.
   */
  hitPadding: .35, hitSize: [.85, 2.2] as const,
};

/**
 * How the school treats each large animal: `threat` 0 is just an obstacle to flow around, up to 1
 * for a hunter; `gap` is the room fish keep from its body (units); `startle` is how hard a close pass
 * frightens the nearest fish, as a share of `threat` (.45 unless set; keep `threat` × `startle` under
 * .5, where the school panics); `hunts` marks a species that stalks and may charge the school
 * (GREAT_WHITE_HUNT, below).
 */
export const SCHOOL_REACTIONS: Record<MarineModel, { threat: number; gap: number; startle?: number; hunts?: boolean }> = {
  'great-white-shark': { threat: 1, gap: .4, hunts: true },
  'shortfin-mako': { threat: 1, gap: .4, hunts: true },
  'basking-shark': { threat: 0, gap: .4 },
  // A predator the school watches closely, tightening and turning away, and a close pass scatters the
  // nearest fish; but it does not hunt the school (yet): `hunts: true` would give it the great white's charges.
  'scalloped-hammerhead': { threat: .75, gap: .4, startle: .55 },
  'great-hammerhead': { threat: .75, gap: .42, startle: .55 },
  'tiger-shark': { threat: .6, gap: .38 },
  shark: { threat: .5, gap: .35 },
  'whale-shark': { threat: 0, gap: .3 },
  'reef-manta': { threat: 0, gap: .22 },
  manta: { threat: 0, gap: .22 },
  'mola-mola': { threat: 0, gap: .25 },
  'green-turtle': { threat: 0, gap: .15 },
  // Not a threat to the school: the fish make room and flow around it.
  'bottlenose-dolphin': { threat: 0, gap: .28 },
  'common-dolphin': { threat: .55, gap: .3, startle: .45 },
  'spinner-dolphin': { threat: .45, gap: .28, startle: .4 },
  'reef-fish': { threat: 0, gap: .08 },
  // Fish-eaters the school keeps an eye on and gives room to, without being hunted.
  sailfish: { threat: .45, gap: .35 },
  'california-sea-lion': { threat: .4, gap: .3 },
  'great-barracuda': { threat: .3, gap: .3 },
  'spotted-eagle-ray': { threat: 0, gap: .22 },
  'golden-jellyfish': { threat: 0, gap: .1 },
  // The oceanic whitetip shadows tuna schools in the open ocean: the fish watch it closely and keep well clear.
  'oceanic-whitetip': { threat: .55, gap: .38, startle: .4 },
  'blue-shark': { threat: .5, gap: .36, startle: .4 },
  // The whales and the oceanic manta are no danger to tuna, only very large: the school flows wide around them.
  'humpback-whale': { threat: 0, gap: .45 },
  'west-indian-manatee': { threat: 0, gap: .34 },
  'short-finned-pilot-whale': { threat: .3, gap: .42, startle: .3 },
  'common-minke-whale': { threat: .35, gap: .45, startle: .3 },
  'sperm-whale': { threat: 0, gap: .45 },
  'oceanic-manta': { threat: 0, gap: .25 },
  'leatherback-turtle': { threat: 0, gap: .18 },
  // The Kelp Forest's: the orca hunts fish and seals alike, the seal takes fish; the rest are no danger.
  orca: { threat: .7, gap: .45, startle: .5 },
  'harbor-seal': { threat: .4, gap: .3 },
  'sea-otter': { threat: .05, gap: .2 },
  garibaldi: { threat: 0, gap: .08 },
  'leafy-seadragon': { threat: 0, gap: .06 },
  'weedy-seadragon': { threat: 0, gap: .06 },
  // The Volcanic Pinnacle's: the thresher stuns schooling fish with its tail, the Galápagos shark and
  // the trevally hunt them; the angelfish and the iguana are no danger.
  'galapagos-shark': { threat: .65, gap: .4, startle: .5 },
  'silky-shark': { threat: .65, gap: .4, startle: .5 },
  'thresher-shark': { threat: .7, gap: .45, startle: .55 },
  'giant-trevally': { threat: .55, gap: .3, startle: .5 },
  'king-angelfish': { threat: 0, gap: .08 },
  'queen-angelfish': { threat: 0, gap: .08 },
  'emperor-angelfish': { threat: 0, gap: .08 },
  'moorish-idol': { threat: 0, gap: .08 },
  'french-angelfish': { threat: 0, gap: .08 },
  'blue-tang': { threat: 0, gap: .08 },
  'bluespotted-ribbontail-ray': { threat: 0, gap: .15 },
  'yellow-boxfish': { threat: 0, gap: .08 },
  'clown-triggerfish': { threat: 0, gap: .08 },
  'porcupinefish': { threat: 0, gap: .08 },
  'stoplight-parrotfish': { threat: 0, gap: .08 },
  'oriental-sweetlips': { threat: 0, gap: .08 },
  'star-puffer': { threat: 0, gap: .08 },
  'queen-triggerfish': { threat: 0, gap: .08 },
  'masked-butterflyfish': { threat: 0, gap: .08 },
  'sea-goldie': { threat: 0, gap: .08 },
  'yellowhead-jawfish': { threat: 0, gap: .08 }, 'mandarinfish': { threat: 0, gap: .08 }, 'stonefish': { threat: 0, gap: .1 }, 'leaf-scorpionfish': { threat: 0, gap: .1 }, 'giant-frogfish': { threat: 0, gap: .1 }, 'crocodilefish': { threat: 0, gap: .1 }, 'flying-gurnard': { threat: 0, gap: .1 }, 'munks-devil-ray': { threat: 0, gap: .2 }, 'marbled-ray': { threat: 0, gap: .18 }, 'giant-guitarfish': { threat: 0, gap: .2 }, 'marbled-electric-ray': { threat: 0, gap: .1 }, 'lingcod': { threat: 0, gap: .1 }, 'pygmy-sweeper': { threat: 0, gap: .07 }, 'longnose-hawkfish': { threat: 0, gap: .08 }, 'trumpetfish': { threat: 0, gap: .1 }, 'titan-triggerfish': { threat: 0, gap: .12 }, 'picasso-triggerfish': { threat: 0, gap: .1 }, 'raccoon-butterflyfish': { threat: 0, gap: .1 },
  'bluestreak-cleaner-wrasse': { threat: 0, gap: .08 },
  'marine-iguana': { threat: 0, gap: .12 },
  // The Mangroves & Seagrass': the lemon shark and the tarpon hunt fish, the sawfish slashes at them
  // with its saw; the dugong and the stingray are no danger, only big.
  'lemon-shark': { threat: .55, gap: .38, startle: .5 },
  sawfish: { threat: .4, gap: .42 },
  tarpon: { threat: .35, gap: .3 },
  dugong: { threat: 0, gap: .32 },
  'southern-stingray': { threat: 0, gap: .2 },
  // The Coral Reef's: the reef sharks hunt fish (the grey reef keenest), the wrasse takes small prey;
  // the hawksbill and the parrotfish are only big. The Shipwreck's: the sand tiger and the grouper
  // hunt fish, the lionfish only small ones; the loggerhead and the batfish are no danger.
  'grey-reef-shark': { threat: .6, gap: .38, startle: .55 },
  'silvertip-shark': { threat: .7, gap: .4, startle: .55 },
  'blacktip-reef-shark': { threat: .5, gap: .34, startle: .5 },
  'whitetip-reef-shark': { threat: .45, gap: .34 },
  'hawksbill-turtle': { threat: 0, gap: .3 },
  'napoleon-wrasse': { threat: .25, gap: .3 },
  'bumphead-parrotfish': { threat: 0, gap: .26 },
  'sand-tiger-shark': { threat: .5, gap: .4 },
  // The bull shark hunts fish of all sizes; the bull and cownose rays eat shellfish and are no danger.
  'bull-shark': { threat: .65, gap: .4, startle: .5 },
  'bull-ray': { threat: 0, gap: .22 },
  'cownose-ray': { threat: 0, gap: .2 },
  'bat-ray': { threat: 0, gap: .22 },
  'loggerhead-turtle': { threat: 0, gap: .32 },
  'olive-ridley-turtle': { threat: 0, gap: .3 },
  'goliath-grouper': { threat: .35, gap: .34 },
  'giant-sea-bass': { threat: .3, gap: .34 },
  // The carpet sharks lie on the bottom and take little notice of a school above them.
  'nurse-shark': { threat: .15, gap: .3 },
  'zebra-shark': { threat: .1, gap: .3 },
  'tasselled-wobbegong': { threat: .15, gap: .26 },
  'angelshark': { threat: .15, gap: .26 },
  lionfish: { threat: .1, gap: .16 },
  // Reef animals keep to the reef (reef-life.ts): the school never meets them.
  'day-octopus': { threat: 0, gap: 0 },
  'giant-cuttlefish': { threat: 0, gap: 0 },
  'giant-moray': { threat: 0, gap: 0 },
  'giant-pacific-octopus': { threat: 0, gap: 0 }, 'blue-ringed-octopus': { threat: 0, gap: 0 }, 'mimic-octopus': { threat: 0, gap: 0 }, 'coconut-octopus': { threat: 0, gap: 0 }, 'broadclub-cuttlefish': { threat: 0, gap: 0 }, 'flamboyant-cuttlefish': { threat: 0, gap: 0 },
  'bigfin-reef-squid': { threat: .05, gap: .12 }, 'bobtail-squid': { threat: 0, gap: .06 }, 'chambered-nautilus': { threat: 0, gap: .12 },
  clownfish: { threat: 0, gap: 0 },
  'garden-eel': { threat: 0, gap: 0 },
  'common-seahorse': { threat: 0, gap: 0 },
  // (tuna themselves: a lone one is no stranger to the school)
  'yellowfin-tuna': { threat: 0, gap: .12 },
  'dogtooth-tuna': { threat: .1, gap: .16 },
  'ribbon-eel': { threat: 0, gap: .08 },
  // The barracuda and the groupers hunt fish; the small bottom sharks, the guitarfish, the batfish and the krait are no danger. The morays keep to their dens.
  'chevron-barracuda': { threat: .3, gap: .28 }, 'giant-grouper': { threat: .35, gap: .36 }, 'potato-cod': { threat: .25, gap: .3 },
  'epaulette-shark': { threat: 0, gap: .12 }, 'brownbanded-bamboo-shark': { threat: .05, gap: .14 }, 'bowmouth-guitarfish': { threat: 0, gap: .26 }, 'circular-batfish': { threat: 0, gap: .18 }, 'banded-sea-krait': { threat: 0, gap: .1 },
  'green-moray': { threat: 0, gap: 0 }, 'wolf-eel': { threat: 0, gap: 0 },
};

/** The great white's hunting behavior (used by src/lib/marine-motion.ts). */
export const GREAT_WHITE_HUNT = {
  /** Chance that an encounter becomes a charge: rolled once, when the encounter begins. */
  attackProbability: .2,
  /** Coming within this distance of the school's center begins an encounter... */
  encounterRadius: 3,
  /** ...which ends once the shark is this far away again, so the next approach is a new encounter. */
  releaseRadius: 4.8,
  /** A pass (not a charge) that has gone on this long with the shark still alongside the school ends too (s): loitering by it, it decides again. */
  encounterLongest: 30,
  /** The charge: top speed (× cruise), turn rate (× usual), and its longest duration (s). */
  chargeSpeed: 2.1, chargeTurn: 1.4, chargeDuration: 7,
  /** Seconds after a charge before another encounter can become one. */
  cooldown: 50,
};

/**
 * Whether a hunter's `encounter`-th encounter with the school becomes a charge: decided once, when
 * the encounter begins, never re-rolled while it lasts. Deterministic for a hunter (its lane) and a
 * seed, so a scene replays exactly; over many encounters, `attackProbability` of them come up.
 */
export const attackRoll = (hunter: number, seed: number, encounter: number) =>
  variation(hunter * 7.31 + seed * 131 + 11, encounter) < GREAT_WHITE_HUNT.attackProbability;

/** What the school knows about one large animal, refreshed every step by the simulation. */
export type SchoolNeighbor = {
  model: MarineModel;
  /** Position (world), heading, speed and footprint (half-length, half-width). */
  x: number; y: number; z: number; heading: number; speed: number; halfLength: number; halfWidth: number;
  /** 0 while deep on a dive (out of sight), 1 near the surface. */
  presence: number;
  /** Charging the school right now. */
  charging: boolean;
};

export type SchoolMood = 'calm' | 'alert' | 'panic' | 'recover';

/** Arc-length spacing of the recorded trail of the school's lead (units), and how many points it keeps. */
const TRAIL_STEP = .1, TRAIL_POINTS = 90;
/** Where along its look-ahead the lead checks the shore (fractions), so a small islet is not jumped over. */
const LOOKS = [.35, .7, 1];
/** The large animals' usual world height: apparentShift() measures depth from it. */
const LEVEL = -.94;
/** Islets are small sandbars: fish may pass them this much closer than the main island (units). */
const ISLET_ALLOWANCE = .45;
/** The farthest out (a share of its frame) the lead ever goes, where the camera shows it: see advanceLead. */
const LEAD_HOLD = .97;
/** A tuna's body (see marine-bodies.ts), and the room the fish keep between its lowest point and the bottom (units). */
export const TUNA_HULL: Hull = { keel: .09, wing: .05, nose: .04, tail: .08, crest: .1, width: .1, length: .3 };
export const TUNA_MARGIN = .04;
/**
 * The least water (units from the bottom to the calm surface) the school lives in: a school is deep, not just a fish (its fish
 * spread a third of a unit above and below the lead, which rides at mid-depth), and tuna keep to deep water, off the shelf and
 * away from its walls, where a fish would be lifted to the surface. As a hull for the places too shallow for it: its keel is
 * that much water less the room it keeps.
 */
export const SCHOOL_DEPTH = 1.1;
/**
 * How much nearer the shallows than the large animals keep (units) the school's fish may come: they are small, and a school in a
 * narrow pass between the island's shelf and the edge of the view must not be pushed apart by the shelf (the fish rise over a slope).
 */
export const SCHOOL_SLACK = .3;
/** How fast (units/s) a fish is put back out of water too shallow for it (about a few times its pace), and how far in from the edge of such water it is kept (about its length: its nose or tail then is not over the slope). */
const KEEP_OUT_PUSH = 1.5, KEEP_OUT_EDGE = .2;
/** How far from the water too shallow for it (units) a fish starts turning off it, so it never swims pressed against the wall it rises to there. */
const KEEP_OFF_WALL = .6;
export const SCHOOL_WATER: Hull = { ...TUNA_HULL, keel: SCHOOL_DEPTH - TUNA_MARGIN, crest: 0 };
/** How far out the school's lead starts at most (its ocean's edge: 1), and how far beyond the fishes' clearance from the shore. */
const START_EDGE = .96, START_CLEAR = .6;
/** An arriving school is in when its middle is this far in (its ocean's edge: 1). */
const ENTERED_EDGE = .95;
const FISH = TUNA_HULL, FISH_MARGIN = TUNA_MARGIN, FISH_ROOM = FISH.keel + FISH_MARGIN;
/**
 * The bottom a fish clears (world y): as it is drawn, with the corals and rocks standing on it. A fish is smaller than the baked grid's
 * reach (the grid holds the highest the drawing is nearby, which over the Coral Reef's outer wall is a good deal higher than the
 * drawing a fish passes a hand's breadth from): it would be lifted to the surface by the wall it swims along.
 */
const bottomAt = (seabed: Seabed, x: number, z: number) => seabed.exact(x, z) + Math.max(0, seabed.floor(x, z) - seabed.ground(x, z));
/** The lowest a fish's middle may be (world y): every point of its hull `margin` over the bottom under it (marine-bodies.ts, `lowestMiddle`). */
let fishBed: Seabed | null = null;
const underFish = { floor: (x: number, z: number) => bottomAt(fishBed!, x, z) };
function lowestFish(seabed: Seabed, margin: number, x: number, z: number, heading: number, pitch: number, roll: number) {
  fishBed = seabed;
  return lowestMiddle(underFish, FISH, margin, x, z, heading, pitch, roll);
}
/**
 * A height (world y) a fish's middle is never below the lowest it may be, found from the baked grid alone (which is never lower than
 * what `bottomAt` is, drawing and rocks together: the exact lookup is a good deal dearer): a fish above it needs no looking at.
 */
const surelyAbove = (seabed: Seabed, margin: number, x: number, z: number, heading: number, pitch: number, roll: number) => lowestMiddle(seabed, FISH, margin, x, z, heading, pitch, roll);
/** How much farther up the screen a point appears per unit higher in the water (see apparentShift()). */
const SLANT = apparentShift(0) - apparentShift(1);
/**
 * How far around its anchor fish the tap target gathers the school's main body (units): fish beyond
 * are stragglers, or the other part of a split school, and the target does not stretch to them.
 */
const HIT_STRAY = 2.5;
/** The quickest the tap target moves (units/s: a bit over a fleeing fish's top speed), and how far it has to be from the school's middle to be put there at once, not carried (units). */
const HIT_SPEED = 1.6, HIT_SNAP = 4;
/** Tail phases wrap at a multiple of a full beat, so they stay precise as 32-bit floats. */
const PHASE_WRAP = TAU * 64;
/** Where fish start turning back from the frame (its edge measure), tested as a sixth power without roots. */
const EDGE_TEST = .92 ** 6, INSIDE = { edge: 0, nx: 0, nz: 0 };
/**
 * steering's frame() (where a point sits in the ocean area, 1 at its edge, and the inward direction)
 * with products in place of powers, written into `out`: the school asks it often.
 */
function frameAt(x: number, z: number, out: { edge: number; nx: number; nz: number }, world: World) {
  const u = x / world.x, v = z / world.z, u2 = u * u, v2 = v * v, u4 = u2 * u2, v4 = v2 * v2;
  const gx = u4 * u / world.x, gz = v4 * v / world.z, g = Math.sqrt(gx * gx + gz * gz) || 1;
  out.edge = Math.pow(u4 * u2 + v4 * v2, 1 / 6); out.nx = -gx / g; out.nz = -gz / g;
  return out;
}
// Cheaper equivalents of Math.hypot and steering's wrap() for the school's per-fish work.
const norm = (x: number, z: number) => Math.sqrt(x * x + z * z);
const wrapAngle = (angle: number) => angle - TAU * Math.round(angle / TAU);

/**
 * The school: a lead point that roams the ocean like one of the large animals (keeping its
 * distance offshore, turning broadly, rising and falling), and fish that follow its trail, each
 * holding a slowly drifting place in a loose oval behind it while keeping their distance from one
 * another and matching their neighbors. So the school stays elongated and bends into an arc when
 * it turns. A shared mood (calm, alert, panic, recover) sets how tightly the fish hold together
 * and how fast they swim; threats are judged once per step for the whole school, and each fish
 * only checks the few animals that are near. Allocation-free per step.
 */
export function createTunaSchool(initialField: ShoreField, options: {
  size?: number; seed?: number;
  /**
   * The ocean area to keep to (half-sizes, units) and extra roaming room offshore (units), shared with
   * the large animals: they widen as the island levels up (OCEAN_GROWTH in steering.ts). Read live.
   */
  ocean?: { world: World; roam: number };
  /**
   * The bottom the school swims over: it keeps off the shallows, rides higher where the water is shallow
   * and never lets a fish below the bottom. Without one, it swims at its usual depth (TUNA_SCHOOL.depth).
   */
  seabed?: Seabed;
  /** The places too shallow for a fish, and the edge of the water it keeps to (seabed.ts, `distanceTo`; at the bottom's own places, not as the camera shows them): no fish is ever put in them. */
  keepOut?: Shallows;
} = {}) {
  const n = Math.max(1, Math.round(options.size ?? TUNA_SCHOOL.size));
  const seed = options.seed ?? 0;
  const ocean = options.ocean ?? { world: { ...WORLD }, roam: 0 };
  let seabed = options.seabed ?? null;
  // (the island's field, with the water too shallow for the fish counted as shore as for the large animals, seabed.ts: the caller's)
  let field = initialField, keepOut = options.keepOut ?? null;
  const away = { distance: 0, nx: 0, nz: 1 };
  const T = TUNA_SCHOOL;
  const f32 = () => new Float32Array(n);
  // Fish state.
  const x = f32(), y = f32(), z = f32(), vx = f32(), vy = f32(), vz = f32();
  const heading = f32(), turn = f32(), pitch = f32(), panic = f32(), phase = f32(), amp = f32();
  const prevX = f32(), prevY = f32(), prevZ = f32(), prevHeading = f32(), prevPhase = f32();
  const slotA = f32(), slotB = f32(), slotC = f32(), pace = f32(), side = f32(), sizes = f32();
  // Which way round the island a fish cut off from the school is heading back (+1, -1, or 0 when with it).
  const rejoin = f32();
  // Each fish's place drifts slowly within the school (refreshed about once a second, a few fish per step).
  const driftA = f32(), driftB = f32(), driftC = f32();
  // The shore near each fish (refreshed for a third of the school per step, every step near the shore).
  const shoreD = f32(), shoreNX = f32(), shoreNZ = f32();
  // Scratch per step.
  const sepX = f32(), sepY = f32(), sepZ = f32(), nbX = f32(), nbZ = f32(), nbCount = f32(), spread = f32();
  // Published (interpolated) poses for the renderer; `bend` curves the body into turns.
  const pose = { x: f32(), y: f32(), z: f32(), heading: f32(), pitch: f32(), roll: f32(), bend: f32(), phase: f32(), amp: f32() };

  for (let i = 0; i < n; i++) {
    const r = (k: number) => variation(seed * 131 + i, k);
    // Places in the school: along its length (0 front, 1 back), across and up.
    slotA[i] = .06 + .88 * (i + r(1) * .8) / n;
    slotB[i] = (r(2) * 2 - 1) * (.35 + .65 * r(3));
    slotC[i] = r(4) * 2 - 1;
    pace[i] = .94 + .12 * r(5);
    side[i] = r(6) < .5 ? -1 : 1;
    sizes[i] = 1 + T.lengthVariation * (r(7) * 2 - 1);
    phase[i] = r(8) * TAU;
    amp[i] = .07;
  }

  // The lead, starting in the middle of its roaming band on the far side of the island.
  const lead = {
    x: 0, z: 0, y: T.depth, heading: 0, speed: T.cruiseSpeed, turn: 0, want: 0,
    direction: variation(seed, 9) < .5 ? 1 : -1, halfTurn: 0,
    /** How wide the school may spread here (1 full width), narrowing into a stream where the water between the shore and the frame is tight. */
    squeeze: 1,
    /** Its distance offshore (units), and how often it has moved to the front of its school's largest group. */
    shore: 0, reseats: 0,
  };
  {
    const angle = -2.3 + variation(seed, 11) * .6, shift = apparentShift(T.depth - LEVEL);
    let radius = 1.5;
    // (it starts in the first water that is clear of the shallows, no farther out than the view's edge: with a wide shelf the deep water is a ring there)
    const start = { edge: 0, nx: 0, nz: 0 };
    while (radius < 6 && frameAt(radius * Math.cos(angle), radius * Math.sin(angle), start, ocean.world).edge < START_EDGE
      && field.island(radius * Math.cos(angle), radius * Math.sin(angle), ISLET_ALLOWANCE).distance < Math.min((T.roam[0] + T.roam[1] + ocean.roam) / 2, T.fishClearance + START_CLEAR)) radius += .05;
    lead.x = radius * Math.cos(angle);
    lead.z = radius * Math.sin(angle) - shift;
    const shore = field.island(lead.x, lead.z + shift, ISLET_ALLOWANCE);
    lead.heading = Math.atan2(-shore.nz * lead.direction, shore.nx * lead.direction);
  }
  // Recorded trail of the lead (newest first), extended straight back from the start.
  // Positions and directions of travel (unit vectors, so fish need no trigonometry to use them).
  const trailX = new Float32Array(TRAIL_POINTS), trailZ = new Float32Array(TRAIL_POINTS), trailHX = new Float32Array(TRAIL_POINTS), trailHZ = new Float32Array(TRAIL_POINTS);
  for (let k = 0; k < TRAIL_POINTS; k++) {
    trailX[k] = lead.x - Math.sin(lead.heading) * TRAIL_STEP * k;
    trailZ[k] = lead.z - Math.cos(lead.heading) * TRAIL_STEP * k;
    trailHX[k] = Math.sin(lead.heading); trailHZ[k] = Math.cos(lead.heading);
  }
  let trailHead = 0, sinceTrail = 0;
  const trailAt = (k: number) => (trailHead + k) % TRAIL_POINTS;
  /** A point `distance` behind the lead along its trail, and the direction of travel there. */
  const along = { x: 0, z: 0, hx: 0, hz: 1 };
  const behind = (distance: number) => {
    const s = (distance - sinceTrail) / TRAIL_STEP;
    if (s <= 0) {
      along.hx = Math.sin(lead.heading); along.hz = Math.cos(lead.heading);
      along.x = lead.x - along.hx * distance; along.z = lead.z - along.hz * distance;
      return along;
    }
    const k = Math.min(TRAIL_POINTS - 2, Math.floor(s)), t = Math.min(1, s - k);
    const a = trailAt(k), b = trailAt(k + 1);
    along.x = trailX[a] + (trailX[b] - trailX[a]) * t;
    along.z = trailZ[a] + (trailZ[b] - trailZ[a]) * t;
    const hx = trailHX[a] + (trailHX[b] - trailHX[a]) * t, hz = trailHZ[a] + (trailHZ[b] - trailHZ[a]) * t, h = norm(hx, hz) || 1;
    along.hx = hx / h; along.hz = hz / h;
    return along;
  };

  /**
   * The height the school swims at (world y): its place in the water between the lowest it may be, over the
   * highest bottom under its lead and the way it is heading, and just under the surface; `band` is how far
   * up (0 to 1). Each fish rides over the bottom under it on its own (advanceFish). Without a seabed, its
   * usual depth, drifting by `depthRange` about it.
   */
  const levelFor = (band: number) => {
    if (!seabed) return T.depth + T.depthRange * (band * 2 - 1);
    const hx = Math.sin(lead.heading), hz = Math.cos(lead.heading);
    let top = bottomAt(seabed, lead.x, lead.z);
    for (const d of [1.2 * lead.speed, 3 * lead.speed]) top = Math.max(top, bottomAt(seabed, lead.x + hx * d, lead.z + hz * d));
    const low = top + FISH_ROOM + T.shape[2] * 1.2, high = Math.max(low, SURFACE_Y - FISH.crest - T.shape[2] * 1.2 - .02);
    // Its usual depth, drifting up and down about it; where the water leaves it no room for that, as high or low as it allows.
    return clamp(T.depth + T.depthRange * (band * 2 - 1), low, high);
  };
  lead.y = levelFor(.5);
  const sampleShore = (i: number) => {
    const s = field.island(x[i], z[i] + apparentShift(y[i] - LEVEL), ISLET_ALLOWANCE);
    shoreD[i] = s.distance; shoreNX[i] = s.nx; shoreNZ[i] = s.nz;
  };
  // Place the fish in their slots behind the lead.
  const placeFish = () => {
    for (let i = 0; i < n; i++) {
      driftA[i] = .05 * Math.sin(i * 1.7 * 1.3 + seed); driftB[i] = .18 * Math.sin(i * 1.7 * 1.9 + 2.1); driftC[i] = .35 * Math.sin(i * 1.7 * 1.1 + 4.2);
      const a = clamp(slotA[i] + driftA[i], .02, .98), p = behind(a * T.shape[0]);
      const width = T.shape[1] * Math.sin(Math.PI * (.1 + .8 * a));
      x[i] = p.x + p.hz * (slotB[i] + driftB[i]) * width;
      z[i] = p.z - p.hx * (slotB[i] + driftB[i]) * width;
      // (a fish strung out behind the lead that would be in the shallows is drawn in to the lead instead)
      for (let k = 0; k < 6 && field.island(x[i], z[i] + apparentShift(lead.y - LEVEL), ISLET_ALLOWANCE).distance < T.fishClearance; k++) { x[i] = (x[i] + lead.x) / 2; z[i] = (z[i] + lead.z) / 2; }
      y[i] = lead.y + clamp(slotC[i] + driftC[i], -1.2, 1.2) * T.shape[2];
      heading[i] = Math.atan2(p.hx, p.hz);
      vx[i] = p.hx * T.cruiseSpeed; vz[i] = p.hz * T.cruiseSpeed;
      prevX[i] = x[i]; prevY[i] = y[i]; prevZ[i] = z[i]; prevHeading[i] = heading[i]; prevPhase[i] = phase[i];
      sampleShore(i);
    }
  };
  placeFish();
  /**
   * Arriving as a new discovery (motion.holdSchool()): `held` out of sight until released, then
   * `entering` (swimming in toward `goal`, the frame not turning it back) until it is well in view.
   */
  const arrival = { held: false, entering: false, goalX: 0, goalZ: 0 };

  const state = {
    mood: 'calm' as SchoolMood,
    /** Center of the fish, their average velocity, and how far they spread (RMS distance from the center). */
    centerX: 0, centerY: T.depth, centerZ: 0, velocityX: 0, velocityZ: 0, spread: 1,
    /** Strongest threat nearby (0..1), the most frightened fish (0..1), and the worst fright since the school was last calm. */
    alert: 0, fear: 0, scare: 0,
    /** Seconds since the last scare. */
    sinceScare: Infinity,
  };
  const measure = () => {
    let cx = 0, cy = 0, cz = 0, ax = 0, az = 0;
    for (let i = 0; i < n; i++) { cx += x[i]; cy += y[i]; cz += z[i]; ax += vx[i]; az += vz[i]; }
    state.centerX = cx / n; state.centerY = cy / n; state.centerZ = cz / n; state.velocityX = ax / n; state.velocityZ = az / n;
    let s = 0;
    for (let i = 0; i < n; i++) s += (x[i] - state.centerX) ** 2 + (z[i] - state.centerZ) ** 2;
    state.spread = Math.sqrt(s / n);
  };
  measure();

  /**
   * The school's largest group (fish linked by gaps under 1 unit), found without allocating: its
   * size, center and average velocity.
   */
  const visited = new Uint8Array(n), stack = new Int16Array(n), group = new Int16Array(n);
  const largest = { size: 0, x: 0, z: 0, vx: 0, vz: 0 };
  const findLargestGroup = () => {
    visited.fill(0);
    largest.size = 0;
    for (let i = 0; i < n; i++) {
      if (visited[i]) continue;
      let top = 0, count = 0;
      stack[top++] = i; visited[i] = 1;
      while (top) {
        const a = stack[--top];
        group[count++] = a;
        for (let j = 0; j < n; j++) {
          if (!visited[j] && (x[a] - x[j]) ** 2 + (z[a] - z[j]) ** 2 < 1) { visited[j] = 1; stack[top++] = j; }
        }
      }
      if (count <= largest.size) continue;
      let gx = 0, gz = 0, gvx = 0, gvz = 0;
      for (let k = 0; k < count; k++) { const f = group[k]; gx += x[f]; gz += z[f]; gvx += vx[f]; gvz += vz[f]; }
      largest.size = count; largest.x = gx / count; largest.z = gz / count; largest.vx = gvx / count; largest.vz = gvz / count;
    }
    return largest;
  };
  /**
   * The lead is only the school's guide, never seen: if it has run away from the school (most of the
   * fish held back far behind it, by an islet or a crowd of animals), it moves to the front of the
   * school's largest group, and the school carries on from there, as a real school follows its majority.
   */
  function reseatLead() {
    const main = findLargestGroup();
    if (main.size < n * .45 || norm(main.x - lead.x, main.z - lead.z) < T.shape[0] + 1) return;
    const speed = norm(main.vx, main.vz) || 1e-6, hx = main.vx / speed, hz = main.vz / speed;
    lead.x = main.x + hx * T.shape[0] * .4; lead.z = main.z + hz * T.shape[0] * .4;
    lead.heading = Math.atan2(hx, hz); lead.turn = 0; lead.want = 0; lead.halfTurn = 0; lead.speed = T.cruiseSpeed * .8;
    const shore = field.island(lead.x, lead.z + apparentShift(lead.y - LEVEL), ISLET_ALLOWANCE);
    lead.direction = hx * -shore.nz + hz * shore.nx >= 0 ? 1 : -1;
    trailHead = 0; sinceTrail = 0;
    for (let k = 0; k < TRAIL_POINTS; k++) {
      trailX[k] = lead.x - hx * TRAIL_STEP * k; trailZ[k] = lead.z - hz * TRAIL_STEP * k; trailHX[k] = hx; trailHZ[k] = hz;
    }
    for (let i = 0; i < n; i++) rejoin[i] = 0;
    lead.reseats++;
  }

  /**
   * Where a tap selects the school (tuna-school-mesh.tsx lays its one tap target over this): an oval
   * where the camera shows the fish at the school's depth, over the main body of the school (the
   * larger part if it splits, stragglers aside), turned along its longest spread and reaching twice
   * its spread each way plus `hitPadding`, kept within `hitSize`. Measured from the published poses,
   * so it follows the school through every mood; no allocation.
   */
  const hitArea = { x: 0, y: T.depth, z: 0, heading: 0, along: 0, across: 0 };
  /** The fish the tap target is built around, and how many fish are within HIT_STRAY of each (refreshed each step). */
  let hitAnchor = 0;
  const hitCounts = new Uint16Array(n);
  let hitTime = 0, hitMeasured = false;
  /**
   * The fish with the most others near it: in the thick of the school, and in its larger part when it
   * splits. Kept until another fish is clearly more central, so the target never flickers between two
   * halves of a school.
   */
  const pickHitAnchor = () => {
    hitCounts.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if ((x[i] - x[j]) ** 2 + (z[i] - z[j]) ** 2 < HIT_STRAY * HIT_STRAY) { hitCounts[i]++; hitCounts[j]++; }
      }
    }
    let best = hitAnchor;
    for (let i = 0; i < n; i++) if (hitCounts[i] > hitCounts[best]) best = i;
    if (hitCounts[best] > hitCounts[hitAnchor] + 2) hitAnchor = best;
  };
  /** The mean position of the fish within HIT_STRAY of (sx, sz), written into `middle`. */
  const middle = { x: 0, y: 0, z: 0, count: 0 };
  const within = (i: number, sx: number, sz: number) => (pose.x[i] - sx) ** 2 + (pose.z[i] - sz) ** 2 <= HIT_STRAY * HIT_STRAY;
  const gather = (sx: number, sz: number) => {
    let count = 0, mx = 0, my = 0, mz = 0;
    for (let i = 0; i < n; i++) if (within(i, sx, sz)) { count++; mx += pose.x[i]; my += pose.y[i]; mz += pose.z[i]; }
    // Never empty: the anchor is within reach of both points gathered around (its own place, and a mean of fish within its reach).
    middle.x = mx / count; middle.y = my / count; middle.z = mz / count; middle.count = count;
  };
  const measureHitArea = () => {
    // The middle of the fish around the anchor, then of those around that: a step into the densest part.
    gather(pose.x[hitAnchor], pose.z[hitAnchor]);
    gather(middle.x, middle.z);
    let cx = middle.x, cz = middle.z;
    const cy = middle.y;
    // It moves with the school at the school's pace, never faster than the quickest of the fish (HIT_SPEED): a school splitting in two
    // or a fish leaving its reach moves the middle of the fish around the anchor in a jump. (A school put somewhere else is another matter.)
    const step = Math.max(1 / 60, time - hitTime) * HIT_SPEED, jump = Math.hypot(cx - hitArea.x, cz - hitArea.z);
    hitTime = time;
    if (hitMeasured && jump > step && jump < HIT_SNAP) { cx = hitArea.x + (cx - hitArea.x) / jump * step; cz = hitArea.z + (cz - hitArea.z) / jump * step; }
    hitMeasured = true;
    // Their spread as the camera shows it: a fish higher in the water appears farther up the screen.
    let xx = 0, xz = 0, zz = 0;
    for (let i = 0; i < n; i++) {
      if (!within(i, cx, cz)) continue;
      const dx = pose.x[i] - cx, dz = pose.z[i] - cz - (pose.y[i] - cy) * SLANT;
      xx += dx * dx; xz += dx * dz; zz += dz * dz;
    }
    xx /= middle.count; xz /= middle.count; zz /= middle.count;
    // Spread along the school and across it (their squares are mid ± half), and the longest spread's
    // direction as a heading (0 along +z, like the fish's).
    const mid = (xx + zz) / 2, half = Math.sqrt(((xx - zz) / 2) ** 2 + xz * xz);
    hitArea.x = cx; hitArea.y = cy; hitArea.z = cz;
    hitArea.heading = Math.PI / 2 - Math.atan2(2 * xz, xx - zz) / 2;
    hitArea.along = clamp(2 * Math.sqrt(mid + half) + T.hitPadding, T.hitSize[0], T.hitSize[1]);
    hitArea.across = clamp(2 * Math.sqrt(Math.max(0, mid - half)) + T.hitPadding, T.hitSize[0], T.hitSize[1]);
  };

  /** Animals near enough to matter this step (indices into the list passed to step()), and their headings' sine and cosine. */
  const near: number[] = [], nearHX: number[] = [], nearHZ: number[] = [];
  let time = 0, steps = 0;

  const frameA = { edge: 0, nx: 0, nz: 0 }, frameB = { edge: 0, nx: 0, nz: 0 }, frameFish = { edge: 0, nx: 0, nz: 0 };
  /** How far offshore the frame allows at (px, pz), along the shore's outward normal (nx, nz). */
  const frameLimit = (px: number, pz: number, distance: number, nx: number, nz: number) => {
    const edge = frameAt(px, pz, frameA, ocean.world).edge, outer = frameAt(px + nx * .5, pz + nz * .5, frameB, ocean.world).edge;
    return outer > edge + 1e-4 ? distance + (.95 - edge) * .5 / (outer - edge) : distance + 3;
  };

  /** The lead's course: roam along the coast at a drifting distance offshore, away from threats, clear of the island and frame. */
  function steerLead(dt: number, animals: readonly SchoolNeighbor[]) {
    const shift = apparentShift(lead.y - LEVEL);
    const px = lead.x, pz = lead.z + shift, hx = Math.sin(lead.heading), hz = Math.cos(lead.heading);
    const here = field.island(px, pz, ISLET_ALLOWANCE);
    const reach = .4 + lead.speed * 4;
    lead.shore = here.distance;
    // The water the school can use, here and a little ahead: from the inner fish's line to the frame.
    // Where that is narrower than the school, it slims into a stream along the middle.
    const coast = T.fishClearance + .2, limit = frameLimit(px, pz, here.distance, here.nx, here.nz);
    const ax = px + hx * reach * .8, az = pz + hz * reach * .8, ahead = field.island(ax, az, ISLET_ALLOWANCE);
    const room = Math.min(limit, frameLimit(ax, az, ahead.distance, ahead.nx, ahead.nz)) - coast;
    lead.squeeze += (clamp((room - .1) / (2 * T.shape[1]), .3, 1) - lead.squeeze) * ease(1, dt);
    const halfWidth = T.shape[1] * lead.squeeze, low = coast + halfWidth, high = Math.max(low, limit - halfWidth);
    // Roam: along the coast at a distance that drifts slowly, with a gentle wander so the path never repeats.
    const band = .5 + .5 * (.7 * Math.sin(time * TAU / 71 + seed * 3.1) + .3 * Math.sin(time * TAU / 29 + seed * 1.3));
    let target = clamp(T.roam[0] + (T.roam[1] + ocean.roam - T.roam[0]) * band, low, high);
    // A large animal going round with it (any but a threat, which it flees): the school takes a lane of its own beside it, inside or
    // outside, whichever it is on already (the other where there is no room on that side), rather than swim on round with it in its middle.
    for (let m = 0; m < near.length; m++) {
      const a = animals[near[m]];
      if (SCHOOL_REACTIONS[a.model].threat) continue;
      const weight = a.presence * smoothstep(a.halfLength + T.shape[0] + 1.5, a.halfLength + T.shape[0] * .5, norm(a.x - state.centerX, a.z - state.centerZ));
      if (weight <= 0) continue;
      const theirs = field.island(a.x, a.z + shift, ISLET_ALLOWANCE).distance, gap = a.halfWidth + halfWidth + .3;
      if (Math.abs(target - theirs) >= gap) continue;
      let side = here.distance >= theirs ? 1 : -1;
      if (theirs + side * gap > high || theirs + side * gap < low) side = -side;
      target += (clamp(theirs + side * gap, low, high) - target) * weight;
    }
    const radial = clamp((target - here.distance) * 1.1, -.6, .9);
    const wander = .32 * Math.sin(time * TAU / 23 + seed) + .2 * Math.sin(time * TAU / 57 + seed * 2.7);
    const tx = -here.nz * lead.direction, tz = here.nx * lead.direction;
    const rx = tx + radial * here.nx, rz = tz + radial * here.nz, c = Math.cos(wander), s = Math.sin(wander);
    let wx = rx * c + rz * s, wz = -rx * s + rz * c;
    if (arrival.entering) {
      // Swimming in: straight for the water it will roam.
      const dx = arrival.goalX - lead.x, dz = arrival.goalZ - lead.z, d = norm(dx, dz) || 1e-6;
      wx = dx / d * 1.3; wz = dz / d * 1.3;
    }
    // Island and islets: turn along the coast before the school's inner edge would reach the shore.
    const inner = low - .3;
    let threat = 0, nx = 0, nz = 0;
    for (let k = 0; k < LOOKS.length; k++) {
      const part = LOOKS[k], sample = field.island(px + hx * reach * part, pz + hz * reach * part, ISLET_ALLOWANCE);
      const closing = (here.distance - sample.distance) * lead.speed / (reach * part);
      if (closing <= 1e-3) continue;
      const urgency = smoothstep(7, 2, (here.distance - inner) / closing);
      threat = Math.max(threat, urgency);
      nx += sample.nx * urgency; nz += sample.nz * urgency;
    }
    const normal = norm(nx, nz) || 1;
    nx /= normal; nz /= normal;
    // (sliding along the coast the way it goes round the island, so a bend never turns it back)
    const slide = clamp((nx * tz - nz * tx) * 4, -1, 1);
    wx += (nx * 1.2 - nz * slide) * threat * 2.2; wz += (nz * 1.2 + nx * slide) * threat * 2.2;
    if (here.distance < inner) { const push = (inner - here.distance) * 6; wx += here.nx * push; wz += here.nz * push; }
    // Frame: keep the whole school in view.
    const edgeAhead = frameAt(px + hx * reach, pz + hz * reach, frameA, ocean.world), edgeHere = frameAt(px, pz, frameB, ocean.world);
    const skirtWeight = arrival.entering ? 0 : smoothstep(.86, .98, edgeAhead.edge) * 1.8;
    const back = arrival.entering ? 0 : smoothstep(.9, 1, edgeHere.edge) * 2 + Math.max(0, edgeHere.edge - 1) * 10;
    // (along it the way it goes round the island: the frame's inward normal is against the shore field's)
    const skirt = -lead.direction;
    wx += edgeAhead.nx * (skirtWeight * .8 + back) - edgeAhead.nz * skirt * skirtWeight;
    wz += edgeAhead.nz * (skirtWeight * .8 + back) + edgeAhead.nx * skirt * skirtWeight;
    // Threats: turn the whole school away, more firmly the closer and more dangerous they are. A
    // charge it cannot outswim: the school holds roughly to its course and the fish split around it.
    for (let m = 0; m < near.length; m++) {
      const a = animals[near[m]], reaction = SCHOOL_REACTIONS[a.model];
      if (!reaction.threat) {
        // A large animal in the way: the school swings round it (the bigger, the wider), though fish
        // may still split around it.
        const dx = lead.x - a.x, dz = lead.z - a.z, d = norm(dx, dz) || 1e-6;
        const weight = a.presence * smoothstep(a.halfLength + 1.8, a.halfLength + .5, d) * clamp(a.halfLength * a.halfWidth * 1.2, .15, 1);
        wx += dx / d * weight * .9; wz += dz / d * weight * .9;
        continue;
      }
      const dx = state.centerX - a.x, dz = state.centerZ - a.z, d = norm(dx, dz) || 1e-6;
      const weight = reaction.threat * a.presence * smoothstep(T.alertRadius + a.halfLength * .5, a.halfLength + .5, d) * (a.charging ? .6 : 1);
      // Out of its path as well as away: to whichever side of its heading the school already is.
      const ahx = Math.sin(a.heading), ahz = Math.cos(a.heading), lat = dx * ahz - dz * ahx;
      const sideways = (Math.abs(lat) > .1 ? Math.sign(lat) : lead.direction) * smoothstep(-1, .5, (dx * ahx + dz * ahz) / d);
      wx += (dx / d * .6 + ahz * sideways) * weight; wz += (dz / d * .6 - ahx * sideways) * weight;
    }
    // How far to turn; a half turn keeps to its side (out to sea) until it is done. One forced on the school (by a threat, or water too
    // narrow ahead) also reverses its way round; otherwise it goes round the island the way it goes, always.
    let change = wrapAngle(Math.atan2(wx, wz) - lead.heading);
    if (!lead.halfTurn && Math.abs(change) > 2.5) {
      lead.halfTurn = Math.sign(here.nx * hz - here.nz * hx) || 1;
      if (wx * tx + wz * tz < 0) lead.direction *= -1;
    }
    if (lead.halfTurn && Math.sign(change) !== lead.halfTurn && Math.abs(change) > 1.8) change += lead.halfTurn * TAU;
    if (Math.abs(change) < 1.2) lead.halfTurn = 0;
    lead.want += (change - lead.want) * ease(2, dt);
  }

  function advanceLead(dt: number) {
    // A half turn (a reversal) is quicker and slower-paced, so it fits between the island and the frame.
    const rate = T.schoolTurnRate * (lead.halfTurn ? 2.2 : 1);
    const wanted = clamp(lead.want * 1.2, -rate, rate);
    lead.turn += (wanted - lead.turn) * ease(2.5, dt);
    lead.heading = wrapAngle(lead.heading + lead.turn * dt);
    lead.want -= lead.turn * dt;
    // Pace: a slow swing, quicker when alert; waits for stragglers, and cruises slowly while the school regroups.
    const settled = 1 - smoothstep(.3, 1, state.scare) * (1 - smoothstep(1, T.regroupTime, state.sinceScare));
    const lag = norm(lead.x - state.centerX, lead.z - state.centerZ) - T.shape[0] * .5;
    const target = T.cruiseSpeed * (1 + .08 * Math.sin(time * TAU / 31 + seed)) * (1 + .25 * state.alert)
      * (.6 + .4 * settled) * clamp(1.25 - lag * .45, .2, 1.1) * (lead.halfTurn ? .75 : 1);
    lead.speed += (target - lead.speed) * ease(1.2, dt);
    lead.x += Math.sin(lead.heading) * lead.speed * dt;
    lead.z += Math.cos(lead.heading) * lead.speed * dt;
    // However it turns (fleeing a threat at the edge of the view, or squeezed round an islet's shelf), it never goes on out past the
    // frame: what of its step took it past LEAD_HOLD is taken back, so it slides along the edge.
    const seen = frameAt(lead.x, lead.z + apparentShift(lead.y - LEVEL), frameB, ocean.world);
    if (seen.edge > LEAD_HOLD) {
      const push = Math.min((seen.edge - LEAD_HOLD) * Math.min(ocean.world.x, ocean.world.z), lead.speed * dt);
      lead.x += seen.nx * push; lead.z += seen.nz * push;
    }
    // Depth: slow rises and descents, over the bottom wherever it lies.
    const band = .5 + .5 * (.65 * Math.sin(time * TAU / 43 + seed * 5.3) + .35 * Math.sin(time * TAU / 101 + seed));
    if (seabed) lead.y += (levelFor(band) - lead.y) * ease(1.1, dt);
    else lead.y = levelFor(band);
    // Record the trail every TRAIL_STEP of travel.
    sinceTrail += lead.speed * dt;
    while (sinceTrail >= TRAIL_STEP) {
      sinceTrail -= TRAIL_STEP;
      trailHead = (trailHead + TRAIL_POINTS - 1) % TRAIL_POINTS;
      const hx = Math.sin(lead.heading), hz = Math.cos(lead.heading);
      trailX[trailHead] = lead.x - hx * sinceTrail; trailZ[trailHead] = lead.z - hz * sinceTrail;
      trailHX[trailHead] = hx; trailHZ[trailHead] = hz;
    }
  }

  /** Fish, one step: follow their places behind the lead, keep apart, match neighbors, and flee or avoid what is near. */
  function advanceFish(dt: number, animals: readonly SchoolNeighbor[]) {
    // How far the school still is from settled after its last scare (0 settled, up to 1 just after a bad one).
    const unsettled = smoothstep(.3, 1, state.scare) * (1 - smoothstep(1, T.regroupTime, state.sinceScare));
    // The school breathes: slowly tighter and looser; tighter when alert; loose after a scare, closing in as it regroups.
    const breathe = 1 + .14 * Math.sin(time * TAU / 47 + seed * 2.2);
    const looseness = breathe * (1 - .3 * state.alert) * (1 + .9 * unsettled);
    const R = T.separationRadius, R2 = R * R, A2 = (R * 2.2) ** 2;
    // Pairs: separation, neighbors' heading, and a startle that spreads from fish to fish.
    sepX.fill(0); sepY.fill(0); sepZ.fill(0); nbX.fill(0); nbZ.fill(0); nbCount.fill(0); spread.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = x[j] - x[i], dz = z[j] - z[i], dy = (y[j] - y[i]) * 1.5;
        const d2 = dx * dx + dz * dz + dy * dy;
        if (d2 > A2) continue;
        nbX[i] += vx[j]; nbZ[i] += vz[j]; nbCount[i]++;
        nbX[j] += vx[i]; nbZ[j] += vz[i]; nbCount[j]++;
        if (panic[j] > spread[i]) spread[i] = panic[j];
        if (panic[i] > spread[j]) spread[j] = panic[i];
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1e-4, push = (1 - d / R) ** 2 / d;
          sepX[i] -= dx * push; sepZ[i] -= dz * push; sepY[i] -= dy * push * .4;
          sepX[j] += dx * push; sepZ[j] += dz * push; sepY[j] += dy * push * .4;
        }
      }
    }
    // The shore near each fish: a third of the school per step, and every step for fish close to it.
    for (let i = 0; i < n; i++) if (i % 3 === steps % 3 || shoreD[i] < T.fishClearance + .6) sampleShore(i);
    // (its usual band's top, or, over water too shallow for that, as far up as the surface lets it)
    const band = T.depth + T.depthRange + .25, surface = SURFACE_Y - FISH.crest - .02;
    for (let i = 0; i < n; i++) {
      // Not below the bottom under the fish (or, without one, below the school's band).
      const floor = seabed ? bottomAt(seabed, x[i], z[i]) + FISH_ROOM : T.depth - T.depthRange - .3;
      const ceiling = seabed ? Math.min(surface, Math.max(band, floor + .2)) : band;
      if (i % 30 === steps % 30) {
        const drift = time * .05 + i * 1.7;
        driftA[i] = .05 * Math.sin(drift * 1.3 + seed); driftB[i] = .18 * Math.sin(drift * 1.9 + 2.1); driftC[i] = .35 * Math.sin(drift * 1.1 + 4.2);
      }
      // This fish's place: behind the lead along its trail, across it and above or below.
      const a = clamp(slotA[i] + driftA[i], .02, .98), b = slotB[i] + driftB[i], c = clamp(slotC[i] + driftC[i], -1.2, 1.2);
      const p = behind(a * T.shape[0] * (.75 + .25 * looseness) * (1 + .5 * (1 - lead.squeeze)));
      const width = T.shape[1] * lead.squeeze * looseness * Math.sin(Math.PI * (.1 + .8 * a));
      const slotX = p.x + p.hz * b * width, slotZ = p.z - p.hx * b * width;
      let targetX = slotX, targetZ = slotZ;
      // A straggler follows the lead's trail, which is clear water, instead of cutting straight across
      // (where an islet could be in the way): toward the trail point a little ahead of the nearest one.
      const off = norm(slotX - x[i], slotZ - z[i]);
      if (off > 1.2) {
        let best = Infinity, nearest = 0;
        for (let k = 0; k < TRAIL_POINTS; k += 3) {
          const t = trailAt(k), d = (trailX[t] - x[i]) ** 2 + (trailZ[t] - z[i]) ** 2;
          if (d < best) { best = d; nearest = k; }
        }
        const t = trailAt(Math.max(0, nearest - 6)), w = smoothstep(1.2, 2.2, off);
        targetX += (trailX[t] - targetX) * w; targetZ += (trailZ[t] - targetZ) * w;
      }
      const targetY = lead.y + c * T.shape[2] * looseness;
      // Where the school would have it: swimming with the school where it is going here, closing on its place.
      let sx = p.hx * lead.speed * T.alignmentStrength + (targetX - x[i]) * .9 * T.cohesionStrength;
      let sz = p.hz * lead.speed * T.alignmentStrength + (targetZ - z[i]) * .9 * T.cohesionStrength;
      const sy = (targetY - y[i]) * .8;
      // Far from its place, a fish hurries (up to about twice its cruising speed). Cut off from the school
      // (by the island or an islet), it swims back along the coast at the school's distance offshore: the
      // water is a ring, so this always leads back. It goes whichever way round meets the school sooner
      // (head-on if chasing it would take long) and sticks to it unless the other way becomes clearly
      // quicker, so a group never splits over the choice.
      const hurry = smoothstep(1.6, 3, off);
      if (off < 1.2) rejoin[i] = 0;
      const round = off > 1.6 ? wrapAngle(Math.atan2(slotZ, slotX) - Math.atan2(z[i], x[i])) : 0;
      if (Math.abs(round) > .4) {
        // How long each way would take, given the school's own travel round the island.
        const ahead = (round + TAU) % TAU, pace = .5 * lead.direction;
        const up = ahead / Math.max(.1, 1 - pace), down = (TAU - ahead) / (1 + pace);
        if (!rejoin[i] || (rejoin[i] > 0 ? down < up * .6 : up < down * .6)) rejoin[i] = up < down ? 1 : -1;
        const way = rejoin[i];
        // At the school's distance offshore, or the middle of the water where that is tight (an islet by the frame).
        const zi = z[i] + apparentShift(y[i] - LEVEL), middle = (T.fishClearance + .2 + frameLimit(x[i], zi, shoreD[i], shoreNX[i], shoreNZ[i])) / 2;
        const outward = clamp((Math.min(lead.shore, middle) - shoreD[i]) * .8, -.5, .5), w = smoothstep(1.6, 2.4, off);
        const swim = T.cruiseSpeed * (1.4 + .8 * hurry);
        const cx = (-shoreNZ[i] * way + shoreNX[i] * outward) * swim, cz = (shoreNX[i] * way + shoreNZ[i] * outward) * swim;
        sx += (cx - sx) * w; sz += (cz - sz) * w;
      }
      // Keep apart, match neighbors, and a little life of its own.
      let dx = sepX[i] * .5 + .04 * Math.sin(time * 1.3 + i * 2.9), dz = sepZ[i] * .5 + .04 * Math.cos(time * 1.1 + i * 4.1), dy = sepY[i] * .3;
      if (nbCount[i]) {
        dx += (nbX[i] / nbCount[i] - vx[i]) * .35 * T.alignmentStrength;
        dz += (nbZ[i] / nbCount[i] - vz[i]) * .35 * T.alignmentStrength;
      }
      // Large animals nearby: flow around their bodies (the school's place gives way inside one); threats
      // that come close, or charge, frighten.
      let fright = 0, yieldTo = 0;
      for (let m = 0; m < near.length; m++) {
        const o = animals[near[m]], reaction = SCHOOL_REACTIONS[o.model];
        if (o.presence < .05) continue;
        const ohx = nearHX[m], ohz = nearHZ[m];
        const rx = x[i] - o.x, rz = z[i] - o.z;
        // Along the animal's heading (ahead positive) and across it (its left positive).
        const lon = rx * ohx + rz * ohz, lat = rx * ohz - rz * ohx;
        // Body: keep `gap` from its footprint (more from threats), sliding round the nearer side. A
        // charge is different: the fish are caught by surprise and burst away at the last moment (below).
        const gap = reaction.gap + reaction.threat * .15 * o.presence;
        const ea = o.halfLength + gap * .7, eb = o.halfWidth + gap;
        const q = norm(lon / ea, lat / eb);
        if (q < 1.3 && !o.charging) {
          const w = smoothstep(1.3, .85, q) * o.presence, inside = smoothstep(1, .6, q) * o.presence, push = w * 1.4 + inside * 2.5;
          let gx = lon / (ea * ea), gz = lat / (eb * eb);
          const gl = norm(gx, gz) || 1;
          gx /= gl; gz /= gl;
          // Ahead of a large, harmless animal, slip round its side rather than being pushed along in front of it.
          if (!reaction.threat) gz += (Math.abs(lat) > .05 ? Math.sign(lat) : side[i]) * .8 * smoothstep(0, ea * .8, lon);
          dx += (gx * ohx + gz * ohz) * push; dz += (gx * ohz - gz * ohx) * push;
          dy += Math.sign(y[i] - o.y || side[i]) * (w * .12 + inside * .25);
          yieldTo = Math.max(yieldTo, inside);
        }
        if (!reaction.threat) continue;
        // A threat right alongside startles a little, even when it is only passing.
        fright = Math.max(fright, reaction.threat * (reaction.startle ?? .45) * smoothstep(1.05, .7, q) * o.presence);
        if (o.charging && o.presence > .3) {
          // A charge: flight for fish near the path it is about to take.
          const s = clamp(lon, -.4, o.speed * 1.1);
          const toPath = norm(rx - ohx * s, rz - ohz * s);
          fright = Math.max(fright, smoothstep(T.panicRadius, T.panicRadius * .35, toPath));
        }
      }
      const keep = (.08 + .92 * (1 - panic[i])) * (1 - .35 * unsettled) * (1 - .75 * yieldTo);
      dx += sx * keep; dz += sz * keep; dy += sy * keep;
      // Startle: rises quickly from a threat or from startled neighbors, fades once the danger has passed.
      const heard = Math.max(fright, spread[i] * .45);
      panic[i] = heard > panic[i] ? Math.min(heard, panic[i] + dt * 6) : Math.max(0, panic[i] - dt / T.panicFade);
      const scared = panic[i];
      if (scared > .02) {
        // Flee: to the side of the threat's path and away from it, keeping some momentum, with a
        // little scatter of its own and some use of depth.
        let fx = 0, fz = 0, fy = 0;
        for (let m = 0; m < near.length; m++) {
          const o = animals[near[m]], threat = SCHOOL_REACTIONS[o.model].threat;
          if (!threat) continue;
          const ohx = nearHX[m], ohz = nearHZ[m];
          const rx = x[i] - o.x, rz = z[i] - o.z, d = norm(rx, rz) || 1e-4;
          const lat = rx * ohz - rz * ohx;
          const sideways = Math.abs(lat) > .05 ? Math.sign(lat) : side[i];
          const weight = threat * o.presence * smoothstep(4, .5, d);
          fx += (ohz * sideways * 1.2 + rx / d * .3) * weight;
          fz += (-ohx * sideways * 1.2 + rz / d * .3) * weight;
          fy += Math.sign(y[i] - o.y + side[i] * .05) * .35 * weight;
        }
        const speedNow = norm(vx[i], vz[i]) || 1e-4;
        fx += vx[i] / speedNow * .45 + .25 * Math.sin(time * 3.1 + i * 1.3);
        fz += vz[i] / speedNow * .45 + .25 * Math.cos(time * 2.7 + i * 2.1);
        const fl = norm(fx, fz) || 1, flee = T.panicSpeed * pace[i] * scared;
        dx += fx / fl * flee; dz += fz / fl * flee; dy += fy * scared;
      }
      // Shore: the lead keeps the school off; this is each fish's safety net, starting early enough for
      // it to turn away even at full speed.
      const margin = T.fishClearance + .6 - shoreD[i];
      if (margin > 0) {
        const inward = dx * shoreNX[i] + dz * shoreNZ[i], firm = smoothstep(0, .3, margin);
        if (inward < 0) { dx -= inward * shoreNX[i] * firm; dz -= inward * shoreNZ[i] * firm; }
        dx += shoreNX[i] * margin * 5; dz += shoreNZ[i] * margin * 5;
      }
      // Shallows: the school's field lets its inner fish come up to the water too shallow for them (SCHOOL_SLACK), where its wall rises at
      // their depth; each fish turns off it from KEEP_OFF_WALL away, harder the nearer, so none swims pressed against the wall.
      const goX = dx, goZ = dz;
      let walled = false;
      if (keepOut) {
        const wall = KEEP_OFF_WALL - keepOut(x[i], z[i]);
        if (wall > 0) {
          walled = true;
          keepOut.sample(x[i], z[i], away);
          const inward = -(dx * away.nx + dz * away.nz), firm = smoothstep(0, .3, wall);
          if (inward > 0) { dx += inward * away.nx * firm; dz += inward * away.nz * firm; }
          dx += away.nx * wall * 5; dz += away.nz * wall * 5;
        }
      }
      // Frame: back into view. Depth: within the school's band, well below the surface.
      const w = ocean.world, ez = z[i] + apparentShift(y[i] - LEVEL), fu = x[i] * x[i] / (w.x * w.x), fv = ez * ez / (w.z * w.z);
      const edge = !arrival.entering && fu * fu * fu + fv * fv * fv > EDGE_TEST ? frameAt(x[i], ez, frameFish, w) : INSIDE;
      if (edge.edge > .92) {
        const outward = -(dx * edge.nx + dz * edge.nz), over = edge.edge - .92;
        if (outward > 0) { dx += outward * edge.nx * smoothstep(0, .05, over); dz += outward * edge.nz * smoothstep(0, .05, over); }
        dx += edge.nx * over * 16; dz += edge.nz * over * 16;
        // Between the two, where the shelf comes near the edge of the view, they only press it sideways: where the way through narrows, their push
        // back along it would hold the school's outer fish there, lap after lap, while the rest swam on.
        const go = walled ? goX * goX + goZ * goZ : 0, back = go > 1e-6 ? ((dx - goX) * goX + (dz - goZ) * goZ) / go : 0;
        if (back < 0) { dx -= back * goX; dz -= back * goZ; }
      }
      if (y[i] < floor) dy += (floor - y[i]) * 3;
      else if (y[i] > ceiling) dy -= (y[i] - ceiling) * 3;
      // Turn and speed toward that, within what a tuna can do (much more when fleeing).
      const want = norm(dx, dz);
      const top = Math.max(T.cruiseSpeed * (1.5 + .7 * hurry), T.cruiseSpeed * 1.5 + (T.panicSpeed - T.cruiseSpeed * 1.5) * scared) * pace[i];
      const goal = clamp(want, T.cruiseSpeed * .55 * pace[i], top);
      const speed = norm(vx[i], vz[i]);
      const accel = T.acceleration + (T.panicAcceleration - T.acceleration) * scared;
      const newSpeed = speed + clamp(goal - speed, -accel * dt, accel * dt);
      const current = Math.atan2(vx[i], vz[i]);
      const desired = want > 1e-4 ? Math.atan2(dx, dz) : current;
      const rate = T.turnRate + (T.panicTurnRate - T.turnRate) * scared;
      const delta = clamp(wrapAngle(desired - current), -rate * dt, rate * dt);
      const h = current + delta;
      turn[i] += (delta / dt - turn[i]) * ease(6, dt);
      vx[i] = Math.sin(h) * newSpeed; vz[i] = Math.cos(h) * newSpeed;
      vy[i] += clamp(clamp(dy, -.3, .3) - vy[i], -.9 * dt, .9 * dt);
      prevX[i] = x[i]; prevY[i] = y[i]; prevZ[i] = z[i]; prevHeading[i] = heading[i]; prevPhase[i] = phase[i];
      // Hard limits, whatever the steering: never into the shore or out of the frame. The fish slides
      // along while it turns away.
      let mx = vx[i] * dt, mz = vz[i] * dt;
      if (shoreD[i] < T.fishClearance + .1) {
        const into = mx * shoreNX[i] + mz * shoreNZ[i];
        if (into < 0) { mx -= into * shoreNX[i]; mz -= into * shoreNZ[i]; }
      }
      if (edge.edge > 1) {
        const out = -(mx * edge.nx + mz * edge.nz);
        if (out > 0) { mx += out * edge.nx; mz += out * edge.nz; }
      }
      x[i] += mx; z[i] += mz; y[i] += vy[i] * dt;
      // (and never into water too shallow for it, or out past the edge of the water it keeps to: back out along the way out of it)
      if (keepOut) {
        const inside = keepOut(x[i], z[i]) - KEEP_OUT_EDGE;
        if (inside < 0) {
          keepOut.sample(x[i], z[i], away);
          const push = Math.min(-inside, KEEP_OUT_PUSH * dt);
          let px = away.nx * push, pz = away.nz * push;
          // (but never out of view for it: at the edge of the frame, what of the push would take it on out goes along the edge instead)
          if (edge.edge > .98) { const out = -(px * edge.nx + pz * edge.nz); if (out > 0) { px += out * edge.nx; pz += out * edge.nz; } }
          // (a fish pushed back while it swims its fastest is not faster than a fish can be: the push gives way, not the swimming)
          const most = T.panicSpeed * 1.06 * 1.03 * dt, a = px * px + pz * pz, b = 2 * (mx * px + mz * pz), c = mx * mx + mz * mz - most * most;
          const share = c >= 0 ? 0 : a + b + c <= 0 ? 1 : (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
          x[i] += px * share; z[i] += pz * share;
        }
      }
      // Hard limits, whatever the steering: never into the bottom (it slides along it while it turns away), and not above its band
      // where the water is deep enough for it to be below it (a lead riding up a slope ahead must not take the whole school to the surface).
      const roll = clamp(-turn[i] * .12, -.45, .45);
      if (seabed && !(y[i] <= ceiling && y[i] >= surelyAbove(seabed, FISH_MARGIN, x[i], z[i], h, pitch[i], roll))) {
        const bottom = lowestFish(seabed, FISH_MARGIN, x[i], z[i], h, pitch[i], roll);
        if (y[i] > ceiling && y[i] > bottom) { y[i] = Math.max(ceiling, bottom); if (vy[i] > 0) vy[i] = 0; }
        if (y[i] < bottom) { y[i] = bottom; if (vy[i] < 0) vy[i] = 0; }
      }
      heading[i] = wrapAngle(h);
      pitch[i] += (clamp(-vy[i] / Math.max(.2, newSpeed) * .9, -.35, .35) - pitch[i]) * ease(4, dt);
      // Tail: beats faster with speed, a little harder when accelerating or fleeing.
      phase[i] = (phase[i] + dt * TAU * T.tailBeat * (newSpeed / T.cruiseSpeed) ** .8 * (.96 + .08 * pace[i])) % PHASE_WRAP;
      amp[i] += ((.065 + .035 * scared + .05 * clamp((goal - speed) / .5, 0, 1)) - amp[i]) * ease(3, dt);
    }
  }

  /** Poses between the last two steps (t in 0..1), written into `pose`, and the tap target over them. */
  function publish(t: number) {
    for (let i = 0; i < n; i++) {
      pose.x[i] = prevX[i] + (x[i] - prevX[i]) * t;
      pose.y[i] = prevY[i] + (y[i] - prevY[i]) * t;
      pose.z[i] = prevZ[i] + (z[i] - prevZ[i]) * t;
      pose.heading[i] = prevHeading[i] + wrapAngle(heading[i] - prevHeading[i]) * t;
      pose.pitch[i] = pitch[i];
      pose.roll[i] = clamp(-turn[i] * .12, -.45, .45);
      // Whatever the interpolation did, what is drawn clears the bottom under it.
      if (seabed && pose.y[i] < surelyAbove(seabed, FISH_MARGIN / 2, pose.x[i], pose.z[i], pose.heading[i], pose.pitch[i], pose.roll[i])) pose.y[i] = Math.max(pose.y[i], lowestFish(seabed, FISH_MARGIN / 2, pose.x[i], pose.z[i], pose.heading[i], pose.pitch[i], pose.roll[i]));
      pose.bend[i] = clamp(turn[i] * .07, -.22, .22);
      const beat = phase[i] - prevPhase[i];
      pose.phase[i] = prevPhase[i] + (beat < 0 ? beat + PHASE_WRAP : beat) * t;
      pose.amp[i] = amp[i];
    }
    measureHitArea();
  }
  // Where the fish start, for a first frame drawn before the school has stepped.
  pickHitAnchor();
  publish(1);

  return {
    size: n,
    state,
    pose,
    /** Per-fish length factors (renderer scale). */
    sizes,
    /** The point the school follows (for tuning overlays). */
    lead: lead as Readonly<typeof lead>,
    /** Where a tap selects the school, updated with each published pose (world units; see `hitArea` above). */
    hitArea: hitArea as Readonly<typeof hitArea>,
    /** A ripple starts in the nearest fish and spreads through the usual neighbour response. */
    scatter() {
      if (arrival.held || arrival.entering || state.mood === 'panic') return false;
      let nearest = 0, distance = Infinity;
      for (let i = 0; i < n; i++) {
        const d = norm(x[i] - hitArea.x, z[i] - hitArea.z);
        if (d < distance) { nearest = i; distance = d; }
      }
      panic[nearest] = 1;
      return true;
    },
    /** One step of `dt` seconds among `animals`, the large animals as they are now. */
    step(dt: number, animals: readonly SchoolNeighbor[]) {
      if (arrival.held) return;
      time += dt;
      steps++;
      measure();
      if (arrival.entering && frameAt(state.centerX, state.centerZ + apparentShift(state.centerY - LEVEL), frameA, ocean.world).edge < ENTERED_EDGE) arrival.entering = false;
      // Only animals near enough to matter, judged once for the whole school.
      near.length = 0;
      let alert = 0;
      for (let k = 0; k < animals.length; k++) {
        const a = animals[k];
        const d = norm(a.x - state.centerX, a.z - state.centerZ);
        if (d > T.alertRadius + a.halfLength + state.spread || a.presence < .05) continue;
        nearHX[near.length] = Math.sin(a.heading); nearHZ[near.length] = Math.cos(a.heading);
        near.push(k);
        const reaction = SCHOOL_REACTIONS[a.model];
        if (reaction.threat) alert = Math.max(alert, reaction.threat * a.presence * smoothstep(T.alertRadius + a.halfLength, a.halfLength + .6, d) * (a.charging ? 1.5 : 1));
      }
      state.alert += (Math.min(1, alert) - state.alert) * ease(alert > state.alert ? 3 : .6, dt);
      // About once a second, if the lead is far ahead of its school, check whether it has left the school behind.
      if (steps % 30 === 0 && norm(lead.x - state.centerX, lead.z - state.centerZ) > T.shape[0] + 1) reseatLead();
      steerLead(dt, animals);
      advanceLead(dt);
      advanceFish(dt, animals);
      pickHitAnchor();
      let fear = 0;
      for (let i = 0; i < n; i++) fear = Math.max(fear, panic[i]);
      state.fear = fear;
      // Moods change with some hysteresis, so they never flicker at a threshold.
      const panicking = fear > (state.mood === 'panic' ? .3 : .5);
      state.sinceScare = panicking ? 0 : state.sinceScare + dt;
      state.scare = state.sinceScare >= T.regroupTime ? 0 : Math.max(state.scare, fear);
      state.mood = panicking ? 'panic' : state.sinceScare < T.regroupTime ? 'recover' : state.alert > (state.mood === 'alert' ? .12 : .25) ? 'alert' : 'calm';
    },
    /** Poses between the last two steps (t in 0..1), written into `pose`, and the tap target over them. */
    publish,
    /** The island's shape at a new level (it grows a little, and islets appear). */
    setField(next: ShoreField, nextSeabed?: Seabed, nextKeepOut?: Shallows) { if (nextSeabed) seabed = nextSeabed; if (nextKeepOut) keepOut = nextKeepOut; field = next; },
    /**
     * Wait out of sight: the lead at (x, z) heading along `heading`, the fish strung out behind it, still
     * until release(); then the school swims in toward (goalX, goalZ). Used while the scene isn't shown.
     */
    hold(at: { x: number; z: number; heading: number; goalX: number; goalZ: number }) {
      lead.x = at.x; lead.z = at.z; lead.heading = at.heading; lead.turn = 0; lead.want = 0; lead.halfTurn = 0; lead.speed = T.cruiseSpeed;
      trailHead = 0; sinceTrail = 0;
      for (let k = 0; k < TRAIL_POINTS; k++) {
        trailX[k] = lead.x - Math.sin(lead.heading) * TRAIL_STEP * k; trailZ[k] = lead.z - Math.cos(lead.heading) * TRAIL_STEP * k;
        trailHX[k] = Math.sin(lead.heading); trailHZ[k] = Math.cos(lead.heading);
      }
      for (let i = 0; i < n; i++) { panic[i] = 0; rejoin[i] = 0; }
      placeFish();
      measure();
      publish(1);
      arrival.held = true; arrival.entering = true; arrival.goalX = at.goalX; arrival.goalZ = at.goalZ;
    },
    /** Let a held school swim in. */
    release() { arrival.held = false; },
    /** 'held' out of sight, 'entering', or null once it swims like any day. */
    get arriving(): 'held' | 'entering' | null { return arrival.held ? 'held' : arrival.entering ? 'entering' : null; },
  };
}
export type TunaSchool = ReturnType<typeof createTunaSchool>;
