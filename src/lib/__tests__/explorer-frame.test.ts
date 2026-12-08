import { expect, test } from '@jest/globals';
import { ISLAND_PLACES } from '../archipelago';
import { archipelagoBank } from '../banks';
import { explorerFrameZ } from '../explorer-view';
import { worldFor } from '../steering';

// The explorer's animals keep to a taller frame than the card's (explorerFrameZ: it has no haze), but every island's water stays its own: two
// islands' frames never meet, with open sea between them, and no cay or rock of the bank lies in one (archipelago.test.ts and banks.test.ts
// keep the islands and the bank apart from the last level's frame; this keeps the explorer's to that).

const islands = Object.entries(ISLAND_PLACES).map(([id, [x, z]]) => ({ id, x, z }));
const LEVELS = [1, 2, 3, 4, 5, 6];
/** The explorer's frame at a level: half its width and height (units). */
const frameAt = (level: number) => ({ x: worldFor(level).x, z: explorerFrameZ(level) });

test('at every level, no two islands’ explorer frames meet: some open sea always lies between them', () => {
  for (const level of LEVELS) {
    const f = frameAt(level);
    for (const [i, a] of islands.entries()) {
      for (const b of islands.slice(i + 1)) {
        const dx = Math.abs(a.x - b.x), dz = Math.abs(a.z - b.z);
        // Apart across, or up and down, by both frames and a unit of open sea.
        expect(dx >= 2 * f.x + 1 || dz >= 2 * f.z + 1).toBe(true);
      }
    }
  }
});

test('at every level, no cay or rock of the bank lies in an explorer frame, not even the edge of a cay’s sand', () => {
  const bank = archipelagoBank(islands)!;
  expect(bank.cays.length + bank.rocks.length).toBeGreaterThan(0);
  for (const level of LEVELS) {
    const f = frameAt(level);
    for (const island of islands) {
      for (const cay of bank.cays) expect(Math.abs(cay.x - island.x) - cay.radius >= f.x || Math.abs(cay.z - island.z) - cay.radius >= f.z).toBe(true);
      for (const rock of bank.rocks) expect(Math.abs(rock.x - island.x) - rock.size >= f.x || Math.abs(rock.z - island.z) - rock.size >= f.z).toBe(true);
    }
  }
});

test('the clamp is what keeps them apart: 1.3 times a level’s own frame would meet a neighbour’s from the second level, and take in cays from the fourth', () => {
  const bank = archipelagoBank(islands)!;
  const meet = (level: number) => {
    const fx = worldFor(level).x, fz = 1.3 * worldFor(level).z;
    return islands.some((a, i) => islands.slice(i + 1).some((b) => Math.abs(a.x - b.x) < 2 * fx && Math.abs(a.z - b.z) < 2 * fz));
  };
  const cays = (level: number) => {
    const fx = worldFor(level).x, fz = 1.3 * worldFor(level).z;
    return islands.some((i) => [...bank.cays, ...bank.rocks].some((c) => Math.abs(c.x - i.x) < fx && Math.abs(c.z - i.z) < fz));
  };
  expect(meet(1)).toBe(false);
  expect(LEVELS.slice(1).every(meet)).toBe(true);
  expect(cays(3)).toBe(false);
  expect([4, 5, 6].every(cays)).toBe(true);
});
