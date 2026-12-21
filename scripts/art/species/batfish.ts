/**
 * Longfin batfish (Platax teira): a silver plate of a fish, taller than it is long, with a blunt little face at its front: a round forehead,
 * a small mouth low down and a modest, yellow-ringed eye. Smoky bars run down through the eye, behind the head and before the tail, bright
 * silver between them; a black blotch lies under the pectoral. The dorsal and anal fins sweep high and low like sails, dusky toward a
 * black rim, the tail is a broad fan with a black edge, and the pectorals and the long pelvics are yellow.
 * Traced from a photograph of its side, its sails a little higher, as a younger one carries them.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const SILVER = hex('#e9eff0'), WHITE = hex('#fafcfb'), GREY = hex('#cdd6d8'), BAR = hex('#3e4649'), DUSK = hex('#5c666a'), BLACK = hex('#101315'), YELLOW = hex('#f2d21c'), OLIVE = hex('#a8951a'), CREAM = hex('#efe9b8');

const at = traced({ snout: [.187, .381], end: .748, tilt: -6, level: [.43, .374] });
const dorsal: XY[] = [[.315, .211], [.36, .182], [.41, .159], [.46, .13], [.51, .1], [.56, .075], [.605, .058], [.64, .051], [.664, .065], [.68, .102], [.689, .158], [.688, .22], [.68, .29], [.666, .345], [.646, .385], [.624, .408]];
const anal: XY[] = [[.39, .57], [.43, .594], [.47, .626], [.51, .663], [.545, .694], [.572, .71], [.6, .706], [.618, .68], [.628, .636], [.631, .588], [.625, .53], [.614, .478]];
const eyeBar = area(at([.214, .315], [.236, .262], [.262, .228], [.3, .19], [.296, .225], [.28, .265], [.268, .305], [.264, .345], [.26, .385], [.25, .42], [.237, .45], [.224, .44], [.227, .385], [.222, .345]));
const headBar = area(at([.35, .17], [.338, .22], [.322, .28], [.312, .325], [.315, .38], [.325, .43], [.34, .48], [.36, .535], [.385, .535], [.392, .48], [.387, .42], [.383, .36], [.389, .3], [.405, .24], [.43, .18], [.45, .12], [.4, .13]));
const rearBar = area(at([.52, .06], [.488, .13], [.466, .2], [.452, .27], [.442, .33], [.434, .4], [.43, .46], [.434, .53], [.45, .61], [.485, .67], [.55, .76], [.66, .76], [.66, .5], [.78, .44], [.72, .1], [.65, 0], [.58, 0]));
const blotch = any(disc(...at.one([.374, .501]), .042), stroke(at([.408, .53], [.399, .555]), .011));
const rim = any(stroke(at(...dorsal), (t) => .003 + .011 * smoothstep(.25, .6, t)), stroke(at(...anal), (t) => .003 + .011 * smoothstep(.2, .5, t)));
const mouth = stroke(at([.186, .381], [.198, .383], [.212, .389]), .004), gill = stroke(at([.314, .335], [.321, .365], [.316, .395], [.302, .425], [.272, .443], [.24, .441]), (t) => .004 * Math.sin(Math.PI * t));

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  const low = smoothstep(-.08, -.26, y);
  let c = mix(SILVER, WHITE, .8 * low);
  c = lay(c, BAR, headBar(x, y), .012, .82 * (1 - .75 * low));
  // The last bar is darkest at its front and clears toward the tail; the sails stay dusky.
  const last = rearBar(x, y), sails = smoothstep(.22, .5, Math.abs(y + .02));
  c = lay(c, mix(mix(BAR, GREY, smoothstep(.012, .085, last)), DUSK, sails), last, .016, .85);
  c = lay(c, CREAM, -.17 - y, .06, .45 * (1 - smoothstep(.35, .5, x)));
  return lay(c, BLACK, blotch(x, y), .005, .95);
};

export function buildBatfish() {
  const fish = fishContext({
    rig: SWIM_RIGS.batfish as SharkRig, nose: .4, texels: [512, 176], rings: 40,
    back: at([.187, .378], [.19, .366], [.198, .345], [.213, .305], [.235, .263], [.265, .231], [.3, .212], [.35, .2], [.4, .195], [.45, .205], [.5, .234], [.55, .287], [.59, .347], [.62, .395], [.638, .412], [.652, .425], [.66, .44]),
    belly: at([.187, .382], [.19, .4], [.198, .424], [.213, .449], [.24, .474], [.27, .5], [.31, .528], [.355, .553], [.4, .573], [.45, .58], [.5, .568], [.55, .534], [.59, .494], [.62, .471], [.638, .465], [.652, .456], [.66, .443]),
    thick: [[0, .02], [.03, .042], [.08, .056], [.16, .068], [.28, .075], [.42, .071], [.55, .058], [.68, .04], [.76, .026], [.81, .014], [.85, .0008]],
    above: [[0, 2], [.14, 1.9], [.3, 1.4], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.45, 1.4], [1, 1.25]],
    paint: (x, y) => {
      let c = lay(flank(x, y), BAR, eyeBar(x, y), .01, .88);
      c = lay(c, GREY, gill(x, y), .003, .8);
      return lay(c, BLACK, mouth(x, y), .003, .85);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.2, .95], belly: [.36, .95] });
  const fin = (count: number) => (t: number, v: number, x: number, y: number): RGB => lay(mix(flank(x, y), BAR, .38 * rays(t, count) * smoothstep(.2, .6, v)), BLACK, rim(x, y), .006);
  fish.ridge({ from: at.one([.31, .21])[0], to: at.one([.622, .398])[0], bone: 'Dorsal', cols: 30, rows: 5, sink: .02, edge: at(...dorsal), paint: fin(36) });
  fish.ridge({ under: true, from: at.one([.39, .565])[0], to: at.one([.622, .47])[0], cols: 26, rows: 5, sink: .02, edge: at(...anal), paint: fin(28) });
  const tail = fish.tail({
    at: at.one([.638, .439])[0], half: .038, edge: at([.662, .602], [.692, .563], [.717, .518], [.73, .47], [.737, .43], [.742, .388], [.747, .345]),
    paint: (t, v) => lay(lay(mix(GREY, DUSK, .6 * rays(t, 18) * smoothstep(.05, .4, v)), DUSK, .14 - v, .08, .7), BLACK, v - .84, .05),
  });
  const pectorals = fish.pair({
    root: at.one([.318, .42]), base: [[0, -.028], [0, .028]], edge: [[.05, -.045], [.1, -.03], [.142, .03], [.155, .075], [.115, .085], [.06, .065]], out: .45, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(YELLOW, OLIVE, .6 * (1 - rays(t, 12))), WHITE, .16 - v, .05),
  });
  fish.pair({
    root: at.one([.275, .495]), base: [[-.02, .004], [.035, 0]], edge: [[.08, -.11], [.16, -.165], [.25, -.18], [.18, -.095], [.1, -.02]], out: .12, roll: -.15, cols: 10, rows: 4,
    paint: (t) => mix(YELLOW, OLIVE, .7 * (1 - rays(t, 6))),
  });
  fish.eye({ at: at.one([.247, .341]), radius: .031, rings: [[1, hex('#2a2f30')], [.8, hex('#d9b93a')], [.58, hex('#050607')]] });
  return fish.rigBones({ tail, pectorals });
}
