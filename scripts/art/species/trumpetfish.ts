/**
 * Trumpetfish (Aulostomus chinensis): a stiff, straight rod of a fish. A quarter of it is a long, flat-sided snout, flaring a little at the end to a tiny,
 * upturned mouth with a barbel under the chin; the eye sits far back at its root. The dorsal and anal fins stand opposite each other close to
 * the tail, like the feathers of an arrow, before a thin tail stock and a small fan of a tail. Brown with fine pale lines from end to end, a black
 * stretch with white dots by the tail, and the tail yellow with a black spot. Traced from a photograph of its side, the depth from adults.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, lumps, rays, stroke, type XY } from './draw';
import { fishContext } from './fish';

const BROWN = hex('#8f5f43'), RUST = hex('#a8714c'), ROSE = hex('#cf9c7c'), PALE = hex('#ecd3b8'), LINE = hex('#f7e6cf'), WHITE = hex('#ffffff'), BLACK = hex('#17110f'), YELLOW = hex('#f2cf2a'), LEMON = hex('#fbe97a');

const lines = any(
  stroke([[.27, .0235], [.4, .0265], [.6, .0265], [.72, .023], [.8, .013], [.84, .0065]], .0016), stroke([[.262, .0085], [.4, .0095], [.6, .0095], [.75, .0075], [.86, .003], [.93, .001]], .0018),
  stroke([[.272, -.007], [.4, -.0085], [.6, -.0085], [.75, -.007], [.85, -.004]], .0016), stroke([[.285, -.0225], [.4, -.0255], [.6, -.0255], [.72, -.0225], [.8, -.0145]], .0018),
);
const pearls = any(...([[.625, .0095], [.68, .0085], [.728, .0077], [.765, .0066], [.803, .0052], [.838, .004], [.655, -.0085], [.71, -.0077], [.757, -.0068], [.8, -.0057], [.838, -.005], [.7, .0235], [.75, .0195], [.79, .0145]] as const).map(([x, y]) => disc(x, y, .0032, 1.35)));
const rings = any(...[.863, .892, .921].map((x) => stroke([[x, .016], [x + .001, 0], [x, -.016]], .0024)));
const mouth = stroke([[.009, .021], [.0165, .013], [.0215, .003], [.0225, -.006], [.0195, -.0125]], (t) => .0021 - .001 * t), cheek = stroke([[.268, .018], [.279, .004], [.28, -.014], [.27, -.03]], (t) => .0018 * Math.sin(Math.PI * t)), gill = stroke([[.3, .022], [.314, .005], [.314, -.016], [.3, -.034]], (t) => .003 * Math.sin(Math.PI * t));
const streak = area([[.16, .0165], [.19, .0165], [.22, .012], [.262, .0105], [.3, .014], [.3, .02], [.26, .02], [.21, .0215], [.17, .021]]);

const flank = (x: number, y: number, up = .5): RGB => {
  let c = mix(mix(PALE, ROSE, smoothstep(0, .3, up)), mix(RUST, BROWN, smoothstep(.55, .95, up)), smoothstep(.2, .55, up));
  // The snout is paler, with a few faint upright bars.
  c = mix(c, mix(ROSE, PALE, .5 * smoothstep(.7, .2, up)), .55 * smoothstep(.25, .12, x));
  c = mix(c, BROWN, .62 * smoothstep(.2, .7, lumps(x * 26, 2, 3)) * smoothstep(.25, .16, x) * smoothstep(.015, .04, x) * smoothstep(.1, .5, up));
  c = lay(c, PALE, stroke([[.118, .03], [.121, 0], [.119, -.03]], .0016)(x, y), .0015, .75); c = lay(c, PALE, stroke([[.152, .03], [.156, 0], [.153, -.03]], .0018)(x, y), .0015, .75);
  c = lay(c, BLACK, Math.min(x - .775, .945 - x) + .004 * lumps(y * 90, x * 40, 1), .013, .93);
  return c;
};

export function buildTrumpetfish() {
  const fish = fishContext({
    rig: SWIM_RIGS.trumpetfish as SharkRig, nose: .4, texels: [512, 112], rings: 44, round: 20,
    back: [[0, -.0035], [.0025, .0045], [.006, .012], [.0105, .0185], [.02, .0212], [.034, .0198], [.055, .0176], [.08, .0168], [.11, .0176], [.145, .02], [.18, .0252], [.212, .0305], [.245, .034], [.3, .0365], [.4, .0385], [.55, .039], [.66, .0375], [.73, .034], [.78, .0275], [.815, .02], [.845, .0158], [.89, .0142], [.93, .0145], [.955, .011]],
    belly: [[0, -.0055], [.003, -.0125], [.009, -.0185], [.02, -.0205], [.036, -.0195], [.06, -.018], [.09, -.0182], [.14, -.021], [.18, -.0262], [.215, -.0332], [.245, -.0368], [.3, -.0372], [.4, -.039], [.55, -.039], [.66, -.037], [.73, -.0332], [.78, -.0265], [.815, -.0188], [.845, -.0148], [.89, -.0135], [.93, -.0138], [.955, -.0105]],
    thick: [[0, .0035], [.01, .0085], [.04, .0098], [.12, .0128], [.18, .0175], [.235, .022], [.32, .0262], [.55, .0272], [.68, .0245], [.77, .0165], [.83, .011], [.92, .0085], [.965, .0008]],
    above: [[0, 2.5], [.2, 2.3], [.4, 2.1], [1, 2]], below: [[0, 2.5], [.2, 2.3], [.4, 2.1], [1, 2]],
    paint: (x, y, up) => {
      let c = flank(x, y, up);
      c = lay(c, LINE, lines(x, y), .0013, .85); c = lay(c, BROWN, streak(x, y), .003, .8);
      c = lay(c, WHITE, pearls(x, y), .0013); c = lay(c, mix(WHITE, YELLOW, .15), rings(x, y), .0014, .95);
      c = lay(c, BROWN, cheek(x, y), .0015, .6); c = lay(c, BROWN, gill(x, y), .002, .7);
      c = mix(c, YELLOW, smoothstep(.94, .955, x));
      return lay(c, BLACK, mouth(x, y), .0012, .85);
    },
  });
  fish.body();
  // The feathers of the arrow: clear brown rays, a black patch at the front of each root.
  const vane = (count: number) => (t: number, v: number): RGB => mix(mix(mix(ROSE, RUST, .5 + .3 * v), BROWN, .75 * (1 - rays(t, count, .3))), BLACK, .9 * smoothstep(.3, .16, Math.hypot((t - .2) * 1.2, (v - .28) * .8)));
  fish.ridge({ from: .754, to: .838, ripple: true, cols: 22, rows: 3, sink: .006, edge: [[.768, .061], [.78, .08], [.794, .093], [.808, .09], [.825, .084], [.842, .074], [.858, .06], [.869, .044], [.866, .028]], paint: vane(20) });
  fish.ridge({ under: true, ripple: true, from: .75, to: .836, cols: 22, rows: 3, sink: .006, edge: [[.763, -.055], [.776, -.074], [.791, -.087], [.806, -.084], [.824, -.077], [.841, -.067], [.856, -.053], [.866, -.038], [.862, -.026]], paint: vane(19) });
  // Low free spines lie along the back.
  const nibs: XY[] = Array.from({ length: 9 }, (_, i) => { const x = .4 + .036 * i; return [[x + .012, fish.back(x) + .0125], [x + .0155, fish.back(x) - .001], [x + .03, fish.back(x) - .001]] as XY[]; }).flat();
  fish.ridge({ from: .395, to: .73, cols: 54, rows: 1, sink: .004, edge: nibs, paint: () => ROSE });
  const spots = any(disc(.962, .018, .0085, 1.2), disc(.96, -.0185, .0065, 1.2));
  const tail = fish.tail({
    at: .925, half: .0135, cols: 18, rows: 4, edge: [[.95, -.025], [.965, -.036], [.982, -.04], [.991, -.03], [.996, -.014], [1, .001], [.997, .016], [.992, .031], [.982, .041], [.965, .038], [.95, .026]], upperPivot: .012, lowerPivot: .012,
    paint: (t, v, x, y) => lay(mix(mix(YELLOW, LEMON, smoothstep(.45, 1, v)), hex('#c79a12'), .4 * rays(t, 13) * smoothstep(.1, .4, v)), BLACK, spots(x, y), .002),
  });
  const pectorals = fish.pair({
    root: [.325, -.012], base: [[0, -.009], [0, .009]], edge: [[.014, -.022], [.03, -.025], [.044, -.014], [.047, .002], [.04, .016], [.02, .017]], out: .65, roll: .1, cols: 10, rows: 3,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t) => mix(ROSE, PALE, .7 * rays(t, 9)),
  });
  fish.pair({ root: [.575, -.036], base: [[-.007, 0], [.009, 0]], edge: [[.014, -.022], [.026, -.029], [.034, -.022], [.032, -.006]], out: .25, roll: -.2, cols: 6, rows: 2, paint: (t) => mix(ROSE, PALE, .7 * rays(t, 5)) });
  // The barbel under its chin.
  fish.stalk({ points: [new Vector3(0, -.012, fish.z(.01)), new Vector3(0, -.024, fish.z(.004)), new Vector3(0, -.031, fish.z(.003))], radius: (t) => .0026 * (1 - .75 * t), sides: 5, stations: 3, texels: [4, 8], paint: () => ROSE, skin: { Head: 1 } });
  fish.eye({ at: [.232, .0085], radius: .0162, rings: [[1, hex('#5e3c2a')], [.84, hex('#dcc08a')], [.54, hex('#120b08')]] });
  return fish.rigBones({ tail, pectorals });
}
