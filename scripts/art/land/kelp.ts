import { box, placed, planks, pole, vary } from './built';
import { GREENS, packIsland, planter, scatter, SEA, shoreOf, stone, terrain } from './island';
import { clamp, curve, fbm, hex, Mesh, noise, random, ridges, smooth, type Rgba, type V3 } from './kit';

/**
 * The Kelp Forest's island: a rugged granite headland on a cold coast, like Point Lobos. Broken cliffs and wave-washed boulders where the
 * sandy islands have a beach, golden summer grass over a low hill with drifts of poppies, cypresses leaning from the sea wind along its edge,
 * and a trail to a little timber lookout above the bay.
 */
const shore = shoreOf('kelp'), { inside } = shore;
const BOX = [-3.15, -2.0, 2.85, 1.75] as const, LOOKOUT = { x: .28, z: -.12, turn: -.35 };
const TRAIL = curve([-2.05, 0, .1], [-1.5, 0, -.75], [-.5, 0, -.75], [LOOKOUT.x - .16, 0, LOOKOUT.z - .1], 26).concat(curve([LOOKOUT.x - .16, 0, LOOKOUT.z - .1], [.75, 0, -.55], [1.3, 0, -.4], [2.0, 0, -.15], 18).slice(1));
const toTrail = (x: number, z: number) => Math.min(...TRAIL.map(([a, , b]) => Math.hypot(x - a, z - b)));
/** How far in from the cliff's edge, the edge itself broken into buttresses and clefts. */
const edge = (x: number, z: number) => inside(x, z) + .17 * (ridges(x * 1.9 + 4, z * 1.9, 0, 3) - .62) + .05 * (noise(x * 9, z * 9) - .5);
export function height(x: number, z: number) {
  const d = edge(x, z), cliff = SEA - .05 + Math.min(0, d) * 1.5;
  const steps = .1 * smooth(-.02, .05, d) + .1 * smooth(.06, .14, d + .03 * noise(x * 6, z * 6)), hill = .2 * Math.max(0, 1 - Math.hypot(x + 1.2, z + .4) / 2) ** 1.3 + .1 * Math.max(0, 1 - Math.hypot(x - 1.6, (z + .5) * 1.4) / 1.1) ** 1.4;
  const crag = smooth(.6, .78, ridges(x * 1.3 - 2, z * 1.3 + 5)) * smooth(.1, .3, d);
  return cliff + steps + smooth(.08, .5, d) * (hill + .05 * (fbm(x * 2, z * 2) - .4)) + .09 * crag * ridges(x * 5, z * 5) - .014 * (1 - smooth(.03, .07, toTrail(x, z)));
}
const crags = (x: number, z: number) => smooth(.6, .78, ridges(x * 1.3 - 2, z * 1.3 + 5)) * smooth(.1, .3, edge(x, z));

export function kelp() {
  const rand = random(303), ground = terrain(BOX, .052, height, (x, _y, z, slope): Rgba => {
    const d = edge(x, z), trail = 1 - smooth(.03, .06, toTrail(x, z)), rocky = Math.max(1 - smooth(.09, .2, d), smooth(.28, .5, slope), crags(x, z));
    return [(1 - trail) * (1 - rocky), rocky * (1 - trail), trail * .75, clamp(smooth(-.17, -.08, d))];
  });
  // Boulders tumbled along the foot of the cliffs, stacks standing off the points.
  for (const p of scatter(BOX, 3000, 8, () => .15, (x, z) => { const d = edge(x, z); return d > -.1 && d < .03; })) stone(ground, height, rand, p.x, p.z, rand.between(.07, .19), .9, .3, SEA - .03);
  for (const [x, z, s, h] of [[-3.0, .95, .3, 1.5], [-2.86, 1.12, .16, 1.1], [2.72, .55, .24, 1.4], [2.62, .78, .14, .9], [1.2, 1.62, .2, 1.1], [-.95, 1.0, .14, .8]] as const) stone(ground, height, rand, x, z, s, h, .15, SEA - .05);
  for (const p of scatter(BOX, 500, 14, () => .3, (x, z) => crags(x, z) > .4)) stone(ground, height, rand, p.x, p.z, rand.between(.08, .16), .8, .35);

  const { plants, put } = planter(height, rand), clear = (x: number, z: number) => toTrail(x, z) > .09 && Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) > .24;
  const flat = (x: number, z: number) => Math.abs(height(x + .04, z) - height(x - .04, z)) + Math.abs(height(x, z + .04) - height(x, z - .04)) < .05;
  // Cypresses in stands along the seaward edge, all leaning the way the wind blows; a few big ones on the hill.
  const trees = scatter(BOX, 6000, 21, () => .23, (x, z) => edge(x, z) > .16 && clear(x, z) && crags(x, z) < .3 && fbm(x * 1.1 + 2, z * 1.1 - 6, 0, 3) > .53);
  trees.forEach((p, i) => put(i % 3 === 2 ? 'treeLow' : 'wispyLean', p.x, p.z, rand.between(.27, .42), GREENS.cypress, .35 + rand.between(-.3, .3)));
  const taken = trees.map((p) => ({ ...p, r: .14 }));
  const scrub = scatter(BOX, 4000, 31, () => .13, (x, z) => edge(x, z) > .1 && clear(x, z) && flat(x, z) && fbm(x * 1.7 - 8, z * 1.7 + 3, 0, 3) > .56, taken);
  scrub.forEach((p) => put('shrubA', p.x, p.z, rand.between(.1, .19), GREENS.scrub));
  taken.push(...scrub.map((p) => ({ ...p, r: .08 })));
  const blooms = scatter(BOX, 3000, 41, () => .1, (x, z) => edge(x, z) > .13 && clear(x, z) && flat(x, z) && fbm(x * 1.5 + 20, z * 1.5, 0, 3) > .57, taken);
  blooms.forEach((p) => put('bloomA', p.x, p.z, rand.between(.1, .16), rand() < .75 ? ['#F5901E', '#FFAE2E', '#F27A1A'] : ['#8E6CC0', '#A98AD6']));
  scatter(BOX, 5000, 51, () => .105, (x, z) => edge(x, z) > .11 && clear(x, z) && flat(x, z), [...taken, ...blooms.map((p) => ({ ...p, r: .07 }))]).slice(0, 190).forEach((p) => put('tuftA', p.x, p.z, rand.between(.06, .11), GREENS.straw));

  // The lookout: a small shingled cabin with a deck over the bay, a spyglass on its rail, and posts along the trail.
  const built = new Mesh(), cabin = new Mesh(), WOOD = hex('#9A7B57'), GREY = hex('#8C8375'), ROOF = hex('#5E5750');
  planks(cabin, [-.2, .02, 0], [.2, .02, 0], .3, .021, GREY, 3, .13);
  box(cabin, [-.05, .078, -.03], [.2, .11, .18], (s) => vary(WOOD, s === 2 ? .6 : .95));
  for (let k = 0; k < 5; k++) box(cabin, [-.05, .035 + k * .021, .0615], [.202, .003, .003], vary(WOOD, .6));
  box(cabin, [-.09, .08, .0625], [.045, .05, .004], hex('#33464E')); box(cabin, [.0, .062, .0625], [.04, .082, .004], hex('#3F6F69'));
  for (const side of [-1, 1]) for (let row = 0; row < 6; row++) for (let k = 0; k < 11; k++) {
    const t = (row + .5) / 6, z = -.03 + side * (.012 + t * .11), y = .186 - t * .062;
    box(cabin, [-.05 + (k - 5) * .0225, y, z], [.021, .005, .024], vary(ROOF, rand.between(.72, 1.25)), 0);
  }
  box(cabin, [-.05, .19, -.03], [.256, .008, .016], vary(ROOF, .8)); box(cabin, [-.115, .2, -.06], [.028, .055, .028], hex('#8D6A58'));
  const rail = (a: V3, b: V3) => { const n = 4; for (let k = 0; k <= n; k++) { const p = [a[0] + (b[0] - a[0]) * k / n, a[1], a[2] + (b[2] - a[2]) * k / n] as V3; pole(cabin, p, [p[0], p[1] + .05, p[2]], .003, GREY, 4); } pole(cabin, [a[0], a[1] + .05, a[2]], [b[0], b[1] + .05, b[2]], .0032, vary(GREY, 1.1), 4); };
  rail([-.2, .024, .145], [.2, .024, .145]); rail([.2, .024, .145], [.2, .024, -.145]);
  pole(cabin, [.15, .024, .1], [.15, .07, .1], .004, hex('#6B6F72'), 5); pole(cabin, [.132, .072, .086], [.176, .082, .122], .0075, hex('#C9A24B'), 7);
  box(cabin, [.13, .034, -.08], [.03, .02, .09], vary(WOOD, .8));
  placed(built, cabin, [LOOKOUT.x, height(LOOKOUT.x, LOOKOUT.z) + .012, LOOKOUT.z], LOOKOUT.turn);
  TRAIL.forEach(([x, , z], i) => { if (i % 4 !== 1 || Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) < .25) return; const px = x + .05, pz = z - .05, y = height(px, pz); pole(built, [px, y - .02, pz], [px, y + .042, pz], .0042, vary(GREY, .9), 5); });
  return packIsland({ ground, built: { built }, plants });
}
