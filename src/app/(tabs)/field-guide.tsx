import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRewards } from '@/hooks/use-rewards';
import { FamilyIndex, FamilySection } from '@/components/guide/family-section';
import { BadgesTab, SetsTab } from '@/components/rewards/collection-tabs';
import { CARD_GAP, onGridLayout, SpeciesCard, useCardGrid } from '@/components/species-card';
import { ThemedText } from '@/components/themed-text';
import { Screen, ScreenTitle, Section } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { SearchField } from '@/components/ui/text-field';
import { Space } from '@/constants/theme';
import { useHydrated, useLayout } from '@/hooks/use-layout';
import { CATALOG, CATALOG_BY_ID } from '@/lib/catalog';
import { deriveDex } from '@/lib/dex';
import { nextFinds } from '@/lib/next-finds';
import { CATEGORY_ORDER, rarityRank } from '@/lib/rarity';
import { localIsoDate, shiftIsoDate } from '@/lib/sighting-edit';
import { useMySightings, useSiteById } from '@/lib/store';
import { searchSpecies } from '@/lib/text-search';
import type { Species } from '@/lib/types';

/** First seen within this many days: a "New" ribbon. */
const NEW_DAYS = 7;

/** The three views of one collection. */
type View_ = 'animals' | 'sets' | 'badges';
const VIEWS: { value: View_; label: string }[] = [
  { value: 'animals', label: 'Animals' },
  { value: 'sets', label: 'Sets' },
  { value: 'badges', label: 'Badges' },
];
const asView = (v: unknown): View_ => (v === 'sets' || v === 'badges' ? v : 'animals');

/**
 * The field guide: Animals (the plates of the ones seen, by family, with the rest of each family folded away in pencil), Sets
 * (collections of animals) and Badges. `?view=sets` or `?view=badges` opens on one of them.
 */
export default function FieldGuideScreen() {
  const { view: linked } = useLocalSearchParams<{ view?: string }>();
  // The web's pre-rendered page has no address to read, so it is Animals: the view asked for follows once React has taken it over.
  const asked = useHydrated() ? linked : undefined;
  const [view, setView] = useState<View_>(asView(asked));
  // The guide is a tab, kept mounted: a link to one of its views (the old Rewards screen's) arrives as a new param.
  const [seenAsk, setSeenAsk] = useState(asked);
  if (asked !== seenAsk) {
    setSeenAsk(asked);
    if (asked !== undefined) setView(asView(asked));
  }
  return view === 'animals' ? <AnimalsView view={view} onView={setView} /> : <OtherView view={view} onView={setView} />;
}

/** "Field guide", with how much of this view is done under it. On a website the views sit beside it. */
function Heading({ view, onView, count }: { view: View_; onView: (v: View_) => void; count: string }) {
  const { desktop } = useLayout();
  const views = <Segmented accessibilityLabel="Show" value={view} onChange={onView} options={VIEWS} />;
  return (
    <>
      <ScreenTitle title="Field guide" subtitle={count} actions={desktop ? <View style={styles.views}>{views}</View> : undefined} />
      {desktop ? null : views}
    </>
  );
}

/** Sets and Badges, under the same heading. */
function OtherView({ view, onView }: { view: View_; onView: (v: View_) => void }) {
  const { badges, collections } = useRewards();
  const count =
    view === 'sets'
      ? `${collections.filter((c) => c.completed).length} of ${collections.length} sets complete`
      : `${badges.filter((b) => b.earned).length} of ${badges.length} badges`;
  return (
    <Screen kind="tab" width="page">
      <Heading view={view} onView={onView} count={count} />
      {view === 'sets' ? <SetsTab /> : <BadgesTab />}
    </Screen>
  );
}

function AnimalsView({ view, onView }: { view: View_; onView: (v: View_) => void }) {
  const mySightings = useMySightings();
  const siteById = useSiteById();
  // The column's width, measured: a phone's to begin with (the static web render has no window).
  const [inner, setInner] = useState(358);
  const [query, setQuery] = useState('');
  const { desktop } = useLayout();

  const dex = useMemo(() => deriveDex(mySightings, CATALOG_BY_ID), [mySightings]);
  const dexById = useMemo(() => new Map(dex.map((d) => [d.species.id, d])), [dex]);
  const next = useMemo(() => nextFinds(mySightings, siteById), [mySightings, siteById]);
  const newSince = shiftIsoDate(localIsoDate(new Date()), -NEW_DAYS);

  // Each family, the ones seen first (the newest to the log first of all), then the ones to find, commonest first.
  const families = useMemo(
    () =>
      CATEGORY_ORDER.map((category) => {
        const all = CATALOG.filter((s) => s.category === category);
        return {
          category,
          seen: all.filter((s) => dexById.has(s.id)).sort((a, b) => (dexById.get(b.id)?.firstSeenOn ?? '').localeCompare(dexById.get(a.id)?.firstSeenOn ?? '')),
          unseen: all.filter((s) => !dexById.has(s.id)).sort((a, b) => rarityRank(a.rarity) - rarityRank(b.rarity)),
        };
      }).filter((family) => family.seen.length + family.unseen.length > 0),
    [dexById],
  );

  // A search lists what it found in one grid, best match first, whatever the family: seen or not.
  const typed = query.trim();
  const found = typed ? searchSpecies(CATALOG, typed) : null;

  // Three cards a row on a phone (two at a large text size), more on a wide screen.
  const { columns, cardWidth } = useCardGrid(inner);

  const card = (s: Species) => {
    const entry = dexById.get(s.id);
    return (
      <SpeciesCard
        key={s.id}
        species={s}
        width={cardWidth}
        count={entry?.count ?? 0}
        isNew={!!entry && entry.firstSeenOn > newSince}
        onPress={() => router.push(`/species/${s.id}`)}
      />
    );
  };
  const none = families.filter((family) => family.seen.length === 0);

  return (
    <Screen kind="tab" width="page" keyboardDismissMode="on-drag">
      <Heading view={view} onView={onView} count={`${dex.length} of ${CATALOG.length} species`} />

      <View style={desktop && styles.search}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Find an animal" accessibilityLabel="Search the field guide" />
      </View>

      <View style={styles.sections} onLayout={onGridLayout(setInner)}>
        {found ? (
          <View style={styles.found}>
            {/* Said aloud as it changes, so someone who can't see the grid hears what the search did. */}
            <ThemedText type="footnote" themeColor="textSecondary" accessibilityLiveRegion="polite">
              {found.length === 0 ? `Nothing matches “${typed}”.` : `Showing ${found.length} of ${CATALOG.length} species`}
            </ThemedText>
            <View style={styles.grid}>{found.map(card)}</View>
          </View>
        ) : (
          <>
            {next.species.length > 0 ? (
              <Section flush title="Look for next">
                <ThemedText type="footnote" themeColor="textSecondary" style={styles.why}>
                  {next.site ? `Not in your guide yet, at ${next.site.name}` : 'Recorded near most dive sites in their waters'}
                </ThemedText>
                <View style={styles.grid}>{next.species.map(card)}</View>
              </Section>
            ) : null}
            {families
              .filter((family) => family.seen.length > 0)
              .map((family) => (
                <FamilySection key={family.category} {...family} columns={columns} card={card} />
              ))}
            {none.length > 0 ? <FamilyIndex families={none} card={card} /> : null}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    width: 360,
  },
  views: {
    width: 360,
  },
  // Families 32 apart; a family's title 12 above its plates.
  sections: {
    gap: Space.s8,
    marginTop: Space.s2,
  },
  found: {
    gap: Space.s3,
  },
  // It belongs to the title above it.
  why: {
    marginTop: -Space.s2,
  },
  // 12 across; 16 down, since each card ends in a line of text.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: CARD_GAP,
    rowGap: Space.s4,
  },
});
