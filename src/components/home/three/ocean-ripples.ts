import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

// One tile shared by both surface shaders. Build the height field on a torus
// so the slopes match across the wrap. Mipmaps average out short waves as the
// camera pulls back, keeping distant highlights from flickering.
const SIZE = 128;
let pixels: Uint8Array | undefined;

function bake() {
  let seed = 71203;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const at = (x: number, y: number) => (y & (SIZE - 1)) * SIZE + (x & (SIZE - 1));
  const height = new Float32Array(SIZE * SIZE);
  const data = new Uint8Array(height.length * 4);
  // Periodic value noise at several scales. Each octave has its own grid.
  for (const cells of [4, 8, 16, 32, 64]) {
    const grid = Float32Array.from({ length: cells * cells }, rand);
    const sample = (x: number, y: number) => grid[(y % cells) * cells + x % cells];
    for (let y = 0; y < SIZE; y++) {
      const v = y * cells / SIZE, j = Math.floor(v), dy = v - j, sy = dy * dy * (3 - 2 * dy);
      for (let x = 0; x < SIZE; x++) {
        const u = x * cells / SIZE, i = Math.floor(u), dx = u - i, sx = dx * dx * (3 - 2 * dx);
        const a = sample(i, j) * (1 - sx) + sample(i + 1, j) * sx;
        const b = sample(i, j + 1) * (1 - sx) + sample(i + 1, j + 1) * sx;
        const h = a * (1 - sy) + b * sy, k = at(x, y);
        height[k] += (h - .5) * 16 / cells;
        if (cells === 4) data[4 * k + 2] = h * 255;
      }
    }
  }
  const encode = (s: number) => Math.round(Math.min(255, Math.max(0, 127.5 + s * 255)));
  // Thin films of foam at the boundaries between bubbles. Bake the two
  // nearest jittered centres here instead of searching per fragment on a phone.
  const cells = 12;
  const centres = Float32Array.from({ length: cells * cells * 2 }, () => .1 + .8 * rand());
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const k = 4 * at(x, y);
    data[k] = encode(height[at(x - 1, y)] - height[at(x + 1, y)]);
    data[k + 1] = encode(height[at(x, y - 1)] - height[at(x, y + 1)]);
    const u = x * cells / SIZE, v = y * cells / SIZE;
    let first = Infinity, second = Infinity;
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
        const index = 2 * (((j + cells) % cells) * cells + (i + cells) % cells);
        const dx = u - i - centres[index], dy = v - j - centres[index + 1];
        const d = dx * dx + dy * dy;
        if (d < first) { second = first; first = d; }
        else if (d < second) second = d;
      }
    }
    const gap = Math.sqrt(second) - Math.sqrt(first);
    data[k + 3] = Math.round(255 * Math.max(0, 1 - gap * 6));
  }
  return data;
}

/** RG stores signed surface slopes, B broad swells and A fine foam breakup.
 * Share the 64 KiB of bytes, but let each mounted ocean own its GPU texture. */
export function createRippleMap() {
  const texture = new DataTexture(pixels ??= bake(), SIZE, SIZE);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
