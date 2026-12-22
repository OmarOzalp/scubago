import { outlinePoints, shoreDistance, type IslandShape } from '../../../src/lib/island-outline';
import type { LandPack } from '../../../src/lib/land-pack';
import { lightAt, type Blockers } from './light';
import { add, clamp, hex, lerp, Mesh, random, unit, type Random, type Rgba, type V3 } from './kit';
import { PLANTS, rock, type PlantName } from './plants';

/**
 * An island put together: its ground from a height and a paint for every point, what is built on it, what grows on it, and the light on all
 * of them, as the pack a phone reads.
 */

/** The sea's calm surface (OCEAN.surfaceLevel). */
export const SEA = -.18;

/** The island's outline lying flat, `inside(x, z)` how far in from the shore a point is (below 0 out at sea). */
export function shoreOf(shape: IslandShape, scale = 1, at: readonly [number, number] = [0, 0]) {
  const polygon = new Float32Array(outlinePoints(16, shape).flatMap(([x, y]) => [at[0] + x * scale, at[1] - y * scale]));
  const points = Array.from({ length: polygon.length / 2 }, (_, i) => [polygon[i * 2], polygon[i * 2 + 1]] as const);
  return { points, inside: (x: number, z: number) => -shoreDistance([polygon], x, z) };
}

/**
 * The ground over a box, its corners `step` apart: `height(x, z)`, and `paint`, how much of each place is grass, bare rock and dark soil (the rest
 * is sand) and, last, how solid it is: 0 where it has run out under the sea, where nothing is drawn.
 */
export function terrain(box: readonly [number, number, number, number], step: number, height: (x: number, z: number) => number, paint: (x: number, y: number, z: number, slope: number) => Rgba) {
  const mesh = new Mesh(), cols = Math.ceil((box[2] - box[0]) / step), rows = Math.ceil((box[3] - box[1]) / step), e = step * .5;
  const at = new Map<number, number>(), fade = (i: number, j: number) => { const v = vertex(i, j); return mesh.colors[v * 4 + 3]; };
  const vertex = (i: number, j: number) => {
    const key = j * 10000 + i, had = at.get(key);
    if (had !== undefined) return had;
    const x = box[0] + i * step, z = box[1] + j * step, y = height(x, z);
    const n = unit([(height(x - e, z) - height(x + e, z)) / (2 * e), 1, (height(x, z - e) - height(x, z + e)) / (2 * e)]);
    const v = mesh.vertex([x, y, z], n, paint(x, y, z, 1 - n[1]));
    at.set(key, v);
    return v;
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    if (fade(i, j) + fade(i + 1, j) + fade(i, j + 1) + fade(i + 1, j + 1) <= 0) continue;
    const [a, b, c, d] = [vertex(i, j), vertex(i, j + 1), vertex(i + 1, j + 1), vertex(i + 1, j)];
    // (each square split along the diagonal that bends least, so slopes have no teeth)
    if (Math.abs(mesh.at(a)[1] - mesh.at(c)[1]) < Math.abs(mesh.at(b)[1] - mesh.at(d)[1])) { mesh.triangle(a, b, c); mesh.triangle(a, c, d); } else { mesh.triangle(a, b, d); mesh.triangle(b, c, d); }
  }
  return tidy(mesh);
}
/** The same mesh without corners no triangle uses, the rest in the order they are first drawn. */
function tidy(mesh: Mesh) {
  const out = new Mesh(), moved = new Map<number, number>();
  for (const i of mesh.indices) {
    if (!moved.has(i)) moved.set(i, out.vertex(mesh.at(i), mesh.normals.slice(i * 3, i * 3 + 3) as unknown as V3, mesh.colors.slice(i * 4, i * 4 + 4) as unknown as Rgba));
    out.indices.push(moved.get(i)!);
  }
  return out;
}

/** One plant set down: where its foot is, how big, turned how far, and its colour (linear). */
export type Planted = { plant: PlantName; at: V3; size: number; turn: number; color: readonly [number, number, number] };
/** The numbers a planted thing has in a pack's list: x, y, z, size, turn, red, green, blue. */
export const PLANTED = 8;

const templates = new Map<PlantName, Mesh>();
export const templateOf = (name: PlantName) => { let mesh = templates.get(name); if (!mesh) templates.set(name, mesh = PLANTS[name]()); return mesh; };

/** Greens to plant with, linear. */
export const GREENS = {
  broad: ['#58A63A', '#79BC42', '#469747'], pale: ['#9CC54A', '#B2CF58'], oak: ['#3F8F54', '#4C9A62', '#37805A'], palm: ['#6BA83E', '#7FB548', '#589A3E'],
  shrub: ['#7FB65A', '#94BE78', '#5FA24B'], grass: ['#B4C465', '#97B552'], cypress: ['#3C6E46', '#467B4E', '#33603F'], scrub: ['#6E8B4A', '#5D7D44', '#87994F'],
  straw: ['#D9BE68', '#C9AA55', '#E3CD80'], mangrove: ['#4E9A3C', '#63AA42', '#3F8A3F', '#7DB548'], grey: ['#A9B28A', '#8FA07A'],
} as const;
/** Sets plants down on an island's ground: each a little different in colour, turned any way unless it is told. */
export function planter(ground: (x: number, z: number) => number, rand: Random) {
  const plants: Planted[] = [];
  const put = (plant: PlantName, x: number, z: number, size: number, colors: readonly string[], turn = rand() * 6.283, sink = .01) => {
    const c = hex(rand.pick(colors)), k = rand.between(.86, 1.16), warm = rand.between(-.06, .06);
    plants.push({ plant, at: [x, ground(x, z) - sink * size * 2, z], size, turn, color: [c[0] * k * (1 + warm), c[1] * k, c[2] * k * (1 - warm)] });
  };
  return { plants, put };
}
/** A stone set into the ground, `size` across, its top `flat` as high as it is wide, painted as the ground's own rock. */
export function stone(ground: Mesh, height: (x: number, z: number) => number, rand: Random, x: number, z: number, size: number, flat = 1, sunk = .25, y = height(x, z)) {
  const turn = rand() * 6.283, c = Math.cos(turn), s = Math.sin(turn);
  ground.add(rock(Math.floor(rand() * 1e4), size > .1 ? 2 : 1), (p) => { const X = p[0] * size, Z = p[2] * size * .82; return [x + X * c + Z * s, y + (p[1] + .3 - sunk) * size * flat, z - X * s + Z * c]; }, (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c], () => [0, 1, 0, 1]);
}

/** Points over the island no nearer to each other than `apart(x, z)`, where `keep(x, z)` says so. */
export function scatter(box: readonly [number, number, number, number], tries: number, seed: number, apart: (x: number, z: number) => number, keep: (x: number, z: number) => boolean, taken: { x: number; z: number; r: number }[] = []) {
  const rand = random(seed), found: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < tries; i++) {
    const x = rand.between(box[0], box[2]), z = rand.between(box[1], box[3]);
    if (!keep(x, z)) continue;
    const r = apart(x, z);
    if ([...taken, ...found].some((p) => Math.hypot(p.x - x, p.z - z) < (r + p.r) / 2)) continue;
    found.push({ x, z, r });
  }
  return found;
}

function trianglesOf(mesh: Mesh, into: Blockers, place: (p: V3) => V3 = (p) => p) {
  const moved = Array.from({ length: mesh.count }, (_, i) => place(mesh.at(i)));
  for (const i of mesh.indices) into.push(...moved[i]);
}
/** The highest point of a mesh, and the way it faces there, seen straight down over an area of `columns` by `rows` texels; null where there is none. */
function fromAbove(mesh: Mesh, area: readonly [number, number, number, number], columns: number, rows: number) {
  const height = new Float32Array(columns * rows).fill(-1e9), normals = new Array<V3 | null>(columns * rows).fill(null);
  const X = (x: number) => (x - area[0]) / area[2] * columns, Z = (z: number) => (z - area[1]) / area[3] * rows;
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const v = [0, 1, 2].map((k) => mesh.indices[t + k]), p = v.map((i) => mesh.at(i)), px = p.map((q) => X(q[0])), pz = p.map((q) => Z(q[2])), size = (px[1] - px[0]) * (pz[2] - pz[0]) - (px[2] - px[0]) * (pz[1] - pz[0]);
    if (Math.abs(size) < 1e-9) continue;
    for (let j = Math.max(0, Math.floor(Math.min(...pz))); j <= Math.min(rows - 1, Math.ceil(Math.max(...pz))); j++) for (let i = Math.max(0, Math.floor(Math.min(...px))); i <= Math.min(columns - 1, Math.ceil(Math.max(...px))); i++) {
      const cx = i + .5, cz = j + .5, a = ((px[1] - cx) * (pz[2] - cz) - (px[2] - cx) * (pz[1] - cz)) / size, b = ((px[2] - cx) * (pz[0] - cz) - (px[0] - cx) * (pz[2] - cz)) / size, c = 1 - a - b;
      if (a < -.001 || b < -.001 || c < -.001) continue;
      const y = a * p[0][1] + b * p[1][1] + c * p[2][1], at = j * columns + i;
      if (y <= height[at]) continue;
      height[at] = y;
      normals[at] = unit([0, 1, 2].map((k) => a * mesh.normals[v[0] * 3 + k] + b * mesh.normals[v[1] * 3 + k] + c * mesh.normals[v[2] * 3 + k]) as unknown as V3);
    }
  }
  return { height, normals };
}

/** What an island is made of, before its light: its ground (rocks included), what is built, by name (each a mesh of its own, so it can move or come with a level), and what grows. */
export type IslandParts = {
  ground: Mesh; built: Record<string, Mesh>; plants: Planted[];
  /** Built pieces that throw no shadow on the land and take none (a boat out on the water). */
  afloat?: readonly string[];
  /** Texels a unit of the shade map. */
  fine?: number;
};

/** Several packs as one. */
export const together = (...packs: LandPack[]): LandPack => ({ meshes: Object.assign({}, ...packs.map((p) => p.meshes)), lists: Object.assign({}, ...packs.map((p) => p.lists)), shades: Object.assign({}, ...packs.map((p) => p.shades)) });
/** The island as a pack: the light worked out on everything, then its meshes, its plants (a list for each kind) and the shade on its ground. */
export function packIsland(parts: IslandParts, name = 'land'): LandPack {
  const { ground, built, plants, afloat = [], fine = 92 } = parts, blockers: Blockers = [], pack: LandPack = { meshes: {}, lists: {}, shades: {} };
  trianglesOf(ground, blockers);
  for (const [key, mesh] of Object.entries(built)) if (!afloat.includes(key)) trianglesOf(mesh, blockers);
  for (const p of plants) { const c = Math.cos(p.turn) * p.size, s = Math.sin(p.turn) * p.size; trianglesOf(templateOf(p.plant), blockers, (v) => [p.at[0] + v[0] * c + v[2] * s, p.at[1] + v[1] * p.size, p.at[2] - v[0] * s + v[2] * c]); }
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < ground.count; i++) { const [x, , z] = ground.at(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const area = [x0, z0, x1 - x0, z1 - z0] as const, reach = Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)) + .6, columns = Math.round(area[2] * fine), rows = Math.round(area[3] * fine);
  // The ground's: a texel each, where there is ground.
  const above = fromAbove(ground, area, columns, rows), texels: number[] = [], points: V3[] = [], normals: V3[] = [];
  above.normals.forEach((n, i) => { if (!n) return; texels.push(i); points.push([area[0] + (i % columns + .5) / columns * area[2], above.height[i], area[1] + (Math.floor(i / columns) + .5) / rows * area[3]]); normals.push(n); });
  const light = lightAt(blockers, points, normals, reach), data = new Uint8Array(columns * rows * 2).fill(255);
  // (in 24 steps of sun and 20 of sky: finer than an eye tells under the grain of the ground, and a third of the size)
  texels.forEach((texel, i) => { data[texel * 2] = Math.round(Math.round(light.sun[i] * 24) / 24 * 255); data[texel * 2 + 1] = Math.round(Math.round(clamp(light.sky[i] * 1.12) * 20) / 20 * 255); });
  pack.shades[name] = { columns, rows, area: [...area], data };
  pack.meshes[name] = ground.done();
  // What is built: the sky's share worked into its colours, the sun's in their alpha.
  for (const [key, mesh] of Object.entries(built)) {
    const at = Array.from({ length: mesh.count }, (_, i) => mesh.at(i)), facing = at.map((_, i) => mesh.normals.slice(i * 3, i * 3 + 3) as unknown as V3);
    if (!afloat.includes(key)) { const l = lightAt(blockers, at, facing, reach, { suns: 10, skies: 40 }); at.forEach((_, i) => { const k = lerp(.42, 1, clamp(l.sky[i] * 1.15)); for (let c = 0; c < 3; c++) mesh.colors[i * 4 + c] *= k; mesh.colors[i * 4 + 3] = l.sun[i]; }); }
    pack.meshes[key] = mesh.done();
  }
  // What grows: each one's colour dimmed by how much light its crown gets.
  const crowns = plants.flatMap((p) => Array.from({ length: 7 }, (_, k): V3 => { const a = k * 1.047, r = k === 6 ? 0 : .3 * p.size; return [p.at[0] + Math.cos(a) * r, p.at[1] + p.size * (k === 6 ? 1.12 : .98), p.at[2] + Math.sin(a) * r]; }));
  const crownLight = lightAt(blockers, crowns, crowns.map(() => [0, 1, 0] as V3), reach, { suns: 6, skies: 32 }), lists = new Map<PlantName, number[]>();
  plants.forEach((p, i) => {
    let k = 0;
    for (let c = 0; c < 7; c++) k += (.5 * crownLight.sun[i * 7 + c] + .5 * crownLight.sky[i * 7 + c]) / 7;
    k = lerp(.5, 1.06, k);
    lists.set(p.plant, [...lists.get(p.plant) ?? [], ...p.at, p.size, p.turn, p.color[0] * k, p.color[1] * k, p.color[2] * k]);
  });
  for (const [plant, values] of lists) pack.lists[`${name}:${plant}`] = { stride: PLANTED, values: Float32Array.from(values) };
  return pack;
}
export { add };
