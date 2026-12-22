/**
 * Blue shark (Prionace glauca): the slimmest of the big ocean sharks. A long, narrow, pointed snout with a big dark eye; very long, narrow
 * pectorals swept back like a swallow's wings; a small dorsal set well behind them. Deep indigo on the back, vivid blue down the flank, then,
 * all at once, white. A long upper tail lobe.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep } from './kit';
import { lay, mottle } from './draw';
import { drawnShark, eyeRings, levelled, swung } from './shark-kit';

const INDIGO = hex('#22366f'), BLUE = hex('#3f79c6'), SKY = hex('#8fbbe4'), BELLY = hex('#f8faf9'), FIN = hex('#2b4684'), DUSK = hex('#141d38');
const at = levelled({ snout: [.038, .146], end: .945, centre: [[.038, .1465], [.15, .15], [.25, .145], [.35, .1395], [.45, .1385], [.55, .134], [.65, .137], [.74, .14]] });
const line = curve(at([.038, .148], [.09, .1445], [.15, .143], [.21, .145], [.27, .148], [.33, .155], [.4, .152], [.47, .142], [.55, .1355], [.65, .137], [.74, .143]));

export function buildBlueShark() {
  const up = (...points: [number, number][]) => at(...swung(points, [.735, .14], -8));
  return drawnShark({
    rig: SWIM_RIGS['blue-shark'] as SharkRig, nose: .4,
    back: at([.038, .146], [.041, .1425], [.06, .138], [.09, .131], [.13, .12], [.17, .11], [.21, .0995], [.25, .0915], [.3, .0835], [.35, .078], [.395, .0745], [.43, .0785], [.49, .088], [.53, .094], [.58, .102], [.63, .11], [.68, .1195], [.72, .125], [.75, .129]),
    belly: at([.038, .146], [.041, .1495], [.06, .157], [.09, .165], [.12, .1715], [.13, .174], [.137, .18], [.15, .186], [.18, .1925], [.22, .196], [.27, .198], [.33, .1995], [.4, .1985], [.45, .194], [.5, .182], [.53, .173], [.58, .166], [.62, .162], [.68, .1565], [.72, .154], [.75, .1525]),
    thick: [[0, 0], [.004, .009], [.015, .018], [.04, .03], [.08, .042], [.13, .052], [.2, .061], [.28, .064], [.37, .061], [.47, .051], [.57, .037], [.66, .024], [.72, .016], [.765, .011], [.8, .008]],
    waist: [[0, .5], [.12, .45], [.35, .48], [.8, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2.1], [.12, 2.5], [.4, 2.2], [.8, 2]],
    paint: (x, y, up) => {
      const d = y - line(x), blue = mix(mix(SKY, BLUE, smoothstep(0, .012, d)), INDIGO, Math.max(smoothstep(.014, .05, d + .006 * mottle(x * 20, y * 40, 3)), smoothstep(.72, .93, up)));
      return lay(BELLY, blue, d, .006);
    },
    dorsal: { front: at([.385, .09], [.405, .0705], [.42, .051], [.435, .034], [.45, .021], [.4615, .0165]), trail: at([.475, .1], [.493, .0885], [.476, .073], [.4735, .055], [.474, .036], [.4705, .0225], [.4615, .0165]), thickness: .015 },
    dorsal2: { front: at([.63, .12], [.645, .104], [.655, .0975], [.666, .0945]), trail: at([.67, .132], [.688, .1255], [.6735, .112], [.6695, .1], [.666, .0945]) },
    anal: { front: at([.615, .153], [.635, .168], [.65, .178], [.6695, .183]), trail: at([.675, .15], [.688, .1575], [.6695, .168], [.666, .1755], [.6695, .183]) },
    tail: {
      front: [...at([.792, .234], [.775, .222], [.76, .202], [.744, .18], [.725, .154]), ...up([.732, .125], [.755, .113], [.79, .094], [.83, .076], [.865, .06], [.89, .0505], [.915, .0425], [.947, .04])],
      trail: [...at([.792, .234], [.794, .213], [.7905, .19], [.788, .172], [.789, .162]), ...up([.798, .152], [.816, .137], [.842, .119], [.868, .1015], [.891, .085], [.902, .0855], [.924, .061], [.947, .04])],
      thickness: .018,
    },
    pectoral: { root: at.one([.275, .176]), front: [[-.01, -.02], [.028, .045], [.072, .108], [.118, .165], [.162, .207], [.196, .226]], trail: [[.066, -.02], [.08, .01], [.076, .04], [.104, .102], [.148, .166], [.196, .226]], droop: .42, thickness: .014 },
    pelvic: { root: at.one([.525, .168]), front: [[0, -.012], [.024, .016], [.048, .03]], trail: [[.045, -.012], [.072, .001], [.056, .015], [.048, .03]], droop: .8 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'pelvic' || part === 'anal') return lay(mix(BELLY, SKY, .25), FIN, v - .85, .2, .5);
      if (under) return lay(BELLY, DUSK, v - .94, .06, .7);
      if (part === 'tail') return lay(mix(FIN, BLUE, .7 * smoothstep(.05, .5, u) * (1 - smoothstep(.75, 1, u))), DUSK, Math.max(u - .95, v - .93), .08, .7);
      return lay(mix(FIN, BLUE, .15 + .4 * u), DUSK, v - .98, .12, .7);
    },
    eye: { at: at.one([.128, .146]), radius: .0118, rings: eyeRings('#dfe6e8', '#15161a', .78), dome: .4 },
    gills: { lines: [at([.234, .139], [.234, .153], [.236, .167]), at([.248, .137], [.248, .152], [.25, .168]), at([.262, .136], [.262, .151], [.262, .167]), at([.274, .136], [.273, .15], [.271, .164]), at([.284, .138], [.282, .149], [.279, .159])], width: .0017, color: hex('#2b4270') },
    mouth: { line: at([.129, .1735], [.142, .1705], [.158, .1705], [.172, .1735], [.18, .177]), width: .002, color: hex('#6e5a62') },
    nostrils: { lines: [at([.085, .153], [.0905, .158])], width: .002, color: hex('#46506a') },
  });
}
