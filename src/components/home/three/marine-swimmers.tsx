import { useContext, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Group } from 'three';
import { scatters } from '@/lib/ambient-life';
import type { IslandShape } from '@/lib/island-outline';
import { GROUP_BUDGET, groupSizes } from '@/lib/marine-groups';
import { createMarineMotion, MOVEMENT, type MarineMember, type MarineMotion, type ShownView } from '@/lib/marine-motion';
import type { MoveId } from '@/lib/special-moves';
import { islandShown, seenAt, type PoseBoard, type SeenAnimal, type ShownWater, type SwimmerPose } from '@/lib/explorer-view';
import { runSliced } from '@/lib/slices';
import type { OceanIsland } from '@/lib/seabed';
import type { WaterExtent } from '@/lib/seabed-lattice';
import { oceanScale, worldFor } from '@/lib/steering';
import type { MarineModels } from './marine-loader';
import { AnimatedMarine, measureMarine } from './animated-marine';
import { clearMovers, KELP_MOVERS, KelpMoversContext, setKelpMover } from './kelp-movers';
import { MarineShadows } from './marine-shadows';
import { MarineSplashes } from './marine-splashes';
import { projectPoint } from './project-point';
import { ReefAnemones } from './reef-anemone';
import { ReefRocks } from './reef-rocks';
import { useSceneQuality } from './scene-quality';
import { STAGE } from './stager';
import { useSteps } from './staging';
import { TunaSchoolMesh } from './tuna-school-mesh';
import { VisitingMarlin } from './visiting-marlin';
import { onScreen } from './view-cull';
import { EXPLORER_MARKS, SceneMarksContext } from './scene-marks';
import { perfReport } from '@/lib/perf-report';
import { JS_LEVELS, swimCadence } from '@/lib/quality-governor';
import { useGovernor } from './governor';
import { useFrameRate } from './frame-pacer';
import { createSteadySteps, drawPaceOf, focusBoardFor, IslandFocusContext, leaping, screenShare, type FocusEntry } from './island-focus';

/** Tuning overlay (EXPO_PUBLIC_MARINE_DEBUG=1, then restart Metro with --clear), loaded only when switched on. */
const MarineDebug: ComponentType<{ motion: MarineMotion }> | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- deliberate: a static import would load the overlay even when it is off
  process.env.EXPO_PUBLIC_MARINE_DEBUG === '1' ? require('./marine-debug').MarineDebug : null;

/**
 * Drawn once per app launch: where the tuna school starts, the great white's chances, the dolphins'
 * leaps and how many swim in each group differ each visit.
 */
const SEED = Math.random();
/**
 * Simulation steps a second, forced (EXPO_PUBLIC_MOTION_CADENCE=30, restart Metro with --clear): for measuring; otherwise the rate the picture is
 * drawn at, on the quality governor's JavaScript level (quality-governor.ts `swimCadence`).
 */
const FORCED_CADENCE = Number(process.env.EXPO_PUBLIC_MOTION_CADENCE) || 0;
/** For reviewing leaps: EXPO_PUBLIC_DOLPHIN_LEAPS=1 (restart Metro with --clear) makes every breath with room for one a leap. */
const LEAP = process.env.EXPO_PUBLIC_DOLPHIN_LEAPS === '1' ? 1 : undefined;
/**
 * For reviewing special moves (special-moves.ts): EXPO_PUBLIC_SPECIAL_MOVES=humpback-breach,tail-slap (restart Metro with --clear) makes
 * only those, twenty times as often (still one at a time, each when there is room for it); `all` for every one.
 */
const SPECIAL = process.env.EXPO_PUBLIC_SPECIAL_MOVES;
const MOVES = SPECIAL ? { rate: 20, only: SPECIAL === 'all' ? undefined : SPECIAL.split(',') as MoveId[] } : undefined;

/** One of the island's species: on it, or `leaving` at the end of its turn (sanctuary-scene.tsx, Lineup in swimming.ts). */
type Resident = MarineMember & { id: string; onPress: () => void; leaving?: boolean };

/**
 * Where the "New" tag goes, called every frame for the overlay outside the canvas (sanctuary-scene.tsx):
 * the animal's point on screen (px from the canvas's top left) and whether it is in view.
 */
export type TagAnchor = (x: number, y: number, inView: boolean) => void;

/** New discoveries arriving (see useDiscoveryMoments): who waits out of sight, who comes in now, and the tag. */
export type Arrivals = {
  /** Species waiting to arrive (the tuna school's species included): out of sight until their turn. */
  waiting: readonly string[];
  /** The species to bring in now (the school, if it is one of the school's species), or null. */
  now: string | null;
  /** Put arrivals straight in their places (reduced motion, or the scene paused). */
  instant: boolean;
  /** The scene is on screen: the school is only ever moved out of sight while it isn't. */
  visible: boolean;
  /** Called once the species brought in has arrived. */
  onArrived: (speciesId: string) => void;
  /** The species (or school species) the "New" tag follows, and where to write its position. */
  tag: { speciesId: string; anchor: TagAnchor } | null;
};

const scratch = { x: 0, y: 0 };
const MOVING = { hideInPicture: true };
const NO_IDS: readonly string[] = [];
/** How long the tuna school reads as one body, for the explorer's zoom on it (units: its tap area's reach, twice). */
const SCHOOL_LENGTH = 1.6;
/**
 * How long (s) an animal takes to come into view where it swims, when it joins a scene already on show only now (its model has just loaded, or its
 * step of the building has just come): a short fade up out of the blue, on a first visit as on an island built before, rather than a slow rise from
 * the deep. Home's first animals are there sooner, swimming.
 */
export const QUICK_EMERGE_SECONDS = .6;
/** How long (ms) after the next species is known its water is begun ahead (the first turn is 18 s or more after a scene starts), and the slices. */
const PREPARE_AFTER_MS = 4000, PREPARE_SLICE_MS = 6;

/**
 * Where each of an island's animals drawn now (not faded into a dive) is seen in the ocean (world x, and the depth at the water's level it
 * shows at: seenAt), and how far its body reaches; the tuna school's middle too; each marked with the island (`island`, its index). For the
 * explorer's zoom toward life (lifeNear), asked only when a zoom is (it makes a list).
 */
export function animalsSeen(motion: MarineMotion | undefined, placeX: number, placeZ: number, island?: number) {
  const seen: SeenAnimal[] = [];
  if (!motion) return seen;
  for (const { model, lane } of motion.swimmers) {
    const pose = motion.get(lane), dive = motion.dive(lane);
    if (!pose || dive.opacity < .5) continue;
    seen.push({ x: placeX + pose.x, z: placeZ + seenAt(pose.z, pose.y + dive.y), r: MOVEMENT[model]?.halfLength ?? .5, island });
  }
  const hit = motion.school?.hitArea;
  if (hit) seen.push({ x: placeX + hit.x, z: placeZ + seenAt(hit.z, hit.y), r: .8, island });
  return seen;
}

/**
 * The simulation's options in the explorer (createMarineMotion's `frameZ`, `focus` and `view`): its own frame (no haze), centred on the island
 * as its camera is (no card focus), and what its camera shows, at a body's height, in the island's own frame. Home's card passes none.
 */
function explorerOptions(explorer: { frameZ: number; shows?: () => ShownWater; x: number; z: number } | undefined) {
  if (!explorer) return {};
  const { frameZ, shows, x, z } = explorer;
  // (one answer, written over: an animal swimming off asks every step)
  const seen = { x: 0, top: 0, bottom: 0, cx: 0 };
  return { frameZ, pursuits: true, focus: 0, ...(shows ? { view: (y: number): ShownView => islandShown(shows(), x, z, y, seen) } : {}) };
}

/**
 * The animals and the tuna school. A species that swims in a group (marine-groups.ts) is drawn as
 * several animals, all opening its one page; `onSchoolPress` makes the school one tap target too.
 */
export function MarineSwimmers({ residents, models, active, level = 1, school = false, onSchoolPress, schoolSpecies = [], arrivals, tapScale, shape = 'reef', world, explorer, swimming, unseen = false, upcoming, poses, selected, zen, schoolIds = NO_IDS }: {
  residents: Resident[]; models: MarineModels; active: boolean; level?: number; onSchoolPress?: () => void;
  /**
   * The scene's pose board (explorer-view.ts createPoseBoard): this island's swimming answers on it for where each of its species is now (its
   * group's leader, in the ocean: its island's place added, the same sums as the "New" tag's), for the explorer to follow one met and a tap no
   * animal took to find the one it nearly hit. `schoolIds`: the species logged here that the tuna school shows, answered for by the school.
   */
  poses?: PoseBoard; selected?: string; schoolIds?: readonly string[];
  zen?: ReturnType<typeof import('@/lib/explorer-view').createZenDrift>;
  /** Where the explorer keeps every island's swimming, by island (`key`), to find its animals when it zooms toward life (sanctuary-scene.tsx). */
  swimming?: { all: Map<string, MarineMotion>; key: string };
  /**
   * The explorer's (full screen, a camera of its own with no haze; Home's card leaves it out): the frame its animals keep to
   * (`frameZ`, explorerFrameZ in explorer-view.ts), what its camera shows of the water now (`shows`, world units: arrivals and departures
   * are judged against it), and where this island's middle is in the ocean (`x`, `z`). Read when a simulation starts, as `world` is.
   */
  explorer?: { frameZ: number; shows?: () => ShownWater; x: number; z: number };
  /** The species that comes on at this island's next turn, if any: its water is worked out ahead (`prepare`). */
  upcoming?: { model: MarineMember['model']; speciesId: string } | null;
  /** The scene isn't on show yet (Home's picture of it still covers it): an animal joining is simply there, rather than swimming in. */
  unseen?: boolean;
  /** The island they swim around (its own outline and size). */
  shape?: IslandShape;
  /** With several islands in the ocean (the explorer): all of them and which this is, for the bank between them that shapes the seabed under the animals. */
  world?: { islands: readonly OceanIsland[]; index: number; reach?: WaterExtent };
  /** How much larger tap targets are than the animals need at the first level's zoom: the level's pullback unless set (the explorer's zoom, tapScaleAt). */
  tapScale?: number;
  /** Whether the tuna school swims here (a tuna is logged). */
  school?: boolean;
  /** The species the tuna school shows (logged tuna): a new one arrives with the whole school. */
  schoolSpecies?: readonly string[];
  arrivals?: Arrivals;
}) {
  const lite = useSceneQuality() === 'lite';
  // (the performance report counts how animals come on: at once while on show is a pop)
  const reportAs = useContext(SceneMarksContext) === EXPLORER_MARKS ? 'explorer' : 'home';
  const size = useThree((state) => state.size), invalidate = useThree((state) => state.invalidate);
  const aspect = size.width / Math.max(1, size.height);
  // Group members come from a budget of their own, smaller where the GPU is emulated.
  const budget = lite ? GROUP_BUDGET.lite : GROUP_BUDGET.full;
  // Who waits out of sight is read when an animal joins (and when a simulation starts), so a change to it never restarts one.
  const waiting = arrivals?.waiting ?? [];
  const schoolPending = waiting.some((id) => schoolSpecies.includes(id));
  const holdable = schoolPending && !arrivals?.visible && !arrivals?.instant;
  // The islands are read only when a simulation starts, like who is waiting: the same islands in the same places (and the same explorer's frame) keep it.
  const places = world || explorer ? JSON.stringify({ islands: world?.islands, index: world?.index, frameZ: explorer?.frameZ, shown: !!explorer?.shows }) : '';
  /** What the simulation has of each species: its lane, model and group size, and whether it was sent off at the end of its turn. */
  type Joined = { lane: number; model: MarineMember['model']; group: number; leaving: boolean };
  // The animals the scene may have so far: one more with each step (staging.tsx), the swimming itself starting with none, so that no
  // one task builds them all; all of them at once where nothing stages the scene.
  const room = useSteps(STAGE.animal, residents.filter((r) => !r.leaving && models[r.model]).length);
  const start = () => {
    // Those on the island now whose models are loaded (the rest join as theirs arrive), each in a group sized within the budget: all of
    // them sized together, as if they all joined now, though only the first `room` do (the others keep the size planned for them).
    const ready = residents.filter((r) => !r.leaving && models[r.model]);
    const sizes = groupSizes(ready, budget, SEED);
    const plan = new Map(ready.map((r, i) => [r.id, sizes[i]] as const));
    const present = ready.slice(0, room);
    const joined = new Map<string, Joined>(present.map((r, i) => [r.id, { lane: r.lane, model: r.model, group: sizes[i], leaving: false }]));
    const members = present.map((r, i): MarineMember => ({ model: r.model, lane: r.lane, group: sizes[i], speciesId: r.id }));
    const arriving = present.filter((r) => waiting.includes(r.id)).map((r) => r.lane);
    const motion = createMarineMotion(members, level, { school, seed: SEED, leap: LEAP, moves: MOVES, arriving, shape, world, fitsAction: poses?.fitsAction, ...explorerOptions(explorer) });
    // A new tuna brings the whole school in, from out of sight (only ever before the scene is shown).
    if (holdable) motion.holdSchool(aspect);
    // Those on the island whose models are still loading (`late`), and those of them that came on show emerging (`emerging`, their lanes).
    return { motion, joined, late: new Set<string>(), emerging: new Set<number>(), plan };
  };
  // One simulation for the scene's life (a school of tuna swims with them, src/lib/tuna-school.ts). Species come and go
  // in it one at a time, the others carrying on as they were: one whose turn ends swims off out of the view, the next
  // swims in from the open sea, a new discovery arrives, a deleted one is gone. A new level reshapes the island and widens
  // the ocean around the same animals rather than starting over. The school joining (a tuna logged) or leaving (its last
  // sighting deleted) starts one again, and so does another island (Home's card shows one island at a time).
  const [simulation, setSimulation] = useState(() => ({ school, shape, places, ...start() }));
  let { motion, joined, late, emerging, plan } = simulation;
  if (simulation.school !== school || simulation.shape !== shape || simulation.places !== places) {
    ({ motion, joined, late, emerging, plan } = start());
    setSimulation({ school, shape, places, motion, joined, late, emerging, plan });
  }
  // Bring the simulation in step with who is on the island (applying the same changes twice changes nothing).
  const wanted = new Map(residents.filter((r) => models[r.model]).map((r) => [r.id, r]));
  for (const [id, had] of [...joined]) {
    const now = wanted.get(id);
    // Gone from the collection (or, rarely, back from leaving, or in another lane): off the island at once.
    if (!now || now.lane !== had.lane || now.model !== had.model || (had.leaving && !now.leaving)) { motion.remove(had.lane); joined.delete(id); }
    else if (now.leaving && !had.leaving) { motion.depart(had.lane, { aspect, instant: !!arrivals?.instant || !active }); had.leaving = true; }
  }
  for (const r of residents) if (!r.leaving && !models[r.model]) late.add(r.id);
  let admitted = [...joined.values()].filter((j) => !j.leaving).length;
  for (const [id, r] of wanted) {
    if (joined.has(id) || r.leaving) continue;
    // Its step has not come yet: it joins when it does, as one whose model arrived late does.
    if (admitted >= room) { late.add(id); continue; }
    admitted++;
    // Its group's size within what the budget has left. A newcomer (another's turn ended) swims in from the open sea, a new
    // discovery waits for its turn to arrive; one already on the island whose model has only now loaded (or whose step has only now come)
    // fades into view where it swims (QUICK_EMERGE_SECONDS). Before the scene is on show, or with the scene still, it is simply there.
    // (one sized with the others as they started keeps its size; any other gets what the others, and those still to join, leave of the budget)
    const used = [...joined.values()].reduce((sum, j) => sum + j.group - 1, 0) + [...plan].reduce((sum, [who, size]) => sum + (!joined.has(who) && wanted.has(who) ? size - 1 : 0), 0);
    const group = plan.get(id) ?? groupSizes([{ id, model: r.model }], Math.max(0, budget - used), SEED)[0];
    plan.delete(id);
    const held = waiting.includes(id), lateModel = late.delete(id) && !held, still = !!arrivals?.instant || !active || unseen;
    motion.add({ model: r.model, lane: r.lane, group, speciesId: id }, { aspect, waiting: held, instant: still || lateModel });
    if (lateModel && !still) emerging.add(r.lane);
    perfReport.count(`${reportAs}: animals ${still ? 'joined unseen or still' : held ? 'waiting to arrive' : !lateModel ? 'swam in' : 'faded into view'}`);
    joined.set(id, { lane: r.lane, model: r.model, group, leaving: false });
  }
  // An animal that has swum off is taken out of the scene's list.
  const [, redraw] = useState(0);
  const roster = useRef(motion.version);
  useEffect(() => { motion.setLevel(level); }, [motion, level]);
  // The explorer's list of every island's swimming (for zooming toward life) has this one's while it swims.
  const all = swimming?.all, key = swimming?.key;
  useEffect(() => zen?.connect(motion), [zen, motion]);
  useEffect(() => {
    if (!all || key === undefined) return;
    all.set(key, motion);
    return () => { if (all.get(key) === motion) all.delete(key); };
  }, [all, key, motion]);
  // How far the explorer's water reaches changes with its window, never the animals.
  const reach = JSON.stringify(world?.reach ?? null);
  useEffect(() => { motion.setReach(JSON.parse(reach) ?? undefined); }, [motion, reach]);
  // The species whose turn comes next on this island: its water (the fields of where its body fits, the costly part of joining) is worked
  // out ahead, and what its model measures as an animal of it mounts, a few milliseconds at a time and a little after the scene has settled,
  // so that its turn costs no long task. (Should the turn come first, it is all worked out as it joins, as it always was.)
  const nextModel = upcoming?.model, nextSpecies = upcoming?.speciesId, nextGltf = nextModel ? models[nextModel] : undefined;
  useEffect(() => {
    if (!nextModel || !nextSpecies) return;
    let stopped = false;
    const ahead = function* () {
      yield* motion.prepare({ model: nextModel, speciesId: nextSpecies });
      if (nextGltf) { yield; yield* measureMarine(nextModel, nextGltf); }
    };
    const wait = setTimeout(() => { runSliced(ahead(), { slice: PREPARE_SLICE_MS, stop: () => stopped }).catch(() => {}); }, PREPARE_AFTER_MS);
    return () => { stopped = true; clearTimeout(wait); };
  }, [motion, nextModel, nextSpecies, nextGltf]);

  // A new tuna logged while the scene was away: the school steps out of sight to arrive.
  useEffect(() => {
    if (holdable && motion.school?.arriving === null) motion.holdSchool(aspect);
  }, [holdable, motion, aspect]);

  // Bring in the species whose turn it is.
  const now = arrivals?.now ?? null, instant = !!arrivals?.instant, onArrived = arrivals?.onArrived;
  const lane = now === null ? undefined : residents.find((r) => r.id === now)?.lane;
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (!now) return;
    reported.current = null;
    let done: boolean;
    if (schoolSpecies.includes(now)) {
      motion.releaseSchool();
      done = !motion.school?.arriving;
    } else {
      const arrival = lane === undefined ? null : motion.arrival(lane);
      if (lane !== undefined && arrival?.stage === 'offstage') motion.arrive(lane, { aspect, instant });
      // Nothing to swim in (not waiting, or already here), or placed at once: it has arrived.
      done = lane === undefined || !arrival || instant || arrival.stage === 'arrived';
    }
    if (done) {
      reported.current = now;
      onArrived?.(now);
      invalidate();
    }
  }, [now, lane, instant, motion, schoolSpecies, aspect, invalidate, onArrived]);

  // Advance the whole school before its individual meshes read their poses; while none of the island's water is
  // on screen (the explorer looking at another island), its animals rest where they are.
  const camera = useThree((state) => state.camera), scene = useThree((state) => state.scene);
  const origin = useRef<Group>(null), middle = useMemo(() => ({ x: 0, y: 0, z: 0 }), []);
  // The report's "animals drawn": how many of this island's were drawn in a recent frame (each animal's group is shown only while it is on
  // screen and not deep in a dive, animated-marine.tsx), counted every few seconds (perf-report.ts SAMPLE_EVERY).
  const drawn = useRef<Group>(null);
  useEffect(() => perfReport.gauge(reportAs, 'Animals drawn (a recent frame)', () => drawn.current?.children.reduce((n, child) => n + (child.visible ? 1 : 0), 0) ?? 0), [reportAs]);
  // Home's island with no animals (a new diver's): "all its animals present" waits for no first animal, which would never come.
  const none = residents.length === 0;
  useEffect(() => { if (reportAs === 'home') perfReport.alone('home-animals', none); }, [reportAs, none]);
  const inView = useRef(true);
  // The swimming steps 30 times a second while nothing moves the view (what is drawn between two steps is worked out from both), 60 under a
  // finger, while the view eases and on a canvas drawn at every refresh. The quality governor's JavaScript ladder (quality-governor.ts) may
  // ask for fewer: 20 a second on an island off focus (the one filling most of the screen is in focus), then 30 under a finger too. A change
  // of rate never moves what is drawn (island-focus.ts).
  const governor = useGovernor(), fps = useFrameRate(), pace = drawPaceOf(scene);
  const area = useMemo(() => worldFor(level), [level]);
  const board = useMemo(() => focusBoardFor(scene), [scene]);
  const focus = useMemo<FocusEntry>(() => ({ share: 0, focused: true }), []);
  useEffect(() => { board.join(focus); return () => board.leave(focus); }, [board, focus]);
  const steps = useMemo(() => createSteadySteps(motion), [motion]);
  useFrame((_, delta) => {
    if (origin.current) {
      const at = origin.current.matrixWorld.elements;
      middle.x = at[12]; middle.y = at[13]; middle.z = at[14];
      inView.current = onScreen(camera, middle, area.x + 2, area.z + 2);
      board.judge(focus, screenShare(camera, middle, area.x, area.z));
    }
    const js = governor?.jsCurrent() ?? JS_LEVELS[0];
    // (whether one of its animals leaps is looked at only where it could matter: an island off focus on a rung that slows it)
    const cadence = FORCED_CADENCE || swimCadence(js, fps, pace.quick, focus.focused, !focus.focused && js.offFocus > 0 && leaping(motion));
    if (inView.current) steps.step(delta, active, cadence);
    if (motion.version !== roster.current) { roster.current = motion.version; redraw(motion.version); }
  }, -1);
  // Tell the island where the animals are, so its kelp makes way for them and its fish scatter from those swimming through (the first in
  // sight take the slots); gone, they leave nothing behind.
  const movers = useContext(KelpMoversContext);
  const subject = selected && (shape === 'kelp' || shape === 'mangrove')
    ? residents.find(r => r.id === selected && !r.leaving) : undefined;
  useEffect(() => () => { if (movers) clearMovers(movers); }, [movers]);
  useFrame((_, delta) => {
    if (!movers || !inView.current) return;
    const chase = motion.pursuit();
    if (chase?.bait) {
      movers.bait.set(chase.bait.x, chase.bait.z, chase.hx, chase.hz);
      movers.flight.set(chase.run, chase.split, 0, 0);
    } else if (active && (movers.flight.x || movers.flight.y)) {
      // A tap or a dive can interrupt a chase. Let scattered fish swim
      // back into formation rather than snapping back on that frame.
      const recover = Math.exp(-3 * Math.min(delta, .05));
      movers.flight.multiplyScalar(recover);
      if (movers.flight.x + movers.flight.y < .001) movers.flight.set(0, 0, 0, 0);
    }
    if (subject) {
      const pose = motion.get(subject.lane), m = MOVEMENT[subject.model];
      if (pose && m) {
        const dive = motion.dive(subject.lane);
        movers.focus.follow(subject.id, pose, dive.y, dive.opacity, m.halfLength, m.halfWidth, active ? delta : 1);
      } else movers.focus.clear();
    } else movers.focus.release(active ? delta : 1);
    let slot = 0;
    for (const { model, lane } of motion.swimmers) {
      if (slot >= KELP_MOVERS) break;
      const pose = motion.get(lane), dive = motion.dive(lane), m = MOVEMENT[model];
      if (!pose || !m || dive.opacity < .3) continue;
      // Its body: most of its length, and its girth (its footprint's half width less the fins, plus a little room).
      setKelpMover(movers, slot++, pose.x, pose.y + dive.y, pose.z, pose.heading, m.halfLength * .85, m.halfWidth * .7 + .05, scatters(m.habitat));
    }
    for (; slot < KELP_MOVERS; slot++) movers.value[slot * 2].w = 0;
  }, -1);
  // Report an arrival, and place the tag over the animal it follows.
  useFrame(() => {
    if (now && reported.current !== now) {
      const done = schoolSpecies.includes(now) ? !motion.school?.arriving : lane !== undefined && motion.arrival(lane)?.stage === 'arrived';
      if (done) { reported.current = now; onArrived?.(now); }
    }
    const tag = arrivals?.tag;
    if (!tag) return;
    if (schoolSpecies.includes(tag.speciesId) && motion.school) {
      const hit = motion.school.hitArea;
      projectPoint(camera, hit.x, hit.y, hit.z, scratch);
    } else {
      const tagged = residents.find((r) => r.id === tag.speciesId)?.lane;
      const pose = tagged === undefined ? undefined : motion.get(tagged);
      if (tagged === undefined || !pose) return;
      projectPoint(camera, pose.x, pose.y + motion.dive(tagged).y, pose.z, scratch);
    }
    tag.anchor((scratch.x + 1) / 2 * size.width, (1 - scratch.y) / 2 * size.height, Math.abs(scratch.x) < 1 && Math.abs(scratch.y) < 1);
  });
  // On the scene's pose board while it swims: where each of this island's species is now, read every frame for the one the explorer follows (from
  // what this render had, kept in a ref: nothing is made per frame), and the species on it for a tap no animal took.
  const said = useRef({ residents, motion, schoolIds, school });
  useEffect(() => { said.current = { residents, motion, schoolIds, school }; });
  const inExplorer = !!explorer;
  useEffect(() => {
    if (!active || !poses || !inExplorer) return;
    return poses.onEncounter((id, notify) => {
      const { residents: here, motion: swim, schoolIds: tuna, school: schooling } = said.current;
      if (schooling && tuna.includes(id)) return swim.encounter('school');
      const resident = here.find((r) => r.id === id && !r.leaving);
      if (!resident) return null;
      const result = swim.encounter(resident.lane, notify);
      // The leap can still be called off. Its actual takeoff supplies the label.
      return notify && swim.framing(resident.lane) ? null : result;
    }, motion.cancelEncounter);
  }, [active, poses, inExplorer, motion]);
  useEffect(() => {
    if (!poses) return;
    return poses.join({
      species: () => {
        const { residents: here, motion: swim, schoolIds: tuna, school: schooling } = said.current;
        return [...here.filter((r) => !!swim.get(r.lane)).map((r) => r.id), ...(schooling && swim.school ? tuna : [])];
      },
      pose: (id: string, out: SwimmerPose) => {
        const { residents: here, motion: swim, schoolIds: tuna, school: schooling } = said.current;
        if (schooling && swim.school && tuna.includes(id)) {
          const hit = swim.school.hitArea;
          out.x = middle.x + hit.x; out.y = middle.y + hit.y; out.z = middle.z + hit.z; out.heading = hit.heading;
          // (its tap area's oval: as far along it and across it as the oval reaches from its middle)
          out.length = SCHOOL_LENGTH; out.halfLength = hit.along; out.halfWidth = hit.across; out.kind = 'school';
          out.seen = true; out.arriving = swim.school.arriving !== null;
          return true;
        }
        let at = -1;
        for (let i = 0; i < here.length; i++) if (here[i].id === id) { at = i; break; }
        if (at < 0) return false;
        const { lane, model } = here[at], pose = swim.get(lane);
        if (!pose) return false;
        const dive = swim.dive(lane), arrival = swim.arrival(lane), m = MOVEMENT[model];
        out.x = middle.x + pose.x; out.y = middle.y + pose.y + dive.y; out.z = middle.z + pose.z; out.heading = pose.heading;
        out.halfLength = m ? m.halfLength : .5; out.halfWidth = m ? m.halfWidth : .5; out.kind = 'swimmer';
        out.length = 2 * Math.max(out.halfLength, out.halfWidth);
        const shot = swim.framing(lane);
        out.wide = !!shot;
        out.actionSpan = shot ? swim.actionSpan(lane) : undefined;
        if (shot) {
          // Keep the shot on the waterline through takeoff. Hold the midpoint
          // through the splash and let the animal swim out of it on recovery.
          let weight = 0;
          if (shot !== true) {
            if (shot.stage === 'build') weight = Math.min(1, shot.since / shot.config.build);
            else if (shot.stage === 'air') weight = 1;
            else if (shot.stage === 'reentry') weight = Math.max(0, 1 - shot.since / shot.config.reentry);
            out.aimX = out.x + (middle.x + (shot.exitX + shot.landX) / 2 - out.x) * weight;
            out.aimZ = out.z + (middle.z + (shot.exitZ + shot.landZ) / 2 - out.z) * weight;
          } else { out.aimX = out.x; out.aimZ = out.z; }
        }
        // (in sight: not faded into the deep, as one sounding out is, nor still out of sight waiting to come)
        out.seen = dive.opacity >= .5 && arrival?.stage !== 'offstage';
        out.arriving = !!arrival && arrival.stage !== 'arrived';
        return true;
      },
    });
  }, [poses, middle]);
  const byLane = new Map(residents.map((resident) => [resident.lane, resident]));
  const taps = tapScale ?? oceanScale(level);
  // The reef's rocks: two dens for each moray, a rock for each octopus; an anemone for each pair of clownfish, for each place
  // laid out: one left by an animal whose turn has ended stays drawn for the next of its kind (the reef animals keep clear of it);
  // a deleted species' place goes (reef-life.ts, `placed`).
  const { morays, octopuses, anemones } = motion.reef?.placed ?? { morays: 0, octopuses: 0, anemones: 0 };
  return <IslandFocusContext.Provider value={focus}>
    <group ref={origin} />
    {/* What moves is left out of the picture kept for the next launch (scene-snapshot.ts, stillOnly): it would be elsewhere by the time the live scene takes over. */}
    <group userData={MOVING}>
    <group ref={drawn}>
    {motion.swimmers.map((swimmer) => {
      const resident = byLane.get(swimmer.leader);
      return resident && models[swimmer.model] && <AnimatedMarine key={`${resident.id}:${swimmer.index}`}
        model={swimmer.model} lane={swimmer.lane} gltf={models[swimmer.model]!}
        active={active} population={residents.length} motion={motion} onPress={resident.onPress} tapScale={taps}
        emerge={emerging.has(swimmer.leader) ? QUICK_EMERGE_SECONDS : false} />;
    })}
    </group>
    {/* Their soft shadows on the sand of the shallows (full quality). */}
    {!lite && <MarineShadows motion={motion} count={motion.swimmers.length} inView={inView} />}
    <MarineSplashes motion={motion} lite={lite} />
    {explorer && shape === 'reef' && !none && <VisitingMarlin motion={motion} lite={lite} inView={inView} />}
    {motion.school && <TunaSchoolMesh school={motion.school} onPress={onSchoolPress} inView={inView} />}
    </group>
    {morays + octopuses > 0 && <ReefRocks level={level} morays={morays} octopuses={octopuses} shape={shape} />}
    {anemones > 0 && <ReefAnemones level={level} count={anemones} shape={shape} />}
    {MarineDebug && <MarineDebug motion={motion} />}
  </IslandFocusContext.Provider>;
}
