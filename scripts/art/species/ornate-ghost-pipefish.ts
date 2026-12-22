/**
 * Ornate ghost pipefish (Solenostomus paradoxus): a long straight snout, as long as the head and shoulders behind it; a thin body that ends in a narrow stalk; and on it four great
 * fans: one standing on the back, a pair spread below, and the round tail, all drawn out into finger-like points. Black to dark red, sown with white dots, the fans streaked with
 * orange and glazed with clear silver windows, and a fringe of little filaments all along it. Traced from photographs of its side.
 */
import { Vector3 } from 'three';
import { clamp, hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA, type Skin } from './kit';
import { any, area, lay, lumps, scattered, stroke, type Shape, type XY } from './draw';
import { between, blunted, bone, cutout, down, knob, through, tube, v3, type MacroDesign } from './macro-kit';

const BLACK = hex('#1d0b12'), MAROON = hex('#4b101c'), WINE = hex('#7d1a24'), WHITE = hex('#fff3e4'), ORANGE = hex('#ff5a24'), SILVER = hex('#c9c6d2'), INK = hex('#060304'), GOLD = hex('#e9b56a');

/** A place read off the photograph (shares of its width, y down) on the model. */
const S = 1.1, at = (x: number, y: number, side = 0) => v3(side * S, (.335 - y) * S, (.5 - x) * S);
/** The back's and the belly's outlines without the filaments, and half the width. */
const RIBS: readonly (readonly [x: number, top: number, under: number, wide: number])[] = [
  [.078, .378, .41, .008], [.09, .379, .423, .011], [.115, .395, .422, .0095], [.16, .389, .414, .0095], [.21, .377, .403, .0105], [.255, .357, .392, .014], [.285, .333, .386, .02], [.315, .312, .378, .025],
  [.355, .301, .37, .026], [.4, .299, .372, .027], [.44, .297, .386, .031], [.478, .29, .394, .034], [.505, .3, .372, .03], [.54, .306, .353, .023], [.59, .307, .35, .021], [.625, .304, .364, .021], [.65, .288, .386, .02], [.68, .283, .39, .018],
  [.7, .31, .362, .013], [.725, .329, .355, .011], [.76, .33, .353, .009],
];
const at0 = RIBS[0][0], long = RIBS[RIBS.length - 1][0] - at0, places = RIBS.map((r) => (r[0] - at0) / long), top = through(RIBS.map((r) => r[1]), places), under = through(RIBS.map((r) => r[2]), places), half = through(RIBS.map((r) => r[3]), places);
const xAt = (t: number) => at0 + long * t;

/** A fan's sheet: an outline and the points drawn out of it. */
const fan = (outline: readonly XY[], points: readonly (readonly XY[])[]): Shape => any(area(outline), ...points.map((p) => stroke(p, (t) => .0072 * (1 - .55 * t))));
/** Its colours: dark rays from the root, orange streaks along them, silver windows, the points black. */
const glazed = (shape: Shape, root: XY, core: Shape, seed: number) => (x: number, y: number): RGBA => {
  const inside = shape(x, y), dx = x - root[0], dy = y - root[1], r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  let c: RGB = mix(WINE, MAROON, .5 + .5 * Math.sin(a * 38)); c = mix(c, BLACK, .55 * smoothstep(.1, .03, r) + .75 * smoothstep(.004, -.012, core(x, y)));
  const pane = lumps(a * 9 + seed, r * 58, seed) - .42 - .5 * smoothstep(.06, .03, r) - .9 * smoothstep(.014, .004, core(x, y)), ring = Math.abs(pane);
  c = lay(c, SILVER, pane, .06, .75); c = lay(c, WHITE, .07 - ring, .05, .55);
  const dash = scattered(a * 5.2 * Math.max(.5, r / .08), r / .03, seed, .8);
  if (dash.own > .3) c = lay(c, ORANGE, .27 - dash.near, .06, (1 - smoothstep(-.1, .1, pane)) * smoothstep(-.006, .004, core(x, y)));
  const dot = scattered(x / .011, y / .011, seed + 4, .9); if (dot.own > .72 && core(x, y) > 0) c = lay(c, WHITE, .2 - dot.near, .08, .9);
  return [...c, smoothstep(-.0012, .0012, inside) * (1 - .3 * smoothstep(0, .2, pane))];
};

export function buildOrnateGhostPipefish(): MacroDesign {
  const mesh = new MeshBuilder(), skin = (t: number): Skin => (t < .5 ? between('Head', 'Root', t, .24, .42) : between('Root', 'Tail', t, .72, .98));
  tube(mesh, {
    spine: (t) => at(xAt(t), (top(t) + under(t)) / 2), deep: (t) => Math.max(1e-7, (under(t) - top(t)) / 2 * S * blunted(t, .006, 1e-6)), wide: (t) => Math.max(1e-7, half(t) * S * blunted(t, .006, 1e-6)),
    rings: [0, .004, .02, .06, .13, .2, .26, .31, .35, .39, .44, .5, .55, .59, .63, .68, .74, .79, .83, .865, .895, .925, .955, 1], sides: 10, mirrored: true, texels: [64, 420], skin: (t) => skin(t),
    paint: (t, a) => {
      const x = xAt(t), g = 1.5 * (half(t) + (under(t) - top(t)) / 2), w = down(a) * g; let c = mix(BLACK, MAROON, .45 + .5 * lumps(x * 26, w * 30, 3));
      c = mix(c, WINE, .5 * smoothstep(.36, .5, x) * smoothstep(.12, .7, down(a)));
      // White dots in rows across it, close-set; orange dashes among them behind the head.
      const row = x / .0128, dot = Math.hypot((row - Math.round(row)) * 1.1, ((w / .0135 + .5 * (Math.round(row) & 1)) % 1) - .5), own = lumps(Math.round(row) * 1.7, w * 60, 7);
      c = lay(c, WHITE, .23 - dot, .09, own > -.35 ? .95 : 0);
      const dash = scattered(x / .034, w / .02, 12, .7); if (x > .42 && dash.own > .6) c = lay(c, ORANGE, .24 - dash.near, .07);
      return lay(c, INK, .0045 - Math.abs(x - at0), .002);
    },
  });

  // The filaments: a fringe along the back, one under the belly, and one out from each flank.
  const hairs = (line: (x: number) => number, sign: number, from: number, to: number, gap: number, tall: (x: number) => number, seed: number): Shape => {
    const list: Shape[] = [];
    for (let i = 0, x = from; x < to; i++, x += gap * (.75 + .5 * Math.abs(Math.sin(i * 7.3 + seed)))) { const h = tall(x) * (.6 + .5 * Math.abs(Math.sin(i * 3.7 + seed * 2))), lean = .35 * Math.sin(i * 2.1 + seed), y = line(x); list.push(stroke([[x, y - sign * .006], [x + lean * h * .5, y + sign * h * .6], [x + lean * h, y + sign * h]], (t) => .0034 * (1 - .4 * t))); }
    return any(...list);
  };
  const t = (x: number) => clamp((x - at0) / long), back = (x: number) => top(t(x)), belly = (x: number) => under(t(x));
  const strip = (shape: Shape, y0: number, y1: number, place: (x: number, y: number) => Vector3, cols: number) => cutout(mesh, { box: [.07, y0, .73, y1], place, cols, rows: 1, texels: [330, Math.round((y1 - y0) * 520)], skin: (x) => skin(t(x)), paint: (x, y) => [...mix(BLACK, MAROON, .5), smoothstep(-.001, .001, shape(x, y))] });
  strip(hairs(back, -1, .082, .72, .0165, (x) => (x < .26 ? .016 : x < .62 ? .034 : .02), 1), .245, .41, (x, y) => at(x, y), 1);
  strip(hairs(belly, 1, .085, .71, .021, (x) => (x > .13 && x < .3 ? .046 : .026), 4), .345, .455, (x, y) => at(x, y), 1);
  const flank = hairs(() => 0, 1, .12, .7, .022, (x) => (x > .3 && x < .52 ? .034 : .022), 9); let cell: ReturnType<typeof cutout> | undefined;
  for (const side of [1, -1]) cell = cutout(mesh, { box: [.1, -.008, .7, .04], cols: 9, rows: 1, texels: cell ?? [300, 25], paint: (x, y) => [...mix(BLACK, MAROON, .5), smoothstep(-.001, .001, flank(x, y))], skin: (x) => skin(t(x)), place: (x, y) => at(x, (back(x) + belly(x)) / 2 - .006 - y * .35, side * (half(t(x)) * .92 + y * .94)) });

  // The fan on its back.
  const sailCore = area([[.478, .3], [.495, .2], [.503, .15], [.52, .118], [.56, .112], [.598, .118], [.612, .15], [.605, .19], [.568, .222], [.533, .262], [.512, .3]]);
  const sail = any(sailCore, fan([[.48, .3], [.5, .18], [.56, .12], [.6, .16], [.52, .28]], [[[.507, .15], [.505, .125], [.518, .098]], [[.54, .122], [.553, .1], [.574, .08]], [[.573, .118], [.588, .098], [.606, .08]], [[.598, .13], [.618, .118], [.642, .113]], [[.606, .142], [.625, .145], [.643, .146]], [[.6, .182], [.62, .186], [.645, .197]], [[.578, .21], [.6, .22], [.627, .229]], [[.545, .235], [.565, .24], [.585, .249]], [[.495, .21], [.488, .195], [.493, .183]], [[.527, .255], [.545, .255], [.573, .259]]]));
  cutout(mesh, { box: [.47, .07, .655, .305], cols: 3, rows: 4, texels: [104, 132], paint: glazed(sail, [.49, .31], sailCore, 2), skin: () => ({ Root: 1 }), place: (x, y) => at(x, y, .16 * (x - .54) * smoothstep(.3, .1, y) + .012 * Math.sin((x - .47) * 45) * smoothstep(.28, .15, y)) });

  // The pair below, spread out to the sides like open hands.
  const palmCore = area([[.452, .392], [.445, .425], [.41, .452], [.415, .495], [.44, .535], [.49, .56], [.54, .545], [.572, .51], [.58, .475], [.553, .44], [.515, .415], [.492, .392]]);
  const palm = any(palmCore, fan([[.455, .4], [.43, .47], [.5, .54], [.56, .48], [.49, .4]], [[[.42, .465], [.392, .476], [.366, .492]], [[.432, .44], [.41, .443], [.394, .455]], [[.435, .515], [.432, .535], [.43, .552]], [[.455, .54], [.452, .557], [.449, .57]], [[.497, .55], [.5, .57], [.5, .588]], [[.532, .54], [.548, .567], [.557, .592]], [[.555, .525], [.58, .555], [.598, .575]], [[.565, .5], [.587, .507], [.605, .515]], [[.57, .485], [.594, .488], [.617, .488]], [[.548, .445], [.56, .438], [.573, .438]]]));
  let hand: ReturnType<typeof cutout> | undefined;
  for (const side of [1, -1]) hand = cutout(mesh, { box: [.36, .385, .625, .6], cols: 4, rows: 4, texels: hand ?? [148, 122], paint: glazed(palm, [.473, .38], palmCore, 5), skin: () => ({ [side > 0 ? 'FinL' : 'FinR']: 1 }), place: (x, y) => { const d = (y - .39) / .2; return at(x, .383 + .2 * d * (.72 - .12 * d), side * (.021 + .2 * d * (.72 + .1 * d) + .012 * Math.sin((x - .36) * 40) * d)); } });

  // The tail: a round fan, a little hollow.
  const tailCore = area([[.748, .325], [.775, .305], [.81, .292], [.85, .293], [.89, .3], [.918, .325], [.922, .345], [.912, .372], [.88, .392], [.84, .403], [.8, .4], [.765, .388], [.748, .36]]);
  const tail = any(tailCore, fan([[.75, .32], [.83, .3], [.91, .34], [.83, .4], [.75, .36]], [[[.8, .3], [.803, .29], [.81, .283]], [[.837, .297], [.841, .27], [.85, .243]], [[.88, .298], [.893, .275], [.905, .252]], [[.905, .31], [.925, .297], [.948, .283]], [[.917, .328], [.942, .32], [.969, .313]], [[.919, .348], [.942, .348], [.964, .345]], [[.912, .365], [.93, .374], [.947, .379]], [[.898, .38], [.912, .395], [.926, .409]], [[.868, .393], [.878, .415], [.889, .438]], [[.838, .4], [.84, .437], [.841, .473]], [[.803, .398], [.797, .43], [.788, .462]], [[.77, .39], [.766, .41], [.761, .429]]]));
  cutout(mesh, { box: [.735, .235, .975, .48], cols: 5, rows: 6, texels: [136, 138], paint: glazed(tail, [.735, .343], tailCore, 8), skin: (x) => between('Root', 'Tail', x, .73, .78), place: (x, y) => at(x, y, (.3 * Math.abs(y - .345) + .008 * Math.cos((y - .345) * 90)) * smoothstep(.75, .87, x)) });

  // The eyes, high on the head: gold, starred with dark, on a dark turret.
  let eyes: ReturnType<typeof knob> | undefined;
  for (const side of [1, -1]) eyes = knob(mesh, { center: at(.303, .336, side * .0195), out: v3(side, .22, .12), radius: .0165, height: .62, round: 9, skin: { Head: 1 }, cell: eyes, texels: 36, paint: (x, y, r) => { let c = mix(BLACK, WINE, .5); c = lay(c, mix(GOLD, ORANGE, .5 + .5 * Math.sin(Math.atan2(y, x) * 8)), .8 - r, .06); c = lay(c, INK, .5 - r, .05); return lay(c, [1, 1, 1], .17 - Math.hypot(x + .15, y - .2), .05); } });
  return { mesh, bones: [bone('Root', null, 0, 0, 0), bone('Head', 'Root', 0, at(.37, .336).y, at(.37, .336).z), bone('Tail', 'Root', 0, at(.7, .342).y, at(.7, .342).z), bone('FinL', 'Root', .02, at(.473, .385).y, at(.473, .385).z), bone('FinR', 'Root', -.02, at(.473, .385).y, at(.473, .385).z)] };
}
