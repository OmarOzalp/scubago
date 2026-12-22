/**
 * Bumphead parrotfish (Bolbometopon muricatum): the giant of the parrotfish, a long, heavy, slate-green body behind a head like a battering ram:
 * the forehead bulges out over the face and drops almost straight to a bare white beak, its front rubbed pale pink. A small eye
 * high on the side, big scales with paler edges, low fins and a broad, square-cut tail with pointed corners. Traced from photographs
 * of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges, tiles } from './reef-disc-kit';

const GREEN = hex('#66a896'), SLATE = hex('#437a80'), PALE = hex('#a3c4b0'), BUMP = hex('#9dbf9c'), PINK = hex('#e6c6bd'), WHITE = hex('#fbfaf2'), DARK = hex('#234046'), FIN = hex('#3b6a72'), LEAF = hex('#7fc09c');

const at = traced({ snout: [.085, .284], end: .857, level: [.45, .24] });
const dorsal: XY[] = [[.262, .111], [.275, .088], [.31, .074], [.36, .071], [.42, .075], [.49, .088], [.55, .114], [.605, .15], [.655, .193], [.69, .22], [.683, .224]];
const anal: XY[] = [[.46, .377], [.5, .388], [.55, .387], [.6, .371], [.64, .351], [.675, .33], [.68, .312], [.665, .308]];
const bump = area(at([.09, .24], [.1, .17], [.115, .1], [.16, .07], [.22, .08], [.262, .11], [.252, .148], [.22, .172], [.185, .178], [.15, .19], [.125, .22]));
const plate = area(at([.06, .28], [.08, .2], [.1, .08], [.13, .08], [.128, .105], [.118, .14], [.116, .17], [.11, .205], [.102, .24], [.104, .27], [.085, .285]));
const beak = area(at([.07, .266], [.092, .268], [.112, .281], [.121, .293], [.113, .305], [.112, .318], [.094, .322], [.07, .31])), mouth = stroke(at([.08, .292], [.1, .293], [.122, .2965], [.14, .305]), .0032), seam = stroke(at([.083, .278], [.1, .28]), .0012);
const cheek = area(at([.1, .3], [.14, .25], [.2, .22], [.25, .235], [.27, .28], [.26, .34], [.2, .37], [.12, .345])), gill = stroke(at([.262, .19], [.283, .23], [.287, .275], [.275, .32], [.25, .355]), (t) => .005 * Math.sin(Math.PI * t));
const crease = stroke(at([.263, .108], [.255, .145], [.225, .168], [.198, .18]), (t) => .005 * (1 - .5 * t));

/** The whole side view, body and tail. */
const flank = (x: number, y: number): RGB => {
  const on = smoothstep(.23, .3, x), scale = tiles(x, y, .062);
  let c = mix(mix(GREEN, SLATE, smoothstep(.02, .17, y)), PALE, .6 * smoothstep(-.02, -.15, y));
  c = mix(c, mix(SLATE, PALE, scale.own), .22 * on);
  c = mix(c, PALE, .75 * (1 - smoothstep(.002, .0065, scale.inside)) * on); c = mix(c, DARK, .3 * smoothstep(.012, .006, scale.inside) * smoothstep(.003, .006, scale.inside) * on);
  return c;
};

export function buildBumpheadParrotfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['bumphead-parrotfish'] as SharkRig, nose: .4, texels: [512, 184], rings: 48, round: 26,
    back: at([.085, .282], [.0862, .25], [.0905, .222], [.097, .19], [.103, .16], [.11, .13], [.119, .108], [.134, .094], [.158, .088], [.19, .091], [.225, .101], [.255, .11], [.285, .106], [.32, .101], [.38, .1], [.45, .106], [.51, .12], [.57, .146], [.63, .183], [.675, .211], [.7, .217], [.725, .214], [.75, .223], [.772, .247]),
    belly: at([.085, .286], [.0875, .305], [.094, .322], [.107, .338], [.13, .35], [.17, .359], [.22, .364], [.28, .37], [.35, .378], [.42, .38], [.48, .376], [.54, .363], [.6, .341], [.65, .32], [.69, .311], [.725, .313], [.75, .304], [.772, .28]),
    thick: [[0, .044], [.02, .062], [.06, .076], [.12, .086], [.24, .098], [.4, .097], [.55, .08], [.68, .054], [.79, .032], [.86, .015], [.895, .001]],
    above: [[0, 2.5], [.15, 2.3], [.3, 2], [1, 1.75]], below: [[0, 2.5], [.15, 2.2], [1, 1.8]],
    paint: (x, y) => {
      let c = lay(flank(x, y), mix(PALE, PINK, .3 + .3 * mottle(x * 26, y * 26, 2)), cheek(x, y), .03, .8);
      c = lay(c, BUMP, bump(x, y), .014, .9); c = lay(c, PINK, plate(x, y), .012, .85);
      c = mix(c, DARK, .3 * smoothstep(.45, .7, mottle(x * 70, y * 70, 6)) * smoothstep(-.004, .01, plate(x, y)));
      c = lay(c, DARK, Math.max(gill(x, y), crease(x, y)), .004, .55);
      c = lay(c, WHITE, beak(x, y), .003); c = lay(c, hex('#c9c2ae'), seam(x, y), .001);
      return lay(c, DARK, mouth(x, y), .0025);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.8, 1], belly: [.8, 1] });
  const fin = (count: number) => (t: number, v: number): RGB => mix(mix(SLATE, FIN, smoothstep(0, .4, v)), v > .9 ? LEAF : DARK, .5 * rays(t, count) * smoothstep(.1, .4, v));
  fish.ridge({ from: at.one([.262, .112])[0], to: at.one([.677, .213])[0], bone: 'Dorsal', cols: 28, edge: at(...dorsal), paint: fin(24) });
  fish.ridge({ under: true, from: at.one([.46, .376])[0], to: at.one([.66, .316])[0], cols: 20, edge: at(...anal), paint: fin(14) });
  const tail = fish.tail({
    at: at.one([.715, .264])[0], half: .058, cols: 26, edge: at([.76, .343], [.792, .363], [.826, .376], [.838, .35], [.848, .31], [.852, .264], [.848, .218], [.838, .178], [.826, .152], [.792, .165], [.76, .186]),
    paint: (t, v, x, y) => mix(mix(flank(x, y), mix(FIN, LEAF, .45), smoothstep(.12, .45, v)), DARK, .5 * rays(t, 17) * smoothstep(.3, .55, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.29, .29]), base: [[0, -.03], [0, .032]], edge: [[.045, -.085], [.1, -.1], [.15, -.075], [.18, -.015], [.175, .045], [.125, .075], [.06, .065]], out: .55, roll: .15,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(SLATE, LEAF, .6 * smoothstep(.2, .9, v)), DARK, .55 * rays(t, 14) * smoothstep(.1, .4, v)),
  });
  fish.pair({ root: at.one([.33, .373]), base: [[-.025, 0], [.035, 0]], edge: [[.07, -.055], [.125, -.08], [.18, -.075], [.14, -.025], [.09, .002]], out: .18, roll: -.2, cols: 8, rows: 4, paint: (t) => mix(LEAF, SLATE, .6 * rays(t, 6)) });
  fish.eye({ at: at.one([.177, .196]), radius: .0205, rings: [[1, SLATE], [.86, hex('#d9d6b0')], [.5, hex('#06080a')]] });
  return fish.rigBones({ tail, pectorals });
}
