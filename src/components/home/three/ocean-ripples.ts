import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

/**
 * The two small tiles every close-up detail of the ocean and the islands is read from, both 128 texels square and repeating without a seam:
 * made once, in a few milliseconds, from numbers alone (nothing to download, nothing in the app's size). Mipmaps average out what is too
 * fine to show as the camera pulls back, so nothing flickers.
 */
const SIZE = 128, WRAP = SIZE - 1;
/** Numbers from 0 to 1 that look random and are the same every time. */
const randomFrom = (start: number) => () => {
  start = (start + 0x6d2b79f5) | 0;
  let t = Math.imul(start ^ (start >>> 15), 1 | start);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** How many cells of the web there are across the ripples' tile. */
export const WEB_CELLS = 9;
const byte = (value: number) => Math.round(Math.min(255, Math.max(0, value * 255)));

/** One turn of a sine, a value a texel: a wave that repeats across the tile is read from it by whole steps. */
const TURN = Float32Array.from({ length: SIZE }, (_, i) => Math.sin(i / SIZE * Math.PI * 2));

/**
 * Wind ripples: many small waves, each a whole number of times across the tile, most of them running with the wind (down the tile) and the
 * rest fanned out either side of it, their crests drawn up a little sharper than their troughs, as wind-blown water's are.
 */
function rippleHeights() {
  const rand = randomFrom(71203), height = new Float32Array(SIZE * SIZE);
  for (let w = 0; w < 64; w++) {
    const across = 2.2 * 12 ** (w / 63), angle = (rand() + rand() + rand() - 1.5) * 1.35;
    const m = Math.round(Math.sin(angle) * across), n = Math.round(Math.cos(angle) * across) || 1, turn = Math.floor(rand() * SIZE);
    const size = Math.hypot(m, n) ** -1.18 * (.55 + .9 * rand());
    for (let y = 0, k = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, k++) height[k] += size * TURN[(m * x + n * y + turn) & WRAP];
  }
  let top = 0;
  for (const h of height) top = Math.max(top, Math.abs(h));
  for (let k = 0; k < height.length; k++) { const h = height[k] / top; height[k] = h + .45 * h * h; }
  return height;
}

/** For every texel, how far it is from the nearest of `cells` by `cells` scattered points (in cells) and how much farther the next one is: round cells, and the web between them. */
function scattered(cells: number, start: number, each: (texel: number, nearest: number, gap: number) => void) {
  const rand = randomFrom(start), centres = Float32Array.from({ length: cells * cells * 2 }, () => .05 + .9 * rand());
  for (let y = 0, k = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, k++) {
    const u = x * cells / SIZE, v = y * cells / SIZE;
    let first = Infinity, second = Infinity;
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
      const at = 2 * (((j + cells) % cells) * cells + (i + cells) % cells), dx = u - i - centres[at], dy = v - j - centres[at + 1], d = dx * dx + dy * dy;
      if (d < first) { second = first; first = d; } else if (d < second) second = d;
    }
    each(k, Math.sqrt(first), Math.sqrt(second) - Math.sqrt(first));
  }
}

/** Soft cloudy noise: a few sizes of patches laid over each other, the largest `cells` across the tile. */
function clouds(cells: number, octaves: number, start: number, fold = false) {
  const rand = randomFrom(start), out = new Float32Array(SIZE * SIZE);
  let size = .5;
  for (let o = 0; o < octaves; o++, cells *= 2, size *= .55) {
    const grid = Float32Array.from({ length: cells * cells }, rand), at = (x: number, y: number) => grid[(y % cells) * cells + x % cells];
    for (let y = 0, k = 0; y < SIZE; y++) {
      const v = y * cells / SIZE, j = Math.floor(v), dy = v - j, sy = dy * dy * (3 - 2 * dy);
      for (let x = 0; x < SIZE; x++, k++) {
        const u = x * cells / SIZE, i = Math.floor(u), dx = u - i, sx = dx * dx * (3 - 2 * dx);
        const h = (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy;
        out[k] += size * (fold ? 1 - Math.abs(2 * h - 1) : h);
      }
    }
  }
  let low = Infinity, high = -Infinity;
  for (const v of out) { low = Math.min(low, v); high = Math.max(high, v); }
  return out.map((v) => (v - low) / (high - low));
}

let ripples: Uint8Array | undefined, ground: Uint8Array | undefined;
function bakeRipples() {
  const height = rippleHeights(), data = new Uint8Array(SIZE * SIZE * 4), at = (x: number, y: number) => height[(y & WRAP) * SIZE + (x & WRAP)];
  for (let y = 0, k = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, k += 4) {
    data[k] = byte(.5 + 2.4 * (at(x - 1, y) - at(x + 1, y)));
    data[k + 1] = byte(.5 + 1.9 * (at(x, y - 1) - at(x, y + 1)));
    data[k + 2] = byte(.42 + .4 * at(x, y));
  }
  scattered(WEB_CELLS, 40961, (k, _, gap) => { data[4 * k + 3] = byte(1 - gap * 1.55); });
  return data;
}
function bakeGround() {
  const soft = clouds(4, 5, 5077), rock = clouds(5, 5, 90917, true), grain = randomFrom(3319), data = new Uint8Array(SIZE * SIZE * 4);
  for (let k = 0; k < soft.length; k++) { data[4 * k] = byte(soft[k]); data[4 * k + 1] = byte(grain() * .5 + grain() * .5); data[4 * k + 3] = byte(rock[k]); }
  scattered(11, 12289, (k, nearest) => { data[4 * k + 2] = byte(1 - nearest * 1.15); });
  return data;
}

function tile(data: Uint8Array) {
  const texture = new DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
/**
 * The water's tile: RG the ripples' slopes (.5 flat), B their height, A a web of thin bright lines round rounded cells (foam breaks up along
 * it, and two of it moving across each other are the sun's caustics on the sand). Every ocean shares the 64 KiB of bytes and has a texture of its own.
 */
export const createRippleMap = () => tile(ripples ??= bakeRipples());
/** The ground's tile: R soft patches, G fine grain, B rounded lumps (coral heads, pebbles, leaves), A folded rock. Shared bytes, a texture for each who asks. */
export const createGroundMap = () => tile(ground ??= bakeGround());
