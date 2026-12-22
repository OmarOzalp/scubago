/**
 * Oceanic whitetip (Carcharhinus longimanus): a stocky, bronze-backed drifter of the open sea. Nothing else has its fins: a huge first dorsal
 * rounded like a paddle, and pectorals as long as wings, broad to their round ends; both, and the tail's lobes, end in white that breaks up
 * into speckles where it meets the brown. The small second dorsal and the anal fin are dark-tipped. A short, blunt snout, a small round eye.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle } from './draw';
import { drawnShark, eyeRings, levelled, shade } from './shark-kit';

const BACK = hex('#615d55'), FLANK = hex('#8d877b'), BELLY = hex('#f2eee2'), FIN = hex('#69655c'), WHITE = hex('#fbf9f2'), DARK = hex('#26231e');
const at = levelled({ snout: [.055, .301], end: .95, centre: [[.055, .296], [.15, .28], [.25, .252], [.35, .226], [.45, .211], [.55, .202], [.65, .196], [.72, .193]] });

const dark = shade(
  at([.055, .306], [.1, .3085], [.15, .309], [.2, .309], [.26, .304], [.35, .293], [.45, .272], [.55, .246], [.65, .227], [.74, .21]),
  at([.055, .299], [.1, .3], [.15, .298], [.2, .294], [.26, .287], [.35, .272], [.45, .254], [.55, .232], [.65, .215], [.74, .203]),
);
/** White that breaks into speckles: `d` how far inside it. */
const speckled = (c: RGB, d: number, x: number, y: number) => lay(c, WHITE, d + .017 * lumps(x * 60, y * 60, 3) + .013 * lumps(x * 150, y * 150, 9), .005);

export function buildOceanicWhitetip() {
  return drawnShark({
    rig: SWIM_RIGS['oceanic-whitetip'] as SharkRig, nose: .4,
    back: at([.055, .301], [.0575, .296], [.07, .2895], [.09, .276], [.12, .2555], [.15, .236], [.18, .216], [.21, .199], [.25, .1815], [.28, .17], [.31, .159], [.35, .15], [.4, .1485], [.44, .15], [.5, .152], [.56, .1555], [.61, .159], [.65, .166], [.68, .172], [.71, .1765], [.74, .179]),
    belly: at([.055, .301], [.0575, .3045], [.07, .3075], [.09, .3095], [.108, .31], [.115, .314], [.13, .317], [.17, .319], [.21, .318], [.25, .314], [.3, .306], [.35, .298], [.4, .289], [.45, .277], [.5, .263], [.55, .249], [.6, .238], [.63, .232], [.67, .222], [.7, .2135], [.74, .209]),
    thick: [[0, 0], [.004, .018], [.015, .032], [.035, .046], [.08, .063], [.14, .075], [.22, .083], [.3, .083], [.38, .076], [.48, .06], [.58, .042], [.66, .028], [.72, .018], [.765, .012], [.8, .009]],
    waist: [[0, .5], [.12, .42], [.35, .47], [.8, .5]], above: [[0, 2.1], [.8, 2]], below: [[0, 2.2], [.12, 2.6], [.4, 2.2], [.8, 2]],
    paint: (x, y, up) => mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.4, .9, up)), BACK, .4 * mottle(x * 26, y * 40, 12)), dark(x, y)),
    dorsal: { front: at([.298, .175], [.318, .148], [.329, .124], [.341, .096], [.353, .07], [.367, .0515], [.383, .0425], [.399, .044]), trail: at([.425, .165], [.444, .15], [.423, .1365], [.414, .119], [.417, .096], [.4215, .076], [.4165, .055], [.399, .044]), thickness: .021 },
    dorsal2: { front: at([.602, .172], [.625, .1555], [.639, .1435], [.649, .14]), trail: at([.66, .184], [.674, .171], [.661, .16], [.6565, .15], [.655, .1435], [.649, .14]) },
    anal: { front: at([.625, .222], [.645, .24], [.66, .2485], [.673, .2505]), trail: at([.68, .208], [.695, .215], [.678, .229], [.682, .2415], [.673, .2505]) },
    tail: {
      front: at([.768, .271], [.75, .264], [.734, .249], [.715, .226], [.7, .204], [.706, .177], [.73, .159], [.77, .1355], [.81, .113], [.85, .093], [.89, .074], [.92, .06], [.95, .0535]),
      trail: at([.768, .271], [.78, .26], [.781, .243], [.782, .226], [.786, .213], [.796, .202], [.82, .183], [.85, .156], [.88, .128], [.907, .106], [.925, .105], [.938, .083], [.95, .0535]),
      thickness: .022,
    },
    pectoral: { root: at.one([.235, .288]), front: [[-.012, -.022], [.014, .045], [.042, .105], [.074, .16], [.106, .202], [.134, .228], [.158, .233]], trail: [[.1, -.022], [.116, .01], [.103, .04], [.113, .1], [.139, .16], [.163, .206], [.158, .233]], droop: .4, thickness: .017 },
    pelvic: { root: at.one([.53, .252]), front: [[0, -.012], [.03, .022], [.058, .036]], trail: [[.058, -.012], [.088, .002], [.074, .022], [.058, .036]], droop: .8 },
    fin: (part, u, v, x, y, under) => {
      const plain = mix(FIN, FLANK, .35 * u);
      if (part === 'dorsal') return speckled(plain, .24 * (v - .7), u * .11, v * .12);
      if (part === 'pectoral') return under ? lay(mix(BELLY, FLANK, .1), mix(FIN, BELLY, .25), .06 - Math.abs(v - .55 + .1 * lumps(u * 8, v * 14, 2)), .1, .3) : speckled(plain, .26 * (v - .68), u * .08, v * .24);
      if (part === 'tail') return speckled(plain, Math.max(.4 * (.13 - v), .4 * (v - .9)), x, y);
      if (part === 'pelvic') return speckled(mix(BELLY, plain, .5), .08 * (v - .5), u * .06, v * .06);
      return lay(plain, DARK, v - .45, .2, .9);
    },
    eye: { at: at.one([.1, .2905]), radius: .0082, rings: eyeRings('#d8d2c0', '#a59d86', .55), dome: .4 },
    gills: { lines: [at([.205, .253], [.204, .269], [.206, .285]), at([.214, .251], [.213, .268], [.2145, .286]), at([.2235, .251], [.222, .268], [.2215, .285]), at([.2325, .251], [.2295, .267], [.2275, .282]), at([.241, .252], [.237, .265], [.233, .278])], width: .0018, color: hex('#46423a') },
    mouth: { line: at([.107, .3095], [.12, .3065], [.138, .3055], [.156, .3075], [.166, .3105]), color: hex('#5a5245') },
    nostrils: { lines: [at([.0815, .299], [.0865, .304])], width: .0024, color: hex('#46423a') },
  });
}
