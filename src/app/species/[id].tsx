import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Facts } from '@/components/journal/facts';
import { Plate } from '@/components/journal/plate';
import { Print } from '@/components/journal/print';
import { RecordStamp } from '@/components/journal/record-stamp';
import { ShareDiscoveryButton } from '@/components/share/share-buttons';
import { shortPhotoCredit } from '@/components/sightings/format';
import { openExternalUrl } from '@/components/sightings/open-external';
import { RaritySource } from '@/components/sightings/rarity-source';
import { SpeciesRecordsSection } from '@/components/sightings/species-records';
import { formatDate, SightingRow } from '@/components/sighting-row';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TitleText } from '@/components/ui/figures';
import { EmptyState } from '@/components/ui/notice';
import { List, ListRow } from '@/components/ui/list';
import { MoreMenu } from '@/components/ui/more-menu';
import { Columns } from '@/components/ui/grid';
import { Screen, Section } from '@/components/ui/screen';
import { Colors, Size, Space, TypeScale } from '@/constants/theme';
import { canonicalSiteId } from '@/data/sites';
import { useLayout } from '@/hooks/use-layout';
import { useSchemeName, useTheme } from '@/hooks/use-theme';
import { announce } from '@/lib/announce';
import { islandOf } from '@/lib/archipelago';
import { CATALOG, CATALOG_BY_ID } from '@/lib/catalog';
import { confirmAction } from '@/lib/confirm';
import { isMacroSpecies } from '@/lib/macro-life';
import { CATEGORY_LABEL, RARITY_LABEL, RARITY_TEXT } from '@/lib/rarity';
import { rarityObservedNote, realRarityEntry } from '@/lib/real-rarity';
import { useGoToSection } from '@/lib/sections';
import { useAllSites, useAppStore, useMyDives, useMyUserId, useSiteById } from '@/lib/store';
import { islandPresence, speciesMarineModel } from '@/lib/swimming';
import type { DiveSite, Sighting, Species } from '@/lib/types';

/**
 * A species' page in the field guide: its plate, what it is, and the diver's own record of it (each of
 * their sightings, and a way to delete the whole log, which takes the animal off their islands). Tapping
 * an animal on an island opens it.
 */
/**
 * The web build pre-renders a page for every species in the catalogue, so each one's HTML matches
 * what the app draws for it (one shared page for all would not, and React would redraw it).
 */
export function generateStaticParams(): { id: string }[] {
  return CATALOG.map((s) => ({ id: s.id }));
}

export default function SpeciesDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const scheme = useSchemeName();
  const { desktop } = useLayout();
  const sites = useAllSites();
  // Any site a sighting names: the list on offer has only the listed ones, not a hidden or retired one logged at before.
  const siteById = useSiteById();
  const sightings = useAppStore((s) => s.sightings);
  const myUserId = useMyUserId();
  const user = useAppStore((s) => s.user);
  const deleteSpeciesLog = useAppStore((s) => s.deleteSpeciesLog);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The plate's width, measured: a phone's to begin with (the static web render has no window).
  const [plateWidth, setPlateWidth] = useState(358);
  // Whether where the rarity comes from is on show.
  const [explained, setExplained] = useState(false);
  const dives = useMyDives();
  const goToSection = useGoToSection();

  const species = id ? CATALOG_BY_ID.get(id) : undefined;

  const speciesSightings = useMemo(
    () => sightings.filter((s) => s.speciesId === id),
    [sightings, id],
  );
  const mine = speciesSightings.filter((s) => s.userId === myUserId && !s.isDemo);

  /** Sites where this species has been seen, most sightings first; one logged at a hidden copy of a site counts at the site. */
  const seenAt = useMemo(() => {
    const bySite = new Map<string, { count: number; last: string }>();
    for (const s of speciesSightings) {
      const siteId = canonicalSiteId(s.siteId);
      const cur = bySite.get(siteId);
      if (cur) {
        cur.count++;
        if (s.sightedOn > cur.last) cur.last = s.sightedOn;
      } else {
        bySite.set(siteId, { count: 1, last: s.sightedOn });
      }
    }
    return [...bySite.entries()]
      .map(([siteId, stats]) => ({ site: siteById(siteId), ...stats }))
      .filter((x): x is { site: NonNullable<typeof x.site>; count: number; last: string } => !!x.site)
      .sort((a, b) => b.count - a.count);
  }, [speciesSightings, siteById]);
  // The sites the sightings name, for the share card to say where it was first seen.
  const sightingSites = useMemo(
    () => [...new Set(speciesSightings.map((s) => s.siteId))].map((siteId) => siteById(siteId)).filter((site): site is DiveSite => !!site),
    [speciesSightings, siteById],
  );

  if (!species) {
    return (
      <Screen kind="pushed">
        <EmptyState icon="fieldGuide" title="Species not found." />
      </Screen>
    );
  }

  const seen = mine.length > 0;
  const has3d = !!speciesMarineModel(species.id) || isMacroSpecies(species.id);
  const open3d = () => router.push({ pathname: '/inspect', params: { species: species.id } });
  // Where the tier comes from: the counts behind a real tier, or nothing when it is only ScubaGo's own estimate.
  const rarityEntry = realRarityEntry(species.id);
  const observedNote = rarityEntry ? rarityObservedNote(rarityEntry) : undefined;
  const newestFirst = [...mine].sort((a, b) => b.sightedOn.localeCompare(a.sightedOn) || b.createdAt.localeCompare(a.createdAt));
  const first = newestFirst[newestFirst.length - 1];
  const numberOf = (s: Sighting) => dives.find((d) => d.id === s.diveId)?.number;
  // "Dive 53, Richelieu Rock": the page of the log it was seen on, or only the place for one logged without a dive.
  const placeOf = (s: Sighting) => {
    const number = numberOf(s), site = siteById(s.siteId)?.name;
    return number ? `Dive ${number}${site ? `, ${site}` : ''}` : (site ?? 'A dive');
  };
  // The last thing the diver wrote about one.
  const noted = newestFirst.find((s) => s.notes?.trim());
  // It can be met in the water: it swims at one of the diver's islands.
  const inTheWater = seen && islandPresence(species) !== null;
  const meetIt = () => goToSection({ pathname: '/explore', params: { island: islandOf(species.id), follow: species.id } });

  const removeLog = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteSpeciesLog(species.id);
      announce(`${species.commonName} removed from your log`);
      setBusy(false);
      // Back to where the diver came from (an island, the field guide), where it has gone.
      if (router.canGoBack()) router.back();
    } catch (e: any) {
      const message = e.message ?? `Could not delete your ${species.commonName} log`;
      setError(message);
      announce(message);
      setBusy(false);
    }
  };
  const confirmRemoveLog = async () => {
    const n = mine.length;
    const ok = await confirmAction({
      title: `Delete your ${species.commonName} log?`,
      message: `${n === 1 ? `Your ${species.commonName} sighting` : `All ${n} of your ${species.commonName} sightings`} will be removed from your log, your collection and community feeds, and it will leave your island. Your dive pages stay. This can’t be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) await removeLog();
  };
  const logIt = () => router.push({ pathname: '/log/new', params: { speciesId: species.id } });

  const heroBlock = (
    // The plate (painted once the diver has seen one, a pencil sketch until then), stamped with the dive it was first seen on.
    <View onLayout={(e) => { const width = Math.floor(e.nativeEvent.layout.width); if (width > 0) setPlateWidth(width); }} style={styles.plate}>
      <Plate
        species={species}
        width={plateWidth}
        found={seen}
        onPress={has3d ? open3d : undefined}
        pressLabel={`See ${species.commonName.toLowerCase()} in 3D`}
        accessibilityLabel={seen ? CATEGORY_LABEL[species.category] : `${CATEGORY_LABEL[species.category]}, not seen yet`}
        stamp={seen ? <RecordStamp color={Colors.light.stamp} words={['First', 'record']} line={numberOf(first) ? `DIVE ${numberOf(first)}` : undefined} accessibilityLabel={`First record: ${placeOf(first)}, ${formatDate(first.sightedOn)}`} /> : undefined}
      />
    </View>
  );
  const storyBlock = (
    <>
          <View style={styles.names}>
            <TitleText accessibilityRole="header" style={[TypeScale.hero, { color: theme.text }]}>
              {species.commonName}
            </TitleText>
            <ThemedText>{species.blurb}</ThemedText>
          </View>

          <View>
            <Facts
              facts={[
                seen ? { label: 'Seen', value: mine.length, unit: mine.length === 1 ? 'time' : 'times' } : { label: 'Seen', value: 'Not yet' },
                { label: 'Family', value: CATEGORY_LABEL[species.category] },
                {
                  label: 'How rare?',
                  value: RARITY_LABEL[species.rarity],
                  color: RARITY_TEXT[scheme][species.rarity],
                  onPress: () => setExplained((open) => !open),
                  expanded: explained,
                  accessibilityHint: 'Shows where the rarity comes from',
                },
              ]}
            />
            {explained ? (
              <View style={styles.raritySource}>
                <RaritySource entry={rarityEntry} onOpenCredits={() => router.push('/credits')} />
              </View>
            ) : null}
          </View>

          {/* What the page is for comes first: the diver's own record and the way to add to it, or for an animal
              not seen yet the button to log it. The photo and the 3D view come after, so they never push it down. */}
          {seen ? (
            <>
              {noted ? (
                <View style={styles.noted}>
                  <ThemedText type="footnote" themeColor="textSecondary">{numberOf(noted) ? `Your note, dive ${numberOf(noted)}` : 'Your note'}</ThemedText>
                  <ThemedText type="note">{`“${noted.notes!.trim()}”`}</ThemedText>
                </View>
              ) : null}
              {/* Each of the diver's sightings opens its own page, to edit or delete just that one. */}
              <Section title="Your sightings">
                <List>
                  {newestFirst.map((s) => (
                    <SightingRow
                      key={s.id}
                      sighting={s}
                      species={species}
                      site={siteById(s.siteId)}
                      title={placeOf(s)}
                      pending={!!user && !s.synced}
                      quiet
                      onPress={() => router.push(`/sighting/${s.id}`)}
                    />
                  ))}
                </List>
              </Section>
              {inTheWater ? <Button title="See it on your island" icon="islet" onPress={meetIt} /> : null}
              <Button title="Log another sighting" variant={inTheWater ? 'secondary' : 'log'} icon="nib" onPress={logIt} />
            </>
          ) : (
            <Button title="I saw one! Log it" variant="log" icon="nib" onPress={logIt} />
          )}
    </>
  );
  const photoBlock = (
    <>
          {species.photoUrl ? (
            <View style={styles.photoBlock}>
              <Print lean={-0.8}>
                <PhotoPrint species={species} uri={species.photoUrl} />
              </Print>
              {species.photoAttribution && species.photoSource ? (
                // The credit opens the photo's page, where its licence is stated (as CC BY asks).
                <Pressable
                  onPress={() => void openExternalUrl(species.photoSource!)}
                  accessibilityRole="link"
                  accessibilityLabel={`Photo ${species.photoAttribution}`}
                  accessibilityHint="Opens the photo on iNaturalist"
                  style={styles.creditLink}>
                  <ThemedText type="footnote" themeColor="textSecondary">
                    Photo: {shortPhotoCredit(species.photoAttribution)} · iNaturalist ›
                  </ThemedText>
                </Pressable>
              ) : species.photoAttribution ? (
                <ThemedText type="footnote" themeColor="textSecondary" style={styles.credit}>
                  Photo: {shortPhotoCredit(species.photoAttribution)} · iNaturalist
                </ThemedText>
              ) : null}
            </View>
          ) : null}

          {has3d ? <Button title={`See ${species.commonName.toLowerCase()} in 3D`} variant="secondary" icon="eye" onPress={open3d} /> : null}
    </>
  );
  const whereBlock = (
    <>
          {/* Only where it says something new: for an animal the diver has seen, one site is the sighting row above. */}
          {seenAt.length >= (seen ? 2 : 1) ? (
            <Section title="Where it’s been seen">
              <List>
                {seenAt.map(({ site, count, last }) => (
                  <SiteRow key={site.id} site={site} count={count} last={last} />
                ))}
              </List>
            </Section>
          ) : null}

          {/* Public records saved on this phone: kept apart from the diver's own sightings above, and read from the cache only. */}
          <SpeciesRecordsSection species={species} sites={sites} />

          {error ? (
            <ThemedText type="subhead" themeColor="danger" accessibilityLiveRegion="polite" style={styles.center}>
              {error}
            </ThemedText>
          ) : null}
    </>
  );

  return (
    <Screen width={desktop ? 'page' : 'reading'}>
      {/* The title stays for the browser tab; the header shows only the back arrow, as the page names itself below. */}
      <Stack.Screen
        options={{
          title: species.commonName,
          headerTitle: '',
          headerRight: seen
            ? () => (
              <View style={styles.headerActions}>
                <ShareDiscoveryButton species={species} sightings={sightings} sites={sightingSites} ownerId={myUserId} observedNote={observedNote} variant="header" />
                <MoreMenu
                  accessibilityLabel={`More actions for ${species.commonName}`}
                  disabled={busy}
                  items={[{ label: `Delete my ${species.commonName} log`, icon: 'trash', destructive: true, onPress: () => void confirmRemoveLog() }]}
                />
              </View>
            )
            : undefined,
        }}
      />

      {/* On a website, two columns: the plate and the photo on the left, the diver's record and where it lives on the right. */}
      {desktop ? (
        <Columns start={<>{heroBlock}{photoBlock}</>} end={<>{storyBlock}{whereBlock}</>} />
      ) : (
        <>
          {heroBlock}
          {storyBlock}
          {photoBlock}
          {whereBlock}
        </>
      )}
    </Screen>
  );
}

/**
 * The photo of the animal. The photo comes from iNaturalist, so it can fail (offline, or taken
 * down): then a plain box says so, rather than leaving an empty card in the middle of the page.
 */
function PhotoPrint({ species, uri }: { species: Species; uri: string }) {
  const theme = useTheme();
  // Which address failed, so a page that is reused for another species starts afresh.
  const [failed, setFailed] = useState<string>();
  if (failed === uri) {
    return (
      <View
        accessible
        accessibilityLabel={`Photo of a ${species.commonName}: couldn’t be loaded`}
        style={[styles.photo, styles.photoMissing, { backgroundColor: theme.backgroundSelected }]}>
        <Icon name="image" size={Size.icon} color={theme.textSecondary} />
        <ThemedText type="callout" themeColor="textSecondary" style={styles.center}>
          The photo couldn’t be loaded.
        </ThemedText>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={styles.photo}
      contentFit="cover"
      accessibilityLabel={`Photo of a ${species.commonName}`}
      onError={() => setFailed(uri)}
    />
  );
}

/** A site this species has been seen at: how many times, and when last. */
function SiteRow({ site, count, last }: { site: DiveSite; count: number; last: string }) {
  const theme = useTheme();
  return (
    <ListRow
      leading="pin"
      title={site.name}
      subtitle={`${site.region}, ${site.country}`}
      accessibilityLabel={`${site.name}, ${site.region}, ${site.country}: seen ${count} ${count === 1 ? 'time' : 'times'}, last on ${formatDate(last)}`}
      trailing={
        <View style={styles.siteStats}>
          <Text style={[TypeScale.bodyStrong, { color: theme.text }]}>×{count}</Text>
          <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>last {formatDate(last)}</Text>
        </View>
      }
      onPress={() => router.push(`/site/${site.id}`)}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: Platform.OS === 'web' ? Space.s3 : 0,
  },
  // Room for the plate's lean and the stamp over its corner.
  plate: {
    marginTop: Space.s3,
    marginBottom: Space.s2,
  },
  names: {
    gap: Space.s2,
  },
  noted: {
    gap: 2,
  },
  raritySource: {
    paddingTop: Space.s3,
  },
  photoBlock: {
    gap: Space.s3,
    marginTop: Space.s3,
  },
  photo: {
    width: '100%',
    height: 220,
  },
  photoMissing: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.s2,
  },
  // The credit is a link: a 44 pt strip to tap, not just its line of text.
  creditLink: {
    minHeight: Size.hit,
    justifyContent: 'center',
    paddingHorizontal: Space.s1,
  },
  credit: {
    paddingHorizontal: Space.s1,
  },
  siteStats: {
    alignItems: 'flex-end',
  },
});
