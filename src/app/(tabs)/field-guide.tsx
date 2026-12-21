import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRewards } from '@/hooks/use-rewards';
import { BadgesTab, SetsTab } from '@/components/rewards/collection-tabs';
import { CARD_GAP, onGridLayout, SpeciesCard, useCardGrid } from '@/components/species-card';
import { ThemedText } from '@/components/themed-text';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Screen, ScreenTitle, Section } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { SearchField } from '@/components/ui/text-field';
import { Space } from '@/constants/theme';
import { useHydrated, useLayout } from '@/hooks/use-layout';
import { CATALOG, CATALOG_BY_ID } from '@/lib/catalog';
import { deriveDex } from '@/lib/dex';
import { CATEGORY_LABEL, CATEGORY_ORDER, rarityRank } from '@/lib/rarity';
import { localIsoDate, shiftIsoDate } from '@/lib/sighting-edit';
import { useMySightings } from '@/lib/store';
import { searchSpecies } from '@/lib/text-search';
import type { Category, Species } from '@/lib/types';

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

/** One row of chips: the animals you have seen, all of them, or one group. */
type Filter = 'seen' | 'all' | Category;

/**
 * The field guide: Animals (every species in the catalogue, by group: drawn in colour once seen, in pencil
 * until then), Sets (collections of animals) and Badges. `?view=sets` or `?view=badges` opens on one of them.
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

/** The big heading follows the view: species seen, sets complete, or badges earned. On a website the views sit beside it. */
function Heading({ view, onView, title }: { view: View_; onView: (v: View_) => void; title: string }) {
  const { desktop } = useLayout();
  const views = <Segmented accessibilityLabel="Show" value={view} onChange={onView} options={VIEWS} />;
  return (
    <>
      <ScreenTitle title={title} actions={desktop ? <View style={styles.views}>{views}</View> : undefined} />
      {desktop ? null : views}
    </>
  );
}

/** Sets and Badges, under the same heading. */
function OtherView({ view, onView }: { view: View_; onView: (v: View_) => void }) {
  const { badges, collections } = useRewards();
  const title =
    view === 'sets'
      ? `${collections.filter((c) => c.completed).length} of ${collections.length} sets complete`
      : `${badges.filter((b) => b.earned).length} of ${badges.length} badges`;
  return (
    <Screen kind="tab" width="page">
      <Heading view={view} onView={onView} title={title} />
      {view === 'sets' ? <SetsTab /> : <BadgesTab />}
    </Screen>
  );
}

function AnimalsView({ view, onView }: { view: View_; onView: (v: View_) => void }) {
  const mySightings = useMySightings();
  // The column's width, measured: a phone's to begin with (the static web render has no window).
  const [inner, setInner] = useState(358);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const { desktop } = useLayout();

  const dex = useMemo(() => deriveDex(mySightings, CATALOG_BY_ID), [mySightings]);
  const dexById = useMemo(() => new Map(dex.map((d) => [d.species.id, d])), [dex]);
  const newSince = shiftIsoDate(localIsoDate(new Date()), -NEW_DAYS);

  const groups = useMemo(() => {
    const byCategory = new Map<Category, Species[]>();
    for (const cat of CATEGORY_ORDER) byCategory.set(cat, []);
    for (const s of CATALOG) byCategory.get(s.category)?.push(s);
    for (const list of byCategory.values()) list.sort((a, b) => rarityRank(a.rarity) - rarityRank(b.rarity));
    return CATEGORY_ORDER.map((cat) => ({ cat, species: byCategory.get(cat) ?? [] })).filter((g) => g.species.length > 0);
  }, []);

  // The group chips, the seen toggle and the search narrow together. A search lists what it found in
  // one grid, best match first: once the diver has typed a name, the groups' order is no use to them.
  const typed = query.trim();
  const keep = (s: Species) => (filter === 'all' ? true : filter === 'seen' ? dexById.has(s.id) : s.category === filter);
  const found = typed ? searchSpecies(CATALOG, typed).filter(keep) : null;
  const sections = found
    ? []
    : groups.map(({ cat, species }) => ({ cat, species, listed: species.filter(keep) })).filter((g) => g.listed.length > 0);
  const listedCount = found ? found.length : sections.reduce((n, g) => n + g.listed.length, 0);
  const narrowed = typed !== '' || filter !== 'all';

  // Three cards a row on a phone (two at a large text size), more on a wide screen.
  const { cardWidth } = useCardGrid(inner);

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

  return (
    <Screen kind="tab" width="page" keyboardDismissMode="on-drag">
      <Heading view={view} onView={onView} title={`${dex.length} of ${CATALOG.length} species`} />

      {/* On a website, the search and the filters are one header row over the grid. */}
      <View style={[styles.controls, desktop && styles.controlsRow]}>
        <View style={desktop && styles.search}>
          <SearchField value={query} onChangeText={setQuery} placeholder="Search by name" accessibilityLabel="Search the field guide" />
        </View>
        <ChipRow accessibilityLabel="Filter animals" wrap={desktop} style={desktop && styles.filters}>
          {/* One row: Seen, All, then the groups. A chip that is on turns off (to All) when it is tapped again. */}
          <Chip label="Seen" selected={filter === 'seen'} onPress={() => setFilter(filter === 'seen' ? 'all' : 'seen')} />
          <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
          {groups.map(({ cat }) => (
            <Chip
              key={cat}
              label={CATEGORY_LABEL[cat]}
              selected={filter === cat}
              accessibilityHint={filter === cat ? 'Shows every group again' : undefined}
              onPress={() => setFilter(filter === cat ? 'all' : cat)}
            />
          ))}
        </ChipRow>
      </View>

      {dex.length === 0 && !narrowed ? (
        <ThemedText type="subhead" themeColor="textSecondary">
          Animals you log appear here.
        </ThemedText>
      ) : null}

      {/* Said aloud as it changes, so someone who can't see the grid hears what the filters did. */}
      {narrowed ? (
        <ThemedText type="footnote" themeColor="textSecondary" accessibilityLiveRegion="polite">
          {listedCount === 0 ? emptyMessage(typed, filter) : `Showing ${listedCount} of ${CATALOG.length} species`}
        </ThemedText>
      ) : null}

      <View style={styles.sections} onLayout={onGridLayout(setInner)}>
        {found ? <View style={styles.grid}>{found.map(card)}</View> : null}
        {sections.map(({ cat, species, listed }) => {
          // The count is of the whole group, not of what the filters leave of it.
          const seenCount = species.filter((s) => dexById.has(s.id)).length;
          return (
            <Section
              key={cat}
              flush
              title={CATEGORY_LABEL[cat]}
              accessory={
                <ThemedText type="footnote" themeColor="textSecondary" accessibilityLabel={`${seenCount} of ${species.length} seen`}>
                  {seenCount} of {species.length}
                </ThemedText>
              }>
              <View style={styles.grid}>{listed.map(card)}</View>
            </Section>
          );
        })}
      </View>
    </Screen>
  );
}

/** What the guide says when the filters leave nothing: the search first, else the Seen chip (the group chips always have species). */
function emptyMessage(typed: string, filter: Filter): string {
  if (typed) return `Nothing matches “${typed}”${filter === 'seen' ? ' among the animals you have seen' : ''}.`;
  return 'You haven’t seen any of these yet. Log a dive and the ones you meet show up here.';
}

const styles = StyleSheet.create({
  // The search and the chips belong together: 12 apart, closer than the page's other blocks (the chips' 44 hit area takes 4 of it).
  controls: {
    gap: Space.s2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s4,
  },
  search: {
    width: 300,
  },
  filters: {
    flex: 1,
  },
  views: {
    width: 360,
  },
  // Sections 32 apart; a group's title 12 above its cards.
  sections: {
    gap: Space.s8,
    marginTop: Space.s2,
  },
  // 12 across; 16 down, since each card ends in a line of text.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: CARD_GAP,
    rowGap: Space.s4,
  },
});
