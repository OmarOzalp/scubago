import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { InkIn } from '@/components/journal/ink-in';
import { SpeciesArt } from '@/components/species-art';
import { mix } from '@/components/ui/color';
import { TitleText } from '@/components/ui/figures';
import { Paper } from '@/components/ui/paper';
import { Elevation, Engraving, Radius, Space, TypeScale } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';
import { CATALOG, CATALOG_BY_ID } from '@/lib/catalog';
import type { Species } from '@/lib/types';

/** Each species' number in the guide: its place in the catalogue, from 1. */
const NUMBERS = new Map(CATALOG.map((s, i) => [s.id, i + 1]));

export type PlateProps = {
  species: Species;
  /** The width of the whole sheet; the engraving is sized to it. */
  width: number;
  /** Drawn in its colours (seen), or in pencil. */
  found: boolean;
  /** It goes from pencil to ink as it appears (the first time an animal is logged). */
  inking?: boolean;
  /** How far the sheet leans on the page, in degrees: under 2. The words of the page never do. */
  lean?: number;
  /** Tapping the engraving (the 3D view). */
  onPress?: () => void;
  pressLabel?: string;
  /** What a screen reader hears for the engraving when it isn't a button. */
  accessibilityLabel?: string;
  /** Pressed over a corner of the sheet (the first record's stamp). */
  stamp?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * A species' plate, tipped onto the page: a sheet of lighter stock, a little crooked, with the mark the copper plate pressed into it
 * round the engraving, and under that its number in the guide and its name in Latin, as the old field guides print them.
 */
export function Plate({ species, width, found, inking = false, lean = 0.7, onPress, pressLabel, accessibilityLabel, stamp, style }: PlateProps) {
  const theme = useTheme();
  const scheme = useSchemeName();
  const inner = Math.max(0, width - 2 * Space.s4);
  const artWidth = Math.min(440, Math.round(inner * 0.86));
  // The engravings are inked for paper: by lamplight the sheet stays a pale one.
  const sheet = scheme === 'dark' ? mix(theme.text, theme.backgroundElement, 0.2) : theme.backgroundElement;
  const art = inking ? <InkIn species={species} width={artWidth} paper={sheet} /> : <SpeciesArt species={species} width={artWidth} found={found} paper={sheet} />;
  return (
    <View style={[{ width, transform: [{ rotate: `${lean}deg` }] }, style]}>
      <View style={[styles.sheet, { backgroundColor: sheet, boxShadow: Elevation[scheme].raised }]}>
        {scheme === 'light' ? <Paper sheet="stock" /> : null}
        <View style={styles.mark}>
          {onPress ? (
            <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={pressLabel} style={({ pressed }) => [styles.art, { opacity: pressed ? 0.75 : 1 }]}>
              {art}
            </Pressable>
          ) : (
            <View accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={styles.art}>
              {art}
            </View>
          )}
        </View>
        <View style={styles.caption}>
          <TitleText style={[TypeScale.plate, styles.ink]}>{`No. ${NUMBERS.get(species.id) ?? 0} of ${CATALOG_BY_ID.size}`}</TitleText>
          <Text numberOfLines={1} style={[TypeScale.scientific, styles.latin, styles.ink]}>
            {species.scientificName}
          </Text>
        </View>
      </View>
      {stamp ? <View pointerEvents="none" style={styles.stamp}>{stamp}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderRadius: Radius.sm,
    padding: Space.s4,
    paddingBottom: Space.s3,
    gap: Space.s2,
  },
  // The copper plate's edge, pressed into the sheet.
  mark: {
    borderWidth: 1,
    borderColor: Engraving.edge,
    boxShadow: Engraving.pressed,
    paddingVertical: Space.s4,
    alignItems: 'center',
  },
  art: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Space.s3,
  },
  ink: {
    color: Engraving.ink,
  },
  latin: {
    flexShrink: 1,
  },
  stamp: {
    position: 'absolute',
    top: -Space.s4,
    right: -Space.s2,
  },
});
