/**
 * Garibaldi (Hypsypops rubicundus): the big, blazing orange damselfish of Californian kelp, one colour from lips to tail: a deep, thick
 * oval with a steep forehead, a small full-lipped mouth and a small pale-ringed eye; the dorsal and anal fins end in swept points and
 * the tail is a heart of two broad, rounded lobes. Only the gill cover's edge, the rows of its scales and the fins' rays are drawn a
 * shade deeper. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const ORANGE = hex('#ff6a06'), BRIGHT = hex('#ff8010'), DEEP = hex('#ff5604'), EMBER = hex('#e24602'), LIP = hex('#ffa040');

const at = traced({ snout: [.09, .328], end: .94, level: [.5, .325] });
const dorsal: XY[] = [[.21, .182], [.25, .145], [.3, .128], [.36, .12], [.43, .12], [.5, .127], [.57, .138], [.63, .146], [.69, .15], [.75, .161], [.79, .179], [.812, .196], [.785, .208], [.75, .22], [.72, .238], [.692, .262]];
const anal: XY[] = [[.52, .45], [.57, .455], [.62, .466], [.67, .478], [.72, .486], [.76, .484], [.787, .472], [.782, .45], [.765, .425], [.742, .398], [.722, .376]];
const mouth = stroke(at([.088, .333], [.1, .336], [.113, .343]), .003), lips = area(at([.08, .318], [.1, .321], [.115, .333], [.127, .352], [.118, .364], [.1, .36], [.08, .345]));
const gill = stroke(at([.236, .262], [.25, .28], [.253, .31], [.25, .335], [.262, .36], [.26, .392], [.24, .418]), (t) => .0055 * Math.sin(Math.PI * Math.min(1, t + .05))), cheek = stroke(at([.205, .285], [.212, .325], [.205, .365], [.18, .39]), (t) => .003 * Math.sin(Math.PI * t));

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  const c = mix(mix(ORANGE, BRIGHT, smoothstep(.05, -.16, y)), DEEP, .55 * smoothstep(.1, .22, y));
  return mix(c, EMBER, .2 * scales(x, y, .027) * smoothstep(.2, .28, x) * (1 - smoothstep(.75, .85, x)));
};

export function buildGaribaldi() {
  const fish = fishContext({
    rig: SWIM_RIGS.garibaldi as SharkRig, nose: .4, texels: [512, 144], rings: 38,
    back: at([.09, .325], [.093, .309], [.105, .288], [.127, .255], [.152, .224], [.183, .196], [.225, .171], [.28, .153], [.34, .146], [.42, .15], [.5, .164], [.57, .187], [.63, .216], [.68, .247], [.72, .267], [.755, .275], [.785, .278], [.815, .288], [.845, .306]),
    belly: at([.09, .331], [.095, .35], [.112, .366], [.15, .392], [.19, .417], [.23, .438], [.28, .463], [.33, .478], [.4, .483], [.47, .475], [.53, .458], [.59, .435], [.64, .409], [.69, .383], [.73, .371], [.755, .37], [.785, .368], [.815, .358], [.845, .34]),
    thick: [[0, .02], [.03, .044], [.08, .063], [.16, .08], [.28, .089], [.42, .083], [.55, .067], [.68, .044], [.78, .026], [.83, .014], [.89, .0008]],
    above: [[0, 2], [1, 1.6]], below: [[0, 2], [1, 1.6]],
    paint: (x, y) => {
      let c = lay(flank(x, y), LIP, lips(x, y), .008, .75);
      c = lay(c, EMBER, Math.max(gill(x, y), cheek(x, y)), .003, .7);
      return lay(c, hex('#7c2202'), mouth(x, y), .0025);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.18, .8], belly: [.52, .8] });
  const fin = (count: number) => (t: number, v: number, x: number, y: number): RGB => mix(mix(flank(x, y), DEEP, .7 * smoothstep(.1, .7, v)), EMBER, .45 * rays(t, count) * smoothstep(.15, .45, v));
  fish.ridge({ from: at.one([.21, .182])[0], to: at.one([.692, .255])[0], bone: 'Dorsal', cols: 32, edge: at(...dorsal), paint: fin(30) });
  fish.ridge({ under: true, from: at.one([.52, .45])[0], to: at.one([.72, .375])[0], cols: 22, edge: at(...anal), paint: fin(16) });
  const tail = fish.tail({
    at: at.one([.79, .323])[0], half: .052, cols: 32, edge: at([.835, .419], [.862, .444], [.895, .451], [.922, .437], [.935, .408], [.928, .376], [.908, .352], [.886, .334], [.884, .322], [.904, .302], [.926, .275], [.94, .245], [.938, .222], [.918, .211], [.888, .214], [.855, .23], [.82, .252]),
    paint: (t, v) => mix(mix(ORANGE, DEEP, .7 * smoothstep(.25, 1, v)), EMBER, .45 * rays(t, 20) * smoothstep(.25, .6, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.283, .385]), base: [[0, -.032], [0, .032]], edge: [[.055, -.08], [.115, -.095], [.17, -.075], [.2, -.015], [.194, .05], [.135, .078], [.068, .064]], out: .5, roll: .15,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(ORANGE, BRIGHT, .7), EMBER, .45 * rays(t, 14) * smoothstep(.1, .4, v)),
  });
  fish.pair({ root: at.one([.32, .462]), base: [[-.02, 0], [.035, 0]], edge: [[.08, -.045], [.14, -.065], [.2, -.06], [.15, -.022], [.09, .002]], out: .16, roll: -.2, cols: 8, rows: 4, paint: (t) => mix(ORANGE, EMBER, .45 * rays(t, 6)) });
  fish.eye({ at: at.one([.157, .32]), radius: .0235, rings: [[1, hex('#e04a04')], [.86, hex('#aebfd0')], [.6, hex('#06080c')]] });
  return fish.rigBones({ tail, pectorals });
}
