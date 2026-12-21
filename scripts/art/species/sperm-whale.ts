/**
 * Sperm whale (Physeter macrocephalus): the great square head, a third of the body, blunt as a wall in front and flat along its sides; under it a
 * thin lower jaw that ends well behind the snout, white round the mouth; one blowhole, at the very front and on the left; small eyes low and far
 * back; short, broad flippers; a low, thick hump two thirds of the way back with a row of knuckles behind it; broad, triangular flukes with a deep
 * notch. Brown-grey, the skin behind the head wrinkled like a prune, the head marked with pale scars. Traced from photographs under water.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type CetaceanRig } from '../../../src/lib/marine-rigs';
import { clamp, curve, hex, mix, smoothstep, TAU, type RGB } from './kit';
import { area, lay, mottle, stroke } from './draw';
import { tracedWhale, type MammalContext } from './mammal-kit';
import { patch } from './patch';

const DARK = hex('#38373a'), BROWN = hex('#59565a'), PALE = hex('#8b8785'), WHITE = hex('#ece8e0'), LINE = hex('#141211'), JAW = hex('#6f6b6a');

/** White round the mouth, whose line follows the head's lower edge, the jaw lying along it. */
const lips = area([[.075, -.0795], [.12, -.0775], [.18, -.072], [.23, -.0645], [.262, -.056], [.28, -.0515], [.285, -.057], [.27, -.067], [.24, -.078], [.2, -.09], [.1, -.1], [.06, -.09]]);
const mouth = stroke([[.06, -.0855], [.12, -.083], [.18, -.0785], [.23, -.0705], [.262, -.0615], [.28, -.0535]], .0024);
const crease = stroke([[.298, -.046], [.305, -.026], [.3, -.003], [.285, .012]], (t) => .003 * Math.sin(Math.PI * t));

/** The lower jaw: a slim beam from its hinge under the throat to its blunt tip, a hand's breadth behind the snout. */
function jaw(whale: MammalContext) {
  const from = .052, to = .3, weights = whale.skin(.1);
  const half = curve([[0, .001], [.012, .006], [.05, .0105], [.2, .0125], [.5, .0165], [.8, .03], [.92, .034], [1, .02]]), deep = curve([[0, .001], [.012, .005], [.05, .0085], [.3, .0105], [.7, .0125], [1, .008]]);
  const middle = curve([[0, -.0855], [.3, -.0845], [.65, -.0785], [1, -.062]]);
  patch(whale.mesh, {
    cols: 12, rows: 13, spread: (t) => t ** 1.5, mirrored: true, texels: [24, 96], skin: () => weights,
    at: (u, t) => new Vector3(Math.sin(TAU * u) * half(t), middle(t) + Math.cos(TAU * u) * deep(t), whale.z(from + (to - from) * t)),
    paint: (u, t) => mix(mix(JAW, WHITE, .8 * smoothstep(.95, .2, t)), DARK, .5 * smoothstep(.2, -.8, Math.cos(TAU * u)) * smoothstep(.05, .5, t)),
    outward: (p) => new Vector3(p.x, p.y - middle(clamp((whale.sOf(p.z) - from) / (to - from))), 0),
  });
}

/** The blowhole: one slit on a low mound, on the left of the snout's top alone. */
function blowhole(whale: MammalContext) {
  const s = .024, theta = .34, n = whale.normal(s, theta), along = new Vector3(-.35, 0, 1).addScaledVector(n, -n.z).normalize(), across = new Vector3().crossVectors(n, along), weights = whale.skin(s);
  patch(whale.mesh, {
    cols: 12, rows: 4, texels: [64, 20], skin: () => weights, outward: () => n,
    at: (u, v) => whale.surface(s, theta, .004 * (1 - v * v) - .0015 * v).addScaledVector(along, Math.cos(TAU * u) * v * .023).addScaledVector(across, Math.sin(TAU * u) * v * .013),
    paint: (u, v) => { const x = Math.cos(TAU * u) * v, y = Math.sin(TAU * u) * v; return lay(mix(BROWN, PALE, .55 * smoothstep(1, .4, v)), LINE, .13 * Math.sqrt(Math.max(0, 1 - (x / .72) ** 2)) - Math.abs(y - .16 * Math.sin(3.4 * x)), .05); },
  });
}

export const buildSpermWhale = () => tracedWhale({
  rig: SWIM_RIGS['sperm-whale'] as CetaceanRig, nose: .4,
  // The hump, then the knuckles down the tail stock.
  back: [[0, .0094], [.0015, .032], [.006, .0498], [.015, .0625], [.03, .0705], [.06, .0757], [.12, .079], [.2, .0832], [.28, .0884], [.36, .0915], [.44, .0915], [.52, .088], [.575, .0838], [.605, .0885], [.632, .0948], [.645, .0958], [.66, .0895], [.68, .0804], [.7, .0785], [.712, .0738], [.732, .0724], [.744, .0667], [.764, .0649], [.776, .0592], [.796, .0564], [.808, .0503], [.83, .0456], [.86, .0338], [.89, .0216], [.92, .0127], [.948, .008]],
  belly: [[0, .0088], [.0015, -.0158], [.006, -.037], [.016, -.0554], [.035, -.0713], [.06, -.0801], [.1, -.0832], [.15, -.0818], [.2, -.0796], [.26, -.0796], [.32, -.0849], [.4, -.088], [.48, -.0862], [.56, -.0792], [.63, -.0695], [.7, -.0581], [.76, -.0475], [.81, -.0374], [.85, -.0273], [.88, -.0185], [.91, -.0101], [.948, -.0031]],
  thick: [[0, .012], [.002, .03], [.007, .046], [.018, .059], [.04, .068], [.09, .075], [.17, .081], [.26, .087], [.36, .092], [.46, .089], [.55, .077], [.64, .06], [.72, .043], [.8, .027], [.86, .0165], [.948, .01]],
  waist: [[0, .5], [.02, .56], [.12, .62], [.25, .58], [.4, .5], [1, .5]],
  above: [[0, 2], [.03, 2.6], [.15, 2.7], [.3, 2.3], [.5, 2.05], [.62, 1.75], [.8, 1.5], [1, 1.6]], below: [[0, 2], [.03, 2.2], [.15, 2], [.3, 2.1], [.5, 2.1], [.7, 1.8], [.85, 1.55], [1, 1.6]],
  rings: 50, texels: [440, 160],
  paint: (x, y, up, p) => {
    const round = Math.atan2(Math.abs(p.x), y), cloud = mottle(x * 11 + Math.abs(p.x) * 8, y * 13, 3), wrinkled = smoothstep(.27, .36, x) * smoothstep(.93, .82, x);
    let c: RGB = mix(DARK, BROWN, .5 + .3 * smoothstep(.1, .8, up) + .35 * cloud);
    // The wrinkles: long ripples, broken and wavering, along the body.
    const ripple = Math.sin(round * 62 + 4 * mottle(x * 26, round * 3, 7, 2) + 1.6 * mottle(x * 80, round * 8, 9, 2));
    c = mix(c, ripple > 0 ? PALE : DARK, wrinkled * (.26 + .2 * mottle(x * 34, round * 6, 11)) * Math.abs(ripple));
    // Pale, scratched skin on the snout and the brow.
    c = mix(c, PALE, .55 * smoothstep(.3, 0, x) * smoothstep(-.2, .5, mottle(x * 18 + Math.abs(p.x) * 13, y * 22, 5)));
    c = mix(c, PALE, .8 * smoothstep(.6, .75, mottle(x * 40 + y * 60, y * 90 - x * 50, 15, 2)) * smoothstep(.34, .2, x) * smoothstep(.02, .05, x) * smoothstep(.92, .8, up));
    c = lay(c, WHITE, lips(x, y) + .004 * mottle(x * 50, y * 60, 13), .004, .9);
    c = lay(c, DARK, crease(x, y), .003, .7);
    return lay(c, LINE, mouth(x, y), .0015);
  },
  flipper: {
    root: [.335, -.047], front: [[-.012, -.018], [-.004, .012], [.004, .038], [.018, .066], [.036, .086], [.052, .092]], trail: [[.054, -.018], [.056, .012], [.063, .034], [.07, .056], [.07, .076], [.063, .088], [.052, .092]],
    droop: .55, sweep: .3, thickness: .02, stations: 10, chordPoints: 6,
  },
  flukes: { front: [[.852, .005], [.87, .02], [.888, .048], [.91, .087], [.934, .124], [.952, .145], [.967, .153]], trail: [[.946, 0], [.965, .008], [.976, .024], [.976, .06], [.977, .1], [.981, .13], [.979, .147], [.967, .153]], thickness: .028 },
  fin: (part, u, v, under) => mix(mix(DARK, BROWN, .45 + .2 * u), PALE, (under ? .25 : .08) + .1 * mottle(u * 5, v * 7, part === 'fluke' ? 3 : 5)),
  eye: { at: [.292, -.04], radius: .0062, rings: [[1, DARK], [.8, hex('#2b2320')], [.5, hex('#040506')]] },
  extra: (whale) => { jaw(whale); blowhole(whale); },
});
