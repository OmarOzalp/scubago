import type { MacroSpecies } from '@/lib/macro-life';

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles an asset only where a require() names it */
/** Every small reef creature's model as the app ships it (written by scripts/art/pack-marine.ts with the files themselves: don't edit by hand). */
export const MACRO_FILES: Record<MacroSpecies, number> = {
  'anna-chromodoris': require('@/assets/baked/macro/anna-chromodoris.bin'),
  'banded-coral-shrimp': require('@/assets/baked/macro/banded-coral-shrimp.bin'),
  'caribbean-spiny-lobster': require('@/assets/baked/macro/caribbean-spiny-lobster.bin'),
  'christmas-tree-worm': require('@/assets/baked/macro/christmas-tree-worm.bin'),
  'giant-clam': require('@/assets/baked/macro/giant-clam.bin'),
  'hairy-squat-lobster': require('@/assets/baked/macro/hairy-squat-lobster.bin'),
  'harlequin-shrimp': require('@/assets/baked/macro/harlequin-shrimp.bin'),
  'ornate-ghost-pipefish': require('@/assets/baked/macro/ornate-ghost-pipefish.bin'),
  'peacock-mantis-shrimp': require('@/assets/baked/macro/peacock-mantis-shrimp.bin'),
  'pikachu-nudibranch': require('@/assets/baked/macro/pikachu-nudibranch.bin'),
  'pygmy-seahorse': require('@/assets/baked/macro/pygmy-seahorse.bin'),
  'spanish-dancer': require('@/assets/baked/macro/spanish-dancer.bin'),
  'varicose-wart-slug': require('@/assets/baked/macro/varicose-wart-slug.bin'),
};
