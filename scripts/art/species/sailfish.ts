/**
 * Sailfish (Istiophorus platypterus): a long, slim, flat-sided spear of a fish behind a round bill, under a sail half as tall again as its body is
 * deep: steep in front, dipping, then rising to its peak well back, its edge ragged between the spines, deep violet-blue and dark with spots.
 * Two threads of pelvic fins trail below; the tail is a tall, thin crescent. Midnight blue above and silver below, the flank crossed by
 * a score of blue-violet bars of beaded spots. Traced from photographs of its side. The sail is drawn fully raised: its rig folds it.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, hex, mix, path, smoothstep, type RGB } from './kit';
import { any, disc, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const NAVY = hex('#10194a'), BLUE = hex('#24399a'), SILVER = hex('#c3d0e0'), WHITE = hex('#f7fafc'), VIOLET = hex('#4a4fe0'), GLOW = hex('#7fb4ff'), BILL = hex('#262c42'), FIN = hex('#1b2250'), INK = hex('#080a18');
const SAIL = hex('#1c2478'), SHEEN = hex('#3b52dc');

const at = traced({ snout: [.104, .305], end: .897, level: [.5, .32] });
const anal: XY[] = [[.594, .362], [.603, .378], [.614, .392], [.629, .402], [.627, .388], [.629, .374], [.64, .361]];
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.89, .447], [.868, .422], [.845, .393], [.82, .361], [.797, .334], [.777, .322], [.768, .312], [.777, .302], [.797, .291], [.82, .264], [.845, .232], [.87, .203], [.896, .177]];
const trail: XY[] = [[.892, .447], [.883, .418], [.869, .388], [.849, .356], [.827, .331], [.813, .3125], [.827, .295], [.849, .27], [.869, .238], [.886, .206], [.898, .177]];
const mouth = stroke(at([.212, .3135], [.23, .3165], [.255, .323], [.284, .3345]), .0017), gill = stroke(at([.338, .287], [.353, .305], [.358, .324], [.352, .343], [.335, .3535]), (t) => .0032 * Math.sin(Math.PI * Math.min(1, t + .08))), cheek = stroke(at([.31, .305], [.32, .32], [.316, .338], [.303, .346]), .0014);
// The bars: beads of light in rows down the flank, small near the tail.
const beads = any(...Array.from({ length: 17 }, (_, i) => { const x = .372 + .0218 * i, top = .279 + .02 * i / 16, low = .352 - .014 * (i / 16) ** 2; return Array.from({ length: 6 }, (_u, j) => disc(...at.one([x + .003 * Math.sin(j * 1.7 + i), top + (low - top) * j / 5]), .0062 * (1 - .035 * i) * (1 - .06 * j), .72)); }).flat());
const bars = any(...Array.from({ length: 17 }, (_, i) => { const x = .372 + .0218 * i; return stroke(at([x, .276 + .022 * i / 16], [x + .002, .315], [x, .354 - .016 * (i / 16) ** 2]), .0042 * (1 - .035 * i)); }));

export function buildSailfish() {
  const rig = SWIM_RIGS.sailfish as SharkRig;
  const fish = fishContext({
    rig, nose: .5, texels: [512, 136], rings: 46, round: 20,
    back: at([.104, .3045], [.13, .3035], [.17, .3025], [.21, .3015], [.245, .3], [.27, .2975], [.29, .293], [.31, .285], [.33, .275], [.348, .2685], [.37, .2655], [.4, .266], [.435, .271], [.475, .278], [.52, .2845], [.57, .2885], [.62, .291], [.66, .2925], [.7, .296], [.73, .3], [.755, .304], [.78, .307], [.8, .309]),
    belly: at([.104, .3055], [.13, .3075], [.17, .3095], [.205, .3115], [.216, .3145], [.224, .3205], [.245, .327], [.27, .3335], [.3, .3425], [.33, .3505], [.36, .3565], [.4, .3615], [.45, .3655], [.5, .3665], [.55, .3655], [.6, .3625], [.65, .355], [.7, .3435], [.73, .335], [.755, .326], [.78, .319], [.8, .316]),
    thick: [[0, .0008], [.03, .0022], [.09, .0036], [.14, .0055], [.18, .011], [.23, .02], [.29, .029], [.37, .0345], [.48, .0345], [.58, .03], [.68, .022], [.76, .016], [.82, .011], [.86, .004], [.878, .0008]],
    above: [[0, 2], [.3, 2], [1, 2]], below: [[0, 2], [.3, 2.1], [1, 2]],
    paint: (x, y, up) => {
      let c = mix(mix(WHITE, SILVER, smoothstep(.05, .4, up)), mix(BLUE, NAVY, smoothstep(.62, .85, up)), smoothstep(.44, .66, up));
      c = lay(c, VIOLET, bars(x, y), .003, .72 * smoothstep(.02, .3, up)); c = lay(c, GLOW, beads(x, y), .002, .4 + .5 * smoothstep(.45, .7, up));
      // The bill is dark, the lower jaw silver.
      const bill = smoothstep(.205, .15, x) * smoothstep(-.35, .5, up - .2) + smoothstep(.24, .15, x) * smoothstep(.45, .7, up);
      c = mix(c, BILL, Math.min(1, bill));
      c = lay(c, NAVY, gill(x, y), .002, .75); c = lay(c, mix(SILVER, BLUE, .5), cheek(x, y), .002, .6);
      return lay(c, INK, mouth(x, y), .0014, .9);
    },
  });
  fish.body();
  // The sail: its spines lean farther back toward the tail; between their tips the edge is nicked.
  const line = path(at([.341, .175], [.352, .163], [.37, .16], [.395, .167], [.42, .172], [.45, .166], [.485, .149], [.525, .131], [.565, .121], [.605, .119], [.64, .126], [.665, .142], [.678, .168], [.682, .2], [.679, .235], [.668, .272], [.662, .2885]).map(([x, y]) => [0, y, fish.z(x)] as const));
  const middle = new Vector3(0, .03, fish.z(at.one([.5, .3])[0])), from = at.one([.338, .27])[0], to = at.one([.665, .293])[0], SPINES = 22, low = fish.back(to) - .004;
  fish.sheet({
    base: (t) => { const s = from + (to - from) * t; return new Vector3(0, fish.back(s) - .01, fish.z(s)); },
    edge: (t) => { const f = (t * SPINES) % 1, p = line(t); return p.lerp(middle, .045 * Math.sin(Math.PI * Math.min(1, f * 1.001)) * smoothstep(0, .06, t) * smoothstep(1, .9, t)); },
    cols: SPINES * 2, rows: 5, facing: new Vector3(1, 0, 0),
    paint: (t, v, p) => {
      const c = mix(mix(SAIL, SHEEN, .75 * smoothstep(.1, .5, v) * smoothstep(1, .6, v)), INK, .5 * rays(t, SPINES, .16)), spot = Math.sin(t * SPINES * Math.PI * 2 - Math.PI / 2) * Math.sin(v * 26 + 3 * Math.sin(t * 20));
      return mix(mix(c, INK, .75 * smoothstep(.35, .75, spot) * smoothstep(.08, .2, v)), NAVY, .5 * smoothstep(.02, .0, p.y - .05) * smoothstep(.25, .05, v));
    },
    // (The rig folds the sail by flattening its bone: each point follows it by just as much as lays it down on the back beneath it.)
    skin: (p) => { const s = fish.sOf(p.z), high = p.y - fish.back(s) - .006; return blendSkins(fish.skin(s), { Dorsal: 1 }, high <= 0 ? 0 : clamp(high / ((1 - rig.sail!.folded) * Math.max(.001, p.y - low)))); },
  });
  const dark = (count: number) => (t: number): RGB => mix(FIN, INK, .4 * rays(t, count));
  fish.ridge({ from: at.one([.703, .296])[0], to: at.one([.731, .3])[0], cols: 8, rows: 1, edge: at([.706, .29], [.713, .284], [.722, .287], [.731, .292], [.744, .295]), paint: dark(6) });
  fish.ridge({ under: true, from: at.one([.594, .362])[0], to: at.one([.64, .358])[0], cols: 12, rows: 3, edge: at(...anal), paint: dark(9) });
  fish.ridge({ under: true, from: at.one([.703, .342])[0], to: at.one([.73, .335])[0], cols: 8, rows: 1, edge: at([.706, .3465], [.714, .3535], [.723, .3505], [.732, .345], [.744, .34]), paint: dark(6) });
  const [hx] = at.one([.77, .312]);
  const tail = fish.forked({ front: at(...front), trail: at(...trail), thickness: .013, stations: 28, upperPivot: .04, lowerPivot: .04, paint: (u, x) => mix(mix(BLUE, FIN, smoothstep(0, .05, x - hx)), INK, .5 * smoothstep(.5, 1, u)) });
  const pectorals = fish.pair({
    root: at.one([.363, .343]), base: [[0, -.011], [.004, .009]], edge: [[.026, -.022], [.06, -.03], [.095, -.034], [.122, -.03], [.104, -.02], [.07, -.004], [.034, .01]], out: .62, roll: .1, cols: 12, rows: 3, cup: .03,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t) => mix(FIN, BLUE, .35 * rays(t, 9)),
  });
  // The pelvic threads.
  fish.pair({ root: at.one([.382, .3585]), base: [[-.004, 0], [.035, -.034], [.085, -.076], [.14, -.112], [.18, -.133]], edge: [[.009, .003], [.043, -.026], [.092, -.067], [.145, -.105], [.181, -.132]], out: .1, roll: -.12, cols: 12, rows: 1, paint: () => FIN });
  fish.eye({ at: at.one([.2875, .3165]), radius: .0138, rings: [[1, hex('#2b3560')], [.88, hex('#c9d2dc')], [.56, INK]] });
  return fish.rigBones({ tail, pectorals, dorsal: new Vector3(0, low, fish.z(rig.dorsalAt)) });
}
