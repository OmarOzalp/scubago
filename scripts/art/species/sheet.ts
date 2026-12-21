/**
 * An animal's skin: the one picture its painted parts share (its body's flank, each fin, its eye), drawn at `npm run build:species` from
 * the designs' own paint functions, a texel at a time, so a stripe is as crisp as the design says and not as coarse as the mesh under it.
 * Each part is a cell; the cells are packed side by side when the model is done, and the picture is kept as at most 256 colours and one
 * byte a texel, deflated (src/lib/marine-skin.ts reads it back).
 */
import { deflateRawSync } from 'node:zlib';
import type { SkinInfo } from '../../../src/lib/marine-skin';
import { packSkin } from './skin-pack';

type Colour = readonly number[];
/** Paints a cell: the linear colour (and its opacity, 1 if left out) at `u` across it and `v` down it, 0 to 1 each. */
export type Paint = (u: number, v: number) => Colour;
export type Cell = { width: number; height: number; paint: Paint; /** Draws over the painted cell, once: linear RGBA floats, row by row. */ over: ((texels: Float32Array, cell: Cell) => void)[]; x: number; y: number };

/** Texels a unit of length (an animal is about one unit long). */
export const DENSITY = 440;
/** The picture's width, and the texels each cell is spread past its edges so that no neighbour bleeds in where it is drawn small. */
const WIDTH = 512, GUTTER = 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const toDisplay = (v: number) => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);

export class Sheet {
  cells: Cell[] = [];
  /** A cell for a part `across` by `down` units, painted by `paint`; `size` gives its texels outright. */
  cell(across: number, down: number, paint: Paint, size?: readonly [number, number]): Cell {
    const [width, height] = size ?? [clamp(Math.round(across * DENSITY), 6, 200), clamp(Math.round(down * DENSITY), 6, 150)];
    const cell: Cell = { width, height, paint, over: [], x: 0, y: 0 };
    this.cells.push(cell);
    return cell;
  }

  private draw(cell: Cell) {
    const { width, height } = cell, texels = new Float32Array(width * height * 4);
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        // (four places in each texel, so that a crisp edge between two colours is drawn smooth, not in steps)
        const k = (j * width + i) * 4;
        for (const [a, b] of [[-.25, -.25], [.25, -.25], [-.25, .25], [.25, .25]]) {
          const c = cell.paint(clamp((i + a) / (width - 1), 0, 1), clamp((j + b) / (height - 1), 0, 1)), o = (c[3] ?? 1) / 4;
          texels[k] += c[0] * o; texels[k + 1] += c[1] * o; texels[k + 2] += c[2] * o; texels[k + 3] += o;
        }
        const o = Math.max(1e-6, texels[k + 3]);
        texels[k] /= o; texels[k + 1] /= o; texels[k + 2] /= o;
      }
    }
    for (const over of cell.over) over(texels, cell);
    // Kept as the screen shows it, a byte a channel.
    const bytes = new Uint8Array(width * height * 4);
    for (let i = 0; i < texels.length; i++) bytes[i] = Math.round(255 * clamp(i % 4 === 3 ? texels[i] : toDisplay(texels[i]), 0, 1));
    return bytes;
  }

  /** Draw every cell and pack them: the picture, its colours chosen, deflated. Cells drawn alike (a pair of fins) are kept once. */
  finish(): { info: SkinInfo; bytes: Uint8Array } {
    const drawn = new Map<string, Cell>(), pictures = new Map<Cell, Uint8Array>(), same = new Map<Cell, Cell>();
    for (const cell of this.cells) {
      const bytes = this.draw(cell), key = `${cell.width}x${cell.height}:${Buffer.from(bytes.map((b) => b >> 2)).toString('base64')}`, twin = drawn.get(key);
      if (twin) same.set(cell, twin); else { drawn.set(key, cell); pictures.set(cell, bytes); }
    }
    // Shelves, tallest first; a corner of plain white for what is not on the picture.
    let x = 8, y = 0, shelf = 0;
    for (const cell of [...pictures.keys()].sort((a, b) => b.height - a.height)) {
      const w = cell.width + 2 * GUTTER, h = cell.height + 2 * GUTTER;
      if (x + w > WIDTH) { y += shelf; x = 0; shelf = 0; }
      cell.x = x + GUTTER; cell.y = y + GUTTER;
      x += w; shelf = Math.max(shelf, h);
    }
    const height = Math.ceil((y + Math.max(shelf, 8)) / 4) * 4, picture = new Uint8Array(WIDTH * height * 4).fill(255);
    for (const [cell, bytes] of pictures) {
      for (let j = -GUTTER; j < cell.height + GUTTER; j++) for (let i = -GUTTER; i < cell.width + GUTTER; i++) {
        const from = (clamp(j, 0, cell.height - 1) * cell.width + clamp(i, 0, cell.width - 1)) * 4;
        picture.set(bytes.subarray(from, from + 4), ((cell.y + j) * WIDTH + cell.x + i) * 4);
      }
    }
    for (const [cell, twin] of same) { cell.x = twin.x; cell.y = twin.y; }
    this.height = height;
    return packSkin(picture, WIDTH, height, (bytes) => deflateRawSync(bytes, { level: 9 }));
  }

  private height = 0;
  /** Where on the finished picture a place on a cell is, 0 to 1 each way (null: the white corner). */
  uv(place: [cell: Cell, u: number, v: number] | null): [number, number] {
    if (!place) return [3 / WIDTH, 3 / this.height];
    const [cell, u, v] = place;
    return [(cell.x + .5 + clamp(u, 0, 1) * (cell.width - 1)) / WIDTH, (cell.y + .5 + clamp(v, 0, 1) * (cell.height - 1)) / this.height];
  }
}
