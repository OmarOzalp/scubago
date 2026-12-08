import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { SpeciesArt } from '@/components/species-art';
import { mix } from '@/components/ui/color';
import { continuous } from '@/components/ui/surface';
import { Colors, Elevation, OnWater, Radius, Size, Space, TypeScale } from '@/constants/theme';
import { residentsOf, type IslandId } from '@/lib/archipelago';
import { CATALOG_BY_ID } from '@/lib/catalog';
import { RARITY_COLOR } from '@/lib/rarity';
import { eligibleSwimmers, startLineup, swimsInSchool, waitingOf, type Lineup } from '@/lib/swimming';
import type { DexEntry } from '@/lib/types';

/** Who lives at an island, as its guide shows them: on show now, waiting their turn, how many that is, and how many of its kind are still to find. */
export type IslandGuideData = { island: IslandId; onShow: DexEntry[]; waiting: DexEntry[]; here: number; toFind: number };

/**
 * An island's guide (pure, for the explorer and its tests): of the diver's species that live at `island` (`residents`, its own:
 * islandResidents), those on show in its lineup now (the scene's, or, before the scene has told it, the one a visit opens with: startLineup)
 * and the tuna the school shows; those that swim but wait their turn (waitingOf: those swimming off among them); and how many of the species
 * that live in its area (residentsOf, those the catalog has) are not in the collection yet (`found`: every species logged, wherever).
 */
export function guideFor(island: IslandId, residents: DexEntry[], lineup: Lineup | undefined, found: ReadonlySet<string>): IslandGuideData {
  const now = lineup ?? startLineup(residents), byId = new Map(residents.map((r) => [r.species.id, r]));
  const school = residents.filter((r) => swimsInSchool(r.species.id));
  const onShow = [...now.shown.flatMap((s) => { const entry = byId.get(s.species.id); return entry ? [entry] : []; }), ...school];
  const waiting = waitingOf(now, eligibleSwimmers(residents));
  const toFind = residentsOf(island).filter((id) => CATALOG_BY_ID.has(id) && !found.has(id)).length;
  return { island, onShow, waiting, here: onShow.length + waiting.length, toFind };
}

/** The chip's one line: "9 here · 4 to find" ("all found" once there are none). */
export const guideLine = (data: Pick<IslandGuideData, 'here' | 'toFind'>) => `${data.here} here · ${data.toFind > 0 ? `${data.toFind} to find` : 'all found'}`;

/** The one-line chip for the island in view, under its name: it opens the guide. */
export function IslandGuideChip({ data, open, onPress, style }: { data: IslandGuideData; open: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={4}
    accessibilityLabel={`${data.here} ${data.here === 1 ? 'animal' : 'animals'} here, ${data.toFind > 0 ? `${data.toFind} still to find` : 'every one found'}. Island guide`}
    onPress={onPress} style={({ pressed }) => [styles.chipHit, style, { opacity: pressed ? .7 : 1 }]}>
    <View style={styles.chip}>
      <Text numberOfLines={1} style={styles.chipText}>{guideLine(data)}</Text>
      <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} color={OnWater.inkSoft} weight="bold" />
    </View>
  </Pressable>;
}

/**
 * The island guide: everyone who lives at the island in view, as pictures with their names, in two rows (swimming now: tap to follow; waiting
 * their turn: tap to call one in, and it swims in to be followed), and how many are still to find, which opens that area's set in the field
 * guide. A screen reader reaches every animal on the island through it, one button each.
 */
export function IslandGuide({ data, onFollow, onCallIn, onFind, style }: {
  data: IslandGuideData; onFollow: (speciesId: string) => void; onCallIn: (speciesId: string) => void; onFind: () => void; style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.sheet, style]} testID="island-guide">
    {data.onShow.length > 0 && <Row title="Swimming now">
      {data.onShow.map((entry) => <Animal key={entry.species.id} entry={entry} label={`${entry.species.commonName}, swimming now. Follow it`} onPress={() => onFollow(entry.species.id)} />)}
    </Row>}
    {data.waiting.length > 0 && <Row title="Waiting their turn">
      {data.waiting.map((entry) => <Animal key={entry.species.id} entry={entry} label={`${entry.species.commonName}, waiting its turn. Call it in`} onPress={() => onCallIn(entry.species.id)} />)}
    </Row>}
    {data.toFind > 0 && <Pressable accessibilityRole="link" accessibilityLabel={`${data.toFind} still to find here. Open them in the field guide`} onPress={onFind}
      style={({ pressed }) => [styles.find, { opacity: pressed ? .7 : 1 }]}>
      <Text style={styles.findText}>+{data.toFind} still to find here</Text>
      <Icon name="chevronRight" size={14} color={OnWater.ink} weight="bold" />
    </Pressable>}
  </View>;
}

/** One row of the guide: a quiet label, and its animals in a line that scrolls sideways. */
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
  sheet: {
    gap: Space.s3, paddingVertical: Space.s3, borderRadius: Radius.lg, ...continuous,
    backgroundColor: OnWater.panel, boxShadow: Elevation.light.raised,
  },
  row: { gap: Space.s2 },
  rowTitle: { ...TypeScale.footnoteStrong, color: OnWater.inkSoft, paddingHorizontal: Space.s4 },
  animals: { gap: Space.s2, paddingHorizontal: Space.s4 },
  animal: { width: TILE, minHeight: Size.hit, gap: Space.s1 },
  tile: { width: TILE, height: Size.hit + Space.s1, borderRadius: Radius.sm, ...continuous, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // (two lines kept, so a row's pictures line up whatever their names)
  animalName: { ...TypeScale.footnote, color: OnWater.ink, minHeight: 2 * TypeScale.footnote.lineHeight },
  find: { flexDirection: 'row', alignItems: 'center', gap: Space.s1, minHeight: Size.hit, alignSelf: 'flex-start', paddingHorizontal: Space.s4 },
  findText: { ...TypeScale.subheadStrong, color: OnWater.ink },
});
