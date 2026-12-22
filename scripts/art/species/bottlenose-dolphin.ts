/**
 * Common bottlenose dolphin (Tursiops truncatus): a stout, smooth body; a short, thick beak set off from the round melon by a crease; the
 * mouth's long line turning up toward the eye; a tall dorsal at mid-back, hooked backward; pointed flippers curved like a blade; the tail
 * stock deep and thin, growing into broad flukes with a notch. Slate grey: a dark cape over the back, a paler flank, a pale jaw and
 * belly, and a dark stripe from the crease through the eye down to the flipper. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, mottle, stroke } from './draw';
import { inset, straightened, tracedWhale } from './mammal-kit';

const CAPE = hex('#414d58'), FLANK = hex('#87939c'), LOW = hex('#bcc3c6'), BELLY = hex('#f3f0ea'), STRIPE = hex('#4a5660'), LINE = hex('#262d33'), FIN = hex('#4e5a65'), STOCK = hex('#6c7882');

// (its tail is bent a little down in the photograph)
const at = straightened([[.027, .2075], [.3, .1995], [.6, .1975], [.8, .2095], [.945, .222], [1.018, .225]]), head = inset(at, .0098, .0783, .4);
const cape = area([[.06, .4], ...head([.2, .27], [.235, .245], [.3, .2], [.42, .165], [.55, .16], [.8, .165]), ...at([.4, .152], [.5, .162], [.58, .172], [.66, .175], [.74, .185], [.82, .197], [.9, .205]), [1.1, .1], [1.1, .4]], true);
const jaw = area(head([.03, .34], [.08, .362], [.15, .368], [.22, .361], [.3, .359], [.4, .363], [.47, .39], [.55, .44], [.64, .49], [.5, .56], [.2, .5], [.03, .42]), true);
const belly = area(at([.17, .25], [.24, .262], [.3, .271], [.4, .276], [.5, .274], [.6, .262], [.68, .252], [.75, .247], [.6, .33], [.3, .33], [.17, .3]));
const mouth = stroke(head([.045, .335], [.06, .352], [.09, .363], [.15, .368], [.22, .361], [.3, .359], [.38, .359], [.42, .364], [.455, .374]), .0021);
const stripe = any(stroke(head([.19, .262], [.24, .28], [.3, .312], [.37, .328], [.45, .342], [.5, .352]), (t) => .005 + .004 * t), stroke(head([.52, .37], [.62, .412], [.7, .45], [.79, .49]), (t) => .011 - .003 * t));
const crease = stroke(head([.18, .262], [.2, .268], [.225, .285], [.25, .31]), (t) => .003 * (1 - .7 * t));

export const buildBottlenoseDolphin = () => tracedWhale({
  rig: SWIM_RIGS['bottlenose-dolphin'] as CetaceanRig, nose: .44,
  back: at([.027, .219], [.032, .208], [.045, .2], [.06, .197], [.075, .1935], [.084, .188], [.092, .176], [.105, .162], [.125, .148], [.15, .136], [.19, .123], [.24, .116], [.3, .11], [.36, .106], [.42, .103], [.5, .104], [.56, .108], [.62, .115], [.68, .134], [.74, .158], [.8, .177], [.85, .19], [.89, .202], [.92, .214], [.945, .221]),
  belly: at([.027, .219], [.034, .23], [.05, .236], [.08, .2395], [.12, .2435], [.16, .249], [.2, .256], [.25, .265], [.3, .273], [.36, .281], [.42, .285], [.5, .286], [.55, .283], [.6, .278], [.65, .27], [.7, .261], [.75, .254], [.8, .248], [.85, .243], [.89, .238], [.92, .233], [.945, .2295]),
  thick: [[0, .008], [.01, .017], [.03, .021], [.052, .025], [.064, .034], [.08, .046], [.11, .058], [.16, .068], [.24, .079], [.34, .086], [.44, .084], [.54, .073], [.64, .055], [.73, .036], [.8, .022], [.86, .013], [.9, .011], [.945, .008]],
  waist: [[0, .5], [.08, .42], [.2, .48], [.6, .5], [1, .5]], above: [[0, 2], [.3, 2.05], [.6, 1.9], [.8, 1.6], [1, 1.7]], below: [[0, 2], [.3, 2.1], [.6, 1.9], [.8, 1.6], [1, 1.7]],
  rings: 46, texels: [512, 160],
  paint: (x, y, up) => {
    let c: RGB = mix(LOW, FLANK, smoothstep(.12, .5, up + .05 * mottle(x * 9, y * 14, 3)));
    c = lay(c, CAPE, cape(x, y) + .003 * mottle(x * 14, y * 20, 5), .012, .92);
    c = mix(c, STOCK, .8 * smoothstep(.72, .9, x));
    c = lay(c, BELLY, belly(x, y), .012);
    c = lay(c, BELLY, jaw(x, y), .005);
    c = lay(c, STRIPE, stripe(x, y), .005, .9);
    c = lay(c, LINE, crease(x, y), .002, .6);
    return lay(c, LINE, mouth(x, y), .0014);
  },
  dorsal: {
    front: at([.545, .125], [.565, .102], [.585, .088], [.61, .069], [.64, .05], [.665, .04], [.69, .038], [.706, .048]),
    trail: at([.69, .16], [.668, .13], [.66, .108], [.6615, .09], [.671, .072], [.685, .059], [.698, .05], [.706, .048]), thickness: .02,
  },
  flipper: { root: at.one([.33, .262]), front: [[-.012, -.02], [0, .012], [.022, .052], [.05, .09], [.086, .12], [.122, .138], [.134, .139]], trail: [[.066, -.02], [.068, .012], [.076, .046], [.088, .08], [.106, .112], [.126, .134], [.134, .139]], droop: .5, sweep: .34, thickness: .018 },
  flukes: { front: [[.844, .004], [.86, .014], [.876, .032], [.899, .06], [.929, .088], [.959, .11], [.976, .12]], trail: [[.939, 0], [.952, .009], [.957, .025], [.955, .05], [.956, .08], [.966, .106], [.976, .12]], thickness: .024 },
  fin: (part, u, v, under) => (part === 'fluke' ? mix(STOCK, under ? LOW : FIN, smoothstep(0, .35, v)) : under ? mix(LOW, FIN, .35 + .4 * v) : mix(FIN, CAPE, part === 'dorsal' ? .3 + .5 * u : .3 + .4 * v)),
  eye: { at: head.one([.492, .347]), radius: .0098, rings: [[1, STRIPE], [.86, hex('#2a2522')], [.5, hex('#050608')]] },
  extra: (whale) => whale.ribbon([[.166, 0], [.167, .08], [.1705, .15]], (t) => .0042 * (1 - .8 * t), LINE, .002),
});
