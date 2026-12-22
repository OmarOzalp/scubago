import { Image } from 'expo-image';
import { memo } from 'react';
import type { ImageStyle, StyleProp } from 'react-native';

import type { Habitat } from '@/lib/home';

/** Each island as Home's card shows it, animals and all (made from the live scene by scripts/make-island-pictures.mjs). Shores Home has known before are the Coral Reef's. */
const CORAL_REEF: number = require('@/assets/images/islands/island.webp');
const PICTURES: Record<Habitat, number> = {
  island: CORAL_REEF,
  lagoon: CORAL_REEF,
  cove: CORAL_REEF,
  kelp: require('@/assets/images/islands/kelp.webp'),
  volcanic: require('@/assets/images/islands/volcanic.webp'),
  mangrove: require('@/assets/images/islands/mangrove.webp'),
  wreck: require('@/assets/images/islands/wreck.webp'),
};

/**
 * A picture of an island, filling its box: for the Islands rewards, the Archipelago share card, and Home where 3D drawing is not to be had.
 * Decorative: what it shows is said beside it.
 */
export const IslandArt = memo(function IslandArt({ habitat, style }: { habitat: Habitat; style?: StyleProp<ImageStyle> }) {
  return <Image source={PICTURES[habitat] ?? CORAL_REEF} style={[{ width: '100%', height: '100%' }, style]} contentFit="cover" />;
});
