import { expect, test } from '@jest/globals';
import { shoreDistance, shorePolygons, type IslandShape } from '../island-outline';
import { hullOf } from '../marine-bodies';
import { createMarineMotion } from '../marine-motion';
import { SWIM_LEVEL } from '../ocean-depth';
import { createSeabed, SURFACE_Y } from '../seabed';
import { apparentShift } from '../steering';
import type { MarineModel } from '../swimming';
import { clearFailures, explorerScene, surveyScene, swimScenes, type Survey } from '../../test-support/swim-clearance';

/**
 * The swimming never clips (docs/marine-navigation.md, "Depth"), coarsely: every model, in scenes of eight, on every island, for a
 * little while at one level of each, and the Coral Reef's biggest animals at its first level and its last. `npm run verify:swim` is
 * the exhaustive version (minutes per island and level, every level).
 */
const ISLANDS: [IslandShape, number][] = [['reef', 1], ['kelp', 3], ['volcanic', 6], ['mangrove', 2], ['wreck', 4]];
const BIGGEST: MarineModel[] = ['whale-shark', 'reef-manta', 'humpback-whale', 'leatherback-turtle', 'tiger-shark', 'great-white-shark', 'mola-mola'];

/** Surveys of the scenes (all of them, or those with one of `only`) on one island at one level: the school with the first scene. */
function sweep(shape: IslandShape, level: number, seconds: number, only?: readonly MarineModel[], oneByOne = false) {
  const merged: Record<string, Survey> = {}, failures: string[] = [];
  swimScenes().forEach((scene, c) => {
    if (only && !scene.models.some((model) => only.includes(model))) return;
    const surveys = surveyScene({ shape, level, models: scene.models, species: scene.species, seed: c, school: c === 0, oneByOne }, seconds);
    failures.push(...clearFailures(surveys, `${shape} level ${level}`));
    Object.assign(merged, surveys);
  });
  return { surveys: merged, failures };
}

test('no body is ever below the seabed, grazing it or inside an island: every model, on every island', () => {
  const failures: string[] = [];
  for (const [shape, level] of ISLANDS) failures.push(...sweep(shape, level, 8).failures);
  expect(failures).toEqual([]);
});

test('the same, with each species joining the island in its own turn, as the scene’s steps bring them in (staging.tsx): never below the seabed, grazing it or on land', () => {
  const failures: string[] = [];
  for (const [shape, level] of ISLANDS) failures.push(...sweep(shape, level, 8, undefined, true).failures);
  expect(failures).toEqual([]);
});

test('animals swim at the depth they live at: bottom-dwellers near the bottom, big open-water animals higher in deeper water', () => {
  const { surveys } = sweep('kelp', 3, 15);
  const median = (kind: Survey['kind'], pick: (s: Survey) => number) => {
    const rows = Object.values(surveys).filter((s) => s.kind === kind);
    return rows.reduce((sum, s) => sum + pick(s) * s.samples, 0) / rows.reduce((sum, s) => sum + s.samples, 0);
  };
  const above = (s: Survey) => s.above[1], below = (s: Survey) => s.below[1];
  // Close above the seabed, following it; the reef's mid-depth; the open water's deeper still, off the shelf.
  expect(median('bottom', above)).toBeLessThan(.5);
  expect(median('bottom', above)).toBeLessThan(median('reef', above));
  expect(median('open', below)).toBeGreaterThan(median('reef', below) - .05);
  // The school's fish keep clear of the surface, in the water and not at the top of it.
  expect(median('tuna', below)).toBeGreaterThan(.3);
});

test('on the Coral Reef the biggest animals swim in view, in water deep enough for them', () => {
  // (the reef's outer slope is a steep wall, round the islets' reefs too at the last levels, the deep water beyond it a ring round the island
  // that each of them goes round in, and the ocean a little wider for them: shelf-water.ts)
  for (const level of [1, 6]) {
    const { surveys, failures } = sweep('reef', level, 40, BIGGEST);
    expect(failures).toEqual([]);
    for (const model of BIGGEST) {
      const s = surveys[model];
      expect(s).toBeDefined();
      expect(s.unseen / s.settled).toBeLessThan(.05);
      // (the sunfish, on its side, lies with its keel toward the open sea, and the deep floor past the wall is deep enough for it)
      expect(s.stranded / s.settled).toBeLessThan(.2);
    }
  }
});

test('on the Coral Reef no animal slips behind the reef as the camera sees it: in the explorer and on Home', () => {
  // The camera looks down at a slant, so a body beside the reef's outer wall on the far side of the island is drawn into it, its lower half
  // hidden by the wall (swim-clearance.ts, `hidden`): the steering keeps it off the shallows where it is drawn as well as under it
  // (marine-motion.ts, `own`), a little nearer where it is drawn (`SEEN_GIVE`, or a manta stalls between the crest and the frame). The last
  // level's frame in the explorer is no taller than the third's while the reef grows, and a body held at its edge turns with its nose toward
  // the wall: a little more is left there. (The first seven scenes: every big open-water body and bottom-dweller of the reef's, the ones
  // that slipped behind it most, 4-28% of their time, before; 1.2%, 3.8% and 2.7% now.)
  for (const [level, explorer, most] of [[1, true, .02], [6, true, .05], [1, false, .03]] as const) {
    let settled = 0, hidden = 0;
    swimScenes().slice(0, 7).forEach((scene, c) => {
      const surveys = surveyScene({ shape: 'reef', level, models: scene.models, species: scene.species, seed: c, school: c === 0, ...(explorer ? explorerScene('reef', level) : {}) }, 40);
      for (const s of Object.values(surveys)) if (s.kind !== 'tuna') { settled += s.settled; hidden += s.hidden; }
    });
    if (hidden / settled >= most) throw new Error(`reef level ${level} ${explorer ? 'explorer' : 'Home'}: ${(100 * hidden / settled).toFixed(1)}% of the time hidden behind the reef (most ${100 * most}%)`);
  }
});

/** Each island's open water, with its air-breathers (whose sound-outs and passes both come) and its biggest bodies. */
const PASSERS: Record<IslandShape, MarineModel[]> = {
  reef: ['whale-shark', 'reef-manta', 'grey-reef-shark', 'green-turtle', 'oceanic-whitetip', 'bumphead-parrotfish', 'bottlenose-dolphin', 'hawksbill-turtle'],
  kelp: ['orca', 'harbor-seal', 'great-white-shark', 'humpback-whale', 'garibaldi', 'sea-otter', 'california-sea-lion', 'leafy-seadragon'],
  volcanic: ['thresher-shark', 'galapagos-shark', 'giant-trevally', 'scalloped-hammerhead', 'marine-iguana', 'king-angelfish', 'mola-mola', 'sailfish'],
  mangrove: ['dugong', 'sawfish', 'lemon-shark', 'southern-stingray', 'tarpon', 'green-turtle', 'bull-shark', 'cownose-ray'],
  wreck: ['sand-tiger-shark', 'nurse-shark', 'loggerhead-turtle', 'goliath-grouper', 'circular-batfish', 'zebra-shark', 'bull-ray', 'great-barracuda'],
};

// A deep pass keeps an animal in sight, sunk below the others: drawn nearer the viewer the deeper it is (apparentShift), so on the island's far
// side toward the island, on its near side toward the bottom of the view. Where it is drawn, sunk, is judged against where it is drawn at its
// swimming height (plan item steady-cast, the critique's first point): never nearer the island's land than that (or its own half span), never
// over the reef's crest (water shallower than half a unit, or than where it is drawn at its height), and never out of the card's clear view.
test('a deep pass is drawn where the swimming keeps the animal: never over land or the crest, never out of the clear view, on every island at every level', () => {
  const failures: string[] = [];
  let sunk = 0;
  for (const shape of Object.keys(PASSERS) as IslandShape[]) for (let level = 1; level <= 6; level++) {
    const motion = createMarineMotion(PASSERS[shape].map((model, lane) => ({ model, lane })), level, { shape, seed: .37 });
    const land = shorePolygons(level, 24, shape), seabed = createSeabed(level, shape), water = (x: number, z: number) => SURFACE_Y - seabed.floor(x, z);
    for (let step = 1; step <= 90 * 30; step++) {
      motion.step(1 / 30, true);
      if (step % 15) continue;
      const view = motion.clearView;
      for (const { lane, model } of motion.swimmers) {
        const seen = motion.inspect(lane), dive = motion.dive(lane);
        // (passing: below its swimming height and drawn all the while)
        if (!seen || dive.fade > 0 || SWIM_LEVEL - dive.y < .05) continue;
        sunk++;
        const x = seen.x, z = seen.z, high = seen.z - seen.shift + apparentShift(seen.bottom.level - SWIM_LEVEL), hull = hullOf(model);
        const oval = (at: number) => Math.hypot(x / (view.x * seen.factor), (at - view.cz) / view.z);
        const where = `${shape} level ${level}, ${model} at ${motion.clock().toFixed(1)} s`;
        if (shoreDistance(land, x, z) < Math.min(shoreDistance(land, x, high), hull.width) - .05) failures.push(`${where}: drawn over land`);
        if (water(x, z) < Math.min(water(x, high), .5) - .05) failures.push(`${where}: drawn over the crest (${water(x, z).toFixed(2)} deep)`);
        if (oval(z) > Math.max(1, oval(high)) + .01) failures.push(`${where}: drawn out of the clear view (${oval(z).toFixed(3)})`);
      }
    }
  }
  expect(sunk).toBeGreaterThan(5000);
  expect(failures).toEqual([]);
});
