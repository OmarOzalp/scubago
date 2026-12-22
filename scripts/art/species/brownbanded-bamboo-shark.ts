/**
 * Brownbanded bamboo shark (Chiloscyllium punctatum): long, smooth and plain, the brown shark asleep under the coral. A rounded, tapering head with
 * a small mouth, two white barbels and small pale eyes; five pale gill slits like scratches down the shoulder; two tall dorsals of one size, their
 * trailing edges hollow and their rear corners drawn out into points; and a long low tail. Warm brown, crossed by the broad, faint darker
 * bands that are left of the young one's bold ones.
 * Traced from a photograph of its side; the face and the bands from others.
 */
import type { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, mottle } from './draw';
import { barbel, drawnShark, girth, levelled } from './shark-kit';

const BACK = hex('#a3764d'), FLANK = hex('#bf9468'), BELLY = hex('#f3e6cf'), BAND = hex('#6b4527'), PALE = hex('#e6cfac'), WHITE = hex('#fbf4e6');
const at = levelled({ snout: [.024, .147], end: .955, centre: [[.024, .147], [.06, .1445], [.1, .143], [.2, .1445], [.3, .1465], [.4, .149], [.5, .1605], [.6, .1755], [.7, .1955], [.8, .213], [.88, .223], [.955, .23]] });

const back = at([.024, .147], [.0265, .139], [.034, .1325], [.047, .1245], [.065, .1155], [.09, .1055], [.12, .0985], [.16, .0955], [.2, .0945], [.25, .0955], [.3, .097], [.36, .0985], [.42, .108], [.48, .1225], [.55, .1405], [.62, .156], [.68, .171], [.72, .184], [.78, .197], [.84, .208], [.88, .2145]);
const belly = at([.024, .147], [.026, .1555], [.032, .1625], [.045, .169], [.07, .175], [.1, .181], [.14, .1875], [.18, .192], [.23, .195], [.28, .1965], [.33, .1975], [.38, .194], [.44, .1935], [.5, .196], [.56, .1995], [.62, .2045], [.68, .2125], [.72, .218], [.78, .2275], [.84, .234], [.88, .236]);
const thick = [[0, 0], [.002, .014], [.008, .025], [.02, .034], [.045, .043], [.08, .048], [.13, .0505], [.2, .0495], [.28, .046], [.36, .039], [.45, .031], [.55, .024], [.66, .0185], [.76, .0135], [.85, .009], [.92, .006]] as const;
const waist = [[0, .45], [.1, .4], [.4, .46], [.9, .5]] as const;
const round = girth({ back, belly, thick, waist });

/** The bands over the back: where each is along the body, and half how wide. */
const BANDS = [[.062, .02], [.178, .028], [.3, .026], [.405, .03], [.515, .022], [.615, .03], [.725, .024], [.82, .022], [.905, .018]] as const;
const banded = (c: RGB, x: number, y: number, share: number, strength = 1) => {
  for (const [middle, half] of BANDS) c = lay(c, BAND, half - Math.abs(x - middle - .012 * mottle(y * 40, x * 9, 4)), .011, .6 * strength * smoothstep(1.5, .85, share));
  return c;
};
const skin = (x: number, y: number, _up: number, p: Vector3) => {
  const { share, around } = round(x, p);
  let c = mix(FLANK, BACK, smoothstep(1.05, .3, share));
  c = mix(c, PALE, .13 * mottle(x * 60, around * 60, 2, 2) + .02);
  return mix(BELLY, banded(c, x, y, share), smoothstep(1.55, 1.12, share + .06 * mottle(x * 12, 1, 8)));
};
const slits = [[.124, .153, .1755], [.1395, .1515, .1755], [.155, .15, .1735], [.1685, .1475, .1665], [.176, .1465, .1625]] as const;

export function buildBrownbandedBambooShark() {
  return drawnShark({
    rig: SWIM_RIGS['brownbanded-bamboo-shark'] as SharkRig, nose: .42, texels: [512, 168], rings: 38,
    back, belly, thick, waist, above: [[0, 2.2], [.12, 2.1], [.9, 2]], below: [[0, 2.4], [.15, 2.6], [.9, 2.2]], paint: skin,
    dorsal: { front: at([.365, .118], [.4, .0885], [.424, .066], [.444, .049], [.46, .0405], [.473, .0375]), trail: at([.48, .143], [.4945, .1255], [.4845, .104], [.479, .079], [.48, .0555], [.4805, .0425], [.473, .0375]), thickness: .015 },
    dorsal2: { front: at([.595, .167], [.627, .1435], [.65, .1265], [.67, .1125], [.686, .1035], [.698, .1008]), trail: at([.698, .2], [.712, .1885], [.7025, .167], [.6985, .144], [.7015, .119], [.7045, .1055], [.698, .1008]), thickness: .013 },
    anal: { front: at([.7, .214], [.722, .2325], [.745, .245], [.762, .2495]), trail: at([.778, .222], [.7825, .232], [.777, .243], [.772, .249], [.762, .2495]), thickness: .008 },
    tail: {
      front: at([.803, .2585], [.79, .25], [.782, .238], [.781, .218], [.79, .2005], [.82, .205], [.86, .2105], [.9, .217], [.935, .2225], [.955, .228]),
      trail: at([.803, .2585], [.832, .2645], [.86, .2655], [.882, .2615], [.898, .253], [.905, .2465], [.915, .2505], [.932, .2515], [.946, .243], [.955, .228]),
      thickness: .013, stations: 26, upperPivot: .012, lowerPivot: .012,
    },
    pectoral: { root: at.one([.165, .18]), front: [[-.012, -.018], [-.002, .034], [.014, .072], [.034, .1], [.056, .113]], trail: [[.056, -.018], [.076, .014], [.084, .046], [.087, .078], [.078, .102], [.056, .113]], droop: .5, sweep: .22, thickness: .015 },
    pelvic: { root: at.one([.345, .186]), front: [[-.004, -.014], [.008, .024], [.026, .049], [.046, .059]], trail: [[.058, -.014], [.077, .006], [.077, .031], [.066, .052], [.046, .059]], droop: .62, thickness: .011 },
    fin: (part, u, v, x, y, under) => {
      if (part === 'pectoral' || part === 'pelvic') return lay(under ? mix(BELLY, FLANK, .3) : mix(FLANK, BACK, .7 - .3 * v), PALE, Math.max(u - .92, v - .95), .04, .8);
      const c = mix(BACK, FLANK, .35 + .4 * u);
      if (part === 'tail') return lay(banded(c, x, y, .6), BAND, v - .93, .05, .3);
      return lay(banded(c, x, y, .85, .75), part === 'anal' ? BELLY : PALE, Math.max(u - .88, v - .93), .07, .8);
    },
    eye: { at: at.one([.0885, .1345]), radius: .0084, rings: [[1, hex('#6d4a2a')], [.84, hex('#e9d8a6')], [.3, hex('#0a0806')]], pupil: (x, y) => Math.hypot(x * 1.55, y * 3), dome: .5 },
    gills: { lines: slits.map(([x, from, to]) => at([x + .0035, from], [x, (from + to) / 2], [x + .0005, to])), width: .0023, color: WHITE },
    mouth: { line: at([.046, .1685], [.053, .1665], [.062, .1672], [.068, .1705]), width: .0024, color: hex('#5a3c22') },
    nostrils: { lines: [at([.0305, .1565], [.036, .161])], width: .0028, color: hex('#5a3c22') },
    extra: (fish) => {
      const [bx, by] = at.one([.0345, .1615]);
      barbel(fish, { at: [bx, by], long: .02, thick: .003, lean: 6, color: WHITE });
      const [sx, sy] = at.one([.1015, .141]);
      fish.ribbon([[sx, fish.angle(sx, sy)], [sx + .009, fish.angle(sx + .009, sy - .001)]], (t) => .0032 * Math.sin(Math.PI * (.12 + .76 * t)), hex('#4b3018'), .002);
    },
  });
}
