import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Stamp } from '@/components/journal/stamp';
import { longDate } from '@/components/rewards/format';
import { SpeciesArt } from '@/components/species-art';
import { onGridLayout } from '@/components/species-card';
import { mix } from '@/components/ui/color';
import { isHovered } from '@/components/ui/press';
import { ProgressBar } from '@/components/ui/progress';
import { Radius, Size, Space, TypeScale } from '@/constants/theme';
import { useSchemeName, useTheme } from '@/hooks/use-theme';
import { CATALOG_BY_ID } from '@/lib/catalog';
import type { CollectionResult } from '@/lib/rewards';
import { artFor } from '@/lib/species-art';

/** What a screen reader says for a collection card. */
export function collectionLabel(c: CollectionResult): string {
  const standing = c.completed ? `complete${c.completedOn ? `, ${longDate(c.completedOn)}` : ''}` : `${c.found} of ${c.total} found`;
  return `${c.title}, ${standing}${c.hint ? `. ${c.hint}` : ''}`;
}

/** The animal's plate on a small tile: painted in once found, a pencil outline on a white tile until then. */
export function PlateChip({ speciesId, found, size = Size.thumb }: { speciesId: string; found: boolean; size?: number }) {
  const theme = useTheme();
  const species = CATALOG_BY_ID.get(speciesId);
  if (!species) return null;
  const { wash } = artFor(species);
  const tile = found ? mix(theme.backgroundElement, wash, 0.15) : theme.backgroundElement;
  return (
    <View
      aria-hidden
      style={[styles.chip, { width: size, height: size, backgroundColor: tile }, !found && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: theme.cardBorder }]}>
      <SpeciesArt species={species} width={size * 0.9} found={found} paper={tile} />
    </View>
  );
}

/** Drawings in a set's row: the ones found first, then the next to find. */
const DRAWINGS = 5;
const DRAWING_MAX = 72;

/** A set, ruled onto the page: its name, how many are found, a line filled that far, and a row of its animals, inked once found. */
export function CollectionCard({ collection, onPress }: { collection: CollectionResult; onPress?: () => void }) {
  const theme = useTheme();
  const scheme = useSchemeName();
  // Measured; a phone's column until then.
  const [width, setWidth] = useState(358);
  const { found, total, completed } = collection;
  const foundIds = new Set(collection.foundIds);
  const members = [...collection.memberIds].sort((a, b) => Number(foundIds.has(b)) - Number(foundIds.has(a))).slice(0, DRAWINGS);
  const drawing = Math.min(DRAWING_MAX, Math.floor((width - (DRAWINGS - 1) * Space.s2) / DRAWINGS));
  // The drawings are inked for paper: by lamplight each one found sits on a scrap of pale stock.
  const scrap = scheme === 'dark' ? mix(theme.text, theme.backgroundElement, 0.24) : undefined;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={collectionLabel(collection)}
      accessibilityHint={onPress ? 'Opens the collection' : undefined}
      onLayout={onGridLayout(setWidth)}
      style={(state) => [styles.set, { borderTopColor: theme.rule }, state.pressed && styles.pressed, isHovered(state) && { backgroundColor: theme.hover }]}>
      <View style={styles.head}>
        <Text numberOfLines={2} style={[TypeScale.headline, styles.titles, { color: theme.text }]}>
          {collection.title}
        </Text>
        {completed ? <Stamp lines={['Complete']} color={theme.stamp} rotate={-6} /> : <Text style={[TypeScale.subhead, { color: theme.textSecondary }]}>{`${found} of ${total}`}</Text>}
        <Icon name="chevronRight" size={16} color={theme.textTertiary} weight="bold" />
      </View>
      {completed ? null : <ProgressBar fraction={total > 0 ? found / total : 0} accessibilityLabel={`${found} of ${total} found`} max={total} now={found} />}
      <View style={styles.drawings}>
        {members.map((id) => {
          const species = CATALOG_BY_ID.get(id);
          const has = foundIds.has(id);
          return species ? (
            <View key={id} aria-hidden style={[styles.drawing, has && scrap ? { backgroundColor: scrap } : null]}>
              <SpeciesArt species={species} width={Math.max(0, drawing)} found={has} paper={has && scrap ? scrap : theme.background} />
            </View>
          ) : null;
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  set: {
    gap: Space.s2,
    borderTopWidth: 1,
    paddingTop: Space.s3,
    paddingBottom: Space.s4,
  },
  pressed: {
    opacity: 0.7,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.s2,
    minHeight: 32,
  },
  titles: {
    flex: 1,
  },
  // One line of them, the height of a drawing whatever the width, so nothing moves as they come.
  drawings: {
    flexDirection: 'row',
    gap: Space.s2,
    minHeight: 40,
    alignItems: 'center',
  },
  drawing: {
    borderRadius: Radius.sm,
  },
  chip: {
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
