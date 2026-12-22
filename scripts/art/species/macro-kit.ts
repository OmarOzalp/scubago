/**
 * What the reef's small creatures (src/lib/macro-life.ts) are built from: bodies, legs, feelers and shells as tubes along a line, and little domes for warts,
 * tubercles and eyes, each painted on a cell of the skin like everything else (sheet.ts). Model space as for the animals: the head toward +z, y up, +x its left;
 * one unit is about the length of the whole design.
 */
import { Vector3 } from 'three';
import { clamp, smoothstep, TAU, type MeshBuilder, type RGB, type RGBA, type Skin } from './kit';
import type { Cell } from './sheet';
import type { BoneSpec } from './export';

export type P3 = readonly [number, number, number];
export type MacroDesign = { mesh: MeshBuilder; bones: BoneSpec[] };
export const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** A smooth line through values given at places along it (0 to 1, spread evenly unless `at` says where): Catmull–Rom, clamped at its ends. */
export function through(values: readonly number[], at?: readonly number[]) {
  const n = values.length, xs = at ?? values.map((_, i) => i / (n - 1));
  return (t: number) => {
    let i = 0;
    while (i < n - 2 && t > xs[i + 1]) i++;
    const f = clamp((t - xs[i]) / (xs[i + 1] - xs[i])), get = (k: number) => values[clamp(k, 0, n - 1)], p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3);
  };
}
/** The same through places in space. */
export function route(points: readonly P3[], at?: readonly number[]) {
  const [x, y, z] = [0, 1, 2].map((k) => through(points.map((p) => p[k]), at));
  return (t: number) => new Vector3(x(t), y(t), z(t));
}
/** Straight from point to point (a leg's joints), its bends rounded only by the rings either side of them. */
export function joints(points: readonly P3[]) {
  const p = points.map((q) => new Vector3(...q)), run = [0];
  for (let i = 1; i < p.length; i++) run.push(run[i - 1] + p[i].distanceTo(p[i - 1]));
  const total = run[run.length - 1];
  const line = (t: number) => { const d = clamp(t) * total; let i = 0; while (i < p.length - 2 && d > run[i + 1]) i++; return p[i].clone().lerp(p[i + 1], (d - run[i]) / Math.max(1e-9, run[i + 1] - run[i])); };
  return Object.assign(line, { bends: run.map((r) => r / total) });
}

export type Tube = {
  /** Its middle line, 0 to 1. */
  spine: (t: number) => Vector3;
  /** Half its width and half its height at `t` (one number: round). */
  wide: (t: number) => number; deep?: (t: number) => number;
  /** Which way its top is (it may turn along the line). */
  up?: Vector3 | ((t: number) => Vector3);
  /** Rings along it (their places, or how many) and corners round it. */
  rings: number | readonly number[]; sides: number;
  /** Its colour at `t` along it and `a` round it (0 its top, .25 its left, .5 underneath, .75 its right). */
  paint: (t: number, a: number, p: Vector3) => RGB | RGBA;
  skin: (t: number, p: Vector3) => Skin;
  /** Texels round it and along it, or the cell of a twin. */
  texels: readonly [number, number] | Cell;
  /** Left and right painted alike: the picture holds one side. */
  mirrored?: boolean;
  /** Pushes a corner out (1: not at all). */
  swell?: (t: number, a: number) => number;
};

/** A tube, closed to a point wherever its width is nothing at an end. */
export function tube(mesh: MeshBuilder, o: Tube): Cell {
  const deep = o.deep ?? o.wide, up = o.up === undefined ? v3(0, 1, 0) : o.up, upAt = typeof up === 'function' ? up : () => up;
  const at = (t: number, a: number) => {
    const e = 1e-3, c = o.spine(t), along = o.spine(Math.min(1, t + e)).sub(o.spine(Math.max(0, t - e))).normalize(), side = upAt(t).clone().cross(along).normalize(), top = along.clone().cross(side).normalize(), s = o.swell?.(t, a) ?? 1;
    return c.addScaledVector(top, Math.cos(a * TAU) * deep(t) * s).addScaledVector(side, Math.sin(a * TAU) * o.wide(t) * s);
  };
  const half = (u: number) => (o.mirrored ? u / 2 : u);
  const cell = 'paint' in o.texels ? o.texels : mesh.sheet.cell(0, 0, (u, v) => o.paint(v, half(u), at(v, half(u))), o.texels);
  const places = typeof o.rings === 'number' ? Array.from({ length: o.rings + 1 }, (_, i) => i / (o.rings as number)) : o.rings;
  mesh.begin();
  const rows = places.map((t) => Array.from({ length: o.sides + 1 }, (_, k) => { const a = k / o.sides, p = at(t, a === 1 ? 0 : a); return mesh.vertex(p, [1, 1, 1], o.skin(t, p), undefined, [cell, o.mirrored ? 1 - Math.abs(1 - 2 * a) : a, t]); }));
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < o.sides; k++) {
    const [a, b, c, d] = [rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j + 1][k]];
    if (mesh.point(a).distanceTo(mesh.point(b)) > 1e-6) mesh.tri(a, b, c);
    if (mesh.point(c).distanceTo(mesh.point(d)) > 1e-6) mesh.tri(a, c, d);
  }
  mesh.end({ closed: false, outward: (i) => { const row = Math.floor((i - rows[0][0]) / (o.sides + 1)); return mesh.point(i).sub(o.spine(places[row])).add(v3(1e-9, 1e-9, 1e-9)); } });
  // (the seam's two edges share their light)
  for (const row of rows) join(mesh, row[0], row[o.sides]);
  for (const row of [rows[0], rows[rows.length - 1]]) if (mesh.point(row[0]).distanceTo(mesh.point(row[o.sides >> 1])) < 1e-6) join(mesh, ...row);
  return cell;
}
/** Corners at one place share one normal. */
export function join(mesh: MeshBuilder, ...ids: number[]) {
  const n = new Vector3();
  for (const i of ids) n.add(v3(mesh.normals[i * 3], mesh.normals[i * 3 + 1], mesh.normals[i * 3 + 2]));
  if (n.lengthSq() < 1e-12) return;
  n.normalize();
  for (const i of ids) mesh.normals.splice(i * 3, 3, n.x, n.y, n.z);
}

/** A leg or a feeler through its joints: thick to thin, a ring close either side of each bend. `radius` at each joint (or `girth` along it all). */
export function limb(mesh: MeshBuilder, points: readonly P3[], radius: readonly number[], o: { sides?: number; paint: Tube['paint']; skin: Tube['skin']; texels: Tube['texels']; up?: Tube['up']; flat?: number; /** A smooth curve through them instead, of so many rings (or rings at these places). */ smooth?: number | readonly number[] }, girth?: (t: number) => number) {
  const line = o.smooth ? route(points) : joints(points), bends = o.smooth ? undefined : (line as ReturnType<typeof joints>).bends, thick = through(radius, bends);
  const linear = (t: number) => { if (girth) return girth(t); if (!bends) return Math.max(0, thick(t)); let i = 0; while (i < bends.length - 2 && t > bends[i + 1]) i++; return radius[i] + (radius[i + 1] - radius[i]) * clamp((t - bends[i]) / (bends[i + 1] - bends[i])); };
  const wide = (t: number) => Math.max(1e-7, linear(t));
  return tube(mesh, { spine: line, wide, deep: (t) => wide(t) * (o.flat ?? 1), up: o.up, rings: o.smooth ?? bends!, sides: o.sides ?? 5, paint: o.paint, skin: o.skin, texels: o.texels });
}

/**
 * A little dome at `center`, facing `out`: a wart, a tubercle, an eye. Its picture is seen from above (x and y from -1 to 1, y toward `lean`, or up), its skirt
 * sinks a little into what it stands on.
 */
export function knob(mesh: MeshBuilder, o: { center: Vector3; out: Vector3; radius: number; height?: number; round?: number; rows?: number; skin: Skin; cell?: Cell; texels?: number; paint?: (x: number, y: number, r: number) => RGB | RGBA; lean?: Vector3; wide?: number; full?: number }): Cell {
  const { center, radius, height = 1, round = 7, rows = 2, wide = 1, full = .5 } = o, n = o.out.clone().normalize(), hint = o.lean ?? v3(0, 1, 0);
  const up = hint.clone().addScaledVector(n, -hint.dot(n)); if (up.lengthSq() < 1e-6) up.set(0, 0, 1).addScaledVector(n, -n.z); up.normalize();
  const side = up.clone().cross(n).normalize(), size = o.texels ?? 20, cell = o.cell ?? mesh.sheet.cell(0, 0, (u, v) => o.paint!(u * 2 - 1, 1 - v * 2, Math.hypot(u * 2 - 1, 1 - v * 2)), [size, size]);
  mesh.begin();
  const top = mesh.vertex(center.clone().addScaledVector(n, radius * height), [1, 1, 1], o.skin, n, [cell, .5, .5]);
  let inner: number[] | null = null;
  for (let j = 1; j <= rows; j++) {
    const phi = Math.PI * full * j / rows, reach = Math.sin(Math.min(phi, Math.PI * .92)), shown = Math.min(1, j / rows);
    const ring: number[] = Array.from({ length: round }, (_, k) => {
      const x = Math.cos(TAU * k / round), y = Math.sin(TAU * k / round), dir = side.clone().multiplyScalar(x * wide).addScaledVector(up, y);
      return mesh.vertex(center.clone().addScaledVector(n, radius * height * Math.cos(phi)).addScaledVector(dir, radius * reach), [1, 1, 1], o.skin,
        dir.clone().normalize().multiplyScalar(Math.sin(phi) * height).addScaledVector(n, Math.cos(phi) + .12).normalize(), [cell, .5 + .5 * x * shown, .5 - .5 * y * shown]);
    });
    for (let k = 0; k < round; k++) { const next = (k + 1) % round; if (!inner) mesh.tri(top, ring[k], ring[next]); else mesh.quad(inner[k], ring[k], ring[next], inner[next]); }
    inner = ring;
  }
  mesh.end({ closed: false, normals: false, outward: () => n });
  return cell;
}

/** A blunt end's profile: 0 at either end, full `by` along from it (round, as a sausage's). */
export const blunted = (t: number, by: number, end = by) => Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - t / by) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - (1 - t) / end) ** 2));
/** How far round from the top `a` is: 0 on top, 1 underneath, either side. */
export const down = (a: number) => 1 - Math.abs(1 - 2 * a);
/** Weights between two bones by `t` from `from` to `to`. */
export const between = (a: string, b: string, t: number, from = 0, to = 1): Skin => { const f = smoothstep(from, to, t); return f <= 0 ? { [a]: 1 } : f >= 1 ? { [b]: 1 } : { [a]: 1 - f, [b]: f }; };
export const bone = (name: string, parent: string | null, x: number, y: number, z: number): BoneSpec => ({ name, parent, position: v3(x, y, z) });

/**
 * A thin sheet drawn in the side view: a fin or a fringe whose edge is painted, not modelled (what `shape` leaves out is clear). `box` is what the sheet covers in the
 * photograph's own numbers (left, top, right, bottom), `place` where a point of it lies on the model.
 */
export function cutout(mesh: MeshBuilder, o: { box: readonly [number, number, number, number]; place: (x: number, y: number) => Vector3; cols: number; rows: number; texels: readonly [number, number] | Cell; paint?: (x: number, y: number) => RGB | RGBA; skin: (x: number, y: number) => Skin }): Cell {
  const [x0, y0, x1, y1] = o.box, at = (u: number, v: number): [number, number] => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v];
  const cell = 'paint' in o.texels ? o.texels : mesh.sheet.cell(0, 0, (u, v) => o.paint!(...at(u, v)), o.texels);
  mesh.begin();
  const ids = Array.from({ length: o.rows + 1 }, (_, j) => Array.from({ length: o.cols + 1 }, (_, i) => { const u = i / o.cols, v = j / o.rows, q = at(u, v); return mesh.vertex(o.place(...q), [1, 1, 1], o.skin(...q), undefined, [cell, u, v]); }));
  for (let j = 0; j < o.rows; j++) for (let i = 0; i < o.cols; i++) mesh.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
  mesh.end({ closed: false });
  return cell;
}

/** A fringe along a line: a ribbon standing `reach` out from it toward `out`, its teeth or hairs painted (`paint` at `t` along it and `h` out from the line, 0 to 1). */
export function fringe(mesh: MeshBuilder, o: { spine: (t: number) => Vector3; out: (t: number) => Vector3; from?: (t: number) => number; reach: (t: number) => number; cols: number | readonly number[]; paint?: (t: number, h: number) => RGB | RGBA; skin: (t: number) => Skin; texels: readonly [number, number] | Cell }): Cell {
  const cell = 'paint' in o.texels ? o.texels : mesh.sheet.cell(0, 0, (u, v) => o.paint!(u, 1 - v), o.texels), places = typeof o.cols === 'number' ? Array.from({ length: o.cols + 1 }, (_, i) => i / (o.cols as number)) : o.cols;
  mesh.begin();
  const rows = [0, 1].map((h) => places.map((t) => mesh.vertex(o.spine(t).addScaledVector(o.out(t), (o.from?.(t) ?? 0) + o.reach(t) * h), [1, 1, 1], o.skin(t), undefined, [cell, t, 1 - h])));
  for (let i = 0; i < places.length - 1; i++) mesh.quad(rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]);
  mesh.end({ closed: false });
  return cell;
}
/** Teeth along a fringe: how far inside one a point is (`count` of them, each leaning `lean` of its place forward, some taller than others). */
export const teeth = (t: number, h: number, count: number, lean = .3, wide = .42) => { const k = t * count - lean * h, i = Math.floor(k), tall = .62 + .38 * Math.abs(Math.sin(i * 5.7 + 1)); return wide * (1 - h / tall) - Math.abs(k - i - .5); };
/** Long fine hairs along a fringe: how far inside one a point is (in shares of the place between two); each its own length and lean, bending over as it rises. */
export const hairs = (t: number, h: number, count: number, seed = 0, wide = .2, lean = 1.4) => {
  let best = -1;
  for (let i = Math.floor(t * count) - 3; i <= t * count + 3; i++) { const n = Math.abs(Math.sin(i * 12.9 + seed) * 43758.5) % 1, m = Math.abs(Math.sin(i * 78.2 + seed) * 9631.7) % 1, tall = .45 + .55 * n; if (h > tall) continue; best = Math.max(best, wide * (1 - .75 * h / tall) - Math.abs(t * count - i - .5 - (m - .5) * 2 * lean * h * (.4 + h))); }
  return best;
};
