/** What the tunas share: the rows of little fins behind their second dorsal and anal fins, and the keel on each side of the tail stock. */
import { Vector3 } from 'three';
import type { RGB } from './kit';
import type { FishContext } from './fish';

/** Finlets: small swept points standing along the back (or, `under`, the belly) at each of `at` (how far back), `long` and `tall`, shrinking toward the tail. */
export function finlets(fish: FishContext, options: { at: readonly number[]; long: number; tall: number; under?: boolean; colour: RGB; edge: RGB }) {
  const { mesh } = fish, sign = options.under ? -1 : 1, outline = options.under ? fish.belly : fish.back;
  options.at.forEach((s, i) => {
    const size = 1 - .4 * i / Math.max(1, options.at.length - 1), long = options.long * size, tall = options.tall * size, weights = fish.skin(Math.min(s, .97));
    const spot = (x: number, up: number) => new Vector3(0, outline(x) + sign * up, fish.z(x));
    const front = spot(s, -.004), tip = spot(s + long * 1.25, tall), notch = spot(s + long * .8, tall * .28), back = spot(s + long, -.004), line = spot(s + long * .22, tall * .1);
    mesh.begin();
    const face = [front, tip, notch, back].map((p) => mesh.vertex(p, options.colour, weights));
    mesh.tri(face[0], face[1], face[2]); mesh.tri(face[0], face[2], face[3]);
    mesh.end({ closed: false, outward: () => new Vector3(1, 0, 0) });
    // (a dark thread down its front edge)
    mesh.begin();
    const thread = [front, tip, line].map((p, k) => mesh.vertex(k === 2 ? p.clone().add(new Vector3(0, 0, -.0008)) : p, options.edge, weights));
    mesh.tri(thread[0], thread[1], thread[2]);
    mesh.end({ closed: false, outward: () => new Vector3(1, 0, 0) });
  });
}

