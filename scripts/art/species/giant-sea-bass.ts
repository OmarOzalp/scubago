/**
 * Giant sea bass (Stereolepis gigas): the giant of the Californian kelp, longer and cleaner-lined than a grouper: a sloping head with a big, downturned
 * mouth, a heavy chest and a tail stock that narrows well before a broad, square-cut tail. The spiny dorsal is low and folds nearly flat; behind
 * it the soft dorsal stands up in a tall point, with a matching anal fin. Charcoal grey, paler beneath, with rows of big, soft black
 * spots along its flanks and black fins. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, disc, lay, mottle, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { girth } from './open-kit';

const SLATE = hex('#3d4048'), GREY = hex('#6e737c'), PALE = hex('#b4b8bb'), BELLY = hex('#dfe0dc'), INK = hex('#121317'), FIN = hex('#24262c'), BROWN = hex('#574b4a');
const THICK = [[0, .024], [.02, .044], [.06, .063], [.12, .08], [.22, .097], [.34, .1], [.48, .09], [.6, .067], [.7, .041], [.78, .026], [.83, .017], [.87, .008], [.89, .0008]] as const, round = girth(THICK);

const at = traced({ snout: [.036, .315], end: .985, level: [.5, .275] });
const soft: XY[] = [[.578, .154], [.605, .141], [.635, .127], [.665, .115], [.69, .108], [.71, .1075], [.711, .13], [.712, .16], [.717, .19], [.726, .215], [.74, .234]];
const anal: XY[] = [[.603, .402], [.63, .421], [.66, .441], [.69, .457], [.712, .465], [.724, .463], [.727, .44], [.731, .41], [.74, .378], [.752, .35]];
const fan: XY[] = [[.852, .338], [.878, .359], [.91, .377], [.945, .388], [.98, .391], [.978, .362], [.971, .325], [.966, .285], [.964, .245], [.966, .205], [.97, .165], [.975, .13], [.978, .102], [.945, .12], [.915, .148], [.885, .184], [.855, .22]];
const mouth = stroke(at([.034, .3135], [.05, .306], [.07, .3085], [.09, .3165], [.108, .328], [.122, .343]), (t) => .0046 - .0018 * t);
const lower = stroke(at([.04, .324], [.06, .3215], [.082, .328], [.105, .342]), .0068), upper = stroke(at([.05, .2935], [.072, .2955], [.095, .3035], [.115, .318]), .0055);
const maxilla = stroke(at([.075, .287], [.105, .2935], [.128, .309], [.135, .33], [.126, .347]), (t) => .003 * Math.sin(Math.PI * Math.min(1, t + .1)));
const gill = stroke(at([.222, .2], [.257, .222], [.283, .25], [.291, .278], [.284, .312], [.262, .347], [.228, .38]), (t) => .0062 * Math.sin(Math.PI * Math.min(1, t + .1))), cheek = stroke(at([.196, .22], [.206, .255], [.207, .3], [.2, .335], [.175, .358]), (t) => .0035 * Math.sin(Math.PI * t));
const nostril = disc(...at.one([.092, .262]), .0042, 1.3);
const spots = any(...([[.33, .19, .011], [.392, .182, .012], [.455, .185, .013], [.52, .19, .012], [.578, .198, .011], [.355, .243, .013], [.418, .238, .014], [.482, .24, .0145], [.546, .243, .014], [.608, .247, .013], [.665, .255, .011], [.722, .266, .009], [.385, .298, .013], [.448, .3, .0145], [.512, .303, .014], [.575, .305, .013], [.635, .303, .0115], [.692, .302, .01], [.42, .35, .011], [.49, .354, .012], [.56, .354, .011]] as const).map(([x, y, r]) => disc(...at.one([x, y]), r, 1.08)));

const flank = (x: number, y: number, up = .5): RGB => {
  const cloud = mottle(x * 9, y * 9, 3, 4);
  let c = mix(mix(BELLY, PALE, smoothstep(.02, .24, up + .08 * cloud)), mix(GREY, SLATE, smoothstep(.55, .95, up + .1 * cloud)), smoothstep(.16, .5, up + .1 * cloud));
  c = mix(c, SLATE, .4 * smoothstep(.1, .6, cloud) * smoothstep(.1, .4, up) + .14 * scales(x, y, .013) * smoothstep(.25, .32, x));
  // The face browner and darker.
  return mix(c, mix(BROWN, SLATE, .45), .65 * smoothstep(.27, .1, x) * smoothstep(.12, .5, up));
};

export function buildGiantSeaBass() {
  const fish = fishContext({
    rig: SWIM_RIGS['giant-sea-bass'] as SharkRig, nose: .4, texels: [512, 176], rings: 38, round: 28, waist: [[0, .5], [.25, .45], [1, .5]],
    back: at([.036, .314], [.039, .303], [.047, .287], [.062, .269], [.085, .2495], [.115, .231], [.15, .214], [.19, .196], [.235, .175], [.28, .157], [.33, .146], [.39, .141], [.46, .142], [.53, .147], [.58, .154], [.63, .172], [.675, .198], [.715, .2215], [.755, .2355], [.79, .241], [.82, .245], [.85, .257], [.875, .275]),
    belly: at([.036, .3165], [.04, .3275], [.055, .3385], [.08, .3495], [.115, .3615], [.16, .3745], [.21, .3845], [.28, .3935], [.36, .398], [.45, .4], [.54, .4025], [.6, .4025], [.65, .393], [.7, .373], [.745, .3525], [.785, .3385], [.82, .3315], [.85, .3185], [.875, .3]),
    thick: THICK,
    above: [[0, 2.1], [.4, 2.1], [1, 1.8]], below: [[0, 2.1], [.4, 2.2], [1, 1.8]],
    paint: (x, y, up, p) => {
      let c = flank(x, round(x, y, up, p), up);
      c = lay(c, INK, spots(x + .006 * mottle(x * 21, y * 21, 8), y + .008 * mottle(x * 19, y * 19, 5)) + .0025 * mottle(x * 30, y * 30, 6), .006, .85);
      c = mix(c, FIN, .9 * smoothstep(.8, .865, x));
      c = lay(c, GREY, Math.max(upper(x, y), lower(x, y)), .006, .45);
      c = lay(c, INK, maxilla(x, y), .0025, .7); c = lay(c, INK, cheek(x, y), .003, .4); c = lay(c, INK, gill(x, y), .004, .85);
      return lay(lay(c, INK, nostril(x, y), .002, .8), INK, mouth(x, y), .0026);
    },
  });
  fish.body();
  const fin = (count: number) => (t: number, v: number): RGB => mix(mix(mix(GREY, FIN, smoothstep(-.05, .3, v)), INK, .55 * rays(t, count) * smoothstep(.05, .3, v)), GREY, .22 * (1 - rays(t, count)));
  const spine = Array.from({ length: 11 }, (_, i) => { const x = .326 + .021 * i, h = .032 * Math.sin(Math.PI * (.18 + .068 * i)); return [[x + .012, .143 - h + .0006 * i], [x + .0165, .143 - .45 * h + .0006 * i]] as XY[]; }).flat();
  fish.ridge({ from: at.one([.315, .15])[0], to: at.one([.56, .152])[0], bone: 'Dorsal', cols: 21, rows: 1, edge: at(...spine), paint: (t, v) => mix(mix(GREY, FIN, v), PALE, .5 * rays(t, 11, .2) * v) });
  fish.ridge({ from: at.one([.578, .155])[0], to: at.one([.732, .23])[0], bone: 'Dorsal', cols: 18, edge: at(...soft), paint: fin(11) });
  fish.ridge({ under: true, from: at.one([.603, .402])[0], to: at.one([.745, .352])[0], cols: 18, edge: at(...anal), paint: fin(9) });
  const tail = fish.tail({ at: at.one([.822, .288])[0], half: .041, cols: 32, edge: at(...fan), paint: fin(18), upperPivot: .035, lowerPivot: .035 });
  const pectorals = fish.pair({
    root: at.one([.308, .322]), base: [[0, -.03], [0, .026]], edge: [[.03, -.058], [.07, -.072], [.115, -.066], [.148, -.035], [.152, .005], [.122, .036], [.055, .044]], out: .55, roll: .15, cols: 14,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: fin(13),
  });
  fish.pair({ root: at.one([.325, .394]), base: [[-.025, 0], [.03, 0]], edge: [[.018, -.055], [.048, -.083], [.078, -.082], [.092, -.05], [.086, -.014]], out: .18, roll: -.2, cols: 10, paint: fin(6) });
  fish.eye({ at: at.one([.13, .2435]), radius: .0195, rings: [[1, hex('#23252b')], [.78, hex('#7b7460')], [.56, hex('#07080b')]] });
  return fish.rigBones({ tail, pectorals });
}
