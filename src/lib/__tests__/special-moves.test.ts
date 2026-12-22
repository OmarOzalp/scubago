import { expect, test } from '@jest/globals';
import { flatSeabed } from '../../test-support/flat-seabed';
import { shorePolygons, shoreDistance } from '../island-outline';
import { createMarineMotion, MOVEMENT, type MarineMember, type MarineMotion } from '../marine-motion';
import { GREAT_WHITE_BREACH, HUMPBACK_BREACH, MANTA_LEAP, ORCA_BREACH, PORPOISE, type BreachConfig } from '../breach';
import { OCEAN } from '../ocean';
import { restingPose, swing, track, type Act, type ActPose } from '../acts';
import { ENCOUNTER_LABELS, SIGNATURES, type Encounter } from '../encounters';
import { SPECIES_MOVE_IDS, SPECIES_MOVES } from '../species-moves';
import { ACTS, FLUKES_UP, nextMoveIn, pickMove, SCHEDULE, SPECIAL_MOVES, type ActId, type LeapMove, type MoveId } from '../special-moves';
import { viewHeight, worldFor, wrap } from '../steering';
import type { MarineModel } from '../swimming';

test('great white cruises faster than the other big sharks but under the mako, and bursts', () => {
  const gw = MOVEMENT['great-white-shark'];
  expect(gw.cruise).toBeGreaterThanOrEqual(.54);
  expect(gw.cruise).toBeLessThan(MOVEMENT['shortfin-mako'].cruise);
  for (const other of ['tiger-shark', 'galapagos-shark', 'grey-reef-shark', 'bull-shark'] as const) expect(gw.cruise).toBeGreaterThan(MOVEMENT[other]?.cruise ?? 0);
  expect(gw.surge).toBeGreaterThanOrEqual(.3);
  expect(gw.pause).toBeDefined();
  expect(gw.pause!.burst).toBeGreaterThanOrEqual(2);
  expect(gw.pause!.slow).toBeGreaterThanOrEqual(.7); // a brief gather, not a hang
  expect(gw.pause!.hold + gw.pause!.dash + 2).toBeLessThan(gw.pause!.every);
});

const NEUTRAL = restingPose();
const blank = (): ActPose => ({ ...NEUTRAL });
const ACT_IDS = Object.keys(ACTS) as ActId[];

test('every act starts and ends neutral', () => {
  for (const id of ACT_IDS) {
    const act = ACTS[id];
    expect([id, act.pose(0, blank())]).toEqual([id, NEUTRAL]);
    expect([id, act.pose(act.duration, blank())]).toEqual([id, NEUTRAL]);
    // (its turning a whole number of times round by the end: going the way it was)
    const last = act.pose(act.duration - 1e-6, blank());
    expect([id, Math.abs(wrap(last.course)) < 1e-3, Math.abs(wrap(last.roll)) < 1e-3]).toEqual([id, true, true]);
  }
});

test('every act is smooth', () => {
  // (the quickest a field may change: a turn of a fraction of a second at most, a colour or a gesture snapped on in a tenth; `course` and `ahead`
  // end where they have taken the animal, not where they began)
  const fields = Object.keys(NEUTRAL).filter((f) => f !== 'sail') as Exclude<keyof ActPose, 'sail'>[], ends = ['course', 'ahead'], turns = ['pitch', 'roll', 'course'];
  for (const id of ACT_IDS) {
    const act = ACTS[id], last = act.pose(0, blank()), now = blank();
    for (let t = 1 / 120; t <= act.duration + 1e-9; t += 1 / 120) {
      act.pose(t, now);
      for (const field of fields) {
        const a = last[field] ?? 0, b = now[field] ?? 0;
        if (ends.includes(field) && t >= act.duration - 1e-9) continue;
        const jump = turns.includes(field) ? Math.abs(wrap(b - a)) : Math.abs(b - a);
        // (its pace is only what it eases toward)
        if (jump > (field === 'speed' || field === 'kick' ? .5 : turns.includes(field) ? .18 : .25)) throw new Error(`${id}.${field} jumps ${jump.toFixed(3)} at ${t.toFixed(3)} s`);
      }
      Object.assign(last, now);
    }
  }
});

test('acts stay in range', () => {
  for (const id of ACT_IDS) {
    const act = ACTS[id], p = blank();
    for (let t = 0; t <= act.duration; t += .05) {
      act.pose(t, p);
      expect(Math.abs(p.pec)).toBeLessThanOrEqual(1);
      expect(Math.abs(p.lobtail)).toBeLessThanOrEqual(1);
      for (const v of [p.arch, p.whip, p.feed, p.up, p.down, p.jet, p.still, p.shiver, p.puff, p.gape, p.cloud, p.sail ?? 0]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      for (const v of [p.flash, p.vivid, p.fins, p.one, p.wag]) expect(Math.abs(v)).toBeLessThanOrEqual(1);
      expect(p.speed).toBeGreaterThanOrEqual(0);
      expect(p.speed).toBeLessThanOrEqual(10);
    }
  }
});

test('the schedule: a first move soon after the scene opens, then one every 1.5 to 3 minutes, replayable', () => {
  // (its first: 20 to 45 s in, so that with its wait for a moment, a breath for a breach, it shows within about a minute)
  const firsts = Array.from({ length: 200 }, (_, n) => nextMoveIn(n % 7, 0, n / 200));
  for (const d of firsts) { expect(d).toBeGreaterThanOrEqual(20); expect(d).toBeLessThanOrEqual(45); }
  const draws = Array.from({ length: 1000 }, (_, n) => nextMoveIn(n % 7, n + 1, .37));
  for (const d of draws) { expect(d).toBeGreaterThanOrEqual(90); expect(d).toBeLessThanOrEqual(180); }
  const mean = draws.reduce((sum, d) => sum + d, 0) / draws.length;
  expect(mean).toBeGreaterThan(120);
  expect(mean).toBeLessThan(150);
  expect(nextMoveIn(3, 5, .37)).toBe(nextMoveIn(3, 5, .37));
  const run = (seed: number) => Array.from({ length: 10 }, (_, n) => nextMoveIn(2, n, seed));
  expect(run(.81)).not.toEqual(run(.37));
});

test('who does what', () => {
  expect(SPECIAL_MOVES).toMatchObject({
    'humpback-whale': ['humpback-breach', 'tail-slap', 'pec-slap', 'bubble-net'],
    orca: ['spy-hop', 'orca-breach', 'tail-slap'],
    'bottlenose-dolphin': ['porpoise', 'tail-walk'], 'common-dolphin': ['porpoise', 'pitch-poling'], 'spinner-dolphin': ['porpoise', 'spinning-leap'],
    'great-white-shark': ['great-white-breach'],
    'thresher-shark': ['tail-whip'],
    'reef-manta': ['somersault', 'manta-leap'], 'oceanic-manta': ['manta-leap', 'somersault'], manta: ['snout-plough'],
    'munks-devil-ray': ['belly-flop'], 'tiger-shark': ['circling-look'], 'green-turtle': ['shell-scrub'], 'star-puffer': ['round-puff', 'belly-nap'],
  });
  expect(FLUKES_UP).toEqual(['humpback-whale', 'sperm-whale']);
  // A humpback breaches about one move in three; an orca breaches about one in four.
  const share = (model: MarineModel, move: MoveId) => Array.from({ length: 2000 }, (_, n) => pickMove(model, n % 5, n, .37)).filter((m) => m === move).length / 2000;
  expect(share('humpback-whale', 'humpback-breach')).toBeGreaterThan(.27);
  expect(share('humpback-whale', 'humpback-breach')).toBeLessThan(.4);
  expect(share('orca', 'orca-breach')).toBeGreaterThan(.2);
  expect(share('orca', 'orca-breach')).toBeLessThan(.3);
  expect(pickMove('tiger-shark', 0, 0, .37)).toBe('circling-look');
});

test('acts never allocate', () => {
  const out = blank();
  for (const id of ACT_IDS) for (let i = 0; i < 10000; i++) expect(ACTS[id].pose((i / 10000) * ACTS[id].duration, out)).toBe(out);
});

/** Every animal the app draws, but the tuna school's. */
const lone = (model: MarineModel, lane = 0): MarineMember => ({ model, lane });
const EVERYONE = Object.keys(MOVEMENT) as MarineModel[];
test('every animal has a move of its own, named, and none is shared by animals that are not kin', () => {
  const none = EVERYONE.filter((model) => !SPECIAL_MOVES[model]?.length);
  expect(none).toEqual([]);
  // (`shark`, `manta` and `reef-fish` are the family models, drawn only for a species without its own)
  const shared = SPECIES_MOVE_IDS.filter((id) => SPECIES_MOVES[id].of.filter((model) => !['shark', 'manta', 'reef-fish'].includes(model)).length !== 1);
  expect(shared).toEqual([]);
  const labels = SPECIES_MOVE_IDS.map((id) => ENCOUNTER_LABELS[id]);
  expect(new Set(labels).size).toBe(labels.length);
  for (const label of labels) { expect(label.length).toBeLessThanOrEqual(34); expect(label).toMatch(/^[A-Z][^.]*$/); }
  expect(Object.values(ENCOUNTER_LABELS)).not.toContain('Banking turn');
  // What the diver's tap asks for is among what it does by itself.
  for (const [model, moves] of Object.entries(SIGNATURES)) for (const id of moves) expect([model, id, SPECIAL_MOVES[model as MarineModel]!.includes(id)]).toEqual([model, id, true]);
});

test('the timelines run forward', () => {
  for (const id of SPECIES_MOVE_IDS) {
    const { act } = SPECIES_MOVES[id] as { act: Act };
    expect([id, act.duration >= 5 && act.duration <= 17]).toEqual([id, true]);
    for (const cue of [...act.splashes, ...act.sand, ...act.bubbles]) expect([id, cue.at > 0 && cue.at < act.duration]).toEqual([id, true]);
  }
  expect(track([[0, 0], [1, 2], [3, 2], [4, 0]], .5)).toBe(1);
  expect(swing(1, 5, 2, .5).map(([t]) => t)).toEqual([...swing(1, 5, 2, .5).map(([t]) => t)].sort((a, b) => a - b));
});

test('a leap leaves and meets the water at the same speed, and comes back to its own depth', () => {
  for (const id of ['spinning-leap', 'pitch-poling', 'skipping-leaps', 'belly-flop', 'somersault-leap', 'giant-breach', 'tuna-leap', 'surface-smash'] as const) {
    const { act } = SPECIES_MOVES[id] as { act: Act }, p = blank(), over = (t: number) => { act.pose(t, p); return p.up > .999 ? p.rise : NaN; };
    let high = 0;
    for (const cue of act.splashes) {
      // (at the surface as each splash goes up)
      expect([id, Math.abs(over(cue.at)) < 1e-6]).toEqual([id, true]);
      for (let t = cue.at; t < cue.at + 1.2; t += .02) high = Math.max(high, over(t) || 0);
    }
    expect([id, high > .25]).toEqual([id, true]);
  }
});

test('tapped, every animal makes its own move, smoothly, and swims on', () => {
  const wrong: string[] = [], rough: string[] = [];
  for (const model of EVERYONE) {
    const motion = createMarineMotion([lone(model)], 4, { seed: .37, moves: { rate: 1e-6 } });
    const go = (seconds: number, each?: () => void) => { for (let i = 0; i < seconds * 60; i++) { motion.step(1 / 60, true); each?.(); } };
    go(6);
    let shown: Encounter | null = null;
    const now = motion.encounter(0, (action) => { shown = action; });
    if (now) shown = now;
    let last = { ...motion.get(0)! }, before = last, shakes = 0;
    go(24, () => {
      const p = motion.get(0)!;
      // (a shake: up and then down again, or its nose, from one frame to the next, as a body does that is held off the bottom by its own tilt)
      const back = (a: number, b: number, least: number) => Math.min(Math.abs(a), Math.abs(b)) > least && a * b < 0;
      if (p.air < .02 && (back(p.y - last.y, last.y - before.y, .006) || back(wrap(p.pitch - last.pitch), wrap(last.pitch - before.pitch), .02))) shakes++;
      before = last;
      // (a leap or a loop turns it right over, a spinner four times in the air; nothing else turns it so far in a sixtieth of a second)
      const most = { y: .1, pitch: .45, bank: .45, heading: .14, move: .1 };
      const jump = { y: Math.abs(p.y - last.y), pitch: Math.abs(wrap(p.pitch - last.pitch)), bank: Math.abs(wrap(p.bank - last.bank)), heading: Math.abs(wrap(p.heading - last.heading)), move: Math.hypot(p.x - last.x, p.z - last.z) };
      for (const key of Object.keys(most) as (keyof typeof most)[]) if (jump[key] > most[key] && rough.length < 20) rough.push(`${model}: ${key} ${jump[key].toFixed(2)} at ${motion.clock().toFixed(1)} s`);
      last = { ...p };
    });
    // (a shell rocking on the sand turns from one edge to the other a few times)
    if (shakes > 9) rough.push(`${model}: shakes ${shakes} times`);
    if (!shown || !(SPECIAL_MOVES[model] as readonly string[]).includes(shown)) wrong.push(`${model}: ${shown}`);
    if (motion.inspect(0)?.move) wrong.push(`${model}: still moving`);
    const pose = motion.get(0)!;
    if (pose.tone && !['octopus', 'cuttlefish'].some((kind) => model.includes(kind)) && pose.tone.some((v) => Math.abs(v - 1) > 1e-6)) wrong.push(`${model}: its colours stay changed`);
  }
  expect(wrong).toEqual([]);
  expect(rough).toEqual([]);
});

type Run = { lane: number; id: MoveId; start: number; end: number };
/**
 * Runs a scene at `fps` for `seconds` with special moves `rate` times as often (only `only`, if given), recording each move as it runs;
 * `each` sees every frame (with the moves running then). Over the island's own seabed at `level`, or (`flat`) a flat one.
 */
function watchMoves(members: MarineMember[], level: number, seconds: number,
  options: { seed?: number; rate?: number; only?: MoveId[]; fps?: number; flat?: boolean; arriving?: number[] } = {},
  each: (motion: MarineMotion, moving: Run[]) => void = () => {}) {
  const motion = createMarineMotion(members, level, {
    seed: options.seed ?? .37, moves: { rate: options.rate ?? 8, only: options.only }, seabed: options.flat ? flatSeabed(level) : undefined, arriving: options.arriving,
  });
  const runs: Run[] = [], open = new Map<number, Run>(), fps = options.fps ?? 20;
  for (let frame = 0; frame < seconds * fps; frame++) {
    motion.step(1 / fps, true);
    for (const { lane } of motion.swimmers) {
      const move = motion.inspect(lane)!.move, run = open.get(lane);
      if (run && (!move || move.id !== run.id || move.since < (motion.clock() - run.start) - 1)) { run.end = motion.clock(); open.delete(lane); }
      if (move && !open.has(lane)) { const started = { lane, id: move.id, start: +(motion.clock() - move.since).toFixed(3), end: Infinity }; open.set(lane, started); runs.push(started); }
    }
    each(motion, [...open.values()]);
  }
  return { motion, runs };
}

test('each act happens, eased in and out', () => {
  const cases: [MarineModel, ActId][] = [['humpback-whale', 'tail-slap'], ['humpback-whale', 'pec-slap'], ['orca', 'spy-hop'], ['thresher-shark', 'tail-whip'],
    ['reef-manta', 'somersault'], ['humpback-whale', 'flukes-up'], ['sperm-whale', 'flukes-up']];
  for (const [model, id] of cases) {
    const last = { pitch: NaN, bank: NaN, y: NaN };
    const { runs } = watchMoves([lone(model)], 6, 1200, { only: [id] }, (motion, moving) => {
      const pose = motion.get(0)!;
      if (moving.length && !Number.isNaN(last.y)) {
        const jumps = [Math.abs(wrap(pose.pitch - last.pitch)), Math.abs(wrap(pose.bank - last.bank)), Math.abs(pose.y - last.y)];
        if (Math.max(...jumps) > .2) throw new Error(`${model} ${id}: a jump of ${Math.max(...jumps).toFixed(3)} at ${motion.clock().toFixed(2)} s`);
      }
      last.pitch = pose.pitch; last.bank = pose.bank; last.y = pose.y;
    });
    expect([model, id, runs.filter((r) => r.id === id).length >= 2]).toEqual([model, id, true]);
    expect(runs.every((r) => r.id === id)).toBe(true);
  }
});

const CAST: MarineMember[] = [lone('humpback-whale', 0), lone('orca', 1), lone('thresher-shark', 2), lone('reef-manta', 3), lone('tiger-shark', 4), lone('green-turtle', 5)];

test('acts keep their room: off the island, in the frame and the view, clear of the others', () => {
  let acting = 0;
  // (the worst of each miss: which animal and act, at which level, and by how much)
  const misses = new Map<string, number>(), miss = (what: string, by: number) => misses.set(what, Math.max(misses.get(what) ?? 0, +by.toFixed(3)));
  for (const level of [1, 6]) {
    const [main] = shorePolygons(level), scale = worldFor(level).x / worldFor(1).x;
    watchMoves(CAST, level, 1500, {}, (motion, moving) => {
      // (the acts in place: leaps keep theirs as leaps do, tested below)
      for (const run of moving) if (run.id in ACTS) {
        acting++;
        const seen = motion.inspect(run.lane)!, pose = motion.get(run.lane)!, model = CAST.find((m) => m.lane === run.lane)!.model, who = `${model} ${run.id} at level ${level}`;
        const shore = shoreDistance([main], seen.x, seen.z), view = Math.abs(viewHeight(pose.y + motion.dive(run.lane).y, pose.z, scale));
        if (shore <= MOVEMENT[model].islandClearance - .15) miss(`${who}: island`, MOVEMENT[model].islandClearance - .15 - shore);
        // (in its own frame: a large animal's reaches further out)
        if (seen.inFrame >= 1.12) miss(`${who}: frame`, seen.inFrame - 1.12);
        // (the smallest version of an act is allowed a little nearer the picture's edge: it swims on as it was)
        if (view >= .82) miss(`${who}: view`, view - .82);
        // (another drawn through it: as close at about its depth, within .3, marine-motion.test.ts's measure; passing over or under it is fine)
        for (const other of motion.swimmers) {
          if (other.lane === run.lane || motion.dive(other.lane).opacity < .1) continue;
          const o = motion.get(other.lane)!, gap = Math.hypot(o.x - pose.x, o.z - pose.z);
          if (Math.abs(o.y + motion.dive(other.lane).y - pose.y - motion.dive(run.lane).y) >= .3) continue;
          if (gap <= MOVEMENT[other.model].halfWidth + .26) miss(`${who}: close to ${other.model}`, MOVEMENT[other.model].halfWidth + .26 - gap);
        }
      }
    });
  }
  expect([...misses]).toEqual([]);
  expect(acting).toBeGreaterThan(20 * 30);
});

test('one move at a time in a scene, its starts at least 30 s apart', () => {
  const { runs } = watchMoves(CAST.slice(0, 4), 6, 3600, { rate: 1 }, (_, moving) => expect(moving.length).toBeLessThanOrEqual(1));
  const scheduled = runs.filter((r) => r.id !== 'flukes-up').map((r) => r.start);
  expect(scheduled.length).toBeGreaterThanOrEqual(8);
  for (let k = 1; k < scheduled.length; k++) expect(scheduled[k] - scheduled[k - 1]).toBeGreaterThanOrEqual(SCHEDULE.gap - 1e-6);
});

test('at the real rate: a humpback makes a move every two or three minutes', () => {
  const { runs } = watchMoves([lone('humpback-whale')], 6, 3600, { rate: 1 });
  const scheduled = runs.filter((r) => r.id !== 'flukes-up').length;
  expect(scheduled).toBeGreaterThanOrEqual(14);
  expect(scheduled).toBeLessThanOrEqual(40);
});

test('soon after a scene opens, one of its big animals makes a move: mostly within a minute, never past a minute and a half', () => {
  // Each mover on its own and the cast together, at a small and a grown island, two seeds: the scene's first move (not a fluke-up).
  const late: string[] = [], firsts: number[] = [];
  for (const level of [1, 6]) for (const seed of [.37, .81]) {
    for (const members of [...CAST.slice(0, 4).map((m) => [m]), CAST]) {
      const { runs } = watchMoves(members, level, 150, { rate: 1, seed });
      const first = runs.find((r) => r.id !== 'flukes-up')?.start ?? Infinity;
      firsts.push(first);
      if (first > 90) late.push(`${members.map((m) => m.model).join('+')} L${level} s${seed}: ${first}`);
    }
  }
  expect(late).toEqual([]);
  // (most within the minute)
  expect(firsts.filter((t) => t <= 60).length).toBeGreaterThanOrEqual(.75 * firsts.length);
});

test('the same moves at any frame rate, and others with another seed', () => {
  const starts = (fps: number, seed = .37) => watchMoves(CAST.slice(0, 4), 6, 900, { fps, seed }).runs.map((r) => `${r.lane}:${r.id}@${r.start.toFixed(1)}`);
  const a = starts(20);
  expect(a.length).toBeGreaterThanOrEqual(4);
  expect(starts(60)).toEqual(a);
  expect(starts(20, .81)).not.toEqual(a);
});

test('the stall watchdog leaves a move alone, and no move starts while it is seeing an animal out of a stall', () => {
  const stalled: string[] = [];
  const { runs } = watchMoves(CAST.slice(0, 4), 1, 1500, { rate: 20 }, (m, moving) => {
    const now = m.unstuck(), key = `${now.pushes}/${now.flips}`;
    for (const run of moving) {
      const r = run as Run & { stuck?: string };
      if (r.stuck === undefined) {
        r.stuck = key;
        if (m.inspect(r.lane)!.stall.phase !== 0) stalled.push(`${r.id} at ${r.start}`);
      } else expect(key).toBe(r.stuck);
    }
  });
  expect(runs.length).toBeGreaterThan(10);
  expect(stalled).toEqual([]);
});

test('no move by a dive, nor before an animal has arrived', () => {
  let checked = 0;
  watchMoves(CAST.slice(0, 4), 6, 1500, {}, (motion, moving) => {
    // (up in the water: no deeper than the motion counts as a dive)
    for (const run of moving) if (run.id !== 'flukes-up') { checked++; expect(motion.dive(run.lane).depth).toBeLessThan(1e-6); }
  });
  expect(checked).toBeGreaterThan(100);
  // Waiting to arrive (a new discovery), it makes no move.
  const { runs } = watchMoves(CAST.slice(0, 4), 6, 600, { arriving: [0, 1, 2, 3] });
  expect(runs).toEqual([]);
});

const LEAPS: [MarineModel, LeapMove, BreachConfig][] = [['humpback-whale', 'humpback-breach', HUMPBACK_BREACH], ['orca', 'orca-breach', ORCA_BREACH],
  ['great-white-shark', 'great-white-breach', GREAT_WHITE_BREACH], ['reef-manta', 'manta-leap', MANTA_LEAP], ['oceanic-manta', 'manta-leap', MANTA_LEAP]];
/** Each leap's stages as they begin, from inspect(lane).leap, in a watchMoves scene. */
function leapsOf(members: MarineMember[], level: number, seconds: number, options: Parameters<typeof watchMoves>[3], each: (motion: MarineMotion) => void = () => {}) {
  const leaps: { lane: number; stages: string[]; banks: number[]; airPitch: number[] }[] = [], open = new Map<number, (typeof leaps)[number]>();
  watchMoves(members, level, seconds, options, (motion) => {
    for (const { lane } of motion.swimmers) {
      const stage = motion.inspect(lane)!.leap?.stage;
      let leap = open.get(lane);
      if (stage && !leap) { leap = { lane, stages: [], banks: [], airPitch: [] }; open.set(lane, leap); leaps.push(leap); }
      if (!leap) continue;
      if (!stage) { open.delete(lane); continue; }
      if (leap.stages[leap.stages.length - 1] !== stage) leap.stages.push(stage);
      const pose = motion.get(lane)!, L = motion.inspect(lane)!.leap!;
      leap.banks.push(pose.bank);
      if (stage === 'air' && L.since > L.config.air / 2) leap.airPitch.push(pose.pitch);
    }
    each(motion);
  });
  return { leaps, flown: leaps.filter((leap) => leap.stages.includes('air')) };
}

test('each scheduled leap happens and completes', () => {
  // (the great white by the island: the flat bottom is too shallow for its run-up's deep dip)
  for (const [model, id] of LEAPS) {
    const { flown } = leapsOf([lone(model)], 6, 1500, { only: [id], flat: model !== 'great-white-shark' });
    expect([model, flown.length >= 2]).toEqual([model, true]);
    for (const leap of flown) expect([model, leap.stages.includes('reentry')]).toEqual([model, true]);
  }
});

test('leaps keep their room: off the island, in the frame and the view, clear of the others', () => {
  let airborne = 0;
  const misses = new Set<string>();
  const cast: MarineMember[] = [lone('humpback-whale', 0), lone('orca', 1), lone('great-white-shark', 2), lone('reef-manta', 3), lone('tiger-shark', 4), lone('green-turtle', 5)];
  for (const level of [1, 6]) {
    const [main] = shorePolygons(level), scale = worldFor(level).x / worldFor(1).x;
    leapsOf(cast, level, 1500, { only: LEAPS.map(([, id]) => id) }, (motion) => {
      for (const { lane, model } of motion.swimmers) {
        const seen = motion.inspect(lane)!, c = seen.leap?.config;
        if (!c || seen.leap!.stage !== 'air') continue;
        airborne++;
        const pose = motion.get(lane)!, y = pose.y + motion.dive(lane).y, miss = (what: string) => misses.add(`${model} at level ${level}: ${what}`);
        if (shoreDistance([main], seen.x, seen.z) <= MOVEMENT[model].islandClearance + c.islandMargin - .15) miss('island');
        // (its own frame: a large animal's reaches further out; and the run-up's later checks allow a little past the view, as it may drift)
        if (seen.inFrame >= c.frameEdge + .03) miss('frame');
        if (Math.abs(viewHeight(y, pose.z, scale)) >= c.view + .05) miss('view');
        for (const other of motion.swimmers) {
          if (other.lane === lane || motion.dive(other.lane).opacity < .1) continue;
          const o = motion.get(other.lane)!;
          if (Math.hypot(o.x - pose.x, o.z - pose.z) <= MOVEMENT[other.model].halfWidth + .26) miss(`close to ${other.model}`);
        }
      }
    });
  }
  expect([...misses]).toEqual([]);
  expect(airborne).toBeGreaterThan(20 * 4);
});

test('the twist and the landing show: a humpback rolls onto its side, a manta comes down flat', () => {
  const whale = leapsOf([lone('humpback-whale')], 6, 1500, { only: ['humpback-breach'], flat: true }).flown;
  expect(whale.length).toBeGreaterThanOrEqual(2);
  for (const leap of whale) expect(Math.max(...leap.banks.map(Math.abs))).toBeGreaterThan(1.2);
  const manta = leapsOf([lone('reef-manta')], 6, 1500, { only: ['manta-leap'], flat: true }).flown;
  expect(manta.length).toBeGreaterThanOrEqual(2);
  for (const leap of manta) for (const pitch of leap.airPitch) expect(Math.abs(pitch)).toBeLessThan(.35);
});

test('the hunt wins: a great white makes no move while it stalks or charges the tuna', () => {
  const motion = createMarineMotion([lone('great-white-shark')], 6, { school: true, seed: .37, moves: { rate: 8 } });
  let leaps = 0, hunting = 0;
  for (let frame = 0; frame < 1800 * 20; frame++) {
    motion.step(.05, true);
    const seen = motion.inspect(0)!, phase = motion.hunt(0)!.phase;
    if (seen.leap) leaps++;
    if (phase !== 'normal') { hunting++; expect(seen.move).toBeNull(); expect(seen.leap).toBeNull(); }
  }
  expect(leaps).toBeGreaterThan(0);
  expect(hunting).toBeGreaterThan(0);
});

test('a pod porpoises together: low, quick leaps one after another', () => {
  const pod: MarineMember[] = [{ model: 'bottlenose-dolphin', lane: 0, group: 4 }];
  const { leaps, flown } = leapsOf(pod, 6, 1500, { only: ['porpoise'], flat: true });
  // (each member's leaps, as they reach the air, by the clock)
  const airs = new Map<number, number[]>(), highest = { y: -Infinity };
  watchMoves(pod, 6, 1500, { only: ['porpoise'], flat: true }, (motion) => {
    for (const { lane } of motion.swimmers) {
      // (its porpoising: a breath's own leap goes higher)
      const L = motion.inspect(lane)!.leap;
      if (L?.stage !== 'air' || L.config !== PORPOISE) continue;
      highest.y = Math.max(highest.y, motion.get(lane)!.y + motion.dive(lane).y);
      const list = airs.get(lane) ?? [];
      if (!list.length || motion.clock() - list[list.length - 1] > PORPOISE.air + .05) list.push(motion.clock());
      airs.set(lane, list);
    }
  });
  expect(flown.length).toBeGreaterThan(0);
  expect(leaps.every((leap) => leap.stages.includes('air') ? leap.stages.includes('reentry') : true)).toBe(true);
  // Some bout where at least three of the pod each leap three times or more within ten seconds.
  const starts = [...airs.values()].flat().sort((p, q) => p - q);
  const bout = starts.some((t0) => [...airs.values()].filter((list) => list.filter((t) => t >= t0 && t < t0 + 10).length >= 3).length >= 3);
  expect(bout).toBe(true);
  // Low: never much higher than its apex over the surface.
  expect(highest.y).toBeLessThan(OCEAN.surfaceLevel + PORPOISE.apex + .05);
});

test('porpoising keeps its room: off the island, in the frame and the view', () => {
  let airborne = 0;
  for (const level of [1, 6]) {
    const [main] = shorePolygons(level), scale = worldFor(level).x / worldFor(1).x;
    watchMoves([{ model: 'bottlenose-dolphin', lane: 0, group: 3 }, lone('tiger-shark', 1), lone('green-turtle', 2)], level, 1500, { only: ['porpoise'] }, (motion) => {
      for (const { lane, model } of motion.swimmers) {
        const seen = motion.inspect(lane)!, c = seen.leap?.config;
        if (c !== PORPOISE || seen.leap!.stage !== 'air') continue;
        airborne++;
        const pose = motion.get(lane)!;
        expect(shoreDistance([main], seen.x, seen.z)).toBeGreaterThan(MOVEMENT[model].islandClearance + c.islandMargin - .15);
        expect(seen.inFrame).toBeLessThan(c.frameEdge + .03);
        // (a bout's later leaps are checked as a run-up under way is, allowing a little past the view: as for any leap)
        expect(Math.abs(viewHeight(pose.y + motion.dive(lane).y, pose.z, scale))).toBeLessThan(c.view + .05);
      }
    });
  }
  expect(airborne).toBeGreaterThan(20);
});

test("a whale's landing throws a bigger splash than a dolphin's", () => {
  /** The size of the splash an animal's first leap leaves as it comes back down, and how many splashes the water keeps. */
  const landing = (model: MarineModel, id: MoveId) => {
    let size: number | undefined, pool = 0;
    watchMoves([lone(model)], 6, 1500, { only: [id], flat: true }, (motion) => {
      const L = motion.inspect(0)!.leap;
      if (size !== undefined || L?.stage !== 'reentry') return;
      const mine = motion.splashes.filter((s) => s.lane === 0);
      size = mine.reduce((p, q) => (q.time > p.time ? q : p)).size;
      pool = motion.splashes.length;
    });
    return { size, pool };
  };
  const whale = landing('humpback-whale', 'humpback-breach'), dolphin = landing('bottlenose-dolphin', 'porpoise');
  expect(whale.size).toBeGreaterThan(1.5);
  expect(dolphin.size).toBe(1);
  expect([whale.pool, dolphin.pool]).toEqual([12, 12]);
});

test('a leap is smooth from its run-up to well after it ends: no snap in height, no shaking pitch', () => {
  // (each step at 60 a second: the height's change from one step to the next, and the pitch's, through a leap and three seconds after; the
  // whales over a flat bottom, the great white by the island, the only water here deep enough for its run-up's dip, its plunge kept off the
  // shelf's wall and clefts: plungeSmooth)
  const worst = new Map<string, number>(), note = (what: string, by: number) => worst.set(what, Math.max(worst.get(what) ?? 0, +by.toFixed(3)));
  for (const [model, id, flat] of [['humpback-whale', 'humpback-breach', true], ['orca', 'orca-breach', true], ['great-white-shark', 'great-white-breach', false]] as const) {
    let last: { y: number; dy: number; pitch: number } | null = null as { y: number; dy: number; pitch: number } | null, after = Infinity, leaps = 0;
    watchMoves([lone(model)], 6, 600, { only: [id], flat, fps: 60 }, (motion) => {
      const L = motion.inspect(0)!.leap, pose = motion.get(0)!, y = pose.y + motion.dive(0).y;
      if (L) { if (after !== 0) leaps++; after = 0; } else after += 1 / 60;
      if (after > 3) { last = null; return; }
      if (last) {
        const dy = y - last.y;
        // (by the island, a great white's run-up tipping up out of its dip near the bottom swings its tail down to it: lifted a hair)
        note(`${model}: height`, Math.max(0, Math.abs(dy - last.dy) - (flat ? .02 : .03)));
        note(`${model}: pitch`, Math.max(0, Math.abs(wrap(pose.pitch - last.pitch)) - .25));
        last = { y, dy, pitch: pose.pitch };
      } else last = { y, dy: 0, pitch: pose.pitch };
    });
    expect([model, leaps > 0]).toEqual([model, true]);
  }
  expect([...worst].filter(([, by]) => by > 0)).toEqual([]);
});

test('an animal taken away part way through a move leaves the scene free for the next one', () => {
  // (a thresher whips its tail; it is taken off mid-move, as a lineup turn does; the manta still somersaults afterwards)
  for (const take of ['remove', 'depart'] as const) {
    const motion = createMarineMotion([lone('thresher-shark', 0), lone('reef-manta', 1)], 6, { seed: .37, moves: { rate: 8, only: ['tail-whip', 'somersault'] } });
    let taken = -1, after = 0, was = false;
    for (let frame = 0; frame < 1500 * 20; frame++) {
      motion.step(.05, true);
      if (taken < 0 && motion.inspect(0)?.move) { if (take === 'remove') motion.remove(0); else motion.depart(0, { instant: true }); taken = motion.clock(); }
      const moving = taken >= 0 && !!motion.inspect(1)?.move;
      if (moving && !was) after++;
      was = moving;
    }
    expect([take, taken >= 0, after > 0]).toEqual([take, true, true]);
  }
});

test('a humpback\'s breach waits up to two breaths for one to leap from, so it is about a third of what it does', () => {
  // (two hours at the real rate, every move allowed: given only the 6 s other moves get, few picks find a breath starting, and its
  // breach came about once an hour or less)
  for (const seed of [.37, .61]) {
    const motion = createMarineMotion([lone('humpback-whale')], 6, { seed, moves: { rate: 1 }, seabed: flatSeabed(6) });
    let breaches = 0, was = false;
    for (let frame = 0; frame < 7200 * 20; frame++) {
      motion.step(.05, true);
      const leaping = motion.inspect(0)!.leap?.config === HUMPBACK_BREACH;
      if (leaping && !was) breaches++;
      was = leaping;
    }
    expect(breaches).toBeGreaterThanOrEqual(6);
  }
});

test('an orca pod\'s leader spy-hops as often as a lone orca, its pod keeping station round it', () => {
  // (a pod of three, and one alone: the spy-hops each makes, forced frequent)
  const count = (members: MarineMember[]) => watchMoves(members, 6, 1500, { only: ['spy-hop'] }).runs.filter((run) => run.id === 'spy-hop').length;
  const alone = count([lone('orca')]), pod = count([{ model: 'orca', lane: 0, group: 3 }]);
  expect(alone).toBeGreaterThan(5);
  expect(pod).toBeGreaterThan(alone / 2);
});

