import { describe, expect, it } from '@jest/globals';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CLIPPED, forApp } from '../../../scripts/art/pack-marine';
import { MACRO_SPECIES } from '../macro-life';
import { unpackMarine } from '../marine-pack';

const ROOT = join(__dirname, '../../..'), GLB = join(ROOT, 'assets/models/marine'), PACKED = join(ROOT, 'assets/baked/marine');
const models = readdirSync(GLB).filter((file) => file.endsWith('.glb')).map((file) => basename(file, '.glb'));
const partsOf = (glb: Uint8Array) => {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength), length = view.getUint32(12, true);
  return { length: view.getUint32(8, true), json: Buffer.from(glb.subarray(20, 20 + length)).toString('utf8').trimEnd(), body: glb.subarray(28 + length) };
};

describe('the reef\'s small creatures as the app ships them', () => {
  const glbs = join(ROOT, 'assets/models/macro'), packed = join(ROOT, 'assets/baked/macro'), names = readdirSync(glbs).map((file) => basename(file, '.glb')).sort();

  it('there is a model, and a file, for every one of them and for nothing else', () => {
    expect(names).toEqual(Object.keys(MACRO_SPECIES).sort());
    expect(readdirSync(packed).map((file) => basename(file, '.bin')).sort()).toEqual(names);
    // The app's list names each (written with the files).
    const list = readFileSync(join(ROOT, 'src/components/home/three/macro-files.ts'), 'utf8');
    expect([...list.matchAll(/baked\/macro\/([\w-]+)\.bin/g)].map((m) => m[1]).sort()).toEqual(names);
  });

  it.each(Object.keys(MACRO_SPECIES))('%s holds what its GLB does, is slimmed, small, and its weights need no pass of the loader\'s', (name) => {
    const file = readFileSync(join(glbs, `${name}.glb`)), { text, body } = forApp(file, false), back = partsOf(new Uint8Array(unpackMarine(readFileSync(join(packed, `${name}.bin`)))));
    expect(back.json).toBe(Buffer.from(text).toString('utf8'));
    expect(Buffer.compare(Buffer.from(back.body.subarray(0, body.length)), Buffer.from(body))).toBe(0);
    const json = JSON.parse(back.json), [primitive] = json.meshes[0].primitives, bin = Buffer.from(back.body), weights = json.accessors[primitive.attributes.WEIGHTS_0], view = json.bufferViews[weights.bufferView];
    expect(json.extensionsUsed).toEqual(['KHR_mesh_quantization']);
    expect(json.materials[0].extras.skin.height).toBeLessThanOrEqual(604);
    expect(json.accessors[primitive.indices].count / 3).toBeLessThan(3000);
    expect([weights.componentType, weights.normalized]).toEqual([5121, true]);
    for (let v = 0; v < weights.count; v++) { const at = (view.byteOffset ?? 0) + (weights.byteOffset ?? 0) + v * (view.byteStride ?? 4); if (bin[at] + bin[at + 1] + bin[at + 2] + bin[at + 3] !== 255) throw new Error(`${name}: vertex ${v}'s weights do not sum to 255`); }
  });
});

describe('the marine models as the app ships them', () => {
  it('there is a file for every model and for nothing else', () => {
    expect(readdirSync(PACKED).map((file) => basename(file, '.bin')).sort()).toEqual([...models].sort());
  });

  // (npm run build:marine after any change to a model)
  it.each(models)('%s holds what its GLB does, number for number', (model) => {
    const { text, body } = forApp(readFileSync(join(GLB, `${model}.glb`)), CLIPPED.includes(model));
    const glb = new Uint8Array(unpackMarine(readFileSync(join(PACKED, `${model}.bin`)))), back = partsOf(glb);
    expect(back.length).toBe(glb.length);
    expect(back.json).toBe(Buffer.from(text).toString('utf8'));
    expect(Buffer.compare(Buffer.from(back.body.subarray(0, body.length)), Buffer.from(body))).toBe(0);
  });

  it('a species leaves its baked clip behind (its rig swims it); a family model keeps its own', () => {
    const clips = (model: string) => JSON.parse(partsOf(new Uint8Array(unpackMarine(readFileSync(join(PACKED, `${model}.bin`))))).json).animations?.length ?? 0;
    expect(clips('orca')).toBe(0);
    for (const model of CLIPPED) if (existsSync(join(GLB, `${model}.glb`))) expect(clips(model)).toBeGreaterThan(0);
  });

  it('a file cut short, or another kind of file, is refused', () => {
    const bytes = new Uint8Array(readFileSync(join(PACKED, 'orca.bin')));
    expect(() => unpackMarine(bytes.subarray(0, bytes.length - 40))).toThrow('cut short');
    expect(() => unpackMarine(new Uint8Array(64))).toThrow('Not an animal');
  });
});
