import { afterEach, describe, expect, it, test } from '@jest/globals';
import { flatSeabed } from '../../test-support/flat-seabed';
import { shoreDistance, shorePolygons, type IslandShape } from '../island-outline';
import { hullOf } from '../marine-bodies';
import { createMarineMotion, MOVEMENT, WORLD, type MarineMember } from '../marine-motion';
import { OCEAN } from '../ocean';
import { cardCamera, oceanScale, smoothstep, viewHeight, type World } from '../steering';
import type { MarineModel } from '../swimming';

const SIX: MarineModel[] = ['whale-shark', 'great-white-shark', 'tiger-shark', 'reef-manta', 'mola-mola', 'green-turtle'];
/** Every species with its own model, as the showcase shows them. */
const SPECIES: MarineModel[] = [...SIX, 'scalloped-hammerhead', 'bottlenose-dolphin'];
const school = (models: MarineModel[]): MarineMember[] => models.map((model, lane) => ({ model, lane }));
/**
 * The bottom for the tests of how a species moves by itself (its speed, turns, distance from the island, breaths): flat and deep,
 * so the island's shallows, which keep a big body to the deep water, do not bend what is measured. The tests of staying in view and
 * clear of the island run over the island's own seabed.
 */
const flat = { seabed: flatSeabed() };
const frameEdge = (x: number, z: number, world: World = WORLD) => ((x / world.x) ** 6 + ((z - (world.cz ?? 0)) / world.z) ** 6) ** (1 / 6);

/** Separation of two footprint ellipses (negative when they overlap), from projected gaps over many axes. */
function footprintGap(a: { x: number; z: number; heading: number; m: { halfLength: number; halfWidth: number } }, b: typeof a) {
  const reach = (p: typeof a, ux: number, uz: number) => Math.hypot(
    p.m.halfLength * (ux * Math.sin(p.heading) + uz * Math.cos(p.heading)), p.m.halfWidth * (ux * Math.cos(p.heading) - uz * Math.sin(p.heading)));
  let best = -Infinity;
  for (let k = 0; k < 36; k++) {
    const t = Math.PI * k / 36, ux = Math.cos(t), uz = Math.sin(t);
    best = Math.max(best, Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz) - reach(a, ux, uz) - reach(b, ux, uz));
  }
  return best;
}

/** Every number of a pose is one (a special move's gesture and colours are lists of them, and unset while there is none). */
const sound = (pose: object): boolean => Object.values(pose).every((v) => v === undefined || v === null || (typeof v === 'object' ? sound(v) : typeof v !== 'number' || Number.isFinite(v)));

test('animals stay in view and clear of the island and islets, at every level and school size', () => {
  for (const level of [1, 6]) {
    const [main, ...islets] = shorePolygons(level);
    for (const count of [2, 8]) {
      const members = school(Array.from({ length: count }, (_, i) => SPECIES[i % SPECIES.length]));
      const motion = createMarineMotion(members, level);
      for (let frame = 0; frame < 4800; frame++) {
        motion.step(.05, true);
        if (frame % 8) continue;
        for (const { lane } of members) {
          const pose = motion.get(lane)!, seen = motion.inspect(lane)!;
          expect(sound(pose)).toBe(true);
          // Judged where the camera shows it: inside the frame (a whale shark rounding a level 6 islet may
          // swing briefly into the haze at the corner), and its center well off the beach.
          expect(frameEdge(seen.x, seen.z, motion.ocean.world)).toBeLessThan(level > 4 ? 1.35 : 1.15);
          expect(shoreDistance([main], seen.x, seen.z)).toBeGreaterThan(seen.m.islandClearance - .75);
          expect(shoreDistance([main], seen.x, seen.z)).toBeGreaterThan(seen.m.halfWidth * .85);
          if (islets.length) expect(shoreDistance(islets, seen.x, seen.z)).toBeGreaterThan(seen.m.halfWidth * .5);
        }
      }
    }
  }
});

test('turns build and settle smoothly at simulator frame rates', () => {
  const members = school(SPECIES);
  const motion = createMarineMotion(members, 1), leapt = new Map<number, number>();
  for (let frame = 0; frame < 2400; frame++) {
    const before = members.map(({ lane }) => ({ ...motion.get(lane)! }));
    motion.step(.05, true);
    before.forEach((p, i) => {
      const next = motion.get(members[i].lane)!, m = MOVEMENT[members[i].model];
      // A leap has its own speed (breach.test.ts covers it), which eases back to its cruise over a few seconds after it (a special move's
      // leap comes within a minute: special-moves.ts, SCHEDULE.first).
      if (motion.inspect(members[i].lane)!.leap) leapt.set(i, frame);
      if (frame - (leapt.get(i) ?? -Infinity) < 4 / .05) return;
      // Never faster than the species' top turn rate, and turning speeds up or eases off gradually.
      expect(Math.abs(Math.atan2(Math.sin(next.heading - p.heading), Math.cos(next.heading - p.heading)))).toBeLessThanOrEqual(m.turnRate * .05 + 1e-6);
      expect(Math.abs(next.turn - p.turn)).toBeLessThan(m.turnRate * .5);
      // (a body banks no quicker than BANK_SLEW, .8 rad/s: a turn reads)
      expect(Math.abs(next.bank - p.bank)).toBeLessThan(.045);
      expect(Math.hypot(next.x - p.x, next.z - p.z)).toBeLessThan(m.cruise * (1 + m.swing + .08) * (1 + m.surge) * .05 + 1e-6);
    });
  }
});

test('pause freezes the school and a background frame cannot teleport it', () => {
  const motion = createMarineMotion(school(SIX.slice(0, 3)));
  const before = { ...motion.get(0)! };
  motion.step(200, false);
  expect(motion.get(0)).toEqual(before);
  motion.step(200, true);
  expect(Math.hypot(motion.get(0)!.x - before.x, motion.get(0)!.z - before.z)).toBeLessThan(.03);
  expect(motion.clock()).toBeCloseTo(.05, 5);
});

test('each species moves with its own personality', () => {
  const stats = Object.fromEntries(SPECIES.map((model) => {
    // (its everyday swimming: no special moves, whose breaches roll a great white right over, special-moves.test.ts)
    const motion = createMarineMotion([{ model, lane: 0 }], 1, { ...flat, moves: { rate: 0 } });
    // (a resting tilt is to the side that puts the keel toward the open sea, the way it goes round)
    const side = motion.inspect(0)!.direction;
    let speed = 0, bank = 0, turn = 0, surge = 0, low = Infinity, high = -Infinity, tilt = Infinity, radius = Infinity;
    for (let frame = 0; frame < 12000; frame++) {
      motion.step(.05, true);
      if (frame < 200) continue;
      const p = motion.get(0)!;
      speed += p.speed / 11800;
      bank = Math.max(bank, Math.abs(p.bank - MOVEMENT[model].tilt * side));
      tilt = Math.min(tilt, p.bank * side);
      turn = Math.max(turn, Math.abs(p.turn));
      // The tightest turning circle it swims (radius, units).
      if (Math.abs(p.turn) > .05) radius = Math.min(radius, p.speed / Math.abs(p.turn));
      surge = Math.max(surge, p.pace);
      low = Math.min(low, p.y); high = Math.max(high, p.y);
      expect([p.pace, p.climb, p.turn, p.speed].every(Number.isFinite)).toBe(true);
    }
    return [model, { speed, bank, turn, surge, tilt, radius, drift: high - low }];
  }));
  const whale = stats['whale-shark'], manta = stats['reef-manta'], tiger = stats['tiger-shark'], white = stats['great-white-shark'];
  const mola = stats['mola-mola'], turtle = stats['green-turtle'], hammer = stats['scalloped-hammerhead'], dolphin = stats['bottlenose-dolphin'];
  // Drifting sunfish, slow whale shark, gliding manta, calm turtle, medium tiger shark and hammerhead,
  // medium-fast dolphin, fastest great white.
  expect(mola.speed).toBeLessThan(whale.speed);
  expect(whale.speed).toBeLessThan(manta.speed);
  expect(manta.speed).toBeLessThan(turtle.speed);
  expect(turtle.speed).toBeLessThan(tiger.speed);
  expect(tiger.speed).toBeLessThan(hammer.speed);
  expect(hammer.speed).toBeLessThan(dolphin.speed);
  expect(dolphin.speed).toBeLessThan(white.speed);
  // The whale shark and sunfish turn most reluctantly; of the heavy sharks the great white turns hardest
  // and surges; the hammerhead turns in tighter circles than any other shark; the dolphin is the most agile.
  expect(Math.max(whale.turn, mola.turn)).toBeLessThan(Math.min(manta.turn, tiger.turn, white.turn, turtle.turn, hammer.turn, dolphin.turn));
  expect(white.turn).toBeGreaterThan(Math.max(whale.turn, manta.turn, tiger.turn, mola.turn, turtle.turn));
  // (going round the island, nobody makes a U-turn: its tightest circles are its meanders and the coast's bends)
  expect(hammer.radius).toBeLessThan(Math.min(white.radius, tiger.radius, whale.radius));
  expect(dolphin.turn).toBeGreaterThan(Math.max(...SIX.map((model) => stats[model].turn), hammer.turn));
  expect(white.surge).toBeGreaterThan(1.25);
  expect(whale.surge).toBeLessThan(1.15);
  expect(dolphin.surge).toBeGreaterThan(white.surge);
  // The manta banks deepest; the whale shark barely rolls; the sunfish stays on its side; the hammerhead and
  // dolphin bank moderately.
  expect(manta.bank).toBeGreaterThan(Math.max(whale.bank, tiger.bank, white.bank, turtle.bank, mola.bank, hammer.bank, dolphin.bank));
  expect(whale.bank).toBeLessThan(.1);
  expect(mola.tilt).toBeGreaterThan(.75);
  expect(Math.min(hammer.bank, dolphin.bank)).toBeGreaterThan(white.bank);
  // The manta rises and falls the most of the sharks and rays; the air-breathers most of all (they come up to breathe: the dolphin, and since
  // the turtles breathe too, the green turtle), each twice as much as any shark or ray.
  expect(manta.drift).toBeGreaterThan(Math.max(whale.drift, tiger.drift, white.drift, hammer.drift));
  const fish = Math.max(...SIX.filter((model) => !MOVEMENT[model].breathe).map((model) => stats[model].drift), hammer.drift);
  expect(dolphin.drift).toBeGreaterThan(2 * fish);
  expect(turtle.drift).toBeGreaterThan(2 * fish);
});

test('each species keeps its own distance from the island', () => {
  const [main] = shorePolygons(1);
  const offshore = Object.fromEntries(SPECIES.map((model) => {
    const motion = createMarineMotion([{ model, lane: 0 }], 1, flat);
    let sum = 0, closest = Infinity;
    for (let frame = 0; frame < 6000; frame++) {
      motion.step(.05, true);
      const seen = motion.inspect(0)!, distance = shoreDistance([main], seen.x, seen.z);
      sum += distance / 6000;
      closest = Math.min(closest, distance);
    }
    // Alone, an animal never comes inside its clearance.
    expect(closest).toBeGreaterThan(MOVEMENT[model].islandClearance - .05);
    return [model, sum];
  }));
  expect(offshore['whale-shark']).toBeGreaterThan(Math.max(offshore['great-white-shark'], offshore['reef-manta'], offshore['tiger-shark'], offshore['green-turtle']));
  expect(offshore['great-white-shark']).toBeGreaterThan(offshore['tiger-shark']);
  expect(offshore['mola-mola']).toBeGreaterThan(offshore['tiger-shark']);
  expect(offshore['tiger-shark']).toBeGreaterThan(offshore['green-turtle']);
  // The hammerhead comes closer in than the whale shark, and the dolphin closer still.
  expect(offshore['whale-shark']).toBeGreaterThan(offshore['scalloped-hammerhead']);
  expect(offshore['scalloped-hammerhead']).toBeGreaterThan(offshore['bottlenose-dolphin']);
});

test('simulator and device frame rates produce the same movement', () => {
  const low = createMarineMotion(school(SIX.slice(0, 3))), high = createMarineMotion(school(SIX.slice(0, 3)));
  for (let i = 0; i < 2400; i++) low.step(1 / 20, true);
  for (let i = 0; i < 7200; i++) high.step(1 / 60, true);
  for (let lane = 0; lane < 3; lane++) {
    const a = low.get(lane)!, b = high.get(lane)!;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(.02);
  }
});

test('a great white passes a whale shark instead of trailing it', () => {
  const motion = createMarineMotion(school(['whale-shark', 'great-white-shark']));
  const progress = [0, 0], last = [NaN, NaN];
  let trailing = 0, longest = 0;
  for (let frame = 0; frame < 12000; frame++) {
    motion.step(.05, true);
    const whale = motion.get(0)!, white = motion.get(1)!;
    [whale, white].forEach((p, i) => {
      const angle = Math.atan2(p.z, p.x);
      if (!Number.isNaN(last[i])) progress[i] += Math.abs(Math.atan2(Math.sin(angle - last[i]), Math.cos(angle - last[i])));
      last[i] = angle;
    });
    const dx = whale.x - white.x, dz = whale.z - white.z;
    const behind = Math.hypot(dx, dz) < 3.5 && dx * Math.sin(white.heading) + dz * Math.cos(white.heading) > 0 && Math.cos(whale.heading - white.heading) > .7;
    trailing = behind ? trailing + .05 : 0;
    longest = Math.max(longest, trailing);
  }
  expect(progress[1]).toBeGreaterThan(progress[0] * 1.4);
  expect(longest).toBeLessThan(30);
});

test('smaller, nimbler animals make most of the room', () => {
  // How far each shifts from where it would like to be, over ten minutes of encounters.
  const motion = createMarineMotion(school(['whale-shark', 'great-white-shark']), 1, flat);
  const moved = [0, 0];
  for (let frame = 0; frame < 12000; frame++) {
    motion.step(.05, true);
    [0, 1].forEach((lane) => { const seen = motion.inspect(lane)!; moved[lane] += Math.abs(seen.lane - seen.band); });
  }
  expect(moved[1]).toBeGreaterThan(moved[0] * 2);
});

/** Its height as drawn (a deep pass included: every animal stays in sight through one), and whether it is in sight at all. */
const drawn = (motion: ReturnType<typeof createMarineMotion>, lane: number) => {
  const dive = motion.dive(lane);
  return { y: motion.get(lane)!.y + dive.y, seen: dive.opacity >= .4 };
};

// (over a flat deep bottom: how the two part in depth when they meet, not how far apart the thin water at the edge of the Coral Reef's
// shelf, where a whale shark has a third of a unit between its keel and its back, lets them be)
// Judged where they are drawn (inspect's places, nearer the viewer the deeper they are) and at the heights they are drawn at, a deep pass
// below the other included: on screen a body passing deep under another is still there.
test('the visiting whale shark and manta never collide at the same depth', () => {
  const members = [{ model: 'whale-shark' as const, lane: 0 }, { model: 'reef-manta' as const, lane: 2 }];
  const motion = createMarineMotion(members, 1, flat);
  for (let frame = 0; frame < 12000; frame++) {
    motion.step(.05, true);
    const whale = drawn(motion, 0), manta = drawn(motion, 2);
    if (!whale.seen || !manta.seen) continue;
    const a = motion.inspect(0)!, b = motion.inspect(2)!;
    // Where their footprints meet, the manta glides clearly above the whale shark (or one passes deep below the other):
    // .21 at the least here, .12 on the worst of ten other swims (now and then, as one comes up from a deep pass).
    if (footprintGap(a, b) < 0) expect(Math.abs(whale.y - manta.y)).toBeGreaterThan(.2);
  }
});

test('a crowd of eight keeps apart or passes at different depths', () => {
  const members = school(['shark', 'manta', 'reef-fish', 'whale-shark', 'shark', 'reef-fish', 'manta', 'tiger-shark']);
  const motion = createMarineMotion(members, 3);
  let clashes = 0, seenFrames = 0;
  for (let frame = 0; frame < 6000; frame++) {
    motion.step(.05, true);
    for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
      // (every pair in sight, a deep pass included, by where and how deep each is drawn)
      const p = drawn(motion, members[i].lane), q = drawn(motion, members[j].lane);
      if (!p.seen || !q.seen) continue;
      seenFrames++;
      const a = motion.inspect(members[i].lane)!, b = motion.inspect(members[j].lane)!;
      if (footprintGap(a, b) < -.3 && Math.abs(p.y - q.y) < .15) clashes++;
    }
  }
  expect(clashes / seenFrames).toBeLessThan(.02);
});

test('the eight species together keep apart or pass at different depths', () => {
  const members = school(SPECIES);
  const motion = createMarineMotion(members, 1);
  let clashes = 0, seenFrames = 0;
  for (let frame = 0; frame < 6000; frame++) {
    motion.step(.05, true);
    for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
      // (every pair in sight, a deep pass included, by where and how deep each is drawn)
      const p = drawn(motion, members[i].lane), q = drawn(motion, members[j].lane);
      if (!p.seen || !q.seen) continue;
      seenFrames++;
      const a = motion.inspect(members[i].lane)!, b = motion.inspect(members[j].lane)!;
      if (footprintGap(a, b) < -.3 && Math.abs(p.y - q.y) < .15) clashes++;
    }
  }
  expect(clashes / seenFrames).toBeLessThan(.02);
});

// The cast on the card (plan item steady-cast): with every animal in sight through its deep passes, Home's demo cast keeps apart on screen.
// Judged as the card draws them, four times a second over five minutes with the casting's turns: each body's footprint (marine-bodies.ts
// hull) projected onto the card (x across; down the view .8966 per unit of z and up .4428 per unit of height), everything drawn (opacity
// over .5) counted, the reef's own animals too. 0423ec4, which hid about half the cast in its dives, is the measure:
// - two animals of different groups overlapping at one depth (within .3: drawn through each other, not one passing over the other): at most
//   two such pairs in 95% of moments or more (0423ec4: 98-99%);
// - a clump, four or more different species each within a body length of another (centre to centre, their two hulls' half lengths): no
//   more often than 0423ec4 had one, plus five points (0423ec4: 5% at the first level, 0.1% at the fifth).
// (A group's members swim in formation, its herd's or pod's own overlap: docs/marine-navigation.md, "The cast on the card".)
describe('the cast keeps apart on the card', () => {
  const DEMO: MarineMember[] = [
    { model: 'day-octopus', lane: 0, speciesId: 'mimic-octopus' }, { model: 'day-octopus', lane: 1, speciesId: 'coconut-octopus' },
    { model: 'giant-cuttlefish', lane: 2, speciesId: 'flamboyant-cuttlefish' }, { model: 'oceanic-whitetip', lane: 3, speciesId: 'oceanic-whitetip' },
    { model: 'reef-fish', lane: 4, speciesId: 'crocodilefish' }, { model: 'grey-reef-shark', lane: 5, speciesId: 'grey-reef-shark' },
    { model: 'whale-shark', lane: 6, speciesId: 'whale-shark' }, { model: 'bumphead-parrotfish', lane: 7, group: 3, speciesId: 'bumphead-parrotfish' },
  ];
  /** The casting's turns over five minutes: one leaves (by lane) and another comes. */
  const TURNS: [number, number, MarineMember][] = [
    [22.9, 0, { model: 'reef-fish', lane: 8, speciesId: 'longnose-hawkfish' }], [57.9, 1, { model: 'reef-fish', lane: 9, speciesId: 'trumpetfish' }],
    [94.7, 2, { model: 'reef-fish', lane: 10, speciesId: 'moorish-idol' }], [129.8, 3, { model: 'shark', lane: 11, speciesId: 'silky-shark' }],
    [165, 4, { model: 'reef-fish', lane: 0, speciesId: 'garden-eel' }], [200, 5, { model: 'reef-fish', lane: 1, speciesId: 'blue-tang' }],
    [236, 6, { model: 'reef-manta', lane: 2, speciesId: 'reef-manta' }], [271, 7, { model: 'whitetip-reef-shark', lane: 3, speciesId: 'whitetip-reef-shark' }],
  ];
  const KZ = .8966, KY = .4428;
  type Drawn = { group: number; x: number; y: number; h: number; length: number; width: number };
  /** How far apart two footprints are on the card (negative where they overlap). */
  const cardGap = (a: Drawn, b: Drawn) => {
    const dx = b.x - a.x, dy = b.y - a.y, reach = (p: Drawn, ux: number, uy: number) => {
      const hx = Math.sin(p.h), hz = Math.cos(p.h);
      return Math.hypot(p.length * (hx * ux + KZ * hz * uy), p.width * (hz * ux - KZ * hx * uy));
    };
    let best = -Infinity;
    for (let k = 0; k < 36; k++) {
      const t = Math.PI * k / 36, ux = Math.cos(t), uy = Math.sin(t);
      best = Math.max(best, Math.abs(dx * ux + dy * uy) - reach(a, ux, uy) - reach(b, ux, uy));
    }
    return best;
  };
  it.each([[1, 60, .1], [1, 30, .1], [5, 60, .05], [5, 30, .05]])('level %i at %i steps a second: few overlaps at one depth, and clumps of four species no more than %f of the time', (level, cadence, clumps) => {
    const motion = createMarineMotion(DEMO, level, { shape: 'reef', seed: .37, school: true, cadence });
    let moments = 0, crowded = 0, clumped = 0, next = 0;
    for (let frame = 1; frame <= 300 * 60; frame++) {
      const time = frame / 60;
      while (next < TURNS.length && time >= TURNS[next][0]) { motion.depart(TURNS[next][1], { aspect: 420 / 390 }); motion.add(TURNS[next][2], { aspect: 420 / 390 }); next++; }
      motion.step(1 / 60, true);
      if (frame % 15 || time <= 5) continue;
      const shown: (Drawn & { depth: number })[] = [];
      for (const s of motion.swimmers) {
        const pose = motion.get(s.lane), dive = motion.dive(s.lane);
        if (!pose || dive.opacity <= .5) continue;
        const hull = hullOf(s.model), depth = pose.y + dive.y;
        shown.push({ group: s.leader, x: pose.x, y: KZ * pose.z - KY * depth, h: pose.heading, length: hull.length, width: hull.width, depth });
      }
      moments++;
      let oneDepth = 0;
      const near: number[][] = shown.map(() => []);
      for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
        const a = shown[i], b = shown[j];
        if (a.group !== b.group && Math.abs(a.depth - b.depth) < .3 && cardGap(a, b) < 0) oneDepth++;
        if (Math.hypot(b.x - a.x, b.y - a.y) < a.length + b.length) { near[i].push(j); near[j].push(i); }
      }
      if (oneDepth > 2) crowded++;
      // (the most species in any one bunch of bodies each within a body length of another)
      const seen = shown.map(() => false);
      let most = 0;
      for (let i = 0; i < shown.length; i++) {
        if (seen[i]) continue;
        const species = new Set<number>(), queue = [i];
        seen[i] = true;
        while (queue.length) { const u = queue.pop()!; species.add(shown[u].group); for (const v of near[u]) if (!seen[v]) { seen[v] = true; queue.push(v); } }
        most = Math.max(most, species.size);
      }
      if (most >= 4) clumped++;
    }
    expect(1 - crowded / moments).toBeGreaterThanOrEqual(.95);
    expect(clumped / moments).toBeLessThanOrEqual(clumps);
  });
});

// The cast as a carousel (plan item cast-spacing): the demo log's own opening cast on Home's card (docs/island-cast.md, "Measured": the
// mimic octopus, the flamboyant cuttlefish, an oceanic whitetip, a crocodilefish, three bumphead parrotfish, a reef manta, a whitetip reef
// shark and three bottlenose dolphins) with its turns, judged as the card draws it (its camera's look down the card, about the point it
// looks at: cardCamera) four times a second over five minutes. One run is one path of a chaotic scene, its figures swinging by several
// points with when things happen, so each level and cadence is run four times (the opening cast coming on `phase` s apart, as their models
// load on the web, and the turns `offset` s later than the demo log took them) and the mean of the four is pinned:
// - a knot, four or more bodies of three or more groups each within a body length of another on the card (centre to centre, their two
//   hulls' half lengths): at most 10% of moments at the first level and 4.5% at the fifth (wave 1, 0423ec4: 16% and 17%; wave 2, 5ccd47e:
//   12% and 3-4%, its dolphins riding nose to tail behind the whitetip reef shark resting on the bottom while others crossed them; the
//   carousel 7% and 2.5%. The plan's target, 3%, is met at the fifth level only);
// - an empty quarter, one of the card's four quarters round the island's middle (split by its diagonals) with no group in it while
//   another holds four or more (every open-water group by its leader, each of the reef's own animals, and the school): at most 13% and 9%
//   (wave 1 13% and 19-20%; wave 2 9-10% and 5%; the carousel 10-11% and 6%, about a point worse than wave 2 on this cast and better on
//   the web build's recording of it, docs/marine-navigation.md: the pins are wave 2's and a margin).
// The reef's turn-taking is the casting's (turnAfter's times as the demo log's Home took them on the web, a leaver swimming off as the
// next comes on). docs/marine-navigation.md, "The cast on the card", has the probe and the figures over more runs.
describe('the cast goes round the island as a carousel', () => {
  const OPENING: MarineMember[] = [
    { model: 'day-octopus', lane: 0, speciesId: 'mimic-octopus' }, { model: 'oceanic-whitetip', lane: 1, speciesId: 'oceanic-whitetip' },
    { model: 'bumphead-parrotfish', lane: 2, group: 3, speciesId: 'bumphead-parrotfish' }, { model: 'giant-cuttlefish', lane: 3, speciesId: 'flamboyant-cuttlefish' },
    { model: 'reef-manta', lane: 4, speciesId: 'reef-manta' }, { model: 'bottlenose-dolphin', lane: 5, group: 3, speciesId: 'bottlenose-dolphin' },
    { model: 'reef-fish', lane: 6, speciesId: 'crocodilefish' }, { model: 'whitetip-reef-shark', lane: 7, speciesId: 'whitetip-reef-shark' },
  ];
  const TURNS: [number, number, MarineMember][] = [
    [62.8, 6, { model: 'napoleon-wrasse', lane: 8, speciesId: 'napoleon-wrasse' }], [99.7, 7, { model: 'shark', lane: 9, speciesId: 'silky-shark' }],
    [141, 1, { model: 'reef-fish', lane: 10, speciesId: 'trumpetfish' }], [183, 8, { model: 'scalloped-hammerhead', lane: 11, speciesId: 'scalloped-hammerhead' }],
    [225, 9, { model: 'green-turtle', lane: 1, speciesId: 'green-turtle' }], [267, 10, { model: 'grey-reef-shark', lane: 7, speciesId: 'grey-reef-shark' }],
  ];
  // (down the card: its camera looks .8966 along z for each .4428 down, at the point `look`)
  const KZ = .8966, KY = .4428, [, lookY, lookZ] = cardCamera().target, down = (y: number, z: number) => KZ * (z - lookZ) - KY * (y - lookY);
  /** One run: the share of its moments with a knot, and with an empty quarter. */
  function carousel(level: number, cadence: number, phase: number, offset: number) {
    // (the scene adds them one at a time as their models load: each joins where its way round has the most room)
    const motion = createMarineMotion([], level, { shape: 'reef', seed: .29, school: true, cadence });
    let opened = 0, moments = 0, knotted = 0, lopsided = 0, next = 0;
    const open = (time: number) => { while (opened < OPENING.length && time >= opened * phase) motion.add(OPENING[opened++], { aspect: 420 / 390, instant: true }); };
    open(0);
    for (let frame = 1; frame <= 300 * 60; frame++) {
      const time = frame / 60;
      open(time);
      while (next < TURNS.length && time >= TURNS[next][0] + offset) { motion.depart(TURNS[next][1], { aspect: 420 / 390 }); motion.add(TURNS[next][2], { aspect: 420 / 390 }); next++; }
      motion.step(1 / 60, true);
      if (frame % 15 || time <= 5) continue;
      const shown: { group: number; leads: boolean; x: number; y: number; length: number }[] = [];
      for (const s of motion.swimmers) {
        const pose = motion.get(s.lane), dive = motion.dive(s.lane);
        if (!pose || dive.opacity <= .5) continue;
        shown.push({ group: s.leader, leads: s.lane === s.leader, x: pose.x, y: down(pose.y + dive.y, pose.z), length: hullOf(s.model).length });
      }
      moments++;
      // Knots: bodies each within a body length of another, of three groups or more, four bodies or more.
      const near: number[][] = shown.map(() => []);
      for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
        if (Math.hypot(shown[j].x - shown[i].x, shown[j].y - shown[i].y) < shown[i].length + shown[j].length) { near[i].push(j); near[j].push(i); }
      }
      const seen = shown.map(() => false);
      let knot = false;
      for (let i = 0; i < shown.length && !knot; i++) {
        if (seen[i]) continue;
        const groups = new Set<number>(), queue = [i];
        let bodies = 0;
        seen[i] = true;
        while (queue.length) { const u = queue.pop()!; bodies++; groups.add(shown[u].group); for (const v of near[u]) if (!seen[v]) { seen[v] = true; queue.push(v); } }
        knot = bodies >= 4 && groups.size >= 3;
      }
      if (knot) knotted++;
      // The card's quarters round the island's middle: each group once (by its leader), and the school by its middle.
      const quarters = [0, 0, 0, 0], quarter = (x: number, y: number) => Math.floor(((Math.atan2(-y, x) + Math.PI / 4 + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 2)) % 4;
      for (const p of shown) if (p.leads) quarters[quarter(p.x, p.y)]++;
      const school = motion.school!.state;
      quarters[quarter(school.centerX, down(school.centerY, school.centerZ))]++;
      if (Math.min(...quarters) === 0 && Math.max(...quarters) >= 4) lopsided++;
    }
    return { knots: knotted / moments, lopsided: lopsided / moments };
  }
  // (each run's `phase` between one of the opening cast and the next, and `offset` of its turns)
  const RUNS = [[0, 0], [.15, 6.5], [.3, 13], [.45, 19.5]];
  it.each([[1, 60], [1, 30], [5, 60], [5, 30]])('level %i at %i steps a second: few knots of three groups, and the cast round the whole island', (level, cadence) => {
    let knots = 0, lopsided = 0;
    for (const [phase, offset] of RUNS) {
      const run = carousel(level, cadence, phase, offset);
      knots += run.knots / RUNS.length; lopsided += run.lopsided / RUNS.length;
    }
    expect(knots).toBeLessThanOrEqual(level === 1 ? .1 : .045);
    expect(lopsided).toBeLessThanOrEqual(level === 1 ? .13 : .09);
  });
});

// Breaths show on the water, and the sounders' sound-outs come one at a time (plan item steady-cast). On the Coral Reef's first level, its
// own seabed: the four turtles, a pod of dolphins and a humpback, all of them air-breathers and sounders.
describe('breaths and sound-outs', () => {
  const BREATHERS: MarineMember[] = [
    { model: 'green-turtle', lane: 0 }, { model: 'hawksbill-turtle', lane: 1 }, { model: 'loggerhead-turtle', lane: 2 }, { model: 'leatherback-turtle', lane: 3 },
    { model: 'bottlenose-dolphin', lane: 4, group: 3 }, { model: 'humpback-whale', lane: 5 },
  ];
  /** A run at `fps` for `seconds`: each breather's rings (times), its breaths (as its body comes up near the surface), and its sound-outs. */
  const run = (fps: number, seconds: number) => {
    const motion = createMarineMotion(BREATHERS, 1, { shape: 'reef', seed: .37, leap: 0 });
    const rings = new Map<number, number[]>(), breaths = new Map<number, number>(), up = new Set<number>(), sounding = new Map<number, number[]>(), leaders = new Map<number, number>();
    const seen = new Set<number>(), outs: { lane: number; at: number }[] = [], down = new Map<number, { x: number; z: number }>(), back: number[] = [];
    let together = 0;
    for (let frame = 1; frame <= seconds * fps; frame++) {
      motion.step(1 / fps, true);
      const now = motion.clock();
      for (const s of motion.splashes) if (s.breath && Number.isFinite(s.time) && !seen.has(s.time * 1000 + s.lane)) {
        seen.add(s.time * 1000 + s.lane);
        rings.set(s.lane, [...(rings.get(s.lane) ?? []), s.time]);
      }
      let under = 0;
      for (const { lane, model, index, leader } of motion.swimmers) {
        leaders.set(lane, leader);
        const pose = motion.get(lane)!, dive = motion.dive(lane), top = OCEAN.surfaceLevel - MOVEMENT[model].breathe!.clearance;
        // (risen from its depth: not lifted there by the reef's bottom rising under it, which is no breath)
        const level = motion.inspect(lane)!.bottom.level;
        if (pose.y + dive.y > top - .08 && level < top - .3 && !up.has(lane)) { up.add(lane); breaths.set(lane, (breaths.get(lane) ?? 0) + 1); }
        else if (pose.y + dive.y < top - .3) up.delete(lane);
        if (index) continue;
        // A group's sound-out (its leader's), out of sight from where it went under to where it came back.
        const out = dive.sound && dive.depth > 0;
        if (out) { under++; sounding.set(lane, [...(sounding.get(lane) ?? []), now]); if (!outs.some((o) => o.lane === lane && now - o.at < 20)) outs.push({ lane, at: now }); }
        if (dive.sound && dive.opacity < .5 && !down.has(lane)) down.set(lane, { x: pose.x, z: pose.z });
        if (dive.opacity >= .5 && down.has(lane)) { const d = down.get(lane)!; back.push(Math.hypot(pose.x - d.x, pose.z - d.z)); down.delete(lane); }
      }
      if (under > 1) together++;
    }
    /** Seconds a breather's group spent sounding out between two times. */
    const soundedBetween = (lane: number, from: number, to: number) => (sounding.get(leaders.get(lane) ?? lane) ?? []).filter((t) => t > from && t < to).length / fps;
    return { rings, breaths, outs, back, together, soundedBetween, lanes: [...leaders.keys()] };
  };

  it('every turtle comes up at least twice in four minutes, every breather at least once in two, and each breath leaves one ring, at any frame rate', () => {
    const slow = run(20, 240), fast = run(60, 240);
    for (const lane of [0, 1, 2, 3]) expect((fast.rings.get(lane) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(fast.lanes.length).toBe(8);
    for (const lane of fast.lanes) {
      const times = fast.rings.get(lane) ?? [];
      // (from the start, between rings and to the end: two minutes at most of the time it was not sounding out)
      const marks = [0, ...times, 240];
      for (let i = 1; i < marks.length; i++) expect([lane, marks[i] - marks[i - 1] - fast.soundedBetween(lane, marks[i - 1], marks[i]) <= 120]).toEqual([lane, true]);
      // One ring for each breath (a breath under way as the run ends may not have reached the surface yet).
      expect(Math.abs(times.length - (fast.breaths.get(lane) ?? 0))).toBeLessThanOrEqual(1);
      // The same rings at 20 frames a second as at 60, at the same steps.
      const other = slow.rings.get(lane) ?? [];
      expect(other.length).toBe(times.length);
      other.forEach((t, i) => expect(Math.abs(t - times[i])).toBeLessThanOrEqual(1 / 60 + 1e-9));
    }
  });

  it('sound-outs come one at a time, none in the first 30 s, and each sounder comes back up near where it went down', () => {
    const { outs, back, together } = run(60, 600);
    expect(together).toBe(0);
    expect(outs.length).toBeGreaterThanOrEqual(5);
    for (const out of outs) expect(out.at).toBeGreaterThanOrEqual(30);
    expect(back.length).toBeGreaterThanOrEqual(5);
    for (const d of back) expect(d).toBeLessThan(2.5);
  });

  // Lanes 0 and 7's sound-outs fall ten seconds apart (no one share of the cycle spreads eight lanes evenly over the two cycles they take
  // turns over): they take turns, so neither is left never sounding out.
  it.each([1, 3])('every sounder on lanes 0 to 7 sounds out at least once every four cycles, and never two at once (a pod of %i on lane 0)', (pod) => {
    const members: MarineMember[] = [
      { model: 'bottlenose-dolphin', lane: 0, group: pod }, { model: 'green-turtle', lane: 1 }, { model: 'hawksbill-turtle', lane: 2 },
      { model: 'loggerhead-turtle', lane: 3 }, { model: 'humpback-whale', lane: 4 }, { model: 'dugong', lane: 5 },
      { model: 'leatherback-turtle', lane: 6 }, { model: 'harbor-seal', lane: 7 },
    ];
    const motion = createMarineMotion(members, 3, { shape: 'reef', seed: .37, leap: 0 });
    const starts = new Map<number, number[]>(), out = new Map<number, boolean>();
    let together = 0;
    for (let frame = 1; frame <= 1200 * 30; frame++) {
      motion.step(1 / 30, true);
      let under = 0;
      for (const { lane, index } of motion.swimmers) {
        if (index) continue;
        const dive = motion.dive(lane), now = dive.sound && dive.depth > 0;
        if (now) under++;
        if (now && !out.get(lane)) starts.set(lane, [...(starts.get(lane) ?? []), motion.clock()]);
        out.set(lane, now);
      }
      if (under > 1) together++;
    }
    expect(together).toBe(0);
    // (from the first 30 s on, which have none: four cycles are 320 s)
    for (const { lane } of members) {
      const marks = [30, ...(starts.get(lane) ?? []), 1200];
      for (let i = 1; i < marks.length; i++) expect([lane, marks[i] - marks[i - 1] <= 4 * 80 + 1]).toEqual([lane, true]);
    }
  });
});

test('the dolphin comes up to breathe now and then, just below the surface, and never next to a dive', () => {
  // Leaps (breach.test.ts) replace a few of the breaths; this follows the ordinary ones.
  const m = MOVEMENT['bottlenose-dolphin'], top = OCEAN.surfaceLevel - m.breathe!.clearance;
  for (const count of [1, 4]) {
    const members = school(['bottlenose-dolphin', 'whale-shark', 'tiger-shark', 'reef-manta'].slice(0, count) as MarineModel[]);
    const motion = createMarineMotion(members, 1, flat);
    let breaths = 0, up = false, highest = -Infinity, frames = 0, near = 0, climb = 0;
    for (let frame = 0; frame < 12000; frame++) {
      motion.step(.05, true);
      const pose = motion.get(0)!, dive = motion.dive(0), y = pose.y + dive.y;
      // (nor in a special move: walking on its tail, it stands out of the water)
      if (motion.inspect(0)!.leap || motion.inspect(0)!.move) { up = true; continue; }
      highest = Math.max(highest, y);
      frames++;
      if (y > top - .15) near++;
      // Up for a breath: well above anywhere it swims otherwise (even rising to pass another animal), and
      // only while up in the water.
      if (y > top - .1) {
        expect(dive.depth).toBe(0);
        if (!up) breaths++;
        up = true;
      } else if (y < top - .2) up = false;
      climb = Math.max(climb, Math.abs(pose.climb));
      expect(Number.isFinite(y)).toBe(true);
    }
    // About one breath every half minute while up in the water, each brief, reaching just below the surface.
    expect(breaths).toBeGreaterThanOrEqual(6);
    expect(breaths).toBeLessThanOrEqual(24);
    expect(highest).toBeLessThanOrEqual(top + .01);
    expect(highest).toBeGreaterThan(top - .05);
    expect(near / frames).toBeLessThan(.2);
    expect(climb).toBeGreaterThan(.5);
  }
  // Other species never come up to the surface.
  const whale = createMarineMotion([{ model: 'whale-shark', lane: 0 }], 1, flat);
  for (let frame = 0; frame < 6000; frame++) {
    whale.step(.05, true);
    expect(whale.get(0)!.y + whale.dive(0).y).toBeLessThan(-.7);
  }
});

test('every animal goes round the whole island, its own way round: a lap in good time, never turning back for more than a moment', () => {
  // Scenes on the Coral Reef (its first level, and its last with the islets) and on two other islands, over each one's own seabed.
  const scenes: [IslandShape, number, MarineModel[]][] = [
    ['reef', 1, ['whale-shark', 'great-white-shark', 'reef-manta', 'green-turtle', 'tiger-shark', 'bottlenose-dolphin']],
    ['reef', 6, ['whale-shark', 'humpback-whale', 'reef-manta', 'leatherback-turtle', 'oceanic-whitetip', 'scalloped-hammerhead']],
    ['kelp', 3, ['orca', 'harbor-seal', 'great-white-shark', 'humpback-whale']],
    ['volcanic', 4, ['thresher-shark', 'galapagos-shark', 'giant-trevally', 'scalloped-hammerhead']],
  ];
  const ways = new Set<number>();
  for (const [shape, level, models] of scenes) {
    const motion = createMarineMotion(school(models), level, { shape, seed: .41 });
    const track = models.map(() => ({ total: 0, last: NaN, window: 0, run: 0, longest: 0, lap: Infinity, radius: 0 }));
    const seconds = 240;
    for (let frame = 1; frame <= seconds * 20; frame++) {
      motion.step(.05, true);
      models.forEach((model, lane) => {
        const seen = motion.inspect(lane)!, t = track[lane], angle = Math.atan2(seen.z, seen.x);
        if (!Number.isNaN(t.last)) {
          const turned = Math.atan2(Math.sin(angle - t.last), Math.cos(angle - t.last));
          t.total += turned; t.window += turned;
        }
        t.last = angle;
        t.radius += Math.hypot(seen.x, seen.z) / (seconds * 20);
        if (t.lap === Infinity && Math.abs(t.total) >= 2 * Math.PI) t.lap = frame / 20;
        if (frame % 20) return;
        // Each second: did it go back against its way round (a hair aside)?
        // (a special move aside: circling for a look, it goes back on itself for half of each circle)
        const back = t.window * Math.sign(t.total) < -.005 && !motion.inspect(lane)!.move;
        t.run = back ? t.run + 1 : 0;
        t.longest = Math.max(t.longest, t.run);
        t.window = 0;
      });
    }
    models.forEach((model, lane) => {
      const t = track[lane];
      // Round the whole island: a full lap within the time, going round on average at no less than half its cruising pace.
      expect(t.lap).toBeLessThan(seconds);
      expect(Math.abs(t.total) * t.radius / seconds).toBeGreaterThan(MOVEMENT[model].cruise * .5);
      // Its own way round, never back the way it came for more than a moment (passing another, its lane swings it a little).
      expect(t.longest).toBeLessThanOrEqual(2);
      ways.add(Math.sign(t.total));
    });
  }
  // Some go round one way, some the other.
  expect(ways).toEqual(new Set([1, -1]));
});

// Nobody beats its tail in place against nothing: an animal pressed against the edge of the water it fits in slides along it, and one
// that stalls all the same (a dead end of its water, a pinch narrower than it) is freed by the watchdog, first steered for deeper water,
// then turned about. The scenes where animals used to stall, at the simulation's usual cadence and the phones' half one.
describe('no animal swims in place', () => {
  const others: MarineModel[] = ['whale-shark', 'grey-reef-shark', 'green-turtle', 'reef-manta', 'oceanic-whitetip', 'bumphead-parrotfish', 'napoleon-wrasse'];
  const among = (model: MarineModel, lane: number) => { const models = [...others]; models.splice(lane, 0, model); return school(models); };
  const demo: MarineMember[] = [
    { model: 'day-octopus', lane: 0, speciesId: 'mimic-octopus' }, { model: 'day-octopus', lane: 1, speciesId: 'coconut-octopus' },
    { model: 'giant-cuttlefish', lane: 2 }, { model: 'oceanic-whitetip', lane: 3 }, { model: 'reef-fish', lane: 4, speciesId: 'crocodilefish' },
    { model: 'grey-reef-shark', lane: 5 }, { model: 'whale-shark', lane: 6 }, { model: 'bumphead-parrotfish', lane: 7, group: 3 },
  ];
  type Scene = [string, MarineMember[], number, number, boolean];
  const scenes: Scene[] = [
    ['the demo log\'s Home, its reef fish', demo, 1, .37, true],
    ...[1, 2, 3].map((level): Scene => [`a garibaldi at level ${level}`, among('garibaldi', 4), level, .3, false]),
    ...[5, 6].map((level): Scene => [`a southern stingray at level ${level}`, among('southern-stingray', 7), level, .3, false]),
    ['a reef fish at level 6', among('reef-fish', 0), 6, .3, false],
  ];
  it.each(scenes.flatMap(([name, members, level, seed, withSchool]) => [60, 30].map((cadence) => [`${name}, ${cadence} steps a second`, members, level, seed, withSchool, cadence] as const)))(
    '%s', (_name, members, level, seed, withSchool, cadence) => {
      const motion = createMarineMotion(members, level, { shape: 'reef', seed, school: withSchool, cadence });
      const track = new Map<number, { x: number; z: number; pace: number }[]>();
      let worst = Infinity;
      for (let step = 1; step <= 240 * 20; step++) {
        motion.step(.05, true);
        if (step % 10) continue;
        for (const { lane } of motion.swimmers) {
          const seen = motion.inspect(lane), pose = motion.get(lane);
          if (!seen || !pose) continue;
          const h = track.get(lane) ?? [];
          track.set(lane, h);
          h.push({ x: pose.x, z: pose.z, pace: seen.speed / seen.m.cruise });
          // Over any 20 s (after the first 10 s), swimming at over half its cruise, it gets somewhere.
          if (h.length <= 40 || step < 200) continue;
          const then = h[h.length - 41], pace = h.slice(-40).reduce((sum, q) => sum + q.pace, 0) / 40;
          if (pace > .5) worst = Math.min(worst, Math.hypot(pose.x - then.x, pose.z - then.z));
        }
      }
      expect(worst).toBeGreaterThan(.15);
    });
});

test('every pause ends: it hangs, dashes off and swims on a while before the next one comes round', () => {
  // (the pause's slowing eases out over half a second after `hold`, and its dash over 1.6 s after `dash`)
  for (const [model, m] of Object.entries(MOVEMENT)) {
    if (!m.pause) continue;
    expect([model, m.pause.hold + m.pause.dash + 2 < m.pause.every]).toEqual([model, true]);
  }
});

describe('an animal\'s pose tells how it really swims', () => {
  it('its speed and pace are what it covers over the ground; a free cruiser\'s pace is its swimming pace', () => {
    // (free cruisers: the great white's bursts (Movement.pause) outrun the pose's smoothing, as every pausing species' do)
    for (const model of ['shortfin-mako', 'whale-shark', 'bottlenose-dolphin', 'reef-manta'] as MarineModel[]) {
      const motion = createMarineMotion([{ model, lane: 0 }], 1, flat);
      for (let frame = 0; frame < 20 * 240; frame++) {
        motion.step(.05, true);
        const pose = motion.get(0)!, seen = motion.inspect(0)!;
        // (nor in a special move, whose dashes and stops outrun it too)
        if (frame < 100 || seen.leap || seen.move) continue;
        expect(Math.abs(pose.pace - seen.speed / MOVEMENT[model].cruise)).toBeLessThan(.1);
      }
    }
    // Among the reef's shallows, what it covers (its place step to step, smoothed over a fifth of a second as the pose is) is what it says.
    const motion = createMarineMotion(school(['whale-shark', 'garibaldi', 'green-turtle', 'reef-manta', 'reef-fish', 'southern-stingray']), 1, { shape: 'reef', seed: .3 });
    const was = new Map<number, { x: number; z: number; covered: number }>();
    let worst = 0;
    for (let step = 0; step < 60 * 120; step++) {
      motion.step(1 / 60, true);
      for (const { lane } of motion.swimmers) {
        const seen = motion.inspect(lane), pose = motion.get(lane);
        if (!seen || !pose) continue;
        const x = seen.x, z = seen.z - seen.shift, last = was.get(lane);
        const covered = last ? last.covered + (Math.hypot(x - last.x, z - last.z) * 60 - last.covered) * (1 - Math.exp(-5 / 60)) : pose.speed;
        was.set(lane, { x, z, covered });
        if (step > 120 && !seen.leap) worst = Math.max(worst, Math.abs(pose.speed - covered) / seen.m.cruise);
      }
    }
    expect(worst).toBeLessThan(.15);
  });

  it('its thrust and intent change smoothly, the same at any frame rate and at half the steps', () => {
    const runs = [{ dt: 1 / 20, cadence: 60 }, { dt: 1 / 60, cadence: 60 }, { dt: 1 / 60, cadence: 30 }].map(({ dt, cadence }) => {
      const motion = createMarineMotion(school(['great-white-shark', 'reef-manta', 'bottlenose-dolphin']), 1, { ...flat, cadence });
      const series: number[][] = [[], [], [], [], [], []];
      const every = Math.round(.5 / dt);
      for (let k = 1; k <= Math.round(120 / dt); k++) {
        motion.step(dt, true);
        // (sampled every half second)
        if (k % every) continue;
        for (let lane = 0; lane < 3; lane++) { const p = motion.get(lane)!; series[lane * 2].push(p.thrust!); series[lane * 2 + 1].push(p.intent!); }
      }
      return series;
    });
    for (const run of runs) for (const s of run) {
      expect(s.every((v) => Number.isFinite(v))).toBe(true);
      expect(Math.max(...s)).toBeLessThanOrEqual(2);
      expect(Math.min(...s)).toBeGreaterThanOrEqual(-1);
    }
    // (the same moments of the same swim: the mean and spread of each agree)
    const stats = (s: number[]) => { const mean = s.reduce((a, b) => a + b, 0) / s.length; return [mean, Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / s.length)]; };
    for (let k = 0; k < 6; k++) {
      const [m60, s60] = stats(runs[1][k]);
      for (const other of [runs[0][k], runs[2][k]]) { const [m, sd] = stats(other); expect(Math.abs(m - m60)).toBeLessThan(.05); expect(Math.abs(sd - s60)).toBeLessThan(.05); }
    }
  });
});

test('a grey reef shark leans visibly into its turns, at the phones\' 30 steps a second too, and never past its deepest bank', () => {
  const models: MarineModel[] = ['whale-shark', 'grey-reef-shark', 'green-turtle', 'reef-manta', 'oceanic-whitetip', 'scalloped-hammerhead', 'bottlenose-dolphin', 'great-white-shark'];
  for (const cadence of [60, 30]) {
    const motion = createMarineMotion(school(models), 3, { shape: 'reef', seed: .3, cadence });
    const banks = models.map(() => [] as number[]);
    for (let step = 1; step <= 240 * 60; step++) {
      motion.step(1 / 60, true);
      if (step % 15 || step < 600) continue;
      models.forEach((model, lane) => {
        // (a special move's roll is its own: a great white's breach twists it right over)
        const { move, leap } = motion.inspect(lane)!;
        if (move || leap) return;
        const bank = Math.abs(motion.get(lane)!.bank - MOVEMENT[model].tilt);
        banks[lane].push(bank);
        expect(bank).toBeLessThanOrEqual(MOVEMENT[model].bankMax + 1e-6);
      });
    }
    const median = (lane: number) => [...banks[lane]].sort((a, b) => a - b)[banks[lane].length >> 1] * 180 / Math.PI;
    // (it used to lean 3 degrees half the time, the great white 3 and the whale shark 1: too little to see on a phone. The grey reef shark
    // keeps a little less than 6 here since the great white swims faster: the cast's spacing round the island slows it a touch, and a slower
    // body banks less for the same curve. And its tightest turns are its special move's now, which is left out here: 5.3 to 6.1 over six swims, where it
    // was 5.7 to 6.3)
    expect(median(1)).toBeGreaterThanOrEqual(5.2);
    expect(median(7)).toBeGreaterThanOrEqual(5.8);
    expect(median(0)).toBeGreaterThanOrEqual(3);
  }
});

// The card's haze along the top and bottom of the view (look-pass's: from .70 of its half-height, where the clear view's oval is fitted
// when the motion is made; animals take .6 of it). On the Coral Reef's first level the deep water the biggest bodies keep to lies close to
// the edge of the view on the near side; where they give way past their clear view for it, they still keep out of the haze.
describe('the biggest bodies stay out of the card\'s haze', () => {
  const start = OCEAN.edgeFade.start;
  afterEach(() => { OCEAN.edgeFade.start = start; });
  const BIG: MarineModel[] = ['reef-manta', 'whitetip-reef-shark', 'whale-shark', 'oceanic-whitetip', 'grey-reef-shark', 'green-turtle'];
  /** How much of the haze an animal takes (OCEAN.underwater.hazeShare, look-pass), eased in from its start as the haze is. */
  const SHARE = .6;
  it.each([60, 30])('a manta, a green turtle and the reef\'s sharks at %i steps a second: in their own haze under a tenth of the time seen, on every side', (cadence) => {
    OCEAN.edgeFade.start = .7;
    const motion = createMarineMotion(school(BIG), 1, { shape: 'reef', seed: .37, cadence }), scale = oceanScale(1);
    const arcs: Record<string, [number, number]> = { far: [0, 0], near: [0, 0], left: [0, 0], right: [0, 0] };
    for (let step = 1; step <= 300 * 60; step++) {
      motion.step(1 / 60, true);
      if (step % 15) continue;
      const w = motion.ocean.world;
      for (const { lane } of motion.swimmers) {
        const pose = motion.get(lane)!, dive = motion.dive(lane), seen = motion.inspect(lane)!;
        if (dive.opacity <= .5) continue;
        // (which side of the island it is on, round the middle of the view; and the haze where it is drawn)
        const dz = seen.z - (w.cz ?? 0), arc = Math.abs(dz / w.z) > Math.abs(seen.x / w.x) ? (dz < 0 ? 'far' : 'near') : (seen.x < 0 ? 'left' : 'right');
        const haze = SHARE * smoothstep(OCEAN.edgeFade.start, OCEAN.edgeFade.end, Math.abs(viewHeight(pose.y + dive.y, pose.z, scale)));
        arcs[arc][1]++;
        if (haze > .1) arcs[arc][0]++;
      }
    }
    // (before: 11% of the time seen on the near side; with the clear view's oval as tall as a body's widened ocean, 18%)
    for (const [side, [hazy, seen]] of Object.entries(arcs)) expect([side, hazy / seen < .1]).toEqual([side, true]);
  });
});
