/**
 * Longnose hawkfish (Oxycirrhites typus): a slim little percher, white, plaid all over with a tartan of scarlet lines: three along it and eight across it;
 * its snout drawn out into a long, sharp, straight beak, scarlet from the tip to the big eye. Each spine of its dorsal stands free at the tip and
 * ends in a tuft of white threads; the soft dorsal behind rises to a point, and the thick, bare lower rays of its pectorals prop it on its sea fan.
 * Traced from a photograph of its side.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, mottle, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const WHITE = hex('#fbfbfa'), MILK = hex('#e3e8ee'), SCARLET = hex('#e23a12'), BRICK = hex('#b02a10'), RUST = hex('#a2562a'), AMBER = hex('#e8952e'), CREAM = hex('#f4ecd8'), INK = hex('#0b1016');

const at = traced({ snout: [.055, .2215], end: .898, level: [.5, .212] });
const across = any(...([
  [[.332, .118], [.346, .14], [.36, .167], [.374, .2]], [[.41, .1], [.428, .13], [.438, .17], [.449, .208], [.461, .242], [.476, .278]], [[.505, .125], [.522, .15], [.533, .19], [.545, .232], [.561, .274]],
  [[.578, .12], [.583, .155], [.587, .195], [.597, .235], [.608, .268]], [[.622, .145], [.63, .18], [.638, .22], [.643, .254]], [[.671, .17], [.68, .21], [.684, .255]], [[.719, .18], [.723, .22], [.725, .258]], [[.765, .17], [.765, .22], [.768, .27]],
] as XY[][]).map((line) => stroke(at(...line), .0052)));
const along = any(...([
  [[.248, .186], [.275, .173], [.305, .16], [.35, .149], [.43, .1495], [.5, .1545], [.56, .163], [.62, .175], [.68, .187]], [[.25, .207], [.3, .194], [.35, .19], [.43, .191], [.5, .195], [.58, .199], [.65, .205], [.72, .21], [.785, .211]],
  [[.335, .232], [.37, .232], [.42, .237], [.5, .238], [.58, .237], [.65, .234], [.72, .232], [.785, .231]],
] as XY[][]).map((line) => stroke(at(...line), .0047)));
const beak = area(at([.05, .213], [.09, .209], [.13, .2035], [.17, .196], [.205, .19], [.206, .213], [.17, .2135], [.12, .2155], [.09, .2185], [.052, .219])), chin = stroke(at([.115, .2385], [.16, .249], [.2, .2585], [.255, .272]), .0024), ridge = stroke(at([.215, .171], [.24, .17], [.28, .155], [.33, .134]), .003);
const dabs = any(...([[.262, .238, .0055, 1.6], [.282, .24, .005, 1.4], [.318, .234, .0045, 1.8], [.343, .23, .006, 1.5], [.2, .243, .003, 2.6], [.33, .256, .0055, 1], [.352, .268, .0055, 1], [.3, .252, .0035, 1], [.268, .252, .0032, 1], [.283, .262, .0032, 1], [.245, .252, .003, 1.2], [.31, .27, .003, 1.2]] as const).map(([x, y, r, w]) => disc(...at.one([x, y]), r, w)));
const mouth = stroke(at([.052, .2235], [.085, .2235], [.12, .2255], [.15, .23]), .0018), gill = stroke(at([.292, .2], [.306, .222], [.303, .25], [.285, .27]), (t) => .0035 * Math.sin(Math.PI * t));

/** Its whole skin in the side view, body and the fins' roots: white and scarlet, small brown dashes in the white between. */
const plaid = (x: number, y: number, up = .5): RGB => {
  let c = mix(WHITE, MILK, .7 * smoothstep(.5, 1, up) + .25 * mottle(x * 20, y * 20, 2));
  const dash = scattered(x * 62, y * 88, 5, .5);
  c = lay(c, RUST, Math.min((.24 - dash.near) / 75, x - .27, .93 - x), .0014, .75 * smoothstep(.1, .3, up));
  const rough = .0016 * mottle(x * 130, y * 130, 4);
  c = lay(c, BRICK, Math.max(across(x, y), along(x, y)) + rough + .0008, .0013, .9);
  return lay(c, SCARLET, Math.max(across(x, y), along(x, y)) + rough - .0009, .0014);
};

export function buildLongnoseHawkfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['longnose-hawkfish'] as SharkRig, nose: .4, texels: [512, 160], rings: 42, round: 22, waist: [[0, .5], [.3, .45], [1, .5]],
    back: at([.055, .218], [.058, .2145], [.07, .2115], [.1, .2065], [.135, .2005], [.165, .194], [.19, .1855], [.21, .1735], [.225, .1685], [.245, .167], [.27, .1575], [.3, .1455], [.33, .1345], [.37, .129], [.425, .1295], [.48, .138], [.54, .1505], [.6, .1645], [.65, .1765], [.7, .187], [.735, .19], [.765, .1885], [.79, .189], [.81, .2]),
    belly: at([.055, .2245], [.059, .2295], [.075, .2345], [.105, .2385], [.14, .2445], [.175, .2525], [.21, .262], [.25, .2725], [.3, .2805], [.36, .285], [.43, .287], [.5, .286], [.55, .281], [.6, .2715], [.65, .2615], [.7, .2545], [.735, .2525], [.765, .2545], [.79, .2525], [.81, .241]),
    thick: [[0, .004], [.01, .0085], [.05, .0125], [.1, .018], [.15, .025], [.2, .034], [.27, .043], [.37, .049], [.5, .044], [.62, .033], [.74, .021], [.82, .013], [.86, .009], [.895, .0008]],
    above: [[0, 2.1], [.4, 2], [1, 1.8]], below: [[0, 2], [1, 1.9]],
    paint: (x, y, up, p) => {
      let c = plaid(x, y, up);
      c = lay(c, SCARLET, beak(x, y), .0018); c = lay(c, BRICK, beak(x, y) - .0035, .004, .45); c = lay(c, SCARLET, chin(x, y), .0015, .9); c = lay(c, SCARLET, Math.min(ridge(x, y), .005 - Math.abs(p.x)), .002, .85);
      c = lay(c, SCARLET, dabs(x, y), .0014); c = lay(c, hex('#b98ac0'), gill(x, y), .003, .6);
      return lay(c, hex('#7c2a18'), mouth(x, y), .0014, .8);
    },
  });
  fish.body();
  // The spiny dorsal: a deeply cut web, and over it the spines, banded scarlet and white, each with its tuft.
  const web = at([.322, .1], [.338, .082], [.36, .075], [.39, .078], [.42, .083], [.45, .092], [.48, .1], [.51, .109], [.538, .118], [.555, .134]);
  fish.ridge({ from: at.one([.322, .137])[0], to: at.one([.55, .152])[0], bone: 'Dorsal', cols: 18, rows: 3, edge: web, paint: (t, v, x, y) => lay(mix(plaid(x, y, .4), CREAM, .55), SCARLET, .1 - Math.abs(v - .78 + .06 * Math.sin(t * 40)), .05, .8) });
  const spines: [XY, XY][] = [[[.331, .13], [.312, .088]], [[.347, .127], [.326, .043]], [[.374, .126], [.37, .018]], [[.402, .126], [.408, .026]], [[.43, .128], [.443, .033]], [[.457, .132], [.471, .052]], [[.483, .137], [.499, .068]], [[.508, .142], [.525, .081]], [[.53, .147], [.55, .098]]];
  for (const [root, tip] of spines) {
    const [rx, ry] = at.one(root), [tx, ty] = at.one(tip), place = (x: number, y: number) => new Vector3(0, y, fish.z(x));
    const skin = (p: Vector3, v: number) => blendSkins(fish.skin(fish.sOf(p.z)), { Dorsal: 1 }, .85 * smoothstep(.15, .8, v));
    fish.sheet({ base: (t) => place(rx + .0055 * (t - .5) * 2, ry - .008), edge: (t) => place(tx + .0022 * (t - .5) * 2, ty), cols: 1, rows: 5, facing: new Vector3(1, 0, 0), skin, bend: (p, _t, v) => { p.z += .006 * Math.sin(Math.PI * v); }, paint: (_t, v) => lay(mix(SCARLET, BRICK, .4), WHITE, .13 - Math.abs(v - .52), .03, .9) });
    // (Three white threads, spread from the tip.)
    fish.sheet({ base: () => place(tx, ty - .004), edge: (t) => place(tx + .026 * t - .006, ty + .017 - .02 * t * t + .006 * Math.cos(t * Math.PI * 4)), cols: 4, rows: 1, facing: new Vector3(1, 0, 0), skin: (p) => skin(p, 1), paint: () => WHITE });
  }
  const spotted = (count: number) => (t: number, v: number, x: number, y: number): RGB => { const mark = scattered(x * 40, y * 50, 9, .6); return lay(mix(mix(CREAM, WHITE, .5), AMBER, .35 * rays(t, count, .2) + .4 * smoothstep(.86, 1, v)), mix(SCARLET, RUST, .7), (.3 - mark.near) / 45, .002, .9); };
  fish.ridge({ from: at.one([.545, .152])[0], to: at.one([.708, .188])[0], bone: 'Dorsal', cols: 22, edge: at([.55, .115], [.565, .09], [.582, .064], [.598, .046], [.615, .041], [.635, .057], [.656, .085], [.676, .118], [.695, .152], [.714, .184]), paint: (t, v, x, y) => mix(plaid(x, y, .4), spotted(13)(t, v, x, y), smoothstep(.1, .35, v)) });
  fish.ridge({ under: true, from: at.one([.545, .281])[0], to: at.one([.7, .2545])[0], cols: 20, edge: at([.556, .323], [.575, .328], [.598, .342], [.622, .355], [.645, .34], [.672, .337], [.7, .328], [.715, .305], [.717, .28], [.71, .26]), paint: (t, v) => mix(mix(CREAM, WHITE, .4), AMBER, .7 * rays(t, 10, .22) * smoothstep(0, .3, v)) });
  const tail = fish.tail({
    at: at.one([.777, .221])[0], half: .034, cols: 24, edge: at([.8, .279], [.83, .293], [.862, .306], [.894, .315], [.895, .295], [.888, .267], [.881, .24], [.88, .217], [.884, .194], [.895, .165], [.87, .158], [.835, .162], [.8, .174]),
    paint: (t, v, x, y) => mix(plaid(x, y, .5), spotted(15)(t, v, x, y), smoothstep(.02, .15, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.345, .255]), base: [[0, -.022], [0, .018]], edge: [[.028, -.052], [.055, -.085], [.09, -.098], [.12, -.09], [.145, -.1], [.17, -.104], [.183, -.078], [.18, -.04], [.15, -.012], [.09, .012]], out: .55, roll: .1, cols: 20,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(WHITE, CREAM, .6), mix(AMBER, SCARLET, .25), (.75 - .35 * t) * rays(t, 13, .28) * smoothstep(0, .2, v)),
  });
  fish.pair({ root: at.one([.375, .285]), base: [[-.014, 0], [.016, 0]], edge: [[.028, -.034], [.06, -.052], [.092, -.056], [.08, -.03], [.055, -.006]], out: .22, roll: -.2, cols: 8, rows: 3, paint: (t) => mix(WHITE, AMBER, .55 * rays(t, 5)) });
  fish.eye({ at: at.one([.2285, .2085]), radius: .0285, rings: [[1, SCARLET], [.9, hex('#f1e9ea')], [.68, hex('#e07a4a')], [.56, hex('#e9eef2')], [.46, INK]] });
  return fish.rigBones({ tail, pectorals });
}
