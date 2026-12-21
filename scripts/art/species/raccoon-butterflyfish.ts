/**
 * Raccoon butterflyfish (Chaetodon lunula): a flat golden disc with a short, sharp snout, shaded brown over the upper flank. A black mask
 * runs through the eye with a broad white bar close behind it; from there a black patch slants up to the back between two bright yellow
 * stripes; thin red-brown lines climb the flank, and a round black spot sits on the tail stock. Yellow fins with a brown rim, the tail
 * with a dark band and a clear edge. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const GOLD = hex('#ffb808'), SUN = hex('#ffd012'), AMBER = hex('#f7930a'), BROWN = hex('#66290a'), UMBER = hex('#9a4c0a'), LINE = hex('#a8480a'), BLACK = hex('#0d0b0c'), WHITE = hex('#fbfdff'), RED = hex('#e2491a'), CLEAR = hex('#a9c9d6');

const at = traced({ snout: [.137, .32], end: .95, tilt: -8.5, level: [.5, .315] });
const dorsal: XY[] = [[.32, .154], [.345, .13], [.38, .11], [.43, .098], [.49, .092], [.56, .096], [.63, .109], [.7, .131], [.76, .156], [.82, .188], [.86, .219], [.884, .254], [.886, .284], [.868, .306], [.838, .329], [.808, .342]];
const anal: XY[] = [[.48, .521], [.55, .538], [.62, .551], [.69, .555], [.75, .548], [.8, .533], [.842, .507], [.857, .488], [.841, .467], [.815, .438], [.79, .412]];
const mask = area(at([.216, .268], [.238, .234], [.265, .216], [.291, .23], [.309, .254], [.317, .29], [.313, .33], [.301, .364], [.28, .383], [.257, .38], [.242, .35], [.228, .31]));
const maskLine = stroke(at([.219, .292], [.229, .32], [.242, .353], [.256, .384]), .0042);
const bar = area(at([.24, .232], [.27, .195], [.3, .165], [.312, .198], [.337, .214], [.361, .237], [.376, .27], [.373, .3], [.351, .333], [.33, .34], [.314, .32], [.3, .26]));
const patch = area(at([.352, .224], [.385, .213], [.432, .195], [.47, .167], [.497, .135], [.507, .108], [.532, .108], [.533, .145], [.51, .19], [.48, .232], [.44, .27], [.41, .302], [.39, .329], [.366, .328], [.377, .29], [.372, .25]));
const yellows = any(stroke(at([.335, .214], [.385, .2], [.44, .173], [.488, .143]), .0085), stroke(at([.405, .322], [.425, .298], [.47, .254], [.505, .206], [.528, .165], [.54, .14]), .0105));
const nape = area(at([.315, .15], [.35, .124], [.42, .105], [.5, .1], [.49, .13], [.44, .16], [.38, .186], [.33, .2])), crest = area(at([.33, .14], [.36, .112], [.43, .1], [.43, .118], [.38, .13], [.345, .15]));
const shade = area(at([.52, .15], [.56, .115], [.64, .13], [.71, .17], [.755, .22], [.768, .275], [.75, .315], [.68, .31], [.58, .28], [.5, .262], [.485, .24]));
const spot = area(at([.765, .334], [.79, .328], [.808, .345], [.808, .38], [.796, .406], [.77, .407], [.751, .386], [.751, .355]));
const line = (...points: XY[]) => stroke(at(...points.map(([x, y]) => [x / 100, y / 100] as const)), (t) => .0056 * smoothstep(-.05, .2, t) * smoothstep(1.05, .8, t));
const lines = any(
  line([48, 30], [55, 28.2], [63, 26.4]), line([47, 32.6], [58, 29.9], [70, 27]), line([44, 35.8], [57, 32.4], [71, 28.6]), line([42, 38.8], [57, 34.9], [74, 30]), line([38, 43.8], [56, 38.2], [75, 32]),
  line([42, 45], [58, 40.6], [74, 35.2]), line([49, 45.8], [61, 42.6], [72, 38.6]), ...([[.34, .4], [.335, .418], [.352, .418], [.369, .417], [.386, .414], [.36, .435]] as XY[]).map((p) => disc(...at.one(p), .0058)),
);
const seam = stroke(at([.728, .165], [.765, .205], [.79, .255], [.8, .31]), (t) => .006 * Math.sin(Math.PI * Math.min(1, t + .2))), glow = any(stroke(at([.77, .19], [.82, .23], [.84, .285]), .012), stroke(at([.7, .52], [.78, .5], [.835, .462]), .008));
const mouth = stroke(at([.137, .321], [.152, .325], [.168, .331]), .003);

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  let c = mix(SUN, GOLD, smoothstep(-.15, .1, y));
  c = lay(c, AMBER, glow(x, y), .018, .8);
  c = lay(c, BROWN, shade(x, y), .05, .88);
  c = lay(c, LINE, lines(x, y), .002, .9);
  c = lay(c, UMBER, seam(x, y), .004, .85);
  c = lay(c, UMBER, nape(x, y), .012, .9); c = lay(c, BLACK, crest(x, y), .006);
  c = lay(c, SUN, yellows(x, y), .004); c = lay(c, BLACK, patch(x, y), .0028);
  return lay(lay(c, SUN, spot(x, y) + .02, .012), BLACK, spot(x, y), .0028);
};

export function buildRaccoonButterflyfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['raccoon-butterflyfish'] as SharkRig, nose: .4, texels: [512, 184], rings: 40,
    back: at([.137, .318], [.143, .308], [.163, .295], [.19, .279], [.215, .259], [.24, .233], [.265, .207], [.29, .181], [.315, .157], [.35, .134], [.39, .12], [.45, .114], [.52, .119], [.6, .139], [.66, .17], [.71, .213], [.755, .274], [.785, .322], [.805, .34], [.82, .355], [.828, .37]),
    belly: at([.137, .322], [.15, .341], [.18, .364], [.21, .39], [.25, .419], [.29, .452], [.34, .482], [.4, .505], [.46, .517], [.53, .524], [.59, .52], [.65, .501], [.7, .471], [.745, .436], [.78, .407], [.805, .399], [.82, .386], [.828, .372]),
    thick: [[0, .01], [.03, .021], [.08, .04], [.16, .058], [.28, .068], [.42, .065], [.55, .054], [.68, .038], [.77, .024], [.82, .012], [.86, .0008]],
    above: [[0, 2], [.1, 1.9], [.28, 1.4], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.45, 1.4], [1, 1.25]],
    paint: (x, y) => {
      let c = lay(flank(x, y), WHITE, bar(x, y), .0028);
      c = lay(c, WHITE, maskLine(x, y), .002); c = lay(c, BLACK, mask(x, y), .0028);
      return lay(c, UMBER, mouth(x, y), .002);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.2, .95], belly: [.42, .95] });
  const fin = (count: number, edge: readonly XY[]) => { const rim = stroke(at(...edge), .0065); return (t: number, v: number, x: number, y: number): RGB =>
    lay(mix(flank(x, y), AMBER, .3 * rays(t, count) * smoothstep(.4, .75, v)), UMBER, rim(x, y) * smoothstep(.3, .55, x), .003, .95); };
  fish.ridge({ from: at.one([.32, .16])[0], to: at.one([.787, .325])[0], bone: 'Dorsal', cols: 30, sink: .02, edge: at(...dorsal), paint: fin(38, dorsal) });
  fish.ridge({ under: true, from: at.one([.48, .51])[0], to: at.one([.785, .405])[0], cols: 26, sink: .02, edge: at(...anal), paint: fin(30, anal) });
  const tail = fish.tail({
    at: at.one([.798, .371])[0], half: .036, edge: at([.888, .507], [.908, .482], [.926, .44], [.939, .395], [.95, .35], [.955, .31]),
    paint: (t, v, x, y) => {
      let c = mix(SUN, AMBER, .3 * (1 - rays(t, 17)) * smoothstep(.1, .5, v));
      c = lay(c, RED, .028 - Math.abs(v - .52) + .02 * Math.sin(t * 62), .014, .9);
      c = lay(lay(c, BROWN, v - .74, .02), CLEAR, v - .83, .015);
      return lay(c, BLACK, spot(x, y), .003);
    },
  });
  const pectorals = fish.pair({
    root: at.one([.385, .352]), base: [[0, -.024], [0, .024]], edge: [[.035, -.05], [.072, -.04], [.094, .01], [.101, .068], [.092, .106], [.05, .078]], out: .42, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(AMBER, SUN, smoothstep(0, .5, v)), GOLD, .8 * rays(t, 14)),
  });
  fish.pair({ root: at.one([.36, .492]), base: [[-.02, 0], [.03, 0]], edge: [[.09, -.035], [.15, -.055], [.2, -.055], [.14, -.018], [.08, .008]], out: .12, roll: -.15, cols: 8, rows: 4, paint: (t) => mix(SUN, GOLD, .8 * (1 - rays(t, 6))) });
  fish.eye({ at: at.one([.25, .29]), radius: .037, rings: [[1, BLACK], [.86, hex('#4b4248')], [.6, hex('#030306')]] });
  return fish.rigBones({ tail, pectorals });
}
