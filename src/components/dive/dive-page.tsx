import { Stack, router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';

import { FactRow } from '@/components/dive/fact-row';
import { Bookplate, CentreStamp } from '@/components/dive/marks';
import { SignatureView } from '@/components/dive/signature';
import { Icon } from '@/components/icon';
import { DepthSketch } from '@/components/journal/depth-sketch';
import { Facts, type Fact } from '@/components/journal/facts';
import { ShareDiveButton } from '@/components/share/share-buttons';
import { formatEntryDate } from '@/components/sighting-row';
import { CARD_GAP, onGridLayout, SpeciesCard, useCardGrid } from '@/components/species-card';
import { SyncLine, useSyncLineShown } from '@/components/sync-line';
import { TitleText } from '@/components/ui/figures';
import { IconButton } from '@/components/ui/icon-button';
import { List, ListRow } from '@/components/ui/list';
import { MoreMenu } from '@/components/ui/more-menu';
import { Section } from '@/components/ui/screen';
import { Size, Space, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { announce } from '@/lib/announce';
import { speciesForSighting, UNLISTED_ID } from '@/lib/catalog';
import { confirmAction } from '@/lib/confirm';
import { SIGNER_ROLE_LABEL } from '@/lib/dive-signature-api';
import {
  airConsumption,
  airUsed,
  CURRENTS,
  ENTRIES,
  formatDepth,
  formatDiveNumber,
  GASES,
  KINDS,
  labelOf,
  milestoneAt,
  SUITS,
  SURFACES,
  TANK_MATERIALS,
  timeOut,
} from '@/lib/dives';
import { RARITY_LABEL } from '@/lib/rarity';
import { localIsoDate } from '@/lib/sighting-edit';
import { useAppStore, useMyUserId, useSiteById } from '@/lib/store';
import type { Dive, DiveSignature, Sighting, Species } from '@/lib/types';

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/**
 * A page of the diver's logbook: its number and site, the day and times, what they measured, the
 * conditions and gear, their notes, the animals they saw, and the signatures and stamp on it. The
 * same page is a leaf of the Logbook's book and the screen a link to a dive opens.
 *
 * Edit and Share are where they are in reach from the top of a long page: in the header of the screen
 * (`actionsIn="header"`), or at the head of the page itself in the book, which has no header bar.
 */
export function DivePage({
  dive,
  actionsIn = 'header',
  pageLabel,
  turn,
  footer,
  onDeleting,
  onDeleted,
}: {
  dive: Dive;
  actionsIn?: 'header' | 'page';
  /** "Page 6 of 6": said first when a screen reader reaches the head of the page (the book). */
  pageLabel?: string;
  /** Turning to the page before or after from the head, with a screen reader's actions (the book). */
  turn?: { previous?: () => void; next?: () => void };
  /** Under the colophon, above Delete page (the screen's previous and next buttons). */
  footer?: ReactNode;
  /** A delete has begun (true) or failed (false): the screen keeps the page in view while it closes. */
  onDeleting?: (deleting: boolean) => void;
  /** After the page is deleted (the screen closes; the book stays open). */
  onDeleted?: () => void;
}) {
  const theme = useTheme();
  const siteById = useSiteById();
  const myUserId = useMyUserId();
  const allSightings = useAppStore((s) => s.sightings);
  const user = useAppStore((s) => s.user);
  // Whether the sync line has anything to say (signed out, it says nothing: the Logbook's banner does).
  const syncShown = useSyncLineShown();
  const deleteDive = useAppStore((s) => s.deleteDive);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [inner, setInner] = useState(326);
  const { cardWidth } = useCardGrid(inner);
  const live = useMemo(
    () => allSightings.filter((s) => s.diveId === dive.id && s.userId === myUserId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [allSightings, dive.id, myUserId],
  );
  // While the page is deleted it goes on showing its animals (the store drops them with the page before the
  // screen has closed), rather than "Nothing logged on this dive yet" on its way out.
  const [kept, setKept] = useState<Sighting[] | null>(null);
  const onPage = kept ?? live;

  const site = siteById(dive.siteId);
  const siteName = site?.name ?? 'Unknown site';
  // When it was written, said only where it adds something: a page written on the day of the dive and never edited says nothing.
  const colophon = [
    !dive.fromSightings && localIsoDate(new Date(dive.createdAt)) !== dive.divedOn ? `Written ${formatTimestamp(dive.createdAt)}` : null,
    dive.updatedAt ? `edited ${formatTimestamp(dive.updatedAt)}` : null,
  ]
    .filter((part): part is string => !!part)
    .join(' · ')
    .replace(/^./, (c) => c.toUpperCase());
  const milestone = milestoneAt(dive.number);
  const out = timeOut(dive);
  const times = dive.timeIn ? `${dive.timeIn}${out ? `–${out}` : ''}` : null;
  // The animals the diver had never logged before this page.
  const firsts = useMemo(() => {
    const first = new Map<string, Sighting>();
    for (const s of allSightings) {
      if (s.userId !== myUserId || s.speciesId === UNLISTED_ID) continue;
      const had = first.get(s.speciesId);
      if (!had || s.sightedOn < had.sightedOn || (s.sightedOn === had.sightedOn && s.createdAt < had.createdAt)) first.set(s.speciesId, s);
    }
    return new Set([...first.values()].map((s) => s.id));
  }, [allSightings, myUserId]);
  const measures = ([
    dive.maxDepthM !== undefined ? { label: 'Max depth', value: trim(dive.maxDepthM), unit: 'm', accessibilityLabel: `Maximum depth ${formatDepth(dive.maxDepthM)}` } : null,
    dive.bottomTimeMin !== undefined ? { label: 'Time', value: String(dive.bottomTimeMin), unit: 'min', accessibilityLabel: `Bottom time ${dive.bottomTimeMin} minutes` } : null,
    dive.waterTempC !== undefined ? { label: 'Water', value: trim(dive.waterTempC), unit: '°C', accessibilityLabel: `Water ${trim(dive.waterTempC)}°C` } : null,
    dive.visibilityM !== undefined ? { label: 'Visibility', value: trim(dive.visibilityM), unit: 'm', accessibilityLabel: `Visibility ${formatDepth(dive.visibilityM)}` } : null,
  ] as (Fact | null)[]).filter((x): x is Fact => !!x);
  const used = airUsed(dive);
  const sac = airConsumption(dive);
  const details: { label: string; value: string }[] = [
    dive.avgDepthM !== undefined ? { label: 'Average depth', value: formatDepth(dive.avgDepthM) } : null,
    dive.airTempC !== undefined ? { label: 'Air temperature', value: `${trim(dive.airTempC)}°C` } : null,
    dive.current || dive.surface ? { label: 'Conditions', value: [dive.current ? `${labelOf(CURRENTS, dive.current)} current` : null, dive.surface ? `${labelOf(SURFACES, dive.surface)} surface` : null].filter(Boolean).join(', ') } : null,
    dive.entry ? { label: 'Entry', value: labelOf(ENTRIES, dive.entry)! } : null,
    dive.kinds?.length ? { label: 'Kind of dive', value: dive.kinds.map((k) => labelOf(KINDS, k)).join(', ') } : null,
    dive.gas ? { label: 'Gas', value: `${labelOf(GASES, dive.gas)}${dive.o2Percent ? ` ${dive.o2Percent}%` : ''}` } : null,
    dive.tankL !== undefined || dive.tankMaterial
      ? { label: 'Tank', value: [dive.tankL !== undefined ? `${trim(dive.tankL)} litres` : null, dive.tankMaterial ? labelOf(TANK_MATERIALS, dive.tankMaterial)!.toLowerCase() : null].filter(Boolean).join(', ') }
      : null,
    dive.pressureStartBar !== undefined || dive.pressureEndBar !== undefined
      ? {
          label: 'Air',
          value: [
            `${dive.pressureStartBar ?? '–'} → ${dive.pressureEndBar ?? '–'} bar`,
            used !== undefined ? `${used} bar used` : null,
            sac !== undefined ? `${sac} L/min at the surface` : null,
          ].filter(Boolean).join(' · '),
        }
      : null,
    dive.weightKg !== undefined ? { label: 'Weight', value: `${trim(dive.weightKg)} kg` } : null,
    dive.suit ? { label: 'Suit', value: labelOf(SUITS, dive.suit)! } : null,
  ].filter((x): x is { label: string; value: string } => !!x);

  const signatures: (DiveSignature & { here: boolean })[] = [
    ...(dive.signature ? [{ ...dive.signature, here: true }] : []),
    ...(dive.remoteSignatures ?? []).map((s) => ({ ...s, here: false })),
  ];

  const remove = async () => {
    const ok = await confirmAction({
      title: `Delete ${formatDiveNumber(dive.number)}?`,
      message:
        onPage.length > 0
          ? `The page and the ${onPage.length === 1 ? 'sighting' : `${onPage.length} sightings`} on it will be removed from your log, your collection and community feeds. This can’t be undone.`
          : 'The page will be removed from your log. This can’t be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    setKept(live);
    onDeleting?.(true);
    try {
      await deleteDive(dive.id);
      onDeleted?.();
    } catch (e: any) {
      const message = e.message ?? 'Could not delete this page';
      setKept(null);
      onDeleting?.(false);
      setError(message);
      announce(message);
      setBusy(false);
    }
  };

  const edit = () => !busy && router.push({ pathname: '/dive/edit', params: { id: dive.id } });
  const actions = (
    <>
      <ShareDiveButton variant="header" dive={dive} site={site} sightings={allSightings} />
      <IconButton icon="edit" accessibilityLabel="Edit page" onPress={edit} disabled={busy} />
      <MoreMenu
        accessibilityLabel="More actions for this page"
        disabled={busy}
        items={[{ label: 'Delete page', icon: 'trash', destructive: true, onPress: () => void remove() }]}
      />
    </>
  );
  // A screen reader turns the book's pages from the head of a page, as well as with the page count at the top.
  const turnActions = [turn?.previous ? { name: 'previous', label: 'Previous page' } : null, turn?.next ? { name: 'next', label: 'Next page' } : null].filter(
    (a): a is { name: string; label: string } => !!a,
  );
  const onTurnAction = (e: AccessibilityActionEvent) => (e.nativeEvent.actionName === 'next' ? turn?.next?.() : turn?.previous?.());

  return (
    <>
      {actionsIn === 'header' ? (
        <Stack.Screen options={{ title: `Dive ${dive.number}`, headerTitle: '', headerRight: () => <View style={styles.headerActions}>{actions}</View> }} />
      ) : null}

      {/* The head of the page: the dive's number, where it was and when. */}
      <View style={styles.head}>
        <View style={styles.headRow}>
          <View
            style={styles.flex}
            accessible
            accessibilityRole="header"
            accessibilityLabel={`${pageLabel ? `${pageLabel}, ` : ''}Dive ${dive.number}, ${siteName}, ${formatEntryDate(dive.divedOn)}${times ? `, ${times}` : ''}`}
            accessibilityActions={turnActions.length ? turnActions : undefined}
            onAccessibilityAction={turnActions.length ? onTurnAction : undefined}>
            <TitleText numberOfLines={1} adjustsFontSizeToFit style={[TypeScale.display, { color: theme.text }]}>
              {`Dive ${dive.number.toLocaleString('en')}`}
            </TitleText>
          </View>
          {/* In the book there is no header bar, so Share, Edit and More stand at the page's own corner. */}
          {actionsIn === 'page' ? <View style={styles.pageActions}>{actions}</View> : null}
        </View>
        {site ? (
          <Pressable
            onPress={() => router.push(`/site/${site.id}`)}
            accessibilityRole="link"
            accessibilityLabel={`${siteName}, ${site.region}, ${site.country}`}
            style={({ pressed }) => [styles.siteLink, pressed && styles.pressed]}>
            <Text style={[TypeScale.headline, styles.shrink, { color: theme.tint }]}>{siteName}</Text>
            <Icon name="chevronRight" size={16} color={theme.tint} weight="bold" />
          </Pressable>
        ) : (
          <Text style={[TypeScale.headline, { color: theme.textSecondary }]}>{siteName}</Text>
        )}
        <Text style={[TypeScale.callout, { color: theme.textSecondary }]}>
          {formatEntryDate(dive.divedOn)}
          {times ? `, ${times}` : ''}
        </Text>
      </View>

      {milestone ? <Bookplate at={milestone} siteName={siteName} /> : null}

      {measures.length > 0 ? (
        <Facts facts={measures} />
      ) : (
        <Pressable onPress={edit} accessibilityRole="link" accessibilityLabel="Add depth and time" style={styles.addLink}>
          <Icon name="plus" size={16} color={theme.tint} />
          <Text style={[TypeScale.subheadStrong, { color: theme.tint }]}>Add depth and time</Text>
        </Pressable>
      )}

      {dive.maxDepthM ? <DepthSketch maxDepthM={dive.maxDepthM} avgDepthM={dive.avgDepthM} minutes={dive.bottomTimeMin} /> : null}

      {dive.notes ? <Text style={[TypeScale.note, { color: theme.text }]}>{dive.notes}</Text> : null}

      <Section title="Seen on this dive">
        {onPage.length > 0 ? (
          <View style={styles.plates} onLayout={onGridLayout(setInner)}>
            {onPage.map((s) => {
              const species = speciesForSighting(s);
              if (!species) return null;
              const first = firsts.has(s.id);
              const waiting = !!user && !s.synced;
              return (
                <SpeciesCard
                  key={s.id}
                  species={species}
                  width={cardWidth}
                  count={1}
                  mark={first ? 'first' : undefined}
                  photo={!!s.photoUri}
                  note={waiting ? { text: 'Waiting to sync', color: theme.textSecondary } : undefined}
                  accessibilityLabel={[species.commonName, first ? 'the first time you logged it' : null, aboutAnimal(s, species), s.photoUri ? 'with photo' : null, waiting ? 'waiting to sync' : null].filter(Boolean).join(', ')}
                  onPress={() => router.push(`/sighting/${s.id}`)}
                />
              );
            })}
          </View>
        ) : (
          <Text style={[TypeScale.subhead, { color: theme.textSecondary }]}>Nothing logged on this dive yet.</Text>
        )}
        <Pressable
          onPress={() => router.push({ pathname: '/log/new', params: { dive: dive.id } })}
          accessibilityRole="link"
          accessibilityLabel="Add an animal"
          style={({ pressed }) => [styles.addLink, pressed && styles.pressed]}>
          <Icon name="plus" size={16} color={theme.tint} weight="bold" />
          <Text style={[TypeScale.subheadStrong, { color: theme.tint }]}>Add an animal</Text>
        </Pressable>
      </Section>

      {details.length > 0 || dive.rating ? (
        <List>
          <ListRow
            title="Conditions and gear"
            expanded={open}
            onPress={() => setOpen(!open)}
            trailing={<Icon name="chevronDown" size={16} color={theme.textTertiary} weight="bold" style={open ? styles.flip : undefined} />}
          />
          {open ? (
            <View style={styles.details}>
              {details.map((d, i) => (
                <FactRow key={`${d.label}-${i}`} label={d.label}>
                  {d.value}
                </FactRow>
              ))}
              {dive.rating ? (
                <FactRow label="Rating" accessibilityLabel={`Rating: ${dive.rating} of 5 stars`}>
                  <View style={styles.stars}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Icon key={n} name="star" size={18} color={n <= dive.rating! ? theme.text : theme.textTertiary} wash={n <= dive.rating! ? theme.fresh : 'transparent'} washOpacity={n <= dive.rating! ? 1 : 0} weight={n <= dive.rating! ? 'duotone' : 'regular'} />
                    ))}
                  </View>
                </FactRow>
              ) : null}
            </View>
          ) : null}
        </List>
      ) : null}

      {/* The foot of the page: who was there, and the dive centre's stamp, side by side as on paper. */}
      <View style={styles.foot}>
        <View style={styles.signed}>
          <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>{dive.buddyName ? `Buddy, ${dive.buddyName}` : 'Buddy'}</Text>
          {signatures.map((s) => (
            <View key={`${s.name}-${s.at}`}>
              <SignatureView svg={s.svg} height={56} />
              <View style={[styles.signLine, { borderTopColor: theme.textTertiary }]}>
                <Text style={[TypeScale.subheadStrong, { color: theme.text }]}>{s.name}</Text>
                <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>
                  {s.role ? `${SIGNER_ROLE_LABEL[s.role]} · ` : ''}
                  {s.here ? 'on your phone' : 'from their own account'} · {formatTimestamp(s.at)}
                </Text>
              </View>
            </View>
          ))}
          <Pressable
            onPress={() => router.push({ pathname: '/dive/sign', params: { id: dive.id } })}
            accessibilityRole="link"
            accessibilityLabel={signatures.length ? 'Add a signature' : 'Ask your buddy to sign this page'}
            style={({ pressed }) => [styles.addLink, pressed && styles.pressed]}>
            <Icon name="signature" size={18} color={theme.tint} />
            <Text style={[TypeScale.subheadStrong, { color: theme.tint }]}>{signatures.length ? 'Add a signature' : 'Ask for a signature'}</Text>
          </Pressable>
        </View>
        {/* The stamp says "not verified" on its face and in its label. */}
        {dive.centreName ? <CentreStamp name={dive.centreName} divedOn={dive.divedOn} number={dive.number} /> : null}
      </View>

      {colophon || syncShown ? (
        <View style={styles.colophon}>
          {colophon ? <Text style={[TypeScale.footnote, { color: theme.textSecondary }]}>{colophon}</Text> : null}
          <SyncLine item={dive} />
        </View>
      ) : null}

      {footer}

      {error ? (
        <Text accessibilityLiveRegion="polite" style={[TypeScale.subhead, styles.center, { color: theme.danger }]}>
          {error}
        </Text>
      ) : null}
    </>
  );
}

/** "28" or "28.5". */
const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/**
 * What a row of "What you saw" says under the animal's name: how rare it is and what was written
 * about it. (Every row on this page is at the page's site, on its day, so those aren't said again.)
 * An animal outside the catalogue has no rarity: its notes, or nothing.
 */
function aboutAnimal(sighting: Sighting, species: Species): string {
  const rarity = species.id === UNLISTED_ID ? null : RARITY_LABEL[species.rarity];
  return [rarity, sighting.notes?.trim()].filter(Boolean).join(' · ');
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  // The web's header has no margin at its right end (a phone's has its own).
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Space.s2, paddingRight: Platform.OS === 'web' ? Space.s4 : 0 },
  head: { gap: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  pageActions: { flexDirection: 'row', alignItems: 'center' },
  // A line of its own, 44 to hit without pushing the title and the date apart.
  siteLink: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: Size.hit, marginVertical: -Space.s2, flexDirection: 'row', alignItems: 'center', gap: Space.s1 },
  addLink: { alignSelf: 'flex-start', minHeight: Size.hit, flexDirection: 'row', alignItems: 'center', gap: Space.s2 },
  pressed: { opacity: 0.6 },
  plates: { flexDirection: 'row', flexWrap: 'wrap', columnGap: CARD_GAP, rowGap: Space.s3 },
  flip: { transform: [{ rotate: '180deg' }] },
  details: { paddingBottom: Space.s2 },
  stars: { flexDirection: 'row', gap: 2 },
  // The signature on the left, the stamp on the right; one under the other where there isn't room for both.
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: Space.s4, marginTop: Space.s2 },
  signed: { flexGrow: 1, flexBasis: 150, gap: Space.s2 },
  signLine: { borderTopWidth: 1, paddingTop: Space.s1 },
  colophon: { gap: Space.s1 },
});
