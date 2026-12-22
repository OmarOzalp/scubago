/**
 * Yellowfin tuna (Thunnus albacares): a hard, round spindle, deepest at the first dorsal and tapering to the thinnest of tail stocks, with a pointed head, a small mouth
 * and a big eye. What names it: the second dorsal and the anal fin drawn out into long yellow sickles that sweep back above and below, and the row of
 * bright yellow finlets behind each. Blue-black and metallic above, a band of gold from the eye to the tail under the dark back, silver-white
 * below with faint upright rows of dots; long pectorals, and a tall, thin crescent of a tail. Traced from a photograph of its side, the sickles
 * as long as a grown one's.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep, type RGB } from './kit';
import { area, disc, lay, lumps, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { finlets } from './tuna-kit';

const NIGHT = hex('#0f2138'), BACK = hex('#1b4a80'), SHEEN = hex('#3f8fd0'), GOLD = hex('#f0bd18'), OLIVE = hex('#8f8f3a'), SILVER = hex('#d3dee4'), WHITE = hex('#f6fafb'), GREY = hex('#8fa0ab');
const YELLOW = hex('#ffd21c'), AMBER = hex('#e39a08'), DUSK = hex('#26313c'), INK = hex('#0b0f14');

const at = traced({ snout: [.012, .207], end: .98, level: [.5, .195] });
const dorsal: { front: XY[]; trail: XY[] } = {
  front: [[.505, .09], [.518, .066], [.538, .044], [.566, .022], [.605, 0], [.65, -.018], [.705, -.032]],
  trail: [[.572, .098], [.568, .076], [.574, .055], [.592, .033], [.625, .01], [.662, -.009], [.705, -.032]],
};
const anal: { front: XY[]; trail: XY[] } = {
  front: [[.566, .278], [.585, .3], [.61, .322], [.643, .345], [.684, .366], [.73, .384], [.785, .397]],
  trail: [[.632, .262], [.63, .285], [.64, .306], [.664, .33], [.7, .353], [.74, .374], [.785, .397]],
};
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.98, .337], [.955, .319], [.93, .293], [.905, .262], [.884, .232], [.862, .205], [.845, .195], [.84, .187], [.845, .178], [.858, .165], [.875, .14], [.893, .108], [.913, .078], [.932, .05], [.952, .031]];
const trail: XY[] = [[.982, .337], [.965, .312], [.947, .287], [.931, .261], [.918, .235], [.908, .21], [.902, .194], [.901, .184], [.903, .173], [.909, .15], [.917, .12], [.927, .09], [.939, .06], [.954, .031]];
const mouth = stroke(at([.008, .2035], [.03, .202], [.048, .205], [.067, .213]), (t) => .0024 - .0008 * t), jaw = area(at([.045, .206], [.062, .206], [.078, .215], [.08, .226], [.07, .223]));
const gill = stroke(at([.212, .13], [.243, .163], [.256, .2], [.25, .24], [.225, .275], [.196, .293]), (t) => .0042 * Math.sin(Math.PI * Math.min(1, t + .1))), cheek = stroke(at([.166, .15], [.188, .188], [.187, .225], [.168, .252], [.13, .268]), (t) => .0026 * Math.sin(Math.PI * t));
const band = stroke(at([.13, .163], [.2, .143], [.28, .131], [.37, .127], [.47, .131], [.57, .141], [.67, .155], [.76, .1705], [.84, .184]), (t) => .0175 * smoothstep(-.12, .25, t) * (1 - .62 * t));
/** Where the dark back ends and the gold begins. */
const edge = curve(at([.012, .19], [.05, .181], [.1, .158], [.15, .138], [.2, .1255], [.28, .1135], [.37, .1095], [.47, .1145], [.57, .127], [.67, .144], [.76, .1635], [.84, .181], [.9, .19]));
const line = stroke(at([.26, .15], [.29, .126], [.35, .122], [.45, .131], [.55, .14], [.7, .163], [.83, .185]), .0009), nostril = disc(...at.one([.053, .183]), .0022, 1.6), socket = disc(...at.one([.099, .1765]), .031);

export function buildYellowfinTuna() {
  const [gillAt] = at.one([.25, 0]), [stock] = at.one([.83, 0]);
  const fish = fishContext({
    rig: SWIM_RIGS['yellowfin-tuna'] as SharkRig, nose: .46, texels: [512, 160], rings: 40, round: 24, waist: [[0, .5], [.3, .5], [1, .5]],
    back: at([.012, .2055], [.018, .1995], [.03, .1905], [.045, .179], [.062, .1665], [.08, .154], [.1, .14], [.13, .1225], [.16, .109], [.2, .096], [.25, .084], [.3, .0765], [.35, .0725], [.4, .071], [.45, .0725], [.5, .0775], [.55, .0865], [.6, .0995], [.65, .1155], [.7, .1335], [.75, .1525], [.79, .1665], [.82, .1745], [.85, .179], [.875, .183]),
    belly: at([.012, .2085], [.013, .216], [.028, .2315], [.05, .2435], [.08, .258], [.1, .266], [.15, .284], [.2, .2955], [.25, .3035], [.3, .308], [.35, .3105], [.4, .31], [.45, .3065], [.5, .3], [.55, .29], [.58, .283], [.62, .27], [.66, .2545], [.7, .2385], [.74, .2225], [.78, .2085], [.81, .2005], [.84, .196], [.875, .19]),
    // (the keels on the tail stock: wider than it is high)
    thick: [[0, .007], [.02, .0215], [.05, .035], [.1, .053], [.16, .068], [.25, .081], [.35, .085], [.46, .08], [.57, .067], [.67, .049], [.75, .031], [.8, .02], [.835, .0165], [.865, .0165], [.89, .008], [.9, .0008]],
    above: [[0, 2.1], [.4, 2.05], [.8, 1.8], [1, 1.7]], below: [[0, 2.1], [.4, 2.05], [.8, 1.8], [1, 1.7]],
    paint: (x, y, up) => {
      const b = band(x, y), body = smoothstep(gillAt - .1, gillAt + .05, x);
      let c = mix(mix(WHITE, SILVER, smoothstep(.18, .5, up)), GREY, .5 * smoothstep(.5, .66, up));
      // The dark back, metallic along its lower edge, then the gold under it.
      const over = smoothstep(-.004, .008, y - edge(x) + .0025 * lumps(x * 50, y * 50, 3));
      c = mix(c, mix(BACK, NIGHT, smoothstep(.01, .045, y - edge(x))), over);
      c = lay(c, OLIVE, y > edge(x) ? -1 : b + .01, .012, .4);
      c = lay(c, GOLD, y > edge(x) + .002 ? -1 : b, .006, .95);
      c = lay(c, SHEEN, .003 - Math.abs(y - edge(x) - .003), .003, .75 * body);
      // Upright rows down the silver, broken into dots, strongest toward the tail.
      const row = Math.abs(((x * 31 + .25 * Math.sin(y * 14)) % 1) - .5), dash = smoothstep(-.35, .25, Math.sin(y * 260 + Math.floor(x * 31) * 1.7));
      c = lay(c, WHITE, (.09 - row) / 31, .0016, .7 * dash * smoothstep(.35, .5, x) * smoothstep(.9, .8, x) * smoothstep(.12, .2, up) * smoothstep(.66, .58, up));
      c = mix(c, GREY, .16 * smoothstep(.1, .5, lumps(x * 9, y * 26, 8)) * smoothstep(.6, .3, up));
      c = lay(c, GREY, socket(x, y), .012, .4);
      c = lay(c, DUSK, line(x, y), .0008, .35 * smoothstep(stock, stock - .1, x));
      c = lay(c, GREY, jaw(x, y), .003, .5); c = lay(c, GREY, cheek(x, y), .003, .55); c = lay(c, DUSK, gill(x, y), .0022, .6); c = lay(c, WHITE, gill(x + .006, y), .003, .5);
      c = mix(c, DUSK, .75 * smoothstep(stock - .03, stock + .015, x));
      return lay(lay(c, INK, nostril(x, y), .0015), INK, mouth(x, y), .0016);
    },
  });
  fish.body();
  const sickle = (points: { front: XY[]; trail: XY[] }, bone?: string) => fish.blade({
    front: at(...points.front), trail: at(...points.trail), thickness: .009, bone, stations: 13, chordPoints: 5,
    paint: (u, v): RGB => mix(mix(mix(DUSK, AMBER, smoothstep(0, .1, v)), YELLOW, smoothstep(.06, .2, v)), AMBER, .3 * smoothstep(.12, 0, u) + .22 * rays(u, 5)),
  });
  sickle(dorsal, 'Dorsal'); sickle(anal);
  // The first dorsal, folded into its groove but for its tip.
  fish.ridge({ from: at.one([.31, .08])[0], to: at.one([.475, .076])[0], cols: 12, rows: 1, edge: at([.325, .0705], [.34, .063], [.365, .0625], [.4, .065], [.44, .0695], [.478, .0755]), paint: (t, v) => mix(mix(NIGHT, BACK, .6 * rays(t, 12)), AMBER, .2 * smoothstep(.5, 1, v)) });
  finlets(fish, { at: [.61, .642, .674, .705, .735, .763, .79, .815].map((x) => at.one([x, 0])[0]), long: .02, tall: .0165, colour: YELLOW, edge: DUSK });
  finlets(fish, { under: true, at: [.645, .674, .703, .731, .758, .784, .808].map((x) => at.one([x, 0])[0]), long: .02, tall: .0165, colour: YELLOW, edge: DUSK });
  const [hx, hy] = at.one([.845, .187]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .014, stations: 28, upperPivot: .05, lowerPivot: .05,
    paint: (u, x, y) => mix(mix(mix(DUSK, hex('#4a5560'), smoothstep(.03, .1, Math.abs(y - hy))), YELLOW, .62 * smoothstep(.3, .75, u) * smoothstep(.025, .07, Math.abs(y - hy))), INK, .35 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.6, 24) * smoothstep(.03, .08, x - hx) + .35 * smoothstep(.9, 1, u)),
  });
  const pectorals = fish.pair({
    root: at.one([.268, .176]), base: [[.012, -.014], [0, .013]], edge: [[.014, -.0155], [.032, -.0225], [.055, -.027], [.09, -.029], [.14, -.026], [.2, -.021], [.268, -.021], [.212, .002], [.15, .016], [.09, .023], [.045, .022], [.012, .0165]], out: .26, roll: .12, droop: .06, cols: 24, rows: 3, sink: .014, cup: .03,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(mix(BACK, DUSK, .6), GREY, .35 * smoothstep(.45, .9, t)), INK, .3 * rays(t, 14) * smoothstep(.1, .4, v)),
  });
  fish.pair({ root: at.one([.31, .3]), base: [[-.012, 0], [.026, 0]], edge: [[.025, -.03], [.05, -.05], [.062, -.036], [.066, -.014]], out: .18, roll: -.2, cols: 6, rows: 3, paint: (t, v) => mix(mix(GREY, YELLOW, .8 * smoothstep(.1, .5, v)), DUSK, .35 * rays(t, 5)) });
  fish.eye({ at: at.one([.099, .1765]), radius: .0225, rings: [[1, hex('#46525c')], [.86, hex('#aab4a8')], [.6, INK]] });
  return fish.rigBones({ tail, pectorals });
}
