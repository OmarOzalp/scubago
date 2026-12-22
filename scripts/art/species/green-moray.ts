/**
 * Green moray (Gymnothorax funebris): one plain colour from end to end, a strong yellow-green, brightest on the face. A small, pointed snout and a violet-blue
 * eye well forward, and behind them the nape swells up into a hump that runs straight on into a tall fin, all along the back; a deep body,
 * flat from side to side like a ribbon toward the tail. No spots at all: only fine pleats in the skin of the neck and throat, and a dark gill opening.
 * Traced from photographs of its side, swimming over sand and at the mouth of its hole.
 */
import { SWIM_RIGS, type MorayRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, smoothstep, type RGB } from './kit';
import { disc, lay, lumps, mottle, scattered } from './draw';
import { eelBody, eelEyes, eelFold, eelMouth, eelTubes } from './eel-kit';

const GREEN = hex('#869838'), DEEP = hex('#5f7630'), LIGHT = hex('#adb25c'), FACE = hex('#c0b850'), CROWN = hex('#929a3c'), CREASE = hex('#4a5f1c'), INK = hex('#151a0c'), EDGE = hex('#c9cf6a');
const VIOLET = hex('#5b62b4'), PUPIL = hex('#07080f'), MOUTH = hex('#9b7f8a'), TOOTH = hex('#f4efdf');

const CORNER = .07, blotch = disc(.152, -.016, .0085, 1.35);
const gape = [[0, -.0035], [.012, -.0075], [.032, -.0115], [.055, -.0145], [CORNER, -.0135]] as const;
const lips = (x: number) => { const i = gape.findIndex(([a]) => a >= x), [b, d] = gape[Math.max(1, i)], [a, c] = gape[Math.max(1, i) - 1]; return c + (d - c) * clamp((x - a) / (b - a)); };

function skin(x: number, q: number, y: number): RGB {
  const round = .1 + .04 * smoothstep(.05, .2, x), low = smoothstep(.45 * round, 1.1 * round, q);
  let c = mix(mix(DEEP, GREEN, smoothstep(-.03, .05, q)), LIGHT, .55 * low);
  // The face: yellower, the crown a shade darker, fading back into the green by the gill.
  c = mix(c, mix(CROWN, FACE, smoothstep(.01, .05, q)), smoothstep(.15, .05, x + .1 * (.05 - q)));
  c = mix(c, mix(GREEN, DEEP, .5), .22 * mottle(x * 26, q * 26, 3) + .04);
  // Fine pleats running back along the neck and down the throat.
  const pleat = Math.abs(((q * 150 + 1.1 * Math.sin(x * 60) + 1.6 * lumps(x * 26, q * 60, 7)) % 1 + 1) % 1 - .5) * 2;
  c = lay(c, CREASE, .16 - pleat, .16, .42 * smoothstep(.06, .1, x) * smoothstep(.34, .2, x) * smoothstep(.012, .04, q));
  // A few dark flecks, as an old one has.
  const { near, own } = scattered(x * 26, q * 26, 5, 1);
  c = lay(c, CREASE, (own > .8 ? .1 : 0) / 26 - near / 26, .0014, .7);
  if (x < CORNER + .014) {
    const off = y - lips(Math.min(x, CORNER)), end = smoothstep(CORNER + .014, CORNER - .004, x);
    c = lay(c, FACE, .004 - Math.abs(off + .0055), .003, .6 * end);
    c = lay(c, INK, .0017 * end - Math.abs(off), .0013, .92 * end);
  }
  return lay(c, INK, blotch(x, y), .0035, .85);
}

export function buildGreenMoray() {
  const eel = eelBody({
    rig: SWIM_RIGS['green-moray'] as MorayRig, corner: CORNER, gape, skin, texels: [512, 128],
    back: [[0, .002], [.005, .0105], [.014, .0165], [.026, .0205], [.04, .0255], [.054, .0335], [.068, .0445], [.085, .0555], [.105, .0625], [.135, .0665], [.18, .0665], [.27, .0635], [.4, .058], [.53, .051], [.66, .0425], [.78, .0325], [.88, .0215], [.95, .0115], [1, .002]],
    belly: [[0, -.0065], [.005, -.0145], [.016, -.0215], [.035, -.0285], [.06, -.0365], [.09, -.045], [.125, -.0515], [.17, -.055], [.25, -.0565], [.38, -.0535], [.52, -.0475], [.66, -.0385], [.8, -.027], [.91, -.014], [1, -.002]],
    thick: [[0, .003], [.005, .0105], [.018, .0175], [.04, .0245], [.065, .0325], [.095, .0395], [.13, .0425], [.18, .0425], [.28, .04], [.44, .0345], [.6, .027], [.76, .018], [.9, .009], [1, .002]],
    head: [.0012, .005, .011, .019, .028, .038, .048, .059, CORNER, .08, .091, .104, .118, .134, .152, .175, .2],
  });
  eelMouth(eel, { lining: MOUTH, tooth: TOOTH, teeth: [[.007, .008, false], [.015, .007, false], [.025, .0055, false], [.036, .0045, false], [.048, .004, false], [.009, .007, true], [.019, .006, true], [.03, .005, true], [.043, .004, true]] });
  eelEyes(eel, {
    x: .0375, y: .012, radius: .0074,
    paint: (x, y, r) => lay(lay(lay(lay(CROWN, INK, .97 - r, .05, .6), VIOLET, .86 - r, .07), PUPIL, .5 - r, .06), [1, 1, 1], .15 - Math.hypot(x - .22, y - .3), .06),
  });
  eelTubes(eel, { x: .0075, a: .8, long: .0085, radius: .0021, dir: [.45, .5, 1], root: CROWN, rim: EDGE, hole: INK });
  // The fin: from the nape, tall at once, and beneath from the middle.
  const paint = (x: number, v: number, y: number, low = false) => {
    const ray = Math.abs(((x * 120 + v * .6) % 1) - .5) * 2, c = mix(skin(Math.max(x, .16), low ? .11 : .022, y), DEEP, .06 + .22 * v + .16 * ray);
    return lay(c, EDGE, v - .9, .06, .55);
  };
  eelFold(eel, { from: .072, height: (x) => .004 + .031 * smoothstep(.068, .15, x) ** .8 * (1 - .3 * smoothstep(.55, .95, x)) * smoothstep(1.004, .95, x), paint: (x, v, _q, y) => paint(x, v, y), count: 38 });
  eelFold(eel, { under: true, from: .44, height: (x) => .002 + .0195 * smoothstep(.44, .54, x) * (1 - .25 * smoothstep(.65, .95, x)) * smoothstep(1.004, .95, x), paint: (x, v, _q, y) => paint(x, v, y, true), count: 24 });
  return { mesh: eel.mesh, bones: eel.bones };
}
