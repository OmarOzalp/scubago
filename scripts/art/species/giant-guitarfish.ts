/**
 * Giant guitarfish (Glaucostegus typus): half ray, half shark. A long, sharply pointed, glassy snout stiffened by a ridge down its middle, widening
 * into a flat, wedge-shaped disc; the eyes on top, a breathing hole behind each; then a thick shark's tail with two tall, pointed, swept-back
 * dorsals, the first over the pelvics, and an almost lobeless tail fin. Sandy olive above, paler to the edge of the disc and on the snout,
 * white below; a row of small thorns down the back.
 * Traced from a photograph seen from above, the fins from others of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, curve, hex, mix, smoothstep, type RGB } from './kit';
import { lay, mottle } from './draw';
import { drawnShark, eyeRings } from './shark-kit';

const BACK = hex('#7f7764'), SAND = hex('#a59b83'), PALE = hex('#c8bfa8'), GLASS = hex('#d1c9b4'), BELLY = hex('#f8f4ea'), DARK = hex('#4f473a'), THORN = hex('#efe6cf');

/** Half the width of snout and disc together. */
const OUTLINE = [[0, 0], [.004, .008], [.01, .0135], [.025, .0205], [.055, .0295], [.09, .042], [.15, .0715], [.205, .1035], [.245, .131], [.285, .15], [.32, .16], [.345, .162]] as const;
const outline = curve([...OUTLINE, [.42, .16], [.5, .13], [.7, .1], [1, .08]]);

/** The disc and body from above. */
const above = (x: number, out: number): RGB => {
  const edge = outline(x) - out, base = mix(mix(SAND, BACK, smoothstep(.02, .07, edge)), BACK, .4 * clamp(.5 + mottle(x * 22, out * 30, 6)));
  let c = lay(base, PALE, .02 - edge, .02, .75 * (1 - smoothstep(.4, .46, x)));
  // The snout, clear as horn on either side of its ridge.
  const snout = 1 - smoothstep(.13, .215, x + .35 * out);
  c = mix(c, lay(GLASS, SAND, .0065 + .03 * x - out, .003, .8), .85 * snout);
  // The eyes' bosses, and a row of thorns down the middle.
  c = lay(c, PALE, .017 - Math.hypot(x - .247, (out - .041) * 1.3), .006, .3);
  const step = (x / .0165) % 1;
  return x > .29 && x < .52 ? lay(c, THORN, .0019 - Math.hypot((step - .5) * .0165, out), .0008, .7) : c;
};

export function buildGiantGuitarfish() {
  return drawnShark({
    rig: SWIM_RIGS['giant-guitarfish'] as SharkRig, nose: .4, texels: [512, 160], rings: 36,
    back: [[0, 0], [.004, .004], [.02, .0065], [.06, .0095], [.11, .0135], [.16, .021], [.2, .031], [.24, .0415], [.3, .05], [.37, .053], [.45, .0505], [.55, .044], [.65, .036], [.74, .029], [.81, .023], [.87, .019]],
    belly: [[0, 0], [.004, -.0035], [.02, -.0055], [.06, -.0085], [.12, -.013], [.2, -.019], [.3, -.023], [.45, -.0235], [.6, -.021], [.72, -.0165], [.81, -.013], [.87, -.011]],
    thick: [[0, 0], [.004, .0075], [.01, .0125], [.025, .019], [.055, .0265], [.09, .035], [.14, .049], [.19, .061], [.25, .069], [.32, .071], [.4, .066], [.48, .056], [.56, .045], [.65, .034], [.74, .024], [.81, .017], [.87, .012]],
    waist: [[0, .45], [.2, .28], [.4, .32], [.6, .45], [.87, .5]], above: [[0, 2], [.2, 1.9], [.87, 2]], below: [[0, 2.3], [.87, 2.1]],
    paint: (x, _y, up, p) => lay(above(x, Math.abs(p.x)), BELLY, .3 - up - .1 * smoothstep(.45, .7, x), .05),
    dorsal: { front: [[.49, .03], [.515, .062], [.54, .093], [.566, .121], [.587, .14], [.6, .148]], trail: [[.57, .028], [.592, .048], [.578, .068], [.576, .093], [.584, .12], [.594, .139], [.6, .148]], thickness: .014 },
    dorsal2: { front: [[.655, .024], [.68, .055], [.704, .083], [.728, .108], [.747, .124], [.759, .13]], trail: [[.73, .022], [.752, .038], [.7395, .057], [.737, .08], [.7445, .104], [.754, .122], [.759, .13]], thickness: .012 },
    tail: {
      front: [[.93, -.05], [.904, -.042], [.88, -.028], [.86, -.012], [.846, .003], [.856, .021], [.882, .045], [.912, .068], [.945, .089], [.976, .104], [1, .11]],
      trail: [[.93, -.05], [.936, -.034], [.932, -.019], [.928, -.006], [.927, .006], [.93, .018], [.938, .034], [.951, .054], [.967, .075], [.983, .093], [1, .11]],
      upperPivot: .035, lowerPivot: .025, thickness: .013,
    },
    pectoral: {
      front: [[.045, .012], [.09, .042], [.15, .0715], [.205, .1035], [.245, .131], [.285, .15], [.32, .16], [.345, .162]], trail: [[.42, .02], [.436, .055], [.431, .083], [.421, .108], [.405, .13], [.385, .148], [.366, .158], [.345, .162]],
      height: (out) => -.001 - .03 * Math.max(0, out - .04), thickness: .021, stations: 16, chordPoints: 9,
    },
    pelvic: { front: [[.425, .03], [.445, .064], [.465, .083], [.487, .094]], trail: [[.54, .02], [.532, .05], [.517, .074], [.502, .089], [.487, .094]], height: (out) => -.012 - .06 * out, thickness: .01, stations: 7 },
    fin: (part, u, v, x, y, under) => {
      if (under) return BELLY;
      if (part === 'pectoral' || part === 'pelvic') return part === 'pelvic' ? lay(mix(SAND, BACK, .4), PALE, Math.max(u - .9, v - .9), .12, .8) : lay(above(x, y), PALE, u - .95 - .2 * (1 - smoothstep(.2, .6, v)), .05, .75);
      return lay(mix(BACK, SAND, .35 + .5 * u), PALE, Math.max(u - .85, v - 1), .12, .7);
    },
    extra: (fish) => {
      fish.eyeball({ s: .243, theta: .74, radius: .0082, rings: eyeRings('#cfc09c', '#6d5a34', .62), dome: .8, pupil: (x, y) => Math.hypot(x, y * 1.4) });
      fish.ribbon([[.2605, .66], [.267, .72], [.273, .72]], (t) => .0056 * Math.sin(Math.PI * (.15 + .75 * t)), DARK, .003);
    },
  });
}
