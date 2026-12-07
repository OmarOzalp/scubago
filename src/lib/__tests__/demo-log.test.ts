/**
 * The demo log a first-time visitor can explore (src/lib/demo-log.ts): real sites, animals those
 * sites list, dated back from today, the same log for the same day, and enough in it that every
 * screen has something to show (islands raised, badges, sets, a signed page, a milestone).
 */
import { describe, expect, it } from '@jest/globals';

import { SITES_BY_ID } from '@/data/sites';
import { foundIslands } from '@/lib/archipelago';
import { CATALOG_BY_ID } from '@/lib/catalog';
import { buildDemoLog, DEMO_DIVER_ID, DEMO_ID_PREFIX, isDemoLogRow } from '@/lib/demo-log';
import { deriveDex } from '@/lib/dex';
import { milestoneAt, validateDive } from '@/lib/dives';
import { evaluateRewards } from '@/lib/rewards';
import { shiftIsoDate, validateSightingInput } from '@/lib/sighting-edit';

const today = '2026-12-07';
const log = buildDemoLog(today);

describe('the demo log', () => {
  it('is the same log for the same day, and moves with today', () => {
    expect(buildDemoLog(today)).toEqual(log);
    const later = buildDemoLog(shiftIsoDate(today, 30));
    expect(later.dives.map((d) => d.divedOn)).toEqual(log.dives.map((d) => shiftIsoDate(d.divedOn, 30)));
  });

  it('spans the past year, with nothing in the future', () => {
    const dates = log.dives.map((d) => d.divedOn).sort();
    expect(dates[0] >= shiftIsoDate(today, -365)).toBe(true);
    expect(dates[dates.length - 1] < today).toBe(true);
    expect(log.dives.length).toBeGreaterThanOrEqual(12);
  });

  it('is all the demo diver’s, every id marked, none of it synced or a community example row', () => {
    for (const row of [...log.dives, ...log.sightings]) {
      expect(row.userId).toBe(DEMO_DIVER_ID);
      expect(row.id.startsWith(DEMO_ID_PREFIX)).toBe(true);
      expect(isDemoLogRow(row)).toBe(true);
      expect(row.synced).toBe(false);
    }
    // `isDemo` is demo.ts's community example data, which collections leave out; the demo diver's own rows count.
    expect(log.sightings.every((s) => s.isDemo === false)).toBe(true);
    expect(new Set([...log.dives, ...log.sightings].map((r) => r.id)).size).toBe(log.dives.length + log.sightings.length);
  });

  it('dives only at real sites, and logs only animals each site lists as notable', () => {
    for (const s of log.sightings) {
      const site = SITES_BY_ID.get(s.siteId);
      expect(site).toBeDefined();
      expect(site!.notableSpecies).toContain(s.speciesId);
      expect(CATALOG_BY_ID.has(s.speciesId)).toBe(true);
      const dive = log.dives.find((d) => d.id === s.diveId)!;
      expect([s.siteId, s.sightedOn]).toEqual([dive.siteId, dive.divedOn]);
    }
  });

  it('passes the checks a diver’s own dives and sightings pass', () => {
    const known = { site: (id: string) => SITES_BY_ID.has(id), species: (id: string) => CATALOG_BY_ID.has(id), today };
    for (const d of log.dives) expect(validateDive(d, known)).toBeNull();
    for (const s of log.sightings) expect(validateSightingInput(s, known)).toBeNull();
  });

  it('has 40 to 60 species, raising several islands', () => {
    const dex = deriveDex(log.sightings, CATALOG_BY_ID);
    expect(dex.length).toBeGreaterThanOrEqual(40);
    expect(dex.length).toBeLessThanOrEqual(60);
    expect(foundIslands(dex).length).toBeGreaterThanOrEqual(4);
  });

  it('has a signed page, a milestone page, badges and sets under way', () => {
    expect(log.dives.filter((d) => d.signature?.svg && d.signature.name)).toHaveLength(1);
    expect(log.dives.some((d) => milestoneAt(d.number) !== null)).toBe(true);
    const rewards = evaluateRewards({ sightings: log.sightings, dives: log.dives, sites: SITES_BY_ID, catalog: CATALOG_BY_ID });
    expect(rewards.badges.filter((b) => b.earned).length).toBeGreaterThanOrEqual(3);
    expect(rewards.collections.filter((c) => c.found > 0).length).toBeGreaterThanOrEqual(3);
  });

  it('names nobody real: the signer and the shop say demo', () => {
    const page = log.dives.find((d) => d.signature)!;
    expect(page.signature!.name).toMatch(/demo/i);
    expect(page.centreName).toMatch(/demo/i);
    expect(page.buddyName).toMatch(/demo/i);
  });
});
