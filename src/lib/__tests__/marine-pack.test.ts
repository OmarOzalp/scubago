import { describe, expect, it } from '@jest/globals';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CLIPPED, forApp } from '../../../scripts/art/pack-marine';
import { unpackMarine } from '../marine-pack';

const ROOT = join(__dirname, '../../..'), GLB = join(ROOT, 'assets/models/marine'), PACKED = join(ROOT, 'assets/baked/marine');
const models = readdirSync(GLB).filter((file) => file.endsWith('.glb')).map((file) => basename(file, '.glb'));
const partsOf = (glb: Uint8Array) => {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength), length = view.getUint32(12, true);
  return { length: view.getUint32(8, true), json: Buffer.from(glb.subarray(20, 20 + length)).toString('utf8').trimEnd(), body: glb.subarray(28 + length) };
};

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
