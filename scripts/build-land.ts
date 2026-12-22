/**
 * Make the islands' land (scripts/art/land) and write it to assets/baked/land, a file an island, and one for the plants they all share:
 *
 *   npm run build:land [-- --only=reef,plants]
 *
 * Every file is read back through the code the app reads it with before it is kept.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { constants, deflateRawSync } from 'node:zlib';
import { readLandPack, writeLandPack, type LandPack } from '../src/lib/land-pack';
import { farPlant, PLANTS, type PlantName } from './art/land/plants';
import { templateOf, together } from './art/land/island';
import { corals, seagrass } from './art/land/corals';
import { cays, isletsOf } from './art/land/islets';
import { kelp } from './art/land/kelp';
import { mangrove } from './art/land/mangrove';
import { reef } from './art/land/reef';
import { volcanic } from './art/land/volcanic';
import { wreck } from './art/land/wreck';

const compress = (bytes: Uint8Array) => {
  const all = [constants.Z_DEFAULT_STRATEGY, constants.Z_FILTERED].map((strategy) => deflateRawSync(bytes, { level: 9, memLevel: 9, strategy }));
  return new Uint8Array(all.reduce((a, b) => (b.length < a.length ? b : a)));
};
/** Every plant, and (`far:` its name) what stands for it on an island seen small. */
const plants = (): LandPack => ({
  meshes: Object.fromEntries((Object.keys(PLANTS) as PlantName[]).flatMap((name) => { const small = farPlant(name); return [[name, templateOf(name).done()] as const, ...(small ? [[`far:${name}`, small.done()] as const] : [])]; })), lists: {}, shades: {},
});

export const LANDS: Record<string, () => LandPack> = {
  plants, cays, corals, seagrass, reef: () => together(reef(), isletsOf('reef')), kelp: () => together(kelp(), isletsOf('kelp')), volcanic: () => together(volcanic(), isletsOf('volcanic')),
  mangrove: () => together(mangrove(), isletsOf('mangrove')), wreck: () => together(wreck(), isletsOf('wreck')),
};

function main() {
  const root = resolve(dirname(process.argv[1]), '..'), out = join(root, 'assets/baked/land'), only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  mkdirSync(out, { recursive: true });
  for (const [name, make] of Object.entries(LANDS)) {
    if (only && !only.includes(name)) continue;
    const began = Date.now(), pack = make(), bytes = writeLandPack(pack, compress), back = readLandPack(bytes);
    for (const [key, mesh] of Object.entries(pack.meshes)) { const read = back.mesh(key); if (read.index.some((v, i) => v !== mesh.index[i]) || read.position.some((v, i) => Math.abs(v - mesh.position[i]) > 1 / 4096)) throw new Error(`${name}: ${key} does not read back as it was written`); }
    writeFileSync(join(out, `${name}.bin`), bytes);
    const tris = (n: number) => Math.round(n / 3);
    console.log(`${name.padEnd(9)} ${(bytes.length / 1024).toFixed(0).padStart(5)} KB  ${Object.entries(pack.meshes).map(([k, m]) => `${k} ${tris(m.index.length)}`).join(', ')}${Object.keys(pack.lists).length && Object.keys(pack.shades).length ? `; ${Object.entries(pack.lists).map(([k, l]) => `${k.replace('land:', '')} x${l.values.length / l.stride}`).join(', ')}` : ''}  (${((Date.now() - began) / 1000).toFixed(1)} s)`);
  }
}
if (process.argv[1] && /build-land\.[tj]s$/.test(process.argv[1])) main();
