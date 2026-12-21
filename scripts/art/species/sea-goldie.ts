/**
 * Sea goldie, the lyretail anthias (Pseudanthias squamipinnis), a female: a slim, glowing orange little fish, each scale with a yellow
 * pearl, a violet streak running from under its violet-ringed eye to the pectoral, and a deeply forked tail whose two lobes draw out
 * into threads. The third dorsal spine stands taller than the rest; the fins are orange and yellow with a fine violet rim.
 * Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const ORANGE = hex('#ff7d0c'), GOLD = hex('#ffab22'), PEARL = hex('#ffe352'), DEEP = hex('#f7600a'), PEACH = hex('#ffd49a'), YELLOW = hex('#ffd81c'), VIOLET = hex('#8f45e6'), LILAC = hex('#c79bff');

const at = traced({ snout: [.306, .482], end: .855, level: [.5, .475] });
const dorsal: XY[] = [[.38, .409], [.392, .383], [.41, .366], [.44, .36], [.48, .36], [.52, .364], [.56, .37], [.6, .379], [.64, .388], [.675, .397], [.7, .411], [.716, .428], [.698, .435], [.68, .443], [.665, .452]];
const anal: XY[] = [[.545, .535], [.565, .552], [.59, .566], [.625, .577], [.66, .58], [.69, .574], [.686, .553], [.677, .533], [.664, .515]];
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.882, .61], [.85, .6055], [.81, .594], [.775, .579], [.745, .559], [.722, .536], [.702, .516], [.692, .5], [.692, .47], [.702, .456], [.722, .44], [.745, .426], [.775, .408], [.81, .393], [.85, .3855], [.882, .383]];
const trail: XY[] = [[.884, .61], [.85, .596], [.819, .576], [.794, .55], [.777, .523], [.768, .498], [.768, .474], [.779, .449], [.799, .424], [.824, .405], [.852, .3925], [.884, .383]];
const streak = stroke(at([.352, .474], [.375, .481], [.4, .488], [.425, .497], [.445, .506]), (t) => .009 * (1 - .55 * t)), mouth = stroke(at([.305, .483], [.317, .485], [.329, .49]), .0032);
const chest = area(at([.3, .488], [.33, .49], [.36, .485], [.4, .497], [.44, .513], [.5, .528], [.5, .56], [.38, .56], [.31, .52])), gill = stroke(at([.412, .438], [.424, .46], [.424, .485], [.41, .51], [.385, .528]), (t) => .004 * Math.sin(Math.PI * t));

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  const c = mix(mix(GOLD, ORANGE, smoothstep(-.08, .07, y)), DEEP, .5 * smoothstep(.1, .17, y));
  return mix(c, PEARL, .7 * smoothstep(.4, .95, scales(x + .006, y, .0175)) * smoothstep(.17, .26, x) * (1 - smoothstep(.66, .76, x)) * smoothstep(.16, .1, Math.abs(y)));
};

export function buildSeaGoldie() {
  const fish = fishContext({
    rig: SWIM_RIGS['sea-goldie'] as SharkRig, nose: .4, texels: [512, 136], rings: 38,
    back: at([.306, .48], [.309, .47], [.32, .455], [.34, .437], [.365, .418], [.39, .403], [.42, .391], [.45, .386], [.49, .386], [.53, .391], [.57, .402], [.61, .42], [.645, .438], [.675, .45], [.7, .455], [.714, .46], [.727, .469], [.737, .481]),
    belly: at([.306, .484], [.311, .494], [.33, .509], [.355, .523], [.38, .533], [.41, .539], [.45, .541], [.49, .542], [.53, .541], [.57, .536], [.61, .528], [.645, .52], [.675, .516], [.7, .516], [.714, .512], [.727, .503], [.737, .491]),
    thick: [[0, .014], [.03, .03], [.08, .046], [.16, .06], [.28, .066], [.42, .061], [.55, .048], [.66, .031], [.73, .017], [.77, .009], [.8, .0008]],
    above: [[0, 2], [1, 1.7]], below: [[0, 2], [1, 1.7]],
    paint: (x, y) => {
      let c = lay(lay(flank(x, y), PEACH, chest(x, y), .012, .75), DEEP, x - at.one([.725, .48])[0], .03, .8);
      c = lay(c, DEEP, streak(x, y) + .009, .006, .8); c = lay(c, VIOLET, streak(x, y), .003);
      c = lay(c, DEEP, gill(x, y), .003, .5);
      return lay(c, hex('#a03c06'), mouth(x, y), .0025);
    },
  });
  fish.body();
  const fin = (root: RGB, tip: RGB, count: number, edge: readonly XY[]) => { const rim = stroke(at(...edge), .0045); return (t: number, v: number, x: number, y: number): RGB =>
    lay(mix(mix(root, tip, smoothstep(.1, .8, v)), DEEP, .4 * rays(t, count) * smoothstep(.1, .4, v)), LILAC, rim(x, y), .003, .85); };
  fish.ridge({ from: at.one([.38, .409])[0], to: at.one([.665, .447])[0], bone: 'Dorsal', cols: 30, edge: at(...dorsal), paint: fin(DEEP, ORANGE, 26, dorsal) });
  // The tall third spine.
  fish.ridge({ from: 0, to: 0, bone: 'Dorsal', cols: 8, rows: 1, base: at([.418, .371], [.424, .355], [.437, .335], [.462, .312]), edge: at([.401, .375], [.408, .357], [.426, .332], [.464, .308]), paint: (t) => mix(DEEP, YELLOW, smoothstep(.5, 1, t)) });
  fish.ridge({ under: true, from: at.one([.545, .535])[0], to: at.one([.664, .517])[0], cols: 20, edge: at(...anal), paint: fin(ORANGE, YELLOW, 14, anal) });
  const rim = stroke(at(...front.slice(0, 6)), .0045), rimAbove = stroke(at(...front.slice(10)), .0045), [hx, hy] = at.one([.69, .486]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .006, stations: 30, upperPivot: .05, lowerPivot: .05,
    paint: (u, x, y) => {
      const c = mix(mix(ORANGE, DEEP, .8 * smoothstep(0, .06, x - hx)), GOLD, .3 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.2, 24) * smoothstep(.03, .08, x - hx));
      return lay(mix(c, YELLOW, .9 * smoothstep(.55, .95, u)), LILAC, Math.max(rim(x, y), rimAbove(x, y)), .003, .8);
    },
  });
  const pectorals = fish.pair({
    root: at.one([.432, .5]), base: [[0, -.02], [0, .022]], edge: [[.05, -.055], [.1, -.06], [.15, -.03], [.165, .012], [.13, .04], [.065, .04]], out: .5, roll: .15,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(ORANGE, YELLOW, smoothstep(0, .5, v)), PEACH, .5 * (1 - rays(t, 13))),
  });
  fish.pair({ root: at.one([.42, .533]), base: [[-.02, 0], [.025, 0]], edge: [[.08, -.05], [.14, -.075], [.21, -.075], [.14, -.03], [.075, 0]], out: .16, roll: -.2, cols: 8, rows: 4, paint: (t) => mix(YELLOW, ORANGE, .5 * rays(t, 6)) });
  fish.eye({ at: at.one([.345, .463]), radius: .0285, rings: [[1, hex('#ff8a1a')], [.92, VIOLET], [.64, hex('#ff9a3a')], [.52, hex('#07050c')]] });
  return fish.rigBones({ tail, pectorals });
}
