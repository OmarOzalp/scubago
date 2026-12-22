/**
 * Harbor seal (Phoca vitulina): a plump, spindle-shaped body with hardly any neck; a round, cat-like head with a short muzzle, big dark eyes, nostrils
 * in a V and no ear flaps; short fore flippers with dark claws, held to the flanks; hind flippers together behind the hips, upright fans that it sweeps like
 * a tail. Silver-grey, darker above, scattered all over with dark spots, densest on the head and the back. Traced from photographs of three from the side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type PinnipedRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, scattered, stroke } from './draw';
import { limb, mammalContext } from './mammal-kit';

const BACK = hex('#85888a'), SILVER = hex('#b9bab6'), BELLY = hex('#dddad0'), SPOT = hex('#2f3337'), PALE = hex('#e6e4dc'), NOSE = hex('#17181a'), LINE = hex('#24262a'), FOOT = hex('#4c4f53'), DARK = hex('#2b2e31'), WHISKER = hex('#f0ebdc');

const mouth = stroke([[.004, -.0215], [.014, -.0205], [.024, -.0225], [.036, -.027], [.044, -.028]], (t) => .0017 * (1 - .3 * t));
/** Drawn as seen from ahead (out from the middle, up): the nostrils' V, and the split of the lip under them. */
const nostril = stroke([[.0022, -.0045], [.0045, .0005], [.0085, .0055], [.0115, .006]], (t) => .0021 - .0008 * t), split = stroke([[0, -.004], [0, -.013], [.002, -.018], [.008, -.0215]], .0012);
const eyeRing = area([[.046, .021], [.055, .0335], [.069, .037], [.081, .031], [.082, .018], [.07, .011], [.055, .012]]);

export function buildHarborSeal() {
  const seal = mammalContext({
    rig: SWIM_RIGS['harbor-seal'] as PinnipedRig, nose: .46,
    back: [[0, -.004], [.002, .004], [.007, .0095], [.016, .0135], [.028, .018], [.039, .025], [.051, .036], [.066, .0475], [.085, .0555], [.108, .0595], [.13, .0595], [.155, .0575], [.18, .057], [.21, .0595], [.26, .068], [.33, .0795], [.4, .086], [.48, .086], [.56, .078], [.63, .0655], [.69, .0515], [.74, .039], [.785, .0275], [.82, .019], [.855, .0115], [.885, .004]],
    belly: [[0, -.004], [.002, -.0145], [.007, -.0225], [.016, -.0285], [.03, -.0325], [.05, -.0365], [.075, -.0435], [.105, -.0527], [.14, -.0637], [.19, -.0779], [.25, -.0951], [.32, -.1067], [.4, -.1122], [.48, -.1089], [.56, -.0974], [.63, -.0809], [.69, -.0633], [.74, -.0473], [.785, -.0324], [.82, -.0215], [.855, -.012], [.885, -.004]],
    thick: [[0, .001], [.0005, .008], [.002, .0165], [.008, .0235], [.018, .0285], [.032, .033], [.045, .0405], [.06, .05], [.08, .0575], [.105, .0616], [.135, .0634], [.17, .0648], [.21, .0705], [.27, .0848], [.34, .0991], [.42, .106], [.5, .1028], [.58, .0906], [.65, .0747], [.71, .0567], [.76, .0403], [.81, .026], [.855, .0145], [.885, .0045]],
    waist: [[0, .5], [.08, .52], [.3, .5], [1, .5]], above: [[0, 2.1], [.1, 2.05], [1, 2]], below: [[0, 2.2], [.1, 2.1], [1, 2.1]],
    rings: 46, face: .02, texels: [512, 176],
    paint: (x, y, up, p) => {
      const out = Math.abs(p.x), round = Math.atan2(out, y), fur = mottle(x * 50, round * 14, 3, 2), cloud = mottle(x * 12, round * 2.4, 8);
      let c: RGB = mix(BELLY, SILVER, smoothstep(.12, .45, up + .12 * cloud));
      c = mix(c, BACK, .8 * smoothstep(.5, .92, up + .12 * cloud));
      c = mix(c, PALE, .55 * smoothstep(.05, .02, x) * smoothstep(.75, .5, up));
      c = mix(c, PALE, .12 * fur);
      // Spots, long ways along the body, of two sizes; pale ground close round the larger.
      const big = scattered(x * 34, round * 6.4, 5), small = scattered(x * 72, round * 13, 9), dense = .35 + .65 * smoothstep(.15, .8, up);
      const spot = Math.max(big.own < .72 * dense ? .13 + .2 * big.own - big.near : -1, small.own < .55 * dense ? .12 + .16 * small.own - small.near : -1) + .05 * mottle(x * 120, round * 30, 11, 2);
      c = lay(c, PALE, big.own < .72 * dense ? .5 - big.near : -1, .14, .22 * smoothstep(.3, .7, up));
      c = lay(c, SPOT, x < .03 ? -1 : spot, .05, .92);
      c = lay(c, DARK, eyeRing(x, y), .008, .4);
      const pit = scattered(x * 170, y * 180, 4, .3);
      c = lay(c, LINE, x > .008 && x < .032 && y < .002 && y > -.02 ? .2 - pit.near : -1, .08, .55);
      c = lay(c, NOSE, x < .02 ? Math.min(.013 - out, y + .006, .011 - x) : -1, .003, .75);
      if (x < .024) { c = lay(c, hex('#050506'), nostril(out, y), .0012); c = lay(c, LINE, split(out, y), .001, .8); }
      return lay(c, LINE, mouth(x, y), .0013);
    },
  });
  seal.body();
  const fore = seal.limbs({
    root: [.255, -.04], front: [[-.014, -.018], [-.013, .014], [-.012, .048], [-.007, .086], [.006, .122], [.02, .144], [.034, .149]], trail: [[.05, -.018], [.054, .014], [.059, .045], [.062, .076], [.062, .107], [.053, .135], [.034, .149]],
    droop: .42, sweep: .78, twist: .42, thickness: (v) => .018 * (1 - .65 * v), stations: 9, chordPoints: 6, skin: (body, v, left) => limb(body, v, left ? 'ForeL1' : 'ForeR1', left ? 'ForeL2' : 'ForeR2'),
    paint: (u, v, under) => {
      const c = mix(mix(SILVER, mix(BACK, FOOT, .5), smoothstep(.2, .9, v)), DARK, (under ? .3 : .06) + .3 * smoothstep(.5, .8, v) * smoothstep(.2, .9, Math.cos(u * 2 * Math.PI * 4.5)));
      // Five dark claws along its end.
      return lay(c, NOSE, smoothstep(.74, .8, v) * (Math.cos(u * 2 * Math.PI * 4.5 + Math.PI) - .5), .2, .9);
    },
  });
  const hind = seal.limbs({
    root: new Vector3(.011, seal.center(.8), seal.z(.795)), front: [[-.015, -.005], [-.02, .04], [-.031, .085], [-.044, .13], [-.052, .163], [-.05, .183], [-.038, .186], [-.016, .172], [0, .167]], trail: [[.015, -.005], [.02, .04], [.031, .085], [.044, .13], [.052, .163], [.05, .183], [.038, .186], [.016, .172], [0, .167]],
    sweep: Math.PI / 2 - .1, twist: 1.2, thickness: (v) => .02 * (1 - .78 * v), stations: 11, chordPoints: 7, skin: (body, v, left) => limb(body, v, left ? 'HindL' : 'HindR'),
    paint: (u, v) => mix(mix(SILVER, FOOT, smoothstep(.08, .35, v)), DARK, .85 * smoothstep(.3, .6, v) * smoothstep(-.1, .8, Math.cos(u * 2 * Math.PI * 4))),
  });
  seal.eye({ at: [.0675, .0245], radius: .0112, rings: [[1, hex('#1a1b1e')], [.86, hex('#2b1f18')], [.66, hex('#040405')]] });
  // (fanned out to the sides and back: hanging, they run together into a tusk)
  seal.whiskers([...Array.from({ length: 8 }, (_, i) => { const row = i % 2, k = Math.floor(i / 2); return { s: .011 + .006 * k, theta: 1.5 + .22 * row, to: [.95, .1 - .22 * row, .02 - .24 * k] as const, length: .03 + .003 * k, droop: .1 }; }), { s: .056, theta: .55, to: [.4, .6, -.2], length: .02 }, { s: .06, theta: .66, to: [.5, .6, -.3], length: .022 }], WHISKER, .0008);
  return seal.pinnipedBones({ arm: (side) => fore.lying(side, .02, 0), hand: (side) => fore.lying(side, .028, .052), hind: (side) => hind.lying(side, 0, .01) });
}
