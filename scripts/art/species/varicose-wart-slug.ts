/**
 * Varicose wart slug (Phyllidia varicosa): a firm, high-backed oval, black, with three wavy ridges of pale grey-blue down its back and short ones running out to its hem, set
 * all over with warts capped in golden yellow; two yellow horns in front, and no gills to be seen. Traced from photographs of its side and back.
 */
import { hex, MeshBuilder, mix, smoothstep, type RGB, type Skin } from './kit';
import { any, disc, lay, lumps, mottle, stroke, type Shape } from './draw';
import { between, bone, knob, v3, type MacroDesign } from './macro-kit';
import { horn, mantle } from './slug-kit';

const BLACK = hex('#090a10'), PALE = hex('#b9d3ee'), BLUE = hex('#7fa8d6'), WHITE = hex('#e6f0fa'), GOLD = hex('#ffb414'), LEMON = hex('#ffd44a'), AMBER = hex('#f08c08');

type Wart = readonly [z: number, x: number, r: number];
/** Its warts, down the middle and out to either side: how far back, how far across, how large. No two sides alike. */
const wobble = (i: number, k: number) => { const v = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };
const WARTS: Wart[] = [
  ...Array.from({ length: 10 }, (_, i): Wart => [.13 + i * .081, .008 * wobble(i, 1), .025 + .004 * wobble(i, 2)]),
  ...[1, -1].flatMap((side) => [
    ...Array.from({ length: 9 }, (_, i): Wart => [.15 + i * .086 + .012 * wobble(i, 3 + side), side * (.074 + .008 * wobble(i, 4 + side)), .025 + .005 * wobble(i, 5 + side)]),
    ...Array.from({ length: 8 }, (_, i): Wart => [.155 + i * .098 + .014 * wobble(i, 6 + side), side * (.133 + .01 * wobble(i, 7 + side)) * (i === 0 || i === 7 ? .84 : 1), .021 + .005 * wobble(i, 8 + side)]),
    ...Array.from({ length: 8 }, (_, i): Wart => [.2 + i * .088 + .014 * wobble(i, 9 + side), side * (.18 + .008 * wobble(i, 10 + side)) * (i === 0 || i === 7 ? .9 : 1), .015 + .003 * wobble(i, 11 + side)]),
  ]),
  // (round the two ends)
  [.055, .004, .02], [.075, .06, .019], [.08, -.058, .02], [.105, .118, .017], [.1, -.12, .017], [.925, .052, .02], [.935, -.05, .02], [.955, .002, .018], [.9, .112, .018], [.905, -.108, .017], [.965, .06, .013], [.968, -.055, .013],
];

export function buildVaricoseWartSlug(): MacroDesign {
  const mesh = new MeshBuilder(), skin = (s: number): Skin => (s < .5 ? between('Head', 'Root', s, .1, .45) : { Root: 1 });
  // The pale ridges: along the back through each row of warts, broken here and there; lower down, running out from the warts to the hem.
  const rows = [0, 1, 2].map((k) => WARTS.slice(0, 10).map((_, i) => (k === 0 ? WARTS[i] : WARTS[(k === 1 ? 10 : 35) + Math.min(8, i)])).filter((w, i, all) => i === 0 || w !== all[i - 1]).map(([z, x]) => [z, x] as const));
  const flanks = WARTS.filter(([z, x]) => Math.abs(x) > .1 && z > .12 && z < .88);
  const pale: Shape = any(
    stroke(rows[0], (t) => .022 + .006 * Math.sin(t * 40)), ...[1, 2].flatMap((k) => [stroke(rows[k].slice(0, 4), (t) => .024 + .006 * Math.sin(t * 22)), stroke(rows[k].slice(4), (t) => .024 + .006 * Math.sin(t * 25 + 2))]),
    ...WARTS.map(([z, x, r]) => disc(z, x, r * (Math.abs(x) > .1 ? 1.3 : 1.42))),
    ...flanks.map(([z, x, r], i) => stroke([[z, x], [z + .012 * wobble(i, 21), x * 1.12], [z + .02 * wobble(i, 22), x * 1.32]], (t) => r * (.95 - .35 * t))),
    ...Array.from({ length: 34 }, (_, i) => { const z = .04 + (i >> 1) * .057, side = i & 1 ? 1 : -1; return stroke([[z, side * .175], [z + .01 * wobble(i, 23), side * .235]], .0075); }),
    // the hem's bars where it turns round the head and the tail
    ...Array.from({ length: 22 }, (_, i) => { const end = i < 11 ? 0 : 1, a = ((i % 11) - 5) * .27, z = (r: number) => (end ? 1 - .2 + r * Math.cos(a) : .2 - r * Math.cos(a)); return stroke([[z(.15), Math.sin(a) * .15], [z(.215), Math.sin(a) * .215]], .0075); }));
  const back = mantle(mesh, {
    front: .5, long: 1, half: [.15, .185, .205, .212, .212, .208, .195, .16], ends: [.26, .3], high: [.13, .17, .195, .205, .205, .195, .17, .12], level: .012, edge: (s, side) => .014 + .01 * Math.sin(s * 34 + side), slope: [.12, 1.12], cols: 14, rows: 22, texels: [200, 450], skin,
    paint: (s, x, d) => {
      const up = pale(s, x); let c = lay(BLACK, mix(mix(BLUE, PALE, .55 + .45 * mottle(s * 40, x * 40, 3)), WHITE, .5 * smoothstep(.006, .02, up)), up - .0035 * lumps(s * 70, x * 70, 5), .0028);
      return mix(c, BLUE, .35 * smoothstep(.02, .004, d));
    },
  });
  // The warts stand up out of the skin, pale at the foot, golden on top.
  let cell: ReturnType<typeof knob> | undefined;
  for (const [z, x, r] of WARTS) {
    const q = x / back.half(z), p = back.place(z, q), e = .02, n = back.place(z + e, q).sub(back.place(z - e, q)).cross(back.place(z, Math.min(1, q + e)).sub(back.place(z, q - e))).normalize(); if (n.y < 0) n.negate();
    const big = 1.12 * r;
    cell = knob(mesh, { center: p.addScaledVector(n, -.15 * r), out: n.add(v3(0, .15, 0)), radius: big, height: 1.15, round: 8, skin: skin(z), cell, texels: 40, full: .5, paint: (u, v, d) => { let c: RGB = mix(PALE, WHITE, .4 * smoothstep(1, .7, d)); c = mix(c, BLUE, .4 * smoothstep(.8, 1, d)); c = lay(c, AMBER, .7 + .05 * lumps(u * 4, v * 4, 2) - d, .05); return lay(c, mix(GOLD, LEMON, smoothstep(.45, .05, d)), .6 - d, .1); } });
  }
  let horns: ReturnType<typeof horn> | undefined;
  for (const side of [1, -1]) { const root = back.place(.1, side * .34); horns = horn(mesh, { from: root.clone().add(v3(0, -.012, 0)), to: root.clone().add(v3(side * .03, .075, .045)), thick: .0165, body: GOLD, ring: AMBER, skin: { Horns: 1 }, texels: horns ?? [14, 50], rings: 70 }); }
  return { mesh, bones: [bone('Root', null, 0, 0, 0), bone('Head', 'Root', 0, .06, .22), bone('Horns', 'Head', 0, back.place(.1, 0).y - .03, .4)] };
}
