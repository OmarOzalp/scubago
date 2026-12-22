import type { Habitat } from '@/lib/home';

/**
 * Every kind of heavy program (the big Lambert and Phong shaders: the ocean's own are small) a scene can come to need, named by what uses it.
 * Each is linked by drawing nothing: a stand-in object made with the very same material code the scene's own uses.
 */
export type WarmKind =
  /** The seabed and the water's surface (lite: its one layer). */
  | 'ocean'
  /** The islands' land (land/land-material.ts): the ground, what grows on it, what is built. */
  | 'coast'
  /** The volcano's lava, and the mangroves' creek (land/land-fluids.ts). */
  | 'lava'
  | 'creek'
  /** Every animal: one program for all of them, reef and open water alike (marine-colors.ts, underwater-material.ts). */
  | 'animals'
  /** What the reef and the wreck have on the bottom, tinted by the water: coral heads and the sunken wreck, rocks and anemones, the small life's homes (its creatures are drawn as 'animals'). */
  | 'reef'
  | 'kelp'
  | 'seagrass'
  /** The volcano's steam. */
  | 'steam'
  /** The tuna school. */
  | 'school'
  /** An islet rising out of the water at a level-up (islet-material.ts). */
  | 'islet'
  /** The ambient fish round every island with something logged on it (ambient-fish.tsx). */
  | 'ambient'
  /** The seabirds over every island (seabirds.tsx), and the lights lit on it at dusk (night-lights.tsx). */
  | 'birds'
  /** The clownfish's anemones, their tentacles swaying in the shader (reef-anemone.tsx: underwater-material.ts ANEMONE_SWAY). */
  | 'anemone';

/**
 * Which kinds the shores of these islands (and the tuna school) bring. Every scene has an ocean and animals; the rest depends on the island: the
 * reef's corals, rocks and small life, the wreck's sunken hull, the kelp forest, the mangroves' seagrass, the volcano's steam and lava, and the islands' own
 * land, rising islets, ambient fish and seabirds.
 */
export function kindsFor(habitats: readonly Habitat[], school = false): WarmKind[] {
  const kinds = new Set<WarmKind>(['ocean', 'animals', 'coast']);
  for (const habitat of habitats) {
    kinds.add('islet');
    kinds.add('ambient');
    kinds.add('birds');
    if (habitat === 'kelp') kinds.add('kelp');
    else if (habitat === 'volcanic') { kinds.add('steam'); kinds.add('lava'); }
    else if (habitat === 'mangrove') { kinds.add('seagrass'); kinds.add('creek'); }
    else { kinds.add('reef'); kinds.add('anemone'); }
  }
  if (school) kinds.add('school');
  return [...kinds];
}
