/**
 * Masked butterflyfish (Chaetodon semilarvatus) of the Red Sea: a tall, paper-flat golden disc with a short pointed snout and one blue-grey
 * patch behind the eye like a mask pushed back; a dozen thin orange-brown lines run down the flank, bowed and thicker toward the belly.
 * The big rounded dorsal and anal fins glow orange and carry a fine dark line inside their rim; the short tail is yellow.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const GOLD = hex('#ffcc0a'), LIGHT = hex('#ffe02c'), AMBER = hex('#fb9d0c'), LINE = hex('#cf6a0a'), MASK = hex('#5d6c8c'), SLATE = hex('#46546f'), DARK = hex('#33290c'), RIM = hex('#ecdf3a'), PALE = hex('#dff0f2');

const at = traced({ snout: [.2, .388], end: .897, tilt: 1.5, level: [.5, .325] });
const dorsal: XY[] = [[.325, .175], [.355, .133], [.395, .103], [.44, .085], [.5, .073], [.6, .068], [.69, .069], [.76, .083], [.81, .107], [.85, .14], [.872, .18], [.873, .215], [.85, .252], [.82, .281], [.795, .304]];
const anal: XY[] = [[.47, .537], [.55, .549], [.62, .562], [.7, .568], [.76, .557], [.81, .536], [.846, .5], [.862, .462], [.857, .434], [.835, .412], [.81, .39], [.788, .377]];
const line = (width: number, ...points: XY[]) => stroke(at(...points.map(([x, y]) => [x / 100, y / 100] as const)), (t) => width * (.55 + .55 * t) * smoothstep(-.02, .12, t) * smoothstep(1.03, .88, t));
const lines = any(
  line(.003, [43, 12], [42.5, 20], [42, 28], [40.8, 36]), line(.004, [45.2, 11], [44.5, 20], [44.3, 28], [42.8, 37]), line(.005, [47.7, 10.5], [46.6, 20], [46, 30], [44.2, 37], [43.7, 45]),
  line(.0068, [50, 11], [49.2, 20], [48.5, 30], [46.7, 38], [45.2, 46], [45, 51]), line(.0082, [51.8, 11], [52.3, 20], [51.5, 30], [49, 40], [47.3, 48], [47, 52]), line(.0088, [54.3, 11], [55.2, 20], [54.2, 30], [52.5, 40], [50, 48], [49.5, 52]),
  line(.0088, [56.7, 12], [58, 20], [57.2, 30], [55.3, 40], [52.5, 50], [51.5, 53]), line(.0088, [58.5, 12.5], [60.5, 20], [60.1, 30], [58.8, 40], [56, 49], [53.6, 54]), line(.0082, [61.5, 14.5], [63, 20], [62.6, 30], [61.5, 40], [59, 49], [57.2, 53.7]),
  line(.007, [65.5, 19], [65.3, 30], [64.4, 40], [62, 48], [59.6, 53]), line(.006, [67.5, 19], [67.8, 30], [67, 40], [65.5, 47], [63.5, 51.5]), line(.005, [69.5, 24], [69.7, 32], [69, 40], [68, 49]),
);
const mask = area(at([.262, .335], [.283, .318], [.3, .304], [.33, .299], [.355, .316], [.369, .345], [.378, .378], [.361, .406], [.336, .436], [.314, .467], [.3, .458], [.285, .43], [.275, .395], [.268, .365]));
const insideDorsal = stroke(at([.74, .092], [.8, .117], [.84, .151], [.856, .192], [.843, .232], [.818, .266], [.792, .298]), (t) => .0036 * smoothstep(0, .25, t)), insideAnal = stroke(at([.72, .556], [.78, .54], [.822, .51], [.843, .47], [.842, .437], [.822, .407], [.796, .386]), (t) => .0036 * smoothstep(0, .25, t));
const glow = any(area(at([.62, .07], [.72, .075], [.82, .13], [.85, .19], [.8, .27], [.75, .24], [.71, .16])), area(at([.58, .56], [.7, .56], [.8, .53], [.84, .46], [.8, .395], [.75, .44], [.68, .51])));
const mouth = stroke(at([.199, .39], [.214, .395], [.229, .397]), .0028);

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  let c = mix(GOLD, LIGHT, .8 * smoothstep(.05, .25, y) * (1 - smoothstep(.5, .7, x)));
  c = lay(c, AMBER, glow(x, y), .05, .85);
  c = lay(c, LINE, lines(x, y), .002, .92);
  c = lay(c, PALE, Math.max(insideDorsal(x, y - .006), insideAnal(x - .006, y)), .002, .5);
  return lay(c, DARK, any(insideDorsal, insideAnal)(x, y), .0018, .9);
};

export function buildMaskedButterflyfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['masked-butterflyfish'] as SharkRig, nose: .4, texels: [512, 184], rings: 40,
    back: at([.2, .386], [.205, .377], [.22, .363], [.238, .352], [.25, .339], [.262, .31], [.28, .27], [.3, .225], [.325, .178], [.355, .143], [.39, .12], [.43, .106], [.49, .1], [.55, .103], [.62, .12], [.68, .152], [.73, .203], [.77, .265], [.792, .296], [.812, .31], [.826, .33]),
    belly: at([.2, .389], [.205, .399], [.22, .407], [.238, .416], [.26, .433], [.29, .457], [.32, .479], [.355, .503], [.4, .523], [.45, .535], [.52, .535], [.58, .52], [.64, .492], [.7, .45], [.75, .404], [.792, .377], [.812, .364], [.826, .344]),
    thick: [[0, .01], [.03, .02], [.08, .038], [.16, .056], [.28, .066], [.42, .064], [.55, .054], [.68, .038], [.8, .022], [.86, .012], [.905, .0008]],
    above: [[0, 2], [.1, 1.9], [.28, 1.4], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.45, 1.4], [1, 1.25]],
    paint: (x, y) => {
      const c = lay(flank(x, y), mix(MASK, SLATE, smoothstep(-.02, -.18, y)), mask(x, y), .0035);
      return lay(c, hex('#8a5a08'), mouth(x, y), .002);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.2, .95], belly: [.4, .95] });
  const fin = (count: number, edge: readonly XY[]) => { const rim = stroke(at(...edge), .017); return (t: number, v: number, x: number, y: number): RGB => {
    const c = lay(mix(flank(x, y), AMBER, .35 * rays(t, count) * smoothstep(.4, .75, v)), RIM, rim(x, y) * smoothstep(.45, .6, x), .003, .85);
    return lay(c, DARK, any(insideDorsal, insideAnal)(x, y), .0018, .9);
  }; };
  fish.ridge({ from: at.one([.325, .178])[0], to: at.one([.792, .29])[0], bone: 'Dorsal', cols: 30, sink: .02, edge: at(...dorsal), paint: fin(40, dorsal) });
  fish.ridge({ under: true, from: at.one([.47, .52])[0], to: at.one([.788, .38])[0], cols: 26, sink: .02, edge: at(...anal), paint: fin(32, anal) });
  const tail = fish.tail({
    at: at.one([.798, .338])[0], half: .05, edge: at([.876, .444], [.888, .42], [.895, .38], [.897, .34], [.895, .3], [.89, .268], [.88, .24]),
    paint: (t, v) => lay(lay(mix(GOLD, AMBER, .4 * (1 - rays(t, 17)) * smoothstep(.1, .5, v)), DARK, .035 - Math.abs(v - .83), .02, .75), RIM, v - .88, .015),
  });
  const pectorals = fish.pair({
    root: at.one([.4, .388]), base: [[0, -.03], [0, .03]], edge: [[.04, -.055], [.085, -.03], [.12, .04], [.125, .1], [.11, .14], [.06, .1]], out: .42, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(AMBER, LIGHT, smoothstep(0, .5, v)), GOLD, .8 * rays(t, 14)),
  });
  fish.pair({ root: at.one([.4, .518]), base: [[-.02, 0], [.03, 0]], edge: [[.09, -.05], [.15, -.07], [.2, -.065], [.14, -.03], [.08, 0]], out: .12, roll: -.15, cols: 8, rows: 4, paint: (t) => mix(GOLD, AMBER, .3 * (1 - rays(t, 6))) });
  fish.eye({ at: at.one([.279, .352]), radius: .032, rings: [[1, hex('#1c1d26')], [.84, hex('#6b6a72')], [.62, hex('#040407')]] });
  return fish.rigBones({ tail, pectorals });
}
