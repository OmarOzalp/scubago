import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { SpeciesArt } from '@/components/species-art';
import { mix } from '@/components/ui/color';
import { continuous } from '@/components/ui/surface';
import { Tag } from '@/components/ui/tag';
import { Colors, Elevation, OnFill, OnWater, Radius, Size, Space, TypeScale } from '@/constants/theme';
import { RARITY_COLOR, RARITY_LABEL, RARITY_TEXT } from '@/lib/rarity';
import type { DexEntry } from '@/lib/types';

/**
 * How often an animal has been logged, as the card's small chip says it ("Logged once", "Logged 3 times").
 */
export const loggedTimes = (count: number) => (count === 1 ? 'Logged once' : `Logged ${count} times`);

/**
 * Meeting an animal in the water (explorer.tsx, and Home's card with HOME_TAP 'card'): its drawing and its name first, its rarity and how often
 * it has been logged as two small chips, and two clear ways on: its page in the field guide and the 3D close-up (Home's adds "Follow in the
 * water", which opens the explorer following it). No sentences. Over the island's water, so drawn the same in both schemes, as everything over
 * it is (a near-opaque white panel, the water's own ink). Every target is at least 44 points; the card is announced as it opens (`onWay`: the
 * animal is called in and still swimming to the island, said as a third chip). Reads the collection only.
 *
 * `compact` (Home's card, where it lies over the island it is about): one short row of the drawing, the name and the chips, and one of
 * "Follow in the water" with the species page as a plain link beside it; no 3D close-up (the species page has it).
 */
export function MeetCard({ entry, memory, behaviour, onClose, onPage, onInspect, onFollow, onWay = false, compact = false, landscape = false, style }: {
  behaviour?: string; landscape?: boolean;
  entry: DexEntry; memory?: string; onClose: () => void; onPage: () => void; onInspect?: () => void; onFollow?: () => void; onWay?: boolean; compact?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { species, count } = entry, name = species.commonName, rarity = RARITY_LABEL[species.rarity];
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`${name}. ${rarity}, ${loggedTimes(count).toLowerCase()}.`);
  }, [name, rarity, count]);
  // (the drawing on a tile softly tinted with its rarity, as the field guide's cards have it)
  const tile = mix(Colors.light.backgroundElement, RARITY_COLOR[species.rarity], .14);
  return <View style={[styles.card, compact && styles.compactCard, landscape && styles.landscape, style]} accessibilityLiveRegion="polite" testID="meet-card">
    <View style={[styles.top, landscape && styles.side]}>
      {!landscape && <View style={[styles.tile, compact && styles.compactTile, { backgroundColor: tile }]}>
        <SpeciesArt species={species} width={compact ? COMPACT_ART_WIDTH : ART_WIDTH} paper={tile} />
      </View>}
      <View style={styles.about}>
        <Text style={styles.name} numberOfLines={compact ? 1 : 2} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{name}</Text>
        {(!landscape || onWay) && <View style={styles.chips}>
          <Tag label={rarity} color={RARITY_COLOR[species.rarity]} text={RARITY_TEXT.light[species.rarity]} accessibilityLabel={`${rarity} species`} />
          <Tag label={loggedTimes(count)} color={OnWater.ink} text={OnWater.ink} />
          {onWay && <Tag label="On its way" color={OnWater.accent} text={OnWater.accent} />}
        </View>}
        {behaviour ? <View style={styles.behaviour}>
          <Icon name="waves" size={16} color={Colors.light.tint} />
          <Text numberOfLines={2} style={styles.behaviourText}>{behaviour}</Text>
        </View> : memory && <Text numberOfLines={2} style={styles.memory}>{memory}</Text>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={4} style={({ pressed }) => [styles.close, { opacity: pressed ? .6 : 1 }]}>
        <Icon name="close" size={20} color={OnWater.inkSoft} weight="bold" />
      </Pressable>
    </View>
    {compact ? <View style={styles.row}>
      {onFollow && <WaterButton title="Follow in the water" icon="explore" primary onPress={onFollow} accessibilityLabel={`Follow the ${name.toLowerCase()} in the water`} />}
      <WaterButton title="Species page" plain={!!onFollow} primary={!onFollow} onPress={onPage} accessibilityLabel={`${name}: species page`} />
    </View> : <View style={[styles.actions, landscape && styles.side]}>
      {onFollow && <WaterButton title="Follow in the water" icon="explore" primary onPress={onFollow} accessibilityLabel={`Follow the ${name.toLowerCase()} in the water`} />}
      <View style={styles.row}>
        <WaterButton title="Species page" icon="fieldGuide" primary={!onFollow} onPress={onPage} accessibilityLabel={`${name}: species page`} />
        {onInspect && <WaterButton title="See in 3D" icon="eye" onPress={onInspect} accessibilityLabel={`See the ${name.toLowerCase()} in 3D`} />}
      </View>
    </View>}
  </View>;
}

/** The drawing's width on the card (points; its height follows, 200 x 128), and on the compact one. */
const ART_WIDTH = 84, COMPACT_ART_WIDTH = 56;

/**
 * A button on a panel over the water: the app's button (ui/button.tsx: radius md, Figtree 700 16, 44 tall) in its light scheme's colours
 * whatever the phone's, as the panel itself is: primary, the lagoon fill; otherwise its soft one; `plain`, no fill (its 'plain' variant: a
 * link beside a primary one), as wide as its words.
 */
function WaterButton({ title, icon, primary = false, plain = false, onPress, accessibilityLabel }: {
  title: string; icon?: IconName; primary?: boolean; plain?: boolean; onPress: () => void; accessibilityLabel?: string;
}) {
  const fill = plain ? 'transparent' : primary ? Colors.light.action : Colors.light.actionSoft, ink = primary && !plain ? OnFill.light.action : Colors.light.tint;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress}
    style={({ pressed }) => [styles.button, plain && styles.plain, { backgroundColor: fill, opacity: pressed ? .8 : 1 }]}>
    {icon && <Icon name={icon} size={18} color={ink} />}
    <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.buttonLabel, { color: ink }]}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  card: {
    gap: Space.s3, padding: Space.s3, borderRadius: Radius.lg, ...continuous,
    backgroundColor: OnWater.panel, boxShadow: Elevation.light.raised,
  },
  landscape: { flexDirection: 'row', alignItems: 'center', gap: Space.s2, padding: Space.s2 },
  side: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', gap: Space.s3 },
  tile: { width: ART_WIDTH + Space.s2, height: Size.hit + Space.s5, borderRadius: Radius.md, ...continuous, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  about: { flex: 1, minWidth: 0, gap: Space.s1 },
  name: { ...TypeScale.headline, color: OnWater.ink },
  memory: { ...TypeScale.footnote, color: OnWater.inkSoft },
  behaviour: { flexDirection: 'row', alignItems: 'center', gap: Space.s1 },
  behaviourText: { ...TypeScale.footnoteStrong, color: Colors.light.tint, flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.s1 },
  close: { width: Size.hit, height: Size.hit, alignSelf: 'flex-start', marginTop: -Space.s1, marginRight: -Space.s1, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: Space.s2 },
  row: { flexDirection: 'row', gap: Space.s2 },
  button: {
    flex: 1, minHeight: Size.buttonMd, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Space.s2,
    paddingHorizontal: Space.s3, borderRadius: Radius.md, ...continuous,
  },
  buttonLabel: { ...TypeScale.button, flexShrink: 1 },
  plain: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', paddingHorizontal: Space.s2 },
  // The compact card (Home's): a smaller drawing, and the two rows closer.
  compactCard: { gap: Space.s2, padding: Space.s2, paddingLeft: Space.s3 },
  compactTile: { width: COMPACT_ART_WIDTH + Space.s2, height: Size.hit },
});
