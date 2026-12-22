/**
 * Put the marine models away small for the app (src/lib/marine-pack.ts): assets/models/marine/*.glb, slimmed (slim-marine.mjs), to
 * assets/baked/marine/*.bin; and the reef's small creatures, assets/models/macro (build-macro.ts), to assets/baked/macro the same way. Run it after any change to a model:
 *
 *   npm run build:marine [-- --only=orca,manta]
 *
 * The app needs less than the GLBs hold: a species moves by its rig (marine-rigs.ts), so its baked `Swim` clip stays behind (the three family
 * models, whose clips an artist made, keep theirs), and the places on its painted skin are 16-bit rather than floats (one a texel past the edge is at the edge, as it is drawn). Everything else is the
 * same number for number, and every file is read back and compared before it is kept.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { constants, deflateRawSync } from 'node:zlib';
import { packMarine, unpackMarine } from '../../src/lib/marine-pack';

const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as const;
const BYTES: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
/** The models that swim by their own clip. */
export const CLIPPED = ['shark', 'manta', 'reef-fish'];

/** The glTF the app needs of a GLB: its JSON as text and its body, laid out afresh (a corner's numbers side by side, each on a multiple of 4 bytes). */
export function forApp(file: Uint8Array, clips: boolean): { text: Uint8Array; body: Uint8Array } {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength), length = view.getUint32(12, true), json = JSON.parse(Buffer.from(file.subarray(20, 20 + length)).toString('utf8')), bin = file.subarray(28 + length);
  if (!clips) delete json.animations;
  const parts: Uint8Array[] = [], views: any[] = [], accessors: any[] = [], moved = new Map<number, number>();
  let size = 0;
  const put = (bytes: Uint8Array, more: object = {}) => { views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...more }); parts.push(bytes); size += Math.ceil(bytes.length / 4) * 4; return views.length - 1; };
  const read = (index: number) => {
    const a = json.accessors[index], v = json.bufferViews[a.bufferView], bytes = BYTES[a.componentType] * WIDTH[a.type as keyof typeof WIDTH], stride = v.byteStride ?? bytes, from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Uint8Array(a.count * bytes);
    for (let i = 0; i < a.count; i++) out.set(bin.subarray(from + i * stride, from + i * stride + bytes), i * bytes);
    return { a: { ...a }, bytes, data: out };
  };
  const keep = (index: number) => {
    if (!moved.has(index)) { const { a, data } = read(index); moved.set(index, accessors.push({ ...a, byteOffset: undefined, bufferView: put(data) }) - 1); }
    return moved.get(index)!;
  };
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
    const columns = Object.entries(primitive.attributes as Record<string, number>).map(([name, index]) => {
      const column = read(index);
      if (name.startsWith('TEXCOORD') && column.a.componentType === 5126) {
        const floats = new Float32Array(column.data.buffer), short = Uint16Array.from(floats, (v) => { if (v < -.01 || v > 1.01) throw new Error(`a place off the painted skin: ${v}`); return Math.round(Math.min(1, Math.max(0, v)) * 65535); });
        return { name, a: { ...column.a, componentType: 5123, normalized: true, min: undefined, max: undefined }, bytes: 4, data: new Uint8Array(short.buffer) };
      }
      return { name, ...column };
    });
    const count = columns[0].a.count, stride = columns.reduce((sum, c) => sum + Math.ceil(c.bytes / 4) * 4, 0), all = new Uint8Array(count * stride), at = views.length;
    let offset = 0;
    for (const { name, a, bytes, data } of columns) {
      for (let i = 0; i < count; i++) all.set(data.subarray(i * bytes, (i + 1) * bytes), i * stride + offset);
      primitive.attributes[name] = accessors.push({ ...a, bufferView: at, byteOffset: offset || undefined }) - 1;
      offset += Math.ceil(bytes / 4) * 4;
    }
    put(all, { byteStride: stride, target: 34962 });
    primitive.indices = keep(primitive.indices);
  }
  for (const skin of json.skins ?? []) if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = keep(skin.inverseBindMatrices);
  for (const clip of json.animations ?? []) for (const sampler of clip.samplers) { sampler.input = keep(sampler.input); sampler.output = keep(sampler.output); }
  for (const material of json.materials ?? []) {
    const skin = material.extras?.skin;
    if (skin) { const v = json.bufferViews[skin.bufferView]; skin.bufferView = put(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)); }
  }
  json.accessors = accessors; json.bufferViews = views; json.buffers = [{ byteLength: size }];
  const body = new Uint8Array(size);
  views.forEach((v, i) => body.set(parts[i], v.byteOffset));
  const text = Buffer.from(JSON.stringify(json));
  if (text.some((c) => c > 127)) throw new Error('its JSON is not plain ASCII');
  return { text: new Uint8Array(text), body };
}

export const smallest = (bytes: Uint8Array) => {
  const all = [constants.Z_DEFAULT_STRATEGY, constants.Z_FILTERED].map((strategy) => deflateRawSync(bytes, { level: 9, memLevel: 9, strategy }));
  return new Uint8Array(all.reduce((a, b) => (b.length < a.length ? b : a)));
};

/** The app's lists of its models' files, by folder: where each is written, and what it says. */
const LISTS = {
  marine: { file: 'marine-files.ts', from: "import type { MarineModel } from '@/lib/swimming';", list: "/** Every animal's model as the app ships it (written by scripts/art/pack-marine.ts with the files themselves: don't edit by hand). */\nexport const MARINE_FILES: Record<MarineModel, number>" },
  macro: { file: 'macro-files.ts', from: "import type { MacroSpecies } from '@/lib/macro-life';", list: "/** Every small reef creature's model as the app ships it (written by scripts/art/pack-marine.ts with the files themselves: don't edit by hand). */\nexport const MACRO_FILES: Record<MacroSpecies, number>" },
} as const;

function pack(folder: keyof typeof LISTS, only?: string[]) {
  const root = resolve(dirname(process.argv[1]), '../..'), from = join(root, 'assets/models', folder), to = join(root, 'assets/baked', folder);
  mkdirSync(to, { recursive: true });
  let was = 0, is = 0, n = 0;
  for (const file of readdirSync(from).filter((f) => f.endsWith('.glb'))) {
    const model = basename(file, '.glb');
    if (only && !only.includes(model)) continue;
    const glb = readFileSync(join(from, file)), { text, body } = forApp(glb, CLIPPED.includes(model)), packed = packMarine(text, body, smallest), back = new Uint8Array(unpackMarine(packed));
    const start = back.length - Math.ceil(body.length / 4) * 4;
    if (Buffer.compare(Buffer.from(back.subarray(20, 20 + text.length)), Buffer.from(text)) || Buffer.compare(Buffer.from(back.subarray(start, start + body.length)), Buffer.from(body))) throw new Error(`${model} does not read back as it was packed`);
    writeFileSync(join(to, `${model}.bin`), packed);
    was += glb.length; is += packed.length; n++;
  }
  // A model that is gone takes its file with it, and the app's list is of those there are: Metro bundles an asset only where a require() names it.
  // (and only of those packed: a model just drawn joins it when it is packed itself)
  const drawn = readdirSync(from).filter((f) => f.endsWith('.glb')).map((f) => basename(f, '.glb')), { file, from: type, list } = LISTS[folder];
  for (const old of readdirSync(to)) if (!drawn.includes(basename(old, '.bin'))) rmSync(join(to, old));
  const models = readdirSync(to).map((f) => basename(f, '.bin'));
  writeFileSync(join(root, 'src/components/home/three', file), `${type}

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles an asset only where a require() names it */
${list} = {
${models.map((m) => `  '${m}': require('@/assets/baked/${folder}/${m}.bin'),`).join('\n')}
};
`);
  if (n) console.log(`${folder}: ${n} models: ${(was / 1e6).toFixed(2)} MB to ${(is / 1e6).toFixed(2)} MB`);
}

function main() {
  const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  for (const folder of ['marine', 'macro'] as const) pack(folder, only);
}
if (process.argv[1] && /pack-marine\.[tj]s$/.test(process.argv[1])) main();
