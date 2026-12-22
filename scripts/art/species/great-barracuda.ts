/**
 * Great barracuda (Sphyraena barracuda): a long silver torpedo behind a long, flat, pointed head. The lower jaw juts out past the upper, the mouth
 * hangs a little open on a row of fangs and the big eye sits high. Two short dorsals stand far apart, the second over the anal fin; the
 * forked tail is dark with pale tips. Steel grey above with a ladder of faint bars, bright silver on the flank and a scatter of inky
 * blotches low toward the tail. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, mottle, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const BACK = hex('#435660'), STEEL = hex('#8ea3ac'), SILVER = hex('#dfe8ea'), WHITE = hex('#f8fbfb'), INK = hex('#14181b'), FIN = hex('#3a444a'), PALE = hex('#e9efef'), GUM = hex('#2a1c1f');

const at = traced({ snout: [.013, .2175], end: .97, tilt: 2, level: [.45, .195] });
const second: XY[] = [[.59, .124], [.615, .111], [.64, .101], [.665, .094], [.69, .09], [.686, .104], [.687, .12], [.697, .136]];
const anal: XY[] = [[.603, .249], [.63, .261], [.655, .271], [.68, .278], [.704, .2815], [.697, .268], [.695, .254], [.7, .236]];
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.965, .322], [.945, .302], [.92, .278], [.895, .253], [.865, .228], [.838, .212], [.82, .2], [.815, .18], [.822, .16], [.84, .143], [.87, .118], [.9, .087], [.93, .058], [.952, .04], [.975, .027]];
const trail: XY[] = [[.967, .322], [.956, .3], [.947, .275], [.942, .25], [.938, .225], [.93, .202], [.92, .188], [.918, .176], [.925, .165], [.935, .148], [.943, .125], [.948, .1], [.955, .072], [.965, .048], [.977, .027]];
const gape = area(at([.022, .2145], [.036, .2065], [.054, .207], [.075, .211], [.1, .219], [.08, .2185], [.055, .2175], [.036, .2175]));
const mouth = stroke(at([.022, .2145], [.05, .2115], [.08, .2145], [.104, .2215]), .0016), lipline = stroke(at([.036, .2045], [.06, .2015], [.085, .2025], [.104, .204], [.118, .2105], [.129, .221]), (t) => .0012 + .0014 * t);
const fang = (x: number, y: number, long: number) => area(at([x - .0032, y], [x + .0032, y], [x + .0004, y + long]), true);
const teeth = any(fang(.039, .206, .0075), fang(.0465, .206, .007), fang(.055, .2063, .0065), fang(.0625, .2075, .006), fang(.07, .2092, .0055), fang(.0775, .211, .005), fang(.032, .217, -.0075), fang(.043, .218, -.0055), fang(.0515, .2182, -.005), fang(.0595, .2185, -.0045), fang(.067, .2188, -.004));
const gill = stroke(at([.216, .157], [.226, .17], [.236, .19], [.2365, .203], [.229, .221], [.216, .243], [.196, .2585]), (t) => .0052 * Math.sin(Math.PI * Math.min(1, t + .1)) + .0006), cheek = stroke(at([.182, .17], [.193, .195], [.19, .22], [.172, .243]), .0014);
const line = stroke(at([.24, .182], [.3, .186], [.5, .183], [.7, .178], [.83, .178]), .0013);
const blots = any(...([[.425, .23, .0085, 1], [.467, .226, .005, .8], [.503, .236, .0055, .7], [.56, .209, .0085, .7], [.573, .211, .006, .8], [.565, .231, .006, 1], [.597, .227, .0075, 1], [.611, .244, .006, 1], [.642, .222, .0075, .7], [.7, .185, .0095, .8], [.693, .2, .0085, .6], [.736, .205, .006, .8], [.765, .191, .007, 1.1], [.784, .174, .0055, 1], [.79, .184, .004, 1], [.823, .206, .005, 1.2], [.853, .144, .005, 1.2], [.874, .152, .004, 1], [.873, .206, .004, 1]] as const).map(([x, y, r, w]) => disc(...at.one([x, y]), r * 1.12, w)));

const flank = (x: number, y: number, up: number): RGB => {
  let c = mix(mix(WHITE, SILVER, smoothstep(.12, .42, up)), mix(STEEL, BACK, smoothstep(.72, 1, up)), smoothstep(.55, .85, up));
  c = mix(c, WHITE, .22 * scales(x, y, .011) * smoothstep(.24, .3, x) * smoothstep(.95, .7, up));
  // The ladder of bars down from the back.
  const bar = smoothstep(.1, .75, Math.sin(x * 142 + 5 * (up - .7)) + .3 * mottle(x * 14, y * 24, 3));
  return mix(c, BACK, .5 * bar * smoothstep(.45, .62, up) * smoothstep(1.05, .85, up) * smoothstep(.27, .34, x) * smoothstep(.86, .8, x));
};

export function buildGreatBarracuda() {
  const fish = fishContext({
    rig: SWIM_RIGS['great-barracuda'] as SharkRig, nose: .44, texels: [512, 152], rings: 42, round: 24,
    back: at([.013, .217], [.018, .2135], [.0245, .2085], [.032, .2005], [.045, .194], [.06, .1885], [.08, .182], [.105, .175], [.135, .167], [.165, .16], [.2, .154], [.25, .1475], [.3, .143], [.37, .1365], [.45, .131], [.53, .127], [.6, .1255], [.65, .131], [.7, .139], [.75, .1455], [.8, .15], [.83, .1545], [.86, .163]),
    belly: at([.013, .218], [.017, .2215], [.03, .2255], [.05, .231], [.075, .239], [.1, .2475], [.13, .255], [.16, .259], [.19, .26], [.225, .2565], [.27, .253], [.35, .252], [.45, .2525], [.55, .2515], [.605, .249], [.65, .243], [.7, .232], [.75, .219], [.79, .212], [.83, .205], [.86, .196]),
    thick: [[0, .005], [.02, .011], [.05, .019], [.09, .028], [.14, .038], [.2, .045], [.3, .049], [.45, .049], [.58, .044], [.68, .034], [.76, .023], [.82, .014], [.86, .007], [.89, .0008]],
    above: [[0, 2.2], [.2, 2.3], [.4, 2.1], [1, 2]], below: [[0, 2.2], [.2, 2.1], [1, 2]],
    paint: (x, y, up) => {
      let c = lay(flank(x, y, up), INK, blots(x, y) + .003 * mottle(x * 110, y * 110, 6), .0018, .95);
      c = lay(c, STEEL, line(x, y), .0015, .6);
      c = lay(c, INK, gill(x, y), .0022, .95); c = lay(c, STEEL, cheek(x, y), .003, .6);
      c = lay(c, FIN, lipline(x, y), .0012, .9);
      c = lay(c, INK, mouth(x, y), .001); c = lay(c, GUM, gape(x, y), .001);
      return lay(c, WHITE, teeth(x, y), .0008);
    },
  });
  fish.body();
  const fin = (count: number) => (t: number, v: number): RGB => mix(mix(mix(STEEL, FIN, smoothstep(.05, .35, v)), INK, .4 * rays(t, count) * smoothstep(.1, .4, v)), PALE, smoothstep(.72, .92, v) * smoothstep(.25, .45, t) * smoothstep(.9, .6, t));
  fish.ridge({ from: at.one([.355, .137])[0], to: at.one([.43, .132])[0], bone: 'Dorsal', cols: 14, rows: 3, edge: at([.359, .124], [.368, .1], [.375, .094], [.384, .102], [.393, .1035], [.402, .112], [.411, .114], [.42, .122], [.434, .13]), paint: (t, v) => mix(mix(STEEL, FIN, .7 * v), INK, .6 * rays(t, 6)) });
  fish.ridge({ from: at.one([.59, .125])[0], to: at.one([.69, .137])[0], bone: 'Dorsal', cols: 14, rows: 4, edge: at(...second), paint: fin(11) });
  fish.ridge({ under: true, from: at.one([.603, .249])[0], to: at.one([.692, .236])[0], cols: 14, rows: 4, edge: at(...anal), paint: fin(11) });
  const [hx, hy] = at.one([.815, .18]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .012, stations: 28, upperPivot: .045, lowerPivot: .045,
    paint: (u, x, y) => {
      const d = Math.abs(y - hy), c = mix(mix(STEEL, FIN, smoothstep(.02, .09, x - hx)), INK, .45 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.6, 26) * smoothstep(.03, .09, x - hx));
      return lay(mix(c, PALE, Math.max(.95 * smoothstep(.105, .135, d), .5 * smoothstep(.85, 1, u) * smoothstep(.05, .1, d))), INK, blots(x, y), .002);
    },
  });
  const pectorals = fish.pair({
    root: at.one([.247, .203]), base: [[0, -.012], [0, .014]], edge: [[.022, -.024], [.05, -.022], [.07, -.008], [.078, .01], [.055, .018], [.028, .02]], out: .5, roll: .1, cols: 10, rows: 3,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(STEEL, FIN, smoothstep(.1, .8, v)), INK, .4 * rays(t, 10)),
  });
  fish.pair({ root: at.one([.33, .249]), base: [[-.012, 0], [.012, 0]], edge: [[.024, -.024], [.044, -.034], [.054, -.024], [.056, -.008]], out: .2, roll: -.35, cols: 6, rows: 3, paint: (t) => mix(PALE, STEEL, .5 * rays(t, 5)) });
  fish.eye({ at: at.one([.131, .186]), radius: .0165, rings: [[1, hex('#3c494f')], [.8, hex('#c9cbb4')], [.52, hex('#05070a')]] });
  return fish.rigBones({ tail, pectorals });
}
