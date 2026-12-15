import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { SpeciesArt } from '@/components/species-art';
import { mix } from '@/components/ui/color';
import { continuous } from '@/components/ui/surface';
import { Colors, Elevation, OnWater, Radius, Size, Space, TypeScale } from '@/constants/theme';
import { AREAS, HOME_ISLAND, isIsland, residentsOf, type AreaId, type IslandId } from '@/lib/archipelago';
import { CATALOG_BY_ID } from '@/lib/catalog';
import { isMacroSpecies } from '@/lib/macro-life';
import { RARITY_COLOR } from '@/lib/rarity';
import { eligibleSwimmers, startLineup, swimsInSchool, waitingOf, type Lineup } from '@/lib/swimming';
import type { DexEntry } from '@/lib/types';

/** An area whose species live at an island, and how many of them are still to find (its set in the field guide lists those same ones). */
export type GuideArea = { id: AreaId; name: string; color: string; toFind: number };
/**
 * Who lives at an island, as its guide shows them: on show now, waiting their turn, the reef's small creatures at home on it, how many that is
 * (`here`: every animal in the guide), and how many of the species that live at the island are still to find (`toFind`), area by area (`areas`,
 * those with any).
 */
export type IslandGuideData = { island: IslandId; onShow: DexEntry[]; waiting: DexEntry[]; onReef: DexEntry[]; illustrated: DexEntry[]; here: number; toFind: number; areas: GuideArea[] };

/**
 * An island's guide (pure, for the explorer and its tests): of the diver's species that live at `island` (`residents`, its own:
 * islandResidents), those on show in its lineup now (the scene's, or, before the scene has told it, the one a visit opens with: startLineup)
 * and the tuna the school shows; those that swim but wait their turn (waitingOf: those swimming off among them); the reef's small creatures
 * (macro-life.ts: drawn at home on the reef in the explorer, up close); and, of the species that live at the island, those not in the
 * collection yet (`found`: every species logged, wherever), for each area whose species live there (as islandOf has it: the island's own area,
 * and at Home's island the areas without an island of their own, the Open Ocean and Black Sand Bay), the catalog's residentsOf. Both counts are
 * of the species that live at the island; species with no model or reef perch open their illustrations instead.
 */
export function guideFor(island: IslandId, residents: DexEntry[], lineup: Lineup | undefined, found: ReadonlySet<string>): IslandGuideData {
  const now = lineup ?? startLineup(residents), byId = new Map(residents.map((r) => [r.species.id, r]));
  const school = residents.filter((r) => swimsInSchool(r.species.id));
  const onShow = [...now.shown.flatMap((s) => { const entry = byId.get(s.species.id); return entry ? [entry] : []; }), ...school];
  const waiting = waitingOf(now, eligibleSwimmers(residents));
  const onReef = residents.filter((r) => isMacroSpecies(r.species.id));
  const inWater = new Set([...onShow, ...waiting, ...onReef].map((r) => r.species.id));
  const illustrated = residents.filter((r) => !inWater.has(r.species.id));
  const areas = AREAS.filter((area) => (isIsland(area.id) ? area.id : HOME_ISLAND) === island)
    .map((area) => ({ id: area.id, name: area.name, color: area.color, toFind: residentsOf(area.id).filter((id) => CATALOG_BY_ID.has(id) && !found.has(id)).length }))
    .filter((area) => area.toFind > 0);
  return { island, onShow, waiting, onReef, illustrated, here: residents.length, toFind: areas.reduce((sum, area) => sum + area.toFind, 0), areas };
}

/** The chip's one line: "9 logged · 4 to find" ("all found" once there are none). */
export const guideLine = (data: Pick<IslandGuideData, 'here' | 'toFind'>) => `${data.here} logged · ${data.toFind > 0 ? `${data.toFind} to find` : 'all found'}`;

/** The one-line chip for the island in view, under its name: it opens the guide. */
export function IslandGuideChip({ data, open, onPress, style }: { data: IslandGuideData; open: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={4}
    accessibilityLabel={`${data.here} ${data.here === 1 ? 'animal' : 'animals'} logged, ${data.toFind > 0 ? `${data.toFind} still to find` : 'every one found'}. Island guide`}
    onPress={onPress} style={({ pressed }) => [styles.chipHit, style, { opacity: pressed ? .7 : 1 }]}>
    <View style={styles.chip}>
      <Text numberOfLines={1} style={styles.chipText}>{guideLine(data)}</Text>
      <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} color={OnWater.inkSoft} weight="bold" />
    </View>
  </Pressable>;
}

/**
 * The island guide: everyone who lives at the island in view, as pictures with their names, in rows (swimming now: tap to follow; waiting their
 * turn: tap to call one in, and it swims in to be followed; on the reef, the small creatures: tap to be taken to one, up close), and the areas
 * whose species live there with how many of each are still to find, each opening that area's set in the field guide (the same ones). A screen
 * reader reaches every animal on the island through it, one button each. `onFollow` meets an animal on show or on the reef.
 */
export function IslandGuide({ data, onFollow, onCallIn, onFind, onSpecies, style }: {
  data: IslandGuideData; onFollow: (speciesId: string) => void; onCallIn: (speciesId: string) => void; onFind: (area: AreaId) => void; onSpecies: (id: string) => void; style?: StyleProp<ViewStyle>;
}) {
  // (rows that scroll sideways, in a sheet that scrolls down when a short screen leaves it less room than it needs: `style`'s maxHeight)
  return <View style={[styles.sheet, style]} testID="island-guide"><ScrollView style={styles.scroll} contentContainerStyle={styles.sheetRows} showsVerticalScrollIndicator={false}>
    {data.onShow.length > 0 && <Row title="Swimming now">
      {data.onShow.map((entry) => <Animal key={entry.species.id} entry={entry} label={`${entry.species.commonName}, swimming now. Follow it`} onPress={() => onFollow(entry.species.id)} />)}
    </Row>}
    {data.waiting.length > 0 && <Row title="Waiting their turn">
      {data.waiting.map((entry) => <Animal key={entry.species.id} entry={entry} label={`${entry.species.commonName}, waiting its turn. Call it in`} onPress={() => onCallIn(entry.species.id)} />)}
    </Row>}
    {data.onReef.length > 0 && <Row title="On the reef">
      {data.onReef.map((entry) => <Animal key={entry.species.id} entry={entry} label={`${entry.species.commonName}, on the reef. Zoom in on it`} onPress={() => onFollow(entry.species.id)} />)}
    </Row>}
    {data.illustrated.length > 0 && <Row title="In the field guide">
      {data.illustrated.map((entry) => <Animal key={entry.species.id} entry={entry} label={`${entry.species.commonName}. Open species page`} onPress={() => onSpecies(entry.species.id)} />)}
    </Row>}
    {data.areas.length > 0 && <Row title="Still to find">
      {data.areas.map((area) => <Pressable key={area.id} accessibilityRole="link" accessibilityLabel={`${area.toFind} still to find in the ${area.name}. Open them in the field guide`}
        onPress={() => onFind(area.id)} hitSlop={2} style={({ pressed }) => [styles.find, { opacity: pressed ? .7 : 1 }]}>
        <View style={[styles.dot, { backgroundColor: area.color }]} />
        <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.findText}>{area.name}</Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.findCount}>{area.toFind}</Text>
        <Icon name="chevronRight" size={14} color={OnWater.inkSoft} weight="bold" />
      </Pressable>)}
    </Row>}
  </ScrollView></View>;
}

/** One row of the guide: a quiet label, and its animals (or areas) in a line that scrolls sideways. */
function Row({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.row}>
    <Text style={styles.rowTitle} accessibilityRole="header">{title}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.animals}>{children}</ScrollView>
  </View>;
}

/** An animal in the guide: its drawing on a tile tinted with its rarity, and its name. */
function Animal({ entry, label, onPress }: { entry: DexEntry; label: string; onPress: () => void }) {
  const tile = mix(Colors.light.backgroundElement, RARITY_COLOR[entry.species.rarity], .14);
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.animal, { opacity: pressed ? .7 : 1 }]}>
    <View style={[styles.tile, { backgroundColor: tile }]}><SpeciesArt species={entry.species} width={TILE - Space.s2} paper={tile} /></View>
    <Text numberOfLines={2} maxFontSizeMultiplier={1.3} style={styles.animalName}>{entry.species.commonName}</Text>
  </Pressable>;
}

/** An animal's tile across (points). */
const TILE = 72;

const styles = StyleSheet.create({
  chipHit: { minHeight: Size.hit, justifyContent: 'center', alignSelf: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: Space.s1, minHeight: Size.tag + Space.s2, paddingHorizontal: Space.s3,
    borderRadius: Radius.pill, backgroundColor: OnWater.panel, boxShadow: Elevation.light.card,
  },
  chipText: { ...TypeScale.footnoteStrong, color: OnWater.ink },
  sheet: { borderRadius: Radius.lg, ...continuous, backgroundColor: OnWater.panel, boxShadow: Elevation.light.raised, overflow: 'hidden' },
  scroll: { flexGrow: 0 },
  sheetRows: { gap: Space.s3, paddingVertical: Space.s3 },
  row: { gap: Space.s2 },
  rowTitle: { ...TypeScale.footnoteStrong, color: OnWater.inkSoft, paddingHorizontal: Space.s4 },
  animals: { gap: Space.s2, paddingHorizontal: Space.s4 },
  animal: { width: TILE, minHeight: Size.hit, gap: Space.s1 },
  tile: { width: TILE, height: Size.hit + Space.s1, borderRadius: Radius.sm, ...continuous, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // (two lines kept, so a row's pictures line up whatever their names)
  animalName: { ...TypeScale.footnote, color: OnWater.ink, minHeight: 2 * TypeScale.footnote.lineHeight },
  // An area still to find: its dot, its name and how many, a link (44 tall, a soft pill on the panel).
  find: {
    flexDirection: 'row', alignItems: 'center', gap: Space.s2, minHeight: Size.hit, paddingLeft: Space.s3, paddingRight: Space.s2,
    borderRadius: Radius.pill, backgroundColor: Colors.light.lagoonSoft,
  },
  dot: { width: Space.s2, height: Space.s2, borderRadius: Radius.pill },
  findText: { ...TypeScale.footnoteStrong, color: OnWater.ink, flexShrink: 1 },
  findCount: { ...TypeScale.footnoteStrong, color: OnWater.inkSoft },
});
