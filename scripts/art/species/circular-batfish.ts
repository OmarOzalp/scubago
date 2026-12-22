/**
 * Circular batfish (Platax orbicularis): the dinner plate that follows divers about. A nearly round, silver-grey disc with a steep, plain face, a small
 * pouting mouth and a dark eye; a dusky bar through the eye and a wider one behind the head; a few small dark flecks strewn over the flank and no
 * blotch. Its fins give it away from the longfin: short and rounded, washed yellow behind, the tail bright yellow, each with a black edge, broadest under
 * the anal; and long pelvics black from a yellow root.
 * Traced from a photograph of its side, the bars from another.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, mottle, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const SILVER = hex('#d3d5cf'), PEARL = hex('#ecebe2'), WARM = hex('#d8c6b2'), GREY = hex('#a5aaa7'), BAR = hex('#434948'), BLACK = hex('#101212'), YELLOW = hex('#f2d326'), LIME = hex('#d9d36a');

const at = traced({ snout: [.062, .665], end: .965, level: [.5, .6] });
const dorsal: XY[] = [[.272, .2545], [.31, .2145], [.35, .1765], [.4, .138], [.45, .111], [.5, .087], [.55, .067], [.6, .051], [.64, .052], [.68, .068], [.72, .089], [.755, .113], [.777, .15], [.801, .206], [.82, .27], [.827, .33], [.82, .385], [.8, .443], [.776, .5], [.752, .543]];
const anal: XY[] = [[.372, .9055], [.42, .916], [.47, .927], [.54, .942], [.6, .957], [.66, .978], [.71, 1.001], [.75, 1.014], [.8, 1.005], [.85, .985], [.882, .95], [.888, .908], [.878, .858], [.85, .8], [.812, .745], [.777, .69], [.756, .668]];
const eyeBar = area(at([.082, .5], [.1, .43], [.13, .37], [.16, .335], [.17, .37], [.152, .44], [.142, .52], [.14, .6], [.142, .68], [.158, .77], [.185, .84], [.168, .835], [.13, .775], [.1, .73], [.088, .66], [.084, .58]));
const headBar = area(at([.2, .29], [.25, .24], [.32, .18], [.37, .16], [.345, .24], [.312, .33], [.293, .42], [.285, .5], [.283, .58], [.287, .66], [.3, .74], [.325, .82], [.345, .92], [.24, .92], [.236, .84], [.222, .76], [.208, .68], [.198, .6], [.19, .5], [.188, .4]));
/** The last bar, a shade along the roots of the fins and over the tail's. */
const rearBar = area(at([.6, .05], [.61, .15], [.62, .27], [.635, .4], [.655, .5], [.675, .58], [.68, .66], [.67, .76], [.645, .86], [.62, .96], [.7, 1], [.725, .88], [.74, .76], [.735, .64], [.72, .54], [.71, .42], [.71, .3], [.7, .18], [.69, .06]));
const flecks = any(...([[.42, .348, .006], [.488, .477, .008], [.445, .57, .01], [.458, .572, .006], [.515, .66, .007], [.527, .655, .006], [.455, .645, .005], [.455, .722, .005], [.468, .755, .007], [.545, .81, .006], [.612, .718, .006], [.565, .465, .005], [.61, .398, .006], [.4, .43, .005], [.422, .79, .005], [.35, .63, .005], [.375, .525, .005], [.51, .318, .005], [.33, .862, .008], [.605, .61, .005], [.562, .56, .004]] as const).map(([x, y, r]) => disc(...at.one([x, y]), r * 1.05, 1.2)));
const rim = any(stroke(at(...dorsal), (t) => .0025 + .0055 * smoothstep(.55, .75, t)), stroke(at(...anal), (t) => .003 + .034 * smoothstep(.2, .45, t) * (1 - .62 * smoothstep(.55, .72, t))));
const mouth = stroke(at([.062, .664], [.074, .668], [.09, .682], [.098, .697]), .0036), lips = area(at([.058, .645], [.076, .655], [.1, .685], [.1, .705], [.08, .7], [.062, .682]));
const gill = stroke(at([.186, .558], [.204, .6], [.21, .65], [.203, .71], [.18, .757], [.142, .775]), (t) => .0042 * Math.sin(Math.PI * Math.min(1, t + .08)));

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  let c = mix(SILVER, PEARL, .7 * smoothstep(.12, -.2, y));
  c = mix(c, WARM, .4 * smoothstep(-.08, -.28, y) * smoothstep(.3, .5, x) * smoothstep(.85, .7, x) + .08 * mottle(x * 7, y * 7, 4));
  c = lay(c, BAR, headBar(x, y), .02, .72); c = lay(c, GREY, rearBar(x, y), .03, .7);
  // The hind parts of the sails wash out into yellow.
  const [px] = at.one([.7, .5]), wash = smoothstep(px - .02, px + .07, x) * smoothstep(.1, .2, Math.abs(y + .01));
  c = mix(c, mix(LIME, YELLOW, smoothstep(-.1, -.3, y)), .85 * wash);
  return lay(c, BLACK, flecks(x, y), .003, .8);
};

export function buildCircularBatfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['circular-batfish'] as SharkRig, nose: .4, texels: [512, 184], rings: 40,
    back: at([.062, .66], [.0645, .632], [.069, .59], [.08, .52], [.1, .45], [.13, .39], [.17, .34], [.22, .295], [.28, .25], [.34, .22], [.4, .205], [.46, .205], [.52, .225], [.58, .27], [.63, .335], [.67, .41], [.7, .48], [.725, .533], [.75, .55], [.775, .558], [.8, .576], [.825, .603]),
    belly: at([.062, .67], [.0655, .69], [.08, .712], [.1, .737], [.13, .772], [.17, .815], [.21, .858], [.24, .883], [.3, .9], [.36, .905], [.43, .905], [.5, .892], [.56, .865], [.62, .822], [.67, .768], [.71, .714], [.735, .682], [.76, .667], [.79, .652], [.825, .617]),
    thick: [[0, .016], [.03, .04], [.08, .055], [.16, .068], [.28, .076], [.42, .073], [.55, .06], [.68, .041], [.75, .027], [.8, .015], [.845, .0008]],
    above: [[0, 2], [.14, 1.9], [.3, 1.4], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.45, 1.4], [1, 1.25]],
    paint: (x, y) => {
      let c = lay(flank(x, y), BAR, eyeBar(x, y), .014, .8);
      c = lay(c, PEARL, lips(x, y), .006, .6);
      c = lay(c, BAR, gill(x, y), .003, .7);
      return lay(c, BLACK, mouth(x, y), .003, .85);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.24, .95], belly: [.36, .95] });
  const fin = (count: number) => (t: number, v: number, x: number, y: number): RGB => lay(mix(flank(x, y), BAR, .22 * rays(t, count) * smoothstep(.2, .6, v)), BLACK, rim(x, y), .005);
  fish.ridge({ from: at.one([.262, .264])[0], to: at.one([.742, .545])[0], bone: 'Dorsal', cols: 30, rows: 5, sink: .02, edge: at(...dorsal), paint: fin(36) });
  fish.ridge({ under: true, from: at.one([.36, .905])[0], to: at.one([.75, .675])[0], cols: 28, rows: 5, sink: .02, edge: at(...anal), paint: fin(28) });
  const tail = fish.tail({
    at: at.one([.785, .608])[0], half: .052, edge: at([.934, .86], [.945, .8], [.956, .72], [.965, .632], [.957, .55], [.947, .47], [.938, .385]),
    paint: (t, v) => lay(lay(mix(YELLOW, LIME, .5 * rays(t, 18) * smoothstep(.1, .5, v)), mix(SILVER, GREY, .35), .42 - v, .13, .95), BLACK, v - .885, .035),
  });
  const pectorals = fish.pair({
    root: at.one([.232, .705]), base: [[0, -.028], [0, .028]], edge: [[.045, -.05], [.09, -.042], [.128, .006], [.136, .05], [.1, .062], [.052, .052]], out: .45, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(YELLOW, LIME, .5 * (1 - rays(t, 12))), GREY, .5 - v, .14, .9),
  });
  fish.pair({
    root: at.one([.27, .885]), base: [[-.035, .004], [.04, 0]], edge: [[.0, -.1], [.045, -.175], [.12, -.232], [.082, -.13], [.062, -.03]], out: .12, roll: -.15, cols: 12, rows: 4,
    paint: (t, v) => mix(lay(YELLOW, BLACK, v - .22 - .1 * t, .1), BLACK, .3 * rays(t, 6)),
  });
  fish.eye({ at: at.one([.107, .617]), radius: .0275, rings: [[1, hex('#1c2020')], [.62, hex('#c9b765')], [.5, hex('#050607')]] });
  return fish.rigBones({ tail, pectorals });
}
