/**
 * Zebra shark (Stegostoma tigrinum), a leopard on the sand: tan-yellow, crowded with dark brown spots from the nape to the tail's tip. A
 * blunt, broad head with a small mouth and short barbels; a body stepped with low ridges running back along it; two low dorsal fins growing out
 * of the back's own ridge, the first much the bigger; wide, round pectorals; and a tail nearly as long as all the rest, one long blade
 * with no lower lobe to speak of.
 * Traced from a photograph of its side.
 */
import type { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, scattered, traced } from './draw';
import { barbel, drawnShark, eyeRings, girth, shade } from './shark-kit';

const BACK = hex('#bfa363'), FLANK = hex('#dcc68f'), BELLY = hex('#f6eedb'), SPOT = hex('#3b2a1a'), FIN = hex('#cfb679'), RIDGE = hex('#efe0b4');
const at = traced({ snout: [.167, .165], end: .966, level: [.42, .175] });

const back = at([.167, .165], [.1685, .1585], [.173, .153], [.182, .146], [.2, .135], [.22, .126], [.245, .12], [.27, .117], [.3, .1165], [.33, .118], [.37, .1215], [.4, .126], [.44, .1375], [.486, .158], [.52, .1685], [.55, .178], [.575, .186], [.6, .1895], [.63, .188], [.68, .182]);
const belly = at([.167, .165], [.1685, .1695], [.173, .176], [.182, .185], [.2, .1995], [.22, .2085], [.25, .214], [.3, .2185], [.35, .222], [.4, .2235], [.45, .2215], [.5, .2235], [.53, .2295], [.56, .2345], [.6, .2355], [.63, .2325], [.68, .222]);
const thick = [[0, 0], [.002, .03], [.01, .048], [.03, .063], [.06, .074], [.11, .081], [.18, .082], [.26, .074], [.34, .06], [.42, .044], [.5, .03], [.56, .02], [.65, .012]] as const;
const waist = [[0, .5], [.08, .35], [.3, .36], [.65, .5]] as const;
const round = girth({ back, belly, thick, waist });

const dark = shade(
  at([.167, .182], [.2, .187], [.25, .189], [.3, .191], [.4, .207], [.47, .214], [.55, .222], [.68, .225]),
  at([.167, .168], [.2, .17], [.25, .172], [.3, .172], [.4, .19], [.47, .2], [.55, .208], [.68, .215]),
);
/** Leopard spots: `size` apart, a little ragged, the bigger ones crowding the flank. */
const spotted = (c: RGB, a: number, b: number, size: number, seed: number, full = .33) => {
  const { near, own } = scattered(a / size + .25 * lumps(a * 40, b * 40, seed), b / (size * .92) + .25 * lumps(a * 40 + 9, b * 40, seed), seed, .75);
  return lay(c, SPOT, (full + .1 * (own - .5) - near + .07 * lumps(a * 170, b * 170, seed + 1)) * size, .0014, .92);
};
const skin = (x: number, y: number, up: number, p: Vector3) => {
  const { share, around } = round(x, p);
  let c = mix(mix(FLANK, BACK, smoothstep(.4, .95, up)), BACK, .3 * mottle(x * 18, around * 30, 2));
  // The ridges: a pale crest with its shade below it.
  if (x > .1) for (const at_ of [.36, .72, 1.02]) c = lay(lay(c, SPOT, .03 - Math.abs(share - at_ - .05), .03, .22 * smoothstep(.1, .2, x)), RIDGE, .018 - Math.abs(share - at_), .016, .8 * smoothstep(.1, .2, x));
  const head = 1 - smoothstep(.1, .17, x), size = .0135 + .0085 * smoothstep(.1, .22, x);
  c = head > .5 ? spotted(c, x, around, .0135, 5, .1 + .16 * smoothstep(.03, .1, x)) : spotted(c, x, around, size > .02 ? .022 : .0175, 7);
  return mix(BELLY, c, dark(x, y));
};

export function buildZebraShark() {
  return drawnShark({
    rig: SWIM_RIGS['zebra-shark'] as SharkRig, nose: .4, texels: [512, 184],
    back, belly, thick, waist, above: [[0, 2.2], [.12, 1.9], [.35, 1.65], [.65, 1.9]], below: [[0, 2.5], [.15, 2.8], [.65, 2.2]], paint: skin,
    dorsal: { front: at([.37, .14], [.405, .1235], [.43, .1165], [.455, .112], [.472, .111]), trail: at([.48, .172], [.4905, .159], [.4905, .145], [.4925, .13], [.4885, .1165], [.472, .111]), thickness: .017 },
    dorsal2: { front: at([.485, .178], [.51, .1655], [.535, .1605], [.556, .159]), trail: at([.57, .198], [.5805, .1865], [.5745, .175], [.569, .1655], [.556, .159]), thickness: .011 },
    anal: { front: at([.52, .22], [.545, .243], [.56, .255], [.576, .262]), trail: at([.575, .228], [.583, .235], [.579, .246], [.584, .256], [.576, .262]) },
    tail: {
      front: at([.652, .2555], [.635, .2475], [.617, .2375], [.6, .23], [.595, .189], [.64, .184], [.68, .174], [.73, .157], [.78, .137], [.83, .117], [.88, .099], [.92, .0875], [.95, .08], [.966, .079]),
      trail: at([.652, .2555], [.665, .2535], [.68, .249], [.695, .244], [.71, .2385], [.73, .2305], [.755, .22], [.79, .201], [.825, .181], [.86, .16], [.895, .1375], [.922, .118], [.944, .101], [.966, .079]),
      thickness: .022, stations: 30,
    },
    pectoral: { root: at.one([.3, .205]), front: [[-.012, -.022], [.01, .04], [.032, .09], [.06, .134], [.09, .162], [.118, .17]], trail: [[.12, -.022], [.14, .01], [.137, .045], [.143, .095], [.15, .138], [.143, .162], [.118, .17]], droop: .32, thickness: .018 },
    pelvic: { root: at.one([.425, .213]), front: [[0, -.012], [.026, .026], [.058, .046]], trail: [[.066, -.012], [.092, .004], [.09, .03], [.076, .045], [.058, .046]], droop: .5 },
    fin: (part, u, v, x, y, under) => {
      if (under) return mix(BELLY, FLANK, .15);
      if (part === 'anal') return mix(BELLY, FLANK, .3);
      const c = mix(FIN, part === 'tail' ? FLANK : RIDGE, .25 + .35 * u);
      if (part === 'tail') return lay(spotted(c, x, y, .021, 9, .27), mix(SPOT, BACK, .3), v - .9, .1, .7);
      const [across, long] = part === 'pectoral' ? [.12, .19] : part === 'pelvic' ? [.08, .06] : part === 'dorsal' ? [.11, .06] : [.08, .04];
      return spotted(c, u * across + (part === 'pelvic' ? 2 : 0), v * long, part === 'pectoral' ? .0165 : .018, 6);
    },
    eye: { at: at.one([.2305, .1475]), radius: .0085, rings: eyeRings('#efe3bd', '#5a4522', .6), dome: .42 },
    gills: { lines: [at([.281, .153], [.2805, .165], [.283, .177]), at([.291, .152], [.2905, .165], [.2925, .179]), at([.301, .152], [.3, .166], [.3015, .181]), at([.31, .153], [.308, .166], [.3085, .18]), at([.316, .154], [.314, .166], [.314, .177])], width: .0017, color: hex('#7a623a') },
    mouth: { line: at([.18, .183], [.1865, .181], [.194, .182], [.2, .1855]), width: .0028, color: hex('#6b5233') },
    nostrils: { lines: [at([.1725, .1685], [.1755, .1725])], width: .0036, color: hex('#4a3620') },
    extra: (fish) => barbel(fish, { at: at.one([.1735, .1735]), long: .015, thick: .0028, lean: 12, color: RIDGE, tip: BELLY }),
  });
}
