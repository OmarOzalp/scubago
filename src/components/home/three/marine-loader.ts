import { Mesh, MeshLambertMaterial, MeshStandardMaterial, SkinnedMesh, type Material, type Texture } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { unpackMarine } from '@/lib/marine-pack';
import type { MarineModel } from '@/lib/swimming';
import { readAssetBytes } from './asset-bytes';
import { animalLook, type AnimalLook } from './animal-shading';
import { animalMaterial, paintedSkin, standardizeVertexColors } from './marine-colors';
import type { SkinInfo } from '@/lib/marine-skin';
import { cardLodSettled, forCard } from './card-lod';
import { MARINE_FILES } from './marine-files';

export type MarineModels = Partial<Record<MarineModel, GLTF>>;

/**
 * GLTFLoader renormalizes every skinned vertex's weights as it builds a mesh (for files that store them badly),
 * and without a JIT (Hermes) that pass is most of a model's parse. These models store them as bytes summing to
 * exactly 255 (scripts/art/slim-marine.mjs; marine-assets.test.ts checks every one), which it leaves exactly as
 * they are, so it is skipped while they parse.
 */
const renormalize = SkinnedMesh.prototype.normalizeSkinWeights;
const asStored = () => {};
let parsing = 0;
function parseAsStored(buffer: ArrayBuffer): Promise<GLTF> {
  if (parsing++ === 0) SkinnedMesh.prototype.normalizeSkinWeights = asStored;
  return new GLTFLoader().parseAsync(buffer, '').finally(() => {
    if (--parsing === 0) SkinnedMesh.prototype.normalizeSkinWeights = renormalize;
  });
}

/** The painted skin of each of a parsed model's materials that has one (scripts/art/slim-marine.mjs puts it in: its bytes, named by the material's extras). */
export async function skinsOf(gltf: GLTF): Promise<Map<Material, Texture>> {
  const skins = new Map<Material, Texture>(), wanted = new Set<Material>();
  gltf.scene.traverse((object) => { if (object instanceof Mesh) for (const material of [object.material].flat() as Material[]) wanted.add(material); });
  for (const material of wanted) {
    const info = (material.userData as { skin?: SkinInfo & { bufferView: number } } | undefined)?.skin;
    if (info) skins.set(material, paintedSkin(new Uint8Array(await gltf.parser.getDependency('bufferView', info.bufferView) as ArrayBuffer), info));
  }
  return skins;
}

/** A model as the animals are drawn: its painted skin read and its materials the animals' own, with this look (the reef's small creatures' too: macro-loader.ts). */
export function parseAnimal(buffer: ArrayBuffer, look: AnimalLook): Promise<GLTF> {
  return parseAsStored(buffer).then(async (gltf) => {
    const skins = await skinsOf(gltf);
    // Every mesh gets vertex colors with an alpha (white where it had none), so all the animals share one program (marine-colors.ts).
    standardizeVertexColors(gltf.scene);
    // They only need diffuse shading over their painted skins, with the animals' own light and the species' sheen (animal-shading.ts).
    // Convert once per cached asset so every skeleton clone shares the same lightweight material.
    const materials = new Map<MeshStandardMaterial, MeshLambertMaterial>();
    gltf.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const source = Array.isArray(object.material) ? object.material : [object.material];
      const converted = source.map((material) => {
        if (!(material instanceof MeshStandardMaterial)) return material;
        if (!materials.has(material)) materials.set(material, animalMaterial(material, look, skins.get(material)));
        return materials.get(material)!;
      });
      object.material = Array.isArray(object.material) ? converted : converted[0];
    });
    materials.forEach((_, source) => source.dispose());
    return gltf;
  });
}

const pending = new Map<MarineModel, Promise<GLTF>>();
const loaded: MarineModels = {};

/** Whether a name is one of the marine models (a list kept from an earlier launch may name one no longer here). */
export const isMarineModel = (name: string): name is MarineModel => Object.hasOwn(MARINE_FILES, name);

/**
 * Those of the requested rigs already loaded (each as soon as it is: the scene doesn't wait for the slowest); null while none of them is.
 * For Home's card (`card`), a rig counts once its lighter triangles are worked out too (card-lod.ts), so no animal's are worked out as it mounts.
 */
export function getLoadedMarineModels(requested: readonly MarineModel[], card = false): MarineModels | null {
  const ready = requested.filter((model) => loaded[model] && (!card || cardLodSettled(loaded[model].scene)));
  if (requested.length > 0 && ready.length === 0) return null;
  return Object.fromEntries(ready.map((model) => [model, loaded[model]]));
}

/**
 * Load one rig (once: a loaded or loading one is shared), within a time limit. For Home's card (`card`), it resolves once the rig's lighter
 * triangles are worked out too, after its parse, a mesh a task (card-lod.ts `forCard`; on a phone, at once).
 */
export function loadMarineModel(model: MarineModel, card = false): Promise<GLTF> {
  return card ? forCard(loadParsed(model)) : loadParsed(model);
}

function loadParsed(model: MarineModel): Promise<GLTF> {
  if (loaded[model]) return Promise.resolve(loaded[model]!);
  const existing = pending.get(model);
  if (existing) return existing;
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Marine model ${model} took too long to load`)), 20000);
  });
  // Only the winning attempt writes the cache. A timed-out read may finish later,
  // but cannot overwrite a successful retry or remove its in-flight entry.
  const request = Promise.race([readAssetBytes(MARINE_FILES[model]).then((bytes) => parseAnimal(unpackMarine(bytes), animalLook(model))), timeout])
    .then((gltf) => { loaded[model] = gltf; return gltf; })
    .finally(() => {
      clearTimeout(timer);
      if (pending.get(model) === request) pending.delete(model);
    });
  pending.set(model, request);
  return request;
}

/** Parse only requested rigs, sharing successful assets and in-flight loads across scenes. */
export async function loadMarineModels(requested: readonly MarineModel[]): Promise<MarineModels> {
  return Object.fromEntries(await Promise.all([...new Set(requested)].map(async (model) => [model, await loadMarineModel(model)])));
}
