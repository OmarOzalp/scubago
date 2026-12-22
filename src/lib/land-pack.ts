import { inflate } from './inflate';

/**
 * The islands' land as it ships with the app: every mesh of an island (its ground, its rocks, what is built on it), the plants and corals each
 * place is planted from, where each of them stands, and how the sun and the sky reach the ground. All of it is made ahead of time by
 * `npm run build:land` (scripts/art/land), so a phone only reads it back: numbers and bytes here, no three.js.
 *
 * A mesh's corners are whole numbers of `STEP` units, its normals and colours a byte each; every number is written as its difference from the one
 * before, in planes of bytes, which deflate shrinks to about a third. Each part is deflated by itself, so it can be read when it is wanted.
 *
 * A file: 'LAND', a version, the length of a JSON header, the header, then the parts, one after another.
 */
const MAGIC = 0x444e414c, VERSION = 1;
/** The finest step a corner is placed by (units): a quarter of a thousandth. */
export const STEP = 1 / 4096;

export type LandMesh = { position: Float32Array; normal: Int8Array; color: Uint8Array; index: Uint16Array };
/** Where things stand: a list of numbers for each, `stride` a thing (what they mean is the reader's: land-meshes.ts). */
export type LandList = { stride: number; values: Float32Array };
/** How much of the sun and of the open sky reaches the ground, seen from above over the area `x0, z0, width, depth` (units): two bytes a texel, sun then sky. */
export type LandShade = { columns: number; rows: number; area: readonly [number, number, number, number]; data: Uint8Array };
export type LandPack = { meshes: Record<string, LandMesh>; lists: Record<string, LandList>; shades: Record<string, LandShade> };
/** A pack as it is read: what is in it, and each part read out of it when it is asked for (afresh each time: whoever asks keeps it). */
export type LandReader = {
  meshes: readonly string[]; lists: readonly string[]; shades: readonly string[];
  mesh(name: string): LandMesh; list(name: string): LandList; shade(name: string): LandShade;
};
type Part = { at: number; bytes: number; size: number };
type Header = {
  meshes: Record<string, Part & { vertices: number; indices: number }>;
  lists: Record<string, Part & { stride: number; count: number }>;
  shades: Record<string, Part & { columns: number; rows: number; area: [number, number, number, number] }>;
};

const zigzag = (v: number) => (v << 1) ^ (v >> 31), unzigzag = (v: number) => (v >>> 1) ^ -(v & 1);

/** Numbers as differences from the tuple before, in planes of `bytes` bytes (low first) a component. */
function planes(values: ArrayLike<number>, stride: number, bytes: number) {
  const count = values.length / stride, out = new Uint8Array(values.length * bytes);
  let at = 0;
  for (let c = 0; c < stride; c++) {
    let last = 0;
    for (let i = 0; i < count; i++) {
      const v = values[i * stride + c], d = zigzag(v - last);
      last = v;
      if (d >= 256 ** bytes) throw new Error(`land pack: a step of ${v - last} does not fit ${bytes} bytes`);
      for (let b = 0; b < bytes; b++) out[at + b * count + i] = (d >>> (8 * b)) & 255;
    }
    at += bytes * count;
  }
  return out;
}
function unplane(source: Uint8Array, from: number, out: { [n: number]: number; length: number }, stride: number, bytes: number, scale = 1) {
  const count = out.length / stride;
  let at = from;
  for (let c = 0; c < stride; c++) {
    let last = 0;
    for (let i = 0; i < count; i++) {
      let d = source[at + i];
      for (let b = 1; b < bytes; b++) d |= source[at + b * count + i] << (8 * b);
      last += unzigzag(d);
      out[i * stride + c] = last * scale;
    }
    at += bytes * count;
  }
  return at;
}

export function writeLandPack(pack: LandPack, compress: (bytes: Uint8Array) => Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [], header: Header = { meshes: {}, lists: {}, shades: {} };
  let at = 0;
  const put = (...sections: Uint8Array[]): Part => {
    const size = sections.reduce((sum, s) => sum + s.length, 0), body = new Uint8Array(size);
    let to = 0;
    for (const s of sections) { body.set(s, to); to += s.length; }
    const packed = compress(body), part = { at, bytes: packed.length, size };
    parts.push(packed);
    at += packed.length;
    return part;
  };
  for (const [name, mesh] of Object.entries(pack.meshes)) {
    const vertices = mesh.position.length / 3;
    if (vertices > 65535) throw new Error(`land pack: ${name} has ${vertices} corners, more than an index can name`);
    header.meshes[name] = { ...put(planes(Array.from(mesh.position, (v) => Math.round(v / STEP)), 3, 3), planes(mesh.normal, 3, 2), planes(mesh.color, 4, 2), planes(mesh.index, 3, 3)), vertices, indices: mesh.index.length };
  }
  for (const [name, { stride, values }] of Object.entries(pack.lists)) header.lists[name] = { ...put(planes(Array.from(values, (v) => Math.round(v / STEP)), stride, 4)), stride, count: values.length / stride };
  for (const [name, { columns, rows, area, data }] of Object.entries(pack.shades)) header.shades[name] = { ...put(planes(data, 2, 2)), columns, rows, area: [...area] };
  const json = JSON.stringify(header), bytes = new Uint8Array(12 + json.length + at), view = new DataView(bytes.buffer);
  view.setUint32(0, MAGIC, true); view.setUint32(4, VERSION, true); view.setUint32(8, json.length, true);
  for (let i = 0; i < json.length; i++) bytes[12 + i] = json.charCodeAt(i);
  let to = 12 + json.length;
  for (const part of parts) { bytes.set(part, to); to += part.length; }
  return bytes;
}

/** A pack from its file's bytes. Throws on anything else, a file cut short included. */
export function readLandPack(source: ArrayBuffer | Uint8Array): LandReader {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(source), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 12 || view.getUint32(0, true) !== MAGIC) throw new Error('Not a land pack');
  if (view.getUint32(4, true) !== VERSION) throw new Error(`Land pack version ${view.getUint32(4, true)}, not ${VERSION}`);
  const length = view.getUint32(8, true);
  let json = '';
  for (let i = 0; i < length; i++) json += String.fromCharCode(bytes[12 + i]);
  const header = JSON.parse(json) as Header, start = 12 + length;
  const body = <T extends Part>(of: Record<string, T>, name: string) => {
    const part = of[name];
    if (!part) throw new Error(`land pack: there is no ${name} in it`);
    if (start + part.at + part.bytes > bytes.byteLength) throw new Error('land pack: the file is cut short');
    return { part, data: inflate(bytes.subarray(start + part.at, start + part.at + part.bytes), part.size) };
  };
  return {
    meshes: Object.keys(header.meshes), lists: Object.keys(header.lists), shades: Object.keys(header.shades),
    mesh(name) {
      const { part: { vertices, indices }, data } = body(header.meshes, name);
      const mesh = { position: new Float32Array(vertices * 3), normal: new Int8Array(vertices * 3), color: new Uint8Array(vertices * 4), index: new Uint16Array(indices) };
      let at = unplane(data, 0, mesh.position, 3, 3, STEP);
      at = unplane(data, at, mesh.normal, 3, 2);
      at = unplane(data, at, mesh.color, 4, 2);
      unplane(data, at, mesh.index, 3, 3);
      return mesh;
    },
    list(name) {
      const { part: { stride, count }, data } = body(header.lists, name), values = new Float32Array(stride * count);
      unplane(data, 0, values, stride, 4, STEP);
      return { stride, values };
    },
    shade(name) {
      const { part: { columns, rows, area }, data } = body(header.shades, name), texels = new Uint8Array(columns * rows * 2);
      unplane(data, 0, texels, 2, 2);
      return { columns, rows, area, data: texels };
    },
  };
}
