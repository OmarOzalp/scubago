/**
 * Common minke whale (Balaenoptera acutorostrata): small and sleek, its head a sharp, flat wedge with one ridge down the middle, a pointed V from
 * above; a tall, hooked dorsal two thirds of the way back; slim, pointed flippers with a bright white band across them, its surest sign; short
 * throat pleats. Dark slate above and white below, pale grey swaths sweeping up the flank behind the flipper and before the tail. Traced from
 * photographs of dwarf minke whales from the side under water.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, mottle, stroke } from './draw';
import { straightened, tracedWhale } from './mammal-kit';

const SLATE = hex('#2f343b'), SHEEN = hex('#4a5159'), GREY = hex('#9aa2a8'), PALE = hex('#c3c8ca'), WHITE = hex('#f5f4ef'), PLEAT = hex('#7f888e'), LINE = hex('#15181c');

const at = straightened([[.002, .247], [.1, .238], [.2, .222], [.3, .203], [.4, .188], [.5, .178], [.6, .165], [.7, .152], [.8, .142], [.86, .14], [1, .146]]);
const belly = area([...at([.28, .287], [.33, .284], [.38, .278], [.41, .262], [.43, .245], [.47, .243], [.5, .25], [.54, .247], [.58, .24], [.63, .226], [.69, .208], [.75, .188], [.8, .168]), [.8, -.2], [.28, -.2]], true);
const jaw = area(at([.02, .247], [.08, .246], [.14, .241], [.18, .24], [.21, .247], [.235, .259], [.262, .27], [.28, .285], [.2, .32], [.02, .3]));
// The pale swaths: one up from behind the flipper, one behind that, one along the stock, and a wash behind the head.
const swaths = any(area(at([.425, .14], [.455, .148], [.49, .17], [.52, .197], [.545, .225], [.54, .25], [.49, .26], [.44, .25], [.425, .235], [.455, .222], [.47, .2], [.462, .175])), area(at([.615, .24], [.612, .2], [.625, .165], [.65, .15], [.668, .16], [.66, .19], [.655, .22], [.64, .236])), area(at([.7, .215], [.72, .182], [.77, .15], [.82, .137], [.84, .143], [.81, .17], [.76, .195])));
const nape = area(at([.23, .245], [.24, .22], [.27, .195], [.31, .165], [.32, .17], [.3, .2], [.29, .225], [.265, .25]));
const mouth = stroke(at([.004, .2435], [.04, .2435], [.08, .243], [.12, .239], [.16, .235], [.2, .237], [.225, .246], [.245, .257], [.262, .262]), .0021);

export const buildCommonMinkeWhale = () => tracedWhale({
  rig: SWIM_RIGS['common-minke-whale'] as CetaceanRig, nose: .43,
  back: at([.002, .247], [.01, .24], [.03, .2335], [.06, .2255], [.1, .212], [.14, .197], [.17, .184], [.2, .173], [.25, .155], [.3, .139], [.35, .126], [.4, .116], [.45, .109], [.5, .105], [.55, .1025], [.6, .101], [.65, .101], [.7, .102], [.74, .106], [.78, .114], [.82, .122], [.86, .1295], [.9, .1355], [.945, .1395]),
  belly: at([.002, .247], [.008, .254], [.03, .2605], [.06, .266], [.1, .271], [.14, .276], [.18, .281], [.22, .2855], [.27, .2905], [.32, .2935], [.37, .2925], [.42, .287], [.47, .28], [.52, .271], [.57, .26], [.62, .2465], [.67, .23], [.72, .211], [.76, .196], [.8, .181], [.84, .168], [.87, .1595], [.9, .1535], [.945, .149]),
  thick: [[0, .003], [.012, .01], [.03, .018], [.06, .03], [.1, .044], [.15, .06], [.2, .071], [.26, .08], [.33, .085], [.42, .083], [.5, .075], [.59, .061], [.67, .045], [.75, .029], [.82, .017], [.88, .011], [.945, .008]],
  waist: [[0, .45], [.1, .4], [.2, .4], [.35, .45], [.7, .5], [1, .5]],
  // The rostrum's one ridge: a roof's section, flat to each side.
  above: [[0, 1.6], [.05, 1.45], [.12, 1.5], [.2, 1.85], [.35, 2.05], [.6, 1.9], [.8, 1.55], [1, 1.6]], below: [[0, 2], [.1, 2.1], [.4, 2.1], [.65, 1.9], [.8, 1.55], [1, 1.6]],
  rings: 40, texels: [512, 176],
  paint: (x, y, up, p) => {
    const cloud = mottle(x * 12, y * 20, 3);
    let c: RGB = mix(SLATE, SHEEN, .25 + .3 * smoothstep(.9, .3, up) + .25 * cloud);
    c = lay(c, GREY, swaths(x, y) + .004 * mottle(x * 40, y * 40, 6), .018, .8);
    c = lay(c, GREY, nape(x, y), .02, .5);
    c = lay(c, WHITE, belly(x, y) + .005 * mottle(x * 34, y * 40, 8), .007);
    c = lay(c, PALE, jaw(x, y), .006, .9);
    // Pleats under the throat, ending behind the flippers.
    const round = Math.atan2(Math.abs(p.x) * 1.1, at.one([.3, .2])[1] - y);
    c = lay(c, PLEAT, Math.cos(round * 2 * Math.PI / .12) - .55, .3, .6 * smoothstep(.05, .1, x) * smoothstep(.47, .4, x) * smoothstep(1.05, .85, round));
    return lay(c, LINE, mouth(x, y), .0015);
  },
  dorsal: {
    front: at([.678, .115], [.695, .1], [.708, .089], [.722, .077], [.737, .066], [.752, .058], [.76, .0565]),
    trail: at([.75, .125], [.742, .107], [.737, .096], [.736, .086], [.74, .075], [.748, .065], [.76, .0565]), thickness: .015, stations: 9,
  },
  flipper: {
    root: at.one([.415, .275]), front: [[-.012, -.02], [0, .012], [.018, .045], [.044, .082], [.074, .112], [.104, .132]], trail: [[.05, -.02], [.052, .012], [.056, .038], [.068, .066], [.086, .1], [.104, .132]],
    droop: .55, sweep: .25, thickness: .016, stations: 10,
  },
  flukes: { front: [[.862, .003], [.876, .013], [.892, .032], [.914, .062], [.938, .095], [.962, .122], [.979, .133]], trail: [[.942, 0], [.956, .008], [.962, .025], [.959, .055], [.962, .09], [.97, .12], [.979, .133]], thickness: .022 },
  fin: (part, u, v, under) => {
    if (part === 'flipper') return lay(lay(mix(SLATE, SHEEN, .4), WHITE, .72 - v - .05 * u, .02), mix(SLATE, SHEEN, .4), .12 - v, .03, under ? 0 : .6);
    if (part === 'fluke') return under ? lay(SLATE, WHITE, Math.min(.86 - u, .9 - v, v - .05), .06, .9) : mix(SLATE, SHEEN, .5);
    return mix(SLATE, SHEEN, .3 + .3 * u);
  },
  eye: { at: at.one([.262, .2525]), radius: .006, rings: [[1, hex('#3a4047')], [.85, hex('#2b2320')], [.5, hex('#040506')]] },
  extra: (whale) => { for (const [a, b] of [[.03, .055]] as const) whale.ribbon([[.17, a], [.182, b], [.19, b + .03]], () => .003, LINE, .002); },
});
