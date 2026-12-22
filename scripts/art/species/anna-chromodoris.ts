/**
 * Anna's chromodoris (Chromodoris annae): a sky-blue back stippled with darker blue, a black line down each side of it, then white, then a broad golden border; two orange
 * horns in front, a plume of orange gills behind, and the blue tail of the foot trailing out past the mantle. Traced from photographs of its back and side.
 */
import { hex, MeshBuilder, mix, smoothstep, TAU, type RGB } from './kit';
import { any, area, lay, lumps, scattered, stroke } from './draw';
import { between, blunted, bone, down, through, tube, v3, type MacroDesign } from './macro-kit';
import { horn, mantle, plume } from './slug-kit';

const SKY = hex('#4f97f0'), BLUE = hex('#2f63d8'), NAVY = hex('#14268a'), BLACK = hex('#07081a'), WHITE = hex('#fbfbff'), GOLD = hex('#ffbd1f'), LEMON = hex('#ffcb35'), ORANGE = hex('#f58a16'), DEEP = hex('#d4600c');

export function buildAnnaChromodoris(): MacroDesign {
  const mesh = new MeshBuilder(), FRONT = .5, LONG = .83;
  /** Sky blue, closely stippled with dark dots. */
  const stippled = (x: number, z: number): RGB => { const d = scattered(x / .0095, z / .0095, 3, .9); return lay(mix(SKY, BLUE, .35 + .35 * lumps(x * 14, z * 9, 4)), NAVY, .3 - d.near, .12, .72); };
  // The black: a line down each flank of the back, a bar across the brow, and three streaks along the middle (s along the mantle, x across).
  const black = any(
    ...[1, -1].map((k) => stroke([[.105, k * .064], [.2, k * .07], [.36, k * .058], [.5, k * .06], [.66, k * .083], [.76, k * .084], [.88, k * .054]], (t) => .0105 * Math.sqrt(Math.max(.05, 1 - (2 * t - 1) ** 6)))),
    stroke([[.062, -.036], [.047, 0], [.062, .036]], .009), area([[.085, 0], [.115, .011], [.16, .001], [.115, -.011]]), stroke([[.33, .002], [.46, -.002]], (t) => .005 * Math.sin(Math.PI * t) + .001), area([[.56, 0], [.6, .006], [.68, .012], [.68, -.012], [.6, -.006]]));
  const back = mantle(mesh, {
    front: FRONT, long: LONG, half: [.112, .116, .108, .104, .116, .13, .134, .124, .11], ends: [.13, .15], high: [.09, .118, .115, .112, .128, .158, .17, .14, .1],
    level: .06, edge: (s, side) => .06 + .029 * Math.sin(s * 23 + (side > 0 ? 0 : 2.4)) * smoothstep(.02, .2, s) * smoothstep(1, .85, s), slope: [.12, .82], cols: 16, rows: 36, texels: [150, 500],
    skin: (s) => (s < .55 ? between('Head', 'Root', s, .12, .5) : { Root: 1 }),
    paint: (s, x, d) => {
      let c = stippled(x, s * LONG);
      c = lay(c, WHITE, .05 - d, .005); c = lay(c, BLACK, black(s, x), .0022);
      const wide = .0285 + .003 * Math.sin(s * 40 + (x > 0 ? 0 : 2)); c = lay(c, mix(GOLD, LEMON, .5 + .5 * lumps(s * 22, x * 9, 6)), wide - d, .004); return lay(c, WHITE, .0032 - d, .0018, .9);
    },
  });

  // The foot under it: blue, with a black band along its side, ending in a tail edged with gold.
  const wide = through([.05, .072, .066, .064, .07, .068, .052, .036, .02, .004], [0, .1, .25, .4, .55, .68, .8, .88, .95, 1]), tall = through([.05, .06, .06, .06, .062, .06, .044, .028, .015, .004], [0, .1, .25, .4, .55, .68, .8, .88, .95, 1]);
  tube(mesh, {
    spine: (t) => v3(.03 * smoothstep(.78, 1, t) ** 1.5, tall(t) * .92, .455 - .955 * t), wide: (t) => wide(t) * blunted(t, .04, .01) + 1e-7, deep: (t) => tall(t) * blunted(t, .04, .01) + 1e-7, sides: 10, rings: [0, .02, .06, .2, .4, .6, .75, .82, .88, .93, .97, 1], mirrored: true, texels: [40, 260],
    skin: (t) => (t < .5 ? between('Head', 'Root', t, .1, .45) : between('Root', 'Tail', t, .8, .92)),
    paint: (t, a) => { const w = down(a); let c = stippled(t * .95, w * .16); c = lay(c, BLACK, .1 - Math.abs(w - .42) - .06 * lumps(t * 14, 1, 2), .03, .95); c = lay(c, WHITE, w - .7, .03); c = lay(c, GOLD, w - .8, .03); c = lay(c, WHITE, t - .93, .02); return lay(c, GOLD, t - .955, .015); },
  });

  // Two horns, and the gills round their pocket.
  let cell: ReturnType<typeof horn> | undefined;
  for (const side of [1, -1]) { const root = back.place(.115, side * .5); cell = horn(mesh, { from: root.clone().add(v3(0, -.012, 0)), to: root.clone().add(v3(side * .038, .118, .03)), thick: .0155, bow: .012, body: ORANGE, ring: DEEP, skin: { Head: 1 }, texels: cell ?? [16, 90] }); }
  const seat = back.place(.745, 0).add(v3(0, -.012, 0)); let leaf: ReturnType<typeof plume> | undefined;
  for (let k = 0; k < 9; k++) {
    const a = TAU * (k + .5) / 9, out = v3(Math.sin(a), 0, Math.cos(a)), long = 1 + .15 * Math.cos(a * 2 + 1);
    leaf = plume(mesh, { from: seat.clone().addScaledVector(out, .012), mid: seat.clone().addScaledVector(out, .02).add(v3(0, .07 * long, 0)), to: seat.clone().addScaledVector(out, .075 * long).add(v3(0, .098 * long, 0)), wide: .02, flat: .55, up: out.clone().negate().add(v3(0, .3, 0)), skin: { Gills: 1 }, texels: leaf ?? [28, 44], rings: 5, paint: (t, w) => mix(mix(ORANGE, LEMON, .5 * smoothstep(.12, 0, Math.min(w, 1 - w))), DEEP, .75 * smoothstep(.2, .8, .5 + .5 * Math.sin(t * 60 + 9 * Math.abs(w - .5)))) });
  }
  return { mesh, bones: [bone('Root', null, 0, 0, 0), bone('Head', 'Root', 0, .06, .2), bone('Gills', 'Root', 0, seat.y, seat.z), bone('Tail', 'Root', 0, .04, -.31)] };
}
