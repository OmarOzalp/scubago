/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles an asset only where a require() names it */
import type { IslandShape } from '@/lib/island-outline';

/** The land shipped with the app (made by npm run build:land): each island's, the plants they are all planted from, the bank's cays, the reef's corals and the seagrass meadows. */
export type LandName = IslandShape | 'plants' | 'cays' | 'corals' | 'seagrass';
export const LAND_FILES: Record<LandName, number> = {
  reef: require('@/assets/baked/land/reef.bin'),
  kelp: require('@/assets/baked/land/kelp.bin'),
  volcanic: require('@/assets/baked/land/volcanic.bin'),
  mangrove: require('@/assets/baked/land/mangrove.bin'),
  wreck: require('@/assets/baked/land/wreck.bin'),
  plants: require('@/assets/baked/land/plants.bin'),
  cays: require('@/assets/baked/land/cays.bin'),
  corals: require('@/assets/baked/land/corals.bin'),
  seagrass: require('@/assets/baked/land/seagrass.bin'),
};
