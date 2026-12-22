/** What several reef fish share: bodies that run on into their fins without a step (the flat discs: angelfish, butterflyfish), and oval marks. */
import { Vector3 } from 'three';
import { clamp } from './kit';
import type { Shape } from './draw';
import type { FishContext } from './fish';

/**
 * Hide the seam where the body's edge goes into a fin along the back or belly. The edge's corners face straight up (or down) and catch the
 * light as a pale thread across the fin's root; here each is split into one for either flank, facing out as the skin beside it does, so the
 * flank runs on into the fin. Call it right after `fish.body()`, with the stretches of the back and the belly that carry a fin.
 */
export function flushEdges(fish: FishContext, stretches: { back?: readonly [number, number]; belly?: readonly [number, number] }) {
  const { mesh, design } = fish, around = 2 * (design.columnsAbove + design.columnsBelow), rows = Math.floor(mesh.vertexCount / around), end = mesh.vertexCount - 1, right = new Map<number, number>();
  const facing = (i: number) => new Vector3(mesh.normals[i * 3], mesh.normals[i * 3 + 1], mesh.normals[i * 3 + 2]);
  for (const [column, stretch] of [[0, stretches.back], [around / 2, stretches.belly]] as const) {
    if (!stretch) continue;
    for (let row = 0; row < rows; row++) {
      const i = row * around + column, p = mesh.point(i), s = fish.sOf(p.z);
      if (s < stretch[0] || s > stretch[1]) continue;
      const out = facing(row * around + (column + 1) % around), mirrored = new Vector3(-out.x, out.y, out.z);
      const [left, other] = out.x > 0 ? [out, mirrored] : [mirrored, out];
      mesh.normals.splice(i * 3, 3, left.x, left.y, left.z);
      // (Their place on the picture a little in from its edge, or seen small the part beside it on the picture would show through as specks.)
      const place = mesh.places[i], margin = place ? 3 / place[0].height : 0;
      if (place) place[2] = clamp(place[2], margin, 1 - margin);
      right.set(i, mesh.vertex(p, [1, 1, 1], mesh.skins[i], other, place ?? undefined));
    }
  }
  // The cap that closes the body inside the tail, drawn in: standing out behind, its edge caught the light as a dotted line.
  mesh.positions[end * 3 + 2] += .012;
  for (const place of mesh.places) if (place) place[1] = Math.min(place[1], 1 - 3 / place[0].width);
  for (let k = 0; k < mesh.indices.length; k += 3) {
    const corners = mesh.indices.slice(k, k + 3);
    if (corners.reduce((sum, i) => sum + mesh.positions[i * 3], 0) >= 0) continue;
    corners.forEach((i, n) => { mesh.indices[k + n] = right.get(i) ?? i; });
  }
}

/** Oval marks, each [x, y, half its length, half its height, how far its front is tipped up (radians, 0)]: how far inside the nearest a point is. */
export function ovals(marks: readonly (readonly [number, number, number, number, number?])[]): Shape {
  const turned = marks.map(([x, y, a, b, tip = 0]) => ({ x, y, a, b, c: Math.cos(tip), s: Math.sin(tip), reach: Math.max(a, b) + .03 }));
  return (x, y) => {
    let best = -1;
    for (const m of turned) {
      const dx = x - m.x, dy = y - m.y;
      if (Math.abs(dx) > m.reach || Math.abs(dy) > m.reach) continue;
      best = Math.max(best, (1 - Math.hypot((dx * m.c - dy * m.s) / m.a, (dx * m.s + dy * m.c) / m.b)) * Math.min(m.a, m.b));
    }
    return best;
  };
}

/**
 * Big scales laid like roof tiles, each `size` long and lying over the ones behind it: how far a point is inside the free edge of the scale
 * seen there (0 on the edge, `size` or so at its root), so their edges join up into a net; and a number of the scale's own (0 to 1).
 */
export function tiles(x: number, y: number, size: number) {
  const high = size * .5, radius = size * .74, row = Math.round(y / high);
  let first = Infinity, inside = 0, own = 0;
  for (let j = row - 2; j <= row + 2; j++) {
    const shift = (j & 1) * .5, from = Math.floor(x / size - shift);
    for (let i = from - 1; i <= from + 1; i++) {
      const cx = (i + shift) * size, d = Math.hypot(x - cx, y - j * high);
      if (d < radius && cx < first) { first = cx; inside = radius - d; const v = Math.sin(i * 91.7 + j * 47.3) * 9341.7; own = v - Math.floor(v); }
    }
  }
  return { inside, own };
}

/**
 * Where a point of a round body is on its skin laid flat: how far it is round from the middle of the flank (up positive), so that dots
 * keep their shape over the back and the belly, which the side view sees edge on.
 */
export function round(fish: FishContext, s: number, p: Vector3) {
  const c = fish.center(s), high = p.y >= c ? fish.top(s) : fish.bottom(s), wide = fish.width(s);
  return (Math.PI / 2 - Math.atan2(Math.abs(p.x) / Math.max(1e-4, wide), (p.y - c) / Math.max(1e-4, high))) * (high + wide) / 2;
}
