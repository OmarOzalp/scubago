import { Mesh, MeshLambertMaterial, MeshStandardMaterial, SkinnedMesh, type Material, type Texture } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { MarineModel } from '@/lib/swimming';
import { readAssetBytes } from './asset-bytes';
import { animalLook } from './animal-shading';
import { animalMaterial, paintedSkin, standardizeVertexColors } from './marine-colors';
import type { SkinInfo } from '@/lib/marine-skin';
import { cardLodSettled, forCard } from './card-lod';

const modules: Record<MarineModel, number> = {
  'whale-shark': require('@/assets/models/marine/whale-shark.glb'),
  'tiger-shark': require('@/assets/models/marine/tiger-shark.glb'),
  'great-white-shark': require('@/assets/models/marine/great-white-shark.glb'),
  'scalloped-hammerhead': require('@/assets/models/marine/scalloped-hammerhead.glb'),
  'bottlenose-dolphin': require('@/assets/models/marine/bottlenose-dolphin.glb'),
  'mola-mola': require('@/assets/models/marine/mola-mola.glb'),
  'green-turtle': require('@/assets/models/marine/green-turtle.glb'),
  'reef-manta': require('@/assets/models/marine/reef-manta.glb'),
  'day-octopus': require('@/assets/models/marine/day-octopus.glb'),
  'giant-cuttlefish': require('@/assets/models/marine/giant-cuttlefish.glb'),
  'giant-moray': require('@/assets/models/marine/giant-moray.glb'),
  'great-barracuda': require('@/assets/models/marine/great-barracuda.glb'),
  sailfish: require('@/assets/models/marine/sailfish.glb'),
  'california-sea-lion': require('@/assets/models/marine/california-sea-lion.glb'),
  'spotted-eagle-ray': require('@/assets/models/marine/spotted-eagle-ray.glb'),
  'golden-jellyfish': require('@/assets/models/marine/golden-jellyfish.glb'),
  clownfish: require('@/assets/models/marine/clownfish.glb'),
  'humpback-whale': require('@/assets/models/marine/humpback-whale.glb'),
  'sperm-whale': require('@/assets/models/marine/sperm-whale.glb'),
  'oceanic-whitetip': require('@/assets/models/marine/oceanic-whitetip.glb'),
  'leatherback-turtle': require('@/assets/models/marine/leatherback-turtle.glb'),
  'oceanic-manta': require('@/assets/models/marine/oceanic-manta.glb'),
  'harbor-seal': require('@/assets/models/marine/harbor-seal.glb'),
  'sea-otter': require('@/assets/models/marine/sea-otter.glb'),
  garibaldi: require('@/assets/models/marine/garibaldi.glb'),
  'leafy-seadragon': require('@/assets/models/marine/leafy-seadragon.glb'),
  'marine-iguana': require('@/assets/models/marine/marine-iguana.glb'),
  'galapagos-shark': require('@/assets/models/marine/galapagos-shark.glb'),
  'thresher-shark': require('@/assets/models/marine/thresher-shark.glb'),
  'giant-trevally': require('@/assets/models/marine/giant-trevally.glb'),
  'king-angelfish': require('@/assets/models/marine/king-angelfish.glb'),
  dugong: require('@/assets/models/marine/dugong.glb'),
  sawfish: require('@/assets/models/marine/sawfish.glb'),
  'lemon-shark': require('@/assets/models/marine/lemon-shark.glb'),
  'southern-stingray': require('@/assets/models/marine/southern-stingray.glb'),
  tarpon: require('@/assets/models/marine/tarpon.glb'),
  'grey-reef-shark': require('@/assets/models/marine/grey-reef-shark.glb'),
  'blacktip-reef-shark': require('@/assets/models/marine/blacktip-reef-shark.glb'),
  'whitetip-reef-shark': require('@/assets/models/marine/whitetip-reef-shark.glb'),
  'hawksbill-turtle': require('@/assets/models/marine/hawksbill-turtle.glb'),
  'napoleon-wrasse': require('@/assets/models/marine/napoleon-wrasse.glb'),
  'bumphead-parrotfish': require('@/assets/models/marine/bumphead-parrotfish.glb'),
  'sand-tiger-shark': require('@/assets/models/marine/sand-tiger-shark.glb'),
  'loggerhead-turtle': require('@/assets/models/marine/loggerhead-turtle.glb'),
  'goliath-grouper': require('@/assets/models/marine/goliath-grouper.glb'),
  lionfish: require('@/assets/models/marine/lionfish.glb'),
  batfish: require('@/assets/models/marine/batfish.glb'),
  'bull-shark': require('@/assets/models/marine/bull-shark.glb'),
  'bull-ray': require('@/assets/models/marine/bull-ray.glb'),
  'cownose-ray': require('@/assets/models/marine/cownose-ray.glb'),
  'nurse-shark': require('@/assets/models/marine/nurse-shark.glb'),
  'zebra-shark': require('@/assets/models/marine/zebra-shark.glb'),
  'tasselled-wobbegong': require('@/assets/models/marine/tasselled-wobbegong.glb'),
  'blue-shark': require('@/assets/models/marine/blue-shark.glb'),
  'common-minke-whale': require('@/assets/models/marine/common-minke-whale.glb'),
  'short-finned-pilot-whale': require('@/assets/models/marine/short-finned-pilot-whale.glb'),
  'west-indian-manatee': require('@/assets/models/marine/west-indian-manatee.glb'),
  'common-dolphin': require('@/assets/models/marine/common-dolphin.glb'),
  'basking-shark': require('@/assets/models/marine/basking-shark.glb'),
  'spinner-dolphin': require('@/assets/models/marine/spinner-dolphin.glb'),
  'great-hammerhead': require('@/assets/models/marine/great-hammerhead.glb'),
  'shortfin-mako': require('@/assets/models/marine/shortfin-mako.glb'),
  'silvertip-shark': require('@/assets/models/marine/silvertip-shark.glb'),
  'olive-ridley-turtle': require('@/assets/models/marine/olive-ridley-turtle.glb'),
  'weedy-seadragon': require('@/assets/models/marine/weedy-seadragon.glb'),
  'giant-sea-bass': require('@/assets/models/marine/giant-sea-bass.glb'),
  'bat-ray': require('@/assets/models/marine/bat-ray.glb'),
  'silky-shark': require('@/assets/models/marine/silky-shark.glb'),
  'angelshark': require('@/assets/models/marine/angelshark.glb'),
  'queen-angelfish': require('@/assets/models/marine/queen-angelfish.glb'),
  'emperor-angelfish': require('@/assets/models/marine/emperor-angelfish.glb'),
  'moorish-idol': require('@/assets/models/marine/moorish-idol.glb'),
  'french-angelfish': require('@/assets/models/marine/french-angelfish.glb'),
  'blue-tang': require('@/assets/models/marine/blue-tang.glb'),
  'bluespotted-ribbontail-ray': require('@/assets/models/marine/bluespotted-ribbontail-ray.glb'),
  'yellow-boxfish': require('@/assets/models/marine/yellow-boxfish.glb'),
  'clown-triggerfish': require('@/assets/models/marine/clown-triggerfish.glb'),
  'porcupinefish': require('@/assets/models/marine/porcupinefish.glb'),
  'stoplight-parrotfish': require('@/assets/models/marine/stoplight-parrotfish.glb'),
  'oriental-sweetlips': require('@/assets/models/marine/oriental-sweetlips.glb'),
  'star-puffer': require('@/assets/models/marine/star-puffer.glb'),
  'queen-triggerfish': require('@/assets/models/marine/queen-triggerfish.glb'),
  'masked-butterflyfish': require('@/assets/models/marine/masked-butterflyfish.glb'),
  'sea-goldie': require('@/assets/models/marine/sea-goldie.glb'),
  'yellowhead-jawfish': require('@/assets/models/marine/yellowhead-jawfish.glb'),
  'mandarinfish': require('@/assets/models/marine/mandarinfish.glb'),
  'stonefish': require('@/assets/models/marine/stonefish.glb'),
  'leaf-scorpionfish': require('@/assets/models/marine/leaf-scorpionfish.glb'),
  'giant-frogfish': require('@/assets/models/marine/giant-frogfish.glb'),
  'crocodilefish': require('@/assets/models/marine/crocodilefish.glb'),
  'flying-gurnard': require('@/assets/models/marine/flying-gurnard.glb'),
  'munks-devil-ray': require('@/assets/models/marine/munks-devil-ray.glb'),
  'marbled-ray': require('@/assets/models/marine/marbled-ray.glb'),
  'giant-guitarfish': require('@/assets/models/marine/giant-guitarfish.glb'),
  'marbled-electric-ray': require('@/assets/models/marine/marbled-electric-ray.glb'),
  'lingcod': require('@/assets/models/marine/lingcod.glb'),
  'pygmy-sweeper': require('@/assets/models/marine/pygmy-sweeper.glb'),
  'longnose-hawkfish': require('@/assets/models/marine/longnose-hawkfish.glb'),
  'trumpetfish': require('@/assets/models/marine/trumpetfish.glb'),
  'titan-triggerfish': require('@/assets/models/marine/titan-triggerfish.glb'),
  'picasso-triggerfish': require('@/assets/models/marine/picasso-triggerfish.glb'),
  'raccoon-butterflyfish': require('@/assets/models/marine/raccoon-butterflyfish.glb'),
  'bluestreak-cleaner-wrasse': require('@/assets/models/marine/bluestreak-cleaner-wrasse.glb'),
  orca: require('@/assets/models/marine/orca.glb'),
  shark: require('@/assets/models/marine/shark.glb'),
  manta: require('@/assets/models/marine/manta.glb'),
  'reef-fish': require('@/assets/models/marine/reef-fish.glb'),
};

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

function parseModel(buffer: ArrayBuffer, model: MarineModel): Promise<GLTF> {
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
        if (!materials.has(material)) materials.set(material, animalMaterial(material, animalLook(model), skins.get(material)));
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
export const isMarineModel = (name: string): name is MarineModel => Object.hasOwn(modules, name);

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
  const request = Promise.race([readAssetBytes(modules[model]).then((buffer) => parseModel(buffer, model)), timeout])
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
