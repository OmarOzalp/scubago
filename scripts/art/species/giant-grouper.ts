/**
 * Giant grouper (Epinephelus lanceolatus): the reef's biggest bony fish, deep and heavy, its back rising in one long slope from a small, turned-down snout
 * to a high shoulder. A tiny eye far forward over a long, drooping mouth; a low saw of spines, then a round soft dorsal; and the sign it is known by,
 * fins of old gold crowded with black spots on a body of plain slate grey, a few pale flecks over its nape.
 * Traced from a photograph of its side, its fins and colours checked against others.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, rays, scales, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { girth } from './open-kit';

const BACK = hex('#4f5654'), FLANK = hex('#7f8782'), BELLY = hex('#b9bcb0'), FACE = hex('#8d8c72'), PALE = hex('#cfd2c4'), DARK = hex('#2a2d2c'), INK = hex('#100f0d'), GOLD = hex('#e2a81e'), AMBER = hex('#a8701a'), LIP = hex('#a4a796');
const THICK = [[0, .012], [.012, .03], [.04, .052], [.09, .075], [.16, .095], [.25, .108], [.36, .11], [.48, .099], [.6, .077], [.7, .053], [.78, .034], [.84, .021], [.88, .011], [.905, .0008]] as const, round = girth(THICK);

const at = traced({ snout: [.055, .254], end: .965, level: [.5, .205] });
const soft: XY[] = [[.6, .05], [.64, .0415], [.69, .037], [.722, .043], [.752, .062], [.776, .095], [.785, .127], [.78, .154], [.768, .168]];
const anal: XY[] = [[.612, .305], [.63, .33], [.652, .352], [.677, .367], [.702, .366], [.726, .35], [.743, .32], [.749, .293], [.742, .272]];
const fan: XY[] = [[.845, .335], [.862, .356], [.885, .366], [.91, .354], [.936, .324], [.956, .28], [.965, .222], [.96, .17], [.945, .134], [.922, .111], [.9, .107], [.876, .118], [.85, .136]];
const mouth = stroke(at([.0555, .252], [.075, .269], [.105, .288], [.14, .301], [.176, .309]), (t) => .0042 - .002 * t);
const lower = stroke(at([.062, .272], [.085, .287], [.115, .3], [.15, .311]), (t) => .0065 * (1 - .4 * t)), maxilla = area(at([.068, .24], [.1, .2605], [.14, .278], [.17, .291], [.177, .306], [.15, .3], [.115, .286], [.08, .266]));
const fold = stroke(at([.075, .233], [.105, .255], [.145, .273], [.174, .287], [.181, .304]), .0022);
const gill = stroke(at([.283, .148], [.318, .168], [.35, .198], [.366, .226], [.352, .25], [.322, .285], [.285, .318]), (t) => .0058 * Math.sin(Math.PI * Math.min(1, t + .08))), cheek = stroke(at([.213, .19], [.228, .218], [.243, .25], [.266, .283], [.296, .3]), (t) => .0028 * Math.sin(Math.PI * t));

/** Slate, darker along the back, bronze over the cheeks, with rows of small scales; pale flecks on the nape. */
const flank = (x: number, y: number, up = .5): RGB => {
  let c = mix(mix(BELLY, FLANK, smoothstep(0, .34, up)), BACK, smoothstep(.5, .98, up));
  c = mix(c, mix(FACE, BACK, .55 * smoothstep(.6, 1, up)), .6 * smoothstep(.36, .2, x));
  c = mix(c, DARK, .2 * smoothstep(.05, .55, mottle(x * 13, y * 13, 3)) * smoothstep(.1, .4, up));
  c = mix(c, PALE, .1 * scales(x, y, .0125) * smoothstep(.32, .38, x));
  const fleck = scattered(x * 40, y * 40, 12, 1);
  return lay(c, PALE, (.27 * fleck.own - fleck.near) / 40, .002, .7 * smoothstep(.62, .85, up) * smoothstep(.6, .3, x) * smoothstep(.06, .12, x));
};

export function buildGiantGrouper() {
  const fish = fishContext({
    rig: SWIM_RIGS['giant-grouper'] as SharkRig, nose: .4, texels: [512, 184], rings: 38, round: 28, waist: [[0, .5], [.25, .46], [1, .5]],
    back: at([.055, .252], [.06, .243], [.072, .225], [.088, .208], [.11, .186], [.15, .155], [.2, .122], [.25, .1], [.3, .083], [.33, .0725], [.38, .0645], [.45, .063], [.52, .068], [.58, .077], [.63, .091], [.68, .113], [.72, .138], [.75, .157], [.78, .166], [.81, .1655], [.84, .17], [.86, .184]),
    belly: at([.055, .256], [.0585, .268], [.07, .281], [.1, .298], [.14, .312], [.2, .326], [.26, .3325], [.32, .3345], [.4, .332], [.48, .325], [.55, .313], [.6, .298], [.65, .281], [.7, .2675], [.735, .263], [.77, .2655], [.8, .27], [.83, .262], [.86, .242]),
    thick: THICK, above: [[0, 2.1], [.25, 2.1], [.6, 2], [1, 1.8]], below: [[0, 2.1], [.4, 2.3], [1, 1.8]],
    paint: (x, y, up, p) => {
      let c = flank(x, round(x, y, up, p), up);
      c = lay(c, LIP, Math.max(maxilla(x, y), lower(x, y)), .005, .55);
      c = lay(c, DARK, fold(x, y), .0022, .75); c = lay(c, DARK, cheek(x, y), .004, .5); c = lay(c, INK, gill(x, y), .004, .75);
      return lay(c, INK, mouth(x, y), .0022);
    },
  });
  fish.body();
  /** Gold, dusky toward the root, crowded with black spots that run together there. */
  const gold = (count: number, root = .45) => (t: number, v: number, x: number, y: number): RGB => {
    const c = mix(mix(flank(x, y, .55), DARK, .35), mix(GOLD, AMBER, .5 * rays(t, count)), smoothstep(root - .3, root + .2, v)), { near, own } = scattered(x * 58, y * 58, 7, .75);
    return lay(c, INK, (.27 - .06 * smoothstep(.55, 1, v) + .08 * own - near) / 58, .0014, .92 * smoothstep(.02, .2, v));
  };
  const spine = Array.from({ length: 11 }, (_, i) => { const x = .335 + .0243 * i, h = .008 + .016 * Math.sin(Math.PI * (.16 + .07 * i)), y = .069 - .008 * Math.sin(Math.PI * i / 10); return [[x + .018, y - h], [x + .0215, y - .25 * h]] as XY[]; }).flat();
  fish.ridge({ from: at.one([.335, .072])[0], to: at.one([.612, .086])[0], bone: 'Dorsal', cols: 21, rows: 1, edge: at(...spine), paint: (t, v) => mix(mix(BACK, DARK, .4), GOLD, .75 * smoothstep(.3, 1, v) * rays(t, 11, .5)) });
  fish.ridge({ from: at.one([.598, .082])[0], to: at.one([.772, .164])[0], bone: 'Dorsal', cols: 22, edge: at(...soft), paint: gold(16, .56) });
  fish.ridge({ under: true, from: at.one([.605, .297])[0], to: at.one([.745, .263])[0], cols: 20, edge: at(...anal), paint: gold(11, .5) });
  const tail = fish.tail({ at: at.one([.82, .217])[0], half: .051, cols: 26, edge: at(...fan), paint: gold(18, .62), upperPivot: .035, lowerPivot: .035 });
  const pectorals = fish.pair({
    root: at.one([.352, .275]), base: [[0, -.032], [0, .03]], edge: [[.035, -.062], [.085, -.076], [.135, -.066], [.168, -.03], [.172, .012], [.148, .044], [.1, .056], [.045, .05]], out: .6, roll: .2, cols: 16,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v, x, y) => gold(15, .2)(t, v, x + .37, y),
  });
  fish.pair({ root: at.one([.372, .331]), base: [[-.025, 0], [.035, 0]], edge: [[.03, -.05], [.066, -.07], [.098, -.066], [.108, -.036], [.096, -.008]], out: .22, roll: -.25, cols: 10, paint: (t, v, x, y) => mix(gold(6, .7)(t, v, x + .4, y), hex('#4a1f12'), .45) });
  fish.eye({ at: at.one([.1135, .2195]), radius: .0125, rings: [[1, hex('#3f3f36')], [.8, hex('#b99a4a')], [.52, hex('#080a10')]] });
  return fish.rigBones({ tail, pectorals });
}
