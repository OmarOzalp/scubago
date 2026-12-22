/**
 * Places on the seabed are kept to a sixteen-thousandth of a unit (a tree is about half a unit high): far finer than a picture shows, and few enough digits
 * that what is worked out ahead of time ships small (seabed-bake.ts, ocean-pack.ts) and is still, number for number, what the code works out.
 */
const PARTS = 16384;
/** A place to the nearest of those parts. */
export const fine = (value: number) => Math.round(value * PARTS) / PARTS + 0; // (never -0)
/** The same, never lower than it was (a floor nothing may sink into). */
export const fineUp = (value: number) => Math.ceil(value * PARTS) / PARTS + 0;

/** `count` fine numbers take this many bytes put away (three each, before they are deflated). */
export const fineBytes = (count: number) => count * 3;
/**
 * Fine numbers put away for deflating: each the step from the one `width` before it (the same coordinate of the last corner), a small step up
 * or down as a small number, low bytes first, then the middle ones, then the high ones. Throws on a number that is not a fine one.
 */
export function putFine(values: ArrayLike<number>, width = 1): Uint8Array {
  const n = values.length, out = new Uint8Array(fineBytes(n));
  for (let i = 0; i < n; i++) {
    const part = values[i] * PARTS, step = part - (i >= width ? values[i - width] * PARTS : 0);
    if (!Number.isInteger(part) || Math.abs(step) >= 1 << 23) throw new Error(`Not a fine number: ${values[i]}`);
    const code = step << 1 ^ step >> 31;
    out[i] = code & 255; out[n + i] = code >> 8 & 255; out[2 * n + i] = code >> 16 & 255;
  }
  return out;
}
/** The numbers back, into `out`. */
export function takeFine<T extends Float64Array | Float32Array | number[]>(bytes: Uint8Array, out: T, width = 1): T {
  const n = bytes.length / 3, last = new Int32Array(width);
  for (let i = 0, k = 0; i < n; i++) {
    const code = bytes[i] | bytes[n + i] << 8 | bytes[2 * n + i] << 16;
    last[k] += code >>> 1 ^ -(code & 1);
    out[i] = last[k] / PARTS;
    if (++k === width) k = 0;
  }
  return out;
}

/** Whole numbers from 0 to 65535 (a mesh's corners by number) put away the same way, two bytes each. */
export function putWhole(values: ArrayLike<number>): Uint8Array {
  const n = values.length, out = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    const step = values[i] - (i ? values[i - 1] : 0), code = (step << 16 >> 16) << 1 ^ (step << 16 >> 31);
    out[i] = code & 255; out[n + i] = code >> 8 & 255;
  }
  return out;
}
export function takeWhole(bytes: Uint8Array, out: number[] | Uint16Array) {
  const n = bytes.length / 2;
  for (let i = 0, last = 0; i < n; i++) { const code = bytes[i] | bytes[n + i] << 8; last = last + (code >>> 1 ^ -(code & 1)) & 65535; out[i] = last; }
  return out;
}
/** Bytes `width` to a texel, each channel by itself, every one the step from the texel to its left. */
export function putBytes(values: Uint8Array, width: number): Uint8Array {
  const n = values.length / width, out = new Uint8Array(values.length);
  for (let k = 0, o = 0; k < width; k++) for (let i = 0; i < n; i++) out[o++] = values[i * width + k] - (i ? values[(i - 1) * width + k] : 0);
  return out;
}
export function takeBytes(bytes: Uint8Array, width: number): Uint8Array {
  const n = bytes.length / width, out = new Uint8Array(bytes.length);
  for (let k = 0, o = 0; k < width; k++) for (let i = 0, last = 0; i < n; i++) { last = last + bytes[o++] & 255; out[i * width + k] = last; }
  return out;
}
