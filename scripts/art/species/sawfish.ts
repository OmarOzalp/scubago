/**
 * Largetooth sawfish (Pristis pristis): a ray built like a shark behind a long, flat, broad saw set down both edges with even, stout teeth. A
 * flattened head with small eyes on top and a breathing hole behind each; wide, triangular pectorals growing out of the head's sides; two tall,
 * equal, shark-like dorsals, the first well ahead of the pelvics; a strong tail. Olive to grey-brown above, warmer on the fins, white below.
 * Traced from photographs seen from above and of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, curve, hex, mix, smoothstep, type RGB } from './kit';
import { lay, mottle } from './draw';
import { drawnShark, eyeRings, pegs } from './shark-kit';

const BACK = hex('#6a665a'), FLANK = hex('#8b8674'), WARM = hex('#a69b7d'), SAW = hex('#959080'), BELLY = hex('#f5f0e2'), DARK = hex('#3f3a2a'), TOOTH = hex('#f3ecd6');

/** Half the width of saw, head and disc together. */
const outline = curve([[0, .012], [.01, .017], [.2, .0215], [.235, .026], [.265, .041], [.3, .055], [.34, .074], [.38, .101], [.42, .131], [.448, .15], [.465, .154], [.5, .15], [.6, .12], [1, .08]]);
/** Half the width of the saw alone. */
const blade = curve([[0, .0125], [.008, .0165], [.1, .019], [.2, .0215], [.24, .024]]);

const above = (x: number, out: number): RGB => {
  const edge = outline(x) - out, base = mix(mix(FLANK, BACK, smoothstep(.01, .06, edge + .025 * (1 - smoothstep(.5, .6, x)))), BACK, .4 * clamp(.5 + mottle(x * 22, out * 30, 9)));
  const saw = 1 - smoothstep(.22, .27, x);
  let c = lay(base, WARM, .014 - edge, .014, .7 * (1 - saw) * (1 - smoothstep(.5, .55, x)));
  c = mix(c, lay(lay(SAW, BACK, .0035 - Math.abs(out - .0085), .0025, .55), TOOTH, .0025 - edge, .002, .45), saw);
  return c;
};

export function buildSawfish() {
  return drawnShark({
    rig: SWIM_RIGS.sawfish as SharkRig, nose: .4, rings: 40, texels: [512, 144],
    back: [[0, 0], [.003, .0035], [.1, .005], [.2, .0065], [.235, .009], [.265, .018], [.3, .032], [.35, .046], [.41, .054], [.48, .055], [.56, .05], [.64, .043], [.72, .035], [.79, .028], [.84, .0235], [.88, .021]],
    belly: [[0, 0], [.003, -.0035], [.1, -.0045], [.2, -.0055], [.235, -.0085], [.28, -.0155], [.35, -.0215], [.45, -.024], [.58, -.022], [.7, -.0175], [.79, -.0135], [.84, -.0115], [.88, -.0105]],
    thick: [[0, 0], [.002, .0095], [.006, .0145], [.02, .0172], [.1, .019], [.2, .0215], [.235, .0255], [.265, .038], [.3, .0485], [.36, .0585], [.44, .062], [.52, .0565], [.6, .047], [.68, .037], [.75, .0275], [.8, .0205], [.84, .0155], [.88, .012]],
    waist: [[0, .45], [.24, .45], [.32, .3], [.5, .34], [.7, .45], [.88, .5]], above: [[0, 3], [.2, 3], [.3, 2], [.88, 2]], below: [[0, 3], [.2, 3], [.3, 2.4], [.88, 2.1]],
    paint: (x, _y, up, p) => lay(above(x, Math.abs(p.x)), BELLY, .3 - up + .12 * (1 - smoothstep(.2, .26, x)) - .1 * smoothstep(.5, .7, x), .05),
    dorsal: { front: [[.445, .035], [.468, .066], [.492, .096], [.517, .123], [.537, .141], [.549, .147]], trail: [[.53, .032], [.553, .052], [.5375, .071], [.533, .095], [.539, .12], [.547, .139], [.549, .147]], thickness: .017 },
    dorsal2: { front: [[.65, .028], [.673, .058], [.697, .087], [.72, .112], [.738, .128], [.75, .134]], trail: [[.733, .025], [.756, .042], [.7405, .061], [.7355, .084], [.7405, .108], [.748, .126], [.75, .134]], thickness: .014 },
    tail: {
      front: [[.915, -.064], [.892, -.052], [.872, -.034], [.856, -.015], [.844, .003], [.853, .022], [.878, .046], [.908, .069], [.94, .089], [.973, .104], [1, .11]],
      trail: [[.915, -.064], [.924, -.046], [.922, -.028], [.92, -.012], [.92, .001], [.925, .014], [.936, .032], [.951, .054], [.969, .077], [.986, .096], [1, .11]],
      upperPivot: .035, lowerPivot: .025, thickness: .016,
    },
    pectoral: {
      front: [[.255, .012], [.27, .04], [.3, .055], [.34, .074], [.38, .101], [.42, .131], [.448, .15], [.465, .154]], trail: [[.5, .025], [.515, .058], [.512, .084], [.504, .108], [.494, .13], [.481, .147], [.465, .154]],
      height: (out) => -.001 - .035 * Math.max(0, out - .05), thickness: .023, stations: 14,
    },
    pelvic: { front: [[.55, .02], [.57, .052], [.592, .077], [.613, .091]], trail: [[.655, .02], [.65, .045], [.638, .068], [.626, .084], [.613, .091]], height: (out) => -.01 - .06 * out, thickness: .011, stations: 7 },
    fin: (part, u, v, x, y, under) => {
      if (under) return BELLY;
      if (part === 'pectoral') return lay(above(x, y), WARM, u - .94 - .2 * (1 - smoothstep(.2, .6, v)), .06, .7);
      if (part === 'pelvic') return lay(mix(BACK, FLANK, .6), WARM, Math.max(u - .7, v - .8), .25, .8);
      return lay(mix(BACK, FLANK, .3 + .3 * u), WARM, Math.max(u - .75, v - .75), .3, .85);
    },
    extra: (fish) => {
      fish.eyeball({ s: .288, theta: .86, radius: .0074, rings: eyeRings('#b8ab86', '#5d4d2c', .62), dome: .75, pupil: (x, y) => Math.hypot(x, y * 1.4) });
      fish.ribbon([[.3125, .82], [.3185, .9], [.323, .92]], (t) => .005 * Math.sin(Math.PI * (.15 + .75 * t)), DARK, .003);
      pegs(fish, Array.from({ length: 19 }, (_, i) => { const s = .009 + .0116 * i; return [s, blade(s) - .003] as const; }), .0004, .0165, .0028, WARM, TOOTH);
    },
  });
}
