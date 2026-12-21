import { inflate } from './inflate';

/**
 * An animal's painted skin as it ships inside its model (assets/models/marine: `extras.skin` of its material names the bytes): a picture of at most
 * 256 colours, a byte a texel, deflated. Numbers and bytes only, no three.js: written by scripts/art/species/skin-pack.ts, read back by marine-loader.ts.
 *
 * The bytes: the colours first (red, green, blue and opacity as the screen shows them), then the texels, deflated.
 */
export type SkinInfo = { width: number; height: number; colors: number };

/** The picture read back: RGBA bytes, row by row. */
export function readSkin(bytes: Uint8Array, { width, height, colors }: SkinInfo): Uint8Array {
  const texels = inflate(bytes.subarray(colors * 4), width * height), out = new Uint32Array(texels.length);
  const palette = new Uint32Array(bytes.slice(0, colors * 4).buffer);
  for (let i = 0; i < out.length; i++) out[i] = palette[texels[i]];
  return new Uint8Array(out.buffer);
}
