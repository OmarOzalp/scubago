/**
 * Banded sea krait (Laticauda colubrina): a sea snake that comes ashore to sleep. Sky blue above, cream below, ringed from neck to tail with some thirty even
 * black bands; a small, neckless head, black over the crown and through the eye, with the butter-yellow snout and lips it is also called for, the
 * yellow running back over each eye in a horseshoe; and a tail pressed flat into an upright paddle for swimming.
 * Drawn from photographs of its head and body from the side and above.
 */
import { SWIM_RIGS, type MorayRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, stroke } from './draw';
import { eelBody, eelEyes, eelMouth, eelTubes } from './eel-kit';

const BLUE = hex('#8fbbdc'), SKY = hex('#c3dcea'), CREAM = hex('#f5f1dc'), BLACK = hex('#14151c'), SHEEN = hex('#2d3040'), YELLOW = hex('#f1dc7c'), BUTTER = hex('#f9efb4'), INK = hex('#08080b');

/** Behind the head it is drawn a little stouter than life, or it would be a thread on the map. */
const stout = (points: readonly (readonly [number, number])[]) => points.map(([x, y]) => [x, y * (1 + .22 * smoothstep(.075, .26, x))] as const);

const CORNER = .034;
/** The head's marks, by x and q (round from the crown): the black of the crown and nape, the stripe through the eye. */
const crown = area([[.0195, -.012], [.0185, .0], [.0215, .009], [.032, .0125], [.045, .0165], [.0535, .026], [.056, .042], [.066, .044], [.071, .03], [.0725, .012], [.0725, -.012], [.04, -.02]]);
const stripe = stroke([[.0165, .0245], [.025, .0225], [.036, .0235], [.047, .0275], [.057, .035]], (t) => .0028 + .0035 * t);
const mask = any(crown, stripe);
/** Bands behind the head: each `EVERY` along, black for a little over half of it on the back, less at the belly. */
const FIRST = .0885, EVERY = .0322;
/** Rows of small six-sided scales: 1 in the seams between them. */
const seams = (x: number, q: number, size: number) => {
  const a = x / size, b = q / size * 1.15, one = (u: number, v: number) => Math.hypot(u - Math.round(u), v - Math.round(v)), near = Math.min(one(a, b), one(a + .5, b + .5));
  return smoothstep(.3, .5, near);
};

function skin(x: number, q: number, y: number): RGB {
  const round = .045 + .026 * smoothstep(.06, .28, x), low = smoothstep(.5 * round, 1.15 * round, q);
  let c = mix(mix(BLUE, SKY, smoothstep(.0, .6 * round, q)), CREAM, low);
  c = mix(c, mix(BLUE, SHEEN, .35), .32 * seams(x, q, .0078) * (1 - .7 * low));
  // Over the back a band is as wide as the gaps; beneath it narrows.
  const t = (x - FIRST) / EVERY, off = Math.abs(t - Math.round(t)) * EVERY, half = EVERY * (.285 - .07 * low) * (1 + .25 * smoothstep(.93, .99, x));
  const band = t > -.5 ? half - off + .0006 * Math.sin(q * 420 + Math.round(t) * 2) : -1, black = mix(BLACK, SHEEN, .5 * seams(x, q, .0078) * (1 - low));
  c = lay(c, black, band, .0011);
  if (x < .09) {
    // The head: butter yellow back to the nape, its lips and throat paler, the black laid over it.
    let face = mix(YELLOW, BUTTER, smoothstep(.022, .042, q));
    face = mix(face, SHEEN, .16 * seams(x, q, .0085));
    face = lay(face, black, mask(x, q), .0011);
    c = mix(face, c, smoothstep(.072, .078, x));
    c = lay(c, CREAM, Math.min(x - .0715, .0785 - x), .001, .8);
    const line = -.0052 - .02 * Math.max(0, x - .02), end = smoothstep(CORNER + .008, CORNER - .003, x);
    c = lay(c, INK, .0009 * end - Math.abs(y - line), .0009, .8 * end);
  }
  return x > .985 ? mix(c, SKY, smoothstep(.988, .996, x)) : c;
}

export function buildBandedSeaKrait() {
  const eel = eelBody({
    rig: SWIM_RIGS['banded-sea-krait'] as MorayRig, corner: CORNER, gape: [[0, -.0052], [.02, -.0052], [CORNER, -.0055]], skin, texels: [512, 80], share: .36, rings: 40,
    back: stout([[0, .002], [.003, .0085], [.009, .014], [.019, .0185], [.032, .0205], [.048, .0205], [.068, .0195], [.095, .0198], [.15, .0218], [.28, .025], [.45, .0265], [.62, .0255], [.75, .0222], [.82, .0202], [.865, .02], [.905, .022], [.945, .0252], [.97, .0252], [.987, .0195], [.996, .0115], [1, .005]]),
    belly: stout([[0, -.0065], [.003, -.0105], [.009, -.0138], [.02, -.0162], [.036, -.0172], [.055, -.0172], [.08, -.0175], [.13, -.0195], [.26, -.0235], [.45, -.0252], [.62, -.0242], [.75, -.021], [.82, -.0192], [.865, -.0192], [.905, -.0214], [.945, -.0246], [.97, -.0246], [.987, -.019], [.996, -.011], [1, -.005]]),
    thick: stout([[0, .004], [.003, .0095], [.009, .0145], [.019, .0188], [.032, .0208], [.046, .0208], [.066, .0192], [.095, .0192], [.15, .0212], [.28, .0242], [.45, .0258], [.62, .0238], [.76, .0188], [.85, .0135], [.9, .0085], [.94, .0045], [1, .0015]]),
    head: [.0012, .004, .008, .0135, .02, .027, CORNER, .042, .051, .061, .072, .086, .102],
  });
  eelMouth(eel, { lining: hex('#c98f8a'), tooth: CREAM, roof: .003, teeth: [] });
  eelEyes(eel, {
    x: .0255, y: .0055, radius: .0048, height: .5, sink: .0008, out: [1, .3, .3],
    paint: (x, y, r) => lay(lay(lay(BLACK, hex('#4b4630'), .84 - r, .08), INK, .62 - r, .08), [1, 1, 1], .2 - Math.hypot(x - .25, y - .3), .07),
  });
  eelTubes(eel, { x: .0042, a: 1, long: .0022, radius: .0011, dir: [.7, .5, .6], root: YELLOW, rim: BUTTER, hole: INK });
  return { mesh: eel.mesh, bones: eel.bones };
}
