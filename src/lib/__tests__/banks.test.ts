import { expect, test } from '@jest/globals';
import { ISLAND_PLACES, ISLANDS, type IslandId } from '../archipelago';
import { archipelagoBank, bankDepth } from '../banks';
import { shapeFor, shoreDistance, shorePolygons } from '../island-outline';
import { EXPLORER_WATERS, explorerFrameZ } from '../explorer-view';
import { depthGrid } from '../seabed-depth';
import { worldFor } from '../steering';

const islands = (Object.keys(ISLAND_PLACES) as IslandId[]).map((id) => ({ id, x: ISLAND_PLACES[id][0], z: ISLAND_PLACES[id][1] }));

/** Whether (x, z) is in an island's animals' water at the last level, held out to the last resort, with half a unit to spare for their bodies. */
const inWater = (x: number, z: number, island: { x: number; z: number }) =>
  Math.abs(x - island.x) <= worldFor(6).x * EXPLORER_WATERS.hold + .5 && Math.abs(z - island.z) <= explorerFrameZ(6) * EXPLORER_WATERS.hold + .5;

test('no bank stands in any island\'s animals\' water: there the seabed is the island\'s own; one island alone has none', () => {
  expect(archipelagoBank([{ x: 0, z: 0 }])).toBeNull();
  const bank = archipelagoBank(islands)!;
  expect(archipelagoBank(islands)).toEqual(bank);
  let checked = 0;
  for (const island of islands) {
    for (let x = island.x - 9; x <= island.x + 9; x += .1) for (let z = island.z - 7; z <= island.z + 7; z += .1) {
      if (!inWater(x, z, island)) continue;
      checked++;
      if (bankDepth(bank, x, z) !== Infinity) throw new Error(`the bank reaches (${x.toFixed(2)}, ${z.toFixed(2)}), in the water of the island at (${island.x}, ${island.z})`);
    }
  }
  expect(checked).toBeGreaterThan(50000);
  // Midway between neighbours too, and well off to the side.
  const chain = [...islands].sort((a, b) => a.z - b.z);
  for (let i = 0; i < chain.length - 1; i++) expect(bankDepth(bank, (chain[i].x + chain[i + 1].x) / 2, (chain[i].z + chain[i + 1].z) / 2)).toBe(Infinity);
  for (const island of islands) expect(bankDepth(bank, island.x + 20, island.z)).toBe(Infinity);
});

test('its cays break the surface in sandy shallows out on the flanks, clear of every island\'s land', () => {
  const bank = archipelagoBank(islands)!;
  expect(bank.cays.length).toBeGreaterThan(2);
  for (const cay of bank.cays) {
    expect(bankDepth(bank, cay.x, cay.z)).toBeLessThan(0);
    expect(bankDepth(bank, cay.x + cay.radius * 1.3, cay.z)).toBeLessThan(.6);
  }
  for (const thing of [...bank.cays, ...bank.rocks]) {
    for (const island of islands) {
      expect(inWater(thing.x, thing.z, island)).toBe(false);
      expect(shoreDistance(shorePolygons(6, 24, shapeFor(ISLANDS[island.id])), thing.x - island.x, thing.z - island.z)).toBeGreaterThan(1);
    }
  }
});

test('leaving out the shapes that cannot matter gives the very same depth, bit for bit, as working out every one', () => {
  let state = 4242;
  const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  const sets = [islands, islands.slice(0, 2), islands.slice(1, 4), [islands[0], islands[islands.length - 1]]];
  let compared = 0, onTheBank = 0;
  for (const set of sets) {
    const bank = archipelagoBank(set)!, xs = set.map((i) => i.x), zs = set.map((i) => i.z);
    const x0 = Math.min(...xs) - 20, x1 = Math.max(...xs) + 20, z0 = Math.min(...zs) - 20, z1 = Math.max(...zs) + 20;
    const points: [number, number][] = [];
    // A scan across everything the explorer shows, points anywhere in it, and some right on the cays, rocks and islands.
    for (let j = 0; j < 70; j++) for (let i = 0; i < 70; i++) points.push([x0 + (x1 - x0) * i / 69, z0 + (z1 - z0) * j / 69]);
    for (let k = 0; k < 1500; k++) points.push([x0 + (x1 - x0) * random(), z0 + (z1 - z0) * random()]);
    for (const thing of [...bank.cays, ...bank.rocks, ...bank.islands.map(([x, z]) => ({ x, z }))]) for (let k = 0; k < 40; k++) points.push([thing.x + (random() - .5) * 6, thing.z + (random() - .5) * 6]);
    for (const [x, z] of points) {
      const pruned = bankDepth(bank, x, z), every = bankDepth(bank, x, z, false);
      if (!Object.is(pruned, every)) throw new Error(`at (${x}, ${z}): ${pruned} but working out every shape gives ${every}`);
      compared++;
      if (every !== Infinity) onTheBank++;
    }
  }
  expect(compared).toBeGreaterThan(20000);
  // (the check is worth something: a good part of the points are on the bank's shoals, and most far off them)
  expect(onTheBank).toBeGreaterThan(compared * .05);
  expect(onTheBank).toBeLessThan(compared * .9);
});

test('the depth map reaches past the whole bank: its edge texels, which the water shader carries on forever, are open ocean (no bands of shallows run off to the edge)', () => {
  const sets: typeof islands[] = [islands, ...islands.slice(2).map((_, n) => islands.slice(0, n + 2)), [islands[0], islands[3]], [islands[4], islands[1], islands[2]]];
  for (const set of sets) {
    const bank = archipelagoBank(set)!, g = depthGrid(set.map((i) => ({ ...i, habitat: ISLANDS[i.id] })));
    for (let t = 0; t <= 1.0001; t += .002) {
      for (const [x, z] of [[g.x0 + t * g.width, g.z0], [g.x0 + t * g.width, g.z0 + g.depth], [g.x0, g.z0 + t * g.depth], [g.x0 + g.width, g.z0 + t * g.depth]]) {
        if (bankDepth(bank, x, z) !== Infinity) throw new Error(`the bank of ${set.length} islands reaches the depth map's edge at (${x.toFixed(2)}, ${z.toFixed(2)})`);
      }
    }
  }
});
