import type { LandPack } from '../../../src/lib/land-pack';
import { coralHeads, type CoralKind } from '../../../src/lib/reef-coast';
import { SEAGRASS, seagrassTufts } from '../../../src/lib/seagrass';
import { add, ball, clamp, cross, curve, fbm, hex, lerp, Mesh, noise, random, smooth, tube, unit, type Rgba, type V3 } from './kit';
import { rock } from './plants';

/**
 * The corals the reef is planted from, each 1 out from its middle and 1 high, its foot at the origin; colours as the plants' (plants.ts): a share
 * of the colour the coral is given where the alpha is 0. Where each stands at every level is src/lib/reef-coast.ts's; how they are drawn,
 * land-corals.ts's.
 */
const tint = (k: number, pale = 0): Rgba => [lerp(k, 1.25, pale), lerp(k, 1.2, pale), lerp(k, 1.1, pale), 0];

/** A brain coral: a smooth dome worked all over with winding ridges, dark in the grooves. */
function brain(seed: number) {
  const mesh = ball(3, (n) => {
    const w = fbm(n[0] * 2.2 + seed, n[1] * 2.2, n[2] * 2.2, 2) * 9, maze = Math.sin(n[0] * 13 + w) * Math.cos(n[2] * 12 - w * 1.2) + Math.sin(n[1] * 13 + w * 1.4) * .8, ridge = smooth(-.55, .5, maze);
    const r = .93 + .055 * ridge + .07 * (noise(n[0] * 1.6 + seed, n[2] * 1.6) - .5), low = smooth(-.1, .5, n[1]);
    return { p: [n[0] * r, Math.max(-.12, n[1] * r), n[2] * r], c: tint((.34 + .62 * ridge) * lerp(.5, 1, low)) };
  });
  return mesh;
}
/** A massive porites: lumps grown together, faintly pitted. */
function lumps(seed: number) {
  const rand = random(seed), lobes = Array.from({ length: 9 }, (_, k): { at: V3; r: number } => { const a = k * 2.4 + rand() * .5, d = k ? .3 + .3 * Math.sqrt(rand()) : 0; return { at: [Math.cos(a) * d, .16 + .24 * rand() * (1 - d), Math.sin(a) * d], r: k ? .24 + .16 * rand() : .55 }; }), mesh = new Mesh();
  for (const l of lobes) mesh.add(ball(k(l.r), (n) => {
    const p: V3 = [l.at[0] + n[0] * l.r, Math.max(-.1, l.at[1] + n[1] * l.r * 1.05), l.at[2] + n[2] * l.r], gap = Math.min(...lobes.map((o) => (o === l ? 9 : Math.hypot(p[0] - o.at[0], p[1] - o.at[1], p[2] - o.at[2]) / o.r)));
    return { p, c: tint(lerp(.45, .95, smooth(.95, 1.35, gap)) * lerp(.55, 1, smooth(0, .5, p[1])) * (.88 + .24 * noise(p[0] * 9, p[1] * 9, p[2] * 9))) };
  }));
  return mesh;
}
const k = (r: number) => (r > .4 ? 2 : 1);
/**
 * A table coral: three thin plates on a stalk, each a little lower and to one side of the last, lobed at the rim. Every plate is a close felt of
 * branchlets standing on it, leaning outward, their tips pale and those round the growing rim palest of all.
 */
function table(seed: number) {
  const rand = random(seed), mesh = new Mesh(), start = rand() * 6.283;
  tube(mesh, [[0, -.05, 0], [.02, .3, 0], [0, .7, 0]], (t) => .2 - .06 * t, 7, (t) => tint(.35 + .2 * t));
  for (let tier = 0; tier < 3; tier++) {
    const R = .56 + .06 * tier + .05 * rand(), y = .86 - tier * .24, away = start + tier * 2.25, off = [.18, .34, .4][tier], ox = Math.cos(away) * off, oz = Math.sin(away) * off, tip = (rand() - .5) * .16;
    const rim = (a: number) => R * (1 + .3 * (noise(Math.cos(a) * 1.7 + seed + tier * 5, Math.sin(a) * 1.7) - .5) + .16 * (noise(Math.cos(a) * 5 + seed, Math.sin(a) * 5 + tier) - .5));
    const at = (a: number, out: number): V3 => { const r = rim(a) * out, x = Math.cos(a) * r, z = Math.sin(a) * r; return [ox + x, y + .06 * out ** 2 + x * tip, oz + z]; };
    const around = 26, middle = mesh.vertex(at(0, 0), [0, 1, 0], tint(.3)), rings = [.5, 1].map((out) => Array.from({ length: around }, (_, j) => mesh.vertex(at(j / around * 6.2832, out), [0, 1, 0], tint(out < 1 ? .32 : .5, out < 1 ? 0 : .25))));
    for (let j = 0; j < around; j++) { const n = (j + 1) % around; mesh.triangle(middle, rings[0][n], rings[0][j]); mesh.quad(rings[0][j], rings[0][n], rings[1][n], rings[1][j]); }
    const nubs = 104;
    for (let i = 0; i < nubs; i++) {
      // (sunflower order, so they neither line up nor leave gaps)
      const out = Math.sqrt((i + .6) / nubs) * 1.02, a = i * 2.39996 + (rand() - .5) * .25, p = at(a, out), edge = smooth(.72, 1, out), away2 = a + (rand() - .5) * .7, lean = .25 + .75 * out, h = rand.between(.05, .08), w = rand.between(.046, .06);
      const top: V3 = [p[0] + Math.cos(away2) * lean * h * .9, p[1] + h * (1 - .35 * edge), p[2] + Math.sin(away2) * lean * h * .9], shade = rand.between(.86, 1.08) * (1 - .1 * tier);
      const foot = [0, 1, 2, 3].map((c) => { const b = away2 + (c + .5) * Math.PI / 2; return mesh.vertex([p[0] + Math.cos(b) * w, p[1] - .005, p[2] + Math.sin(b) * w], unit([Math.cos(b), .7, Math.sin(b)]), tint(lerp(.44, .62, edge) * shade)); });
      const peak = mesh.vertex(top, [0, 1, 0], [1.02 * shade, .98 * shade, .94 * shade, lerp(.18, .72, edge)]);
      for (let c = 0; c < 4; c++) mesh.triangle(peak, foot[(c + 1) % 4], foot[c]);
    }
  }
  return mesh;
}
/** Staghorn: a thicket of forking branches, their tips pale. */
function staghorn(seed: number) {
  const rand = random(seed), mesh = new Mesh();
  const branch = (p: V3, way: V3, length: number, r: number, forks: number) => {
    const end = add(p, way, length), mid = add(add(p, way, length * .5), [rand() - .5, .3, rand() - .5], length * .14), h0 = p[1], h1 = end[1];
    tube(mesh, [p, mid, end], (t) => r * (1 - .5 * t), 5, (t) => tint(lerp(.42, .9, clamp(lerp(h0, h1, t))), forks ? 0 : smooth(.55, 1, t) * .85), !forks);
    if (forks) for (let i = 0; i < 2 + Math.round(rand() * .7); i++) { const a = rand() * 6.283; branch(end, unit(add(way, [Math.cos(a), .25 + .3 * rand(), Math.sin(a)], .75)), length * rand.between(.62, .85), r * .72, forks - 1); }
  };
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + rand() * .5, out = .25 + .75 * Math.sqrt((i + .5) / 9); branch([Math.cos(a) * .08, -.05, Math.sin(a) * .08], unit([Math.cos(a) * out, .75, Math.sin(a) * out]), rand.between(.42, .56), .085, 1); }
  return mesh;
}
/** A soft coral: fat stalks branching into puffs of polyps. */
function soft(seed: number) {
  const rand = random(seed), mesh = new Mesh();
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + rand() * .4, d = Math.sqrt((i + .3) / 13) * .72, top: V3 = [Math.cos(a) * d, .5 + .32 * (1 - d) + .1 * rand(), Math.sin(a) * d], r = .2 + .08 * rand();
    if (i % 2) tube(mesh, curve([0, 0, 0], [0, .2, 0], [top[0] * .6, .3, top[2] * .6], top, 3), () => .06, 5, () => tint(.62, .3));
    mesh.add(ball(1, (n) => { const puff = noise(n[0] * 5 + i, n[1] * 5, n[2] * 5), q = r * (.82 + .4 * puff); return { p: [top[0] + n[0] * q, top[1] + n[1] * q * .85, top[2] + n[2] * q], c: tint(.4 + .5 * smooth(-.4, .8, n[1]) + .2 * puff, puff > .6 ? .35 : 0) }; }));
  }
  return mesh;
}
/** A sea fan: a flat net of fine branches leaning into the current. */
function fan(seed: number) {
  const rand = random(seed), mesh = new Mesh(), lean = .55;
  const place = (x: number, y: number): V3 => [x, y * .86, y * lean * .8 + .05 * Math.sin(x * 5 + seed)];
  const strip = (x0: number, y0: number, x1: number, y1: number, w: number, c: Rgba) => {
    const p = place(x0, y0), q = place(x1, y1), n = unit([0, lean, -.86]), side = unit(cross(n, unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]])));
    mesh.quad(mesh.vertex(add(p, side, w), [0, .8, .6], c), mesh.vertex(add(p, side, -w), [0, .8, .6], c), mesh.vertex(add(q, side, -w * .7), [0, .8, .6], c), mesh.vertex(add(q, side, w * .7), [0, .8, .6], c));
  };
  const grow = (x: number, y: number, a: number, length: number, w: number, deep: number) => {
    const x1 = x + Math.sin(a) * length, y1 = y + Math.cos(a) * length;
    if (Math.hypot(x1 / .95, (y1 - .5) / .62) > 1 && deep < 5) return;
    strip(x, y, x1, y1, w, tint(lerp(.5, 1, y1), deep < 2 ? .25 : 0));
    if (deep) { grow(x1, y1, a + rand.between(.25, .6), length * rand.between(.72, .92), w * .74, deep - 1); grow(x1, y1, a - rand.between(.25, .6), length * rand.between(.72, .92), w * .74, deep - 1); }
  };
  grow(0, -.02, 0, .22, .035, 6);
  return mesh;
}
/** Tube sponges: a cluster of open pipes. */
function tubes(seed: number) {
  const rand = random(seed), mesh = new Mesh();
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + rand(), d = .5 * Math.sqrt((i + .4) / 8), h = rand.between(.5, 1), r = rand.between(.11, .17), lean: V3 = [Math.cos(a) * .25, 1, Math.sin(a) * .25], p: V3 = [Math.cos(a) * d, -.04, Math.sin(a) * d], q = add(p, lean, h);
    tube(mesh, [p, add(p, lean, h * .5), q, add(q, [0, .015, 0])], (t) => r * (.8 + .25 * t), 9, (t, b) => tint(lerp(.45, .95, t) * (.85 + .3 * noise(b * 3, t * 6, i)), t > .9 ? .4 : 0));
    const ring = Array.from({ length: 9 }, (_, j) => { const b = j / 9 * 6.283; return add(q, [Math.cos(b) * r * .82, .012, Math.sin(b) * r * .82]); }), middle = mesh.vertex(add(q, [0, -.1, 0]), [0, 1, 0], tint(.12)), edge = ring.map((v) => mesh.vertex(v, [0, 1, 0], tint(.45)));
    edge.forEach((v, j) => mesh.triangle(middle, edge[(j + 1) % 9], v));
  }
  return mesh;
}
/** Two giant clams' worth of plate: a lettuce coral, thin leaves whorled round a middle. */
function lettuce(seed: number) {
  const rand = random(seed), mesh = new Mesh();
  for (let i = 0; i < 11; i++) {
    const a0 = i * 2.4 + rand(), R = .35 + .62 * (i / 11), rise = lerp(.95, .4, i / 11), steps = 7, span = 1.25, from = mesh.count, first = mesh.indices.length;
    for (let j = 0; j <= steps; j++) { const a = a0 + (j / steps - .5) * span, r = R * (1 + .07 * Math.sin(j * 2.6 + i)), y = rise * (.85 + .2 * noise(j * .9, i * 3.1)); mesh.vertex([Math.cos(a) * r * .35, 0, Math.sin(a) * r * .35], [0, 1, 0], tint(.3)); mesh.vertex([Math.cos(a) * r * .8, y * .62, Math.sin(a) * r * .8], [0, 1, 0], tint(.68)); mesh.vertex([Math.cos(a) * r, y, Math.sin(a) * r], [0, 1, 0], tint(.9, .6)); }
    for (let j = 0; j < steps; j++) for (const o of [0, 1]) mesh.quad(from + j * 3 + o, from + j * 3 + o + 1, from + j * 3 + o + 4, from + j * 3 + o + 3);
    mesh.smoothNormals(from, first);
    // (each leaf turned to face up, its triangles with it)
    if (mesh.normals[from * 3 + 4] < 0) { for (let v = from * 3; v < mesh.normals.length; v++) mesh.normals[v] *= -1; for (let t = first; t < mesh.indices.length; t += 3) [mesh.indices[t], mesh.indices[t + 1]] = [mesh.indices[t + 1], mesh.indices[t]]; }
  }
  return mesh;
}

export const CORALS = { brainA: () => brain(3), brainB: () => brain(19), lumpsA: () => lumps(7), lumpsB: () => lumps(12), tableA: () => table(5), tableB: () => table(14), stagA: () => staghorn(9), stagB: () => staghorn(27), softA: () => soft(6), fanA: () => fan(8), tubesA: () => tubes(4), lettuceA: () => lettuce(10), rockA: () => rock(41, 2), rockB: () => rock(57, 2) } as const;
export type CoralName = keyof typeof CORALS;
/** What each kind of head can be, and the colours it comes in. */
const KINDS: Record<CoralKind, { of: readonly CoralName[]; colors: readonly string[] }> = {
  brain: { of: ['brainA', 'brainB'], colors: ['#D9A441', '#B6B04A', '#C98452', '#8FA05A'] },
  boulder: { of: ['lumpsA', 'lumpsB'], colors: ['#C9925A', '#A884B8', '#8FA962', '#D4A874'] },
  table: { of: ['tableA', 'tableB', 'tableA', 'lettuceA'], colors: ['#C58A5C', '#B8716F', '#8E7FB5', '#7FA08A'] },
  branching: { of: ['stagA', 'stagB'], colors: ['#E08A4A', '#9A78C8', '#E3B04E', '#D86E7E', '#7FA7D0'] },
  soft: { of: ['softA', 'fanA', 'tubesA', 'softA'], colors: ['#D9729A', '#B06CC4', '#E8923F', '#D94F52', '#E6C04A'] },
};
/** The numbers a coral has in the pack's lists: x, y, z, how far out, how high, turn, red, green, blue. */
export const HEAD = 9;

export function corals(): LandPack {
  const pack: LandPack = { meshes: Object.fromEntries((Object.keys(CORALS) as CoralName[]).map((name) => [name, CORALS[name]().done()])), lists: {}, shades: {} };
  for (let level = 1; level <= 6; level++) {
    const lists = new Map<CoralName, number[]>();
    for (const head of coralHeads(level)) {
      const rand = random(head.seed * 31 + 7), { of, colors } = KINDS[head.kind], c = hex(rand.pick(colors)), k = rand.between(.85, 1.15), name = rand.pick(of), low = name === 'fanA' || name === 'tubesA' ? 1 : 1.12;
      lists.set(name, [...lists.get(name) ?? [], head.x, head.floor - .012, head.z, head.radius * low, head.height, rand() * 6.283, c[0] * k, c[1] * k, c[2] * k]);
    }
    for (const [name, values] of lists) pack.lists[`${level}:${name}`] = { stride: HEAD, values: Float32Array.from(values) };
  }
  return pack;
}
/** The seagrass meadows at every level: where each tuft grows (x, floor, z), its height, its own sway's phase and its turn. */
export function seagrass(): LandPack {
  return { meshes: {}, shades: {}, lists: Object.fromEntries([1, 2, 3, 4, 5, 6].map((level) => [`${level}`, { stride: 6, values: Float32Array.from(seagrassTufts(level, SEAGRASS.tufts.full).flatMap((t) => [t.x, t.floor, t.z, t.height, t.phase, t.turn])) }])) };
}
