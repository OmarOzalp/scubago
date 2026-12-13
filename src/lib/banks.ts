import { EXPLORER_WATERS, explorerFrameZ } from './explorer-view';
import { worldFor } from './steering';

/**
 * The archipelago's bank, as plain data for the ocean (ocean-mesh.ts) and the scene: out on the flanks of the chain of islands in the
 * explorer, small cays of bare sand break the surface, each on a sandy shoal of turquoise water, with dark rocks standing seaward of
 * them on shoals of their own. None of it reaches into any island's animals' water (`KEEP`): there the seabed is the island's own, as
 * on Home's card, so nothing but the island, its reef and its islets stands in their way. With one island (Home's card) there is no bank.
 */
export const BANK = {
  /** How ragged a shoal's edge is (units the edge wanders), and how gradually it drops away to the open ocean (units each way). */
  ragged: .5, edge: .8,
  /** Its water depth (units), shallowest to deepest, in soft patches. */
  depth: [1, 1.6] as const,
  /** A cay: its sand rises this high above the water at its middle (units of depth, negative is dry), in sandy shallows this much wider than it. */
  cay: -.06, shallows: 2.2,
};

type Point = readonly [number, number];
export type Cay = { x: number; z: number; radius: number; palm: boolean };
export type Rock = { x: number; z: number; size: number };
export type Bank = { islands: Point[]; cays: Cay[]; rocks: Rock[] };

/**
 * The water every island's animals may be in at the last level (half its width and depth about the island's middle): the explorer's frame
 * held out to the last resort (EXPLORER_WATERS.hold), and a unit more for the bodies' own reach and where the camera shows them.
 */
const KEEP = { x: worldFor(6).x * EXPLORER_WATERS.hold + 1, z: explorerFrameZ(6) * EXPLORER_WATERS.hold + 1 };
/**
 * How far past a cay's or rock's middle its shoal can make the water shallower than the open ocean (bankDepth: its shoal, the edge's drop
 * and raggedness, and the most two shoals joined by smoothMin reach out past either, a quarter of its 1.5).
 */
const SHOAL_SLACK = BANK.edge + BANK.ragged + 1.5 / 4;
const cayReach = (c: Cay) => c.radius * BANK.shallows + .4 + SHOAL_SLACK;
const rockReach = (r: Rock) => r.size * 4 + .25 + SHOAL_SLACK;
/** How far (x, z) is outside an island's animals' water about (cx, cz) (below 0 inside it). */
function outsideKeep(x: number, z: number, cx: number, cz: number) {
  const qx = Math.abs(x - cx) - KEEP.x, qz = Math.abs(z - cz) - KEEP.z;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const smoothstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Smooth value noise in 0..1, features about one unit across. */
function noise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
/** Polynomial smooth minimum: joins the shoals without creases. */
const smoothMin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };

/**
 * The bank among these islands (their middles), or null for fewer than two: a chain through them from north to south, and beside each
 * pair of neighbours, out on either flank past every island's animals' water, a cay on a sandy shoal of its own with rocks seaward of it, or
 * rocks alone.
 */
export function archipelagoBank(islands: readonly { x: number; z: number }[]): Bank | null {
  if (islands.length < 2) return null;
  const chain = [...islands].sort((a, b) => a.z - b.z).map((i) => [i.x, i.z] as const);
  const cays: Cay[] = [], rocks: Rock[] = [];
  // (every island's, not only the pair's: a shoal must keep out of all their water)
  const clear = (x: number, z: number, reach: number) => chain.every(([cx, cz]) => outsideKeep(x, z, cx, cz) >= reach);
  for (let i = 0; i < chain.length - 1; i++) {
    const [ax, az] = chain[i], [bx, bz] = chain[i + 1], mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz) || 1, ux = dx / length, uz = dz / length;
    const px = -uz, pz = ux;
    for (const side of [-1, 1]) {
      const seed = i * 7 + (side + 1) * 3, along = (hash(seed, 7) - .5) * 2.4, seaward = Math.atan2(pz * side, px * side);
      const cay: Cay | null = hash(seed, 8) > .25 ? { x: 0, z: 0, radius: .4 + .18 * hash(seed, 9), palm: hash(seed, 10) > .35 } : null;
      // The rocks lie seaward of the cay (or where it would be), so further out still.
      const rocky = cay ? 1.1 : 0, angles = [0, 1, 2].map((k) => seaward + (hash(seed, 11) - .5) * 1.4 + (k - 1) * .5);
      const sizes = [0, 1, 2].map((k) => (.18 + .1 * hash(seed, 12 + k)) * (k ? .65 : 1));
      // Out from the middle of the pair until the cay's shoal and every rock's keep out of every island's animals' water.
      let out = 6.1 + .7 * hash(seed, 6), placed: Rock[] = [], fx = 0, fz = 0;
      for (; out < 20; out += .25) {
        fx = mx + px * side * out + ux * along; fz = mz + pz * side * out + uz * along;
        placed = angles.map((a, k) => ({ x: fx + Math.cos(a) * (rocky + .25 * k), z: fz + Math.sin(a) * (rocky + .25 * k), size: sizes[k] }));
        if ((!cay || clear(fx, fz, cayReach({ ...cay, x: fx, z: fz }))) && placed.every((r) => clear(r.x, r.z, rockReach(r)))) break;
      }
      if (cay) cays.push({ ...cay, x: fx, z: fz });
      rocks.push(...placed);
    }
  }
  return { islands: chain, cays, rocks };
}

/**
 * The box (x0, z0, x1, z1) every shoal of the bank lies in, to where it makes the water shallower than the open ocean (the depth map's
 * area reaches past it: its edge texels are carried on forever, so a shoal on the edge would run off the map as a band).
 */
export function bankBox(bank: Bank) {
  const box = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const [s, reach] of [...bank.cays.map((c) => [c, cayReach(c)] as const), ...bank.rocks.map((r) => [r, rockReach(r)] as const)]) {
    box.x0 = Math.min(box.x0, s.x - reach); box.x1 = Math.max(box.x1, s.x + reach);
    box.z0 = Math.min(box.z0, s.z - reach); box.z1 = Math.max(box.z1, s.z + reach);
  }
  return box;
}

/**
 * The water depth the bank holds the seabed to at (x, z) (units; negative where a cay's sand is dry),
 * or Infinity off the bank, where the ocean's own depth goes on. Shapes that cannot change the answer are not worked out (`pruned`;
 * without it every one is, for the tests to check the two give the same).
 */
export function bankDepth(bank: Bank, x: number, z: number, pruned = true): number {
  // How far outside the bank (negative inside): the shoals of the cays and rocks.
  // (A shape that is `k` or more farther out than the bank so far leaves it exactly as it is: smoothMin gives the nearer of the two once they are `k` apart.
  // So a shape whose nearest possible edge, judged from its box, is that far out is not worked out: most of them are not, for most of the ocean.)
  let outside = Infinity;
  // Each cay and cluster of rocks stands on a sandy shoal of its own (a cay's and its rocks' joining).
  for (const cay of bank.cays) {
    const dx = x - cay.x, dz = z - cay.z;
    if (pruned && Math.max(Math.abs(dx), Math.abs(dz)) - cay.radius * BANK.shallows - .4 - 1e-9 >= outside + 1.5) continue;
    outside = smoothMin(outside, Math.hypot(dx, dz) - cay.radius * BANK.shallows - .4, 1.5);
  }
  for (const rock of bank.rocks) {
    const dx = x - rock.x, dz = z - rock.z;
    if (pruned && Math.max(Math.abs(dx), Math.abs(dz)) - rock.size * 4 - .25 - 1e-9 >= outside + 1) continue;
    outside = smoothMin(outside, Math.hypot(dx, dz) - rock.size * 4 - .25, 1);
  }
  // The edge is ragged by at most BANK.ragged either way (two noises in 0..1): so far out that even that much less cannot bring it back, it is off the bank.
  if (pruned && outside - BANK.ragged - 1e-6 >= BANK.edge) return Infinity;
  outside += BANK.ragged * ((noise(x * .45 + 3.1, z * .45 - 1.7) - .5) * 1.4 + (noise(x * 1.1 - 5, z * 1.1 + 2) - .5) * .6);
  const off = smoothstep(-BANK.edge, BANK.edge, outside);
  if (off >= 1) return Infinity;
  const [shallow, deep] = BANK.depth;
  let depth = shallow + (deep - shallow) * (noise(x * .38 - 7, z * .38 + 4) * .75 + noise(x * .9, z * .9) * .25);
  // Off the edge it drops away to the open ocean (a big depth there, so the ocean's own wins).
  if (off > 0) depth += (12 - depth) * off;
  for (const cay of bank.cays) {
    const d = Math.hypot(x - cay.x, z - cay.z);
    // Sandy shallows about it, the sand itself just dry in the middle (whatever the bank's edge does).
    depth = Math.min(depth, depth + (.18 - depth) * smoothstep(cay.radius * BANK.shallows, cay.radius * 1.1, d));
    depth = Math.min(depth, depth + (BANK.cay - depth) * smoothstep(cay.radius * 1.15, cay.radius * .55, d));
  }
  return depth;
}
