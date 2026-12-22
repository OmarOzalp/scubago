import { add, ball, clamp, cross, curve, dot, fbm, hex, lerp, Mesh, mix3, noise, random, smooth, sub, tube, unit, type Random, type Rgba, type V3 } from './kit';

/**
 * The plants every island is planted from, each made once and drawn many times over (its place, size, turn and colour are the island's: see
 * `Planting`). A corner's colour is a share of the colour the plant is given where its alpha is 0, or its own where it is 1 (a trunk, a dry
 * frond, a flower). All of them stand with their foot at the origin; the scene's camera looks down on them from the south (kit's +z).
 */
const TRUNK = hex('#8D7558'), TRUNK_DARK = hex('#5E4B38'), BARK = hex('#6B5642'), DRY = hex('#B79A58');
const shade = (k: number, warm = 0): Rgba => [clamp(k * (1 + warm)), clamp(k), clamp(k * (1 - warm)), 0];

/** One leaf: two triangles folded along its middle, its foot at `p`, pointing `way`, facing `up`. Lit as part of the crown (`round`) more than by its own face. */
function leaf(mesh: Mesh, p: V3, way: V3, up: V3, length: number, width: number, round: V3, own: number, color: Rgba, tip: Rgba = color) {
  const side = unit(cross(way, up)), face = unit(cross(side, way)), n = unit(add([round[0] * (1 - own), round[1] * (1 - own), round[2] * (1 - own)], face, own));
  const a = mesh.vertex(p, n, color), mid = add(p, way, length * .45);
  const b = mesh.vertex(add(add(mid, side, width / 2), face, -width * .16), unit(add(n, side, .25)), color), c = mesh.vertex(add(add(mid, side, -width / 2), face, -width * .16), unit(add(n, side, -.25)), color);
  const d = mesh.vertex(add(add(p, way, length), face, -length * .12), n, tip);
  mesh.triangle(a, b, d); mesh.triangle(a, d, c);
}

/** Whether the plants being made are the ones for an island seen small (`FAR`): fewer, bigger leaves of one triangle each, trunks with fewer sides. */
let far = false;
/** One leaf seen from far off: a triangle, its broad end near its foot. It covers half as much again as the leaf it stands for. */
function dart(mesh: Mesh, p: V3, way: V3, up: V3, length: number, width: number, round: V3, own: number, color: Rgba, tip: Rgba = color) {
  const side = unit(cross(way, up)), face = unit(cross(side, way)), n = unit(add([round[0] * (1 - own), round[1] * (1 - own), round[2] * (1 - own)], face, own)), from = add(p, way, length * .12);
  mesh.triangle(mesh.vertex(add(from, side, width * .62), n, color), mesh.vertex(add(add(p, way, length), face, -length * .12), n, tip), mesh.vertex(add(from, side, -width * .62), n, color));
}

type Lobe = { at: V3; r: V3 };
/** A ball of eight faces, its corners placed by `at` as kit's `ball` does. */
function eight(at: (n: V3) => { p: V3; c: Rgba }) {
  const mesh = new Mesh(), ends: V3[] = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]], corner = (n: V3) => { const { p, c } = at(n); return mesh.vertex(p, unit(n), c); };
  const top = corner([0, 1, 0]), foot = corner([0, -1, 0]), ring = ends.map((e) => corner([e[0] * 1.2, e[1], e[2] * 1.2]));
  ring.forEach((a, i) => { const b = ring[(i + 1) % 4]; mesh.triangle(top, b, a); mesh.triangle(foot, a, b); });
  return mesh;
}
/** How deep inside the lobes a point is (1 on a surface, less inside). */
const within = (lobes: readonly Lobe[], p: V3, skip = -1) => Math.min(...lobes.map((l, i) => (i === skip ? 9 : Math.hypot((p[0] - l.at[0]) / l.r[0], (p[1] - l.at[1]) / l.r[1], (p[2] - l.at[2]) / l.r[2]))));

/** A crown of leaves over rounded lobes, dark where two lobes meet and underneath, with a dark heart that closes the gaps between the leaves. */
function crown(mesh: Mesh, rand: Random, lobes: readonly Lobe[], leaves: number, length: number, width: number, own = .4, flowers: { share: number; color: Rgba } | null = null) {
  const top = Math.max(...lobes.map((l) => l.at[1] + l.r[1])), foot = Math.min(...lobes.map((l) => l.at[1] - l.r[1] * .5));
  const put = far ? dart : leaf;
  if (far) { leaves = Math.round(leaves * .5); length *= 1.14; width *= 1.55; }
  for (const l of lobes) mesh.add((far ? eight : (at: Parameters<typeof eight>[0]) => ball(0, at))((n) => ({ p: [l.at[0] + n[0] * l.r[0] * .86, l.at[1] + n[1] * l.r[1] * .8, l.at[2] + n[2] * l.r[2] * .86], c: shade(.26 + .16 * clamp(n[1])) })));
  const area = lobes.map((l) => l.r[0] * l.r[2] * (.55 + l.at[1])), whole = area.reduce((a, b) => a + b, 0);
  for (let i = 0, tries = 0; i < leaves && tries < leaves * 8; tries++) {
    let pick = rand() * whole, which = 0;
    while (pick > area[which] && which < lobes.length - 1) pick -= area[which++];
    const l = lobes[which], y = 1 - 1.25 * rand() ** 1.35, a = rand() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - y * y));
    const n: V3 = [Math.cos(a) * r, y, Math.sin(a) * r], p: V3 = [l.at[0] + n[0] * l.r[0], l.at[1] + n[1] * l.r[1], l.at[2] + n[2] * l.r[2]];
    const gap = lobes.length > 1 ? within(lobes, p, which) : 9;
    if (gap < .97) continue;
    // Leaves lie out and down over the crown, like shingles, no two at quite the same angle.
    const round = unit([n[0] / l.r[0], n[1] / l.r[1], n[2] / l.r[2]]), out = unit(add(add(round, [0, .35, 0]), [rand() - .5, rand() - .5, rand() - .5], .5));
    let way = unit(add([Math.cos(a), -.25 - .4 * rand(), Math.sin(a)], [rand() - .5, 0, rand() - .5], 1.5));
    way = unit(sub(way, [out[0] * dot(way, out), out[1] * dot(way, out), out[2] * dot(way, out)]));
    const high = smooth(foot, top, p[1]), light = (.4 + .46 * high) * lerp(.62, 1, smooth(.97, 1.35, gap)) * (.82 + .36 * rand());
    const size = .8 + .45 * rand();
    if (flowers && rand() < flowers.share * high) put(mesh, p, way, out, length * .55, width * .9, round, own, flowers.color);
    else put(mesh, p, way, out, length * size, width * size, round, own, shade(light, .06 * (rand() - .3)), shade(light * 1.16, .08));
    i++;
  }
}
const trunk = (mesh: Mesh, path: V3[], r0: number, r1: number, color = BARK, sides = 6) => tube(mesh, far ? path.filter((_, i) => i % 2 === 0 || i === path.length - 1) : path, (t) => lerp(r0, r1, t), far ? 3 : sides, (t, a) => { const k = .75 + .35 * noise(a * 2, t * 9, 3); return [color[0] * k, color[1] * k, color[2] * k, 1]; });

/** A broad-leaved tree, about 1 high and 1.2 across: a big lobe or two and smaller ones round them. */
function broadleaf(seed: number, leaves: number, flat = 1) {
  const rand = random(seed), mesh = new Mesh(), lobes: Lobe[] = [{ at: [0, .66 * flat, 0], r: [.4, .32 * flat, .4] }];
  const round = 6;
  for (let k = 0; k < round; k++) {
    const a = k / round * Math.PI * 2 + rand() * .7, d = rand.between(.26, .36), r = rand.between(.21, .3);
    lobes.push({ at: [Math.cos(a) * d, (.5 + .2 * rand()) * flat, Math.sin(a) * d], r: [r, r * .82 * flat, r] });
  }
  trunk(mesh, curve([0, -.05, 0], [.02, .2, .01], [-.02, .35, 0], [0, .55 * flat, 0], 4), .05, .03);
  crown(mesh, rand, lobes, leaves, .17, .1);
  return mesh;
}
/** A wispy, taller tree of fine drooping needles (she-oak, or a cypress leaning from the sea wind). */
function wispy(seed: number, leaves: number, lean = 0) {
  const rand = random(seed), mesh = new Mesh(), lobes: Lobe[] = [];
  for (let k = 0; k < 7; k++) {
    const h = .3 + .11 * k, r = .3 * (1 - .085 * k), a = k * 2.4 + rand();
    lobes.push({ at: [Math.cos(a) * .1 + lean * h, h, Math.sin(a) * .1], r: [r, .16, r * .92] });
  }
  trunk(mesh, curve([0, -.05, 0], [0, .3, 0], [lean * .5, .6, 0], [lean, 1, 0], 4), .045, .015);
  crown(mesh, rand, lobes, leaves, .19, .058, .3);
  return mesh;
}
/** A low mounded shrub, about .6 high and 1 across. */
function shrub(seed: number, leaves: number, flowers: Rgba | null = null) {
  const rand = random(seed), mesh = new Mesh(), lobes: Lobe[] = [{ at: [0, .2, 0], r: [.36, .34, .36] }];
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + rand(), r = rand.between(.2, .28); lobes.push({ at: [Math.cos(a) * .28, .14, Math.sin(a) * .28], r: [r, r * .95, r] }); }
  crown(mesh, rand, lobes, leaves, .2, .13, .45, flowers && { share: .16, color: flowers });
  return mesh;
}

/** A coconut palm 1 high: a curving, ringed trunk and a crown of long feathered fronds, the oldest hanging dry, coconuts at their feet. */
function palm(seed: number, fronds: number, lean: number) {
  const rand = random(seed), mesh = new Mesh(), top: V3 = [lean, 1, 0];
  tube(mesh, curve([0, -.06, 0], [lean * .1, .35, 0], [lean * .62, .74, 0], top, far ? 5 : 9), (t) => lerp(.032, .017, t) + (t < .08 ? .014 : 0), far ? 3 : 6,
    (t) => { const ring = .5 + .5 * Math.sin(t * 95), c = mix3([TRUNK[0], TRUNK[1], TRUNK[2]], [TRUNK_DARK[0], TRUNK_DARK[1], TRUNK_DARK[2]], ring * .6); return [...c, 1] as unknown as Rgba; });
  for (let k = 0; k < 4; k++) { const a = k * 1.6 + rand(); mesh.add((far ? eight : (at: Parameters<typeof eight>[0]) => ball(0, at))((n) => ({ p: [top[0] + Math.cos(a) * .035 + n[0] * .022, top[1] - .035 + n[1] * .026, Math.sin(a) * .035 + n[2] * .022], c: hex(k % 2 ? '#7A6A3A' : '#5D7A34') }))); }
  for (let k = 0; k < fronds; k++) {
    const old = k >= fronds - 2, a = k * 2.39996 + rand() * .3, young = k / fronds;
    // The newest fronds stand up, the older ones arch out and hang.
    const rise = old ? -.1 : lerp(.95, .16, young), droop = old ? .75 : lerp(.8, .62, young), L = (old ? .4 : lerp(.44, .58, Math.sin(young * Math.PI) ** .5)) * rand.between(.92, 1.08);
    const ca = Math.cos(a), sa = Math.sin(a), twist = (rand() - .5) * .5;
    const spine = (t: number): V3 => { const out = L * (t - .1 * t * t), up = L * (rise * t - droop * t * t); return [top[0] + ca * out - sa * twist * L * t * t * .5, top[1] + up, top[2] + sa * out + ca * twist * L * t * t * .5]; };
    const pairs = far ? 7 : 13, base = old ? .5 : lerp(.95, .72, young) * rand.between(.9, 1.08);
    const c: Rgba = old ? [DRY[0] * .8, DRY[1] * .8, DRY[2] * .8, 1] : shade(base, .05), light: Rgba = old ? [DRY[0], DRY[1], DRY[2], 1] : shade(base * 1.2, .1), rib: Rgba = old ? c : shade(base * 1.1, .22);
    // The rib.
    const steps = far ? 3 : 5;
    let last: number[] | null = null;
    for (let i = 0; i <= steps; i++) {
      const p = spine(i / steps), w = lerp(.011, .002, i / steps), pair = [mesh.vertex(add(p, [-sa, 0, ca], w), [0, 1, 0], rib), mesh.vertex(add(p, [-sa, 0, ca], -w), [0, 1, 0], rib)];
      if (last) mesh.quad(last[0], pair[0], pair[1], last[1]);
      last = pair;
    }
    for (let i = 0; i < pairs; i++) {
      const t = .1 + .9 * (i + .5) / pairs, p = spine(t), next = spine(Math.min(1.02, t + .04)), along = unit(sub(next, p));
      const len = L * .4 * Math.sin(Math.PI * clamp(t * .88 + .12)) ** .75 * (.9 + .2 * rand()) + .015;
      for (const side of [-1, 1]) {
        const across = unit(cross(along, [0, 1, 0]));
        const way = unit([across[0] * side + along[0] * .75, across[1] * side + along[1] * .75 - (old ? .9 : .28 + .3 * rand()), across[2] * side + along[2] * .75]);
        const n = unit([across[0] * side * .35, 1, across[2] * side * .35]), tip = add(p, way, len), w = (.0145 + .004 * rand()) * (far ? 1.8 : 1);
        const i0 = mesh.vertex(add(p, along, w), n, c), i1 = mesh.vertex(add(p, along, -w), n, c), i2 = mesh.vertex([tip[0], tip[1] - len * .12, tip[2]], n, light);
        if (side < 0) mesh.triangle(i0, i2, i1); else mesh.triangle(i0, i1, i2);
      }
    }
  }
  return mesh;
}

/** A tuft of long grass, about 1 high and 1.2 across. */
function tuft(seed: number, blades: number, tall = 1) {
  const rand = random(seed), mesh = new Mesh();
  for (let k = 0; k < blades; k++) {
    const a = rand() * Math.PI * 2, r = .16 * rand(), lean = rand.between(.25, .75), h = tall * rand.between(.55, 1), w = .045, light = rand.between(.62, 1);
    const p: V3 = [Math.cos(a) * r, -.02, Math.sin(a) * r], mid: V3 = [p[0] + Math.cos(a) * lean * .4, h * .62, p[2] + Math.sin(a) * lean * .4], tip: V3 = [p[0] + Math.cos(a) * lean, h * .82, p[2] + Math.sin(a) * lean];
    const s: V3 = [-Math.sin(a) * w, 0, Math.cos(a) * w], n = unit([Math.cos(a) * .3, 1, Math.sin(a) * .3]);
    const v = [mesh.vertex(add(p, s), n, shade(light * .5)), mesh.vertex(add(p, s, -1), n, shade(light * .5)), mesh.vertex(add(mid, s, .8), n, shade(light * .85)), mesh.vertex(add(mid, s, -.8), n, shade(light * .85)), mesh.vertex(tip, n, shade(light * 1.1, .12))];
    mesh.quad(v[0], v[2], v[3], v[1]); mesh.triangle(v[2], v[4], v[3]);
  }
  return mesh;
}
/** Broad, arching leaves from one foot (pandanus, wild banana): about 1 across. */
function broad(seed: number, leaves: number) {
  const rand = random(seed), mesh = new Mesh();
  for (let k = 0; k < leaves; k++) {
    const a = k * 2.39996 + rand() * .4, L = rand.between(.42, .62), rise = lerp(1.5, .7, k / leaves), light = rand.between(.6, 1), w = rand.between(.07, .1), ca = Math.cos(a), sa = Math.sin(a), steps = 4;
    let last: number[] | null = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, out = L * t, up = L * (rise * t - 1.05 * t * t), half = w * Math.sin(Math.PI * clamp(t * .85 + .12)), p: V3 = [ca * out, up + .02, sa * out], n = unit([ca * .4 * t, 1, sa * .4 * t]);
      const row = [mesh.vertex(add(add(p, [-sa, 0, ca], half), [0, 1, 0], half * .35), unit(add(n, [-sa, 0, ca], -.4)), shade(light * (.7 + .3 * t))), mesh.vertex(p, n, shade(light * (.95 + .2 * t), .1)), mesh.vertex(add(add(p, [-sa, 0, ca], -half), [0, 1, 0], half * .35), unit(add(n, [-sa, 0, ca], .4)), shade(light * (.7 + .3 * t)))];
      if (last) { mesh.quad(last[0], row[0], row[1], last[1]); mesh.quad(last[1], row[1], row[2], last[2]); }
      last = row;
    }
  }
  return mesh;
}
/** A red mangrove: a dense, glossy crown on arching prop roots that stand in the water. */
function mangrove(seed: number, leaves: number) {
  const rand = random(seed), mesh = new Mesh(), lobes: Lobe[] = [{ at: [0, .68, 0], r: [.36, .26, .36] }];
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + rand() * .6, r = rand.between(.2, .27); lobes.push({ at: [Math.cos(a) * .31, .56 + .16 * rand(), Math.sin(a) * .31], r: [r, r * .72, r] }); }
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * Math.PI * 2 + rand() * .4, out = rand.between(.34, .56);
    trunk(mesh, curve([0, .46, 0], [Math.cos(a) * out * .55, .44, Math.sin(a) * out * .55], [Math.cos(a) * out * .95, .2, Math.sin(a) * out * .95], [Math.cos(a) * out, -.25, Math.sin(a) * out], 4), .02, .013, hex('#7A5A44'), 4);
  }
  crown(mesh, rand, lobes, leaves, .15, .08);
  return mesh;
}
/** A rounded, weathered rock, 1 across, its colour the ground's (land-material.ts: alpha 1 says rock). */
export function rock(seed: number, detail: number, sharp = .5): Mesh {
  return ball(detail, (n) => {
    const big = fbm(n[0] * 1.3 + seed * 3.1, n[1] * 1.3, n[2] * 1.3 + 9, 3), cut = Math.abs(fbm(n[0] * 2.6 - seed, n[1] * 2.6 + 4, n[2] * 2.6, 2) - .5) * 2;
    const r = .5 * (.7 + .62 * big - sharp * .36 * cut);
    return { p: [n[0] * r, Math.max(-.3, n[1] * r * .72), n[2] * r], c: [1, 1, 1, 1] };
  });
}

/** A patch of small flowers over low leaves, the petals the colour it is given: about 1 across. */
function bloom(seed: number, flowers: number) {
  const rand = random(seed), mesh = new Mesh(), green = hex('#6E8F3E');
  for (let k = 0; k < flowers * 2; k++) {
    const a = rand() * 6.283, r = .5 * Math.sqrt(rand()), p: V3 = [Math.cos(a) * r, .03, Math.sin(a) * r], b = rand() * 6.283, k2 = rand.between(.6, 1.1);
    if (k % 2) leaf(mesh, p, unit([Math.cos(b), .5, Math.sin(b)]), [0, 1, 0], .16, .06, [0, 1, 0], .3, [green[0] * k2, green[1] * k2, green[2] * k2, 1]);
    else for (let q = 0; q < 3; q++) leaf(mesh, [p[0], .1 + .05 * k2, p[2]], unit([Math.cos(b + q * 2.09), .35, Math.sin(b + q * 2.09)]), [0, 1, 0], .085, .085, [0, 1, 0], .3, shade(k2), shade(k2 * 1.15));
  }
  return mesh;
}
/** A tree cactus (Opuntia): a stout trunk under tiers of flat, oval pads. About 1 high. */
function cactus(seed: number) {
  const rand = random(seed), mesh = new Mesh();
  trunk(mesh, curve([0, -.05, 0], [.02, .2, 0], [-.02, .4, 0], [0, .55, 0], 4), .07, .05, hex('#8A6B4C'), 7);
  for (let k = 0; k < 16; k++) {
    const tier = k < 7 ? 0 : k < 13 ? 1 : 2, a = k * 2.4 + rand() * .5, r = [.17, .13, .05][tier], lean = rand.between(.35, .9), light = rand.between(.72, 1.05), n = unit([Math.cos(a) * lean, 1, Math.sin(a) * lean]), side = unit(cross(n, [Math.sin(a), 0, -Math.cos(a)])), up = cross(side, n), at: V3 = [Math.cos(a) * r, .58 + tier * .14 + .04 * rand(), Math.sin(a) * r];
    mesh.add(ball(far ? 0 : 1, (q) => ({ p: add(add(add(at, side, q[0] * .1), up, q[1] * .135), n, q[2] * .025), c: shade(light * (.75 + .25 * Math.abs(q[2])), .05) })));
  }
  return mesh;
}
/** A leafless, silver-barked tree (palo santo in the dry season): fine branches fanning up and out. About 1 high. */
function bare(seed: number) {
  const rand = random(seed), mesh = new Mesh(), bark = hex('#B9B2A6');
  const grow = (p: V3, way: V3, length: number, r: number, depth: number) => {
    const end = add(p, way, length), mid = add(add(p, way, length * .5), [rand() - .5, .2, rand() - .5], length * .12);
    tube(mesh, far ? [p, end] : [p, mid, end], (t) => r * (1 - .4 * t), depth && !far ? 4 : 3, () => { const k = .8 + .3 * rand(); return [bark[0] * k, bark[1] * k, bark[2] * k, 1]; });
    if (depth) for (let k = 0; k < 3; k++) { const a = rand() * 6.283; grow(end, unit(add(way, [Math.cos(a), .15, Math.sin(a)], .85)), length * rand.between(.6, .78), r * .58, depth - 1); }
  };
  grow([0, -.04, 0], unit([.1, 1, 0]), .36, .028, 3);
  return mesh;
}

/** Every plant there is, by name, in the numbers a phone holds easily (`farPlant`: the same with fewer, bigger leaves, for an island seen small). */
export const PLANTS = {
  treeA: () => broadleaf(11, 230), treeB: () => broadleaf(29, 230, 1.18), treeLow: () => broadleaf(37, 210, .72),
  wispyA: () => wispy(5, 240), wispyLean: () => wispy(8, 230, .34),
  palmA: () => palm(3, 11, .3), palmB: () => palm(19, 10, .14), palmC: () => palm(41, 12, .5),
  shrubA: () => shrub(7, 95), shrubB: () => shrub(13, 95, hex('#F2A5B5')),
  tuftA: () => tuft(2, 20), bloomA: () => bloom(23, 13), cactusA: () => cactus(31), bareA: () => bare(12), broadA: () => broad(4, 9), mangroveA: () => mangrove(6, 230), mangroveB: () => mangrove(17, 230),
} as const;
export type PlantName = keyof typeof PLANTS;
const made = (name: PlantName, small: boolean): Mesh => { far = small; try { return PLANTS[name](); } finally { far = false; } };
/** A plant for an island seen small, half of its triangles or fewer; null for one that has few enough already. */
export function farPlant(name: PlantName): Mesh | null {
  const small = made(name, true);
  return small.indices.length <= made(name, false).indices.length * .6 ? small : null;
}
