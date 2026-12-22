import { ISLAND_PLACES, ISLANDS } from '@/lib/archipelago';
import { archipelagoBank } from '@/lib/banks';
import { islandReach, islandScale, shapeFor, shorePolygons, shoreDistance, type IslandShape } from '@/lib/island-outline';
import { GROUP_STYLES } from '@/lib/marine-groups';
import { hullBottom, hullOf, hullTop, marginOf, POKE, stanceOf, type Hull } from '@/lib/marine-bodies';
import { createMarineMotion, MOVEMENT, type MarineMember, type ShownView } from '@/lib/marine-motion';
import { isReefModel } from '@/lib/reef-life';
import { createSeabed, SURFACE_Y, type OceanIsland, type Seabed } from '@/lib/seabed';
import { ACTS } from '@/lib/special-moves';
import type { WaterExtent } from '@/lib/seabed-lattice';
import { EXPLORER, explorerFrameZ, islandShown, islandView, shownWater } from '@/lib/explorer-view';
import { oceanScale, viewBounds } from '@/lib/steering';
import { TUNA_HULL } from '@/lib/tuna-school';
import type { MarineModel } from '@/lib/swimming';

/**
 * Surveying the swimming: run a scene (animals around one island at one level) for a long time and
 * measure, at every sample, where each animal's body is against the seabed as it is drawn and the island.
 * Shared by the clearance test (src/lib/__tests__/swim-depth.test.ts) and the sweep (scripts/verify-swim.mjs).
 *
 * The seabed it judges against is not the one the animals steer by (a baked grid, seabed.ts) but the water's
 * own: the triangles it is drawn from, looked up point by point, so a grid that missed a slope would show up.
 */
export type SurveyScene = {
  shape: IslandShape; level: number; models: readonly MarineModel[]; seed?: number; school?: boolean;
  /** The species ids of the models (a family's model may be a nurse shark or a guitarfish: how it lives in the water follows them). */
  species?: readonly (string | undefined)[];
  /**
   * Swim among the archipelago's other islands, as in the explorer (its bank and open sea's floor), not alone as on Home: how far its water reaches (true: as far as a
   * phone sees). The other islands' dry land and the bank's cays and rocks count as land too: no body may swim over them.
   */
  explorer?: boolean | WaterExtent;
  /**
   * The explorer's options for the motion (createMarineMotion's): its frame's height (`frameZ`, explorerFrameZ), where its camera looks along z (`focus`), and what it
   * shows (`view`: the island's own frame, at a height), which is also what `unseen` is judged against. Unless given, the card's.
   */
  frameZ?: number; focus?: number; view?: (y: number) => ShownView;
  /** A new level to move to, and when (s): the island grows under the animals. */
  grow?: { level: number; at: number };
  /** The island starts with nobody on it and each species joins in its own turn, placed at once, as the scene's steps bring them in (staging.tsx). */
  oneByOne?: boolean;
};
export type Survey = {
  /** How it lives in the water (marine-bodies.ts): `tuna` for the school's fish. */
  kind: 'bottom' | 'reef' | 'open' | 'tuna';
  /** Samples taken of each model's animals (every swimmer counted, followers too). */
  samples: number;
  /** Samples with some part of the body below the seabed, how many of them were drawn (not faded out on a dive), and the deepest it went (units, 0 if never). */
  clipped: number; clippedSeen: number; worst: number;
  /** Samples with the body closer to the seabed than half its margin (a near miss). */
  grazed: number;
  /** The least room between its lowest point and the seabed, over all samples (units; negative when clipped). */
  leastRoom: number;
  /** Samples with a part of the body inside the island's dry land (in the explorer, any island's, or a cay or rock of the bank). */
  onLand: number;
  /** The samples after the first `SETTLE` seconds, when the animals have swum out from where they started: what `stranded` and `unseen` are counted among. */
  settled: number;
  /** Samples (of the settled ones) where the water was too shallow for its body (its lowest point over the bottom would be above where all but the top fifth of its back must be under the surface): it swims with more of its back out of the water than is natural. */
  stranded: number;
  /** Samples (of the settled ones) of a body drawn (not faded out on a dive) outside what the camera shows at its depth, on a phone's canvas (`ASPECT`; or the explorer's `view`). */
  unseen: number;
  /**
   * Samples (of the settled ones, drawn) with part of its body behind the island as the camera sees it: along its line of sight (the camera looks down
   * from 12 units up and 6 toward the viewer, so for each unit up the sight line comes `SLANT` nearer the viewer), the bottom rises in front of a point of
   * its underside by more than `HIDDEN_SLACK`. A body right against the reef's outer slope on the far side of the island sinks into it so on screen.
   */
  hidden: number; hiddenWorst: number; hiddenWhere?: string;
  /** The animals' middle above the bottom under it ("above": height over the drawn seabed), and below the calm surface ("below": depth under it) (units), at the 10th, 50th and 90th percentile. */
  above: [number, number, number]; below: [number, number, number];
  /** The most its height changed between two frames (units), and the most its pitch did (rad), leaps and the like aside. */
  jump: number; tilt: number;
  /** Where it went most clipped, and where it first stood on land: for a failure message. */
  where?: string; landWhere?: string; grazeWhere?: string;
};

const quantiles = (values: number[]): [number, number, number] => {
  if (!values.length) return [0, 0, 0];
  const sorted = [...values].sort((a, b) => a - b), at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  return [at(.1), at(.5), at(.9)];
};

/** Group sizes the survey gives species that swim in groups: their largest, which is the hardest to keep clear. */
export const groupOf = (model: MarineModel) => { const style = GROUP_STYLES[model]; return style ? 1 + style.places.length : 1; };

/**
 * Every model there is, in scenes of eight (what a page of the island animates), so each meets different neighbors, and
 * a last scene of the species that live differently from the family model they are drawn with (a nurse shark, a guitarfish).
 */
export type SwimScene = { models: MarineModel[]; species: (string | undefined)[] };
const FAMILY_SPECIES: readonly (readonly [MarineModel, string])[] = [
  ['shark', 'nurse-shark'], ['shark', 'tasselled-wobbegong'], ['manta', 'giant-guitarfish'], ['manta', 'munks-devil-ray'],
  ['reef-fish', 'stonefish'], ['reef-fish', 'common-seahorse'], ['reef-fish', 'porcupinefish'],
];
export function swimScenes(): SwimScene[] {
  const models = Object.keys(MOVEMENT) as MarineModel[], scenes: SwimScene[] = [];
  for (let i = 0; i < models.length; i += 8) scenes.push({ models: models.slice(i, i + 8), species: [] });
  scenes.push({ models: FAMILY_SPECIES.map(([model]) => model), species: FAMILY_SPECIES.map(([, species]) => species) });
  return scenes;
}

/** The islands of the explorer's ocean, and which of them has this shape. */
export function archipelago(shape: IslandShape, reach: WaterExtent = EXPLORER.reach) {
  const islands: OceanIsland[] = Object.entries(ISLAND_PLACES).map(([id, [x, z]]) => ({ x, z, habitat: ISLANDS[id as keyof typeof ISLANDS] }));
  return { islands, index: Math.max(0, islands.findIndex((island) => shapeFor(island.habitat) === shape)), reach };
}

/** The explorer's options for a survey of an island at a level: among the others, its own frame, centred, and what a phone's screen (390 x 844) shows as it opens there. */
export function explorerScene(shape: IslandShape, level: number): Pick<SurveyScene, 'explorer' | 'frameZ' | 'focus' | 'view'> {
  const among = archipelago(shape), place = among.islands[among.index];
  const phone = { width: 390, height: 844, level, islands: among.islands.map((island) => [island.x, island.z] as [number, number]) };
  const water = shownWater(phone, islandView(phone, place.x, place.z)), seen = { x: 0, top: 0, bottom: 0, cx: 0 };
  return { explorer: true, frameZ: explorerFrameZ(level), focus: 0, view: (y) => islandShown(water, place.x, place.z, y, seen) };
}

/**
 * The seabed as it is drawn at a point of an island's frame: the water's own triangles (seabed-lattice.ts), the last
 * drawn over a point the one seen. Where nothing is drawn (under the island itself), the height of land.
 */
export function drawnSeabed(level: number, shape: IslandShape, among?: { islands: readonly OceanIsland[]; index: number; reach?: WaterExtent }) {
  return createSeabed(level, shape, among).exact;
}

/**
 * The dry land a body of an island's animals must never be over, in that island's own frame: its own island's at a level, and, swimming among
 * the archipelago's other islands (`among`), theirs and the bank's cays (their dry sand) and rocks. Below 0 inside land.
 */
export function landAt(level: number, shape: IslandShape, among?: { islands: readonly OceanIsland[]; index: number }) {
  const own = shorePolygons(level, 24, shape);
  if (!among || among.islands.length < 2) return (x: number, z: number) => shoreDistance(own, x, z);
  const here = among.islands[among.index];
  // (each other island looked at only near it: its outline's reach, grown with the level, and some to spare)
  const others = among.islands.filter((_, i) => i !== among.index).map((island) => {
    const shoreShape = shapeFor(island.habitat);
    return { dx: island.x - here.x, dz: island.z - here.z, land: shorePolygons(level, 24, shoreShape), reach: islandReach(shoreShape) * islandScale(level) + 2 };
  });
  const bank = archipelagoBank(among.islands)!;
  const specks = [...bank.cays.map((cay) => ({ x: cay.x - here.x, z: cay.z - here.z, r: cay.radius })), ...bank.rocks.map((rock) => ({ x: rock.x - here.x, z: rock.z - here.z, r: rock.size }))];
  return (x: number, z: number) => {
    let d = shoreDistance(own, x, z);
    for (const o of others) if (Math.abs(x - o.dx) < o.reach && Math.abs(z - o.dz) < o.reach) d = Math.min(d, shoreDistance(o.land, x - o.dx, z - o.dz));
    for (const s of specks) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.r);
    return d;
  };
}

/** Seconds a scene runs before `stranded` and `unseen` are counted: the animals start in the first water that is clear of the shallows, and swim out from there. */
export const SETTLE = 8;
/** What the camera's canvas is judged at: a phone's Home card, a little wider than tall (the arrival tests' too). */
const ASPECT = 420 / 390;
/** How much more of its back (units) than the water allows (marine-bodies.ts, `POKE`) may be out of the water before a body counts as stranded: a body held to the edge of its water is a hair either side of it. */
const STRANDED_SLACK = .08;
/** The camera's slant (explorer-view.ts, `seenAt`; the card's camera has the same angle): a point a unit higher is seen this much nearer the viewer. */
const SLANT = 6 / 12.15;
/** How far (units) the bottom may rise in front of a point of a body's underside, seen from the camera, before the body counts as hidden in the island. */
const HIDDEN_SLACK = .05;
/** How far toward the viewer (units) a body's sight line is followed: past where it has risen above any reef. */
const SIGHT = 1.5;
const points = new Float64Array(7 * 3);
/** Which of a hull's points (marine-bodies.ts: its middle, nose and tail, then its sides) are out of sight in a den, a bit each: a moray leaves tail first, and goes in head first. */
const outOfSight = (hide?: readonly number[]) => !hide ? 0 : (hide[0] > .15 ? 4 : 0) | (hide[1] > .15 ? 2 : 0) | (Math.max(hide[0], hide[1]) > .5 ? 0b1111001 : 0);
/** Run `scene` for `seconds` (simulated at 60 Hz), sampling every `every` seconds; one survey per model, and the school's fish as 'tuna'. */
export function surveyScene(scene: SurveyScene, seconds: number, every = .5): Record<string, Survey> {
  const members: MarineMember[] = scene.models.map((model, lane) => ({ model, lane, group: groupOf(model), speciesId: scene.species?.[lane] }));
  const world = scene.explorer ? archipelago(scene.shape, scene.explorer === true ? undefined : scene.explorer) : undefined;
  // (SWIM_CADENCE=30: the swimming at half the steps a second, the quality governor's lever for a phone short of JavaScript time)
  const cadence = Number(process.env.SWIM_CADENCE) || undefined;
  const explorerOptions = { ...(scene.frameZ === undefined ? {} : { frameZ: scene.frameZ }), ...(scene.focus === undefined ? {} : { focus: scene.focus }), ...(scene.view ? { view: scene.view } : {}) };
  const motion = createMarineMotion(scene.oneByOne ? [] : members, scene.level, { shape: scene.shape, seed: scene.seed ?? 0, school: scene.school ?? false, world, cadence, ...explorerOptions });
  if (scene.oneByOne) for (const member of members) motion.add(member, { instant: true });
  // What the animals steer by, and the drawing it is judged against (the same island, level and neighbors).
  let land = landAt(scene.level, scene.shape, world), seabed: Seabed = createSeabed(scene.level, scene.shape, world), drawn = drawnSeabed(scene.level, scene.shape, world);
  const raw: Record<string, { s: Survey; above: number[]; below: number[] }> = {};
  const entry = (name: string, kind: Survey['kind']) => raw[name] ??= {
    s: { kind, samples: 0, clipped: 0, clippedSeen: 0, worst: 0, grazed: 0, leastRoom: Infinity, onLand: 0, settled: 0, stranded: 0, unseen: 0, hidden: 0, hiddenWorst: 0, above: [0, 0, 0], below: [0, 0, 0], jump: 0, tilt: 0 }, above: [], below: [],
  };
  // The bottom under a point as drawn, with what stands on it: the coral heads and rocks, and the steamer. The reef's own animals
  // (octopus, cuttlefish, moray, clownfish) live in and against its rocks and dens: judged without them.
  const bottomAt = (reefAnimal: boolean, x: number, z: number) => drawn(x, z) + (reefAnimal ? Math.max(0, seabed.solid(x, z) - seabed.ground(x, z)) : Math.max(0, seabed.floor(x, z) - seabed.ground(x, z)));
  const judge = (name: string, kind: Survey['kind'], hull: Hull, x: number, y: number, z: number, heading: number, pitch: number, roll: number, shallow: boolean, at: number, seen: boolean, hidden = 0, upright = false) => {
    const e = entry(name, kind), s = e.s;
    hullBottom(hull, x, z, heading, pitch, roll, points);
    const reefAnimal = kind !== 'tuna' && isReefModel(name as MarineModel);
    let room = Infinity;
    for (let i = 0; i < 7; i++) room = Math.min(room, y + points[i * 3 + 1] - bottomAt(reefAnimal, points[i * 3], points[i * 3 + 2]));
    s.samples++;
    // (a great whale or whale shark standing on end is longer than the scene's water is deep: its tail may pass the bottom, acts.ts `deep`)
    if (upright) room = Math.max(room, marginOf(hull));
    if (room < s.leastRoom) { s.leastRoom = room; if (room < 0) s.where = `${name} at (${x.toFixed(2)}, ${z.toFixed(2)}) t=${at.toFixed(1)}s: ${(-room).toFixed(3)} below the bottom, y ${y.toFixed(2)}, bottom ${bottomAt(reefAnimal, x, z).toFixed(2)}`; }
    if (room < 0) { s.clipped++; if (seen) s.clippedSeen++; s.worst = Math.max(s.worst, -room); }
    // (a near miss counts where it is seen: a body sunk on a dive is faded out where it is, and only must not clip)
    if (!reefAnimal && seen && room < marginOf(hull) / 2) { s.grazed++; s.grazeWhere ??= `${name} at (${x.toFixed(2)}, ${z.toFixed(2)}) t=${at.toFixed(1)}s: ${room.toFixed(3)} above the bottom (half its margin is ${(marginOf(hull) / 2).toFixed(3)}), y ${y.toFixed(2)}, pitch ${pitch.toFixed(2)}, roll ${roll.toFixed(2)}`; }
    // Any of the points of its hull inside the island's dry land (what is out of sight in a den aside).
    let inside = false;
    for (let i = 0; i < 7; i++) if (!(hidden & (1 << i)) && land(points[i * 3], points[i * 3 + 2]) < 0) inside = true;
    if (inside) { s.onLand++; s.landWhere ??= `${name} at (${x.toFixed(2)}, ${z.toFixed(2)}) t=${at.toFixed(1)}s`; }
    if (seen && at >= SETTLE) {
      let behind = 0;
      for (let i = 0; i < 7; i++) {
        const px = points[i * 3], py = y + points[i * 3 + 1], pz = points[i * 3 + 2];
        for (let d = .05; d <= SIGHT; d += .05) behind = Math.max(behind, bottomAt(reefAnimal, px, pz + d) - (py + d / SLANT));
      }
      if (behind > HIDDEN_SLACK) { s.hidden++; s.hiddenWhere ??= `${name} at (${x.toFixed(2)}, ${z.toFixed(2)}) t=${at.toFixed(1)}s: ${behind.toFixed(3)} behind the bottom in front of it`; }
      s.hiddenWorst = Math.max(s.hiddenWorst, behind);
    }
    if (at >= SETTLE) s.settled++;
    if (shallow && at >= SETTLE) s.stranded++;
    if (seen && at >= SETTLE) {
      if (scene.view) { const v = scene.view(y); if (Math.abs(x - (v.cx ?? 0)) > v.x || z < v.top || z > v.bottom) s.unseen++; }
      else { const view = viewBounds(y, oceanScale(level), ASPECT); if (Math.abs(x) > view.x || z < view.top || z > view.bottom) s.unseen++; }
    }
    e.above.push(y - drawn(x, z));
    e.below.push(SURFACE_Y - y);
  };
  // A species that lives differently from its family's model is reported by its own name.
  // (a follower in a group is its leader's species)
  const nameOf = (swimmer: { model: MarineModel; leader: number }) => scene.species?.[swimmer.leader] ?? swimmer.model;
  const kindOf = (swimmer: { model: MarineModel; leader: number }) => stanceOf(swimmer.model, scene.species?.[swimmer.leader]).kind;
  let level = scene.level;
  const previous = new Map<number, { y: number; pitch: number }>();
  const steps = Math.round(seconds * 60), every60 = Math.max(1, Math.round(every * 60));
  for (let step = 1; step <= steps; step++) {
    motion.step(1 / 60, true);
    if (scene.grow && step === Math.round(scene.grow.at * 60)) {
      motion.setLevel(scene.grow.level);
      level = scene.grow.level;
      land = landAt(scene.grow.level, scene.shape, world);
      seabed = createSeabed(scene.grow.level, scene.shape, world);
      drawn = drawnSeabed(scene.grow.level, scene.shape, world);
    }
    // Between frames, how far each drawn animal moves up or down and tips: no popping (a leap, a breath and the like aside; and an animal
    // sunk on a dive, which follows the bottom down to as far as the water lets it sink, fading as it goes).
    for (const swimmer of motion.swimmers) {
      const pose = motion.get(swimmer.lane);
      if (!pose) continue;
      const dive = motion.dive(swimmer.lane), y = pose.y + dive.y, was = previous.get(swimmer.lane);
      if (was && pose.air < .05 && dive.y > -.05) {
        const s = entry(nameOf(swimmer), kindOf(swimmer)).s;
        s.jump = Math.max(s.jump, Math.abs(y - was.y));
        s.tilt = Math.max(s.tilt, Math.abs(pose.pitch - was.pitch));
      }
      previous.set(swimmer.lane, { y, pitch: pose.pitch });
    }
    if (step % every60) continue;
    const at = step / 60;
    for (const swimmer of motion.swimmers) {
      const pose = motion.get(swimmer.lane);
      if (!pose) continue;
      const dive = motion.dive(swimmer.lane);
      // Counted whether or not it is drawn (out of sight on a dive it must still be above the bottom); `seen` says which.
      // (the reef's own animals, in the shallows by habit, have no such limits to ask)
      const inside = motion.inspect(swimmer.lane), limits = inside?.bottom, move = inside?.move?.id;
      judge(nameOf(swimmer), kindOf(swimmer), hullOf(swimmer.model), pose.x, pose.y + dive.y, pose.z, pose.heading, pose.pitch, pose.bank, !!limits && pose.air < .05 && limits.lo - limits.hi > POKE * hullTop(hullOf(swimmer.model), pose.pitch, pose.bank) + STRANDED_SLACK, at, dive.opacity > .05, outOfSight(pose.hide), !!move && move in ACTS && !!ACTS[move as keyof typeof ACTS].deep);
    }
    const school = motion.school;
    if (school) {
      for (let i = 0; i < school.size; i++) judge('tuna', 'tuna', TUNA_HULL, school.pose.x[i], school.pose.y[i], school.pose.z[i], school.pose.heading[i], school.pose.pitch[i], school.pose.roll[i], SURFACE_Y - school.pose.y[i] < TUNA_HULL.crest, at, true);
    }
  }
  const out: Record<string, Survey> = {};
  for (const [name, { s, above, below }] of Object.entries(raw)) out[name] = { ...s, above: quantiles(above), below: quantiles(below), leastRoom: Number.isFinite(s.leastRoom) ? s.leastRoom : 0 };
  return out;
}

/**
 * What a survey of a scene says is wrong, as plain sentences (none when it is all right): every body clear of the
 * bottom (the reef's own animals aside, which lie on it, a hair clear) and of the island's dry land, none grazing
 * the bottom closer than half its margin, no pitch or height that jumps between frames.
 */
export function clearFailures(surveys: Record<string, Survey>, where: string) {
  const failures: string[] = [];
  for (const [name, s] of Object.entries(surveys)) {
    if (s.clipped) failures.push(`${where}: ${s.where} (${s.clipped} of ${s.samples} samples)`);
    if (s.onLand) failures.push(`${where}: ${name} in the island's dry land, first ${s.landWhere} (${s.onLand} samples)`);
    if (s.grazed) failures.push(`${where}: ${name} grazed the bottom ${s.grazed} times, within ${s.leastRoom.toFixed(3)} of it, first ${s.grazeWhere}`);
    if (s.jump > .08) failures.push(`${where}: ${name} jumped ${s.jump.toFixed(3)} up or down between two frames`);
    if (s.tilt > .05) failures.push(`${where}: ${name} tipped ${s.tilt.toFixed(3)} rad between two frames`);
  }
  return failures;
}
