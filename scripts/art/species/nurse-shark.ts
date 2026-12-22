/**
 * Nurse shark (Ginglymostoma cirratum): the big, sleepy brown shark under the ledges. A broad, flat, rounded head with a tiny eye, a small mouth
 * right at the front and a pair of fleshy barbels hanging before it; two large, round-cornered dorsal fins set far back, close together; and
 * a long, low tail, more than a quarter of it, carried almost in line with the body, with hardly any lower lobe. Plain tan to dark brown.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, mottle, traced } from './draw';
import { barbel, drawnShark, eyeRings, shade } from './shark-kit';

const BACK = hex('#66594a'), FLANK = hex('#887866'), BELLY = hex('#d5cab8'), FIN = hex('#6d5f50'), DUSK = hex('#42372b');
const at = traced({ snout: [.024, .2], end: .975, level: [.5, .175] });

const dark = shade(
  at([.024, .216], [.06, .224], [.12, .236], [.2, .241], [.3, .239], [.4, .231], [.5, .221], [.6, .21], [.72, .205]),
  at([.024, .197], [.06, .195], [.12, .198], [.2, .2], [.3, .2], [.4, .194], [.5, .19], [.6, .186], [.72, .188]),
);

export function buildNurseShark() {
  return drawnShark({
    rig: SWIM_RIGS['nurse-shark'] as SharkRig, nose: .4,
    back: at([.024, .2], [.0255, .1945], [.03, .1895], [.04, .183], [.055, .1755], [.08, .166], [.12, .154], [.16, .1435], [.2, .134], [.25, .1245], [.3, .1185], [.35, .116], [.4, .1145], [.46, .113], [.5, .12], [.54, .1315], [.58, .1455], [.62, .1565], [.66, .1645], [.7, .166], [.73, .166]),
    belly: at([.024, .2], [.0255, .206], [.03, .2115], [.04, .2185], [.055, .226], [.08, .2345], [.12, .2425], [.16, .246], [.2, .2475], [.25, .2475], [.3, .2455], [.35, .242], [.4, .238], [.45, .234], [.5, .2285], [.55, .222], [.6, .216], [.64, .212], [.68, .2085], [.73, .205]),
    thick: [[0, 0], [.002, .024], [.008, .043], [.02, .059], [.05, .078], [.09, .09], [.15, .097], [.22, .096], [.3, .089], [.4, .074], [.5, .055], [.58, .04], [.65, .027], [.7, .018], [.75, .011]],
    waist: [[0, .5], [.1, .4], [.35, .42], [.75, .5]], above: [[0, 2.4], [.1, 2.3], [.35, 2.1], [.75, 2]], below: [[0, 2.6], [.1, 3], [.35, 2.5], [.75, 2]],
    paint: (x, y, up) => mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.4, .9, up)), BACK, .5 * mottle(x * 26, y * 34, 14)), dark(x, y)),
    dorsal: { front: at([.445, .135], [.475, .1055], [.5, .0825], [.52, .06], [.537, .0415], [.55, .031], [.561, .028]), trail: at([.56, .16], [.581, .1475], [.576, .125], [.569, .1], [.5705, .07], [.571, .0475], [.5685, .0335], [.561, .028]), thickness: .02 },
    dorsal2: { front: at([.56, .162], [.585, .1415], [.605, .124], [.625, .1035], [.639, .0915], [.652, .0868]), trail: at([.655, .182], [.673, .1705], [.667, .15], [.662, .13], [.6635, .11], [.6605, .094], [.652, .0868]), thickness: .015 },
    anal: { front: at([.595, .2], [.62, .22], [.64, .236], [.66, .2465], [.674, .249]), trail: at([.675, .196], [.687, .206], [.6905, .222], [.6895, .238], [.684, .2465], [.674, .249]), thickness: .012 },
    tail: {
      front: at([.743, .243], [.725, .2375], [.705, .2235], [.687, .2105], [.672, .198], [.668, .165], [.7, .1505], [.75, .1325], [.8, .114], [.85, .0965], [.9, .08], [.935, .0685], [.957, .0655], [.975, .0735]),
      trail: at([.743, .243], [.753, .2365], [.764, .2285], [.777, .22], [.791, .211], [.806, .2015], [.822, .192], [.846, .1755], [.871, .1565], [.896, .134], [.914, .1085], [.947, .1075], [.961, .09], [.975, .0735]),
      thickness: .017, stations: 28,
    },
    pectoral: { root: at.one([.275, .212]), front: [[-.012, -.022], [.018, .036], [.052, .08], [.09, .117], [.122, .138], [.146, .142]], trail: [[.1, -.022], [.12, .008], [.122, .036], [.134, .08], [.15, .116], [.158, .134], [.146, .142]], droop: .45, thickness: .018 },
    pelvic: { root: at.one([.505, .214]), front: [[0, -.012], [.034, .022], [.07, .042]], trail: [[.064, -.012], [.098, .003], [.088, .024], [.07, .042]], droop: .6 },
    fin: (part, u, v, x, y, under) => {
      if (under) return lay(mix(BELLY, FLANK, .3), DUSK, Math.max(u - .97, v - .97), .1, .4);
      return lay(mix(mix(FIN, FLANK, .15 + .35 * u), BACK, .4 * mottle(x * 26 + u * 3, y * 26 + v * 4, 9)), DUSK, u - .97, .1, .5);
    },
    eye: { at: at.one([.1335, .1755]), radius: .0072, rings: eyeRings('#c9bc93', '#6d5c34', .6), dome: .45 },
    gills: { lines: [at([.238, .168], [.237, .181], [.241, .195]), at([.252, .166], [.251, .181], [.254, .196]), at([.265, .166], [.263, .181], [.265, .195]), at([.277, .167], [.275, .18], [.275, .192]), at([.283, .169], [.281, .18], [.28, .19])], width: .002, color: hex('#3d2f17') },
    mouth: { line: at([.05, .2235], [.06, .2205], [.073, .22], [.084, .2235], [.09, .2285]), width: .003, color: hex('#3f2f1a') },
    nostrils: { lines: [at([.0335, .2075], [.0395, .213])], width: .0034, color: hex('#3f2f1a'), },
    extra: (fish) => barbel(fish, { at: at.one([.036, .211]), long: .034, thick: .0036, lean: 14, color: FLANK, tip: BELLY }),
  });
}
