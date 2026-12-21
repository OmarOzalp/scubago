import type { LandMesh } from '../../../src/lib/land-pack';

/** What the islands are made with, offline (npm run build:land): numbers that look random and never change, noise, and meshes to add to. */

export type V3 = readonly [number, number, number];
export type Rgba = readonly [number, number, number, number];
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Numbers from 0 to 1 that look random and are the same every time. */
export function random(start: number) {
  let s = start | 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, { between: (a: number, b: number) => a + (b - a) * next(), pick: <T>(all: readonly T[]) => all[Math.floor(next() * all.length)] });
}
export type Random = ReturnType<typeof random>;

const cell = (x: number, y: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** Smooth noise in 0..1, its features about one unit across. */
export function noise(x: number, y: number, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k);
  const a = lerp(lerp(cell(i, j, k), cell(i + 1, j, k), u), lerp(cell(i, j + 1, k), cell(i + 1, j + 1, k), u), v);
  return z === 0 ? a : lerp(a, lerp(lerp(cell(i, j, k + 1), cell(i + 1, j, k + 1), u), lerp(cell(i, j + 1, k + 1), cell(i + 1, j + 1, k + 1), u), v), w);
}
/** Several sizes of it laid over each other, 0..1 about .5. */
export function fbm(x: number, y: number, z = 0, octaves = 4) {
  let sum = 0, size = .5, total = 0;
  for (let o = 0; o < octaves; o++) { sum += size * noise(x, y, z); total += size; size *= .5; x = x * 2.03 + 17.1; y = y * 2.03 - 9.4; z = z === 0 ? 0 : z * 2.03 + 5.7; }
  return sum / total;
}
/** Folded noise: sharp ridges, 0..1. */
export function ridges(x: number, y: number, z = 0, octaves = 4) {
  let sum = 0, size = .5, total = 0;
  for (let o = 0; o < octaves; o++) { sum += size * (1 - Math.abs(2 * noise(x, y, z) - 1)); total += size; size *= .5; x = x * 2.1 + 3.7; y = y * 2.1 + 11.3; z = z === 0 ? 0 : z * 2.1 - 4.1; }
  return sum / total;
}

/** A mesh being made: corners with their normal and colour (0..1 each), triangles between them. */
export class Mesh {
  positions: number[] = []; normals: number[] = []; colors: number[] = []; indices: number[] = [];
  get count() { return this.positions.length / 3; }
  vertex(p: V3, n: V3, c: Rgba) { this.positions.push(...p); this.normals.push(...n); this.colors.push(...c); return this.count - 1; }
  triangle(a: number, b: number, c: number) { this.indices.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.indices.push(a, b, c, a, c, d); }
  at(i: number): V3 { return [this.positions[i * 3], this.positions[i * 3 + 1], this.positions[i * 3 + 2]]; }
  /** A flat face with corners of its own. */
  face(points: readonly V3[], c: Rgba, out?: V3) {
    let n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    let order = points;
    if (out && dot(n, out) < 0) { n = [-n[0], -n[1], -n[2]]; order = [...points].reverse(); }
    const from = order.map((p) => this.vertex(p, n, c));
    for (let i = 1; i < from.length - 1; i++) this.triangle(from[0], from[i], from[i + 1]);
  }
  /** Another mesh's triangles, each corner moved by `place` (normals too, by the same turn). */
  add(other: Mesh, place: (p: V3) => V3 = (p) => p, turn: (n: V3) => V3 = (n) => n, tint: (c: Rgba) => Rgba = (c) => c) {
    const from = this.count;
    for (let i = 0; i < other.count; i++) {
      this.vertex(place(other.at(i)), unit(turn([other.normals[i * 3], other.normals[i * 3 + 1], other.normals[i * 3 + 2]])), tint(other.colors.slice(i * 4, i * 4 + 4) as unknown as Rgba));
    }
    for (const i of other.indices) this.indices.push(from + i);
    return this;
  }
  /** Normals worked out from the triangles round each corner (from corner `from` on). */
  smoothNormals(from = 0, first = 0) {
    for (let i = from * 3; i < this.normals.length; i++) this.normals[i] = 0;
    for (let t = first; t < this.indices.length; t += 3) {
      const [a, b, c] = [this.indices[t], this.indices[t + 1], this.indices[t + 2]], n = cross(sub(this.at(b), this.at(a)), sub(this.at(c), this.at(a)));
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) this.normals[i * 3 + k] += n[k];
    }
    for (let i = from; i < this.count; i++) { const n = unit([this.normals[i * 3], this.normals[i * 3 + 1], this.normals[i * 3 + 2]]); for (let k = 0; k < 3; k++) this.normals[i * 3 + k] = n[k]; }
    return this;
  }
  done(): LandMesh {
    return {
      position: Float32Array.from(this.positions), normal: Int8Array.from(this.normals, (v) => Math.round(clamp(v, -1, 1) * 127)),
      color: Uint8Array.from(this.colors, (v) => Math.round(clamp(v) * 255)), index: Uint16Array.from(this.indices),
    };
  }
}

/** `points` round a ball (a sphere cut from an icosahedron, each face split `detail` times over), as a mesh: `at` places and paints each. */
export function ball(detail: number, at: (n: V3) => { p: V3; c: Rgba }) {
  const t = (1 + Math.sqrt(5)) / 2, corners: V3[] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => unit(v as unknown as V3));
  let faces: number[][] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const middles = new Map<string, number>();
  const middle = (a: number, b: number) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!middles.has(key)) { corners.push(unit(add(corners[a], corners[b]))); middles.set(key, corners.length - 1); }
    return middles.get(key)!;
  };
  for (let d = 0; d < detail; d++) faces = faces.flatMap(([a, b, c]) => { const x = middle(a, b), y = middle(b, c), z = middle(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  const mesh = new Mesh();
  for (const n of corners) { const { p, c } = at(n); mesh.vertex(p, n, c); }
  for (const [a, b, c] of faces) mesh.triangle(a, b, c);
  return mesh.smoothNormals();
}

/** A tube along points, its radius at each, `sides` round; `paint` colours it by how far along (0..1) and round it is. */
export function tube(mesh: Mesh, path: readonly V3[], radius: (t: number) => number, sides: number, paint: (t: number, a: number) => Rgba, cap = false) {
  const rings: number[][] = [];
  let side: V3 = [1, 0, 0];
  path.forEach((p, i) => {
    const along = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), t = i / (path.length - 1);
    side = unit(sub(side, [along[0] * dot(side, along), along[1] * dot(side, along), along[2] * dot(side, along)]));
    if (!Number.isFinite(side[0]) || Math.hypot(...side) < .5) side = unit(cross(along, [0, 0, 1]));
    const up = cross(along, side), r = radius(t);
    rings.push(Array.from({ length: sides }, (_, k) => {
      const a = k / sides * Math.PI * 2, n: V3 = add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], up, Math.sin(a));
      return mesh.vertex(add(p, n, r), n, paint(t, a));
    }));
  });
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) mesh.quad(rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]);
  if (cap) {
    const end = path[path.length - 1], n = unit(sub(end, path[path.length - 2])), c = mesh.vertex(end, n, paint(1, 0)), last = rings[rings.length - 1].map((v) => mesh.vertex(mesh.at(v), n, paint(1, 0)));
    for (let k = 0; k < sides; k++) mesh.triangle(c, last[k], last[(k + 1) % sides]);
  }
}
/** Points along a cubic curve. */
export const curve = (p0: V3, p1: V3, p2: V3, p3: V3, segments: number): V3[] => Array.from({ length: segments + 1 }, (_, i) => {
  const t = i / segments, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [0, 1, 2].map((k) => w[0] * p0[k] + w[1] * p1[k] + w[2] * p2[k] + w[3] * p3[k]) as unknown as V3;
});
/** A colour from its sRGB hex, as linear light. */
export const hex = (value: string, a = 1): Rgba => { const c = [1, 3, 5].map((i) => { const v = parseInt(value.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return [c[0], c[1], c[2], a]; };
