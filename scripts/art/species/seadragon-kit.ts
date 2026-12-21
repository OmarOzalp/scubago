/** What the two seadragons share: leaves painted, stalk and all, on small sheets clear round them, each moving with the body where it grows. */
import { Vector3 } from 'three';
import { mix, smoothstep, type RGB, type RGBA, type Skin } from './kit';
import { any, area, lumps, stroke, type Shape, type XY } from './draw';
import type { FishContext } from './fish';
import { patch } from './patch';
import type { Cell } from './sheet';

/** One kind of leaf, drawn in a frame from its root (x = 0, y = 0) up to y = 1, x from -.5 to .5: its stalks and its blades. */
export type Leaf = { stalks: Shape; blades: Shape; texels: readonly [number, number] };
export const leaf = (stalks: readonly (readonly [points: readonly XY[], wide: number])[], blades: readonly (readonly XY[])[], texels: readonly [number, number] = [56, 90]): Leaf =>
  ({ stalks: any(...stalks.map(([points, wide]) => stroke(points, (t) => wide * (1 - .45 * t)))), blades: blades.length ? any(...blades.map((points) => area(points))) : () => -1, texels });

/** Hangs leaves on a seadragon. `colour` paints a blade by how far inside its edge a place is (`deep`, 0 at the edge) and along it (`v`). */
export function leaves(fish: FishContext, colour: (deep: number, u: number, v: number, stalk: boolean) => RGB) {
  const cells = new Map<Leaf, Cell>();
  /**
   * One leaf of `kind`: rooted at `at` in the side view, `out` round to a flank (0 on the middle line), `long` and `wide` its frame, turned `lean` from straight up (toward the
   * tail; past a half turn, hanging), `swing` out from the middle plane. With `out`, on both flanks.
   */
  return (kind: Leaf, options: { at: readonly [number, number]; out?: number; long: number; wide: number; lean: number; swing?: number; curl?: number }) => {
    for (const side of options.out || options.swing ? [1, -1] : [1]) {
      const [s, y] = options.at, root = new Vector3(side * (options.out ?? 0), y, fish.z(s)), weights: Skin = fish.skin(Math.min(s, .97)), { lean, swing = 0, curl = .1 } = options;
      const up = new Vector3(side * Math.sin(swing), Math.cos(lean) * Math.cos(swing), -Math.sin(lean) * Math.cos(swing)), across = new Vector3(0, -Math.sin(lean), -Math.cos(lean)), facing = up.clone().cross(across).normalize();
      cells.set(kind, patch(fish.mesh, {
        cols: 2, rows: 3, texels: cells.get(kind) ?? kind.texels, outward: () => facing, skin: () => weights,
        at: (u, v) => root.clone().addScaledVector(up, v * options.long).addScaledVector(across, (u - .5) * options.wide).addScaledVector(facing, side * curl * options.long * v * v),
        paint: (u, v) => {
          const x = u - .5, blade = kind.blades(x, v) + .028 * lumps(x * 11 + 4, v * 11, 7), stalk = kind.stalks(x, v), there = Math.max(blade, stalk);
          return [...colour(Math.max(0, blade), x, v, blade < 0), smoothstep(-.012, .012, there)] as RGBA;
        },
      }));
    }
  };
}

/** A small thorn off the back or belly. */
export function thorn(fish: FishContext, s: number, y: number, dx: number, dy: number, wide: number, colour: RGB, out = 0) {
  const { mesh } = fish, weights = fish.skin(Math.min(s, .97));
  for (const side of out ? [1, -1] : [1]) {
    const root = new Vector3(side * out, y, fish.z(s)), tip = root.clone().add(new Vector3(side * out * .8, dy, -dx));
    mesh.begin();
    const ids = [new Vector3(0, 0, wide), new Vector3(wide * .7, 0, -wide * .6), new Vector3(-wide * .7, 0, -wide * .6)].map((d) => mesh.vertex(root.clone().add(d), colour, weights)), top = mesh.vertex(tip, mix(colour, [1, .95, .85], .5), weights);
    for (let k = 0; k < 3; k++) mesh.tri(top, ids[k], ids[(k + 1) % 3]);
    mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(root) });
  }
}
