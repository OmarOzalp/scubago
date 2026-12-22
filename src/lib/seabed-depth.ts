import { fine } from './fine-numbers';
import { archipelagoBank, bankBox } from './banks';
import { shoreDistance } from './island-outline';
import { OCEAN, reefCrestAt, reefShape, seabedPatch, shelfStretch, type OceanConfig } from './ocean';
import { coralHeads } from './reef-coast';
import { createSeabedField, type OceanIsland } from './seabed';
import { bakedDepth, bakedRegions, bakedShoaling, whenBakesClear } from './seabed-bake';
import { hash, oceanBox, type WaterExtent } from './seabed-lattice';
import { finish, type Steps } from './slices';

/**
 * The numbers the ocean is drawn with (ocean-mesh.ts makes its textures and meshes from them), apart from three.js so
 * they can be built ahead of time (seabed-bake.ts) and checked under Jest: the depth map's texels and the water
 * lattice's vertices.
 */

/**
 * The depth map reaches `margin` units past every island's middle (past it the water is
 * open ocean, which the map's edge texels carry on), at `perUnit` texels a unit (128 across
 * one island's 18 units). `maxDepth` is the deepest depth it encodes.
 */
export const DEPTH = { margin: 9, perUnit: 128 / 18, maxDepth: 4 };
/** How many texels across (`columns`) and down (`rows`) the depth map of these islands is, and the area it covers. */
export function depthGrid(islands: readonly OceanIsland[]) {
  const xs = islands.map((i) => i.x), zs = islands.map((i) => i.z);
  // (and past the bank's cays and rocks, out on the flanks of the chain: the edge texels must be open ocean)
  const bank = islands.length > 1 ? archipelagoBank(islands) : null, box = bank ? bankBox(bank) : null;
  const x0 = Math.min(...xs) - DEPTH.margin, z0 = Math.min(...zs) - DEPTH.margin;
  const left = Math.min(x0, box?.x0 ?? Infinity), top = Math.min(z0, box?.z0 ?? Infinity);
  const right = Math.max(Math.max(...xs) + DEPTH.margin, box?.x1 ?? -Infinity), bottom = Math.max(Math.max(...zs) + DEPTH.margin, box?.z1 ?? -Infinity);
  const width = right - left, depth = bottom - top;
  return { x0: left, z0: top, width, depth, columns: Math.round(width * DEPTH.perUnit), rows: Math.round(depth * DEPTH.perUnit) };
}
/** How many vertices the water lattice reaching `extent` from these islands has (the length of its shoaling). */
export function waterVertexCount(islands: readonly OceanIsland[], extent: WaterExtent, config: OceanConfig = OCEAN) {
  const s = config.facetSize, h = s * Math.sqrt(3) / 2, box = oceanBox(islands, extent);
  return (Math.ceil(box.width / s) + 1) * (Math.ceil(box.depth / h) + 1);
}

/** How many different waters (palettes) one ocean blends: one channel each of the region maps (four to a map). */
export const OCEAN_REGIONS = 8;
/** How gradually one island's water gives way to the next across the open water between them (units). */
const REGION_BLEND = 2.4;

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The waters (habitats) an ocean of these islands blends, in the order of the region channels. */
export const habitatsOf = (islands: readonly OceanIsland[]) => [...new Set(islands.map((i) => i.habitat))].slice(0, OCEAN_REGIONS);

/**
 * The region maps' texels, a few rows at a time: whose water each texel is (one channel a habitat, `habitatsOf`; four to a map), each island's water
 * fading out past the nearer island's across the open sea between them (one island's alone: all its own). They depend on where the islands are and
 * on nothing else (not on the level), so they are worked out from the formula wherever they are wanted: ocean-pack.ts does not ship them.
 */
export function regionFiller(islands: readonly OceanIsland[], region: Uint8Array, regionMore: Uint8Array) {
  const { x0, z0, width, depth, columns, rows } = depthGrid(islands);
  const habitats = habitatsOf(islands);
  const weights = new Float32Array(OCEAN_REGIONS);
  // (each island's distance from the texel, and the region channel its water has: found for each island, not made again for every texel)
  const away = new Float64Array(islands.length), slots = islands.map((island) => habitats.indexOf(island.habitat));
  // Each island with a water of its own (as the explorer's are): its channel is its place in the list, and the others have no share to work out
  // (a channel with none is 0 either way, and adds nothing to the total).
  const own = islands.length > 1 && islands.length <= OCEAN_REGIONS && habitats.length === islands.length;
  const count = islands.length;
  return (j0: number, j1: number) => {
    for (let j = j0; j < j1; j++) {
      for (let i = 0; i < columns; i++) {
        const x = x0 + (i + .5) / columns * width, z = z0 + (j + .5) / rows * depth;
        const k = (j * columns + i) * 4;
        if (islands.length === 1) { region[k] = 255; continue; }
        if (own) {
          let nearest = Infinity;
          for (let n = 0; n < count; n++) { const d = Math.hypot(x - islands[n].x, z - islands[n].z); away[n] = d; if (d < nearest) nearest = d; }
          let sum = 0;
          for (let n = 0; n < count; n++) { weights[n] = Math.exp(-(away[n] - nearest) / REGION_BLEND); sum += weights[n]; }
          for (let n = 0; n < count; n++) { const share = Math.round(255 * weights[n] / sum); if (n < 4) region[k + n] = share; else regionMore[k + n - 4] = share; }
          continue;
        }
        weights.fill(0);
        let closest = Infinity;
        for (let n = 0; n < islands.length; n++) { const d = Math.hypot(x - islands[n].x, z - islands[n].z); away[n] = d; if (d < closest) closest = d; }
        for (let n = 0; n < islands.length; n++) {
          if (slots[n] >= 0) weights[slots[n]] += Math.exp(-(away[n] - closest) / REGION_BLEND);
        }
        let total = 0;
        for (let c = 0; c < OCEAN_REGIONS; c++) total += weights[c];
        for (let c = 0; c < 4; c++) { region[k + c] = Math.round(255 * weights[c] / total); regionMore[k + c] = Math.round(255 * weights[c + 4] / total); }
      }
    }
  };
}

/**
 * The last few depth maps and water lattices made, to hand out again: the explorer closed and opened again, or an island of Home's card switched back to, has
 * the very same ones, which take a phone seconds to work out. The `KEPT_MAPS` last sets of islands' maps are kept, and for each of those the `KEPT_WATERS` last
 * reaches of water; the least recently used goes when one more is kept. A lone island's come to 0.3 MB, the explorer's five islands' to 2.9 MB (0.9 MB of maps
 * and 2 MB of water), so a few of each are a few megabytes. Let go of with the bakes (a bake's tests and the bake script want things worked out).
 */
export const KEPT_MAPS = 8, KEPT_WATERS = 3;
export type DepthTexels = ReturnType<typeof makeDepthTexelSteps> extends Generator<unknown, infer R, never> ? R : never;
export type WaterVertices = ReturnType<typeof makeWaterVertexSteps> extends Generator<unknown, infer R, never> ? R : never;
let maps = new Map<string, DepthTexels>();
let waters = new WeakMap<object, Map<string, WaterVertices>>();
whenBakesClear(() => { maps = new Map(); waters = new WeakMap(); });
/** What was kept for `key`, as the most recently used, or undefined. */
function kept<T>(held: Map<string, T>, key: string) {
  const had = held.get(key);
  if (had) { held.delete(key); held.set(key, had); }
  return had;
}
/** Keep `made` for `key`, the least recently used going when there are more than `keep`. */
function keep<T>(held: Map<string, T>, count: number, key: string, made: T) {
  held.set(key, made);
  if (held.size > count) held.delete(held.keys().next().value!);
  return made;
}

/**
 * The depth map's texels at this level (see buildDepthField in ocean-mesh.ts for what each channel holds), its region
 * maps, and what goes with them. The depth texels are built ahead of time where there is a bake (the very same bytes).
 * Found once for the usual ocean's islands and level: the same maps every time, shared, and not to be changed.
 */
export function depthTexels(level: number, islands: readonly OceanIsland[], config: OceanConfig = OCEAN) {
  return finish(depthTexelSteps(level, islands, config));
}
/** The same in steps (slices.ts): the same maps, kept the same way, made a few rows at a time. */
export function* depthTexelSteps(level: number, islands: readonly OceanIsland[], config: OceanConfig = OCEAN): Steps<DepthTexels> {
  if (config !== OCEAN) return yield* makeDepthTexelSteps(level, islands, config);
  const key = `${level}|${JSON.stringify(islands)}`;
  return kept(maps, key) ?? keep(maps, KEPT_MAPS, key, yield* makeDepthTexelSteps(level, islands, config));
}
function* makeDepthTexelSteps(level: number, islands: readonly OceanIsland[], config: OceanConfig) {
  // The seabed under the islands (seabed.ts: one function for this map and for the animals above it): each island's own
  // shores in its own frame (its outline and size: island-outline.ts), the nearest one wherever two reach, the Coral
  // Reef's lagoon and crest, and the bank between the islands.
  const { shores, reefs, nearest, profileAt, bank, lattice } = createSeabedField(level, islands, config);
  const { x0, z0, width, depth, columns, rows } = depthGrid(islands);
  const habitats = habitatsOf(islands);
  // The Coral Reef's bommies' rubble on the lagoon floor (found when a texel needs them: none does, where the depth map is baked).
  const bommiesOf: ReturnType<typeof coralHeads>[] = [];
  const bommies = (n: number) => (bommiesOf[n] ??= reefs[n] ? coralHeads(level).filter((head) => !head.crest) : []);
  // Every island's shores in the world, for anything measuring from them.
  const polygons = islands.flatMap((island, n) => shores[n].map((poly) => poly.map((v, k) => v + (k % 2 ? island.z : island.x))));
  // The coral channel: the crest's coral and the bommies' rubble up to .5, the crest's surf on to 1.
  const reefAt = (x: number, z: number, reach: number, heads: ReturnType<typeof coralHeads>) => {
    if (reach <= 0) return 0;
    const crest = reefCrestAt(x, z, reach, config);
    let coral = crest.coral;
    if (reach > .85 && reach < 1.5) {
      for (const head of heads) {
        if (Math.abs(x - head.x) > .45 || Math.abs(z - head.z) > .45) continue;
        const d = Math.hypot(x - head.x, z - head.z);
        if (d < head.radius * 1.8) coral = Math.max(coral, .6 * (1 - smooth(head.radius * .7, head.radius * 1.8, d)));
      }
    }
    return .5 * Math.min(1, coral) + .5 * Math.min(crest.surf, coral);
  };
  const baked = config === OCEAN ? bakedDepth(level, islands) : undefined;
  const data = baked && baked.length === columns * rows * 4 ? baked : new Uint8Array(columns * rows * 4);
  // (the region maps too, where an ocean held from before has them)
  const held = config === OCEAN ? bakedRegions(level, islands) : undefined, regionsHeld = !!held && held.region.length === columns * rows * 4 && held.regionMore.length === columns * rows * 4;
  const region = regionsHeld ? held.region : new Uint8Array(columns * rows * 4), regionMore = regionsHeld ? held.regionMore : new Uint8Array(columns * rows * 4);
  const fillRegions = regionsHeld ? undefined : regionFiller(islands, region, regionMore);
  const fillRows = (j0: number, j1: number) => {
    if (data !== baked) {
      for (let j = j0; j < j1; j++) {
        for (let i = 0; i < columns; i++) {
          const x = x0 + (i + .5) / columns * width, z = z0 + (j + .5) / rows * depth;
          const k = (j * columns + i) * 4;
          const near = nearest(x, z);
          const { depth: water, wet } = profileAt(x, z, near);
          data[k] = Math.round(255 * Math.sqrt(Math.min(1, water / DEPTH.maxDepth)));
          data[k + 1] = Math.round(255 * Math.min(1, Math.max(0, -wet) / .2));
          data[k + 2] = Math.round(255 * seabedPatch(near.x, near.z, near.reach));
          data[k + 3] = near.reef ? Math.round(255 * reefAt(near.x, near.z, near.reach, bommies(near.island))) : 0;
        }
      }
    }
    // Each island's water, fading out past the nearer island's across the open sea between them (regionFiller).
    fillRegions?.(j0, j1);
  };
  // (the setup is a step of its own, and so are the coral heads, which the reef's first texels would otherwise find in the middle of a row)
  yield;
  if (data !== baked) { for (let n = 0; n < islands.length; n++) bommies(n); yield; }
  // A row between pauses (156 texels a row for the explorer's islands, a texel taking a phone about 0.1 ms), a few where only the regions are left, none where nothing is.
  if (data !== baked || !regionsHeld) {
    const block = data === baked ? 16 : 1;
    for (let j = 0; j < rows; j += block) { fillRows(j, Math.min(rows, j + block)); yield; }
  }
  return {
    data, region, regionMore, habitats, polygons, islands, bank, level,
    area: { x0, z0, width, depth }, columns, rows,
    profile: (x: number, z: number) => profileAt(x, z), lattice,
  };
}

/** How many of the lattice's cells, each way, one block of open sea takes (an even number: every second row is set in by half a cell). */
export const SEA_BLOCK = 8;

/**
 * The water's lattice, reaching `extent` units each way from every island's middle: jittered triangles, irregular
 * low-poly facets instead of a visible grid (vertex x, 0, z), and how much each vertex's waves shoal over the shallows
 * (`profile`: the seabed's), built ahead of time where there is a bake (the very same values, as the vertex attribute
 * holds them). Kept for the usual ocean, for each profile (the depth map's own, which belongs to its islands and level) and reach of water: the same
 * lattice every time, shared, and not to be changed.
 */
export function waterVertices(level: number, islands: readonly OceanIsland[], profile: (x: number, z: number) => { wet: number }, config: OceanConfig, extent: WaterExtent) {
  return finish(waterVertexSteps(level, islands, profile, config, extent));
}
/** The same in steps (slices.ts): the same lattice, kept the same way, a few rows of vertices at a time. */
export function* waterVertexSteps(level: number, islands: readonly OceanIsland[], profile: (x: number, z: number) => { wet: number }, config: OceanConfig, extent: WaterExtent): Steps<WaterVertices> {
  if (config !== OCEAN) return yield* makeWaterVertexSteps(level, islands, profile, config, extent);
  let mine = waters.get(profile);
  if (!mine) waters.set(profile, mine = new Map());
  const key = `${level}|${JSON.stringify(islands)}|${JSON.stringify(extent)}`;
  return kept(mine, key) ?? keep(mine, KEPT_WATERS, key, yield* makeWaterVertexSteps(level, islands, profile, config, extent));
}
function* makeWaterVertexSteps(level: number, islands: readonly OceanIsland[], profile: (x: number, z: number) => { wet: number }, config: OceanConfig, extent: WaterExtent) {
  const s = config.facetSize, h = s * Math.sqrt(3) / 2, box = oceanBox(islands, extent);
  const cols = Math.ceil(box.width / s) + 1, rows = Math.ceil(box.depth / h) + 1;
  const baked = config === OCEAN ? bakedShoaling(level, islands, extent) : undefined;
  const positions: number[] = [], indices: number[] = [];
  const shoaling: number[] | Float32Array = baked && baked.length === cols * rows ? baked : [];
  // The depth map can't distinguish the two sides of a shallow reef. Give the
  // moving breakers a signed distance to each front, including the reef passes.
  const { shores, reefs } = createSeabedField(level, islands, config);
  // Only measure nearby vertices. Allow an extra facet around each active
  // band so interpolation never reaches the offshore sentinel inside a wave.
  const radiusSquared = shores.map((polygons, n) => {
    let squared = 0;
    for (const poly of polygons) for (let i = 0; i < poly.length; i += 2) {
      squared = Math.max(squared, poly[i] ** 2 + poly[i + 1] ** 2);
    }
    return (Math.sqrt(squared) + (reefs[n] ? 4 : 1.5) + 1.5 * s) ** 2;
  });
  const surf = new Float32Array(cols * rows * 3);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const edge = r === 0 || c === 0 || r === rows - 1 || c === cols - 1;
      const jx = edge ? 0 : (hash(c, r) - .5) * .36 * s, jz = edge ? 0 : (hash(r, c + 17) - .5) * .36 * s;
      const x = box.x0 + c * s + (r % 2) * s / 2 + jx, z = box.z0 + r * h + jz;
      const k = positions.length;
      positions.push(x, 0, z);
      surf[k] = surf[k + 1] = 4;
      for (let n = 0; n < islands.length; n++) {
        const dx = x - islands[n].x, dz = z - islands[n].z;
        if (dx * dx + dz * dz > radiusSquared[n]) continue;
        const d = shoreDistance(shores[n], dx, dz);
        surf[k] = Math.min(surf[k], d);
        if (reefs[n] && d < 4) {
          const { shift, groove, open } = reefShape(dx, dz, config);
          surf[k + 1] = d / shelfStretch(dx, dz, config) - shift - groove - (config.reefCrest.edge - .08);
          surf[k + 2] = 1 - open;
        }
      }
      if (shoaling !== baked) (shoaling as number[]).push(fine(Math.min(1, Math.max(0, profile(x, z).wet / config.waveShoaling))));
    }
    // (a row of the seabed's depths takes a phone a few milliseconds; a baked one's, hardly any)
    if (shoaling === baked ? r % 16 === 15 : r % 2 === 1) yield;
  }
  yield;
  // Out at sea, where no breaker needs its distance from the shore, a block of the lattice is drawn as a fan about its middle: the corners round
  // its edge are its neighbours', so no gap opens, and the ripples are the picture's own, not the triangles' (ocean-mesh.ts).
  const offshore = (r0: number, c0: number) => {
    if (r0 + SEA_BLOCK > rows - 1 || c0 + SEA_BLOCK > cols - 1) return false;
    for (let r = r0; r <= r0 + SEA_BLOCK; r++) for (let c = c0; c <= c0 + SEA_BLOCK; c++) { const k = (r * cols + c) * 3; if (surf[k] < 4 || surf[k + 1] < 4) return false; }
    return true;
  };
  for (let r0 = 0; r0 < rows - 1; r0 += SEA_BLOCK) {
    for (let c0 = 0; c0 < cols - 1; c0 += SEA_BLOCK) {
      if (offshore(r0, c0)) {
        const n = SEA_BLOCK, middle = (r0 + n / 2) * cols + c0 + n / 2, edge: number[] = [];
        for (let i = 0; i < n; i++) edge.push((r0 + i) * cols + c0);
        for (let i = 0; i < n; i++) edge.push((r0 + n) * cols + c0 + i);
        for (let i = 0; i < n; i++) edge.push((r0 + n - i) * cols + c0 + n);
        for (let i = 0; i < n; i++) edge.push(r0 * cols + c0 + n - i);
        for (let i = 0; i < edge.length; i++) indices.push(middle, edge[i], edge[(i + 1) % edge.length]);
        continue;
      }
      for (let r = r0; r < Math.min(rows - 1, r0 + SEA_BLOCK); r++) for (let c = c0; c < Math.min(cols - 1, c0 + SEA_BLOCK); c++) {
        const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
        if (r % 2 === 0) indices.push(a, d, b, b, d, e);
        else indices.push(a, e, b, a, d, e);
      }
    }
    yield;
  }
  return { positions, shoaling, surf, indices };
}
