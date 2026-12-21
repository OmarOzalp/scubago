/** What the flat reef discs (angelfish, butterflyfish, the Moorish idol, the batfish) share: bodies that run on into their fins without a step. */
import { Vector3 } from 'three';
import { clamp } from './kit';
import type { FishContext } from './fish';

/**
 * Hide the seam where the body's edge goes into a fin along the back or belly. The edge's corners face straight up (or down) and catch the
 * light as a pale thread across the fin's root; here each is split into one for either flank, facing out as the skin beside it does, so the
 * flank runs on into the fin. Call it right after `fish.body()`, with the stretches of the back and the belly that carry a fin.
 */
export function flushEdges(fish: FishContext, stretches: { back?: readonly [number, number]; belly?: readonly [number, number] }) {
  const { mesh, design } = fish, around = 2 * (design.columnsAbove + design.columnsBelow), rows = Math.floor(mesh.vertexCount / around), right = new Map<number, number>();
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
  for (let k = 0; k < mesh.indices.length; k += 3) {
    const corners = mesh.indices.slice(k, k + 3);
    if (corners.reduce((sum, i) => sum + mesh.positions[i * 3], 0) >= 0) continue;
    corners.forEach((i, n) => { mesh.indices[k + n] = right.get(i) ?? i; });
  }
}
