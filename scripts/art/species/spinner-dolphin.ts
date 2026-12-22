/**
 * Spinner dolphin (Stenella longirostris): the slimmest of them, with a very long, thin beak, a low sloping forehead and a tall dorsal that
 * stands up almost straight, a triangle barely hooked. Three clean bands run along it: a dark cape, a grey flank and a white belly; a dark
 * stripe goes from the eye to the flipper, and the upper beak, the lips and the beak's tip are black. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, mottle, stroke } from './draw';
import { straightened, tracedWhale } from './mammal-kit';

const CAPE = hex('#3f434c'), FLANK = hex('#949ca3'), WHITE = hex('#f4f1ea'), BLACK = hex('#1b1d22'), STRIPE = hex('#343840'), FIN = hex('#4a4f58');

const at = straightened([[.025, .204], [.3, .187], [.6, .182], [.85, .197], [.985, .203]]);
const cape = area([...at([.15, .2], [.18, .186], [.21, .172], [.25, .154], [.3, .137], [.35, .125], [.41, .117], [.48, .117], [.55, .124], [.62, .139], [.7, .157], [.78, .167], [.84, .178], [.88, .186]), [1, .2], [0, .2]], true);
const belly = area([...at([.16, .222], [.2, .212], [.24, .199], [.28, .19], [.32, .176], [.37, .17], [.43, .1715], [.5, .179], [.56, .187], [.62, .197], [.655, .2065], [.68, .2165], [.693, .2265], [.697, .234], [.692, .243]), [.5, -.2], [.1, -.2]], true);
const jaw = area(at([.045, .22], [.08, .217], [.14, .213], [.2, .205], [.25, .197], [.29, .2], [.28, .23], [.25, .26], [.15, .25], [.06, .25]), true);
const beak = any(area([...at([.02, .235], [.05, .234], [.062, .222], [.09, .2145], [.14, .2095], [.19, .202], [.235, .1935], [.255, .188], [.22, .184], [.18, .188], [.155, .189]), [.1, .1], [-.05, .1]], true));
const stripe = any(stroke(at([.155, .191], [.2, .187], [.24, .182], [.27, .179]), (t) => .0028 + .0035 * t), disc(...at.one([.272, .179]), .0115, 1.3), stroke(at([.28, .184], [.32, .2], [.36, .22], [.4, .24]), (t) => .009 + .004 * t));

export const buildSpinnerDolphin = () => tracedWhale({
  rig: SWIM_RIGS['spinner-dolphin'] as CetaceanRig, nose: .44,
  back: at([.025, .219], [.03, .21], [.045, .2055], [.08, .202], [.12, .1975], [.145, .194], [.1545, .19], [.162, .18], [.18, .1655], [.2, .1535], [.23, .1375], [.27, .1225], [.32, .111], [.38, .103], [.44, .1], [.5, .099], [.56, .102], [.62, .112], [.68, .128], [.74, .1465], [.78, .157], [.82, .169], [.85, .178], [.88, .187], [.91, .194], [.935, .198]),
  belly: at([.025, .219], [.031, .2275], [.05, .231], [.1, .2312], [.15, .2318], [.2, .2365], [.25, .2455], [.3, .253], [.35, .2585], [.4, .264], [.45, .267], [.5, .2655], [.55, .2595], [.6, .253], [.65, .2455], [.7, .2375], [.74, .2315], [.78, .225], [.82, .2205], [.85, .2175], [.88, .2125], [.91, .208], [.935, .2055]),
  thick: [[0, .006], [.012, .011], [.05, .0125], [.1, .015], [.13, .02], [.142, .028], [.16, .038], [.2, .05], [.26, .059], [.34, .066], [.43, .067], [.52, .06], [.61, .048], [.7, .033], [.78, .02], [.85, .012], [.95, .008]],
  waist: [[0, .5], [.15, .42], [.25, .48], [1, .5]], above: [[0, 2], [.3, 2], [.6, 1.85], [.8, 1.6], [1, 1.7]], below: [[0, 2], [.3, 2.05], [.6, 1.9], [.8, 1.6], [1, 1.7]],
  rings: 46, texels: [512, 160],
  paint: (x, y) => {
    let c: RGB = lay(FLANK, CAPE, cape(x, y) + .0015 * mottle(x * 14, y * 20, 5), .004);
    c = lay(c, WHITE, belly(x, y) + .0015 * mottle(x * 12, y * 18, 7), .005);
    c = lay(c, WHITE, jaw(x, y), .003);
    c = lay(c, STRIPE, stripe(x, y), .003, .95);
    return mix(c, mix(BLACK, CAPE, .35 * smoothstep(.02, .1, x)), smoothstep(-.0015, .0015, beak(x, y)) * (1 - smoothstep(.115, .135, x) * smoothstep(-.004, .004, y - at.one([.16, .191])[1])));
  },
  dorsal: {
    front: at([.492, .125], [.503, .103], [.517, .086], [.535, .067], [.554, .046], [.568, .0335], [.579, .0285], [.5885, .031]),
    trail: at([.615, .14], [.602, .112], [.592, .094], [.587, .075], [.586, .058], [.589, .042], [.59, .035], [.5885, .031]), thickness: .015,
  },
  flipper: { root: at.one([.355, .237]), front: [[-.012, -.02], [0, .012], [.022, .05], [.048, .082], [.08, .108], [.12, .125]], trail: [[.05, -.02], [.052, .012], [.06, .045], [.075, .075], [.097, .103], [.12, .125]], droop: .6, sweep: .34, thickness: .014 },
  flukes: { front: [[.86, .003], [.876, .011], [.89, .027], [.91, .05], [.935, .075], [.96, .095], [.978, .106]], trail: [[.944, 0], [.956, .008], [.96, .023], [.957, .044], [.959, .07], [.968, .093], [.978, .106]], thickness: .019 },
  fin: (part, u, v, under) => (part === 'dorsal' ? mix(FIN, FLANK, .55 * (1 - smoothstep(.2, .8, v)) * smoothstep(.1, .4, u)) : part === 'fluke' ? mix(mix(FLANK, FIN, .4), under ? mix(FIN, FLANK, .4) : FIN, smoothstep(0, .3, v)) : under ? mix(STRIPE, FLANK, .5) : STRIPE),
  eye: { at: at.one([.2725, .1785]), radius: .0082, rings: [[1, hex('#26282e')], [.85, hex('#3a2f28')], [.5, hex('#050608')]] },
  extra: (whale) => whale.ribbon([[.21, 0], [.211, .08], [.214, .15]], (t) => .004 * (1 - .8 * t), BLACK, .002),
});
