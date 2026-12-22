/** The field guide's plates (scripts/art/build-plates.mjs): every species in the catalogue has one, printed and in outline (docs/species-plates.md). */
import { describe, expect, test } from '@jest/globals';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { SPECIES } from '@/data/species';
import { OUTLINE_BOX, plateBounds } from '@/lib/plate-bounds';
import { PLATE_FILES, PLATE_OUTLINES } from '@/lib/plate-files';

const FOLDER = join(__dirname, '../../../assets/plates');

describe('plates', () => {
  test('every species has its print and its outline, and nothing else is shipped', () => {
    const ids = SPECIES.map((s) => s.id).sort();
    expect(Object.keys(PLATE_FILES).sort()).toEqual(ids);
    expect(Object.keys(PLATE_OUTLINES).sort()).toEqual(ids);
    expect(readdirSync(FOLDER).sort()).toEqual(ids.map((id) => `${id}.webp`));
  });

  test('an outline is whole steps from point to point, inside its box, and fills it one way or the other', () => {
    for (const [id, outline] of Object.entries(PLATE_OUTLINES)) {
      expect([id, /^(M-?\d+ -?\d+l[-\d ]+z)+$/.test(outline)]).toEqual([id, true]);
      const at = plateBounds(id)!;
      expect([id, at.x >= 0 && at.y >= 0 && at.x + at.width <= OUTLINE_BOX.width && at.y + at.height <= OUTLINE_BOX.height]).toEqual([id, true]);
      expect([id, Math.max(at.width / OUTLINE_BOX.width, at.height / OUTLINE_BOX.height) > .85]).toEqual([id, true]);
    }
  });

  test('a plate is a small picture: under 120 KB, and all of them under 3.5 MB', () => {
    const sizes = readdirSync(FOLDER).map((file) => statSync(join(FOLDER, file)).size);
    expect(Math.max(...sizes)).toBeLessThan(120 * 1024);
    expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThan(3.5 * 1024 * 1024);
  });
});
