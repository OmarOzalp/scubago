import { box, hull, placed, planks, pole, post, thatch, vary } from './built';
import { GREENS, packIsland, planter, scatter, SEA, shoreOf, stone, terrain } from './island';
import { add, ball, clamp, curve, fbm, hex, lerp, Mesh, noise, random, smooth, tube, unit, type Rgba, type V3 } from './kit';

/**
 * The Mangroves & Seagrass island: a low island of dark mud under a dense, glossy canopy, like the cays of Belize. Red mangroves stand out in
 * the water on arching roots; a creek of tea-dark water winds in to a lagoon in the island's heart, crossed by a boardwalk that ends at a
 * thatched landing with kayaks; a spit of pale sand runs out on the south-east, where egrets wade.
 */
const shore = shoreOf('mangrove'), { inside } = shore, BOX = [-3.1, -1.75, 3.15, 1.65] as const;
const SPIT = { angle: .55, width: .42 }, turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const spit = (x: number, z: number) => smooth(SPIT.width, SPIT.width * .5, turn(Math.atan2(z, x), SPIT.angle));
const MOUTH = shore.points.reduce((best, p) => (turn(Math.atan2(p[1], p[0]), 2.45) < turn(Math.atan2(best[1], best[0]), 2.45) ? p : best)), LAGOON = { x: -.32, z: -.12, radius: .41 };
const CREEK = curve([MOUTH[0] * 1.12, 0, MOUTH[1] * 1.12], [MOUTH[0] * .7 + .14, 0, MOUTH[1] * .7 + .02], [MOUTH[0] * .42 - .12, 0, MOUTH[1] * .42 - .02], [LAGOON.x - .06, 0, LAGOON.z + .2], 20);
/** How far outside the creek's and lagoon's water a point is (below 0 in it). */
const dry = (x: number, z: number) => {
  let best = 9;
  CREEK.forEach(([a, , b], i) => { best = Math.min(best, Math.hypot(x - a, z - b) - (.15 - .04 * i / 20)); });
  const a = Math.atan2(z - LAGOON.z, x - LAGOON.x);
  return Math.min(best, Math.hypot(x - LAGOON.x, z - LAGOON.z) - LAGOON.radius * (1 + .12 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5 - 2)));
};
const WALK = curve([1.72, 0, .5], [1.1, 0, .12], [.7, 0, -.5], [.03, 0, -.16], 26), LANDING = { x: -.06, z: -.14 };
const toWalk = (x: number, z: number) => Math.min(...WALK.map(([a, , b]) => Math.hypot(x - a, z - b)));
export function height(x: number, z: number) {
  const d = inside(x, z), land = SEA + .012 + (d < 0 ? d * .7 : .055 * smooth(0, .12, d)) + smooth(.05, .6, d) * (.05 + .05 * (fbm(x * 2, z * 2) - .4)) * (1 - .5 * spit(x, z)) + .008 * noise(x * 11, z * 11);
  return lerp(land, SEA - .085, smooth(.07, -.05, dry(x, z)));
}

function egret(mesh: Mesh, at: V3, heading: number, bow: number) {
  const bird = new Mesh(), WHITE = hex('#FBFAF4'), LEG = hex('#2E2B28');
  bird.add(ball(1, (n) => ({ p: [n[0] * .042 - .012, .082 + n[1] * .019 - n[0] * .008, n[2] * .018], c: WHITE })));
  tube(bird, curve([.02, .09, 0], [.06, .1, 0], [.022, .15 - bow * .04, 0], [.056 + bow * .03, .152 - bow * .08, 0], 7), (t) => lerp(.0085, .0055, t), 5, () => WHITE);
  pole(bird, [.056 + bow * .03, .152 - bow * .08, 0], [.094 + bow * .03, .146 - bow * .1, 0], .0026, hex('#E8B23A'), 4);
  for (const s of [-1, 1]) pole(bird, [0, .072, s * .007], [.004 * s, -.03, s * .008], .0019, LEG, 3);
  bird.face([[-.03, .09, .006], [-.03, .09, -.006], [-.085, .074, 0]], WHITE, [0, 1, 0]);
  placed(mesh, bird, at, heading, .95);
}

export function mangrove() {
  const rand = random(616), ground = terrain(BOX, .055, height, (x, _y, z): Rgba => {
    const d = inside(x, z), s = spit(x, z) * smooth(-.1, .1, dry(x, z) - .1), wet = smooth(.1, 0, dry(x, z));
    return [(1 - s) * smooth(.12, .4, d) * smooth(.45, .62, fbm(x * 2.6, z * 2.6)) * (1 - wet) + s * smooth(.3, .45, d) * .8, 0, Math.max(wet, 1 - s) * smooth(-.06, .05, d), clamp(smooth(-.15, -.06, d))];
  });
  const { plants, put } = planter(height, rand), clear = (x: number, z: number) => dry(x, z) > .03 && toWalk(x, z) > .12 && Math.hypot(x - LANDING.x, z - LANDING.z) > .2;
  // The fringe out in the water, then the canopy, highest inland.
  const fringe = scatter(BOX, 8000, 5, () => .2, (x, z) => { const d = inside(x, z); return d > -.07 && d < .1 && spit(x, z) < .4 && clear(x, z); });
  fringe.forEach((p) => put(rand() < .5 ? 'mangroveA' : 'mangroveB', p.x, p.z, rand.between(.24, .33), GREENS.mangrove, undefined, -.05));
  const banks = scatter(BOX, 6000, 7, () => .19, (x, z) => { const d = dry(x, z); return d > .03 && d < .12 && inside(x, z) > .12 && clear(x, z); }, fringe.map((p) => ({ ...p, r: .16 })));
  banks.forEach((p) => put(rand() < .5 ? 'mangroveA' : 'mangroveB', p.x, p.z, rand.between(.24, .33), GREENS.mangrove, undefined, -.03));
  const taken = [...fringe, ...banks].map((p) => ({ ...p, r: .17 }));
  const canopy = scatter(BOX, 9000, 9, (x, z) => .2 + .05 * smooth(.3, .8, inside(x, z)), (x, z) => inside(x, z) > .12 && spit(x, z) < .55 && clear(x, z), taken);
  canopy.forEach((p) => { const grove = fbm(p.x * 1.4 + 6, p.z * 1.4 - 2, 0, 3), size = rand.between(.27, .38) * lerp(.85, 1.12, smooth(.1, .7, inside(p.x, p.z))); put(grove > .56 ? 'treeB' : grove < .42 ? 'treeLow' : 'treeA', p.x, p.z, size, grove > .56 ? GREENS.pale : grove < .42 ? GREENS.oak : GREENS.mangrove); });
  scatter(BOX, 3000, 11, () => .13, (x, z) => { const d = inside(x, z); return d > .16 && spit(x, z) > .25 && clear(x, z); }, [...taken, ...canopy]).slice(0, 46).forEach((p, i) => put(i % 5 === 0 ? 'broadA' : i % 3 ? 'tuftA' : 'shrubA', p.x, p.z, i % 3 && i % 5 ? .09 : .17, i % 3 ? GREENS.grass : GREENS.shrub));
  for (const [x, z, t] of [[2.02, .62, .4], [1.86, .82, 1], [1.62, .74, 2.2]] as const) put('palmA', x, z, rand.between(.42, .52), GREENS.palm, t);
  scatter(BOX, 4000, 13, () => .12, (x, z) => { const d = dry(x, z); return d > .02 && d < .09 && inside(x, z) > .1; }, taken).slice(0, 40).forEach((p) => put(rand() < .3 ? 'broadA' : 'tuftA', p.x, p.z, rand.between(.07, .13), GREENS.grass));

  const built = new Mesh(), WOOD = hex('#A08560');
  for (let i = 0; i + 1 < WALK.length; i += 1) planks(built, [WALK[i][0], SEA + .085, WALK[i][2]], [WALK[i + 1][0], SEA + .085, WALK[i + 1][2]], .085, .02, WOOD, 40 + i, i % 2 ? .06 : 0);
  for (const s of [-1, 1]) tube(built, WALK.map((p, i) => { const q = WALK[Math.min(WALK.length - 1, i + 1)], r = WALK[Math.max(0, i - 1)], w = unit([-(q[2] - r[2]), 0, q[0] - r[0]]); return [p[0] + w[0] * .045 * s, SEA + .125 - .005 * (i % 2), p[2] + w[2] * .045 * s] as V3; }), () => .0024, 4, () => hex('#D8C79E'));
  // The landing on the lagoon: a deck under a thatched roof, and kayaks tied beside it.
  const deck = new Mesh();
  planks(deck, [-.13, 0, 0], [.13, 0, 0], .22, .02, WOOD, 5, .09);
  for (const [x, z] of [[-.1, -.085], [-.1, .085], [.1, -.085], [.1, .085]] as const) post(deck, [x, 0, z], .007, .125, vary(WOOD, .7), 6);
  thatch(deck, [0, .2, 0], .1, .14, .085, 0, 12, hex('#A98F58')); box(deck, [0, .025, 0], [.12, .008, .03], vary(WOOD, 1.1)); box(deck, [0, .012, 0], [.1, .02, .008], vary(WOOD, .7));
  placed(built, deck, [LANDING.x, SEA + .088, LANDING.z], .3);
  const kayak = (c: Rgba) => { const k = new Mesh(); hull(k, .27, .044, .014, .014, (up) => (up > .8 ? vary(c, 1.15) : c), vary(c, .55), 12, 4); box(k, [-.01, .01, 0], [.05, .008, .024], hex('#2B2F33')); return k; };
  placed(built, kayak(hex('#E9632F')), [-.33, SEA + .006, -.2], .9); placed(built, kayak(hex('#F0B428')), [-.42, SEA + .006, -.1], 1.15); placed(built, kayak(hex('#2C94A8')), [1.98, height(1.98, .98) + .012, .98], 2.2);
  for (const [x, z, h, b] of [[2.2, .82, 2.4, 0], [1.84, 1.2, -.6, 1], [2.46, .56, .5, .4], [-.62, -.05, 1.8, .7]] as const) egret(built, [x, Math.max(SEA - .01, height(x, z)) + .012, z], h, b);
  for (const [x, z, a, l] of [[1.5, 1.02, .4, .2], [2.32, .42, 1.2, .15]] as const) tube(built, [[x, height(x, z) + .012, z], add([x, height(x, z) + .02, z], [Math.cos(a), 0, Math.sin(a)], l * .5), add([x, height(x, z) + .008, z], [Math.cos(a + .2), 0, Math.sin(a + .2)], l)], (t) => .012 * (1 - .6 * t), 6, () => hex('#A89B86'), true);
  for (const p of scatter(BOX, 200, 19, () => .5, (x, z) => { const d = inside(x, z); return d > .02 && d < .1 && spit(x, z) > .5; }).slice(0, 4)) stone(ground, height, rand, p.x, p.z, rand.between(.05, .09), .6);

  // The creek's and the lagoon's own water: a flat sheet just under the sea's level, each corner carrying how deep it is.
  const pool = terrain(BOX, .06, () => SEA + .001, (x, _y, z): Rgba => { const d = dry(x, z); return [clamp(-d / .2), 1, 0, inside(x, z) > -.02 && d < .1 ? 1 : 0]; });
  const pack = packIsland({ ground, built: { built }, plants });
  pack.meshes.pool = pool.done();
  return pack;
}
