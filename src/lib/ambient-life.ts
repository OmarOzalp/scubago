import type { Habitat } from './home';
import { islandScale, shapeFor, shorePolygons, type IslandShape } from './island-outline';
import { KELP, kelpPlants } from './kelp';
import { OCEAN } from './ocean';
import { SWIM_LEVEL } from './ocean-depth';
import { coralHeads } from './reef-coast';
import { bottomAt, locate, type MarineHabitat } from './reef-life';
import { frame, smoothstep, variation, worldFor } from './steering';
import { alongWreck, WRECK } from './wreck';

/**
 * The islands' ambient life (docs/ambient-life.md): clouds of small, bright, generic fish milling round the coral heads, the wreck, the
 * kelp, the volcano's walls and the mangroves' edge. They are scenery, not species: never tapped, never in the dex or the scene's
 * label, never counted with the animals. An island with nothing logged on it has none. Each fish mills round its cloud's middle on the
 * island's water clock (in the vertex shader: ambient-fish.tsx; ambientFishAt is its JavaScript twin) and scatters out of the way of an
 * animal swimming through (`startleAt`, the same in the shader). Everything here is deterministic: the same island at the same level has
 * the same clouds, each fish in the same place in them.
 */
export const AMBIENT = {
  /** How many fish an island has: `base` plus `perSpecies` for each species shown there, up to `cap` (full and lite quality). */
  base: 40, perSpecies: 12, cap: { full: 150, lite: 75 },
  /**
   * What Home's card shows of them (about 31 points a unit): the first `fish` by rank, in `clouds` clouds round the biggest places,
   * each fish `size` units long (about 4.3 points: a bright speck that reads as a fish, still clearly generic).
   */
  home: { fish: 30, clouds: 4, size: .14 },
  /** The explorer's zoom (points a unit) from which the rest come in, one by one by rank, until all are in at `full`; close up they are `near` long. */
  zoom: { from: 60, full: 100 }, near: [.07, .09] as const,
  /** At most this many clouds on an island (the shader's veil for each: ambient-fish.tsx), at least `apart` (units) from one another. */
  clouds: 12, apart: 1,
  /**
   * The Coral Reef's bait balls, out over the drop-off where the open-water animals swim by (its coral heads' clouds are in the lagoon,
   * which they never enter): toward each of `angles` (degrees round the island; Home's card shows the first, the explorer both) as far out
   * as the frame the animals keep to measures `edge` (steering.ts frame), `below` their cruising depth (SWIM_LEVEL). There a shark, the
   * whale shark or a manta goes through one about twice a minute (docs/ambient-life.md). On Home's card a bait ball has `share` times a
   * lagoon cloud's share of its fish: out over the blue, where it is seen scattering, a ring of a dozen reads as a school.
   */
  bait: { angles: [0, 200] as const, edge: .82, below: .15, share: 2 },
  /** How far below the surface the highest fish swims, and above the bottom (or the coral head's top) the lowest. */
  below: .06, above: .04,
  /** How far a fish banks into its turn (rad): seen from above, its flank shows. */
  bank: .9,
  /**
   * How much more of the surface layer's veil a fish takes back out of itself than an animal does (underwater-material.ts UNVEIL: so
   * .84 of it): a speck a few points long keeps its colour, over the deep as over the lagoon.
   */
  unveil: 1.4,
};

/**
 * Scattering for an animal swimming through (a capsule along its spine, as the island's swimmers report it: kelp-movers.ts; not for the
 * reef's own animals resting or hovering by the coral, which the fish are used to): a fish within twice its `reach` (its girth plus
 * `margin`) is pushed straight out from its body and `down` (into the coral), as a pure function of the distance; at its body it is pushed
 * out to `reach` plus `clear`, beyond twice its reach not at all; and never down nearer what its cloud is over than AMBIENT.above. With
 * nothing kept from frame to frame, a cloud re-forms the moment the animal has gone by.
 */
export const STARTLE = { margin: .1, clear: .15, down: .5 };
/**
 * Whether the fish scatter for an animal of this habitat (MOVEMENT's `habitat` in marine-motion.ts): 1 for one swimming through the open
 * water (a shark, the whale shark, a manta, a turtle), 0 for the reef's own (the octopus, the cuttlefish, the moray, the clownfish), which
 * rest and hover by the coral the fish mill round. The island's swimmers write it with each animal (kelp-movers.ts setMover).
 */
export const scatters = (habitat: MarineHabitat | undefined) => ((habitat ?? 'open-water') === 'open-water' ? 1 : 0);

/** The fish's colours (sRGB) at each kind of shore: the reef's orange, yellow and electric blue; the wreck's glassy sweepers; silver fusiliers by the kelp and the volcano's walls; silversides and yellow-tailed snappers in the mangroves. */
export const AMBIENT_PALETTES: Record<IslandShape, readonly string[]> = {
  reef: ['#FF7A26', '#FFD22E', '#2E6BFF'],
  wreck: ['#E4A658', '#F2C47C', '#CF8E48'],
  kelp: ['#C4D6E8', '#7FAAD8', '#E8F0F6'],
  volcanic: ['#9CC6EE', '#DCE8F4', '#3C8EDC'],
  mangrove: ['#E2E8D8', '#E6CF6E', '#B8C99E'],
};

/** How many fish an island has: none with nothing logged on it (`shown`: how many species are shown there). */
export function ambientPopulation(shown: number, lite: boolean) {
  return shown > 0 ? Math.min(lite ? AMBIENT.cap.lite : AMBIENT.cap.full, AMBIENT.base + AMBIENT.perSpecies * shown) : 0;
}

/**
 * How many fish are drawn at this zoom (points a unit) out of `count`: Home's first few by rank, then the rest coming in from
 * `zoom.from` (a fractional count: the next fish grows in), and how much of the way to its close-up size each is (0 to 1).
 */
export function ambientView(zoom: number, count: number, out = { shown: 0, near: 0 }) {
  const near = smoothstep(AMBIENT.zoom.from, AMBIENT.zoom.full, zoom), home = Math.min(count, AMBIENT.home.fish);
  out.shown = home + (count - home) * near; out.near = near;
  return out;
}

/**
 * A cloud: its middle (island frame, world units), how far round it its fish keep (the coral head's own radius), what it is over (`floor`:
 * the coral head's top, the hull, or the bottom; scattering never takes a fish nearer it than AMBIENT.above), whether it is one of the
 * Coral Reef's bait balls (AMBIENT.bait), and its colour (an index into the palette).
 */
export type AmbientCloud = { x: number; y: number; z: number; inner: number; floor: number; bait?: boolean; palette: number };
/**
 * A fish: its rank (Home shows the first AMBIENT.home.fish; the explorer the rest as it zooms in), its cloud, how far from the
 * cloud's middle it mills (`radius`) and how high above it (`rise`), where in its circuit it starts (`phase`, rad) and how fast it goes
 * round (`turn`, rad/s, the sign its way round), its close-up length (units) and colour (sRGB).
 */
export type AmbientFish = { rank: number; cloud: number; radius: number; rise: number; phase: number; turn: number; size: number; color: string };
export type AmbientShoal = { shape: IslandShape; clouds: AmbientCloud[]; fish: AmbientFish[] };

const SURFACE = OCEAN.surfaceLevel;
/**
 * A cloud's middle at about `y`: low enough that its highest fish (risen and bobbing: `rise` .07 at most, .03) keeps AMBIENT.below under
 * the surface, and high enough that its lowest (`rise` -.03, bobbing .03) keeps AMBIENT.above over what the cloud is over.
 */
const clampY = (y: number, floor: number) => Math.min(SURFACE - AMBIENT.below - .1, Math.max(floor + AMBIENT.above + .06, y));
/** The highest a cloud's bottom may be for its fish to have room between it and the surface (both kept). */
const ROOM = SURFACE - AMBIENT.below - .1 - AMBIENT.above - .06;

/**
 * A bait ball toward `angle` (degrees round the island) as far out as the animals' frame measures AMBIENT.bait.edge, at their cruising
 * depth; turned a little either way if there the bottom comes up (an islet's reef); none if it does all round.
 */
function baitBall(level: number, angle: number, polygons: Float32Array[]): Omit<AmbientCloud, 'palette'> | null {
  const world = worldFor(level), y = SWIM_LEVEL - AMBIENT.bait.below;
  for (const turn of [0, 10, -10, 20, -20, 30, -30]) {
    const a = (angle + turn) * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a);
    let lo = 0, hi = 2 * Math.hypot(world.x, world.z);
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (frame(ux * mid, uz * mid, world).edge < AMBIENT.bait.edge) lo = mid; else hi = mid; }
    const x = ux * lo, z = uz * lo, floor = bottomAt(polygons, x, z);
    if (floor < y - .5) return { x, z, y, inner: .05, floor, bait: true };
  }
  return null;
}

/** The first bait ball is visible even at the widest Explorer zoom. */
export function reefBait(level: number) {
  return baitBall(level, AMBIENT.bait.angles[0], shorePolygons(level, 24, 'reef'));
}

/** The places the clouds gather at, the first the likeliest to be seen (the biggest, nearest the island), in the island's frame. */
function cloudsFor(shape: IslandShape, level: number): Omit<AmbientCloud, 'palette'>[] {
  const polygons = shorePolygons(level, 24, shape);
  /**
   * Round the island at `reach` (the seabed's distance from the shore), every `step` degrees from `start`, `depth` below the surface; a
   * little farther out where the water there is too shallow for a cloud, and none where it is all the way out (an islet's sand).
   */
  const ring = (reach: number, start: number, step: number, count: number, depth: number) => Array.from({ length: count }, (_, i) => {
    for (let out = 0; out <= .6; out += .05) {
      const p = locate(polygons, start + i * step, reach + out, shape);
      if (p.floor <= ROOM) return { x: p.x, z: p.z, y: clampY(SURFACE - depth, p.floor), inner: .05, floor: p.floor };
    }
    return null;
  }).filter((p) => p !== null);
  /** The first `AMBIENT.clouds` of `places`, each a good way from those before it (so that clouds never run together). */
  const spaced = (places: Omit<AmbientCloud, 'palette'>[]) => {
    const picked: Omit<AmbientCloud, 'palette'>[] = [];
    for (const p of places) if (picked.length < AMBIENT.clouds && !picked.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < AMBIENT.apart)) picked.push(p);
    return picked;
  };
  if (shape === 'reef') {
    // Milling over the lagoon's biggest coral heads; and a bait ball out over the drop-off on either side, where the open-water animals
    // swim through (Home's card has three of the heads and the first).
    const heads = [...coralHeads(level)].filter((h) => !h.crest && h.floor + h.height <= ROOM).sort((a, b) => b.radius - a.radius || a.seed - b.seed)
      .map((h) => ({ x: h.x, z: h.z, y: clampY(h.floor + h.height + .06, h.floor + h.height), inner: Math.min(.06, h.radius * .3), floor: h.floor + h.height }));
    const baits = AMBIENT.bait.angles.map((angle) => baitBall(level, angle, polygons)).filter((p) => p !== null);
    // (the bait balls first, so that no head crowds one out)
    const lagoon = spaced([...baits, ...heads]).slice(baits.length), home = AMBIENT.home.clouds - 1;
    return [...lagoon.slice(0, home), ...baits.slice(0, 1), ...lagoon.slice(home), ...baits.slice(1)];
  }
  if (shape === 'wreck') {
    // Glassy sweepers in the shade of the sunken hull (her stern half, under the water), then round the cay.
    const scale = islandScale(level);
    const hull = [.08, .22, .36, .5].map((t) => {
      const p = alongWreck(t);
      // (milling round her, beside her: what they are over is the sand she lies on)
      return { x: p.x * scale, z: p.z * scale, y: clampY(p.y + WRECK.depth + .08, p.y + WRECK.depth), inner: WRECK.beam * .5 * scale, floor: p.y };
    });
    return [...hull, ...ring(.55, 20, 45, AMBIENT.clouds - hull.length, .22)];
  }
  if (shape === 'kelp') {
    // Fusiliers among the kelp, high in the water under its canopy: the plants nearest the island first, each cloud a good way from the last.
    return spaced([...kelpPlants(level, KELP.plants.full)].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))
      .map((p) => ({ x: p.x, z: p.z, y: clampY(SURFACE - .26, p.floor), inner: .12, floor: p.floor })));
  }
  // Fusiliers along the volcano's walls, over the drop; silversides in the mangroves' shallows.
  return shape === 'volcanic' ? ring(.74, 10, 30, AMBIENT.clouds, .24) : ring(.32, 15, 30, AMBIENT.clouds, .12);
}

/**
 * An island's fish (`count` of them: ambientPopulation), in clouds: the first AMBIENT.home.fish in the first few clouds (Home's; a bait
 * ball takes AMBIENT.bait.share turns of them), the rest spread over every cloud, those first included. Most of a cloud is one colour, a
 * few of another.
 */
export function ambientShoal(habitat: Habitat, level: number, count: number): AmbientShoal {
  const shape = shapeFor(habitat), palette = AMBIENT_PALETTES[shape];
  const places = cloudsFor(shape, level);
  const clouds = places.map((p, i) => ({ ...p, palette: i % palette.length }));
  const turns = clouds.slice(0, AMBIENT.home.clouds).flatMap((c, i) => Array.from({ length: c.bait ? AMBIENT.bait.share : 1 }, () => i));
  const fish: AmbientFish[] = [];
  for (let rank = 0; rank < count && clouds.length; rank++) {
    const cloud = rank < AMBIENT.home.fish ? turns[rank % turns.length] : (rank - AMBIENT.home.fish) % clouds.length;
    const c = clouds[cloud], v = (n: number) => variation(rank, n);
    // A tight mill round the cloud's middle, all of a cloud mostly one way round.
    const way = v(4) < .85 ? (cloud % 2 ? 1 : -1) : (cloud % 2 ? -1 : 1);
    const own = v(5) < .82 ? c.palette : (c.palette + 1 + Math.floor(v(6) * (palette.length - 1))) % palette.length;
    fish.push({
      rank, cloud, radius: c.inner + .02 + .12 * v(1), rise: (v(2) - .3) * .1, phase: v(3) * Math.PI * 2, turn: way * (.45 + .5 * v(7)),
      size: AMBIENT.near[0] + (AMBIENT.near[1] - AMBIENT.near[0]) * v(8), color: palette[own],
    });
  }
  return { shape, clouds, fish };
}

/**
 * Where a fish is at `time` (s, the island's water clock), before any scattering: milling round its cloud's middle (with surges), a
 * little up and down; and the way it faces (x, z). The JavaScript twin of the shader's (ambient-fish.tsx).
 */
export function ambientFishAt(fish: AmbientFish, cloud: AmbientCloud, time: number, out = { x: 0, y: 0, z: 0, hx: 0, hz: 0 }) {
  // The school surges together. Individual turns vary gently without reversing the mill.
  const pulse = .32 * Math.sin(1.1 * time + fish.cloud * 2.4);
  const theta = fish.phase + fish.turn * (time + pulse) + .12 * Math.sin(.9 * time + 2 * fish.phase);
  const r = fish.radius * (1 + .18 * Math.sin(1.7 * time + 3 * fish.phase));
  out.x = cloud.x + Math.cos(theta) * r;
  out.y = cloud.y + fish.rise + .03 * Math.sin(1.3 * time + fish.phase);
  out.z = cloud.z + Math.sin(theta) * r;
  const way = Math.sign(fish.turn);
  out.hx = -Math.sin(theta) * way; out.hz = Math.cos(theta) * way;
  return out;
}

/**
 * An animal swimming round the island, as the shader has it, in two entries: its middle and girth, then which way it points (x, z), half
 * its length and whether the fish scatter for it (1 or 0).
 */
export type Mover = { x: number; y: number; z: number; w: number };
/**
 * How far a fish at (x, y, z) is pushed by the animals swimming by (`movers`: two entries each, as kelp-movers.ts lays them out; a girth
 * of 0 is an empty slot), never down nearer its cloud's `floor` than AMBIENT.above (and never down at all if it is already that near).
 * The JavaScript twin of the shader's.
 */
export function startleAt(x: number, y: number, z: number, movers: readonly Mover[], out = { x: 0, y: 0, z: 0 }, floor = -Infinity) {
  out.x = 0; out.y = 0; out.z = 0;
  for (let i = 0; i + 1 < movers.length; i += 2) {
    const body = movers[i], spine = movers[i + 1];
    if (body.w <= 0 || spine.w <= 0) continue;
    const rx = x - body.x, rz = z - body.z, along = Math.min(spine.z, Math.max(-spine.z, rx * spine.x + rz * spine.y));
    const ax = rx - spine.x * along, az = rz - spine.y * along, flat = Math.hypot(ax, az), gap = Math.hypot(ax, y - body.y, az);
    const reach = body.w + STARTLE.margin, amount = spine.w * (reach + STARTLE.clear) * (1 - smoothstep(0, 2 * reach, gap));
    if (amount <= 0) continue;
    const ux = flat > 1e-4 ? ax / flat : -spine.y, uz = flat > 1e-4 ? az / flat : spine.x;
    out.x += ux * amount; out.y -= STARTLE.down * amount; out.z += uz * amount;
  }
  out.y = Math.max(out.y, Math.min(0, floor + AMBIENT.above - y));
  return out;
}
