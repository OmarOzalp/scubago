/**
 * Potato cod (Epinephelus tukula): the great pale grouper of the Cod Hole, its flanks set with big, dark, ragged-edged ovals like potatoes, well apart, that
 * shrink to small spots over the tail. A long head sloping straight down to a wide mouth, the lower jaw jutting past the upper; a large golden-ringed eye with
 * dark streaks fanning out from it over the cheek; dark round pectorals; the other fins peppered dark on pale.
 * Traced from a photograph of its side, blotch by blotch; its colours from others in better light.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, mottle, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { ovals } from './reef-disc-kit';
import { girth } from './open-kit';

const BACK = hex('#a3a89e'), FLANK = hex('#cfd3c8'), BELLY = hex('#f0f1ea'), FACE = hex('#b3aa9c'), DUSK = hex('#837c70'), POTATO = hex('#2c2927'), INK = hex('#100f0e'), PALE = hex('#dfe2d6'), LIP = hex('#c4b9aa');
const THICK = [[0, .018], [.012, .036], [.04, .058], [.09, .078], [.16, .096], [.26, .107], [.36, .106], [.48, .092], [.6, .07], [.7, .048], [.78, .031], [.83, .02], [.87, .011], [.895, .0008]] as const, round = girth(THICK);

const at = traced({ snout: [.038, .24], end: .985, level: [.5, .16] });
const soft: XY[] = [[.605, .032], [.625, .0225], [.66, .016], [.7, .016], [.735, .028], [.766, .05], [.788, .078], [.795, .1], [.785, .115]];
const anal: XY[] = [[.665, .262], [.682, .275], [.705, .286], [.732, .291], [.76, .28], [.776, .254], [.776, .226], [.762, .207]];
const fan: XY[] = [[.862, .216], [.895, .238], [.925, .253], [.948, .24], [.965, .2], [.978, .158], [.984, .11], [.98, .07], [.966, .036], [.945, .027], [.915, .04], [.882, .067], [.855, .09]];
const mouth = stroke(at([.052, .2225], [.075, .2285], [.11, .2415], [.155, .2575], [.2, .2725], [.238, .2835]), (t) => .0044 - .002 * t);
const lower = stroke(at([.046, .24], [.075, .2465], [.12, .258], [.17, .2725], [.21, .284]), (t) => .0085 * (1 - .5 * t)), maxilla = area(at([.082, .2045], [.13, .216], [.19, .233], [.248, .2485], [.263, .262], [.246, .2795], [.21, .2695], [.15, .248], [.1, .23], [.076, .219]));
const fold = stroke(at([.082, .202], [.13, .213], [.19, .23], [.25, .246], [.266, .262], [.25, .281]), .0024);
const gill = stroke(at([.362, .094], [.4, .122], [.432, .152], [.443, .178], [.424, .21], [.394, .252], [.35, .291]), (t) => .006 * Math.sin(Math.PI * Math.min(1, t + .08))), cheek = stroke(at([.312, .155], [.338, .19], [.342, .23], [.318, .27]), (t) => .0028 * Math.sin(Math.PI * t));

/** Each potato: [x, y, half its length, half its height, tipped up]. */
const potatoes = ovals(([
  [.435, .09, .027, .023], [.505, .082, .029, .021], [.597, .096, .03, .018, -.15], [.59, .048, .032, .012, -.12], [.484, .14, .028, .018, -.1], [.568, .155, .027, .019], [.626, .15, .016, .018], [.688, .152, .019, .022],
  [.684, .08, .02, .019], [.742, .155, .016, .019], [.789, .158, .01, .016], [.61, .211, .021, .016], [.545, .214, .026, .017], [.688, .211, .011, .015], [.655, .233, .012, .016], [.617, .242, .012, .01], [.722, .2, .01, .014], [.578, .251, .011, .012],
  [.744, .106, .015, .013], [.776, .19, .008, .009], [.806, .115, .012, .011], [.48, .236, .023, .014], [.525, .268, .013, .008], [.475, .037, .04, .011], [.532, .045, .012, .012], [.365, .07, .016, .02, .5], [.33, .083, .02, .011, .5], [.405, .056, .02, .01, .1], [.64, .062, .012, .014], [.72, .128, .009, .009], [.655, .12, .012, .009], [.535, .12, .012, .009],
] as const).map(([x, y, a, b, tip = 0]) => { const [u, v] = at.one([x, y]); return [u, v, a * at.scale, b * at.scale, tip] as const; }));
/** Small spots over the tail, going finer toward its edge, and the streaks round the eye. */
const spots = ovals(([[.822, .16, .01, .016], [.853, .172, .011, .013], [.858, .127, .012, .013], [.888, .126, .009, .01], [.81, .186, .008, .01], [.858, .197, .009, .008], [.84, .096, .009, .008], [.878, .155, .008, .008], [.877, .18, .007, .009], [.895, .186, .007, .007], [.893, .207, .007, .007], [.88, .1, .008, .008], [.905, .105, .007, .008], [.906, .146, .007, .008]] as const).map(([x, y, a, b]) => [...at.one([x, y]), a * at.scale, b * at.scale] as const));
const streaks = any(
  stroke(at([.224, .176], [.25, .17], [.275, .158], [.298, .152]), (t) => .009 * Math.sin(Math.PI * (.1 + .85 * t))), stroke(at([.225, .155], [.25, .141], [.275, .132], [.295, .118]), (t) => .0075 * Math.sin(Math.PI * (.1 + .85 * t))),
  stroke(at([.225, .19], [.255, .194], [.285, .194]), (t) => .006 * Math.sin(Math.PI * (.1 + .85 * t))), stroke(at([.185, .193], [.165, .202], [.14, .206]), .0045), stroke(at([.325, .158], [.35, .168], [.375, .166]), .009), stroke(at([.3, .1], [.32, .108], [.345, .112], [.372, .128]), .006), stroke(at([.24, .112], [.262, .1], [.28, .09]), .005),
);

const flank = (x: number, y: number, up = .5): RGB => {
  let c = mix(mix(BELLY, FLANK, smoothstep(.04, .4, up)), BACK, smoothstep(.55, 1, up));
  const head = smoothstep(.42, .3, x);
  c = mix(c, mix(FACE, DUSK, .6 * smoothstep(.55, 1, up) + .25 * smoothstep(0, .6, mottle(x * 15, y * 15, 5))), .75 * head * smoothstep(.02, .3, up));
  // A fine dark pepper over it all, thicker on the head and back.
  const { near, own } = scattered(x * 95, y * 95, 9, 1);
  return lay(c, DUSK, (.3 * own - .02 - near) / 95, .002, .75 * smoothstep(.1, .5, up) * (.55 + .45 * head));
};
/** How far inside a ragged-edged mark. */
const ragged = (inside: number, x: number, y: number) => inside + .0035 * mottle(x * 90, y * 90, 6, 3);

export function buildPotatoCod() {
  const fish = fishContext({
    rig: SWIM_RIGS['potato-cod'] as SharkRig, nose: .4, texels: [512, 184], rings: 38, round: 28, waist: [[0, .5], [.25, .46], [1, .5]],
    back: at([.038, .238], [.043, .23], [.052, .2235], [.064, .2155], [.078, .203], [.11, .178], [.15, .152], [.2, .122], [.25, .0905], [.3, .063], [.35, .043], [.4, .032], [.45, .029], [.5, .0295], [.57, .0345], [.63, .0445], [.68, .0615], [.73, .085], [.77, .1035], [.8, .1135], [.83, .12], [.87, .137]),
    belly: at([.038, .242], [.044, .2535], [.06, .262], [.1, .27], [.15, .279], [.2, .289], [.25, .2975], [.3, .301], [.36, .3], [.42, .295], [.48, .287], [.54, .276], [.6, .262], [.65, .2525], [.7, .237], [.74, .213], [.78, .2], [.82, .1975], [.87, .181]),
    thick: THICK, above: [[0, 2.2], [.25, 2.1], [.6, 2], [1, 1.8]], below: [[0, 2.1], [.4, 2.3], [1, 1.8]],
    paint: (x, y, up, p) => {
      const q = round(x, y, up, p);
      let c = flank(x, q, up);
      c = lay(c, mix(DUSK, POTATO, .45), ragged(streaks(x, y), x, y), .0024, .85);
      c = lay(c, POTATO, ragged(any(potatoes, spots)(x, y), x, y), .0018, .95);
      c = lay(c, LIP, Math.max(maxilla(x, y), lower(x, y)), .005, .55);
      c = lay(c, DUSK, fold(x, y), .0022, .85); c = lay(c, DUSK, cheek(x, y), .004, .6); c = lay(c, INK, gill(x, y), .0035, .8);
      return lay(c, INK, mouth(x, y), .0022);
    },
  });
  fish.body();
  /** The fins: pale, peppered and netted with dark toward the edge. */
  const peppered = (count: number, seed: number, dark = .1) => (t: number, v: number, x: number, y: number): RGB => {
    let c = mix(mix(FLANK, PALE, smoothstep(.4, 1, v)), DUSK, dark + .3 * rays(t, count));
    const { near, own } = scattered(x * 66, y * 66, seed, .85);
    c = lay(c, POTATO, (.24 + .16 * own - near) / 66, .0016, .9 * smoothstep(.25, .5, v));
    return lay(c, POTATO, ragged(any(potatoes, spots)(x, y), x, y), .0018, .95);
  };
  const spine = Array.from({ length: 11 }, (_, i) => { const x = .372 + .0225 * i, h = .007 + .017 * Math.sin(Math.PI * (.16 + .07 * i)), y = .037 - .006 * Math.sin(Math.PI * i / 10); return [[x + .017, y - h], [x + .02, y - .3 * h]] as XY[]; }).flat();
  fish.ridge({ from: at.one([.37, .038])[0], to: at.one([.625, .043])[0], bone: 'Dorsal', cols: 21, rows: 1, edge: at(...spine), paint: (t, v) => mix(mix(POTATO, DUSK, .35), PALE, .5 * rays(t, 11, .25) * (1 - .4 * v)) });
  fish.ridge({ from: at.one([.605, .04])[0], to: at.one([.79, .11])[0], bone: 'Dorsal', cols: 22, edge: at(...soft), paint: peppered(16, 7) });
  fish.ridge({ under: true, from: at.one([.655, .252])[0], to: at.one([.77, .203])[0], cols: 20, edge: at(...anal), paint: peppered(11, 8, .2) });
  const tail = fish.tail({ at: at.one([.822, .158])[0], half: .04, cols: 26, edge: at(...fan), paint: peppered(18, 9), upperPivot: .035, lowerPivot: .035 });
  const pectorals = fish.pair({
    root: at.one([.437, .222]), base: [[0, -.03], [0, .03]], edge: [[.035, -.06], [.08, -.074], [.128, -.064], [.158, -.03], [.162, .012], [.14, .044], [.096, .056], [.045, .05]], out: .6, roll: .2, cols: 16,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => { const { near } = scattered(v * 9, t * 14, 4, .8); return lay(mix(mix(DUSK, POTATO, smoothstep(.1, .4, v)), INK, .5 * rays(t, 15) * smoothstep(.1, .5, v)), PALE, .16 - near, .06, .5); },
  });
  fish.pair({ root: at.one([.43, .294]), base: [[-.025, 0], [.035, 0]], edge: [[.03, -.048], [.066, -.066], [.098, -.062], [.108, -.034], [.096, -.008]], out: .22, roll: -.25, cols: 10, paint: (t, v) => mix(mix(DUSK, POTATO, smoothstep(.1, .6, v)), INK, .4 * rays(t, 6)) });
  fish.eye({ at: at.one([.2, .1755]), radius: .0165, rings: [[1, hex('#4a443a')], [.82, hex('#d8b45c')], [.56, hex('#080a10')]] });
  return fish.rigBones({ tail, pectorals });
}
