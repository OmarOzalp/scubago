import { JETTY, jettyLine } from '../../../src/lib/reef-coast';
import { box, cloth, hull, placed, planks, pole, post, thatch, vary } from './built';
import { packIsland, PLANTED, planter, scatter, SEA, shoreOf, terrain, type Planted } from './island';
import { add, clamp, fbm, hex, lerp, Mesh, noise, random, ridges, smooth, tube, curve, type Rgba, type V3 } from './kit';
import { rock } from './plants';

/**
 * The Coral Reef: Home's island. A cay of white coral sand round a low green hill: a forest of broad-leaved trees and she-oaks, coconut palms
 * leaning out over the beach, a hedge of beach shrubs and grass between them, grey rock breaking through at the top and along the west shore.
 * A path runs from the jetty past a thatched dive hut to the south beach.
 */
const shore = shoreOf('reef'), { inside } = shore;
const BOX = [-2.75, -1.95, 2.75, 2.05] as const;
const jetty = (d: number): V3 => [Math.cos(JETTY.angle) * d, 0, Math.sin(JETTY.angle) * d];

/** The path's middle, from the jetty's foot to the hut, over the shoulder of the hill, and down to the south beach. */
const PATH = curve([jetty(jettyLine.from)[0], 0, jetty(jettyLine.from)[2]], [.05, 0, -.45], [1.0, 0, -.35], [.62, 0, .45], 24).concat(curve([.62, 0, .45], [.45, 0, .75], [.1, 0, .85], [.05, 0, 1.3], 14).slice(1));
const toPath = (x: number, z: number) => {
  let best = 9;
  for (let i = 0; i + 1 < PATH.length; i++) {
    const [ax, , az] = PATH[i], [bx, , bz] = PATH[i + 1], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez));
    best = Math.min(best, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return best;
};
const HUT = { x: .42, z: -.62, turn: .5 }, CLEARING = { x: .78, z: .3 };
/** How open the ground is: 1 round the hut, on the path and in the clearing by it, 0 in the forest. */
const open = (x: number, z: number) => Math.max(1 - smooth(.05, .1, toPath(x, z)), 1 - smooth(.24, .36, Math.hypot(x - HUT.x, (z - HUT.z) * 1.1)), 1 - smooth(.16, .28, Math.hypot(x - CLEARING.x, z - CLEARING.z)));

const hill = (x: number, z: number) => .26 * Math.exp(-(((x + .55) / .75) ** 2 + ((z - .05) / .5) ** 2)) + .13 * Math.exp(-(((x - 1.25) / .42) ** 2 + ((z - .02) / .32) ** 2));
const crags = (x: number, z: number) => smooth(.56, .74, ridges(x * 1.7 + 3, z * 1.7 - 2)) * smooth(.13, .23, hill(x, z));
/** The ground: up the beach from under the water, over a low bank of blown sand, then the island's rolling top. */
export function height(x: number, z: number) {
  const d = inside(x, z), beach = d < 0 ? SEA + .035 + d * .5 : SEA + .035 + .085 * smooth(0, .3, d) + .02 * smooth(.2, .34, d) * (.4 + noise(x * 3, z * 3));
  const land = smooth(.3, .75, d);
  return beach + land * (.02 + .035 * (fbm(x * 1.5 + 5, z * 1.5) - .4) + hill(x, z) * (1 - .3 * open(x, z)) + .11 * crags(x, z) * ridges(x * 5, z * 5)) + .006 * (fbm(x * 9, z * 9, 0, 2) - .5);
}

const HULL_WHITE = hex('#F2F0E6'), HULL_BLUE = hex('#1F6E97'), HULL_RED = hex('#A8402E'), DECK = hex('#C39A66'), WOOD = hex('#B08A5E'), WOOD_OLD = hex('#927A5F'), CANVAS = hex('#F6EBD2'), CORAL = hex('#E8674A'), TANK = hex('#E9BE3A'), STEEL = hex('#8F999C');

/** The dive boat, its bow along +x: a white hull with a blue stripe and a red foot, a timber deck, a wheelhouse, an awning over the stern, tanks in their racks and a dive flag. */
export function diveBoat() {
  const mesh = new Mesh();
  hull(mesh, .56, .19, .04, .062, (up, t) => (up < .3 ? HULL_RED : up > .62 && up < .8 ? HULL_BLUE : vary(HULL_WHITE, .96 + .04 * Math.sin(t * 40))), DECK);
  const deck = .045;
  box(mesh, [.06, deck + .034, 0], [.12, .068, .105], (s) => (s === 2 ? vary(HULL_WHITE, 1.05) : HULL_WHITE));
  box(mesh, [.06, deck + .073, 0], [.145, .01, .128], vary(HULL_WHITE, 1.1));
  box(mesh, [.121, deck + .045, 0], [.004, .03, .088], hex('#2C4654'));
  for (const s of [-1, 1]) box(mesh, [.066, deck + .045, s * .0535], [.07, .026, .003], hex('#2C4654'));
  for (const [x, z] of [[-.23, -.066], [-.23, .066], [-.02, -.07], [-.02, .07]] as const) pole(mesh, [x, deck, z], [x, deck + .1, z], .0032, STEEL, 5);
  cloth(mesh, [[-.25, deck + .1, -.082], [-.25, deck + .1, .082], [.0, deck + .1, .082], [.0, deck + .1, -.082]], -.012, (u, v) => (Math.floor(v * 6.99) % 2 ? CANVAS : CORAL), 7);
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) post(mesh, [-.205 + k * .029, deck - .004, s * .07], .0095, .044, k % 3 === 2 ? STEEL : TANK, 7, .0085);
  box(mesh, [.19, deck + .004, 0], [.06, .01, .06], WOOD); box(mesh, [-.12, deck + .008, 0], [.12, .014, .03], CORAL);
  pole(mesh, [.02, deck + .078, 0], [.02, deck + .19, 0], .002, STEEL, 4);
  const flag: V3[] = [[.02, deck + .188, 0], [-.05, deck + .184, .012], [-.05, deck + .143, .012], [.02, deck + .147, 0]];
  mesh.face(flag, hex('#D63B2F'), [0, .2, 1]); mesh.face([[.02, deck + .19, .001], [.008, deck + .19, .003], [-.05, deck + .146, .014], [-.04, deck + .143, .012]], HULL_WHITE, [0, .2, 1]);
  mesh.face([...flag].reverse(), hex('#D63B2F'), [0, .2, -1]);
  return mesh;
}
/** A little outrigger drawn up on the sand. */
function canoe() {
  const mesh = new Mesh();
  hull(mesh, .34, .05, .018, .02, (up, t) => (up > .75 ? hex('#E9D9B0') : t > .82 || t < .1 ? hex('#D9533A') : hex('#2E8A86')), DECK, 11, 4);
  for (const x of [-.06, .06]) pole(mesh, [x, .022, 0], [x, .012, .09], .0032, WOOD, 4);
  tube(mesh, [[-.13, .004, .09], [-.06, .002, .092], [.06, .002, .092], [.13, .008, .09]], (t) => .0065 * Math.sin(Math.PI * clamp(t * .9 + .05)) + .001, 5, () => hex('#D9C08A'));
  return mesh;
}

export function reef() {
  const rand = random(77), plants: Planted[] = [], ground = terrain(BOX, .055, height, (x, y, z, slope) => {
    const d = inside(x, z), bare = open(x, z), trees = smooth(.42, .7, d) * (1 - bare);
    const crag = Math.max(crags(x, z) * smooth(.12, .3, slope + .2), smooth(.42, .6, slope));
    const grass = smooth(.27, .42, d + .1 * (fbm(x * 4, z * 4) - .5)) * (1 - bare * .92) * (1 - .55 * trees);
    return [grass, crag, .8 * trees * smooth(.3, .6, fbm(x * 2.2 + 8, z * 2.2)), clamp(smooth(-.24, -.1, d))];
  });
  // Rock: beach rock in slabs down the west shore, boulders on the crags and here and there on the sand.
  const stone = (x: number, z: number, size: number, seed: number, flat = 1, sunk = .25) => {
    const turn = rand() * 6.28, c = Math.cos(turn), s = Math.sin(turn), y = height(x, z);
    ground.add(rock(seed, size > .09 ? 2 : 1), (p) => { const X = p[0] * size, Z = p[2] * size * .8; return [x + X * c + Z * s, y + (p[1] + .3 - sunk) * size * flat, z - X * s + Z * c]; }, (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c], () => [0, 1, 0, 1]);
  };
  shore.points.forEach(([x, z], i) => {
    const west = Math.abs(Math.atan2(Math.sin(Math.atan2(z, x) - Math.PI * 1.02), Math.cos(Math.atan2(z, x) - Math.PI * 1.02)));
    if (west < .42 && i % 2 === 0) for (let k = 0; k < 2; k++) stone(x * (1.0 - .05 * k) + (rand() - .5) * .05, z * (1.0 - .05 * k) + (rand() - .5) * .05, rand.between(.1, .19), 100 + i + k * 31, .34, .3);
  });
  for (const p of scatter(BOX, 900, 5, () => .16, (x, z) => crags(x, z) > .25)) stone(p.x, p.z, rand.between(.09, .2), Math.round(p.x * 991) + 7, .85);
  for (const [x, z, size] of [[1.86, .62, .13], [1.95, .5, .08], [-.95, 1.33, .1], [1.2, -.86, .09], [-1.7, -.88, .12], [-1.62, -.98, .07]] as const) stone(x, z, size, Math.round(size * 9000));

  const put = (plant: Planted['plant'], x: number, z: number, size: number, turn: number, color: Rgba, sink = 0) => plants.push({ plant, at: [x, height(x, z) - sink, z], size, turn, color: [color[0], color[1], color[2]] });
  const GREENS = { broad: [hex('#58A63A'), hex('#79BC42'), hex('#469747')], pale: [hex('#9CC54A'), hex('#B2CF58')], oak: [hex('#3F8F54'), hex('#4C9A62'), hex('#37805A')], palm: [hex('#6FB23A'), hex('#82BE42'), hex('#5AA53C')], shrub: [hex('#7FB65A'), hex('#94BE78'), hex('#5FA24B')], grass: [hex('#A9BE5E'), hex('#8DB04E')] };
  const tone = (c: Rgba): Rgba => vary(c, rand.between(.85, 1.18));
  // Coconut palms, leaning out over the beach all round, and tall ones among the trees.
  const palms = scatter(BOX, 1500, 21, () => .27, (x, z) => { const d = inside(x, z); return d > .2 && d < .4 && toPath(x, z) > .12 && Math.hypot(x - jetty(jettyLine.from)[0], z - jetty(jettyLine.from)[2]) > .22 && Math.hypot(x - HUT.x, z - HUT.z) > .2; });
  palms.forEach((p, i) => {
    const e = .03, gx = inside(p.x + e, p.z) - inside(p.x - e, p.z), gz = inside(p.x, p.z + e) - inside(p.x, p.z - e), out = Math.atan2(gz, -gx) + (rand() - .5) * 1.1;
    put((['palmA', 'palmB', 'palmC', 'palmA'] as const)[i % 4], p.x, p.z, rand.between(.38, .56), out, tone(rand.pick(GREENS.palm)));
  });
  const taken = palms.map((p) => ({ ...p, r: .1 }));
  for (const [x, z, s, t] of [[.62, -.4, .62, 2.6], [.16, -.72, .5, 1], [.98, .1, .58, 4], [-.2, .72, .6, 5.2], [-1.35, .1, .62, 3], [1.5, .3, .55, .4]] as const) { put('palmB', x, z, s, t, tone(rand.pick(GREENS.palm))); taken.push({ x, z, r: .12 }); }
  // The forest: kinds in groves, the tallest inland.
  const forest = scatter(BOX, 6000, 33, (x, z) => .19 + .06 * smooth(.6, 1.1, inside(x, z)), (x, z) => inside(x, z) > .5 && open(x, z) < .25 && crags(x, z) < .45, taken);
  forest.forEach((p) => {
    const grove = fbm(p.x * 1.3 + 9, p.z * 1.3 - 3), size = lerp(.24, .36, smooth(.45, 1.1, inside(p.x, p.z))) * rand.between(.85, 1.15);
    if (grove < .42) put('wispyA', p.x, p.z, size * 1.12, rand() * 6.28, tone(rand.pick(GREENS.oak)), .02);
    else if (grove > .58) put('treeB', p.x, p.z, size * .95, rand() * 6.28, tone(rand.pick(GREENS.pale)), .02);
    else put(rand.pick(['treeA', 'treeA', 'treeLow'] as const), p.x, p.z, size, rand() * 6.28, tone(rand.pick(GREENS.broad)), .02);
  });
  // A hedge of shrubs between the beach and the trees, some in flower, and grass in front of it and round every clearing.
  const hedge = scatter(BOX, 5000, 55, () => .15, (x, z) => { const d = inside(x, z); return d > .34 && d < .56 && open(x, z) < .2; }, taken);
  hedge.forEach((p) => put(rand() < .3 ? 'shrubB' : rand() < .16 ? 'broadA' : 'shrubA', p.x, p.z, rand.between(.15, .25), rand() * 6.28, tone(rand.pick(GREENS.shrub)), .01));
  scatter(BOX, 5000, 66, () => .1, (x, z) => { const d = inside(x, z), o = open(x, z); return (d > .25 && d < .4 && o < .3) || (d > .4 && o > .12 && o < .6); }, [...taken, ...hedge.map((p) => ({ ...p, r: .08 }))])
    .forEach((p) => put('tuftA', p.x, p.z, rand.between(.05, .095), rand() * 6.28, tone(rand.pick(GREENS.grass))));

  // The jetty, from the beach out over the lagoon to a wider landing.
  const built = new Mesh(), deck = SEA + .062, foot = jetty(jettyLine.from + .02), end = jetty(jettyLine.to), landing = jetty(jettyLine.to - .13);
  planks(built, [foot[0], Math.max(deck, height(foot[0], foot[2]) + .012), foot[2]], [landing[0], deck, landing[2]], .095, .021, WOOD_OLD, 4, .13);
  planks(built, [landing[0], deck + .001, landing[2]], [end[0], deck + .001, end[2]], .19, .021, WOOD_OLD, 5, .12);
  const across: V3 = [-Math.sin(JETTY.angle), 0, Math.cos(JETTY.angle)];
  for (let d = jettyLine.from + .2; d < jettyLine.to - .12; d += .13) { const p = add(add(jetty(d), across, .047), [0, deck, 0]); post(built, p, .005, .05, vary(WOOD_OLD, .7), 5); }
  tube(built, Array.from({ length: 9 }, (_, i) => { const d = lerp(jettyLine.from + .2, jettyLine.to - .17, i / 8), p = add(jetty(d), across, .047); return [p[0], deck + .049 - .006 * (i % 2), p[2]] as V3; }), () => .0022, 4, () => hex('#E2D3AE'));
  for (const [d, a, h] of [[jettyLine.to - .03, .075, .055], [jettyLine.to - .03, -.075, .055]] as const) { const p = add(add(jetty(d), across, a), [0, deck, 0]); post(built, p, .0095, h, vary(WOOD_OLD, .75), 7); }
  // Crates, a rack of tanks and a lamp on the landing.
  const crate = add(add(jetty(jettyLine.to - .1), across, .055), [0, deck + .02, 0]);
  box(built, crate, [.032, .032, .032], WOOD, .3); box(built, add(crate, [.004, .027, .002]), [.022, .022, .022], CORAL, .8);

  // The dive hut: a deck on short posts, open-fronted walls and a thatched roof.
  const hut = new Mesh(), floor = .035;
  planks(hut, [-.15, floor, 0], [.17, floor, 0], .24, .02, WOOD, 11, .1);
  for (const [x, z] of [[-.12, -.095], [-.12, .095], [.08, -.095], [.08, .095]] as const) post(hut, [x, floor, z], .0075, .135, vary(WOOD, .7), 6);
  box(hut, [-.115, floor + .06, 0], [.008, .12, .18], vary(WOOD, .82)); box(hut, [-.03, floor + .06, -.092], [.17, .12, .008], vary(WOOD, .9)); box(hut, [-.06, floor + .045, .092], [.11, .09, .008], vary(WOOD, .9));
  box(hut, [.055, floor + .032, .055], [.026, .06, .09], vary(WOOD, 1.1)); box(hut, [.055, floor + .064, .055], [.036, .007, .1], hex('#D9C39A'));
  thatch(hut, [-.02, floor + .235, 0], .13, .16, .105, 0, 8);
  for (const [k, c] of [hex('#E9573F'), hex('#F2C14B'), hex('#2F9FA3')].entries()) {
    const board = new Mesh(); hull(board, .16, .036, .003, .003, (up) => (up > .5 ? c : HULL_WHITE), c, 9, 3);
    hut.add(board, (p) => [.125 - k * .012 + p[1], floor + .078 + p[0] * .96, .098 + k * .014 + p[2] - p[0] * .1], (n) => [n[1], n[0], n[2]]);
  }
  placed(built, hut, [HUT.x, height(HUT.x, HUT.z) - .008, HUT.z], HUT.turn);
  // On the beaches: parasols and towels, a canoe drawn up on the sand, a ring of stones round a fire.
  for (const [x, z, a, b, t] of [[1.62, -.28, CORAL, CANVAS, .2], [1.7, -.05, hex('#2F9FA3'), CANVAS, 1.1], [.36, 1.16, hex('#F2C14B'), CANVAS, .7]] as const) {
    const y = height(x, z), top: V3 = [x + .012, y + .125, z], r = .078;
    pole(built, [x, y - .02, z], top, .0028, hex('#EFE7D6'), 5);
    for (let k = 0; k < 10; k++) { const p = (q: number): V3 => [top[0] + Math.cos(q) * r, top[1] - .026, top[2] + Math.sin(q) * r], q = k / 10 * 6.283 + t; built.face([top, p(q), p(q + .6283)], k % 2 ? a : b, [0, 1, 0]); }
    const towel = [x + .1 * Math.cos(t), z + .1 * Math.sin(t)] as const;
    box(built, [towel[0], height(towel[0], towel[1]) + .004, towel[1]], [.05, .004, .11], (s) => (s === 2 ? a : CANVAS), t);
  }
  placed(built, canoe(), [-.62, height(-.62, 1.27) + .012, 1.27], 2.7); placed(built, canoe(), [-.84, height(-.84, 1.22) + .012, 1.22], 2.45, .92);
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, x = .3 + Math.cos(a) * .034, z = 1.02 + Math.sin(a) * .034; ground.add(rock(300 + k, 0), (p) => [x + p[0] * .018, height(x, z) + p[1] * .018 + .003, z + p[2] * .018], (n) => n, () => [0, 1, 0, 1]); }
  for (let k = 0; k < 4; k++) pole(built, [.3 + Math.cos(k * 1.6) * .024, height(.3, 1.02) + .003, 1.02 + Math.sin(k * 1.6) * .024], [.3, height(.3, 1.02) + .03, 1.02], .0038, hex('#5A4030'), 5);
  // Driftwood and shells along the tide line.
  scatter(BOX, 1200, 91, () => .5, (x, z) => { const d = inside(x, z); return d > .1 && d < .16; }).forEach((p, i) => { const a = rand() * 6.28, l = rand.between(.03, .07), y = height(p.x, p.z) + .004; if (i % 2) pole(built, [p.x, y, p.z], [p.x + Math.cos(a) * l, y + .004, p.z + Math.sin(a) * l], .0035, hex('#A79A88'), 5); });

  const boat = new Mesh();
  placed(boat, diveBoat(), [0, 0, 0], 0);
  const pack = packIsland({ ground, built: { built, boat }, plants, afloat: ['boat'] }), gift = planter(height, rand);
  // The palm that level 4 brings, with grass at its foot.
  gift.put('palmB', -.15, .98, .68, ['#6BA83E'], 1.2);
  pack.lists['gift:palmB'] = { stride: PLANTED, values: Float32Array.from(gift.plants.flatMap((p) => [...p.at, p.size, p.turn, ...p.color])) };
  return pack;
}
