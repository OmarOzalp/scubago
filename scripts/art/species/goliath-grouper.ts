/**
 * Goliath grouper (Epinephelus itajara): a barrel of a fish, as thick as it is deep in front, its broad flat head running down to a huge mouth whose
 * lower jaw juts past the upper; a very small eye set far forward; a low spiny dorsal, then a round lobe of soft fin, answered by a round
 * anal fin; round paddle pectorals and a big round fan of a tail on a thick stock. Tawny olive, crossed by broken dark bars and
 * peppered with fine black spots, closest on the head and the fins. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { girth } from './open-kit';

const TAN = hex('#c2b483'), GOLD = hex('#a08c50'), OLIVE = hex('#6f6640'), DARK = hex('#3b3725'), INK = hex('#14130e'), CREAM = hex('#ded6b2'), LIP = hex('#a0905c');
const THICK = [[0, .03], [.02, .052], [.06, .074], [.12, .094], [.22, .113], [.34, .118], [.48, .106], [.6, .083], [.7, .057], [.78, .037], [.84, .023], [.88, .011], [.905, .0008]] as const, round = girth(THICK);

const at = traced({ snout: [.045, .249], end: .975, level: [.5, .215] });
const soft: XY[] = [[.606, .068], [.628, .05], [.655, .037], [.69, .03], [.725, .033], [.76, .046], [.788, .067], [.808, .095], [.815, .124], [.806, .146]];
const anal: XY[] = [[.668, .354], [.69, .378], [.715, .399], [.745, .414], [.775, .412], [.802, .393], [.818, .36], [.817, .325], [.804, .3], [.785, .288]];
const fan: XY[] = [[.86, .318], [.888, .341], [.915, .352], [.94, .343], [.96, .312], [.972, .27], [.975, .222], [.97, .172], [.956, .128], [.934, .095], [.908, .083], [.882, .095], [.858, .12]];
const mouth = stroke(at([.043, .249], [.06, .2465], [.085, .253], [.112, .2665], [.138, .283], [.162, .302]), (t) => .0052 - .0022 * t);
const lower = stroke(at([.045, .263], [.065, .266], [.095, .277], [.125, .294], [.15, .312]), (t) => .0085 * (1 - .5 * t)), upper = stroke(at([.062, .233], [.085, .239], [.115, .253], [.142, .27]), (t) => .007 * (1 - .4 * t));
const fold = stroke(at([.088, .218], [.12, .228], [.155, .249], [.18, .276], [.187, .3], [.172, .312]), (t) => .0032 * Math.sin(Math.PI * Math.min(1, t + .15))), maxilla = area(at([.1, .232], [.14, .245], [.17, .268], [.182, .296], [.168, .305], [.14, .28], [.11, .262]));
const gill = stroke(at([.312, .158], [.34, .183], [.356, .212], [.352, .245], [.33, .28], [.292, .318], [.25, .345]), (t) => .0065 * Math.sin(Math.PI * Math.min(1, t + .1))), cheek = stroke(at([.262, .175], [.278, .21], [.27, .255], [.24, .29]), (t) => .0035 * Math.sin(Math.PI * t));

/** The whole skin, body and fins (`y` measured round the body): tan broken by dark bars, black spots over the light and light flecks in the dark. */
const flank = (x: number, y: number, up = .5): RGB => {
  const light = mix(mix(CREAM, TAN, smoothstep(0, .4, up)), GOLD, .6 * smoothstep(.5, 1, up));
  const bar = .62 * Math.sin((x - .02) * 38 + 2.2 * mottle(y * 7, x * 5, 9)) * smoothstep(.12, .3, x) + 1.9 * mottle(x * 17, y * 14, 2, 4) + .02 - .35 * smoothstep(.3, .05, up);
  let c = mix(mix(light, OLIVE, .55 * smoothstep(-.3, .3, mottle(x * 6, y * 6, 5)) + .3 * smoothstep(.3, .1, x)), DARK, .8 * smoothstep(-.02, .22, bar));
  const fleck = scattered(x * 34, y * 34, 12, 1);
  c = lay(c, TAN, (.2 * fleck.own + .06 - fleck.near) / 34, .002, .85 * smoothstep(.05, .3, bar) * smoothstep(.05, .25, up));
  const dot = scattered(x * 52, y * 52, 4, .9), head = smoothstep(.45, .2, x);
  return lay(c, INK, ((.12 + .1 * dot.own) * (.7 + .5 * head) - dot.near) / 52, .0013, .9);
};

export function buildGoliathGrouper() {
  const fish = fishContext({
    rig: SWIM_RIGS['goliath-grouper'] as SharkRig, nose: .4, texels: [512, 180], rings: 38, round: 28, waist: [[0, .55], [.25, .48], [1, .5]],
    back: at([.045, .247], [.05, .238], [.058, .224], [.07, .209], [.088, .194], [.115, .176], [.15, .1555], [.19, .1325], [.235, .1105], [.285, .0915], [.34, .078], [.4, .0705], [.46, .069], [.52, .071], [.58, .0755], [.63, .083], [.68, .0955], [.725, .1125], [.765, .1325], [.795, .1475], [.825, .1555], [.855, .165], [.88, .185]),
    belly: at([.045, .251], [.047, .265], [.056, .283], [.075, .301], [.105, .3185], [.145, .336], [.19, .349], [.24, .3565], [.3, .3595], [.37, .3605], [.44, .3595], [.51, .3575], [.58, .3555], [.63, .354], [.67, .3475], [.71, .328], [.745, .306], [.78, .288], [.81, .281], [.835, .2785], [.86, .27], [.88, .25]),
    thick: THICK,
    above: [[0, 2.3], [.25, 2.3], [.6, 2.1], [1, 1.8]], below: [[0, 2.1], [.4, 2.3], [1, 1.8]],
    paint: (x, y, up, p) => {
      let c = flank(x, round(x, y, up, p), up);
      c = lay(c, LIP, Math.max(upper(x, y), lower(x, y)), .006, .5); c = lay(c, GOLD, maxilla(x, y), .006, .35);
      c = lay(c, DARK, fold(x, y), .003, .85); c = lay(c, DARK, cheek(x, y), .004, .45); c = lay(c, INK, gill(x, y), .004, .7);
      return lay(c, INK, mouth(x, y), .003);
    },
  });
  fish.body();
  // The fins are the skin's own colour at their roots, dark at the rim, spotted black all over.
  const fin = (count: number) => (t: number, v: number, x: number, y: number): RGB => { const dot = scattered(x * 50, y * 50, 7, .8); return lay(mix(mix(mix(flank(x, y, .6), OLIVE, .45 + .3 * smoothstep(0, .5, v)), DARK, .4 * rays(t, count) + .4 * smoothstep(.75, 1, v)), TAN, .12), INK, (.17 + .08 * dot.own - dot.near) / 50, .0015, .9); };
  const spine = Array.from({ length: 11 }, (_, i) => { const x = .372 + .022 * i, h = .02 * Math.sin(Math.PI * (.22 + .055 * i)), y = .076 - .0045 * Math.sin(Math.PI * i / 14); return [[x + .015, y - h], [x + .0185, y - .3 * h]] as XY[]; }).flat();
  fish.ridge({ from: at.one([.37, .074])[0], to: at.one([.625, .08])[0], bone: 'Dorsal', cols: 21, rows: 1, edge: at(...spine), paint: (t, v) => mix(mix(OLIVE, DARK, .6 * v), TAN, .5 * rays(t, 11, .2)) });
  fish.ridge({ from: at.one([.606, .078])[0], to: at.one([.8, .15])[0], bone: 'Dorsal', cols: 22, edge: at(...soft), paint: fin(16) });
  fish.ridge({ under: true, from: at.one([.665, .35])[0], to: at.one([.78, .288])[0], cols: 20, edge: at(...anal), paint: fin(12) });
  const tail = fish.tail({ at: at.one([.826, .217])[0], half: .062, cols: 26, edge: at(...fan), paint: fin(18), upperPivot: .035, lowerPivot: .035 });
  const pectorals = fish.pair({
    root: at.one([.372, .278]), base: [[0, -.04], [0, .034]], edge: [[.035, -.08], [.085, -.1], [.135, -.088], [.17, -.045], [.176, .008], [.152, .05], [.105, .068], [.05, .062]], out: .55, roll: .18, cols: 16,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v, x, y) => fin(15)(t, v, x + .37, y),
  });
  fish.pair({ root: at.one([.385, .357]), base: [[-.025, 0], [.035, 0]], edge: [[.035, -.052], [.075, -.078], [.108, -.078], [.122, -.045], [.11, -.012]], out: .2, roll: -.25, cols: 10, paint: (t, v, x, y) => fin(6)(t, v, x + .4, y) });
  fish.eye({ at: at.one([.158, .184]), radius: .0175, rings: [[1, hex('#5a4a26')], [.8, hex('#a88f4c')], [.55, hex('#080a10')]] });
  return fish.rigBones({ tail, pectorals });
}
