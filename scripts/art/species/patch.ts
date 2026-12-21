/** A piece of skin of any shape: a grid of corners placed by a function, painted a texel at a time on a cell of its own (sheet.ts). For the animals no loft or fin fits. */
import { TAU, type MeshBuilder, type RGB, type RGBA, type Skin } from './kit';
import type { Cell } from './sheet';
import { Vector3 } from 'three';

export type Patch = {
  /** Squares across (u, 0 to 1) and down (v, 0 to 1). */
  cols: number; rows: number;
  at: (u: number, v: number) => Vector3;
  paint: (u: number, v: number, p: Vector3) => RGB | RGBA;
  skin: (p: Vector3, u: number, v: number) => Skin;
  /** Its picture's texels, or a cell painted already (a twin's: the picture is the same). */
  texels: readonly [number, number] | Cell;
  /** Which way is out of the animal at a corner. */
  outward: (p: Vector3) => Vector3;
  /** Where the rows fall (0 to 1 each way), if not evenly. */
  spread?: (v: number) => number;
  /** Where the columns fall, if not evenly. */
  gather?: (u: number) => number;
  /** Its picture shows half of what goes round (u and 1 - u alike). */
  mirrored?: boolean;
};

export function patch(mesh: MeshBuilder, options: Patch): Cell {
  const { cols, rows, at, texels, spread = (v) => v, gather = (u) => u } = options;
  const cell = 'paint' in texels ? texels : mesh.sheet.cell(0, 0, (u, v) => { const w = options.mirrored ? u / 2 : u; return options.paint(w, v, at(w, v)); }, texels);
  mesh.begin();
  const ids = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => {
    const u = gather(i / cols), v = spread(j / rows), p = at(u, v);
    return mesh.vertex(p, [1, 1, 1], options.skin(p, u, v), undefined, [cell, options.mirrored ? 1 - Math.abs(1 - 2 * u) : u, v]);
  }));
  // Each square cut the way its corners lie flatter.
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) mesh.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
  mesh.end({ closed: false, outward: (i) => options.outward(mesh.point(i)) });
  // A patch that closes on itself has its seam's two edges share their light.
  for (const row of ids) {
    const a = row[0], b = row[cols];
    if (mesh.point(a).distanceTo(mesh.point(b)) > 1e-6) continue;
    const n = new Vector3(mesh.normals[a * 3] + mesh.normals[b * 3], mesh.normals[a * 3 + 1] + mesh.normals[b * 3 + 1], mesh.normals[a * 3 + 2] + mesh.normals[b * 3 + 2]).normalize();
    for (const i of [a, b]) mesh.normals.splice(i * 3, 3, n.x, n.y, n.z);
  }
  return cell;
}

/**
 * An eye as a low dome at `center` facing `out`, `radius` across, painted by `paint` at x (forward) and y (up), -1 to 1 each. `height` is the dome's.
 */
export function domeEye(mesh: MeshBuilder, options: { center: Vector3; out: Vector3; radius: number; height?: number; skin: Skin; paint: (x: number, y: number, r: number) => RGB; cell?: Cell; texels?: number; round?: number }): Cell {
  const { center, radius, height = .5, round = 14 } = options, n = options.out.clone().normalize(), size = options.texels ?? 40;
  const forward = new Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), up = new Vector3(0, 1, 0).addScaledVector(n, -n.y).addScaledVector(forward, -new Vector3(0, 1, 0).addScaledVector(n, -n.y).dot(forward)).normalize();
  const cell = options.cell ?? mesh.sheet.cell(0, 0, (u, v) => { const x = u * 2 - 1, y = 1 - v * 2; return options.paint(x, y, Math.hypot(x, y)); }, [size, size]);
  mesh.begin();
  const top = mesh.vertex(center.clone().addScaledVector(n, radius * height), [1, 1, 1], options.skin, n, [cell, .5, .5]);
  let inner: number[] | null = null;
  for (let j = 1; j <= 3; j++) {
    const phi = Math.PI * .56 * j / 3, reach = Math.sin(Math.min(phi, Math.PI / 2));
    const ring = Array.from({ length: round }, (_, k) => {
      const x = Math.cos(TAU * k / round), y = Math.sin(TAU * k / round), out = forward.clone().multiplyScalar(x).addScaledVector(up, y);
      return mesh.vertex(center.clone().addScaledVector(n, radius * height * Math.cos(phi)).addScaledVector(out, radius * reach), [1, 1, 1], options.skin,
        out.clone().multiplyScalar(Math.sin(phi) * height).addScaledVector(n, Math.max(.2, Math.cos(phi))).normalize(), [cell, .5 + .5 * x * reach, .5 - .5 * y * reach]);
    });
    for (let k = 0; k < round; k++) { const next = (k + 1) % round; if (!inner) mesh.tri(top, ring[k], ring[next]); else mesh.quad(inner[k], ring[k], ring[next], inner[next]); }
    inner = ring;
  }
  mesh.end({ closed: false, normals: false, outward: () => n });
  return cell;
}
