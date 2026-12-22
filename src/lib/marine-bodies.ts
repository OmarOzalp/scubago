import type { ShoreField } from './island-outline';
import { OCEAN } from './ocean';
import { FIELD_GRID, type Seabed } from './seabed';
import { finish, type Steps } from './slices';
import type { MarineModel } from './swimming';

/**
 * How far each animal's body reaches from its middle (the model's pivot, as drawn: units), measured
 * from the shipped models over a swimming stroke (scripts/verify-marine.mjs checks that none has grown
 * past them): how far below the middle its body hangs, its fins or wings out at the sides (a manta's
 * wingtip at the bottom of a stroke), its nose and its tail (a shark's tail hangs lower than its
 * nose; negative is above the middle), how far above it reaches (a back or dorsal fin), and half its
 * span and half its length. The swimming keeps all of this above the seabed (marine-motion.ts).
 * The stroke measured is the rig's cruise, its gentle turns and climbs with the head leading into them,
 * a fish's burst at the top of its dash and its hardest kick, and a manta feeding (verify-marine's
 * drives). The rigs are tuned to stay inside these (the kick's cap, the whales' rock), so the swimming
 * itself never changes with how a body strokes.
 */
export type Hull = { keel: number; wing: number; nose: number; tail: number; crest: number; width: number; length: number };
const HULL_ROWS: Record<MarineModel, readonly [number, number, number, number, number, number, number]> = {
  // The three family models (shark, manta, reef fish) are measured over their artist-made swim clips.
  shark: [.14, .25, .08, .22, .57, .45, 1.24],
  manta: [.17, .34, 0, .05, .42, .83, 1.57],
  'reef-fish': [.12, .07, -.01, .07, .17, .09, .53],
  'whale-shark': [.25, .37, .18, .44, .51, .77, 1.8],
  'tiger-shark': [.26, .4, .19, .34, .42, .56, 1.42],
  'great-white-shark': [.27, .43, .15, .38, .4, .6, 1.44],
  'shortfin-mako': [.25, .43, .12, .43, .58, .48, 1.44],
  'basking-shark': [.23, .38, .19, .37, .46, .52, 1.56],
  'scalloped-hammerhead': [.2, .3, .11, .29, .46, .38, 1.28],
  'great-hammerhead': [.24, .33, .11, .3, .61, .45, 1.36],
  'reef-manta': [.1, .4, 0, .1, .32, 1.11, 1.36],
  // Upright in its model (its fins are its height); swimming rolls it onto its side.
  'mola-mola': [1.25, 1.23, .47, 1.27, 1.26, .38, .93],
  'green-turtle': [.24, .3, .19, .07, .27, .83, .61],
  'bottlenose-dolphin': [.17, .2, .09, .21, .29, .3, .86],
  'common-dolphin': [.19, .19, .09, .2, .29, .29, .83],
  'spinner-dolphin': [.16, .17, .07, .18, .24, .26, .78],
  'great-barracuda': [.16, .25, .09, .25, .25, .21, .92],
  // (Its crest is its sail raised, as it shows it off.)
  sailfish: [.39, .36, .06, .36, .56, .25, 1.1],
  'california-sea-lion': [.25, .25, .09, .09, .11, .48, .72],
  'spotted-eagle-ray': [.09, .32, 0, .1, .28, .71, 1.68],
  'bull-shark': [.23, .33, .11, .37, .49, .55, 1.38],
  'bull-ray': [.07, .28, 0, .07, .25, .6, 1.42],
  'bat-ray': [.08, .3, 0, .07, .26, .66, 1.26],
  'cownose-ray': [.07, .26, 0, .04, .23, .53, 1.11],
  'golden-jellyfish': [.22, .19, .18, .16, .23, .25, .25],
  'humpback-whale': [.35, .64, .16, .38, .39, 1.22, 1.87],
  'west-indian-manatee': [.2, .29, .13, .18, .2, .34, 1.01],
  'short-finned-pilot-whale': [.25, .35, .21, .29, .46, .43, 1.29],
  'common-minke-whale': [.35, .41, .13, .31, .31, .51, 1.58],
  'sperm-whale': [.31, .29, .31, .27, .32, .54, 1.83],
  'oceanic-whitetip': [.22, .4, .09, .2, .46, .67, 1.38],
  'blue-shark': [.23, .41, .06, .24, .33, .6, 1.35],
  'leatherback-turtle': [.46, .53, .34, .11, .48, 1.19, .77],
  'oceanic-manta': [.11, .46, 0, .1, .37, 1.31, 1.55],
  'harbor-seal': [.16, .13, .11, .1, .13, .44, .68],
  'sea-otter': [.09, .1, .09, .09, .11, .26, .47],
  garibaldi: [.12, .1, .05, .1, .12, .13, .3],
  'leafy-seadragon': [.19, .18, .08, .17, .23, .1, .38],
  'weedy-seadragon': [.11, .21, .03, .21, .17, .08, .33],
  orca: [.26, .34, .21, .31, .63, .45, 1.27],
  'marine-iguana': [.05, .04, .04, .02, .1, .15, .56],
  'galapagos-shark': [.18, .34, .13, .26, .43, .5, 1.38],
  'silky-shark': [.19, .36, .09, .38, .51, .52, 1.38],
  'thresher-shark': [.25, .41, .12, -.28, .82, .68, 1.8],
  'giant-trevally': [.2, .18, .09, .18, .18, .16, .57],
  'king-angelfish': [.18, .18, .08, .11, .19, .11, .31],
  'queen-angelfish': [.16, .12, .08, .13, .15, .11, .32],
  'emperor-angelfish': [.13, .12, .07, .13, .13, .1, .3],
  'moorish-idol': [.19, .16, 0, .07, .4, .11, .45],
  'french-angelfish': [.16, .17, .03, .17, .2, .1, .3],
  'blue-tang': [.14, .07, .1, .06, .07, .07, .24],
  'bluespotted-ribbontail-ray': [.11, .14, 0, .1, .13, .36, .95],
  'yellow-boxfish': [.12, .09, .06, .11, .13, .13, .21],
  'clown-triggerfish': [.13, .06, .07, .13, .14, .1, .3],
  'porcupinefish': [.11, .09, .07, .11, .1, .15, .31],
  'stoplight-parrotfish': [.11, .05, .05, .06, .13, .14, .33],
  'oriental-sweetlips': [.12, .08, .06, .08, .09, .12, .31],
  'star-puffer': [.1, .09, .07, .12, .15, .17, .36],
  'queen-triggerfish': [.19, .17, .02, .13, .2, .1, .41],
  'masked-butterflyfish': [.13, .13, .05, .13, .13, .07, .21],
  'sea-goldie': [.06, .08, .03, .08, .09, .06, .2],
  'yellowhead-jawfish': [.07, .04, .03, .05, .05, .06, .18],
  'mandarinfish': [.08, .08, .02, .06, .08, .08, .18],
  'stonefish': [.11, .12, .05, .05, .11, .19, .26],
  'leaf-scorpionfish': [.06, .06, -.01, .06, .2, .06, .21],
  'giant-frogfish': [.2, .2, .13, .09, .17, .14, .26],
  'crocodilefish': [.07, .11, .04, .06, .17, .24, .45],
  'flying-gurnard': [.13, .16, .06, .13, .23, .35, .33],
  'munks-devil-ray': [.05, .2, 0, .03, .17, .51, .65],
  'marbled-ray': [.15, .2, 0, .15, .18, .64, 1.62],
  'giant-guitarfish': [.05, .1, .02, .1, .29, .31, 1.14],
  'marbled-electric-ray': [.05, .07, 0, .08, .09, .31, .52],
  'lingcod': [.2, .2, .07, .12, .17, .24, .66],
  'pygmy-sweeper': [.06, .05, .03, .04, .06, .06, .17],
  'longnose-hawkfish': [.08, .08, .02, .06, .09, .08, .21],
  'trumpetfish': [.04, .06, .02, .06, .06, .06, .36],
  'titan-triggerfish': [.26, .13, .14, .24, .3, .17, .5],
  'picasso-triggerfish': [.12, .07, .09, .09, .15, .09, .3],
  'raccoon-butterflyfish': [.11, .09, .05, .09, .1, .06, .21],
  'bluestreak-cleaner-wrasse': [.05, .04, .03, .03, .05, .06, .21],
  dugong: [.17, .21, .13, .16, .17, .36, .87],
  sawfish: [.07, .18, .02, .18, .4, .42, 1.62],
  'lemon-shark': [.17, .3, .06, .22, .32, .51, 1.34],
  'southern-stingray': [.06, .14, 0, .15, .13, .5, 1.27],
  tarpon: [.32, .31, .14, .24, .27, .22, .9],
  'grey-reef-shark': [.13, .25, .12, .25, .38, .44, 1.11],
  'silvertip-shark': [.17, .36, .1, .23, .42, .54, 1.4],
  'blacktip-reef-shark': [.1, .2, .04, .2, .33, .38, .96],
  'whitetip-reef-shark': [.15, .23, .08, .15, .29, .34, 1.08],
  'hawksbill-turtle': [.22, .27, .16, .09, .23, .78, .58],
  'napoleon-wrasse': [.41, .33, .2, .35, .32, .35, .89],
  'bumphead-parrotfish': [.29, .23, .18, .21, .25, .28, .68],
  'sand-tiger-shark': [.19, .31, .09, .21, .33, .42, 1.5],
  'loggerhead-turtle': [.24, .3, .17, .1, .24, .82, .69],
  'olive-ridley-turtle': [.25, .3, .17, .08, .26, .8, .61],
  'goliath-grouper': [.4, .33, .22, .38, .35, .39, 1.05],
  'giant-sea-bass': [.36, .25, .17, .35, .32, .34, 1.05],
  // The carpet sharks: low, broad bodies that lie on the bottom.
  'nurse-shark': [.18, .3, .17, .17, .36, .49, 1.36],
  'zebra-shark': [.25, .27, .11, .17, .28, .53, 1.36],
  'tasselled-wobbegong': [.05, .07, .05, .06, .21, .44, 1],
  'angelshark': [.04, .15, .04, .16, .16, .46, 1.01],
  lionfish: [.18, .25, .13, .14, .23, .18, .3],
  'day-octopus': [.04, .06, .07, .05, .23, .48, .56],
  'giant-pacific-octopus': [.04, .01, .01, .04, .31, .45, .5],
  'blue-ringed-octopus': [.03, .02, .03, .03, .14, .21, .28],
  'mimic-octopus': [.04, .02, .02, .02, .21, .52, .57],
  'coconut-octopus': [.01, .02, .02, .01, .29, .35, .4],
  'broadclub-cuttlefish': [.18, .16, .2, .08, .11, .17, .4],
  'flamboyant-cuttlefish': [.1, .11, .08, .09, .15, .14, .29],
  'bigfin-reef-squid': [.08, .05, .12, .07, .09, .16, .44],
  'bobtail-squid': [.12, .11, .11, .09, .09, .17, .21],
  'chambered-nautilus': [.25, .22, .19, .15, .25, .13, .36],
  'giant-cuttlefish': [.07, .08, .11, .06, .1, .22, .47],
  'giant-moray': [.11, .11, .1, .08, .14, .16, .83],
  clownfish: [.13, .11, .05, .1, .12, .12, .28],
  'yellowfin-tuna': [.31, .24, .16, .34, .38, .22, .87],
  'dogtooth-tuna': [.23, .23, .16, .23, .26, .19, .82],
  'ribbon-eel': [.06, .05, .01, .04, .15, .23, .68],
  // (Down to the sand the colony stands in, and to the foot of the seahorse's seagrass: these two stand on the bottom.)
  'garden-eel': [.16, .17, .18, .15, .17, .29, .33],
  'common-seahorse': [.2, .13, -.1, .13, .2, .06, .12],
  'epaulette-shark': [.13, .12, .07, .04, .11, .2, .68],
  'brownbanded-bamboo-shark': [.13, .14, .07, .07, .18, .24, .8],
  'bowmouth-guitarfish': [.1, .21, .08, .21, .38, .45, 1.26],
  'giant-grouper': [.4, .34, .23, .35, .36, .42, 1.17],
  'potato-cod': [.3, .25, .18, .21, .24, .31, .9],
  'chevron-barracuda': [.11, .13, .08, .13, .16, .2, .76],
  'circular-batfish': [.34, .33, .14, .29, .38, .1, .37],
  'green-moray': [.12, .12, .1, .09, .17, .16, .83],
  'wolf-eel': [.1, .12, .11, .07, .16, .21, .83],
  'banded-sea-krait': [.05, .05, .05, .05, .05, .33, .8],
};
const HULLS = {} as Record<MarineModel, Hull>;
for (const [model, [keel, wing, nose, tail, crest, width, length]] of Object.entries(HULL_ROWS)) HULLS[model as MarineModel] = { keel, wing, nose, tail, crest, width, length };
export const hullOf = (model: MarineModel): Hull => HULLS[model];

/**
 * Room an animal keeps between its lowest point and the bottom (units): a little for any animal, more for
 * a big one, so a whale shark's wing never skims the sand a fish's would. The test of "never clips"
 * (swim-depth.test.ts) asks for half of it.
 */
export const marginOf = (hull: Hull) => .03 + .03 * hull.length;

/** The lowest points of a hull in the body's frame (x to its side, y up, z along it to the nose): 7 points, one after another. */
const POINTS = 7;
const bodies = new WeakMap<Hull, Float64Array>();
const spots = (hull: Hull) => {
  let points = bodies.get(hull);
  if (!points) {
    // (Out to three quarters of its length and .85 of its span: past that a tail, a saw or a wingtip is a thin tip.)
    const side = .85 * hull.width, end = .75 * hull.length, mid = (hull.keel + hull.wing) / 2;
    // The keel at the middle, the nose and the tail, halfway out each side, and the tips of the fins.
    points = Float64Array.of(
      0, -hull.keel, 0, 0, -hull.nose, end, 0, -hull.tail, -end,
      side / 2, -mid, 0, -side / 2, -mid, 0,
      side, -hull.wing, 0, -side, -hull.wing, 0,
    );
    bodies.set(hull, points);
  }
  return points;
};

/**
 * Where the lowest points of a hull are when it swims: the first `POINTS` entries of `out` get each
 * point's world x and z and its height below the animal's middle (negative). The body is rolled about
 * its length, then pitched (nose down is positive), then turned to its heading, as it is drawn.
 */
export function hullBottom(hull: Hull, x: number, z: number, heading: number, pitch: number, roll: number, out: Float64Array) {
  const body = spots(hull);
  const sr = Math.sin(roll), cr = Math.cos(roll), sp = Math.sin(pitch), cp = Math.cos(pitch), sh = Math.sin(heading), ch = Math.cos(heading);
  for (let i = 0; i < POINTS; i++) {
    const px = body[i * 3], py = body[i * 3 + 1], pz = body[i * 3 + 2];
    const rx = px * cr - py * sr, ry = px * sr + py * cr;
    const py2 = ry * cp - pz * sp, pz2 = ry * sp + pz * cp;
    // Turned about the vertical to its heading (its nose along +z at heading 0).
    out[i * 3] = x + rx * ch + pz2 * sh;
    out[i * 3 + 1] = py2;
    out[i * 3 + 2] = z - rx * sh + pz2 * ch;
  }
}

/**
 * How far the dry land reaches into a hull at this pose, and which way out is (units, and a unit direction):
 * the deepest of its points inside the island's dry sand (`land` is the island's steering field, whose shore
 * distance is negative on land, islets included). Zero where none is. `skip` leaves out the points that
 * share (bit n for point n) is hidden: a moray's tail inside its den. A point within `DRY` of the waterline
 * counts too: the field is a grid, a hair off the island's drawn outline.
 */
const DRY = .02;
const scratch = new Float64Array(POINTS * 3);
export function landReach(land: ShoreField, hull: Hull, x: number, z: number, heading: number, pitch: number, roll: number, skip = 0) {
  hullBottom(hull, x, z, heading, pitch, roll, scratch);
  let deepest = DRY, at = -1;
  for (let i = 0; i < POINTS; i++) {
    if (skip & (1 << i)) continue;
    const d = land.shore(scratch[i * 3], scratch[i * 3 + 2]);
    if (d < deepest) { deepest = d; at = i; }
  }
  if (at < 0) return null;
  const out = land.island(scratch[at * 3], scratch[at * 3 + 2]);
  return { depth: DRY - deepest, nx: out.nx, nz: out.nz };
}

/**
 * The lowest its middle may be (world y) over this bottom: every one of the hull's points at least
 * `margin` above the seabed under it, at this position, heading and tilt.
 */
export function lowestMiddle(seabed: Pick<Seabed, 'floor'>, hull: Hull, margin: number, x: number, z: number, heading: number, pitch: number, roll: number) {
  hullBottom(hull, x, z, heading, pitch, roll, scratch);
  let lowest = -Infinity;
  for (let i = 0; i < POINTS; i++) lowest = Math.max(lowest, seabed.floor(scratch[i * 3], scratch[i * 3 + 2]) - scratch[i * 3 + 1]);
  return lowest + margin;
}

/**
 * The room an animal keeps from the places too shallow for its body (units): half the reach of its nose and tail (a body swings round
 * on its middle), more for a wide one, and at most as much as a whale does, so a turn takes its nose over the shallows no farther than
 * the room it has to rise to clear them.
 */
export const shallowClearOf = (hull: Hull) => Math.max(.1, Math.min(.5, Math.max(.375 * hull.length, .4 * hull.width)));

/**
 * How much of its height may stand out of the water in water too shallow for all of it: the top fifth
 * of a back or dorsal fin, as a shark's does in the shallows of a lagoon.
 */
export const POKE = .2;
/** How much shallower than the deepest water still counts as deep enough for a body that needs more than there is (units). */
const DEEP_SLACK = .15;
/**
 * How far (rad) off the coast's direction a body is judged to swim either way too: a lane or a turn has it across the coast a little (a
 * wing sweeping round over a crest it clears abreast of it). The headings across that are close enough that a wingtip (or the nose) is
 * no farther than `TIP_GAP` from where it is at the nearest heading judged: about the reach of the bottom's own grid (seabed.ts,
 * `ground`), so a wall is not stepped over between two headings. A small body has three, the widest nine.
 */
const SWING = .45, TIP_GAP = .18, MOST_HEADINGS = 9;
const headingsFor = (reach: number) => Math.min(MOST_HEADINGS, 2 * Math.max(1, Math.ceil(SWING * reach / TIP_GAP)) + 1);
/**
 * Whether a body (`hull`, with `margin` under it, resting at `tilt`) is too big for the water at (x, z): it
 * could not swim there with all of it above the bottom (its nose, tail, fins and keel each over the bottom
 * under them) and the top fifth of its back out of the water. Judged as animals swim, along the coast
 * (`coast` is the island's steering field, whose normal says which way that is) and too shallow if it fails
 * going either way round. The steering keeps animals out of such places (seabed.ts, avoidShallows).
 * The body is judged over the bottom with only the big things on it (`solid`): a coral head is swum around
 * and over, but not where its middle would be over one. With `steepest`, a bottom too uneven under it (units
 * from the lowest of the seven places to the highest) is too shallow too: a bottom-dweller lies along the bottom.
 */
export function tooShallow(seabed: Seabed, coast: ShoreField, hull: Hull, margin: number, tilt = 0, steepest = Infinity, poke = POKE) {
  const { judge } = shallowJudge(seabed, hull, margin, tilt, steepest, poke);
  return (x: number, z: number) => { const shore = coast.island(x, z); return judge(x, z, shore.nx, shore.nz); };
}

/**
 * `tooShallow` for every cell of the steering fields' grid at once (seabed.ts, `FIELD_GRID`; 1 where it is too shallow), with exactly its
 * answers, for less: the coast's direction at each cell is looked up once for every body (`coastAt`), and a cell where even the highest
 * the bottom is anywhere under the body's reach (`solidAround`) leaves all of it under the surface (and, for a bottom-dweller, the bottom
 * there is no steeper than it lies along) is open water without judging each heading. Most of the ocean is such water.
 */
export function tooShallowCells(seabed: Seabed, coast: ShoreField, hull: Hull, margin: number, tilt = 0, steepest = Infinity, poke = POKE) {
  return finish(tooShallowSteps(seabed, coast, hull, margin, tilt, steepest, poke));
}

/** `tooShallowCells` a few rows of the grid at a time (slices.ts), for working it out ahead in slices. */
export function* tooShallowSteps(seabed: Seabed, coast: ShoreField, hull: Hull, margin: number, tilt = 0, steepest = Infinity, poke = POKE): Steps<Uint8Array> {
  const { judge, top, rise, reach } = shallowJudge(seabed, hull, margin, tilt, steepest, poke), { columns, rows, step, x0, z0 } = FIELD_GRID;
  const along = coasts.get(coast) ?? (yield* coastSteps(coast)), cells = new Uint8Array(columns * rows);
  // (a level body's: one on its side is judged in full everywhere; a hair's slack for the grid's rounding)
  const range = !tilt && seabed.solidAround ? seabed.solidAround(reach) : null, room = top - rise - margin - 1e-6, keel = hull.keel + margin;
  for (let j = 0, n = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++, n++) {
      const x = x0 + i * step, z = z0 + j * step;
      if (range && range.high[n] <= room && range.high[n] - range.low[n] <= steepest - 1e-6) cells[n] = seabed.floor(x, z) + keel > top ? 1 : 0;
      else cells[n] = judge(x, z, along[2 * n], along[2 * n + 1]) ? 1 : 0;
    }
    if (j % ROWS_A_STEP === ROWS_A_STEP - 1) yield;
  }
  return cells;
}
/** Rows of the grid worked out between two steps (a few milliseconds of an interpreter's time for the biggest bodies). */
const ROWS_A_STEP = 2;

/** The coast's direction (its normal: nx, nz) at each cell of the fields' grid, for each steering field (one per island and level). */
const coasts = new WeakMap<ShoreField, Float64Array>();
function* coastSteps(coast: ShoreField): Steps<Float64Array> {
  const { columns, rows, step, x0, z0 } = FIELD_GRID, along = new Float64Array(columns * rows * 2);
  for (let j = 0, n = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++, n++) { const shore = coast.island(x0 + i * step, z0 + j * step); along[2 * n] = shore.nx; along[2 * n + 1] = shore.nz; }
    if (j % (2 * ROWS_A_STEP) === 2 * ROWS_A_STEP - 1) yield;
  }
  coasts.set(coast, along);
  return along;
}

/**
 * What `tooShallow` judges at a place, given the coast's direction there (nx, nz): and the surface it must keep under (`top`), the most any
 * of it is above the bottom under it (`rise`, level) and the farthest from its middle it is judged over (`reach`).
 */
function shallowJudge(seabed: Seabed, hull: Hull, margin: number, tilt: number, steepest: number, poke: number) {
  // A body taller than the deepest water (the sunfish): it fits where the water is deepest, with whatever of it stands out.
  const deepest = lowestMiddle({ floor: () => seabed.deepest }, hull, margin, 0, 0, 0, 0, tilt) + DEEP_SLACK;
  const top = Math.max(OCEAN.surfaceLevel - hullTop(hull, 0, tilt) * (1 - poke), deepest);
  if (tilt) {
    // A body lying on its side lies with its keel toward the open sea, whichever way round it goes (marine-motion.ts, `tiltOf`): heading along the
    // coast with the shore on its right, tilted by `tilt`, or the mirror of that going the other way, over the same seven places.
    const solid = { floor: seabed.solid }, cos = Math.cos(tilt), below = Math.max(hull.keel * cos, -hull.crest * cos);
    const judge = (x: number, z: number, nx: number, nz: number) => {
      const along = Math.atan2(-nz, nx);
      return lowestMiddle(solid, hull, margin, x, z, along, 0, tilt) > top || seabed.floor(x, z) + below + margin > top;
    };
    return { judge, top, rise: Infinity, reach: Infinity };
  }
  // Level, going either way round it is over the same seven places (its middle, nose and tail, halfway out each side, and
  // its fin tips) with only its nose's and tail's depths swapped: the bottom is read under them once.
  const end = .75 * hull.length, side = .85 * hull.width, mid = (hull.keel + hull.wing) / 2, { keel, wing, nose, tail } = hull;
  const headings = headingsFor(Math.max(end, side));
  // (each heading's turn, its cosine and sine, worked out once)
  const turns = Array.from({ length: headings }, (_, k) => SWING * (2 * k / (headings - 1) - 1)), cosines = turns.map(Math.cos), sines = turns.map(Math.sin);
  const judge = (x: number, z: number, snx: number, snz: number) => {
    // Its heading along the coast: along is (-nz, nx), across (nx, nz); and turned either way by `SWING`, as lanes and turns have it (a wing
    // sweeping round over a crest that it clears when abreast of it).
    const solid = seabed.solid;
    const f0 = solid(x, z), fm = Math.max(f0 + keel, seabed.floor(x, z) + keel) + margin;
    if (fm > top) return true;
    for (let k = 0; k < headings; k++) {
      const turn = turns[k], c = cosines[k], q = sines[k];
      const ax = -snz * c + snx * q, az = snx * c + snz * q, nx = snx * c - -snz * q, nz = snz * c - snx * q;
      const fn = solid(x + ax * end, z + az * end), ft = solid(x - ax * end, z - az * end);
      const fa = solid(x + nx * side / 2, z + nz * side / 2), fb = solid(x - nx * side / 2, z - nz * side / 2);
      const fc = solid(x + nx * side, z + nz * side), fd = solid(x - nx * side, z - nz * side);
      const rest = Math.max(f0 + keel, Math.max(fa, fb) + mid, Math.max(fc, fd) + wing) + margin;
      if (Math.max(rest, fn + nose + margin, ft + tail + margin) > top || Math.max(rest, fn + tail + margin, ft + nose + margin) > top) return true;
      // (a bottom-dweller lies along the bottom it swims along: how uneven it is across the turned headings is no matter)
      if (steepest < Infinity && turn === 0 && Math.max(f0, fn, ft, fa, fb, fc, fd) - Math.min(f0, fn, ft, fa, fb, fc, fd) > steepest) return true;
    }
    return false;
  };
  return { judge, top, rise: Math.max(keel, mid, wing, nose, tail), reach: Math.max(end, side) };
}

/** The height of the highest part of a hull above its middle once pitched and rolled (units), for staying under the surface. */
export function hullTop(hull: Hull, pitch: number, roll: number) {
  // The back or fin, and the nose and tail's rise when pitched; rolled, the high wingtip lifts by its span.
  return hull.crest * Math.cos(roll) * Math.cos(pitch) + hull.width * Math.abs(Math.sin(roll)) * .85 + hull.length * .8 * Math.abs(Math.sin(pitch)) * .3;
}

/**
 * Where in the water an animal lives (docs/marine-navigation.md, "Depth"): `bottom` animals hover close
 * above the seabed and follow it (`band` is how far above their margin, in units); `reef` animals swim at
 * mid-depth over and around the reef, and `open` animals deeper in the open water, off the reef and out of
 * the shallow lagoon (for both, `band` is how far up the water over them they swim, 0 just above the bottom
 * to 1 just under the surface). Air-breathers still come up for a breath (`breathe` in marine-motion.ts).
 */
export type Stance = { kind: 'bottom' | 'reef' | 'open'; band: number };
const bottom = (hover: number): Stance => ({ kind: 'bottom', band: hover });
const reef = (band: number): Stance => ({ kind: 'reef', band });
const open = (band: number): Stance => ({ kind: 'open', band });
export const STANCES: Record<MarineModel, Stance> = {
  // Big open-water animals: deep and off the reef.
  'whale-shark': open(.3), 'great-white-shark': open(.45), 'basking-shark': open(.6), 'shortfin-mako': open(.6), 'tiger-shark': open(.4), 'scalloped-hammerhead': open(.45), 'great-hammerhead': open(.35), 'reef-manta': open(.55), 'mola-mola': open(.5),
  'humpback-whale': open(.35), 'short-finned-pilot-whale': open(.45), 'common-minke-whale': open(.4), 'sperm-whale': open(.3), 'oceanic-whitetip': open(.7), 'blue-shark': open(.7), 'silky-shark': open(.6), 'oceanic-manta': open(.5), orca: open(.45), 'thresher-shark': open(.4), 'galapagos-shark': open(.4),
  sailfish: open(.75), 'bottlenose-dolphin': open(.75), 'common-dolphin': open(.75), 'spinner-dolphin': open(.75), 'leatherback-turtle': open(.45), 'olive-ridley-turtle': open(.55), shark: open(.45), manta: open(.5),
  // Reef animals: mid-depth over and around the reef.
  'green-turtle': reef(.35), 'hawksbill-turtle': reef(.35), 'loggerhead-turtle': reef(.4), 'great-barracuda': reef(.55), 'california-sea-lion': reef(.7), 'spotted-eagle-ray': reef(.5),
  'golden-jellyfish': reef(.9), 'harbor-seal': reef(.6), 'sea-otter': reef(.9), garibaldi: reef(.35), 'marine-iguana': reef(1), 'giant-trevally': reef(.55), 'yellowhead-jawfish': reef(.3), 'mandarinfish': reef(.3), 'lingcod': reef(.45), 'pygmy-sweeper': reef(.3), 'longnose-hawkfish': reef(.3), 'trumpetfish': reef(.35), 'titan-triggerfish': reef(.45), 'picasso-triggerfish': reef(.4), 'raccoon-butterflyfish': reef(.35), 'bluestreak-cleaner-wrasse': reef(.35), 'sea-goldie': reef(.45), 'masked-butterflyfish': reef(.35), 'queen-triggerfish': reef(.4), 'star-puffer': reef(.3), 'oriental-sweetlips': reef(.4), 'stoplight-parrotfish': reef(.35), 'porcupinefish': reef(.35), 'clown-triggerfish': reef(.4), 'yellow-boxfish': reef(.3), 'blue-tang': reef(.4), 'french-angelfish': reef(.3), 'moorish-idol': reef(.4), 'emperor-angelfish': reef(.35), 'queen-angelfish': reef(.3), 'king-angelfish': reef(.35),
  'lemon-shark': reef(.3), tarpon: reef(.6), 'grey-reef-shark': reef(.45), 'silvertip-shark': reef(.5), 'blacktip-reef-shark': reef(.7), 'napoleon-wrasse': reef(.45), 'bumphead-parrotfish': reef(.35),
  'sand-tiger-shark': reef(.35), 'reef-fish': reef(.5),
  'bull-shark': reef(.35), 'bull-ray': reef(.45), 'bat-ray': reef(.45), 'cownose-ray': reef(.5), 'giant-sea-bass': reef(.35),
  'bigfin-reef-squid': reef(.6), 'chambered-nautilus': reef(.4),
  // Bottom-dwellers: close above the seabed, following it.
  'bobtail-squid': bottom(.08),
  'southern-stingray': bottom(.04), 'bluespotted-ribbontail-ray': bottom(.04), sawfish: bottom(.06), 'whitetip-reef-shark': bottom(.05), 'goliath-grouper': bottom(.08), 'nurse-shark': bottom(.02), 'zebra-shark': bottom(.015), 'tasselled-wobbegong': bottom(.01), lionfish: bottom(.06),
  'stonefish': bottom(.03), 'leaf-scorpionfish': bottom(.03), 'giant-frogfish': bottom(.03), 'crocodilefish': bottom(.03), 'flying-gurnard': bottom(.03),
  'munks-devil-ray': open(.55), 'yellowfin-tuna': open(.6), 'dogtooth-tuna': open(.5),
  'ribbon-eel': bottom(.03),
  'epaulette-shark': bottom(.004), 'brownbanded-bamboo-shark': bottom(.012), 'bowmouth-guitarfish': bottom(.05), 'giant-grouper': bottom(.08), 'potato-cod': bottom(.08), 'circular-batfish': bottom(.08), 'chevron-barracuda': reef(.55), 'banded-sea-krait': reef(.3),
  'marbled-ray': bottom(.04),
  'giant-guitarfish': bottom(.05),
  'marbled-electric-ray': bottom(.03),
  'leafy-seadragon': bottom(.12), 'weedy-seadragon': bottom(.12), 'angelshark': bottom(.01), dugong: bottom(.08), 'west-indian-manatee': bottom(.08),
  // The reef's own (reef-life.ts steers these along the bottom itself).
  'giant-pacific-octopus': bottom(.03), 'blue-ringed-octopus': bottom(.03), 'mimic-octopus': bottom(.03), 'coconut-octopus': bottom(.03), 'flamboyant-cuttlefish': bottom(.03), 'broadclub-cuttlefish': reef(.4),
  'day-octopus': bottom(.03), 'giant-cuttlefish': reef(.4), 'giant-moray': bottom(.03), clownfish: bottom(.12), 'garden-eel': bottom(0), 'common-seahorse': bottom(0), 'green-moray': bottom(.03), 'wolf-eel': bottom(.03),
};
/**
 * Species drawn with a family's model that live differently from it: the wobbegong, zebra and nurse
 * sharks and the bottom-living rays and fish rest on or hover over the bottom; the devil rays are
 * open-water animals.
 */
const SPECIES_STANCES: Readonly<Record<string, Stance>> = {
  'zebra-shark': bottom(.015), 'tasselled-wobbegong': bottom(.01), 'nurse-shark': bottom(.02),
  'munks-devil-ray': open(.55), 'marbled-ray': bottom(.04), 'bluespotted-ribbontail-ray': bottom(.04), 'giant-guitarfish': bottom(.04), 'marbled-electric-ray': bottom(.04),
  stonefish: bottom(.03), 'leaf-scorpionfish': bottom(.03), 'giant-frogfish': bottom(.03), 'ribbon-eel': bottom(.03), 'garden-eel': bottom(.03), mandarinfish: bottom(.05), crocodilefish: bottom(.03),
  'flying-gurnard': bottom(.04), 'yellowhead-jawfish': bottom(.04), lingcod: bottom(.06), 'common-seahorse': bottom(.1), porcupinefish: reef(.3),
};
/** How an animal lives in the water: its species' own way if it has one (a family's model is shared), else its model's. */
export const stanceOf = (model: MarineModel, species?: string): Stance => (species && Object.hasOwn(SPECIES_STANCES, species) ? SPECIES_STANCES[species] : STANCES[model]);
