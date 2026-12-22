/**
 * Great white shark (Carcharodon carcharias): a heavy spindle of a body behind a blunt cone of a snout, a black eye, the mouth's corners
 * drawn back under it, and five long gill slits. The slate back and the white belly meet along a sharp, ragged line that climbs behind the
 * pectorals; those are long and broad-based, black at the tips underneath. A tall, wide first dorsal, a tiny second; a keeled tail stock
 * and a crescent tail, its lobes nearly alike.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep } from './kit';
import { area, lay, lumps, mottle } from './draw';
import { drawnShark, eyeRings, keels, levelled, swung, teeth } from './shark-kit';

const BACK = hex('#585e62'), FLANK = hex('#82888b'), BELLY = hex('#faf8f3'), BLACK = hex('#17191b'), FIN = hex('#62686c');
const at = levelled({ snout: [.034, .327], end: .985, centre: [[.034, .321], [.1, .3025], [.2, .28], [.3, .2545], [.42, .23], [.5, .222], [.6, .222], [.7, .23], [.79, .243]] });

const line = curve(at([.034, .338], [.06, .3375], [.1, .336], [.14, .331], [.17, .3235], [.2, .3205], [.235, .309], [.26, .308], [.29, .3], [.32, .291], [.34, .288], [.36, .305], [.39, .31], [.42, .294], [.45, .277], [.47, .264], [.5, .2555], [.54, .2505], [.585, .247], [.605, .24], [.63, .2305], [.66, .231], [.7, .2355], [.74, .2425], [.8, .247]));
// A patch of white left in the grey at the pectoral's root.
const patch = area(at([.322, .285], [.333, .282], [.342, .29], [.35, .3], [.335, .3]));

export function buildGreatWhiteShark() {
  const up = (...points: [number, number][]) => at(...swung(points, [.795, .243], -12));
  return drawnShark({
    rig: SWIM_RIGS['great-white-shark'] as SharkRig, nose: .4, rings: 38,
    back: at([.034, .327], [.037, .3185], [.044, .311], [.055, .304], [.08, .2865], [.1, .271], [.13, .2495], [.16, .231], [.2, .211], [.24, .1945], [.28, .181], [.33, .169], [.38, .158], [.42, .151], [.47, .154], [.53, .163], [.58, .172], [.63, .184], [.68, .198], [.72, .2105], [.75, .221], [.78, .231], [.81, .239]),
    belly: at([.034, .327], [.037, .332], [.044, .336], [.055, .341], [.08, .345], [.11, .3445], [.132, .3425], [.14, .348], [.155, .352], [.18, .354], [.21, .3525], [.25, .347], [.3, .336], [.35, .3235], [.39, .312], [.43, .3], [.47, .288], [.52, .277], [.56, .271], [.6, .264], [.64, .257], [.7, .2525], [.76, .251], [.79, .252], [.81, .2525]),
    thick: [[0, 0], [.004, .01], [.02, .021], [.05, .038], [.1, .06], [.17, .08], [.26, .091], [.34, .09], [.44, .077], [.55, .055], [.65, .033], [.72, .02], [.77, .014], [.82, .01]],
    waist: [[0, .5], [.15, .45], [.4, .5], [.8, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2], [.12, 2.3], [.4, 2.1], [.8, 2]],
    paint: (x, y, high) => {
      const grey = mix(mix(FLANK, BACK, smoothstep(.35, .85, high)), BACK, .35 * mottle(x * 24, y * 46, 7));
      const ragged = .0035 * lumps(x * 70, y * 30, 2) + .003 * lumps(x * 160, y * 60, 5);
      return lay(lay(BELLY, grey, y - line(x) + ragged, .0016), BELLY, patch(x, y) + ragged, .0016);
    },
    dorsal: { front: at([.395, .175], [.42, .15], [.435, .128], [.455, .105], [.48, .086], [.5, .076], [.515, .071], [.5235, .0695]), trail: at([.525, .178], [.538, .1635], [.526, .155], [.522, .14], [.524, .115], [.526, .09], [.527, .078], [.5235, .0695]), thickness: .021 },
    dorsal2: { front: at([.69, .208], [.703, .2], [.714, .1972], [.723, .1965]), trail: at([.715, .216], [.727, .2125], [.722, .206], [.7245, .2], [.723, .1965]) },
    anal: { front: at([.698, .249], [.71, .2595], [.717, .2645], [.723, .2665]), trail: at([.722, .248], [.732, .2525], [.7245, .257], [.7225, .262], [.723, .2665]) },
    tail: {
      front: [...at([.874, .386], [.852, .371], [.831, .347], [.815, .319], [.805, .291], [.7935, .26]), ...up([.795, .234], [.82, .215], [.86, .192], [.9, .172], [.93, .16], [.95, .153], [.97, .148], [.985, .147])],
      trail: [...at([.874, .386], [.866, .36], [.862, .336], [.862, .31], [.863, .286], [.866, .27]), ...up([.872, .26], [.888, .24], [.91, .214], [.935, .189], [.951, .178], [.965, .182], [.973, .164], [.985, .147])],
      thickness: .022,
    },
    pectoral: { root: at.one([.368, .3]), front: [[-.012, -.022], [.02, .04], [.058, .095], [.1, .143], [.142, .18], [.168, .194]], trail: [[.12, -.022], [.137, .01], [.122, .038], [.122, .088], [.143, .148], [.168, .194]], droop: .42, thickness: .019 },
    pelvic: { root: at.one([.588, .259]), front: [[0, -.012], [.025, .016], [.05, .03]], trail: [[.045, -.012], [.072, .002], [.056, .014], [.05, .03]], droop: .8 },
    fin: (part, u, v, x, y, under) => {
      if (part === 'pectoral' && under) return lay(BELLY, BLACK, v - .8 + .12 * u + .03 * lumps(u * 9, v * 9, 3), .012);
      if (part === 'pelvic') return under ? BELLY : lay(FIN, BELLY, u - .6, .05);
      if (part === 'anal') return BELLY;
      return mix(FIN, BACK, .4 * mottle(x * 30 + u * 3, y * 30 + v * 4, 8) + .5 * smoothstep(.75, 1, u));
    },
    eye: { at: at.one([.1205, .311]), radius: .0098, rings: eyeRings('#4b5256', '#16181a', .8), dome: .45 },
    gills: { lines: [at([.303, .226], [.315, .25], [.328, .29]), at([.324, .218], [.337, .25], [.348, .297]), at([.343, .215], [.352, .25], [.36, .3]), at([.361, .207], [.366, .25], [.369, .303]), at([.374, .206], [.378, .24], [.377, .296])], width: .002, color: hex('#2f3539') },
    mouth: { line: at([.134, .342], [.15, .3335], [.165, .3285], [.185, .3265], [.205, .3285], [.221, .334]), width: .0032, color: hex('#54393a') },
    nostrils: { lines: [at([.079, .3315], [.086, .337])], width: .0022, color: hex('#2f3539') },
    extra: (fish) => {
      keels(fish, { at: at.one([.735, .2345]), long: .1, out: .011, color: BACK });
      teeth(fish, at([.142, .3372], [.149, .3337], [.156, .331], [.163, .3292], [.17, .328], [.177, .327], [.184, .3267], [.191, .327]).map((p, i) => [p, .0085 - .0005 * i, 0] as const), undefined, .42);
    },
  });
}
