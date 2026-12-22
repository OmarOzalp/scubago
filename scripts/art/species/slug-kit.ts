/**
 * What the sea slugs share: a mantle traced from above (its outline, how high the body stands under it, the wave of its edge), the ringed horns on the head (rhinophores),
 * and the plume of gills. The sole is at y = 0, the head toward +z.
 */
import { Vector3 } from 'three';
import { mix, smoothstep, type MeshBuilder, type RGB, type RGBA, type Skin } from './kit';
import { area } from './draw';
import { patch } from './patch';
import { limb, through, tube, v3, type P3, type Tube } from './macro-kit';

export type Mantle = {
  /** Where its front edge is (z), and how long it is. */
  front: number; long: number;
  /** Half its width along it (evenly from front to back, or at `at`), before its ends are rounded over the shares `ends`. */
  half: readonly number[]; at?: readonly number[]; ends?: readonly [number, number];
  /** How high the back stands, front to back; and the edge, with its wave (`side` +1 its left). */
  high: readonly number[]; edge: (s: number, side: number) => number;
  /** How high the edge is without its wave. */ level: number;
  /** Where between the middle (0) and the edge (1) the body slopes down into the skirt. */
  slope?: readonly [number, number];
  /** Its middle line bent sideways (x at `s`). */
  bend?: (s: number) => number;
  /** Warts and ridges: how far the skin stands out at a place (`x` from the middle line, `d` in from the edge). */
  relief?: (s: number, x: number, d: number) => number;
  cols: number; rows: number | readonly number[]; texels: readonly [number, number];
  /** Its colour at `s` along it, `x` across from the middle line and `d` in from the edge. */
  paint: (s: number, x: number, d: number, p: Vector3) => RGB | RGBA; skin: (s: number, q: number) => Skin;
};

/** The mantle: a sheet over the back, painted from above. Gives the place on it at `s` along and `q` across (-1 to 1). */
export function mantle(mesh: MeshBuilder, o: Mantle) {
  const table = through(o.half, o.at), high = through(o.high, o.high.length === o.at?.length ? o.at : undefined), [a, b] = o.ends ?? [.12, .12], [from, to] = o.slope ?? [.1, .8], bend = o.bend ?? (() => 0);
  const ends = (s: number) => Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - s / a) ** 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - (1 - s) / b) ** 2));
  const w = (s: number) => Math.max(1e-6, table(s) * ends(s));
  const rim = Array.from({ length: 61 }, (_, i) => { const s = .5 - .5 * Math.cos(Math.PI * i / 60); return [s * o.long, w(s)] as const; }), inside = area([...rim, ...rim.slice(1, -1).reverse().map(([z, x]) => [z, -x] as const)], true);
  const inner = (s: number, q: number) => Math.max(0, inside(s * o.long, q * w(s)));
  const flat = (s: number, q: number) => {
    const side = Math.sign(q) || 1, away = Math.abs(q), body = (1 - smoothstep(from, to, away)) * ends(s) ** .8;
    const wave = o.edge(s, side) * smoothstep(to * .6, 1, away) + (1 - smoothstep(to * .6, 1, away)) * o.level;
    return v3(bend(s) + q * w(s), wave + Math.max(0, high(s) - o.level) * body, o.front - s * o.long);
  };
  const place = (s: number, q: number) => {
    const p = flat(s, q); if (!o.relief) return p;
    const e = .01, along = flat(Math.min(1, s + e), q).sub(flat(Math.max(0, s - e), q)), across = flat(s, Math.min(1, q + .03)).sub(flat(s, Math.max(-1, q - .03))), n = along.cross(across).normalize(); if (n.y < 0) n.negate();
    return p.addScaledVector(n, o.relief(s, q * w(s), inner(s, q)));
  };
  const spots = typeof o.rows === 'number' ? Array.from({ length: o.rows + 1 }, (_, j) => { const f = j / (o.rows as number); return .65 * f + .35 * (.5 - .5 * Math.cos(Math.PI * f)); }) : o.rows;
  const cell = patch(mesh, { cols: o.cols, rows: spots.length - 1, texels: o.texels, spread: (v) => spots[Math.round(v * (spots.length - 1))], at: (u, v) => place(v, 2 * u - 1), outward: () => v3(0, 1, 0), skin: (_p, u, v) => o.skin(v, 2 * u - 1), paint: (u, v, p) => o.paint(v, (2 * u - 1) * w(v), inner(v, 2 * u - 1), p) });
  return { place, half: w, cell };
}

/** A rhinophore: a club on a short stalk, ringed with fine leaves, blunt at the tip. */
export function horn(mesh: MeshBuilder, o: { from: Vector3; to: Vector3; thick: number; body: RGB; ring: RGB; tip?: RGB; skin: Skin; texels: Tube['texels']; rings?: number; bow?: number; sides?: number }) {
  const mid = o.from.clone().lerp(o.to, .5).add(v3(0, 0, o.bow ?? 0)), points = [o.from, mid, o.to].map((p) => p.toArray() as unknown as P3), fat = through([.75, .72, 1, .95, .6, .02], [0, .22, .4, .62, .88, 1]);
  return limb(mesh, points, [1, 1, 1], { smooth: 7, sides: o.sides ?? 7, up: v3(0, .1, 1), texels: o.texels, skin: () => o.skin, paint: (t) => { let c = mix(o.body, o.ring, smoothstep(.28, .34, t) * smoothstep(.98, .9, t) * smoothstep(.1, .6, .5 + .5 * Math.sin(t * (o.rings ?? 90)))); if (o.tip) c = mix(c, o.tip, smoothstep(.5, .72, t)); return c; } }, (t) => fat(t) * o.thick);
}

/** One gill: a curved, tapering leaf standing out of the ring, a pale rib along its middle. */
export function plume(mesh: MeshBuilder, o: { from: Vector3; mid: Vector3; to: Vector3; wide: number; flat?: number; up: Vector3; paint: Tube['paint']; skin: Skin; texels: Tube['texels']; rings?: number }) {
  const line = (t: number) => o.from.clone().multiplyScalar((1 - t) ** 2).addScaledVector(o.mid, 2 * t * (1 - t)).addScaledVector(o.to, t * t), fat = through([.35, .85, 1, .72, .02]);
  return tube(mesh, { spine: line, wide: (t) => fat(t) * o.wide, deep: (t) => fat(t) * o.wide * (o.flat ?? .5), up: o.up, rings: o.rings ?? 4, sides: 4, paint: o.paint, skin: () => o.skin, texels: o.texels });
}
