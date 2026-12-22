/**
 * Grey reef shark (Carcharhinus amblyrhynchos): the patrolling shark of Indo-Pacific reef walls. A solid, high-shouldered body tapering to a
 * fairly long, pointed snout; a round pale eye with an upright slit; an upright first dorsal, plain grey with a thin white edge to its apex
 * and rear, and a small black second dorsal. Bronze grey above, white below, the grey reaching low behind the pectorals. What gives it away
 * is the tail: a broad black band along the whole rear edge of both lobes. The tips of the other fins are dusky black.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep } from './kit';
import { lay, mottle, traced } from './draw';
import { drawnShark, eyeRings, shade, slit, swung } from './shark-kit';

const BACK = hex('#737a7b'), FLANK = hex('#969793'), BELLY = hex('#f6f3ec'), BLACK = hex('#14100e'), FIN = hex('#83878a'), WARM = hex('#cfc8bb');
const at = traced({ snout: [.033, .234], end: .992, level: [.6, .218] });

const dark = shade(
  at([.033, .243], [.08, .232], [.12, .219], [.16, .207], [.2, .203], [.3, .2], [.34, .216], [.4, .234], [.5, .24], [.6, .237], [.7, .226], [.78, .226]),
  at([.033, .229], [.08, .211], [.12, .199], [.16, .193], [.2, .188], [.3, .176], [.34, .18], [.4, .186], [.5, .193], [.6, .197], [.7, .2], [.78, .21]),
);

// The tail's black band, from the lower tip to the upper: how far across it it starts.
const band = curve([[0, .1], [.12, .45], [.3, .74], [.45, .72], [.65, .55], [.85, .35], [1, .05]]);

export function buildGreyReefShark() {
  return drawnShark({
    rig: SWIM_RIGS['grey-reef-shark'] as SharkRig, nose: .41,
    back: at([.033, .234], [.04, .226], [.055, .217], [.08, .205], [.1, .196], [.13, .183], [.16, .172], [.2, .159], [.25, .146], [.3, .135], [.35, .126], [.4, .122], [.45, .125], [.5, .131], [.55, .14], [.6, .15], [.65, .162], [.7, .176], [.74, .19], [.775, .201], [.8, .206]),
    belly: at([.033, .234], [.04, .242], [.06, .249], [.08, .253], [.1, .2565], [.111, .258], [.117, .265], [.13, .271], [.16, .276], [.2, .28], [.25, .281], [.3, .28], [.35, .277], [.4, .272], [.45, .266], [.5, .259], [.55, .252], [.6, .244], [.65, .239], [.7, .237], [.75, .235], [.775, .235], [.8, .232]),
    thick: [[0, 0], [.004, .012], [.015, .023], [.04, .038], [.08, .052], [.13, .063], [.2, .072], [.28, .076], [.36, .073], [.45, .062], [.55, .046], [.65, .031], [.72, .02], [.77, .013], [.8, .009]],
    waist: [[0, .5], [.12, .42], [.35, .47], [.8, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2.1], [.12, 2.5], [.4, 2.2], [.8, 2]],
    paint: (x, y, up) => mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.55, .95, up)), BACK, .3 * mottle(x * 24, y * 40, 5)), dark(x, y)),
    dorsal: { front: at([.352, .142], [.37, .12], [.386, .098], [.4, .073], [.414, .052], [.428, .038], [.437, .034]), trail: at([.48, .142], [.492, .13], [.469, .119], [.458, .105], [.453, .08], [.448, .052], [.443, .038], [.437, .034]) },
    dorsal2: { front: at([.68, .188], [.69, .169], [.705, .158], [.716, .155]), trail: at([.715, .2], [.73, .188], [.721, .175], [.72, .163], [.721, .156], [.716, .155]) },
    anal: { front: at([.67, .226], [.685, .243], [.7, .258], [.714, .267], [.727, .27]), trail: at([.735, .226], [.752, .235], [.735, .238], [.725, .245], [.722, .257], [.727, .27]) },
    tail: {
      front: [...at([.85, .337], [.837, .324], [.817, .3], [.797, .272], [.782, .247], [.774, .22]), ...at(...swung([[.785, .202], [.82, .188], [.87, .176], [.92, .169], [.957, .1645], [.992, .16]], [.785, .22], -13))],
      trail: [...at([.85, .337], [.85, .318], [.843, .296], [.835, .274], [.832, .256], [.836, .243]), ...at(...swung([[.852, .231], [.88, .215], [.915, .199], [.955, .184], [.964, .177], [.992, .16]], [.785, .22], -13))],
      thickness: .018,
    },
    pectoral: { root: at.one([.305, .252]), front: [[-.012, -.02], [.015, .03], [.05, .085], [.085, .13], [.118, .163], [.137, .174]], trail: [[.085, -.02], [.1, .012], [.093, .035], [.098, .075], [.116, .128], [.137, .174]], droop: .36 },
    pelvic: { root: at.one([.565, .245]), front: [[0, -.012], [.03, .02], [.06, .042]], trail: [[.055, -.012], [.082, .002], [.066, .018], [.06, .042]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'tail') return lay(mix(FIN, WARM, .15 + .5 * smoothstep(.2, .7, u)), BLACK, u - band(v), .035);
      if (part === 'dorsal') return lay(lay(mix(FIN, WARM, .35), mix(FIN, BLACK, .4), .05 - Math.abs(u - .84) + .5 * (v - .5), .1, .45), BELLY, Math.max(u - .93 - .3 * (.4 - v), v + .25 * u - 1.13), .02, .85);
      if (part === 'pectoral') return under ? lay(BELLY, BLACK, Math.max(v - .82, u - .9 + .4 * (v - .5)), .03) : lay(mix(FIN, WARM, .25 * u), BLACK, Math.max(v - .93, u - .96 + .3 * (v - .5)), .04, .7);
      if (part === 'pelvic') return lay(under ? BELLY : mix(FIN, WARM, .4), BLACK, v + .35 * u - .95, .06, .85);
      return lay(part === 'anal' ? BELLY : FIN, BLACK, part === 'anal' ? v + .45 * u - .62 : v - .12, .1);
    },
    eye: { at: at.one([.127, .215]), radius: .0098, rings: eyeRings('#d8cfba', '#a89a74', .74), pupil: slit(1.8), dome: .36 },
    gills: { lines: [at([.258, .195], [.26, .212], [.264, .23]), at([.273, .194], [.275, .212], [.277, .231]), at([.288, .194], [.287, .213], [.286, .23]), at([.3, .195], [.297, .212], [.294, .227]), at([.311, .196], [.306, .209], [.3, .222])], width: .0017, color: hex('#5b564f') },
    mouth: { line: at([.112, .2585], [.122, .2525], [.142, .248], [.165, .247], [.184, .25]), color: hex('#6b5e52') },
    nostrils: { lines: [at([.077, .231], [.083, .238])], width: .0022, color: hex('#5f574d') },
  });
}
