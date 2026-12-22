import { StyleSheet, Text, View } from 'react-native';

import { Type } from '@/constants/theme';
import { RARITY_LABEL, RARITY_TEXT } from '@/lib/rarity';
import type { Species } from '@/lib/types';

import { CardSpeciesArt } from './card-art';
import { CARD_COLORS, Sheet, useCardPalette } from './card-kit';

/** Room under a tile's sheet for its name (two lines), and for its tier. */
export const TILE_NAME = 74;
export const TILE_TIER = 36;

/**
 * A small plate with its animal's name written under it, as in the Field guide. `tier` adds the tier's name, in the tier's colour;
 * `label` prints the name on the sheet itself instead, where there is little room.
 */
export function PlateTile({ species, width, height, lean = 0, tier = false, label = false }: { species: Pick<Species, 'id' | 'commonName' | 'category' | 'rarity'>; width: number; height: number; lean?: number; tier?: boolean; label?: boolean }) {
  const palette = useCardPalette();
  if (label) {
    return (
      <Sheet width={width} height={height} lean={lean} rarity={species.rarity} style={styles.labelled}>
        <CardSpeciesArt species={species} width={Math.floor(Math.min(width - 32, ((height - 92) * 200) / 128))} />
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.name, styles.printed]}>
          {species.commonName}
        </Text>
      </Sheet>
    );
  }
  const sheet = height - TILE_NAME - (tier ? TILE_TIER : 0);
  const plate = Math.max(60, Math.floor(Math.min(width - 36, ((sheet - 40) * 200) / 128)));
  return (
    <View style={{ width, height }}>
      <Sheet width={width} height={sheet} lean={lean} rarity={species.rarity} style={styles.art}>
        <CardSpeciesArt species={species} width={plate} />
      </Sheet>
      <Text allowFontScaling={false} numberOfLines={tier ? 1 : 2} style={[styles.name, { color: palette.ink }, tier && styles.oneLine]}>
        {species.commonName}
      </Text>
      {tier ? (
        <Text allowFontScaling={false} style={[styles.tier, { color: RARITY_TEXT[palette.rarityText][species.rarity] }]}>
          {RARITY_LABEL[species.rarity]}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: Type.bodyBold, fontSize: 30, lineHeight: 33, color: CARD_COLORS.ink, textAlign: 'center', marginTop: 12 },
  labelled: { alignItems: 'center', justifyContent: 'space-between', paddingTop: 22 },
  printed: { fontSize: 28, lineHeight: 34, marginTop: 0, marginBottom: 8, paddingHorizontal: 10, color: CARD_COLORS.print },
  oneLine: { fontSize: 31, lineHeight: 38, height: 40, marginTop: 14 },
  tier: { fontFamily: Type.body, fontSize: 30, lineHeight: 36, textAlign: 'center' },
});
