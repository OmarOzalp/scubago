import { CATALOG, CATALOG_BY_ID } from '@/lib/catalog';
import { realRarityEntry } from '@/lib/real-rarity';
import type { DiveSite, Sighting, Species } from '@/lib/types';

/** What to look for next: a few animals the diver hasn't logged, and why these ones. */
export type NextFinds = {
  species: Species[];
  /** The site they are known for, when the diver has logged one with animals still to find there. */
  site?: DiveSite;
};

type Ranked = { species: Species; share: number; basins: readonly string[] };

/** Each animal with the share of dive sites in its waters that record it (0 when the records say nothing), the most recorded first. */
const mostRecordedFirst = (list: readonly Species[]): Ranked[] =>
  list
    .map((species) => {
      const entry = realRarityEntry(species.id);
      return { species, share: entry && entry.sites > 0 ? entry.recordedAt / entry.sites : 0, basins: entry?.basins ?? [] };
    })
    .sort((a, b) => b.share - a.share);

/** The most recorded animal of one sea, then of another: a first look for a diver anywhere, not three from the Caribbean. */
function fromDifferentSeas(ranked: Ranked[], count: number): Ranked[] {
  const picked: Ranked[] = [];
  for (const entry of ranked) {
    if (picked.length === count) break;
    if (!picked.some((p) => p.basins.some((b) => entry.basins.includes(b)))) picked.push(entry);
  }
  for (const entry of ranked) if (picked.length < count && !picked.includes(entry)) picked.push(entry);
  return picked;
}

/**
 * Up to `count` animals to look for next. The last site the diver logged that is known for something they haven't seen gives them,
 * most often recorded first; before a first dive (or when nothing is left at their sites) they are animals recorded at more than
 * half the dive sites in their waters. It never says how likely one is: the records say where an animal has been seen, not what a
 * dive will bring.
 */
export function nextFinds(sightings: readonly Sighting[], siteById: (id: string) => DiveSite | undefined, count = 3): NextFinds {
  const seen = new Set(sightings.map((s) => s.speciesId));
  const latest = [...sightings].sort((a, b) => b.sightedOn.localeCompare(a.sightedOn) || b.createdAt.localeCompare(a.createdAt));
  const tried = new Set<string>();
  for (const { siteId } of latest) {
    if (!siteId || tried.has(siteId)) continue;
    tried.add(siteId);
    const site = siteById(siteId);
    const left = (site?.notableSpecies ?? []).map((id) => CATALOG_BY_ID.get(id)).filter((s): s is Species => !!s && !seen.has(s.id));
    if (site && left.length > 0) return { species: mostRecordedFirst(left).slice(0, count).map((e) => e.species), site };
  }
  const common = mostRecordedFirst(CATALOG.filter((s) => !seen.has(s.id))).filter((e) => e.share > 0.5);
  return { species: fromDifferentSeas(common, count).map((e) => e.species) };
}
