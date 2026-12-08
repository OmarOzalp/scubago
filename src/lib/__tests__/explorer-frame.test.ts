import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@jest/globals';
import { ISLAND_PLACES } from '../archipelago';
import { archipelagoBank } from '../banks';
import { EXPLORER_WATERS, explorerFrameZ } from '../explorer-view';
import { worldFor } from '../steering';

// The explorer's animals keep to the level's frame, filled edge to edge (explorerFrameZ: it has no haze), but every island's water stays its own:
// held out to FRAME_HOLD of their frame at the farthest (marine-motion.ts), two islands' animals never reach the same water, with a unit of open sea
// between them, and no cay or rock of the bank lies in a frame (archipelago.test.ts and banks.test.ts keep the islands and the bank apart from the
// last level's own frame; this keeps the explorer's to the water its animals are really held in).

const islands = Object.entries(ISLAND_PLACES).map(([id, [x, z]]) => ({ id, x, z }));
const LEVELS = [1, 2, 3, 4, 5, 6];
/** The explorer's frame at a level: half its width and height (units). */
const frameAt = (level: number) => ({ x: worldFor(level).x, z: explorerFrameZ(level) });
/** The farthest out an animal is held, a share of its frame (FRAME_HOLD, read from the motion itself so the two never drift apart). */
const FRAME_HOLD = Number(/const FRAME_HOLD = ([\d.]+)/.exec(readFileSync(join(__dirname, '../marine-motion.ts'), 'utf8'))![1]);

test('the explorer’s waters are worked out with the motion’s own hold and the archipelago’s own spacing', () => {
  expect(EXPLORER_WATERS.hold).toBe(FRAME_HOLD);
  // (the nearest two islands up and down the archipelago whose frames would overlap across)
  const across = worldFor(6).x;
  const spacing = Math.min(...islands.flatMap((a, i) => islands.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < 2 * FRAME_HOLD * across + 1).map((b) => Math.abs(a.z - b.z))));
  expect(EXPLORER_WATERS.apart).toBeCloseTo(spacing, 9);
});

test('at every level, no two islands’ animals reach the same water: held as far out as they may be, some open sea always lies between them', () => {
  for (const level of LEVELS) {
    const f = frameAt(level), hx = FRAME_HOLD * f.x, hz = FRAME_HOLD * f.z;
    for (const [i, a] of islands.entries()) {
      for (const b of islands.slice(i + 1)) {
        const dx = Math.abs(a.x - b.x), dz = Math.abs(a.z - b.z);
        // Apart across, or up and down, by both islands' held water and a unit of open sea.
        expect(dx >= 2 * hx + 1 || dz >= 2 * hz + 1).toBe(true);
      }
    }
  }
});

test('the frame is the level’s own as far as that keeps the waters apart, and no farther', () => {
  for (const level of LEVELS) expect(explorerFrameZ(level)).toBeLessThanOrEqual(worldFor(level).z);
  // The first two levels' own frames, whole.
  expect(explorerFrameZ(1)).toBe(worldFor(1).z);
  expect(explorerFrameZ(2)).toBe(worldFor(2).z);
  // From the third on it stops growing up and down where the held waters would leave less than a unit of sea between them...
  const most = (EXPLORER_WATERS.apart - 1) / (2 * FRAME_HOLD);
  for (const level of [3, 4, 5, 6]) expect(explorerFrameZ(level)).toBeCloseTo(most, 9);
  // ...which the level's own would: held out to FRAME_HOLD of it, from the third level on two neighbours' animals come within a unit of each
  // other, and at the last they share water (0.43 units of it: as 0423ec4's explorer did there, and a frame of the last level's height did at every level).
  const gap = (z: number) => EXPLORER_WATERS.apart - 2 * FRAME_HOLD * z;
  expect([3, 4, 5, 6].every((level) => gap(worldFor(level).z) < 1)).toBe(true);
  expect(gap(worldFor(6).z)).toBeLessThan(0);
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
