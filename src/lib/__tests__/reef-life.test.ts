import { expect, test } from '@jest/globals';
import { hullOf, lowestMiddle } from '../marine-bodies';
import { islandScale, islets, SEABED_PROPS, shoreDistance, shorePolygons } from '../island-outline';
import { createMarineMotion, MOVEMENT, type MarineMember } from '../marine-motion';
import { MACRO, MACRO_SPECIES, macroHomes, type MacroSpecies } from '../macro-life';
import { OCEAN, seabedProfile, shelfStretch } from '../ocean';
import { SWIM_LEVEL } from '../ocean-depth';
import { createSeabed } from '../seabed';
import { createReefLife, isReefModel, REEF, REEF_ROCK, REEF_SIZE, REEF_SPECIES, reefRocks, visitorGap, type ReefModel, type ReefVisitor } from '../reef-life';
import { SPECIES_MOVES } from '../species-moves';
import { wrap } from '../steering';
import type { MarineModel } from '../swimming';

const REEF_MODELS = Object.keys(REEF_SPECIES) as ReefModel[];
/** Open-water animals that come close to the reef, a pod and the tuna school included. */
const VISITORS: MarineMember[] = [
  { model: 'great-white-shark', lane: 0 }, { model: 'tiger-shark', lane: 1 }, { model: 'whale-shark', lane: 2 },
  { model: 'bottlenose-dolphin', lane: 3, group: 3 }, { model: 'green-turtle', lane: 4 },
];
const DWELLERS: MarineMember[] = [{ model: 'day-octopus', lane: 5 }, { model: 'giant-cuttlefish', lane: 6 }, { model: 'giant-moray', lane: 7 }];

/** The seabed's own distance from the shore (as the seabed is drawn) and the bottom's height there. */
function ground(level: number, x: number, z: number) {
  const d = shoreDistance(shorePolygons(level), x, z), reach = d > 0 ? d / shelfStretch(x, z) : d;
  // The Coral Reef's seabed: its lagoon, where any other island's shelf would drop away.
  return { reach, floor: seabedProfile(reach, undefined, { x, z }).floor };
}
/** Distance from the shore of where something at world height `y` appears (see apparentShift). */
const apparent = (level: number, x: number, z: number, y: number) => shoreDistance(shorePolygons(level), x, z + .4 - .5 * (y - SWIM_LEVEL + .02));

test('the three reef species live on the reef, each with its habitat, size and behavior', () => {
  for (const model of REEF_MODELS) {
    expect(isReefModel(model)).toBe(true);
    expect(MOVEMENT[model].habitat).not.toBe('open-water');
  }
  expect(MOVEMENT['day-octopus'].habitat).toBe('seabed');
  expect(MOVEMENT['giant-cuttlefish'].habitat).toBe('reef-edge');
  expect(MOVEMENT['giant-moray'].habitat).toBe('crevice');
  // Every other species is open water, steered by marine-motion.ts.
  for (const model of Object.keys(MOVEMENT) as MarineModel[]) {
    if (!isReefModel(model)) expect(MOVEMENT[model].habitat ?? 'open-water').toBe('open-water');
  }
  expect(REEF_SIZE['giant-moray']).toBeGreaterThan(REEF_SIZE['day-octopus']);
});

test('open-water animals and the tuna school move exactly as they would without the reef animals', () => {
  const alone = createMarineMotion(VISITORS, 2, { school: true, seed: .4 });
  const shared = createMarineMotion([...VISITORS, ...DWELLERS], 2, { school: true, seed: .4 });
  for (let frame = 0; frame < 2400; frame++) {
    alone.step(.05, true);
    shared.step(.05, true);
    if (frame % 40) continue;
    for (const swimmer of alone.swimmers) {
      expect(shared.get(swimmer.lane)).toEqual(alone.get(swimmer.lane));
      expect(shared.dive(swimmer.lane)).toEqual(alone.dive(swimmer.lane));
    }
    // The school never sees them: its fish are exactly where they would be.
    expect(shared.school!.state.centerX).toBe(alone.school!.state.centerX);
    expect(shared.school!.state.centerZ).toBe(alone.school!.state.centerZ);
  }
  // The reef animals are drawn with the rest, each a lone animal (no pods or pairs).
  expect(shared.swimmers.filter((s) => isReefModel(s.model)).map((s) => [s.lane, s.leader, s.index])).toEqual([[5, 5, 0], [6, 6, 0], [7, 7, 0]]);
});

test('each keeps to its habitat at every level: the octopus on the shelf, the cuttlefish over the reef edge, the moray at its dens', () => {
  for (const level of [1, 6]) {
    const motion = createMarineMotion([...VISITORS, ...DWELLERS], level, { school: true, seed: .7 }), seabed = createSeabed(level, 'reef'), drawn = { floor: seabed.exact }, propped = { floor: seabed.floor };
    const seen = { octopus: 0, cuttlefish: 0, moray: 0 };
    for (let frame = 0; frame < 7200; frame++) {
      motion.step(1 / 30, true);
      if (frame % 30) continue;
      for (const { model, lane } of DWELLERS) {
        const pose = motion.get(lane)!, world = pose.y + SWIM_LEVEL;
        expect([pose.x, pose.y, pose.z, pose.heading, pose.pace, pose.turn, ...pose.tone!, ...pose.hide!].every(Number.isFinite)).toBe(true);
        expect(motion.dive(lane).depth).toBe(0);
        const { reach, floor } = ground(level, pose.x, pose.z);
        if (model === 'day-octopus') {
          // On the shelf, its arms clear of the beach as the camera sees it, on the bottom (a little higher in a jet).
          expect(reach).toBeGreaterThan(REEF.octopus.reach[0] - .06);
          // (a jet may carry it a little past the edge of its patch before it stops)
          expect(reach).toBeLessThan(REEF.octopus.reach[1] + .1);
          expect(apparent(level, pose.x, pose.z, world)).toBeGreaterThan(REEF.octopus.clear - .08);
          expect(world - floor).toBeGreaterThan(0);
          // (its middle rides as high as its arms, spread half a unit to a side, need over the sloping shelf: its hull, marine-bodies.ts, over
          // the bare bottom as it is drawn; a hair more in a jet)
          expect(world - lowestMiddle(drawn, hullOf('day-octopus'), 0, pose.x, pose.z, pose.heading, pose.pitch, pose.bank)).toBeLessThan(.12);
          expect(pose.hide).toEqual([0, 0]);
          seen.octopus++;
        } else if (model === 'giant-cuttlefish') {
          // Over the reef edge, higher in the water, never on the bottom or out over the deep.
          expect(reach).toBeGreaterThan(REEF.cuttlefish.reach[0] - .2);
          expect(reach).toBeLessThan(REEF.cuttlefish.reach[1] + .25);
          expect(world).toBeGreaterThan(REEF.cuttlefish.height[0] - .05);
          // (or as high as its body needs to clear the bottom under it whichever way it points, marine-bodies.ts: in the shallow lagoon by
          // the beach and over the foot of the crest's rise that is all the water it has, and then its back is at the surface, not above it.
          // The bottom as it is drawn, which is a little higher than the formula between the lattice's rings on the rise.)
          const way = Math.atan2(pose.z, pose.x) + Math.PI / 2;
          // (and as it is banked and pitched as drawn)
          let needs = lowestMiddle(drawn, hullOf('giant-cuttlefish'), .004, pose.x, pose.z, pose.heading, pose.pitch, pose.bank);
          for (let k = 0; k < 4; k++) needs = Math.max(needs, lowestMiddle(drawn, hullOf('giant-cuttlefish'), 0, pose.x, pose.z, way + k * Math.PI / 4, 0, 0));
          expect(world).toBeLessThan(Math.max(REEF.cuttlefish.height[1] + .08, needs + .06));
          expect(world + hullOf('giant-cuttlefish').crest).toBeLessThan(OCEAN.surfaceLevel + .05);
          expect(world - floor).toBeGreaterThan(REEF.cuttlefish.floor * .5);
          seen.cuttlefish++;
        } else if (Math.max(...pose.hide!) < .99) {
          // Whatever of the moray is in sight lies on the shelf near the island.
          const head = { x: pose.x + Math.sin(pose.heading) * REEF_SIZE['giant-moray'] / 2, z: pose.z + Math.cos(pose.heading) * REEF_SIZE['giant-moray'] / 2 };
          const out = pose.hide![1] > 0 ? null : head;
          if (out) expect(ground(level, out.x, out.z).reach).toBeGreaterThan(.45);
          if (out) expect(ground(level, out.x, out.z).reach).toBeLessThan(1.05);
          // On the bottom (judged under its middle, which may be in the rock while it slides in or out): as low as its hull allows over the
          // bottom with the coral heads and rock it lies against on it, as the octopus's (it rides over them, half withdrawn, for the seconds a
          // visitor lingers by the den).
          expect(world - lowestMiddle(propped, hullOf('giant-moray'), 0, pose.x, pose.z, pose.heading, pose.pitch, pose.bank)).toBeLessThan(.12);
          seen.moray++;
        }
      }
    }
    expect(seen.octopus).toBeGreaterThan(0);
    expect(seen.cuttlefish).toBeGreaterThan(0);
    expect(seen.moray).toBeGreaterThan(0);
  }
});

test('the other octopuses and cuttlefish live as the first of their kind do, each in its own body: on the bottom, or over the reef edge', () => {
  const seabed = createSeabed(1, 'reef'), drawn = { floor: seabed.exact };
  for (const model of ['giant-pacific-octopus', 'blue-ringed-octopus', 'mimic-octopus', 'coconut-octopus', 'flamboyant-cuttlefish', 'broadclub-cuttlefish'] as const) {
    const reef = createReefLife([{ model, lane: 0 }], 1, { seed: .6, bottom: () => seabed.exact }), hull = hullOf(model), first = { ...reef.get(0)! };
    let far = 0;
    for (let frame = 0; frame < 60 * 60; frame++) {
      reef.step(1 / 60, []);
      if (frame % 60) continue;
      reef.publish(1);
      const pose = reef.get(0)!, over = pose.y + SWIM_LEVEL - lowestMiddle(drawn, hull, 0, pose.x, pose.z, pose.heading, pose.pitch, pose.bank);
      far = Math.max(far, Math.hypot(pose.x - first.x, pose.z - first.z));
      // (the tips of the broadclub's drooping arms may just brush a rise as it turns over it)
      expect({ model, clear: over > -.04 }).toEqual({ model, clear: true });
      if (REEF_SPECIES[model] === 'octopus') expect({ model, low: over < .12 }).toEqual({ model, low: true });
      // The coconut octopus never jets off with its shell in its arms.
      if (model === 'coconut-octopus') expect(pose.jet).toBe(0);
    }
    expect({ model, moved: far > .3 }).toEqual({ model, moved: true });
  }
});

test('octopuses at neighbouring rocks do not rest on top of one another', () => {
  for (const shape of ['reef', 'volcanic', 'kelp', 'mangrove', 'wreck'] as const) for (const level of [1, 6]) {
    const { rocks } = reefRocks(level, 0, 4, 0, shape);
    rocks.forEach((a, i) => rocks.slice(i + 1).forEach((b) => expect(Math.hypot(a.spotX - b.spotX, a.spotZ - b.spotZ)).toBeGreaterThan(.6)));
  }
});

test('the reef rocks sit on the shelf, clear of the corals, the reef rock, the islets and each other, at every level', () => {
  for (let level = 1; level <= 6; level++) {
    const { dens, rocks } = reefRocks(level, 2, 3), all = [...dens.flat(), ...rocks], s = islandScale(level);
    for (const rock of all) {
      const { reach, floor } = ground(level, rock.x, rock.z);
      expect(reach).toBeGreaterThan(.6);
      expect(reach).toBeLessThan(1);
      expect(rock.floor).toBeCloseTo(floor, 2);
      for (const [px, pz] of Object.values(SEABED_PROPS)) expect(Math.hypot(px * s - rock.x, pz * s - rock.z)).toBeGreaterThan(.65);
      for (const islet of islets(level)) expect(Math.hypot(islet.position[0] * s - rock.x, islet.position[1] * s - rock.z)).toBeGreaterThan(1.2);
      for (const other of all) if (other !== rock) expect(Math.hypot(other.x - rock.x, other.z - rock.z)).toBeGreaterThan(1.15);
      expect(Math.hypot(rock.dirX, rock.dirZ)).toBeCloseTo(1, 6);
    }
    // A moray's two dens face each other along the coast, far enough apart for it to come all the way out between them.
    for (const [a, b] of dens) {
      expect(Math.hypot(a.spotX - b.spotX, a.spotZ - b.spotZ)).toBeGreaterThan(REEF_SIZE['giant-moray'] * 1.05);
      expect(a.dirX * (b.x - a.x) + a.dirZ * (b.z - a.z)).toBeGreaterThan(0);
      expect(b.dirX * (a.x - b.x) + b.dirZ * (a.z - b.z)).toBeGreaterThan(0);
      for (const den of [a, b]) expect(Math.hypot(den.spotX - den.x, den.spotZ - den.z)).toBeCloseTo(REEF_ROCK.mouth, 6);
    }
    // An octopus rests beside its rock, clear of it.
    for (const rock of rocks) expect(Math.hypot(rock.spotX - rock.x, rock.spotZ - rock.z)).toBeCloseTo(REEF_ROCK.rest, 6);
  }
});

/** Count each animal's behaviors over `seconds` of a reef on its own, with these visitors standing by. */
function watch(models: ReefModel[], seconds: number, visitors: ReefVisitor[] = [], level = 1) {
  const members = models.map((model, i) => ({ model, lane: i }));
  const reef = createReefLife(members, level, { seed: .25 });
  const states = members.map(() => new Map<string, number>()), changes = members.map(() => [] as string[]);
  for (let frame = 0; frame < seconds * 60; frame++) {
    reef.step(1 / 60, visitors);
    members.forEach(({ lane }, i) => {
      const { state } = reef.inspect(lane)!;
      states[i].set(state, (states[i].get(state) ?? 0) + 1 / 60);
      if (changes[i][changes[i].length - 1] !== state) changes[i].push(state);
    });
  }
  reef.publish(1);
  return { reef, states, changes };
}

test('the octopus walks its patch of shelf, rests by its rock, and now and then jets a short way, mantle first', () => {
  const { states, changes } = watch(['day-octopus'], 900);
  const time = (state: string) => states[0].get(state) ?? 0;
  expect(time('rest')).toBeGreaterThan(120);
  expect(time('crawl')).toBeGreaterThan(120);
  // Resting by its rock is common but not most of the time.
  expect(time('rest')).toBeLessThan(600);
  // Short jets now and then: lining up, the push, a glide, settling back down; never more often than its cooldown allows.
  const jets = changes[0].filter((s) => s === 'jet').length;
  expect(jets).toBeGreaterThanOrEqual(1);
  expect(jets).toBeLessThanOrEqual(900 / REEF.octopus.jet.cooldown);
  const order = changes[0].join(' ');
  expect(order).toContain('aim jet glide settle');
});

test('a large shark passing close above makes the octopus still, flat and darker; it carries on once the shark has gone', () => {
  const reef = createReefLife([{ model: 'day-octopus', lane: 0 }], 1, { seed: .25 });
  for (let frame = 0; frame < 30 * 60 && reef.inspect(0)!.state !== 'crawl'; frame++) reef.step(1 / 60, []);
  expect(reef.inspect(0)!.state).toBe('crawl');
  for (let frame = 0; frame < 60; frame++) reef.step(1 / 60, []);
  reef.publish(1);
  const walking = { ...reef.get(0)!, tone: [...reef.get(0)!.tone!] };
  const pose = reef.get(0)!;
  // A great white right over it (apparent position: shifted toward the viewer like the open-water animals').
  const shark: ReefVisitor = { x: pose.x, z: pose.z + .24, hx: 1, hz: 0, threat: 1, size: 1.15, width: .45, presence: 1 };
  for (let frame = 0; frame < 4 * 60; frame++) reef.step(1 / 60, [shark]);
  reef.publish(1);
  const wary = reef.get(0)!;
  expect(reef.inspect(0)!.alarm).toBe(1);
  expect(wary.speed).toBeLessThan(.01);
  expect(wary.rest).toBeGreaterThan(.5);
  expect(wary.tone![0]).toBeLessThan(walking.tone[0] - .1);
  // A dolphin is not a large shark: no alarm.
  const after = createReefLife([{ model: 'day-octopus', lane: 0 }], 1, { seed: .25 });
  const dolphin: ReefVisitor = { ...shark, threat: .65, size: .8 };
  for (let frame = 0; frame < 4 * 60; frame++) after.step(1 / 60, [dolphin]);
  expect(after.inspect(0)!.alarm).toBe(0);
  // Once the shark has gone, it relaxes again.
  for (let frame = 0; frame < 2 * 60; frame++) reef.step(1 / 60, []);
  expect(reef.inspect(0)!.alarm).toBe(0);
});

test('the cuttlefish hovers and glides over its reef edge, and a predator close by sends it jetting away, darker and bolder', () => {
  const calm = watch(['giant-cuttlefish'], 600);
  const time = (state: string) => calm.states[0].get(state) ?? 0;
  expect(time('hover')).toBeGreaterThan(100);
  expect(time('cruise')).toBeGreaterThan(100);
  // Unprompted jets are rare.
  expect(calm.changes[0].filter((s) => s === 'push').length).toBeLessThanOrEqual(600 / REEF.cuttlefish.jet.every[0] + 1);

  const reef = createReefLife([{ model: 'giant-cuttlefish', lane: 0 }], 1, { seed: .25 });
  reef.step(1 / 60, []);
  const at = reef.inspect(0)!;
  const shark: ReefVisitor = { x: at.x + .5, z: at.z + .2, hx: 0, hz: 1, threat: 1, size: 1.15, width: .45, presence: 1 };
  const states = new Set<string>();
  let darkest = 1, boldest = 1, fastest = 0;
  for (let frame = 0; frame < 3 * 60; frame++) {
    reef.step(1 / 60, [shark]);
    reef.publish(1);
    const pose = reef.get(0)!;
    states.add(reef.inspect(0)!.state);
    darkest = Math.min(darkest, pose.tone![0]); boldest = Math.max(boldest, pose.tone![2]); fastest = Math.max(fastest, pose.speed);
  }
  expect([...states]).toEqual(expect.arrayContaining(['brace', 'push', 'coast']));
  expect(darkest).toBeLessThan(.9);
  expect(boldest).toBeGreaterThan(1.4);
  expect(fastest).toBeGreaterThan(REEF.cuttlefish.cruise * 3);
  // It jetted away from the shark, backward (mantle first).
  const after = reef.inspect(0)!;
  expect(Math.hypot(after.x - shark.x, after.z - shark.z)).toBeGreaterThan(Math.hypot(at.x - shark.x, at.z - shark.z));
});

test('the moray lies in its den with its head out, now and then moving to its other den along the shelf', () => {
  const { reef, states, changes } = watch(['giant-moray'], 900);
  const time = (state: string) => states[0].get(state) ?? 0;
  expect(time('den')).toBeGreaterThan(400);
  // A move: out of the den, along the shelf, head first into the other den, round out of sight, and out again.
  expect(changes[0].join(' ')).toContain('den leave swim approach go-in inside come-out den');
  expect(reef.inspect(0)!.den === 0 || reef.inspect(0)!.den === 1).toBe(true);

  // In its den, the body goes into the rock right at the den's mouth.
  const moray = createReefLife([{ model: 'giant-moray', lane: 0 }], 1, { seed: .25 });
  moray.step(1 / 60, []);
  moray.publish(1);
  const pose = moray.get(0)!, info = moray.inspect(0)!, den = info.dens[info.den];
  const length = REEF_SIZE['giant-moray'], along = pose.hide![0];
  const cutX = pose.x + Math.sin(pose.heading) * (along - .5) * length, cutZ = pose.z + Math.cos(pose.heading) * (along - .5) * length;
  expect(Math.hypot(cutX - den.spotX, cutZ - den.spotZ)).toBeLessThan(.01);
  expect(along).toBeGreaterThan(.45);
  expect(along).toBeLessThan(.6);
  expect(pose.rest).toBeGreaterThan(.9);
});

test('a large animal very close sends the moray back into its den; it comes out again once the water is clear', () => {
  const reef = createReefLife([{ model: 'giant-moray', lane: 0 }], 1, { seed: .25 });
  reef.step(1 / 60, []);
  reef.publish(1);
  const before = reef.get(0)!.hide![0], info = reef.inspect(0)!, den = info.dens[info.den];
  const head = { x: den.spotX + den.dirX * .4, z: den.spotZ + den.dirZ * .4 };
  // A whale shark (large, harmless) brushing right past its head counts; a turtle (small) does not.
  const turtle: ReefVisitor = { x: head.x, z: head.z + .2, hx: 1, hz: 0, threat: .1, size: .55, width: .6, presence: 1 };
  for (let frame = 0; frame < 3 * 60; frame++) reef.step(1 / 60, [turtle]);
  expect(reef.inspect(0)!.state).toBe('den');
  const whale: ReefVisitor = { ...turtle, threat: .3, size: 1.4 };
  for (let frame = 0; frame < 3 * 60; frame++) reef.step(1 / 60, [whale]);
  reef.publish(1);
  expect(reef.inspect(0)!.state).toBe('retreat');
  expect(reef.get(0)!.hide![0]).toBeGreaterThan(before + .2);
  for (let frame = 0; frame < 20 * 60; frame++) reef.step(1 / 60, []);
  reef.publish(1);
  expect(reef.inspect(0)!.state).toBe('den');
  expect(reef.get(0)!.hide![0]).toBeCloseTo(REEF.moray.inside, 1);
});

test('new reef discoveries arrive their own way: the octopus edges out by its rock, the cuttlefish glides in from the deep side, the moray comes out of its den', () => {
  const members = DWELLERS.map(({ model }, lane) => ({ model: model as ReefModel, lane }));
  const reef = createReefLife(members, 1, { seed: .25, arriving: [0, 1, 2] });
  for (const { lane } of members) {
    expect(reef.arrival(lane)!.stage).toBe('offstage');
    expect(reef.dive(lane).visible).toBe(false);
    expect(reef.dive(lane).opacity).toBe(0);
  }
  for (const { lane } of members) expect(reef.arrive(lane)).toBe(true);
  // Already on its way: not again.
  expect(reef.arrive(0)).toBe(false);
  expect(reef.inspect(0)!.state).toBe('emerge');
  expect(reef.inspect(1)!.state).toBe('enter');
  expect(reef.inspect(2)!.state).toBe('inside');
  const start = { x: reef.inspect(1)!.x, z: reef.inspect(1)!.z };
  let arrived = 0;
  for (let frame = 0; frame < 30 * 60 && arrived < 3; frame++) {
    reef.step(1 / 60, []);
    arrived = members.filter(({ lane }) => reef.arrival(lane)!.stage === 'arrived').length;
  }
  expect(arrived).toBe(3);
  for (const { lane } of members) expect(reef.dive(lane)).toMatchObject({ depth: 0, opacity: 1, visible: true });
  // The cuttlefish came in toward the island from deeper water.
  const now = reef.inspect(1)!;
  expect(ground(1, now.x, now.z).reach).toBeLessThan(ground(1, start.x, start.z).reach);
  // Put straight in place (reduced motion): settled at once.
  const instant = createReefLife(members, 1, { arriving: [2] });
  expect(instant.arrive(2, { instant: true })).toBe(true);
  expect(instant.arrival(2)!.stage).toBe('arrived');
  expect(instant.inspect(2)!.state).toBe('den');
});

test('a new level moves the rocks out with the island, and the animals with them', () => {
  const motion = createMarineMotion(DWELLERS, 1, { seed: .25 });
  motion.step(1, true);
  // Copies: poses are updated in place.
  const moray = { ...motion.get(7)! }, octopus = { ...motion.get(5)! };
  motion.setLevel(5);
  motion.step(1 / 60, true);
  const ratio = islandScale(5) / islandScale(1);
  // The moray stays in its den, its body still entering the rock at the den's (moved) mouth.
  const info = motion.reef!.inspect(7)!, den = info.dens[info.den], pose = motion.get(7)!;
  expect(info.state).toBe('den');
  const along = pose.hide![0], length = REEF_SIZE['giant-moray'];
  expect(Math.hypot(pose.x + Math.sin(pose.heading) * (along - .5) * length - den.spotX, pose.z + Math.cos(pose.heading) * (along - .5) * length - den.spotZ)).toBeLessThan(.02);
  expect(Math.hypot(pose.x, pose.z)).toBeCloseTo(Math.hypot(moray.x, moray.z) * ratio, 0);
  expect(Math.hypot(motion.get(5)!.x, motion.get(5)!.z)).toBeGreaterThan(Math.hypot(octopus.x, octopus.z));
});

test('a footprint gap measures to the body, not just its middle', () => {
  const shark: ReefVisitor = { x: 0, z: 0, hx: 1, hz: 0, threat: 1, size: 1, width: .4, presence: 1 };
  // Off the nose, the side and the tail.
  expect(visitorGap(shark, 1.5, 0)).toBeCloseTo(.1, 6);
  expect(visitorGap(shark, 0, 1)).toBeCloseTo(.6, 6);
  expect(visitorGap(shark, -1, .6)).toBeCloseTo(.2, 6);
});

test('a reef animal whose turn ends fades out where it is over about 4 s, dimming at once and slowly going', () => {
  const members = DWELLERS.map(({ model }, lane) => ({ model: model as ReefModel, lane }));
  const reef = createReefLife(members, 1, { seed: .3 });
  for (let frame = 0; frame < 60 * 5; frame++) reef.step(1 / 60, []);
  // The cuttlefish hovers in the open, never hidden: its opacity is its fade.
  const at = reef.inspect(1)!;
  expect(reef.depart(1)).toBe(true);
  const opacity: number[] = [];
  for (let frame = 1; frame <= 60 * 4; frame++) {
    reef.step(1 / 60, []);
    if (frame % 60 === 0) opacity.push(reef.get(1) ? reef.dive(1).opacity : 0);
    // It fades where it is.
    if (reef.get(1)) expect(Math.hypot(reef.inspect(1)!.x - at.x, reef.inspect(1)!.z - at.z)).toBeLessThan(.6);
  }
  // A third gone in the first second (with 2.2 s, nearly half), some still there after 3 s, gone by 4 s.
  expect(opacity[0]).toBeGreaterThan(.6);
  expect(opacity[0]).toBeLessThan(.7);
  expect(opacity[1]).toBeGreaterThan(.3);
  expect(opacity[2]).toBeGreaterThan(.1);
  expect(opacity[3]).toBe(0);
  expect(reef.get(1)).toBeUndefined();
  expect(reef.swimmers.map((s) => s.lane)).toEqual([0, 2]);
});

test("a rock, den or anemone, once placed, stays laid out when its animal's turn ends; the next of its kind moves in", () => {
  const reef = createReefLife([{ model: 'day-octopus', lane: 0 }, { model: 'giant-moray', lane: 1 }, { model: 'clownfish', lane: 2 }], 1, { seed: .5 });
  const rocks = reef.rocks.map(({ x, z }) => [x, z]);
  expect(reef.placed).toEqual({ morays: 1, octopuses: 1, anemones: 1 });
  for (const lane of [0, 1, 2]) expect(reef.depart(lane, { instant: true })).toBe(true);
  // No one lives there now, but every place is still laid out (`placed`: what the scene should draw), and the rocks are where they were.
  expect(reef.counts).toEqual({ morays: 0, octopuses: 0, anemones: 0 });
  expect(reef.placed).toEqual({ morays: 1, octopuses: 1, anemones: 1 });
  expect(reef.rocks.map(({ x, z }) => [x, z])).toEqual(rocks);
  // A new octopus takes the first octopus's rock, a second moray a new pair of dens beside the first's.
  expect(reef.add({ model: 'day-octopus', lane: 3 })).toBe(true);
  expect(reef.rocks).toContain(reef.inspect(3)!.rock);
  expect(reef.placed).toEqual({ morays: 1, octopuses: 1, anemones: 1 });
  expect(reef.add({ model: 'giant-moray', lane: 4 })).toBe(true);
  expect(reef.add({ model: 'giant-moray', lane: 5 })).toBe(true);
  expect(reef.placed).toEqual({ morays: 2, octopuses: 1, anemones: 1 });
  expect(reef.depart(5, { instant: true })).toBe(true);
  expect(reef.counts.morays).toBe(1);
  expect(reef.placed.morays).toBe(2);
  // A new level moves them all out with the island, none lost.
  reef.setLevel(3);
  expect(reef.placed).toEqual({ morays: 2, octopuses: 1, anemones: 1 });
  expect(reef.rocks).toHaveLength(2 * 2 + 1 + 1);
});

test("a deleted reef species' rock, den or anemone goes with it, unless one whose turn ended still holds it", () => {
  const members = [{ model: 'day-octopus', lane: 0 }, { model: 'giant-moray', lane: 1 }, { model: 'giant-moray', lane: 2 }, { model: 'clownfish', lane: 3 }] as const;
  const reef = createReefLife(members, 1, { seed: .5 });
  expect(reef.placed).toEqual({ morays: 2, octopuses: 1, anemones: 1 });
  // Deleted (not leaving): the octopus's rock and the anemone go, and the scene draws none.
  expect(reef.remove(0)).toBe(true);
  expect(reef.remove(3)).toBe(true);
  expect(reef.placed).toEqual({ morays: 2, octopuses: 0, anemones: 0 });
  // The first moray's turn ends: its dens stay. The second, deleted, gives its own up; the first's are still held.
  expect(reef.depart(1, { instant: true })).toBe(true);
  expect(reef.placed.morays).toBe(2);
  expect(reef.remove(2)).toBe(true);
  expect(reef.placed).toEqual({ morays: 1, octopuses: 0, anemones: 0 });
  expect(reef.rocks).toHaveLength(2);
  // One leaving at the end of its turn and taken off before it has faded (the island out of view) keeps its place, as if it had faded.
  expect(reef.add({ model: 'day-octopus', lane: 4 }, { instant: true })).toBe(true);
  expect(reef.depart(4)).toBe(true);
  expect(reef.remove(4)).toBe(true);
  expect(reef.counts.octopuses).toBe(0);
  expect(reef.placed).toEqual({ morays: 1, octopuses: 1, anemones: 0 });
});

test('the reef animals roam: over 300 s, on every island and level with a cuttlefish and for several seeds, the cuttlefish glides about its reef edge and the octopus is out at least once every 30 s', () => {
  // (as each island has them: the Coral Reef's octopus, cuttlefish, moray and clownfish; the Kelp Forest's octopus, cuttlefish and wolf eel)
  const STAY = .15, OUT = .25, SECONDS = 300, dt = 1 / 30;
  // (every level for one seed; for two more, the levels whose octopus stays longest by its rock: the reef's first two, the kelp's last two)
  for (const seed of [.25, .5, .75]) {
    for (const shape of ['reef', 'kelp'] as const) {
      for (const level of seed === .25 ? [1, 2, 3, 4, 5, 6] : [1, 2, 5, 6]) {
        const members: { model: ReefModel; lane: number }[] = [{ model: 'day-octopus', lane: 0 }, { model: 'giant-cuttlefish', lane: 1 }, { model: 'giant-moray', lane: 2 }];
        if (shape === 'reef') members.push({ model: 'clownfish', lane: 3 });
        // (their everyday round: a special move holds one where it is for some ten seconds more, tested below)
        const reef = createReefLife(members, level, { seed, shape, acts: false });
        let { x: px, z: pz } = reef.inspect(1)!, ax = px, az = pz, travel = 0, since = 0, longest = 0;
        let lastOut = 0, atRock = 0, outings = 0, wasOut = false;
        for (let frame = 1; frame <= SECONDS / dt; frame++) {
          reef.step(dt, []);
          const t = frame * dt, c = reef.inspect(1)!, o = reef.inspect(0)!;
          // The cuttlefish: how far it goes, and its longest stay within a few centimetres of one spot.
          travel += Math.hypot(c.x - px, c.z - pz); px = c.x; pz = c.z;
          if (Math.hypot(c.x - ax, c.z - az) > STAY) { ax = c.x; az = c.z; since = t; }
          longest = Math.max(longest, t - since);
          // The octopus: its longest stretch by its rock (within OUT of its resting spot) between outings, and how often it goes out.
          const out = Math.hypot(o.x - o.rock!.spotX, o.z - o.rock!.spotZ) > OUT;
          if (out) lastOut = t; else atRock = Math.max(atRock, t - lastOut);
          if (out && !wasOut) outings++;
          wasOut = out;
        }
        const where = `${shape} at level ${level}, seed ${seed}`;
        expect({ where, travelled: travel >= 3, stayed: longest <= 12, atRock: atRock <= 30, outings: outings >= 8 })
          .toEqual({ where, travelled: true, stayed: true, atRock: true, outings: true });
      }
    }
  }
}, 120000);

test('a cuttlefish keeps hover spots over its stretch of reef edge, enough to glide between on every island and level, however many share the reef', () => {
  for (const shape of ['reef', 'kelp', 'wreck', 'mangrove', 'volcanic'] as const) {
    for (let level = 1; level <= 6; level++) {
      const reef = createReefLife([0, 1, 2, 3].map((lane) => ({ model: 'giant-cuttlefish' as const, lane })), level, { seed: .25, shape });
      for (const lane of [0, 1, 2, 3]) expect(reef.inspect(lane)!.spots).toBeGreaterThanOrEqual(REEF.cuttlefish.spots.fewest);
    }
  }
});

/** The garden eels and the seahorse as createMarineMotion makes them: on the seabed as it is drawn, clear of what stands on it. */
const ROOTED = ['garden-eel', 'common-seahorse'] as const;
function rootedAt(level: number, shape: 'reef' | 'mangrove') {
  const seabed = createSeabed(level, shape);
  const reef = createReefLife(ROOTED.map((model, lane) => ({ model, lane })), level, { shape, seed: .25, bottom: () => seabed.exact, stands: () => (x, z) => seabed.floor(x, z) - seabed.ground(x, z) });
  return { seabed, reef };
}

test('the garden eels and the seahorse never leave their place, standing on the bottom, wholly under water', () => {
  for (const [shape, model] of [['reef', 'garden-eel'], ['mangrove', 'common-seahorse']] as const) {
    for (const level of [1, 6]) {
      const { seabed, reef } = rootedAt(level, shape), lane = ROOTED.indexOf(model), hull = hullOf(model), first = { ...reef.get(lane)! };
      // A great white passing right over them changes nothing.
      const shark: ReefVisitor = { x: first.x, z: first.z + .4, hx: 1, hz: 0, threat: 1, size: 1.2, width: .4, presence: 1 };
      for (let frame = 0; frame < 60 * 20; frame++) reef.step(1 / 60, [shark]);
      reef.publish(1);
      const pose = reef.get(lane)!;
      expect([pose.x, pose.z, pose.heading, pose.speed, pose.turn]).toEqual([first.x, first.z, first.heading, 0, 0]);
      const lowest = lowestMiddle({ floor: seabed.exact }, hull, 0, pose.x, pose.z, pose.heading, pose.pitch, pose.bank);
      expect(pose.y + SWIM_LEVEL - lowest).toBeGreaterThanOrEqual(0);
      expect(pose.y + SWIM_LEVEL - lowest).toBeLessThan(.01);
      expect(pose.y + SWIM_LEVEL + hull.crest).toBeLessThan(OCEAN.surfaceLevel);
      // Tapped, it makes its own move where it stands, and is back as it was.
      expect(reef.encounter(lane)).toBe(model === 'garden-eel' ? 'sink-away' : 'greeting-dance');
      for (let frame = 0; frame < 60 * 12; frame++) reef.step(1 / 60, []);
      reef.publish(1);
      const after = reef.get(lane)!;
      expect([after.x, after.z, after.y]).toEqual([first.x, first.z, pose.y]);
      expect(Math.abs(Math.sin((after.heading - first.heading) / 2))).toBeLessThan(1e-3);
      expect(reef.dive(lane)).toMatchObject({ depth: 0, opacity: 1, visible: true });
    }
  }
});

test('every reef animal makes its own special move, by itself and when tapped, and goes back to its everyday business', () => {
  for (const model of Object.keys(REEF_SIZE) as ReefModel[]) {
    const reef = createReefLife([{ model, lane: 0 }], 3, { seed: .25, shape: model === 'wolf-eel' ? 'kelp' : 'reef' }), pose = () => { reef.publish(1); return reef.get(0)!; };
    // By itself, within its first minutes (it waits until it is about its everyday business)...
    let began = NaN, last = { ...pose() }, jump = 0, hidden = 0;
    for (let frame = 0; frame < 60 * 150; frame++) {
      reef.step(1 / 60, []);
      const now = pose(), moving = !!now.gesture;
      if (moving && Number.isNaN(began)) began = frame / 60;
      // (a moray hidden in one den comes out of another)
      if (moving || last.gesture) jump = Math.max(jump, Math.abs(now.y - last.y), Math.hypot(now.x - last.x, now.z - last.z), Math.abs(wrap(now.pitch - last.pitch)) / 4, Math.abs(wrap(now.bank - last.bank)) / 4);
      if (moving) hidden = Math.max(hidden, now.hide![0]);
      last = { ...now };
    }
    expect([model, began > 20 && began < 120]).toEqual([model, true]);
    expect([model, jump < .06]).toEqual([model, true]);
    expect(hidden).toBeLessThanOrEqual(.95);
    // ...and when tapped, once at a time (a clownfish mid-dart answers as well).
    let told: string | null = null;
    for (let second = 0; second < 60 && !told; second++) {
      if (!reef.get(0)!.gesture) told = reef.encounter(0);
      for (let frame = 0; frame < 60 && !told; frame++) { reef.step(1 / 60, []); reef.publish(1); }
    }
    expect([model, told && told in SPECIES_MOVES]).toEqual([model, true]);
    expect(reef.encounter(0)).toBeNull();
    for (let frame = 0; frame < 60 * 14; frame++) reef.step(1 / 60, []);
    const rested = pose();
    expect([model, rested.gesture, rested.cloud![1], rested.kick]).toEqual([model, undefined, 0, 0]);
  }
});

test('they stand on open sand on their own islands at every level: nothing under them, clear of the dens, rocks, anemones and the small life', () => {
  for (const [shape, model] of [['reef', 'garden-eel'], ['mangrove', 'common-seahorse']] as const) {
    for (let level = 1; level <= 6; level++) {
      const { seabed, reef } = rootedAt(level, shape), { x, z } = reef.inspect(ROOTED.indexOf(model))!, hull = hullOf(model), size = Math.max(hull.width, hull.length), where = `${model} at level ${level}`;
      const { dens, rocks, anemones } = reefRocks(level, 2, 3, 2, shape);
      for (const rock of [...dens.flat(), ...rocks, ...anemones]) expect({ where, clear: Math.hypot(rock.x - x, rock.z - z) > size + REEF_ROCK.radius }).toEqual({ where, clear: true });
      for (const home of macroHomes(level, Object.keys(MACRO_SPECIES) as MacroSpecies[], shape)) expect({ where, clear: Math.hypot(home.x - x, home.z - z) > size + MACRO.radius[home.kind] }).toEqual({ where, clear: true });
      let under = seabed.floor(x, z) - seabed.ground(x, z);
      for (let k = 0; k < 12; k++) { const px = x + Math.cos(k * Math.PI / 6) * size / 2, pz = z + Math.sin(k * Math.PI / 6) * size / 2; under = Math.max(under, seabed.floor(px, pz) - seabed.ground(px, pz)); }
      expect({ where, under: under < .01 }).toEqual({ where, under: true });
    }
  }
});

test('the garden eels and the seahorse arrive and leave by coming into view, and fading, where they stand', () => {
  const reef = createReefLife(ROOTED.map((model, lane) => ({ model, lane })), 1, { seed: .25, arriving: [0, 1] });
  const at = ROOTED.map((_, lane) => reef.inspect(lane)!);
  for (const lane of [0, 1]) { expect(reef.dive(lane).visible).toBe(false); expect(reef.arrive(lane)).toBe(true); }
  for (let frame = 0; frame < 60 * 4; frame++) reef.step(1 / 60, []);
  for (const lane of [0, 1]) {
    expect(reef.arrival(lane)!.stage).toBe('arrived');
    expect(reef.dive(lane)).toMatchObject({ depth: 0, opacity: 1, visible: true });
    expect([reef.inspect(lane)!.x, reef.inspect(lane)!.z]).toEqual([at[lane].x, at[lane].z]);
  }
  // Their places are no rock for the scene to draw.
  expect(reef.rocks).toHaveLength(0);
  expect(reef.depart(0)).toBe(true);
  for (let frame = 0; frame < 60 * 4; frame++) reef.step(1 / 60, []);
  expect(reef.get(0)).toBeUndefined();
  // As the island grows they move out with it.
  reef.setLevel(4);
  for (let frame = 0; frame < 5; frame++) reef.step(1 / 60, []);
  expect(Math.hypot(reef.inspect(1)!.x, reef.inspect(1)!.z)).toBeGreaterThan(Math.hypot(at[1].x, at[1].z));
});
