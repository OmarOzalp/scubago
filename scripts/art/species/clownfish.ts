/**
 * Clownfish, the false clown anemonefish (Amphiprion ocellaris): a small, sturdy, round-snouted fish, bright orange, with three white bars
 * edged in fine black: one behind the eye, one round the middle that bulges forward along the flank, one on the tail stock. The dorsal
 * dips in the middle where the second bar crosses it; every fin is rounded and rimmed with black, the pectorals big as paddles.
 * Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const ORANGE = hex('#ff6408'), DEEP = hex('#f04a04'), LIGHT = hex('#ff8a1a'), WHITE = hex('#fdfeff'), BLACK = hex('#0b0a0c'), RAY = hex('#d84a06');

const at = traced({ snout: [.091, .277], end: .955, tilt: -1.5, level: [.5, .293] });
const dorsal: XY[] = [[.322, .149], [.325, .115], [.34, .083], [.375, .073], [.42, .082], [.455, .098], [.488, .121], [.515, .138], [.545, .15], [.575, .144], [.612, .129], [.655, .12], [.7, .125], [.74, .145], [.765, .178], [.776, .215], [.77, .243], [.75, .258]];
const anal: XY[] = [[.505, .44], [.54, .467], [.58, .486], [.62, .491], [.67, .485], [.717, .465], [.744, .438], [.753, .41], [.742, .388]];
const bars = any(
  area(at([.195, .15], [.243, .14], [.257, .18], [.27, .21], [.284, .237], [.296, .266], [.293, .3], [.278, .335], [.256, .374], [.236, .42], [.17, .41], [.181, .378], [.203, .358], [.225, .334], [.236, .3], [.235, .265], [.226, .24], [.211, .207])),
  area(at([.488, .115], [.52, .13], [.556, .148], [.546, .2], [.536, .25], [.528, .3], [.522, .35], [.526, .4], [.523, .46], [.475, .46], [.463, .39], [.453, .35], [.445, .32], [.435, .29], [.438, .26], [.46, .235], [.49, .205], [.507, .18], [.508, .15])),
  area(at([.737, .24], [.768, .262], [.79, .235], [.825, .203], [.798, .24], [.782, .285], [.778, .33], [.782, .37], [.82, .405], [.785, .394], [.76, .388], [.742, .4], [.735, .35], [.732, .3])),
);
const mouth = stroke(at([.09, .279], [.106, .283], [.121, .29]), .003), gill = stroke(at([.292, .24], [.305, .275], [.303, .315], [.288, .35]), (t) => .0035 * Math.sin(Math.PI * t));

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  const c = mix(mix(DEEP, ORANGE, smoothstep(.2, .1, y)), LIGHT, .8 * smoothstep(-.02, -.16, y) + .35 * smoothstep(.16, .02, x));
  const bar = bars(x, y);
  return lay(lay(c, BLACK, bar + .0055, .0022), WHITE, bar, .0022);
};

export function buildClownfish() {
  const fish = fishContext({
    rig: SWIM_RIGS.clownfish as SharkRig, nose: .4, texels: [512, 160], rings: 38,
    back: at([.091, .272], [.095, .252], [.108, .23], [.13, .21], [.16, .193], [.2, .178], [.24, .167], [.28, .157], [.325, .148], [.37, .143], [.43, .143], [.5, .151], [.56, .163], [.62, .181], [.68, .208], [.72, .234], [.755, .256], [.785, .266], [.806, .285], [.816, .31]),
    belly: at([.091, .281], [.097, .302], [.113, .325], [.138, .348], [.17, .371], [.21, .393], [.25, .411], [.3, .428], [.36, .439], [.44, .442], [.52, .441], [.58, .435], [.64, .421], [.69, .403], [.73, .389], [.755, .384], [.785, .381], [.806, .362], [.816, .336]),
    thick: [[0, .022], [.03, .046], [.08, .064], [.16, .079], [.28, .085], [.42, .079], [.55, .065], [.68, .044], [.77, .028], [.81, .015], [.845, .0008]],
    above: [[0, 2], [.3, 2], [.6, 1.6], [1, 1.4]], below: [[0, 2], [.45, 2], [.65, 1.6], [1, 1.4]],
    paint: (x, y) => {
      const c = lay(flank(x, y), RAY, gill(x, y), .003, .7);
      return lay(c, hex('#8a2a06'), mouth(x, y), .0025);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.24, .95], belly: [.48, .95] });
  const fin = (count: number, edge: readonly XY[]) => { const rim = stroke(at(...edge), .0165); return (t: number, v: number, x: number, y: number): RGB =>
    lay(mix(flank(x, y), RAY, .4 * rays(t, count) * smoothstep(.2, .5, v) * smoothstep(.02, 0, bars(x, y))), BLACK, rim(x, y), .003); };
  fish.ridge({ from: at.one([.322, .149])[0], to: at.one([.75, .255])[0], bone: 'Dorsal', cols: 36, edge: at(...dorsal), paint: fin(30, dorsal) });
  fish.ridge({ under: true, from: at.one([.505, .44])[0], to: at.one([.742, .386])[0], cols: 20, edge: at(...anal), paint: fin(18, anal) });
  const tail = fish.tail({
    at: at.one([.785, .324])[0], half: .062, cols: 26, edge: at([.825, .405], [.88, .413], [.925, .412], [.948, .392], [.955, .355], [.953, .31], [.944, .26], [.926, .215], [.895, .19], [.86, .192], [.825, .205]),
    paint: (t, v, x, y) => { const c = lay(lay(mix(ORANGE, RAY, .45 * rays(t, 15) * smoothstep(.2, .5, v)), BLACK, bars(x, y) + .0055, .0022), WHITE, bars(x, y), .0022); return lay(c, BLACK, v - .83, .03); },
  });
  const paddle = (count: number) => (t: number, v: number): RGB => lay(mix(mix(ORANGE, LIGHT, .4), RAY, .5 * rays(t, count) * smoothstep(.15, .5, v)), BLACK, v - .82, .03);
  const pectorals = fish.pair({
    root: at.one([.315, .35]), base: [[0, -.035], [0, .035]], edge: [[.055, -.095], [.115, -.112], [.165, -.085], [.188, -.02], [.18, .045], [.135, .085], [.07, .075]], out: .55, roll: .15, cols: 14,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: paddle(14),
  });
  fish.pair({ root: at.one([.325, .432]), base: [[-.025, 0], [.03, 0]], edge: [[.04, -.085], [.085, -.11], [.13, -.095], [.145, -.05], [.105, -.012]], out: .16, roll: -.2, cols: 10, rows: 4, paint: paddle(7) });
  fish.eye({ at: at.one([.182, .238]), radius: .0315, rings: [[1, hex('#c83e04')], [.86, hex('#ff8420')], [.62, hex('#060406')]] });
  return fish.rigBones({ tail, pectorals });
}
