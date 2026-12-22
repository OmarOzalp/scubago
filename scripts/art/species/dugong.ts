/**
 * Dugong (Dugong dugon): a sea cow with a dolphin's tail. A heavy, smooth, spindle-shaped body; a big head whose broad, bristly muzzle turns straight down to
 * the seagrass, the mouth beneath it; nostrils on top of the snout; tiny eyes; paddle flippers with rounded ends and no nails; no dorsal; wide, triangular
 * flukes barely notched. Grey-brown, paler beneath, the back scratched. Traced from a photograph of one from its side.
 */
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, scattered, stroke } from './draw';
import { straightened, tracedWhale } from './mammal-kit';

const BACK = hex('#7e776e'), FLANK = hex('#9c948a'), BELLY = hex('#c6beb2'), MUZZLE = hex('#887e76'), LINE = hex('#3a312a'), SCAR = hex('#d9cdbb'), HAIR = hex('#c9bba2');

const at = straightened([[.12, .268], [.2, .25], [.3, .232], [.45, .229], [.6, .236], [.75, .253], [.85, .264], [.99, .274]]);
const mouth = stroke(at([.186, .325], [.193, .311], [.202, .302], [.222, .2985], [.245, .3], [.258, .3005]), (t) => .0034 * (1 - .55 * t));
const lip = stroke(at([.178, .318], [.186, .3], [.2, .291], [.225, .288]), (t) => .0022 * Math.sin(Math.PI * t));
const folds = [[.262, .285, .252, .262], [.285, .262, .292, .24]].map(([a, b, c, d]) => stroke(at([a, b + .012], [(a + c) / 2 - .004, (b + d) / 2], [c, d - .008]), (t) => .0018 * Math.sin(Math.PI * t)));

export const buildDugong = () => tracedWhale({
  rig: SWIM_RIGS.dugong as CetaceanRig, nose: .44,
  back: at([.12, .28], [.1195, .27], [.121, .258], [.127, .245], [.139, .231], [.155, .2145], [.175, .197], [.2, .179], [.225, .1655], [.25, .157], [.3, .1495], [.35, .144], [.4, .1405], [.45, .14], [.5, .143], [.55, .152], [.6, .1635], [.65, .1775], [.7, .195], [.75, .2135], [.8, .2315], [.84, .2465], [.88, .2595], [.935, .2685]),
  belly: at([.12, .28], [.1205, .29], [.124, .301], [.132, .3105], [.145, .318], [.16, .3225], [.178, .323], [.19, .317], [.2, .3155], [.215, .313], [.235, .307], [.26, .3025], [.29, .303], [.33, .3085], [.38, .3135], [.44, .3165], [.5, .3165], [.56, .3145], [.62, .3095], [.68, .3025], [.74, .295], [.8, .289], [.84, .285], [.88, .2815], [.935, .2765]),
  thick: [[0, .016], [.002, .034], [.01, .049], [.025, .058], [.05, .063], [.08, .064], [.11, .069], [.16, .083], [.23, .1], [.32, .109], [.42, .106], [.52, .092], [.62, .071], [.7, .05], [.77, .033], [.83, .021], [.88, .014], [.944, .009]],
  waist: [[0, .5], [.06, .42], [.15, .45], [.4, .5], [1, .5]], above: [[0, 2.2], [.1, 2.1], [.5, 2], [.7, 1.8], [.85, 1.55], [1, 1.6]], below: [[0, 2.4], [.08, 2.5], [.2, 2.2], [.5, 2.1], [.7, 1.8], [.85, 1.55], [1, 1.6]],
  rings: 44, texels: [512, 176],
  paint: (x, y, up, p) => {
    const round = Math.atan2(Math.abs(p.x), y), cloud = mottle(x * 13, round * 2.4, 3);
    let c: RGB = mix(BELLY, FLANK, smoothstep(.05, .4, up + .08 * cloud));
    c = mix(c, BACK, smoothstep(.45, .95, up + .1 * cloud));
    c = mix(c, MUZZLE, .7 * smoothstep(.1, .03, x) * smoothstep(.75, .4, up));
    // Speckled skin, the bristles' pits on the muzzle, and long scratches over the back.
    const pit = scattered(x * 95, y * 95, 5);
    c = lay(c, BACK, .22 - pit.near, .08, .5);
    const scratch = Math.abs(lumps(x * 9 + round * 3, round * 5 - x * 4, 8)) + .9 * smoothstep(.1, -.4, lumps(x * 6, round * 3, 12));
    c = lay(c, SCAR, .035 - scratch, .02, .5 * smoothstep(.45, .7, up) * smoothstep(.12, .2, x) * smoothstep(.02, .045, Math.abs(p.x)));
    for (const fold of folds) c = lay(c, LINE, fold(x, y), .002, .45);
    c = lay(c, LINE, lip(x, y), .002, .5);
    // The nostrils, a pair of slits close together on top of the snout.
    const nostril = up > .6 ? .0062 - Math.hypot((x - .021) * .75, (Math.abs(p.x) - .016) * 1.35) : -1;
    c = lay(c, SCAR, nostril + .002, .003, .3);
    c = lay(c, LINE, nostril, .0015, .9);
    return lay(c, LINE, mouth(x, y), .0018);
  },
  flipper: {
    root: at.one([.33, .284]), front: [[-.012, -.022], [-.002, .012], [.006, .045], [.022, .08], [.046, .11], [.074, .13], [.096, .135]], trail: [[.056, -.022], [.062, .012], [.078, .04], [.094, .068], [.108, .096], [.112, .12], [.096, .135]],
    droop: .55, sweep: .3, thickness: .024, stations: 10,
  },
  flukes: { front: [[.812, .006], [.832, .022], [.857, .05], [.884, .087], [.913, .121], [.94, .143], [.957, .151]], trail: [[.932, 0], [.943, .007], [.945, .028], [.942, .061], [.946, .098], [.954, .133], [.957, .151]], thickness: .028 },
  fin: (part, u, v, under) => mix(part === 'fluke' ? mix(mix(FLANK, BACK, .4), under ? FLANK : BACK, .7) : under ? BELLY : mix(FLANK, BACK, .55), SCAR, .12 * smoothstep(.1, .6, mottle(u * 5, v * 7, 4))),
  eye: { at: at.one([.197, .239]), radius: .0082, rings: [[1, hex('#6a5c4e')], [.72, hex('#2a211c')], [.45, hex('#060505')]] },
  // Short bristles all over the muzzle's flat front.
  extra: (whale) => whale.whiskers(Array.from({ length: 16 }, (_, i) => { const row = i % 4, k = Math.floor(i / 4); return { s: .006 + .013 * k + .003 * (row % 2), theta: 1.75 + .28 * row, to: [.55 + .1 * row, -.35 - .12 * row, -.75 + .3 * k] as const, length: .01 + .003 * (row % 2) }; }), HAIR, .0009),
});
