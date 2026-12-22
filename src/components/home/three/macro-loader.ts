import type { Material, Mesh } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { unpackMarine } from '@/lib/marine-pack';
import type { MacroSpecies } from '@/lib/macro-life';
import { animalLook } from './animal-shading';
import { readAssetBytes } from './asset-bytes';
import { plainSkin } from './marine-colors';
import { MACRO_FILES } from './macro-files';
import { parseAnimal } from './marine-loader';

/** A small reef creature's model, read and dressed as the animals are. Each call reads it afresh: whoever asks for it lets it go (disposeMacroModel). */
export const loadMacroModel = async (species: MacroSpecies): Promise<GLTF> => parseAnimal(unpackMarine(await readAssetBytes(MACRO_FILES[species])), animalLook(species));

/** Frees a loaded creature: its corners, its materials and its painted skin. (What was drawn from it, prepareUnderwater's copies, goes first.) */
export function disposeMacroModel(gltf: GLTF) {
  gltf.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const material of [mesh.material].flat() as (Material & { map?: { dispose(): void } | null })[]) {
      if (material.map && material.map !== plainSkin()) material.map.dispose();
      material.dispose();
    }
  });
}
