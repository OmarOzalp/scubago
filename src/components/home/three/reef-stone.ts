import { Color } from 'three';

/**
 * Weathered reef stone, for the reef's boulders (reef-rocks.tsx) and the rocks its small life lives on (macro-homes.ts): how far a place on a
 * ball is pushed in or out, and its colour. Pitted, with pink coralline algae and olive turf over it, a yellow sponge here and there, dark in its hollows.
 */
const ROCK = new Color('#7C7765'), LIGHT = new Color('#A39C82'), HOLLOW = new Color('#3F4238'), PINK = new Color('#B07A88'), TURF = new Color('#6F7F45'), SPONGE = new Color('#C79A3E');
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Soft noise in 0..1, its lumps about a unit across; and three sizes of it at once. */
function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = smooth(0, 1, x - ix), fy = smooth(0, 1, y - iy), fz = smooth(0, 1, z - iz);
  const at = (i: number, j: number, k: number) => hash(ix + i + 57 * (iz + k), iy + j + 31 * (iz + k)), mix = (p: number, q: number, t: number) => p + (q - p) * t;
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), fx), mix(at(0, 1, 0), at(1, 1, 0), fx), fy), mix(mix(at(0, 0, 1), at(1, 0, 1), fx), mix(at(0, 1, 1), at(1, 1, 1), fx), fy), fz);
}
export const lumps = (x: number, y: number, z: number) => noise(x, y, z) * .55 + noise(x * 2.1 + 9, y * 2.1, z * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 5, z * 4.3) * .15;

/** The stone in the direction (x, y, z) of a ball's middle: how far out it reaches there (about 1), its colour written into `color`. */
export function stoneAt(x: number, y: number, z: number, seed: number, color: Color) {
  const big = lumps(x * 1.3 + seed, y * 1.3, z * 1.3), pits = lumps(x * 3.4, y * 3.4 + seed, z * 3.4);
  color.copy(ROCK).lerp(LIGHT, smooth(.4, .75, big) * .8).lerp(TURF, smooth(.1, .7, y) * smooth(.45, .62, lumps(x * 2 + 3, y * 2, z * 2 + seed)) * .75);
  color.lerp(PINK, smooth(.5, .66, lumps(x * 2.4 - seed, y * 2.4 + 7, z * 2.4)) * .7).lerp(SPONGE, smooth(.7, .76, lumps(x * 3.1, y * 3.1 - seed, z * 3.1 + 2)) * .9);
  color.lerp(HOLLOW, Math.min(.85, .8 * smooth(.52, .78, pits) + .5 * smooth(.1, -.5, y)));
  return .82 + .42 * big - .22 * smooth(.55, .8, pits);
}
