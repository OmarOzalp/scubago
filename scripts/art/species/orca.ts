/**
 * Orca (Orcinus orca), a grown male: a heavy, rounded body with a blunt head and barely a beak; a dorsal like a tall blade at mid-back; great
 * round paddles for flippers; broad flukes. Jet black with crisp white: an oval patch above and behind the eye, the chin and throat, a strap
 * down the belly that sweeps up each flank behind the dorsal, the flukes' undersides; a grey saddle behind the dorsal. Traced from photographs
 * of one from its side under water (its outline and patches) and of a leaping male (his dorsal and saddle).
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, stroke } from './draw';
import { straightened, tracedWhale } from './mammal-kit';

const BLACK = hex('#13151a'), SHEEN = hex('#23262d'), WHITE = hex('#f7f5ef'), GREY = hex('#9a9ea6'), LINE = hex('#0b0c0f');

const at = straightened([[.06, .19], [.2, .212], [.35, .232], [.5, .245], [.65, .255], [.8, .269], [.98, .283]]);
const eyePatch = area(at([.116, .199], [.128, .194], [.145, .197], [.165, .206], [.182, .217], [.192, .228], [.184, .233], [.165, .231], [.145, .222], [.125, .211]));
const chin = area([...at([.0685, .1975], [.08, .2045], [.1, .215], [.125, .2265], [.145, .2365], [.165, .245], [.19, .258], [.21, .274], [.22, .292]), [.2, -.3], [.012, -.3]], true);
const flank = area(at([.462, .35], [.478, .32], [.49, .302], [.51, .289], [.54, .28], [.58, .2765], [.62, .281], [.647, .293], [.652, .306], [.636, .318], [.61, .33], [.6, .37], [.52, .4]));
const saddle = area(at([.408, .178], [.425, .164], [.46, .15], [.5, .155], [.545, .17], [.52, .181], [.48, .19], [.45, .205], [.432, .225], [.418, .241], [.406, .239], [.402, .21]));
const mouth = stroke(at([.062, .192], [.08, .203], [.1, .2135], [.125, .225], [.142, .233], [.149, .2325]), .0024);
// The white strap under the body: half its width, along it.
const strap = curve([[.15, 0], [.18, .042], [.22, .032], [.3, .024], [.4, .028], [.47, .04], [.6, .04], [.66, .02], [.74, .016], [.77, 0]]);

export const buildOrca = () => tracedWhale({
  rig: SWIM_RIGS.orca as CetaceanRig, nose: .47,
  back: at([.06, .1815], [.0608, .1745], [.0645, .1665], [.071, .1595], [.081, .1525], [.098, .1465], [.13, .1425], [.17, .14], [.22, .139], [.28, .141], [.35, .146], [.42, .152], [.48, .161], [.54, .172], [.6, .183], [.66, .196], [.72, .21], [.78, .225], [.83, .239], [.87, .2525], [.9, .264], [.925, .272]),
  belly: at([.06, .1815], [.0612, .187], [.066, .1945], [.077, .205], [.095, .221], [.12, .24], [.15, .259], [.18, .275], [.21, .288], [.25, .302], [.3, .3175], [.35, .329], [.4, .3345], [.45, .3355], [.5, .334], [.55, .331], [.6, .328], [.66, .3235], [.72, .319], [.78, .314], [.83, .3085], [.87, .3], [.9, .291], [.925, .2835]),
  thick: [[0, .001], [.001, .01], [.005, .021], [.014, .0325], [.03, .045], [.06, .06], [.1, .074], [.16, .089], [.24, .1], [.33, .102], [.43, .095], [.53, .08], [.63, .061], [.72, .042], [.8, .026], [.87, .015], [.95, .009]],
  waist: [[0, .5], [.1, .42], [.3, .47], [1, .5]], above: [[0, 2], [.1, 2.1], [.35, 2.1], [.6, 1.95], [.8, 1.6], [1, 1.7]], below: [[0, 2], [.1, 2.1], [.35, 2.15], [.6, 1.95], [.8, 1.6], [1, 1.7]],
  rings: 42, texels: [512, 176],
  paint: (x, y, up, p) => {
    let c: RGB = mix(BLACK, SHEEN, .35 * smoothstep(.2, .7, up));
    c = lay(c, GREY, saddle(x, y) + .002 * mottle(x * 40, y * 40, 3), .004, .9);
    c = lay(c, WHITE, up < .16 ? strap(x) - Math.abs(p.x) : -1, .003);
    c = lay(c, WHITE, Math.max(flank(x, y), chin(x, y)), .002);
    c = lay(c, WHITE, eyePatch(x, y), .002);
    return lay(c, LINE, mouth(x, y), .0015);
  },
  dorsal: {
    front: at([.335, .175], [.36, .15], [.383, .124], [.404, .092], [.424, .057], [.44, .028], [.452, .0105], [.461, .005], [.469, .009]),
    trail: at([.482, .19], [.466, .158], [.4615, .13], [.462, .1], [.4645, .068], [.468, .04], [.4705, .02], [.469, .009]), thickness: .026, stations: 12,
  },
  flipper: { root: at.one([.222, .28]), front: [[-.012, -.025], [-.01, .012], [-.007, .05], [.004, .09], [.024, .126], [.05, .152], [.08, .161]], trail: [[.066, -.025], [.07, .01], [.088, .037], [.106, .067], [.116, .098], [.115, .128], [.103, .15], [.08, .161]], droop: .4, sweep: .2, thickness: .02 },
  flukes: { front: [[.858, .004], [.875, .015], [.892, .034], [.915, .064], [.942, .096], [.97, .122], [.986, .132]], trail: [[.946, 0], [.959, .009], [.965, .027], [.963, .057], [.966, .092], [.976, .12], [.986, .132]], thickness: .026 },
  fin: (part, u, v, under) => (part === 'fluke' && under ? lay(BLACK, WHITE, Math.min(.86 - u, u - .1, .9 - v, v - .1), .03) : mix(BLACK, SHEEN, .3 + .4 * u)),
  eye: { at: at.one([.1135, .213]), radius: .0075, rings: [[1, hex('#1c1e24')], [.85, hex('#2c2420')], [.5, hex('#040506')]] },
  extra: (whale) => whale.ribbon([[.105, 0], [.106, .06], [.11, .11]], (t) => .005 * (1 - .8 * t), hex('#050608'), .002),
});
