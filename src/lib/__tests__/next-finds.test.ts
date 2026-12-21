import { describe, expect, test } from '@jest/globals';

import { SITES_BY_ID } from '@/data/sites';
import { CATALOG } from '@/lib/catalog';
import { nextFinds } from '@/lib/next-finds';
import { realRarityEntry } from '@/lib/real-rarity';
import type { Sighting } from '@/lib/types';

const site = (id: string) => SITES_BY_ID.get(id);
const sighting = (speciesId: string, siteId: string, sightedOn: string): Sighting => ({
  id: `${speciesId}@${siteId}`, userId: 'me', username: 'me', speciesId, siteId, sightedOn, isDemo: false, synced: true, createdAt: `${sightedOn}T10:00:00.000Z`,
});
const share = (id: string) => {
  const entry = realRarityEntry(id);
  return entry ? entry.recordedAt / entry.sites : 0;
};

describe('nextFinds', () => {
  test('the last site dived gives the animals it is known for that are not in the log, the most recorded first', () => {
    const richelieu = site('richelieu-rock')!;
    const mine = [sighting('whale-shark', 'shark-yolanda', '2026-01-02'), sighting(richelieu.notableSpecies[0], 'richelieu-rock', '2026-03-02')];
    const next = nextFinds(mine, site);
    expect(next.site?.id).toBe('richelieu-rock');
    expect(next.species.length).toBeGreaterThan(0);
    expect(next.species.length).toBeLessThanOrEqual(3);
    const seen = new Set(mine.map((s) => s.speciesId));
    for (const s of next.species) {
      expect(richelieu.notableSpecies).toContain(s.id);
      expect(seen.has(s.id)).toBe(false);
    }
    const shares = next.species.map((s) => share(s.id));
    expect(shares).toEqual([...shares].sort((a, b) => b - a));
  });

  test('a site with nothing left to find (or no list of its own) gives way to the one dived before it', () => {
    const done = site('richelieu-rock')!;
    const mine = [...done.notableSpecies.map((id) => sighting(id, done.id, '2026-03-02')), sighting('green-turtle', 'maaya-thila', '2025-11-20')];
    expect(nextFinds(mine, site).site?.id).toBe('maaya-thila');
    expect(nextFinds([sighting('green-turtle', 'a-site-nobody-knows', '2026-03-02')], site).site).toBeUndefined();
  });

  test('before a first dive: animals recorded near more than half the dive sites in their waters, from seas that do not overlap', () => {
    const next = nextFinds([], site);
    expect(next.site).toBeUndefined();
    expect(next.species).toHaveLength(3);
    for (const s of next.species) expect(share(s.id)).toBeGreaterThan(0.5);
    const seas = next.species.map((s) => realRarityEntry(s.id)!.basins);
    expect(seas[0].some((b) => seas[1].includes(b))).toBe(false);
  });

  test('with everything seen there is nothing to look for', () => {
    expect(nextFinds(CATALOG.map((s) => sighting(s.id, 'richelieu-rock', '2026-03-02')), site).species).toEqual([]);
  });
});
