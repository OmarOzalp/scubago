import type { SkinInfo } from '../../../src/lib/marine-skin';

/** The colours of a picture (RGBA bytes) cut down to 256, and each texel's: a median cut, then a few rounds of moving each colour to the middle of its texels. */
export function packSkin(picture: Uint8Array, width: number, height: number, deflate: (bytes: Uint8Array) => Uint8Array): { info: SkinInfo; bytes: Uint8Array } {
  const count = new Map<number, number>();
  for (let i = 0; i < picture.length; i += 4) {
    const key = picture[i] | picture[i + 1] << 8 | picture[i + 2] << 16 | picture[i + 3] << 24;
    count.set(key, (count.get(key) ?? 0) + 1);
  }
  const WHITE = -1;
  count.delete(WHITE);
  // (the eye tells greens apart best, blues worst)
  const weigh = [.8, 1, .55, .8];
  const colours = [...count].map(([key, n]) => ({ at: [key & 255, key >> 8 & 255, key >> 16 & 255, key >>> 24], n: Math.sqrt(n), key, to: 0 }));
  type Box = typeof colours;
  const spread = (box: Box) => {
    let best = 0, widest = -1;
    for (let c = 0; c < 4; c++) {
      let sum = 0, squares = 0, n = 0;
      for (const { at, n: w } of box) { sum += at[c] * w; squares += at[c] * at[c] * w; n += w; }
      const variance = (squares - sum * sum / n) * weigh[c] * weigh[c];
      if (variance > widest) { widest = variance; best = c; }
    }
    return { channel: best, error: widest };
  };
  const boxes = colours.length ? [{ box: colours, ...spread(colours) }] : [];
  while (boxes.length < 255) {
    boxes.sort((a, b) => b.error - a.error);
    const { box, channel, error } = boxes[0] ?? { box: [], channel: 0, error: 0 };
    if (error <= .01 || box.length < 2) break;
    box.sort((a, b) => a.at[channel] - b.at[channel]);
    const total = box.reduce((sum, { n }) => sum + n, 0);
    let half = 0, cut = 0;
    while (cut < box.length - 1 && half + box[cut].n < total / 2) half += box[cut++].n;
    cut = Math.max(1, cut);
    const parts = [box.slice(0, cut), box.slice(cut)];
    boxes.splice(0, 1, ...parts.map((part) => ({ box: part, ...spread(part) })));
  }
  let palette = boxes.map(({ box }) => [0, 1, 2, 3].map((c) => box.reduce((s, { at, n }) => s + at[c] * n, 0) / box.reduce((s, { n }) => s + n, 0)));
  const nearest = (at: number[]) => {
    let best = 0, least = Infinity;
    for (let k = 0; k < palette.length; k++) {
      let d = 0;
      for (let c = 0; c < 4; c++) { const e = (at[c] - palette[k][c]) * weigh[c]; d += e * e; }
      if (d < least) { least = d; best = k; }
    }
    return best;
  };
  for (let round = 0; round < 4; round++) {
    const sums = palette.map(() => [0, 0, 0, 0, 0]);
    for (const colour of colours) {
      const sum = sums[colour.to = nearest(colour.at)];
      for (let c = 0; c < 4; c++) sum[c] += colour.at[c] * colour.n;
      sum[4] += colour.n;
    }
    palette = palette.map((was, k) => (sums[k][4] ? [0, 1, 2, 3].map((c) => sums[k][c] / sums[k][4]) : was));
  }
  // Dark to light, so that neighbours on the skin are neighbours here too, after plain white (what is not on the picture).
  const order = palette.map((_, k) => k).sort((a, b) => (palette[a][0] * .3 + palette[a][1] * .6 + palette[a][2] * .1) - (palette[b][0] * .3 + palette[b][1] * .6 + palette[b][2] * .1));
  const rank = new Map(order.map((k, i) => [k, i + 1]));
  const index = new Map<number, number>([[WHITE, 0]]);
  for (const colour of colours) index.set(colour.key, rank.get(nearest(colour.at))!);
  const colors = palette.length + 1, texels = new Uint8Array(width * height);
  for (let i = 0; i < texels.length; i++) texels[i] = index.get(picture[i * 4] | picture[i * 4 + 1] << 8 | picture[i * 4 + 2] << 16 | picture[i * 4 + 3] << 24)!;
  const packed = deflate(texels), bytes = new Uint8Array(colors * 4 + packed.length);
  bytes.set([255, 255, 255, 255]);
  order.forEach((k, i) => bytes.set(palette[k].map(Math.round), (i + 1) * 4));
  bytes.set(packed, colors * 4);
  return { info: { width, height, colors }, bytes };
}
