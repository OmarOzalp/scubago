/**
 * Sand tiger shark (Carcharias taurus): the snaggle-toothed shark of wrecks and gutters. A flat, sharp cone of a snout, a small pale eye, and a mouth
 * whose long, thin teeth stand out in ragged rows even when it is shut. A bulky, hump-backed body; two dorsal fins of one size, both set far
 * back, and an anal fin as big as they; a long upper tail lobe. Sandy grey-brown, paler below, with rust-brown spots scattered down the
 * rear of the flanks and on the tail.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { drawnShark, eyeRings, levelled, slit, teeth } from './shark-kit';

const BACK = hex('#766e60'), FLANK = hex('#a99c88'), BELLY = hex('#f5efe3'), SPOT = hex('#7f5133'), FIN = hex('#887c6b'), WARM = hex('#b7a591'), DUSK = hex('#4a3b2e');
const at = levelled({ snout: [.023, .166], end: .977, centre: [[.023, .168], [.1, .176], [.17, .1755], [.25, .167], [.35, .156], [.45, .1535], [.55, .161], [.65, .168], [.72, .172], [.8, .172]] });
const line = curve(at([.023, .1735], [.07, .1865], [.11, .1885], [.16, .2], [.22, .21], [.28, .214], [.35, .211], [.42, .208], [.5, .211], [.55, .21], [.65, .2045], [.75, .195], [.83, .19]));

/** The rust spots: of every size, never in rows, and none on the head. */
const spots = (c: RGB, x: number, y: number, amount: number) => {
  const cell = .034, { near, own } = scattered(x / cell, y / cell, 11, 1);
  return amount > 0 ? lay(c, SPOT, (own < .3 + .4 * amount ? .075 + .12 * ((own * 7) % 1) : -.3) * cell - near * cell + .0016 * lumps(x * 220, y * 220, 5), .0018, .8) : c;
};

export function buildSandTigerShark() {
  return drawnShark({
    rig: SWIM_RIGS['sand-tiger-shark'] as SharkRig, nose: .4, texels: [512, 160],
    back: at([.023, .166], [.025, .1625], [.04, .158], [.07, .1535], [.1, .1505], [.13, .1445], [.16, .135], [.2, .12], [.24, .1065], [.29, .0935], [.35, .085], [.4, .081], [.45, .079], [.48, .08], [.52, .0905], [.557, .1035], [.6, .114], [.65, .1235], [.675, .128], [.71, .139], [.74, .1465], [.78, .15], [.83, .156]),
    belly: at([.023, .166], [.025, .17], [.04, .1785], [.055, .185], [.07, .1885], [.077, .19], [.085, .1975], [.1, .203], [.13, .21], [.17, .217], [.22, .2245], [.265, .228], [.3, .227], [.34, .2245], [.4, .2225], [.47, .2215], [.53, .2205], [.58, .216], [.63, .211], [.68, .208], [.71, .204], [.75, .197], [.78, .1935], [.83, .19]),
    thick: [[0, 0], [.004, .012], [.02, .026], [.05, .042], [.09, .055], [.15, .067], [.23, .076], [.32, .078], [.42, .073], [.52, .061], [.62, .044], [.7, .031], [.76, .021], [.8, .015], [.85, .009]],
    waist: [[0, .5], [.1, .45], [.35, .45], [.85, .5]], above: [[0, 2.2], [.12, 2.1], [.8, 2]], below: [[0, 2.2], [.12, 2.5], [.4, 2.2], [.85, 2]],
    paint: (x, y, up) => {
      const sand = mix(mix(FLANK, BACK, smoothstep(.4, .88, up)), BACK, .35 * mottle(x * 22, y * 34, 18));
      return lay(BELLY, spots(sand, x, y, smoothstep(.27, .4, x) * (1 - smoothstep(.93, .99, up))), y - line(x) + .005 * lumps(x * 45, y * 30, 7), .006);
    },
    dorsal: { front: at([.45, .095], [.475, .0745], [.495, .06], [.515, .0475], [.532, .0395], [.5445, .038]), trail: at([.545, .117], [.5615, .1045], [.553, .09], [.549, .07], [.5515, .053], [.5505, .0425], [.5445, .038]) },
    dorsal2: { front: at([.65, .142], [.675, .122], [.69, .1055], [.705, .093], [.7195, .087], [.73, .0858]), trail: at([.73, .16], [.7455, .1465], [.7385, .131], [.7345, .115], [.7365, .1], [.7355, .0895], [.73, .0858]), thickness: .014 },
    anal: { front: at([.685, .197], [.71, .217], [.73, .234], [.747, .247], [.761, .2525]), trail: at([.77, .186], [.787, .194], [.773, .21], [.767, .225], [.7685, .243], [.761, .2525]), thickness: .012 },
    tail: {
      front: at([.868, .2385], [.85, .232], [.832, .218], [.815, .203], [.799, .19], [.79, .1495], [.82, .134], [.86, .116], [.895, .1], [.925, .082], [.95, .061], [.965, .05], [.977, .0475]),
      trail: at([.868, .2385], [.8745, .229], [.874, .213], [.8745, .199], [.878, .187], [.887, .175], [.902, .16], [.923, .138], [.941, .117], [.9525, .096], [.9585, .088], [.971, .071], [.977, .0475]),
    },
    pectoral: { root: at.one([.285, .211]), front: [[-.012, -.022], [.018, .036], [.048, .076], [.08, .108], [.104, .123], [.118, .125]], trail: [[.1, -.022], [.12, .008], [.119, .038], [.119, .074], [.124, .106], [.118, .125]], droop: .46, thickness: .017 },
    pelvic: { root: at.one([.54, .212]), front: [[0, -.012], [.034, .022], [.07, .045]], trail: [[.066, -.012], [.1, .004], [.086, .024], [.07, .045]], droop: .7 },
    fin: (part, u, v, x, y, under) => {
      if (under) return lay(mix(BELLY, FLANK, .25), DUSK, Math.max(u - .97, v - .97), .08, .4);
      const c = mix(FIN, WARM, part === 'pectoral' || part === 'pelvic' ? .1 + .3 * u : .35 + .45 * smoothstep(.1, .7, u));
      return lay(part === 'tail' ? spots(c, x, y, 1) : part === 'pectoral' ? c : spots(c, u * .11 + (part === 'dorsal' ? 0 : .5), v * .1, .5), DUSK, Math.max(u - .95, part === 'tail' ? Math.max(.05 - v, v - .95) : v - .96), .08, .6);
    },
    eye: { at: at.one([.0885, .1605]), radius: .0085, rings: eyeRings('#8f8368', '#c9c79f', .4), pupil: slit(1.4), dome: .38 },
    gills: { lines: [at([.232, .158], [.2345, .19], [.231, .221]), at([.2475, .157], [.249, .19], [.246, .221]), at([.262, .157], [.262, .19], [.259, .22]), at([.275, .158], [.274, .19], [.27, .219]), at([.2875, .16], [.283, .187], [.278, .216])], width: .002, color: hex('#5b4a38') },
    mouth: { line: at([.076, .1895], [.088, .1875], [.103, .1885], [.12, .1935], [.138, .201]), width: .0052, color: hex('#5a2f2a') },
    nostrils: { lines: [at([.0515, .1765], [.0575, .181])], width: .0026, color: hex('#54432f') },
    extra: (fish) => {
      const jaw = Array.from({ length: 12 }, (_, i) => .0765 + .0042 * i), edge = curve([[.076, .188], [.088, .1862], [.103, .1872], [.125, .194]]);
      teeth(fish, jaw.flatMap((x, i) => [[at.one([x, edge(x) - .0005]), .0145 - .0005 * i + .0025 * ((i * 5) % 3), 10 * ((i % 3) - 1)] as const, [at.one([x + .002, edge(x) + .0065]), -.013 + .0005 * i - .0022 * ((i * 7) % 3), 12 * ((i % 2) - .5)] as const]), undefined, .16);
    },
  });
}
