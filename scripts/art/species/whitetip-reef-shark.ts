/**
 * Whitetip reef shark (Triaenodon obesus): the slim shark that sleeps in piles in caves. A short, broad, flat snout, blunt as a loaf, with a tube of
 * skin at each nostril; an oval, cat-like pale eye under a heavy brow; a first dorsal set far back and a second not much smaller. Brilliant
 * white tips to the first dorsal and the upper tail lobe; brownish grey above, cream below, with a few dark spots scattered on the flanks.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { barbel, drawnShark, eyeRings, levelled, shade, slit } from './shark-kit';

const BACK = hex('#645e55'), FLANK = hex('#958c7f'), BELLY = hex('#f3efe4'), FIN = hex('#665f56'), DUSK = hex('#2d2a26'), WHITE = hex('#fdfdfa'), SPOT = hex('#35302a');
const at = levelled({ snout: [.005, .247], end: .982, centre: [[.005, .247], [.1, .2395], [.2, .222], [.3, .21], [.4, .198], [.5, .1825], [.6, .165], [.7, .1615], [.81, .16]] });

const dark = shade(
  at([.005, .254], [.05, .262], [.1, .264], [.2, .264], [.3, .265], [.4, .254], [.5, .229], [.6, .194], [.7, .177], [.81, .173]),
  at([.005, .243], [.05, .246], [.1, .243], [.2, .236], [.3, .236], [.4, .227], [.5, .204], [.6, .176], [.7, .165], [.81, .164]),
);

export function buildWhitetipReefShark() {
  return drawnShark({
    rig: SWIM_RIGS['whitetip-reef-shark'] as SharkRig, nose: .4,
    back: at([.005, .247], [.0065, .2415], [.012, .2365], [.03, .2275], [.06, .2155], [.1, .2005], [.15, .181], [.2, .1615], [.25, .1455], [.3, .1335], [.34, .1265], [.38, .1215], [.43, .1205], [.5, .1215], [.56, .124], [.61, .1265], [.64, .129], [.68, .1355], [.71, .14], [.75, .1415], [.78, .1425], [.81, .1445]),
    belly: at([.005, .247], [.0065, .2505], [.012, .253], [.03, .2565], [.0445, .2595], [.051, .266], [.07, .2745], [.1, .279], [.15, .282], [.2, .2835], [.25, .2865], [.3, .2865], [.35, .2835], [.4, .276], [.45, .263], [.5, .243], [.54, .2245], [.58, .2085], [.62, .2], [.65, .196], [.69, .187], [.72, .1815], [.76, .178], [.785, .1765], [.81, .1755]),
    thick: [[0, 0], [.003, .026], [.012, .043], [.03, .055], [.06, .063], [.11, .068], [.18, .07], [.27, .068], [.36, .062], [.46, .053], [.56, .04], [.64, .029], [.71, .019], [.77, .013], [.83, .009]],
    waist: [[0, .5], [.1, .42], [.35, .46], [.83, .5]], above: [[0, 2.5], [.1, 2.3], [.4, 2]], below: [[0, 2.6], [.12, 2.6], [.4, 2.2], [.83, 2]],
    paint: (x, y, up) => {
      const c = mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.45, .92, up)), BACK, .35 * mottle(x * 22, y * 36, 23)), dark(x, y));
      const { near, own } = scattered(x / .055, y / .042, 4, 1);
      return lay(c, SPOT, (own < .55 ? .05 + .11 * ((own * 9) % 1) : -.2) * .05 * smoothstep(.2, .3, x) * (1 - smoothstep(.8, .95, up)) - near * .05 + .0022 * lumps(x * 150, y * 150, 3), .0014, .8);
    },
    dorsal: { front: at([.362, .142], [.381, .112], [.39, .088], [.402, .063], [.415, .046], [.43, .037], [.441, .0365]), trail: at([.47, .14], [.493, .122], [.474, .114], [.4615, .1], [.453, .08], [.449, .06], [.4475, .046], [.441, .0365]) },
    dorsal2: { front: at([.618, .148], [.64, .121], [.655, .104], [.67, .0895], [.683, .079], [.692, .0755]), trail: at([.7, .155], [.718, .1405], [.7045, .128], [.7, .115], [.6985, .1], [.698, .082], [.692, .0755]), thickness: .013 },
    anal: { front: at([.63, .184], [.65, .208], [.665, .222], [.68, .233], [.695, .2395], [.706, .2405]), trail: at([.7, .174], [.717, .184], [.703, .199], [.7, .212], [.7025, .226], [.7095, .237], [.706, .2405]) },
    tail: {
      front: at([.8625, .2405], [.843, .2375], [.822, .226], [.8, .207], [.782, .19], [.765, .1745], [.77, .139], [.79, .13], [.825, .113], [.865, .096], [.9, .082], [.935, .071], [.965, .064], [.982, .0655]),
      trail: at([.8625, .2405], [.8655, .2325], [.8585, .217], [.848, .203], [.84, .192], [.8385, .182], [.8445, .172], [.8595, .158], [.882, .142], [.912, .121], [.937, .1025], [.96, .1045], [.97, .088], [.982, .0655]),
      thickness: .017,
    },
    pectoral: { root: at.one([.175, .26]), front: [[-.012, -.022], [.018, .036], [.047, .08], [.08, .118], [.108, .14], [.126, .146]], trail: [[.09, -.022], [.106, .008], [.094, .032], [.1, .074], [.117, .118], [.126, .146]], droop: .5 },
    pelvic: { root: at.one([.505, .234]), front: [[0, -.012], [.03, .022], [.064, .046]], trail: [[.056, -.012], [.09, .003], [.074, .022], [.064, .046]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      const plain = under ? mix(BELLY, FLANK, .15) : part === 'anal' ? mix(BELLY, FIN, .6) : mix(FIN, FLANK, .15 + .3 * u);
      if (part === 'dorsal') return lay(lay(plain, DUSK, v - .7, .12, .5), WHITE, v + .06 * u - .84, .012);
      if (part === 'tail') return lay(lay(plain, DUSK, Math.max(u - .92, v - .72), .1, .45), WHITE, v - .905, .008);
      if (part === 'dorsal2') return lay(lay(plain, DUSK, v - .8, .12, .4), WHITE, v + .1 * u - 1, .02, .8);
      return lay(plain, DUSK, v - .93, .1, .5);
    },
    eye: { at: at.one([.038, .2365]), radius: .0098, rings: eyeRings('#4c463d', '#d3cda9', .55), pupil: slit(1.8), dome: .42 },
    gills: { lines: [at([.131, .224], [.133, .237], [.138, .25]), at([.1455, .215], [.1455, .233], [.1475, .25]), at([.16, .2125], [.159, .232], [.16, .25]), at([.173, .211], [.17, .23], [.17, .247]), at([.187, .208], [.181, .224], [.178, .239])], width: .0019, color: hex('#48423a') },
    mouth: { line: at([.044, .2585], [.055, .2565], [.07, .259], [.082, .2635]), width: .0024, color: hex('#544b41') },
    extra: (fish) => barbel(fish, { at: at.one([.0215, .2525]), long: .0125, thick: .0034, lean: 24, out: .35, color: FLANK, tip: BELLY }),
  });
}
