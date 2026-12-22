/**
 * Common dolphin (Delphinus delphis): slim, with a long, narrow beak and a tall, hooked dorsal. The hourglass on its flank is its sign: a
 * dark cape dips to a V under the dorsal, a tan-yellow patch ahead of it and a pale grey one behind; the belly white; black lips and beak
 * tip, a black eye patch with a dark line to the beak's crease and a white one above it, and a dark stripe from the jaw to the flipper.
 * Traced from a photograph of one leaping, straightened.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, mottle, stroke } from './draw';
import { inset, straightened, tracedWhale } from './mammal-kit';

const CAPE = hex('#363942'), TAN = hex('#edd0a0'), PALE = hex('#a4acb2'), WHITE = hex('#f6f2ea'), BLACK = hex('#16181d'), BEAK = hex('#7d858c'), FIN = hex('#2d3139');

const at = straightened([[.137, .235], [.2, .232], [.3, .224], [.4, .23], [.5, .246], [.6, .264], [.7, .289], [.8, .331], [.88, .374], [.965, .42]]), head = inset(at, .125, .1348, .3203);
const tan = area([...head([.49, .305], [.55, .282], [.62, .264], [.7, .256], [.8, .262], [.9, .277], [1, .3]), ...at([.48, .239], [.52, .254], [.555, .276], [.58, .298], [.6, .313], [.625, .326], [.6, .333], [.56, .33], [.5, .322], [.44, .3], [.4, .28], [.34, .262]), ...head([.55, .36])]);
const white = area([...head([.32, .372], [.4, .355], [.5, .375], [.58, .348], [.7, .35], [.8, .352], [.87, .38], [.97, .425]), ...at([.48, .289], [.52, .302], [.57, .314], [.61, .325], [.66, .333], [.71, .3385], [.75, .3485], [.79, .366], [.84, .3925], [.85, .42], [.7, .42], [.5, .4], [.3, .33]), ...head([.4, .5], [.3, .42])], true);
const rear = area(at([.612, .315], [.64, .286], [.68, .275], [.73, .286], [.78, .311], [.82, .337], [.86, .364], [.89, .381], [.86, .39], [.8, .374], [.74, .352], [.68, .336], [.64, .328]));
const lips = any(area(head([.02, .33], [.06, .31], [.1, .318], [.13, .338], [.17, .344], [.25, .34], [.33, .338], [.42, .346], [.36, .356], [.3, .38], [.24, .384], [.17, .372], [.1, .37], [.03, .36])));
const eye = any(disc(...head.one([.5, .336]), .011, 1.35), stroke(head([.2, .275], [.28, .287], [.36, .31], [.44, .331], [.49, .338]), (t) => .002 + .004 * t));
const line = stroke(head([.2, .262], [.27, .262], [.35, .28], [.42, .299], [.5, .313]), (t) => .0045 * Math.sin(Math.PI * Math.min(1, .25 + t)));
const stripe = stroke(head([.3, .375], [.42, .415], [.55, .432], [.65, .435], [.73, .455], [.82, .51]), (t) => .003 + .006 * t);

export const buildCommonDolphin = () => tracedWhale({
  rig: SWIM_RIGS['common-dolphin'] as CetaceanRig, nose: .44,
  back: [...head([.035, .335], [.045, .32], [.07, .308], [.12, .294], [.17, .284], [.194, .276], [.21, .256], [.235, .228], [.265, .2], [.31, .166], [.37, .14], [.44, .118], [.52, .095], [.62, .073], [.75, .064], [.9, .068]), ...at([.45, .16], [.5, .166], [.55, .173], [.6, .185], [.65, .2], [.7, .22], [.75, .246], [.79, .272], [.83, .305], [.86, .333], [.885, .36], [.91, .385])],
  belly: [...head([.035, .335], [.045, .35], [.08, .361], [.13, .364], [.18, .367], [.24, .377], [.31, .394], [.4, .416], [.5, .445], [.6, .474], [.67, .492]), ...at([.38, .304], [.42, .318], [.47, .328], [.53, .335], [.58, .34], [.63, .344], [.68, .347], [.72, .353], [.76, .366], [.8, .381], [.84, .394], [.87, .4], [.895, .403], [.91, .4])],
  thick: [[0, .006], [.012, .012], [.035, .0155], [.06, .02], [.07, .027], [.085, .038], [.12, .051], [.17, .061], [.24, .07], [.34, .075], [.44, .072], [.54, .063], [.64, .048], [.73, .032], [.8, .02], [.86, .012], [.92, .009]],
  waist: [[0, .5], [.08, .42], [.2, .48], [1, .5]], above: [[0, 2], [.3, 2], [.6, 1.85], [.8, 1.6], [1, 1.7]], below: [[0, 2], [.3, 2.05], [.6, 1.9], [.8, 1.6], [1, 1.7]],
  rings: 46, texels: [512, 160],
  paint: (x, y) => {
    let c: RGB = mix(CAPE, BEAK, .9 * (1 - smoothstep(.055, .075, x)));
    c = lay(c, PALE, rear(x, y) + .003 * mottle(x * 30, y * 40, 2), .007, .95);
    c = lay(c, TAN, tan(x, y), .0035);
    c = lay(c, WHITE, white(x, y), .005);
    c = lay(c, WHITE, line(x, y), .002, .95);
    c = lay(c, BLACK, stripe(x, y), .003, .85);
    c = lay(c, BLACK, lips(x, y), .002);
    return lay(c, BLACK, eye(x, y), .002);
  },
  dorsal: {
    front: at([.545, .192], [.565, .171], [.585, .159], [.61, .146], [.635, .131], [.658, .123], [.675, .123], [.683, .129]),
    trail: at([.67, .235], [.655, .207], [.6505, .19], [.6505, .173], [.657, .157], [.667, .144], [.676, .135], [.683, .129]),
  },
  flipper: { root: at.one([.36, .287]), front: [[-.012, -.02], [0, .012], [.02, .05], [.046, .083], [.078, .108], [.116, .124]], trail: [[.056, -.02], [.057, .012], [.064, .045], [.078, .075], [.098, .103], [.116, .124]], droop: .6, sweep: .32, thickness: .015 },
  flukes: { front: [[.855, .003], [.871, .012], [.886, .029], [.907, .054], [.934, .08], [.96, .1], [.976, .11]], trail: [[.942, 0], [.954, .008], [.958, .024], [.956, .046], [.958, .074], [.967, .097], [.976, .11]], thickness: .02 },
  fin: (part, u, v, under) => (part === 'dorsal' ? mix(FIN, PALE, .4 * smoothstep(.25, .5, u) * (1 - smoothstep(.55, .85, u)) * (1 - smoothstep(.3, .75, v))) : part === 'fluke' ? mix(mix(PALE, FIN, .5), under ? mix(FIN, PALE, .3) : FIN, smoothstep(0, .25, v)) : under ? mix(FIN, PALE, .45) : FIN),
  eye: { at: head.one([.505, .336]), radius: .0082, rings: [[1, hex('#22252b')], [.85, hex('#3a2f28')], [.5, hex('#050608')]] },
  extra: (whale) => whale.ribbon([[.16, 0], [.161, .08], [.164, .15]], (t) => .004 * (1 - .8 * t), BLACK, .002),
});
