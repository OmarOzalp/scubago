/** What the big round-bodied fishes (groupers, sea basses) share with the rest of the thick ones: markings laid round the body, not across its side view. */
import type { Vector3 } from 'three';
import { blunt } from './fish';
import type { Points } from './shark';

/**
 * How high a point of the skin lies measured round the body instead of straight up: as `y` on the flank, but running on over the back and under the
 * belly, so that spots drawn by it stay round where the skin turns away from the side. `thick` is the body's own (fish.ts), `waist` where it is widest.
 */
export function girth(thick: Points, waist = .5) {
  const half = blunt(thick);
  return (x: number, y: number, up: number, p: Vector3) => y + (up > waist ? 1 : -1) * Math.max(0, half(x) - Math.abs(p.x));
}
