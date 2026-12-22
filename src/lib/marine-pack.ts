import { inflate } from './inflate';

/**
 * An animal's model as the app ships it (assets/baked/marine, made from assets/models/marine by scripts/art/pack-marine.ts): the same glTF, put
 * away small. Its numbers lie in columns (every corner's x, then every y...), each the step from the one before, low bytes and high bytes
 * apart, and all of it deflated; the painted skin, deflated already (marine-skin.ts), follows as it is. `unpackMarine` puts the
 * GLB back together byte for byte as it was packed, for three's own loader to read. Numbers and bytes only, no three.js.
 *
 * A file: 'SMPK', then four lengths (the JSON's, deflated and not; the columns', deflated and not), the JSON, the columns, the skin.
 */
const MAGIC = 0x4b504d53; // 'SMPK'
const HEAD = 20;

type Accessor = { bufferView: number; byteOffset?: number; componentType: number; count: number; type: keyof typeof WIDTH };
type View = { byteOffset?: number; byteLength: number; byteStride?: number };
export type PackedJson = { accessors: Accessor[]; bufferViews: View[]; buffers: { byteLength: number }[] };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as const;
const BYTES: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

/** Every accessor's columns, in order: where each one's first number is in the GLB's body, how many there are, how far apart, and how many bytes each takes. */
function* columns({ accessors, bufferViews }: PackedJson) {
  for (const { bufferView, byteOffset = 0, componentType, count, type } of accessors) {
    const view = bufferViews[bufferView], bytes = BYTES[componentType], width = WIDTH[type], stride = view.byteStride ?? width * bytes, from = (view.byteOffset ?? 0) + byteOffset;
    for (let k = 0; k < width; k++) yield { at: from + k * bytes, count, stride, bytes };
  }
}

/** The columns of a GLB's body, ready to be deflated. */
export function putColumns(json: PackedJson, body: Uint8Array): Uint8Array {
  let size = 0;
  for (const { count, bytes } of columns(json)) size += count * bytes;
  const out = new Uint8Array(size);
  let o = 0;
  for (const { at, count, stride, bytes } of columns(json)) {
    let last = 0;
    for (let i = 0; i < count; i++) {
      const p = at + i * stride;
      if (bytes === 4) { for (let b = 0; b < 4; b++) out[o + b * count + i] = body[p + b]; continue; }
      // (a step up or down of a few either way is a small number either way: 0, -1, 1, -2, 2 as 0, 1, 2, 3, 4)
      const bits = bytes * 8, value = bytes === 1 ? body[p] : body[p] | body[p + 1] << 8, step = (value - last) << (32 - bits) >> (32 - bits), code = step << 1 ^ step >> 31;
      last = value;
      out[o + i] = code & 255;
      if (bytes === 2) out[o + count + i] = code >> 8 & 255;
    }
    o += count * bytes;
  }
  return out;
}

/** The body put back from its columns (what no accessor reads, the skin, is left empty). */
export function takeColumns(json: PackedJson, packed: Uint8Array, body: Uint8Array) {
  let o = 0;
  for (const { at, count, stride, bytes } of columns(json)) {
    let last = 0;
    if (bytes === 4) for (let i = 0; i < count; i++) for (let b = 0; b < 4; b++) body[at + i * stride + b] = packed[o + b * count + i];
    else for (let i = 0, p = at; i < count; i++, p += stride) {
      const code = bytes === 1 ? packed[o + i] : packed[o + i] | packed[o + count + i] << 8;
      last = last + (code >>> 1 ^ -(code & 1)) | 0;
      body[p] = last & 255;
      if (bytes === 2) body[p + 1] = last >> 8 & 255;
    }
    o += count * bytes;
  }
}

/** The bytes of a GLB from its JSON (as text) and body. */
export function glbOf(text: Uint8Array, bodySize: number): { glb: Uint8Array; body: Uint8Array } {
  const head = Math.ceil(text.length / 4) * 4, size = Math.ceil(bodySize / 4) * 4, glb = new Uint8Array(28 + head + size), view = new DataView(glb.buffer);
  glb.fill(0x20, 20, 20 + head);
  glb.set(text, 20);
  [0x46546c67, 2, glb.length, head, 0x4e4f534a].forEach((v, i) => view.setUint32(i * 4, v, true));
  view.setUint32(20 + head, size, true);
  view.setUint32(24 + head, 0x004e4942, true);
  return { glb, body: glb.subarray(28 + head) };
}

/** A model's file from its glTF: `text` its JSON (ASCII; the skin's view, if it has one, the last), `body` its bytes. */
export function packMarine(text: Uint8Array, body: Uint8Array, deflate: (bytes: Uint8Array) => Uint8Array): Uint8Array {
  const json = JSON.parse(textOf(text)) as PackedJson, plain = putColumns(json, body), [small, columnsSmall] = [deflate(text), deflate(plain)], skin = skinOf(json);
  const out = new Uint8Array(HEAD + small.length + columnsSmall.length + (skin ? skin.byteLength : 0)), view = new DataView(out.buffer);
  [MAGIC, small.length, text.length, columnsSmall.length, plain.length].forEach((v, i) => view.setUint32(i * 4, v, true));
  out.set(small, HEAD);
  out.set(columnsSmall, HEAD + small.length);
  if (skin) out.set(body.subarray(skin.byteOffset ?? 0, (skin.byteOffset ?? 0) + skin.byteLength), HEAD + small.length + columnsSmall.length);
  return out;
}
const textOf = (bytes: Uint8Array) => { let out = ''; for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]); return out; };
/** The view no accessor reads: the painted skin's. */
const skinOf = ({ accessors, bufferViews }: PackedJson): View | undefined => bufferViews.find((_, i) => !accessors.some((a) => a.bufferView === i));

/** The GLB a model's file holds. */
export function unpackMarine(source: ArrayBuffer | Uint8Array): ArrayBuffer {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
  const word = (i: number) => (bytes[i * 4] | bytes[i * 4 + 1] << 8 | bytes[i * 4 + 2] << 16 | bytes[i * 4 + 3] << 24) >>> 0;
  if (bytes.length < HEAD || word(0) !== MAGIC) throw new Error('Not an animal’s model');
  const small = word(1), columnsAt = HEAD + small, skinAt = columnsAt + word(3);
  if (skinAt > bytes.length) throw new Error('An animal’s model is cut short');
  const text = inflate(bytes.subarray(HEAD, columnsAt), word(2)), json = JSON.parse(textOf(text)) as PackedJson, { glb, body } = glbOf(text, json.buffers[0].byteLength), skin = skinOf(json);
  takeColumns(json, inflate(bytes.subarray(columnsAt, skinAt), word(4)), body);
  if (skin) {
    if (skinAt + skin.byteLength > bytes.length) throw new Error('An animal’s model is cut short');
    body.set(bytes.subarray(skinAt, skinAt + skin.byteLength), skin.byteOffset ?? 0);
  }
  return glb.buffer as ArrayBuffer;
}
