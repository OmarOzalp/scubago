import { expect, test } from '@jest/globals';
import { createShoreField, type IslandShape } from '../island-outline';
import { hullOf, marginOf, tooShallow, tooShallowCells } from '../marine-bodies';
import { createMarineMotion, MOVEMENT, seaWater, STEEPEST_BOTTOM } from '../marine-motion';
import { createSeabed, edgeSide, FIELD_GRID, openedCells } from '../seabed';
import { SCHOOL_SHELF, shelfWater } from '../shelf-water';
import { frame, TAU, worldFor, type World } from '../steering';
import { swimScenes } from '../../test-support/swim-clearance';

// The animals' water worked out a cheaper way (a whole grid at once, only the sign where only the sign is asked, the thin streaks opened
// without two more fields) gives exactly what it gave before: the same cells too shallow, the same side of their edge, the same opening.
const { columns, rows, step, x0, z0 } = FIELD_GRID;
const BODIES = [['whale-shark', Infinity], ['grey-reef-shark', Infinity], ['southern-stingray', STEEPEST_BOTTOM], ['mola-mola', Infinity], ['reef-fish', Infinity]] as const;

test.each([['reef', 6], ['reef', 2], ['kelp', 4], ['wreck', 6], ['volcanic', 3], ['mangrove', 5]] as [IslandShape, number][])('a %s island at level %d: every body\'s water is as it was', (shape, level) => {
  const seabed = createSeabed(level, shape), field = createShoreField(level, shape);
  for (const [model, steepest] of BODIES) {
    const hull = hullOf(model), margin = marginOf(hull), tilt = MOVEMENT[model].tilt ?? 0;
    const cells = tooShallowCells(seabed, field, hull, margin, tilt, steepest), judge = tooShallow(seabed, field, hull, margin, tilt, steepest);
    let differ = 0, shallow = 0;
    for (let j = 0, n = 0; j < rows; j++) for (let i = 0; i < columns; i++, n++) { if (cells[n] !== (judge(x0 + i * step, z0 + j * step) ? 1 : 0)) differ++; shallow += cells[n]; }
    expect(differ).toBe(0);
    // (and the bodies are big enough for some of it to matter)
    if (model !== 'reef-fish') expect(shallow).toBeGreaterThan(0);

    // The sign of the field found for them, anywhere (between the cells too), and their opening as two fields found it.
    const full = seabed.distanceTo(`water-cells|${model}|${shape}|${level}`, (_x, _z, n) => cells[n] === 1), side = edgeSide(cells);
    for (let k = 0; k < 4000; k++) {
      const x = x0 - 1 + ((k * 7919) % 1000) / 1000 * (2 * -x0 + 2), z = z0 - 1 + ((k * 104729) % 997) / 997 * (2 * -z0 + 2);
      expect(side(x, z) < 0).toBe(full(x, z) < 0);
    }
    const raw = seabed.distanceTo(`water-cells|${model}|${shape}|${level}|raw`, (x, z) => full(x, z) < 0);
    const core = seabed.distanceTo(`water-cells|${model}|${shape}|${level}|core`, (x, z) => raw(x, z) < -step);
    const seen = new Uint8Array(columns * rows);
    for (let j = 0, n = 0; j < rows; j++) for (let i = 0; i < columns; i++, n++) seen[n] = full(x0 + i * step, z0 + j * step) < 0 ? 1 : 0;
    const opened = openedCells(seen);
    for (let j = 0, n = 0; j < rows; j++) for (let i = 0; i < columns; i++, n++) expect(opened[n]).toBe(core(x0 + i * step, z0 + j * step) < step ? 1 : 0);
  }
});

test('the opening of places that are everywhere, or nowhere, is nothing', () => {
  expect(openedCells(new Uint8Array(columns * rows).fill(1)).some((c) => c === 1)).toBe(false);
  expect(openedCells(new Uint8Array(columns * rows)).some((c) => c === 1)).toBe(false);
  expect(edgeSide(new Uint8Array(columns * rows).fill(1))(0, 0)).toBe(1e3);
});

// The shelf as it was worked out before: every direction looked along out from the island's middle to the edge of the ocean.
function shelfBefore(world: World, shallow: (x: number, z: number) => boolean, fit?: { ring: number; reach: number; cut: number }) {
  const cut = (w: World, width: number) => {
    let count = 0;
    for (let k = 0; k < 72; k++) {
      const ux = Math.cos(k * TAU / 72), uz = Math.sin(k * TAU / 72);
      let run = 0, longest = 0;
      for (let r = .5; r < 14 && frame(ux * r, uz * r, w).edge <= 1 - .02; r += .05) { if (shallow(ux * r, uz * r)) run = 0; else longest = Math.max(longest, run += .05); }
      if (longest < width) count++;
    }
    return count;
  };
  const ring = fit?.ring ?? .4, reach = fit?.reach ?? 1.15, allowed = 72 * (fit?.cut ?? .05);
  let factor = 1, count = cut(world, ring);
  while (factor < reach && count > allowed) { factor = Math.min(reach, factor + .05); count = cut({ x: world.x * factor, z: world.z * factor }, ring); }
  return factor;
}

test('the ocean a big body keeps to on a wide shelf is as it was', () => {
  let wider = 0;
  for (const [shape, level] of [['reef', 6], ['reef', 4], ['reef', 1], ['kelp', 6], ['wreck', 5]] as [IslandShape, number][]) {
    const seabed = createSeabed(level, shape), field = createShoreField(level, shape);
    for (const model of ['whale-shark', 'reef-manta', 'humpback-whale', 'grey-reef-shark', 'leatherback-turtle'] as const) {
      const hull = hullOf(model), side = edgeSide(tooShallowCells(seabed, field, hull, marginOf(hull), 0, Infinity));
      const shallow = (x: number, z: number) => side(x, z - .4) < 0;
      for (const fit of [undefined, SCHOOL_SHELF]) {
        const factor = shelfWater({ world: worldFor(level), shallow, fit }).factor;
        expect(factor).toBe(shelfBefore(worldFor(level), shallow, fit));
        if (factor > 1) wider++;
      }
    }
  }
  // (some of them are given a wider ocean, so that way is checked too)
  expect(wider).toBeGreaterThan(2);
});

// A body's water is the water that joins the open sea round the island (seaWater): pockets of it cut off behind water too shallow for
// it are no place for it to start, or to be steered round and round.
test('only the water that joins the open sea by a way wide enough to swim is a body\'s: a pocket cut off from it counts as too shallow', () => {
  const blank = () => new Uint8Array(columns * rows);
  // A ring of shallows round a pocket in the middle of the grid, and the open sea outside it.
  const cells = blank(), ci = columns >> 1, cj = rows >> 1;
  for (let j = 0, n = 0; j < rows; j++) for (let i = 0; i < columns; i++, n++) { const r = Math.max(Math.abs(i - ci), Math.abs(j - cj)); if (r >= 3 && r <= 5) cells[n] = 1; }
  const sea = seaWater(cells), at = (i: number, j: number) => sea[j * columns + i];
  expect(at(ci, cj)).toBe(1); // the pocket
  expect(at(ci + 4, cj)).toBe(1); // the shallows round it
  expect(at(ci + 7, cj)).toBe(0); // the sea outside
  expect(at(0, 0)).toBe(0);
  // Joined only corner to corner is not joined.
  const corner = cells.slice();
  corner[(cj + 5) * columns + ci + 5] = 0; corner[(cj + 4) * columns + ci + 4] = 0; corner[(cj + 3) * columns + ci + 3] = 0;
  expect(seaWater(corner)[cj * columns + ci]).toBe(1);
  // A channel through the shallows joins it to the sea, if it is wide enough to swim along (three cells, three quarters of a unit).
  const channel = cells.slice(), narrow = cells.slice();
  for (let i = ci + 3; i <= ci + 5; i++) { narrow[cj * columns + i] = 0; for (let j = cj - 1; j <= cj + 1; j++) channel[j * columns + i] = 0; }
  expect(seaWater(channel)[cj * columns + ci]).toBe(0);
  expect(seaWater(channel)[cj * columns + ci + 4]).toBe(0);
  expect(seaWater(narrow)[cj * columns + ci]).toBe(1);
  // (the water up against the shallows is the body's all the same: only what lies beyond a narrow way is not)
  expect(seaWater(cells)[cj * columns + ci + 6]).toBe(0);
  // Nothing of it reaches the sea: what there is is kept.
  const walled = blank().fill(1);
  walled[cj * columns + ci] = 0;
  expect(seaWater(walled)).toBe(walled);
});

test.each(['reef', 'kelp', 'volcanic', 'mangrove', 'wreck'] as IslandShape[])('at the %s island every animal starts in the water that joins the open sea, at every level', (shape) => {
  const scenes = swimScenes();
  for (let level = 1; level <= 6; level++) {
    for (const scene of scenes) {
      const motion = createMarineMotion(scene.models.map((model, lane) => ({ model, lane, speciesId: scene.species?.[lane] })), level, { shape });
      for (const { lane, index } of motion.swimmers) {
        const seen = motion.inspect(lane);
        if (!seen || index) continue;
        // (judged where it is: its own water, looked up where the camera shows it)
        expect(seen.free(seen.x, seen.z)).toBeGreaterThanOrEqual(0);
      }
    }
  }
});
