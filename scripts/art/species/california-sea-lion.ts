/**
 * California sea lion (Zalophus californianus), a bull: a long, supple neck; a dog's pointed face under a steep, domed forehead, a black nose, big dark
 * eyes, long pale whiskers drooping from the muzzle, and little rolled ear flaps (which no true seal has); long black fore flippers like wings, that it flies
 * with; hind flippers trailing behind the hips, their toes spread. Chocolate brown, darker above, the face tawny. Traced from photographs of one swimming,
 * one leaping and a head from the side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type PinnipedRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, scattered, stroke } from './draw';
import { limb, mammalContext } from './mammal-kit';

const BACK = hex('#352a23'), FLANK = hex('#4d3d33'), BELLY = hex('#604e42'), TAWNY = hex('#8a7460'), CROWN = hex('#66554a'), BLACK = hex('#1b1614'), FLIPPER = hex('#2a211d'), LINE = hex('#1c120d'), WHISKER = hex('#e9dcc0');

const mouth = stroke([[.004, -.0135], [.016, -.0165], [.035, -.0185], [.054, -.0215], [.068, -.0255]], (t) => .0019 * (1 - .4 * t));
const face = area([[-.01, .02], [.03, .022], [.06, .03], [.08, .036], [.1, .034], [.105, .02], [.1, .002], [.095, -.016], [.08, -.03], [.05, -.034], [-.01, -.03]]);
const socket = area([[.066, .0165], [.074, .0235], [.086, .0245], [.095, .019], [.101, .0135], [.09, .009], [.076, .0095]]);

export function buildCaliforniaSeaLion() {
  const lion = mammalContext({
    rig: SWIM_RIGS['california-sea-lion'] as PinnipedRig, nose: .46,
    back: [[0, .001], [.002, .0075], [.008, .0125], [.018, .015], [.032, .0175], [.047, .0215], [.06, .0275], [.073, .037], [.086, .0455], [.1, .05], [.118, .051], [.136, .048], [.158, .0425], [.185, .039], [.215, .0405], [.25, .0465], [.3, .056], [.36, .0625], [.43, .0625], [.52, .0555], [.61, .0445], [.7, .0315], [.77, .0215], [.82, .015], [.86, .009], [.885, .0035]],
    belly: [[0, .001], [.002, -.009], [.008, -.0165], [.018, -.0215], [.035, -.026], [.055, -.0315], [.08, -.0375], [.11, -.0425], [.14, -.048], [.18, -.0575], [.23, -.0725], [.29, -.0885], [.35, -.096], [.42, -.0945], [.5, -.0835], [.58, -.0685], [.66, -.0525], [.73, -.0375], [.79, -.0245], [.83, -.0165], [.86, -.0105], [.885, -.0035]],
    thick: [[0, .001], [.0005, .006], [.002, .0125], [.009, .0185], [.022, .0235], [.042, .0275], [.06, .034], [.078, .0425], [.1, .0485], [.125, .0495], [.15, .049], [.18, .0515], [.22, .0615], [.27, .0775], [.33, .0915], [.4, .0935], [.48, .0865], [.57, .0745], [.66, .0595], [.73, .0445], [.79, .031], [.83, .0215], [.86, .0135], [.885, .004]],
    waist: [[0, .5], [.08, .5], [.3, .48], [1, .5]], above: [[0, 2], [.1, 1.95], [1, 2]], below: [[0, 2], [.3, 2.1], [1, 2]],
    rings: 46, face: .02, texels: [512, 160],
    paint: (x, y, up, p) => {
      const round = Math.atan2(Math.abs(p.x), y), fur = mottle(x * 46, round * 14, 3, 2), cloud = mottle(x * 10, round * 2, 8);
      let c: RGB = mix(BELLY, FLANK, smoothstep(.1, .45, up + .1 * cloud));
      c = mix(c, BACK, .9 * smoothstep(.45, .9, up + .08 * cloud));
      c = mix(c, CROWN, .5 * smoothstep(.17, .1, x) * smoothstep(.7, 1, up));
      c = lay(c, TAWNY, face(x, y) + .004 * fur, .014, .8);
      c = mix(c, BACK, .13 * (fur + .3));
      // Rows of dark whisker pits; the eye's dark surround; the nose; the mouth.
      const pit = scattered(x * 150, y * 170, 4, .3);
      c = lay(c, LINE, x > .012 && x < .042 && y < .008 && y > -.014 ? .2 - pit.near : -1, .08, .7);
      c = lay(c, LINE, socket(x, y), .003, .85);
      c = lay(c, BLACK, Math.min(.0115 - x + .5 * Math.max(0, y - .004), y + .0035), .0018);
      return lay(c, LINE, mouth(x, y), .0014);
    },
  });
  lion.body();
  const weights = (v: number, left: boolean) => (left ? ['ForeL1', 'ForeL2'] : ['ForeR1', 'ForeR2']) as [string, string];
  const fore = lion.limbs({
    root: [.3, -.052], front: [[-.016, -.022], [-.004, .022], [.007, .078], [.025, .134], [.054, .188], [.092, .232], [.13, .258], [.157, .266]], trail: [[.088, -.022], [.094, .022], [.101, .066], [.114, .111], [.132, .16], [.152, .208], [.165, .243], [.157, .266]],
    droop: .42, sweep: .36, thickness: (v) => .022 * (1 - .78 * v), stations: 12, skin: (body, v, left) => limb(body, v, ...weights(v, left)),
    paint: (u, v, under) => mix(mix(FLIPPER, BLACK, .3 * v + .15 * Math.cos(u * 26) * smoothstep(.45, .8, v)), FLANK, (under ? .35 : .85) * smoothstep(.22, .06, v + .1 * u)),
  });
  // Each hind flipper widens from the ankle to its toes, the outermost the longest.
  const hind = lion.limbs({
    root: new Vector3(.013, lion.center(.8) - .003, lion.z(.795)), front: [[-.014, -.005], [-.017, .05], [-.025, .1], [-.036, .145], [-.043, .176], [-.041, .197], [-.03, .198], [-.012, .186], [0, .183]], trail: [[.012, -.005], [.013, .05], [.018, .1], [.026, .145], [.032, .172], [.032, .186], [.025, .187], [.012, .183], [0, .183]],
    droop: .15, sweep: Math.PI / 2 - .13, twist: .4, thickness: (v) => .018 * (1 - .75 * v), stations: 12, chordPoints: 6, skin: (body, v, left) => limb(body, v, left ? 'HindL' : 'HindR'),
    paint: (u, v) => mix(mix(FLANK, FLIPPER, smoothstep(.05, .3, v)), BLACK, smoothstep(.4, .75, v) * (.35 + .6 * smoothstep(.3, .9, Math.cos(u * 2 * Math.PI * 4.5)))),
  });
  // The ear flaps, rolled to a point, back and down behind the eyes.
  lion.limbs({
    root: [.133, .015], front: [[-.005, -.003], [-.004, .01], [.001, .026], [.0075, .036]], trail: [[.01, -.003], [.0125, .01], [.0125, .024], [.0075, .036]], droop: .6, sweep: .95, thickness: .009, stations: 5, chordPoints: 5, sink: 0,
    skin: () => ({ Head: 1 }), paint: (u, v) => mix(CROWN, BLACK, smoothstep(.3, .75, v + .2 * u)),
  });
  lion.eye({ at: [.0815, .0155], radius: .0088, rings: [[1, hex('#140d0a')], [.84, hex('#3a2417')], [.6, hex('#050404')]] });
  lion.whiskers(Array.from({ length: 9 }, (_, i) => { const row = i % 3, k = Math.floor(i / 3); return { s: .015 + .008 * k, theta: 1.45 + .24 * row, to: [.8, -.12 - .22 * row, .05 + .25 * k] as const, length: .038 + .008 * k, droop: .4 }; }), WHISKER, .0009);
  return lion.pinnipedBones({ arm: (side) => fore.lying(side, .035, 0), hand: (side) => fore.lying(side, .065, .11), hind: (side) => hind.lying(side, 0, .01) });
}
