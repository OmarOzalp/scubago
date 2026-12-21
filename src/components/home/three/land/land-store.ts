import type { Habitat } from '@/lib/home';
import { shapeFor } from '@/lib/island-outline';
import { readLandPack, type LandReader } from '@/lib/land-pack';
import type { LandName } from './land-files';

/**
 * The islands' land, read from the app's own files (src/lib/land-pack.ts), each once and kept: small, and wanted again by every scene. A file
 * that cannot be read is asked for again the next time something wants it; until then that land is not drawn.
 */
const held = new Map<LandName, LandReader>(), requests = new Map<LandName, Promise<LandReader | null>>(), listeners = new Set<() => void>();

/** Hold a file's bytes as this land (the loader below; the tests and scripts, which read them from the disk). */
export function holdLand(name: LandName, bytes: ArrayBuffer | Uint8Array) {
  const reader = readLandPack(bytes);
  held.set(name, reader);
  for (const listener of [...listeners]) listener();
  return reader;
}
/** The land of this name, if it has been read. */
export const landHeld = (name: LandName) => held.get(name) ?? null;

/** (the app's files and their reader are loaded only when one is asked for: the scripts that use the land's materials have neither) */
async function fileBytes(name: LandName) {
  const { LAND_FILES } = require('./land-files') as typeof import('./land-files'), { readAssetBytes } = require('../asset-bytes') as typeof import('../asset-bytes'); // eslint-disable-line @typescript-eslint/no-require-imports
  return readAssetBytes(LAND_FILES[name]);
}

export function loadLand(name: LandName): Promise<LandReader | null> {
  const had = held.get(name);
  if (had) return Promise.resolve(had);
  let request = requests.get(name);
  if (!request) {
    request = fileBytes(name).then((bytes) => holdLand(name, bytes)).catch((error) => {
      console.warn(`the ${name} land could not be read`, error);
      return null;
    }).finally(() => requests.delete(name));
    requests.set(name, request);
  }
  return request;
}

/** What an island in this habitat's water is made from. */
export function landOf(habitat: Habitat): LandName[] {
  const shape = shapeFor(habitat);
  return [shape, 'plants', ...(shape === 'reef' ? ['corals' as const] : shape === 'mangrove' ? ['seagrass' as const] : [])];
}
/** Read everything these habitats' islands are made from (the cays between several with them). Never rejects. */
export const loadLands = (habitats: readonly Habitat[]): Promise<void> =>
  Promise.all([...new Set([...habitats.flatMap(landOf), ...(habitats.length > 1 ? ['cays' as const] : [])])].map(loadLand)).then(() => undefined);
/** Hear of each land as it is read, until the function returned is called. */
export function whenLandArrives(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
/** Let go of everything read (the tests). */
export function forgetLand() { held.clear(); requests.clear(); }
