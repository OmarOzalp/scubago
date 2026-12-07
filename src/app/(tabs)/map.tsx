import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { boundsOfSites, buildPlaces, searchExplore, type Place } from '@/components/explore/search';
import { FilterChip, SearchBar } from '@/components/explore/search-bar';
import { SearchPanel } from '@/components/explore/search-panel';
import { SiteList } from '@/components/site-list';
import { SiteMap, type MapFocus } from '@/components/site-map';
import { SpeciesAvatar } from '@/components/species-avatar';
import { CARD_GAP, cardWidthFor, onGridLayout, SpeciesCard } from '@/components/species-card';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { IconTile } from '@/components/ui/list';
import { EmptyState } from '@/components/ui/notice';
import { ScreenTitle, Section } from '@/components/ui/screen';
import { useSurface } from '@/components/ui/surface';
import { MaxContentWidth, Radius, Space, TabBarOverhang, TypeScale } from '@/constants/theme';
import { canonicalSiteId } from '@/data/sites';
import { useLayout } from '@/hooks/use-layout';
import { useRewards } from '@/hooks/use-rewards';
import { useTheme } from '@/hooks/use-theme';
import { CATALOG, CATALOG_BY_ID } from '@/lib/catalog';
import { confirmAction } from '@/lib/confirm';
import { sortDives } from '@/lib/dives';
import { useAllSites, useAppStore, useMyDives, useMyUserId, useSiteById } from '@/lib/store';
import type { DiveSite, Species } from '@/lib/types';

/** How many sightings of an animal are the diver's own and how many are other divers'. */
type Seen = { mine: number; others: number };
type TopSpecies = Seen & { species: Species };

/** Whose sightings a count is: "3 of yours", "5 by others", or both. */
function whose({ mine, others }: Seen): string {
  return [mine ? `${mine} of yours` : null, others ? `${others} by others` : null].filter(Boolean).join(' · ');
}

/** Which sites the map shows: every one, or only those the diver has dived (they wear their passport stamp either way). */
type Show = 'all' | 'dived';

/** On a website: the list of sites (and the search over it) is this wide, and the chosen site's details fill the rest. */
const LIST_WIDTH = { medium: 360, wide: 440 } as const;

/**
 * The Sites tab: every dive site on a map (a list on the web), and one search for dive sites,
 * places and animals. The sites you have dived wear their passport stamp; `?show=dived` (the old
 * passport's link) opens on only those. A site you pick is selected (and the map flies to it); an animal shows where
 * it is seen; a place shows only its sites. The map is mounted on the page like a chart pasted into
 * the journal.
 */
export default function ExploreScreen() {
  const theme = useTheme();
  const surface = useSurface();
  const insets = useSafeAreaInsets();
  // A website lays Sites out as a list and a detail pane side by side (the map itself is in the apps).
  const layout = useLayout();
  const desktop = layout.desktop;
  const column = desktop ? { maxWidth: layout.maxWidth + 2 * layout.gutter, paddingHorizontal: layout.gutter } : null;
  const listWidth = desktop ? { width: layout.wide ? LIST_WIDTH.wide : LIST_WIDTH.medium, maxWidth: '100%' as const } : null;
  const { height: windowHeight } = useWindowDimensions();
  const allSites = useAllSites();
  // A to Z: the list (the web's map, and the phone's list view) otherwise follows the order the sites were added in.
  const everySite = useMemo(() => [...allSites].sort((a, b) => a.name.localeCompare(b.name)), [allSites]);
  // The passport's stamps, one for each site dived: they mark the map, and the list says when and how often.
  const { passport } = useRewards();
  const stamps = useMemo(() => new Map(passport.flatMap((g) => g.stamps).map((st) => [st.siteId, st])), [passport]);
  const { show: asked } = useLocalSearchParams<{ show?: string }>();
  const [picked, setShow] = useState<Show>(asked === 'dived' ? 'dived' : 'all');
  // The Sites tab stays mounted, so a link to "dived" arrives as a new param.
  const [seenAsk, setSeenAsk] = useState(asked);
  if (asked !== seenAsk) {
    setSeenAsk(asked);
    if (asked === 'dived' || asked === 'all') setShow(asked);
  }
  // With nothing dived yet there is no filter to offer: every site shows.
  const show: Show = stamps.size > 0 ? picked : 'all';
  const sites = useMemo(() => (show === 'dived' ? everySite.filter((s) => stamps.has(s.id)) : everySite), [everySite, show, stamps]);
  const sightings = useAppStore((s) => s.sightings);
  const myUserId = useMyUserId();
  const myDives = useMyDives();
  const siteById = useSiteById();

  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  // What the map and list are filtered to: where an animal is seen, or the sites in a place. One at a time.
  const [speciesFilter, setSpeciesFilter] = useState<Species | null>(null);
  const [placeFilterId, setPlaceFilterId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  // The results follow what is typed a moment behind, so the field keeps up with the keyboard.
  const typed = useDeferredValue(query);
  // A plain list of sites on phones too: easier for screen readers than pins on a map.
  const [listView, setListView] = useState(false);
  // The search results open just below the search bar, over the map.
  const [barBottom, setBarBottom] = useState(0);

  // By the listed site: one logged at a hidden copy of a site counts at the site. Each count is kept as the
  // diver's own and everyone else's, so a card can say whose it is (the store holds other divers' sightings too).
  const sightingsBySite = useMemo(() => {
    const map = new Map<string, Map<string, Seen>>();
    for (const s of sightings) {
      const siteId = canonicalSiteId(s.siteId);
      let counts = map.get(siteId);
      if (!counts) map.set(siteId, (counts = new Map()));
      const seen = counts.get(s.speciesId) ?? { mine: 0, others: 0 };
      if (s.userId === myUserId) seen.mine++;
      else seen.others++;
      counts.set(s.speciesId, seen);
    }
    return map;
  }, [sightings, myUserId]);

  // The diver's own count of each animal: the detail pane draws one they have seen in colour, as everywhere else.
  const myCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sightings) if (s.userId === myUserId) counts.set(s.speciesId, (counts.get(s.speciesId) ?? 0) + 1);
    return counts;
  }, [sightings, myUserId]);

  // Where the native map opens: the diver's last dive's site (else where they last logged an animal), so it starts
  // in their own part of the world instead of South-East Asia. Plain numbers, so the map isn't redrawn for a new copy of them.
  const lastSite = useMemo(() => {
    const lastDive = sortDives(myDives)[0];
    const lastSeen = sightings.filter((s) => s.userId === myUserId).sort((a, b) => b.sightedOn.localeCompare(a.sightedOn) || b.createdAt.localeCompare(a.createdAt))[0];
    return siteById(canonicalSiteId(lastDive?.siteId ?? lastSeen?.siteId ?? ''));
  }, [myDives, sightings, myUserId, siteById]);
  const lastLat = lastSite?.lat;
  const lastLng = lastSite?.lng;
  const startAt = useMemo(() => (lastLat === undefined || lastLng === undefined ? null : { south: lastLat, north: lastLat, west: lastLng, east: lastLng }), [lastLat, lastLng]);

  const places = useMemo(() => buildPlaces(everySite), [everySite]);
  const placeFilter = useMemo(() => (placeFilterId ? (places.find((p) => p.id === placeFilterId) ?? null) : null), [places, placeFilterId]);

  const highlightedSiteIds = useMemo(() => {
    if (speciesFilter) {
      const ids = new Set<string>();
      for (const site of everySite) {
        const seenHere = sightingsBySite.get(site.id)?.has(speciesFilter.id);
        if (seenHere || site.notableSpecies.includes(speciesFilter.id)) ids.add(site.id);
      }
      return ids;
    }
    return placeFilter ? new Set(placeFilter.siteIds) : null;
  }, [speciesFilter, placeFilter, everySite, sightingsBySite]);

  const results = useMemo(
    () => (typed.trim() ? searchExplore({ sites: everySite, places, species: CATALOG, query: typed }) : null),
    [typed, everySite, places],
  );

  const selectedSite = selectedSiteId ? everySite.find((s) => s.id === selectedSiteId) : null;
  const selectedTopSpecies = useMemo(() => {
    if (!selectedSiteId) return [];
    const counts = sightingsBySite.get(selectedSiteId);
    if (!counts) return [];
    return [...counts.entries()]
      .sort((a, b) => b[1].mine + b[1].others - (a[1].mine + a[1].others))
      .slice(0, 4)
      .map(([speciesId, seen]) => ({ species: CATALOG_BY_ID.get(speciesId), ...seen }))
      .filter((x): x is TopSpecies => !!x.species);
  }, [selectedSiteId, sightingsBySite]);

  const closeSearch = () => {
    setSearching(false);
    setQuery('');
  };
  const pickSpecies = (species: Species) => {
    setShow('all');
    setSpeciesFilter(species);
    setPlaceFilterId(null);
    setSelectedSiteId(null);
    // The site searched for before is done with: a map or list that comes back mustn't go to it again.
    setFocus(null);
    closeSearch();
  };
  const pickPlace = (place: Place) => {
    setShow('all');
    setPlaceFilterId(place.id);
    setSpeciesFilter(null);
    setSelectedSiteId(null);
    const ids = new Set(place.siteIds);
    const bounds = boundsOfSites(everySite, ids);
    setFocus(bounds ? { bounds, siteId: null } : null);
    closeSearch();
  };
  // The same as tapping the site's pin (its card opens), and the map flies to it (the list scrolls to it).
  // A filter that leaves the site out would hide what was asked for, so it goes; one that has it stays.
  const pickSite = (site: DiveSite) => {
    if (show === 'dived' && !stamps.has(site.id)) setShow('all');
    if (highlightedSiteIds && !highlightedSiteIds.has(site.id)) {
      setSpeciesFilter(null);
      setPlaceFilterId(null);
    }
    setSelectedSiteId(site.id);
    setFocus({ bounds: { south: site.lat, north: site.lat, west: site.lng, east: site.lng }, siteId: site.id });
    closeSearch();
  };
  // Return: the first row of the first section, worked out from what is in the field now.
  const submitSearch = () => {
    const top = searchExplore({ sites: everySite, places, species: CATALOG, query }).top;
    if (!top) return;
    if (top.kind === 'site') pickSite(top.site);
    else if (top.kind === 'place') pickPlace(top.place);
    else pickSpecies(top.species);
  };

  // Stable, so choosing a site (which only changes the card) doesn't re-render the map and its markers.
  const handleLongPress = useCallback(async (lat: number, lng: number) => {
    const ok = await confirmAction({
      title: 'Add a dive site here?',
      message: `A new site will be pinned at ${lat.toFixed(4)}, ${lng.toFixed(4)}.`,
      confirmLabel: 'Add site',
    });
    if (ok) router.push({ pathname: '/add-site', params: { lat: String(lat), lng: String(lng) } });
  }, []);
  // A pin or a row: the map and list are already where the diver is looking. What the search asked
  // them to show is forgotten, or the map would fly back to it (and the list scroll to it) when the
  // diver switches between the two, which mounts them again.
  const selectSite = useCallback((id: string) => {
    setSelectedSiteId(id);
    setFocus(null);
    setSearching(false);
  }, []);
  const closeCard = useCallback(() => {
    setSelectedSiteId(null);
    setFocus(null);
  }, []);

  // The interactive map is native-only; the web build's SiteMap is the site list.
  const mapShown = Platform.OS !== 'web' && !listView;
  const map = (
    <SiteMap
      sites={sites}
      highlightedSiteIds={highlightedSiteIds}
      highlightLabel={placeFilter ? `In ${placeFilter.name}` : undefined}
      focus={focus}
      startAt={startAt}
      stamps={stamps}
      selectedSiteId={Platform.OS === 'web' ? selectedSiteId : undefined}
      onSelectSite={selectSite}
      onLongPress={handleLongPress}
    />
  );
  const card = selectedSite && !desktop ? (
    <SiteCard site={selectedSite} topSpecies={selectedTopSpecies} onClose={closeCard} style={mapShown ? styles.cardOnMap : undefined} />
  ) : null;
  const filtered = highlightedSiteIds?.size ?? 0;
  // Over the map the results can reach further down than over a keyboard.
  const panelMaxHeight = Platform.OS === 'web' ? Math.min(560, Math.max(340, windowHeight - barBottom - 96)) : 340;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* The page's head: title, the add-site and list buttons, then the search, and under it the filter it has set. */}
      <View style={[styles.column, styles.header, column, { paddingTop: desktop ? Space.s8 : insets.top + Space.s3 }]}>
        <ScreenTitle
          title="Sites"
          actions={
            // Adding a site without the long-press, which VoiceOver and the web app can't do; and the list view.
            <>
              <Button
                title="Add site"
                icon="addSite"
                variant="secondary"
                size="md"
                accessibilityLabel="Add site"
                accessibilityHint="Adds a dive site to the map"
                onPress={() => router.push('/add-site')}
                style={styles.addSite}
              />
              {Platform.OS !== 'web' ? (
                <IconButton
                  icon={listView ? 'map' : 'list'}
                  onPress={() => setListView((v) => !v)}
                  accessibilityLabel={listView ? 'Show the map' : 'Show sites as a list'}
                />
              ) : null}
            </>
          }
        />

        <View style={listWidth} onLayout={(e) => setBarBottom(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
          <SearchBar
            searching={searching}
            query={query}
            onQueryChange={setQuery}
            onOpen={() => setSearching(true)}
            onCancel={closeSearch}
            onSubmit={submitSearch}
          />
        </View>

        {/* Only once there is a stamp to filter by: Dived shows just those sites, All shows every one (the dived ones still wear their stamp). */}
        {stamps.size > 0 && !speciesFilter && !placeFilter ? (
          <View style={styles.showRow}>
            <Chip label="Dived" selected={show === 'dived'} onPress={() => setShow('dived')} />
            <Chip label="All" selected={show === 'all'} onPress={() => setShow('all')} />
          </View>
        ) : null}

        {speciesFilter ? (
          <FilterChip
            leading={<SpeciesAvatar species={speciesFilter} size={38} showRarityRing />}
            title={speciesFilter.commonName}
            subtitle={`Seen at ${filtered} ${filtered === 1 ? 'site' : 'sites'}`}
            accessibilityLabel={`Showing where to see the ${speciesFilter.commonName}: ${filtered} sites. Clear`}
            onClear={() => setSpeciesFilter(null)}
          />
        ) : placeFilter ? (
          <FilterChip
            leading={<IconTile icon="map" tone="coral" />}
            title={placeFilter.name}
            subtitle={`${filtered} ${filtered === 1 ? 'dive site' : 'dive sites'} · ${placeFilter.detail}`}
            accessibilityLabel={`Showing the dive sites in ${placeFilter.name}: ${filtered} sites. Clear`}
            onClear={() => setPlaceFilterId(null)}
          />
        ) : null}
      </View>

      <View style={[styles.body, desktop && [styles.column, column, styles.split]]}>
        <View style={[styles.body, listWidth]}>
        {listView && Platform.OS !== 'web' ? (
          <SiteList sites={sites} highlightedSiteIds={highlightedSiteIds} onSelectSite={selectSite} reveal={focus} selectedSiteId={selectedSiteId} stamps={stamps} />
        ) : mapShown ? (
          // The chart, on a card of its own (radius lg). It stops short of the tab bar so the raised
          // "Log dive" button never covers it.
          <View style={[styles.column, styles.mapArea]}>
            <View style={[surface, styles.chart, { backgroundColor: theme.backgroundSelected }]}>
              {map}
              {card}
            </View>
          </View>
        ) : (
          map
        )}
        </View>

        {/* On a website the chosen site fills the pane beside the list. */}
        {desktop ? (
          <View style={styles.detailPane}>
            {selectedSite ? (
              <SitePanel site={selectedSite} topSpecies={selectedTopSpecies} myCounts={myCounts} onClose={closeCard} />
            ) : (
              <View style={[surface, styles.emptyPane]}>
                <EmptyState icon="pin" title="Choose a dive site" message={`Pick one of the ${sites.length.toLocaleString('en')} sites to see what lives there, and log a dive at it.`} />
              </View>
            )}
          </View>
        ) : null}

        {/* Over the list, the card floats above the raised "Log dive" button. */}
        {card && !mapShown ? (
          <View style={[styles.cardOverlay, { pointerEvents: 'box-none' }]}>
            <View style={[styles.column, { pointerEvents: 'box-none' }]}>
              {card}
            </View>
          </View>
        ) : null}
      </View>

      {searching ? (
        <View style={[styles.overlay, { top: barBottom + Space.s2, pointerEvents: 'box-none' }]}>
          <View style={[styles.column, column, { pointerEvents: 'box-none' }]}>
            <View style={listWidth}>
            <SearchPanel
              results={results}
              maxHeight={panelMaxHeight}
              onPickSite={pickSite}
              onPickPlace={pickPlace}
              onPickSpecies={pickSpecies}
              onTry={setQuery}
              onAddSite={(name) => {
                closeSearch();
                router.push({ pathname: '/add-site', params: { name } });
              }}
            />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A website's detail pane: the chosen site, what divers see there (its animals as cards) and what has been
 * logged there, and the ways to its page or to log a dive at it.
 */
function SitePanel({ site, topSpecies, myCounts, onClose }: { site: DiveSite; topSpecies: TopSpecies[]; myCounts: ReadonlyMap<string, number>; onClose: () => void }) {
  const theme = useTheme();
  const [inner, setInner] = useState(0);
  const notable = useMemo(() => site.notableSpecies.map((id) => CATALOG_BY_ID.get(id)).filter((sp): sp is Species => !!sp), [site]);
  const columns = Math.max(3, Math.min(6, Math.floor(inner / 130)));
  const cardWidth = cardWidthFor(inner, columns);
  return (
    <Card padded={false} style={styles.panel}>
      <ScrollView contentContainerStyle={styles.panelContent}>
        <View style={styles.cardHeader}>
          <IconTile icon="pin" />
          <View style={styles.cardTitles}>
            <Text numberOfLines={2} accessibilityRole="header" style={[TypeScale.title, { color: theme.text }]}>
              {site.name}
            </Text>
            <Text numberOfLines={1} style={[TypeScale.subhead, { color: theme.textSecondary }]}>
              {site.region}, {site.country}
            </Text>
          </View>
          <IconButton icon="close" on="bar" onPress={onClose} accessibilityLabel="Close" style={styles.close} />
        </View>
        {site.blurb ? <ThemedText type="body">{site.blurb}</ThemedText> : null}
        <View style={styles.cardButtons}>
          <Button title="Log a dive here" variant="log" size="md" icon="plus" onPress={() => router.push({ pathname: '/log/new', params: { siteId: site.id } })} accessibilityLabel={`Log a dive here, at ${site.name}`} />
          <Button title="Site details" variant="secondary" size="md" onPress={() => router.push(`/site/${site.id}`)} accessibilityLabel={`Details about ${site.name}`} />
        </View>
        {topSpecies.length > 0 ? (
          <Section title="Logged here">
            <View style={styles.chipsRow}>
              {topSpecies.map(({ species, mine, others }) => (
                <View key={species.id} accessible accessibilityLabel={`${species.commonName}, ${whose({ mine, others })}`} style={[styles.speciesChip, { backgroundColor: theme.backgroundSelected }]}>
                  <SpeciesAvatar species={species} size={28} />
                  <Text numberOfLines={1} style={[TypeScale.footnoteStrong, styles.chipName, { color: theme.text }]}>
                    {species.commonName}
                  </Text>
                  <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>{whose({ mine, others })}</Text>
                </View>
              ))}
            </View>
          </Section>
        ) : null}
        {notable.length > 0 ? (
          <Section title="What divers see here">
            <View style={styles.grid} onLayout={onGridLayout(setInner)}>
              {inner > 0 ? notable.map((sp) => <SpeciesCard key={sp.id} species={sp} width={cardWidth} count={myCounts.get(sp.id) ?? 0} onPress={() => router.push(`/species/${sp.id}`)} />) : null}
            </View>
          </Section>
        ) : null}
      </ScrollView>
    </Card>
  );
}

/** The site you tapped: where it is, what's been seen there, and the way to its page or to log here. */
function SiteCard({
  site,
  topSpecies,
  onClose,
  style,
}: {
  site: DiveSite;
  topSpecies: TopSpecies[];
  onClose: () => void;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  return (
    <Card level="raised" style={[styles.card, style]}>
      <View style={styles.cardHeader}>
        <IconTile icon="pin" />
        <View style={styles.cardTitles}>
          <Text numberOfLines={2} accessibilityRole="header" style={[TypeScale.headline, { color: theme.text }]}>
            {site.name}
          </Text>
          <Text numberOfLines={1} style={[TypeScale.footnote, { color: theme.textSecondary }]}>
            {site.region}, {site.country}
          </Text>
        </View>
        <IconButton icon="close" on="bar" onPress={onClose} accessibilityLabel="Close" style={styles.close} />
      </View>

      {topSpecies.length > 0 ? (
        <View style={styles.chipsRow}>
          {topSpecies.map(({ species, mine, others }) => (
            <View
              key={species.id}
              accessible
              accessibilityLabel={`${species.commonName}, ${whose({ mine, others })}`}
              style={[styles.speciesChip, { backgroundColor: theme.backgroundSelected }]}>
              <SpeciesAvatar species={species} size={28} />
              <Text numberOfLines={1} style={[TypeScale.footnoteStrong, styles.chipName, { color: theme.text }]}>
                {species.commonName}
              </Text>
              <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>{whose({ mine, others })}</Text>
            </View>
          ))}
        </View>
      ) : (
        <ThemedText type="callout" themeColor="textSecondary">
          No sightings here yet.
        </ThemedText>
      )}

      <View style={styles.cardButtons}>
        <Button
          title="Details"
          variant="secondary"
          size="md"
          onPress={() => router.push(`/site/${site.id}`)}
          accessibilityLabel={`Details about ${site.name}`}
          style={styles.detailsButton}
        />
        {/* Coral, as logging is everywhere else. */}
        <Button
          title="Log a dive here"
          variant="log"
          size="md"
          onPress={() => router.push({ pathname: '/log/new', params: { siteId: site.id } })}
          accessibilityLabel={`Log a dive here, at ${site.name}`}
          style={styles.logButton}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // One centred column on wide screens, as on the other tabs.
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Space.s4,
  },
  // Title, search and filter: 16 apart, as on every screen.
  header: {
    gap: Space.s4,
    paddingBottom: Space.s4,
  },
  // The list, and the pane beside it: each scrolls on its own, under the page's head.
  split: {
    flexDirection: 'row',
    gap: Space.s8,
    paddingBottom: Space.s8,
  },
  detailPane: {
    flex: 1,
  },
  emptyPane: {
    flex: 1,
    justifyContent: 'center',
  },
  panel: {
    flex: 1,
    overflow: 'hidden',
  },
  panelContent: {
    padding: Space.s6,
    gap: Space.s4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: CARD_GAP,
    rowGap: Space.s4,
  },
  showRow: {
    flexDirection: 'row',
    gap: Space.s2,
    marginVertical: -Space.s1,
  },
  addSite: {
    paddingHorizontal: Space.s4,
  },
  body: {
    flex: 1,
  },
  mapArea: {
    flex: 1,
    paddingBottom: TabBarOverhang + Space.s2,
  },
  chart: {
    flex: 1,
    overflow: 'hidden',
  },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  cardOnMap: {
    position: 'absolute',
    left: Space.s2,
    right: Space.s2,
    bottom: Space.s2,
  },
  cardOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: TabBarOverhang + Space.s2,
  },
  card: {
    gap: Space.s3,
    borderRadius: Radius.xl,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s3,
  },
  cardTitles: {
    flex: 1,
    gap: 2,
  },
  close: {
    marginRight: -Space.s2,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  speciesChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    borderRadius: Radius.pill,
    padding: 3,
    paddingRight: Space.s3,
  },
  chipName: {
    flexShrink: 1,
  },
  cardButtons: {
    flexDirection: 'row',
    gap: Space.s2,
  },
  detailsButton: {
    flex: 1,
    paddingHorizontal: Space.s3,
  },
  // Wider than "Details", so "Log a dive here" stays on one line on a phone.
  logButton: {
    flex: 1.6,
    paddingHorizontal: Space.s3,
  },
});
