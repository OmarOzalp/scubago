import { alongWreck, WRECK, wreckLength } from '../../../src/lib/wreck';
import { OCEAN, seabedProfile, shelfStretch } from '../../../src/lib/ocean';
import { box, placed, pole, post, vary } from './built';
import { GREENS, packIsland, planter, scatter, SEA, shoreOf, stone, terrain } from './island';
import { add, ball, clamp, curve, fbm, hex, lerp, Mesh, noise, random, smooth, sub, tube, type Rgba, type V3 } from './kit';

/**
 * The Shipwreck: a low crescent of white dunes with marram grass and a few palms, a red-and-white lighthouse on its northern point with the
 * keeper's cottage beside it, and in its bight an old steamer run aground: her bow up on the sand, her back broken, her stern under the clear
 * water with weed and coral on her, her boiler, plates and anchor lying about her.
 */
const { inside } = shoreOf('wreck'), BOX = [-2.6, -1.0, 2.6, 1.5] as const, LIGHT = { x: -.55, z: -.27, height: .68 }, HOUSE = { x: -.18, z: -.23, turn: -.12 };
export function height(x: number, z: number) {
  const d = inside(x, z), dune = smooth(.1, .32, d) * (.035 + .075 * fbm(x * 2.2 + 1, z * 3.4 - 4, 0, 3));
  return (d < 0 ? SEA + .03 + d * .45 : SEA + .03 + .065 * smooth(0, .2, d)) + dune * (1 - .5 * smooth(.25, .12, Math.hypot(x - LIGHT.x, z - LIGHT.z)));
}
const floorAt = (x: number, z: number) => seabedProfile(Math.max(0, -inside(x, z)) / shelfStretch(x, z), OCEAN).floor;
const RUST = hex('#A4552C'), RUST_DARK = hex('#5A3120'), RUST_LIGHT = hex('#CE7C3C'), PAINT = hex('#3E4A4E'), WEED = hex('#4E6B4A'), WEED_LIGHT = hex('#7E9A62'), PINK = hex('#C98A8E'), TIMBER = hex('#8C7C68');
const blend = (a: Rgba, b: Rgba, t: number): Rgba => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), 1];

/** A point in the wreck's own frame (u along her from the stern, up from her keel, across her) as the island's: aft of the break she lies lower, twisted aside and lists harder. */
function frame() {
  const length = wreckLength(), { stern, bow, keel, list, broken } = WRECK, heading = Math.atan2(bow[1] - stern[1], bow[0] - stern[0]), trim = Math.atan2(keel[1] - keel[0], length);
  const ch = Math.cos(heading), sh = Math.sin(heading), ct = Math.cos(trim), st = Math.sin(trim), cl = Math.cos(list), sl = Math.sin(list);
  const whole = (u: number, up: number, across: number): V3 => { const y1 = up * cl - across * sl, a1 = across * cl + up * sl, x2 = u * length * ct - y1 * st; return [stern[0] + x2 * ch - a1 * sh, keel[0] + u * length * st + y1 * ct, stern[1] + x2 * sh + a1 * ch]; };
  const pivot = whole(broken.at, 0, 0), c = Math.cos(broken.twist), s = Math.sin(broken.twist), bl = Math.cos(broken.list), bs = Math.sin(broken.list);
  return (u: number, up: number, across: number): V3 => {
    if (u >= broken.at) return whole(u, up, across);
    const [x, y, z] = whole(u, up * bl - across * bs - broken.drop * (broken.at - u) / broken.at, across * bl + up * bs);
    return [pivot[0] + (x - pivot[0]) * c - (z - pivot[2]) * s, y, pivot[2] + (x - pivot[0]) * s + (z - pivot[2]) * c];
  };
}
/** Her plating here: rust in streaks and blooms over the last of her paint above the water, weed and coral below it. */
function plating(p: V3, u: number, up: number, k = 1): Rgba {
  const streak = noise(u * 70, up * 5), bloom = fbm(u * 14 + 3, up * 14), under = smooth(SEA + .015, SEA - .05, p[1]);
  let c = blend(blend(RUST, RUST_DARK, smooth(.45, .75, bloom)), RUST_LIGHT, smooth(.62, .85, streak) * .8);
  c = blend(c, PAINT, smooth(.5, .62, fbm(u * 9 + 20, up * 7)) * .65);
  c = blend(c, blend(blend(WEED, WEED_LIGHT, bloom), PINK, smooth(.6, .72, noise(u * 30, up * 30))), under * .72);
  return vary(c, k * (.85 + .3 * noise(u * 40, up * 40, 7)));
}

function ship(mesh: Mesh) {
  const at = frame(), { beam, depth, sheer } = WRECK, rand = random(1912), split = WRECK.broken.at;
  const width = (u: number) => beam / 2 * (u < .1 ? .78 + 2.2 * u : u > .6 ? Math.sqrt(Math.max(0, 1 - ((u - .6) / .4) ** 2.2)) : 1), top = (u: number) => depth + sheer * smooth(.55, 1, u) + .02 * smooth(.15, 0, u);
  const skin = (u0: number, u1: number, stations: number, torn: 0 | 1) => {
    const ribs = 9, rows: number[][] = [], from = mesh.count, first = mesh.indices.length;
    for (let i = 0; i <= stations; i++) {
      const u = lerp(u0, u1, i / stations), end = torn ? i === stations : i === 0;
      rows.push(Array.from({ length: ribs * 2 + 1 }, (_, k) => {
        const v = k / ribs - 1, a = Math.abs(v), across = Math.sign(v) * width(u) * Math.min(1, Math.sin(a * Math.PI / 2) ** .55), up = top(u) * a ** 2.4, ragged = end ? (rand() - .5) * .06 : 0, p = at(u + ragged, up, across), hole = noise(u * 11 + 5, v * 5) > .83 ? .3 : 1;
        return mesh.vertex(p, [0, 1, 0], plating(p, u, up, hole));
      }));
    }
    for (let i = 0; i < stations; i++) for (let k = 0; k < ribs * 2; k++) mesh.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    mesh.smoothNormals(from, first);
    // A thick rail along both sides, the frames showing inside, and what is left of the deck planking.
    for (const side of [-1, 1]) {
      tube(mesh, Array.from({ length: stations + 1 }, (_, i) => { const u = lerp(u0, u1, i / stations); return at(u, top(u) + .002, side * width(u)); }), () => .0055, 4, (t) => plating(at(lerp(u0, u1, t), top(u0), 0), t * 2, .3, .8));
      for (let u = u0 + .02; u < u1 - .01; u += .035) { const post0 = at(u, top(u), side * width(u) * .98), post1 = at(u + (rand() - .5) * .01, top(u) + .03, side * width(u) * .98); if (rand() < .6) pole(mesh, post0, post1, .0018, vary(RUST_DARK, .9), 3); }
    }
    const boards = 11;
    for (let u = u0 + .012; u < u1 - .012; u += .0125) for (let k = 0; k < boards; k++) {
      const v0 = -1 + 2 * k / boards, v1 = v0 + 1.82 / boards, w = width(u) * .97, hold = Math.abs(u - .24) < .05 || Math.abs(u - .66) < .045;
      if ((hold && Math.abs(v0 + v1) < 1.1) || noise(u * 16 + 2, v0 * 2.5) > .7) continue;
      const q: V3[] = [at(u, top(u) - .014, v0 * w), at(u + .0125, top(u + .0125) - .014, v0 * w), at(u + .0125, top(u + .0125) - .014, v1 * w), at(u, top(u) - .014, v1 * w)];
      mesh.face(q, blend(vary(TIMBER, .7 + .5 * noise(k * 3.3, u * 9)), WEED, smooth(SEA + .01, SEA - .06, q[0][1]) * .7), [0, 1, 0]);
    }
    // The dark of the hold under it.
    for (let i = 0; i < stations; i++) { const a = lerp(u0, u1, i / stations), b = lerp(u0, u1, (i + 1) / stations), y = .1; mesh.face([at(a, y, -width(a) * .9), at(b, y, -width(b) * .9), at(b, y, width(b) * .9), at(a, y, width(a) * .9)], hex('#1E1A18'), [0, 1, 0]); }
    for (let u = u0 + .03; u < u1; u += .045) for (const side of [-1, 1]) tube(mesh, [at(u, .1, side * width(u) * .9), at(u, top(u) * .6, side * width(u) * .97), at(u, top(u), side * width(u) * .97)], () => .004, 3, () => RUST_DARK);
  };
  skin(0, split - .02, 22, 1); skin(split + .02, 1, 22, 0);
  // Upright on her: the deckhouse with its dark windows, the leaning funnel, the masts and the fallen boom.
  const { house, funnel, foremast, mainmast } = WRECK, h0 = top(house.at) - .014, cabin = (u0: number, u1: number, y0: number, y1: number, w: number) => {
    const p = (u: number, y: number, s: number) => at(u, y, s * w), paint = (q: V3, u: number, k: number) => vary(blend(plating(q, u, y0, k), hex('#D9D3C2'), .42 * noise(u * 30, k * 9)), 1);
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const a = lerp(u0, u1, i / steps), b = lerp(u0, u1, (i + 1) / steps);
      for (const s of [-1, 1]) { mesh.face([p(a, y0, s), p(b, y0, s), p(b, y1, s), p(a, y1, s)], paint(p(a, y1, s), a, .95), sub(p(a, y0, s * 2), p(a, y0, s))); const m = (a + b) / 2, r = (b - a) * .28; mesh.face([p(m - r, lerp(y0, y1, .5), s * 1.012), p(m + r, lerp(y0, y1, .5), s * 1.012), p(m + r, lerp(y0, y1, .8), s * 1.012), p(m - r, lerp(y0, y1, .8), s * 1.012)], hex('#191F22'), sub(p(a, y0, s * 2), p(a, y0, s))); }
      if (noise(a * 40, 3) < .74) mesh.face([p(a, y1, -1.08), p(b, y1, -1.08), p(b, y1, 1.08), p(a, y1, 1.08)], paint(p(a, y1, 0), a, 1.1), [0, 1, 0]); else mesh.face([p(a, y0 + .01, -1), p(b, y0 + .01, -1), p(b, y0 + .01, 1), p(a, y0 + .01, 1)], hex('#241E1B'), [0, 1, 0]);
    }
    mesh.face([p(u0, y0, -1), p(u0, y0, 1), p(u0, y1, 1), p(u0, y1, -1)], paint(p(u0, y1, 0), u0, .8), sub(p(0, y0, 0), p(1, y0, 0))); mesh.face([p(u1, y0, -1), p(u1, y0, 1), p(u1, y1, 1), p(u1, y1, -1)], paint(p(u1, y1, 0), u1, .8), sub(p(1, y0, 0), p(0, y0, 0)));
  };
  cabin(house.at - house.length / 2, Math.min(split - .025, house.at + house.length / 2), h0, h0 + house.height, beam * .31); cabin(house.at + .0, split - .035, h0 + house.height, h0 + house.height + .05, beam * .24);
  const f0 = h0 + house.height, stack = at(funnel.at, f0, 0), tip = at(funnel.at - Math.tan(funnel.lean) * funnel.height / wreckLength(), f0 + funnel.height, 0);
  tube(mesh, curve(stack, add(stack, sub(tip, stack), .33), add(stack, sub(tip, stack), .66), tip, 8), (t) => funnel.radius * (1.08 - .1 * t + (t > .93 ? .1 : 0)), 14, (t, a) => (t > .68 && t < .86 ? vary(hex('#C9BFA6'), .7 + .4 * noise(a * 3, t * 9)) : plating(add(stack, [0, .2, 0]), t + a * .3, t * .4, t > .86 ? .4 : 1)));
  const lip = Array.from({ length: 14 }, (_, k) => { const a = k / 14 * 6.283; return add(tip, [Math.cos(a) * funnel.radius * .9, .001, Math.sin(a) * funnel.radius * .9]); }); mesh.face(lip, hex('#120F0E'), [0, 1, 0]);
  const fm = at(foremast.at, top(foremast.at), 0), fmTop = at(foremast.at + .035, top(foremast.at) + foremast.height, 0);
  tube(mesh, [fm, add(fm, sub(fmTop, fm), .5), fmTop], (t) => .0125 - .006 * t, 6, (t) => plating(fm, t, .2, .9), true); post(mesh, at(foremast.at + .024, top(foremast.at) + foremast.height * .7, 0), .017, .02, RUST_DARK, 7);
  pole(mesh, at(foremast.at + .028, top(foremast.at) + foremast.height * .78, -beam * .65), at(foremast.at + .024, top(foremast.at) + foremast.height * .74, beam * .65), .0052, vary(RUST_DARK, 1.2), 5);
  for (const s of [-1, 1]) { pole(mesh, at(foremast.at - .07, top(.7), s * width(.7)), add(fm, sub(fmTop, fm), .72), .0012, RUST_DARK, 3); pole(mesh, at(foremast.at + .1, top(.88), s * width(.88)), add(fm, sub(fmTop, fm), .72), .0012, RUST_DARK, 3); }
  const mm = at(mainmast.at, top(mainmast.at), 0), mmTop = at(mainmast.at + .01, top(mainmast.at) + mainmast.height, .01); tube(mesh, [mm, add(mm, sub(mmTop, mm), .5), mmTop], () => .013, 6, (t) => plating(mm, t, .2), true);
  pole(mesh, at(mainmast.at + .02, top(mainmast.at) + .02, .03), at(mainmast.at + .2, top(.4) + .01, width(.4) * 1.5), .008, vary(TIMBER, .8), 5);
  // Winches and bollards on the foredeck; the anchor chain from her bow.
  for (const [u, s, r] of [[.72, 0, .02], [.84, .3, .011], [.84, -.3, .011], [.92, 0, .013]] as const) { const b = at(u, top(u) - .012, s * width(u)); post(mesh, b, r, .03, RUST_DARK, 8); }
  // Weed and coral along her drowned rail.
  for (const [u, s] of [[.05, 1], [.1, -1], [.16, -1], [.23, 1], [.29, 1], [.37, -1], [.46, 1], [.6, 1], [.64, 1]] as const) for (let i = 0; i < 5; i++) {
    const t = u + .012 * i, r = rand.between(.016, .034), p = at(t, top(t) - .012 * rand(), width(t) * s); if (p[1] + r > SEA - .01) continue;
    const c = rand.pick([PINK, hex('#D9A05A'), hex('#8F6FB0'), WEED_LIGHT]); mesh.add(ball(1, (n) => ({ p: [p[0] + n[0] * r, p[1] + n[1] * r * .8, p[2] + n[2] * r], c: vary(c, .7 + .4 * noise(n[0] * 4, n[1] * 4, n[2] * 4)) })));
  }
  // Around her on the bottom: a boiler, plates of her side, her anchor and its chain.
  const aft = alongWreck(-.18), side = alongWreck(.3), bx = aft.x - .05, bz = aft.z + .22, by = floorAt(bx, bz) + .05;
  tube(mesh, [[bx - .1, by, bz + .06], [bx, by, bz], [bx + .1, by, bz - .06]], () => .068, 14, (t, a) => plating([0, -.5, 0], t + a * .2, a * .1), true); tube(mesh, [[bx + .1, by, bz - .06], [bx, by, bz], [bx - .1, by, bz + .06]], () => .067, 14, (t, a) => plating([0, -.5, 0], t + a * .2, a * .1), true);
  for (let k = 0; k < 7; k++) { const x = side.x + .3 + .16 * k * Math.cos(k * 1.9), z = side.z + .3 + .2 * Math.sin(k * 2.3), plate = new Mesh(); box(plate, [0, 0, 0], [rand.between(.07, .15), .008, rand.between(.05, .09)], () => plating([x, -.5, z], k + rand(), rand())); placed(mesh, plate, [x, floorAt(x, z) + .014, z], rand() * 6.28); }
  const fore = alongWreck(1), ax = fore.x + .34, az = fore.z + .38, ay = floorAt(ax, az) + .02;
  pole(mesh, [ax - .06, ay, az], [ax + .07, ay + .03, az], .008, WEED, 6); tube(mesh, Array.from({ length: 9 }, (_, i) => { const a = -1.3 + i / 8 * 2.6; return [ax - .06 + .055 * (1 - Math.cos(a)) , ay + .006, az + Math.sin(a) * .055] as V3; }), (t) => .0045 + .004 * Math.sin(t * Math.PI), 5, () => WEED);
  const hawse = at(.965, top(.96) - .04, .02), chain = curve(hawse, add(hawse, [.05, -.1, .1]), [ax + .02, ay + .04, az - .14], [ax + .07, ay + .03, az], 26);
  chain.forEach((p, i) => { if (i) pole(mesh, chain[i - 1], p, i % 2 ? .0052 : .0034, i % 2 ? RUST_DARK : RUST, 4); });
}

export function wreck() {
  const rand = random(1911), ground = terrain(BOX, .046, height, (x, _y, z): Rgba => {
    const d = inside(x, z), grass = smooth(.17, .3, d + .08 * (fbm(x * 4, z * 4) - .5)) * smooth(.36, .6, fbm(x * 2.6 - 5, z * 2.6)) * .62, path = smooth(.05, .02, Math.abs(z - lerp(-.12, .06, smooth(-.5, .6, x)) - .03 * Math.sin(x * 6))) * smooth(-.6, -.4, x) * smooth(.75, .5, x);
    return [grass * (1 - path), 0, .25 * path, clamp(smooth(-.2, -.07, d))];
  });
  const { plants, put } = planter(height, rand), clear = (x: number, z: number) => Math.hypot(x - LIGHT.x, z - LIGHT.z) > .17 && Math.hypot(x - HOUSE.x, z - HOUSE.z) > .19 && Math.hypot(x - .8, z - .62) > .2;
  const palms = [[-1.62, .2, 2.6], [-1.42, .06, 1.4], [.62, .0, .5], [.88, .02, 5.4], [1.5, .22, .2], [1.68, .42, 1.3], [-.98, .06, 3.4], [.22, -.02, 4.4]] as const;
  palms.forEach(([x, z, t], i) => put((['palmA', 'palmC', 'palmB'] as const)[i % 3], x, z, rand.between(.36, .5), GREENS.palm, t));
  const taken = palms.map(([x, z]) => ({ x, z, r: .1 })), shrubs = scatter(BOX, 2500, 4, () => .16, (x, z) => inside(x, z) > .2 && clear(x, z) && fbm(x * 2 + 9, z * 2) > .5, taken).slice(0, 26);
  shrubs.forEach((p) => put(rand() < .3 ? 'shrubB' : 'shrubA', p.x, p.z, rand.between(.11, .19), rand() < .5 ? GREENS.shrub : GREENS.grey));
  scatter(BOX, 7000, 5, () => .075, (x, z) => inside(x, z) > .14 && clear(x, z) && fbm(x * 2.6 - 5, z * 2.6) > .42, [...taken, ...shrubs.map((p) => ({ ...p, r: .1 }))]).slice(0, 210).forEach((p) => put('tuftA', p.x, p.z, rand.between(.05, .095), GREENS.grass));
  for (const p of scatter(BOX, 600, 6, () => .4, (x, z) => { const d = inside(x, z); return d > -.02 && d < .06; }).slice(0, 8)) stone(ground, height, rand, p.x, p.z, rand.between(.04, .09), .7);

  const built = new Mesh(), WHITE = hex('#F6F1E6'), RED = hex('#B8362B'), y = height(LIGHT.x, LIGHT.z) - .012, L = LIGHT.height;
  // The lighthouse: a tapering tower in bands on a stone foot, a gallery with its rail, the lantern room and its cap.
  post(built, [LIGHT.x, y - .01, LIGHT.z], .108, .035, hex('#A8A094'), 18, .102);
  tube(built, Array.from({ length: 25 }, (_, i) => [LIGHT.x, y + .02 + i / 24 * L, LIGHT.z] as V3), (t) => lerp(.09, .056, t ** .85), 18, (t, a) => vary(Math.floor(t * 4.999) % 2 ? RED : WHITE, .88 + .16 * noise(a * 4, t * 30)));
  for (const [h, a] of [[.13, 1.45], [.34, 1.7], [.52, 1.3]] as const) { const r = lerp(.09, .056, h / L) + .001; box(built, [LIGHT.x + Math.cos(a) * r, y + h, LIGHT.z + Math.sin(a) * r], [.018, .032, .008], hex('#2E3B42'), Math.PI / 2 - a); }
  box(built, [LIGHT.x + .01, y + .06, LIGHT.z + .088], [.034, .068, .01], hex('#2C5F6B'));
  const g = y + .02 + L; post(built, [LIGHT.x, g, LIGHT.z], .078, .012, hex('#E9E2D2'), 18);
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, p: V3 = [LIGHT.x + Math.cos(a) * .073, g + .012, LIGHT.z + Math.sin(a) * .073]; pole(built, p, [p[0], p[1] + .034, p[2]], .0018, hex('#3B4146'), 3); }
  tube(built, Array.from({ length: 15 }, (_, k) => { const a = k / 14 * 6.283; return [LIGHT.x + Math.cos(a) * .073, g + .046, LIGHT.z + Math.sin(a) * .073] as V3; }), () => .0024, 4, () => hex('#3B4146'));
  post(built, [LIGHT.x, g + .012, LIGHT.z], .043, .062, hex('#F8E39A'), 10); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; pole(built, [LIGHT.x + Math.cos(a) * .044, g + .012, LIGHT.z + Math.sin(a) * .044], [LIGHT.x + Math.cos(a) * .044, g + .074, LIGHT.z + Math.sin(a) * .044], .0026, hex('#3B4146'), 3); }
  tube(built, [[LIGHT.x, g + .072, LIGHT.z], [LIGHT.x, g + .09, LIGHT.z], [LIGHT.x, g + .108, LIGHT.z], [LIGHT.x, g + .118, LIGHT.z]], (t) => .058 * Math.sqrt(Math.max(.002, 1 - t * t)), 14, () => RED); post(built, [LIGHT.x, g + .113, LIGHT.z], .008, .018, hex('#3B4146'), 6);
  // The keeper's cottage: whitewashed, a red tiled roof, a chimney, a porch, a line of washing.
  const cottage = new Mesh(), ROOF = hex('#A6432F');
  box(cottage, [0, .055, 0], [.21, .11, .13], (s) => vary(WHITE, s === 2 ? .7 : .98)); box(cottage, [.02, .046, .0665], [.032, .072, .004], hex('#2C5F6B'));
  for (const x of [-.055, .075]) { box(cottage, [x, .062, .0665], [.032, .032, .004], hex('#2E3B42')); box(cottage, [x, .043, .069], [.038, .005, .008], hex('#8C7C68')); }
  for (const s of [-1, 1]) for (let row = 0; row < 7; row++) for (let k = 0; k < 13; k++) { const t = (row + .5) / 7; box(cottage, [(k - 6) * .0178, .176 - t * .066, s * (.006 + t * .078)], [.0166, .006, .0145], vary(ROOF, rand.between(.7, 1.25))); }
  box(cottage, [0, .18, 0], [.236, .008, .014], vary(ROOF, .75)); for (const x of [-.106, .106]) cottage.face([[x, .11, -.066], [x, .11, .066], [x, .172, 0]], WHITE, [Math.sign(x), 0, 0]);
  box(cottage, [-.07, .19, -.015], [.026, .06, .026], hex('#9B6A52')); box(cottage, [-.07, .222, -.015], [.032, .008, .032], hex('#7E5442'));
  for (const x of [-.09, 0, .09]) post(cottage, [x, 0, .115], .0045, .078, hex('#EFE7D6'), 5); box(cottage, [0, .083, .098], [.21, .005, .058], vary(ROOF, .9), 0); box(cottage, [0, .004, .098], [.21, .008, .06], hex('#A8906C'));
  placed(built, cottage, [HOUSE.x, height(HOUSE.x, HOUSE.z) + .002, HOUSE.z], HOUSE.turn);
  const wx = .14, wz = -.13; for (const d of [0, .2]) pole(built, [wx + d, height(wx + d, wz) - .01, wz + d * .2], [wx + d, height(wx + d, wz) + .08, wz + d * .2], .0032, hex('#8C7C68'), 4);
  pole(built, [wx, height(wx, wz) + .076, wz], [wx + .2, height(wx + .2, wz) + .076, wz + .04], .0009, hex('#DDD6C6'), 3);
  [hex('#D65C46'), WHITE, hex('#3E88A0'), hex('#F0C24C')].forEach((c, k) => { const x = wx + .03 + k * .043, z = wz + (.03 + k * .043) * .2, top = height(x, z) + .074; for (const s of [1, -1]) built.face([[x, top, z], [x + .032, top, z + .006], [x + .031, top - .042, z + .013], [x + .001, top - .044, z + .008]], c, [0, 0, s]); });
  // A dinghy pulled up by the wreck, driftwood.
  for (const [x, z, a, l] of [[-1.75, -.52, .5, .22], [1.05, .3, 2.2, .18], [1.86, -.72, 1.1, .16], [-.5, .42, .2, .15]] as const) { const h = height(x, z); tube(built, [[x, h + .012, z], [x + Math.cos(a) * l * .5, h + .02, z + Math.sin(a) * l * .5], [x + Math.cos(a + .3) * l, h + .01, z + Math.sin(a + .3) * l]], (t) => .013 * (1 - .6 * t), 6, () => hex('#B3A794'), true); }

  // The steamer, cut at the water's surface: what stands above it goes with the island, what lies under it is drawn on the bottom.
  const whole = new Mesh(), above = new Mesh(), below = new Mesh();
  ship(whole);
  const into = (part: Mesh, map: Map<number, number>, i: number) => { if (!map.has(i)) map.set(i, part.vertex(whole.at(i), whole.normals.slice(i * 3, i * 3 + 3) as unknown as V3, whole.colors.slice(i * 4, i * 4 + 4) as unknown as Rgba)); return map.get(i)!; }, maps = [new Map<number, number>(), new Map<number, number>()];
  for (let t = 0; t < whole.indices.length; t += 3) { const v = [0, 1, 2].map((k) => whole.indices[t + k]), up = v.reduce((sum, i) => sum + whole.at(i)[1], 0) / 3 > SEA + .004 ? 0 : 1, part = up ? below : above; part.triangle(into(part, maps[up], v[0]), into(part, maps[up], v[1]), into(part, maps[up], v[2])); }
  return packIsland({ ground, built: { built, steamer: above, sunken: below }, plants, afloat: ['sunken'] });
}
