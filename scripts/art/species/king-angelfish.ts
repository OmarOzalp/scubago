/**
 * King angelfish (Holacanthus passer): a deep, flat, blunt-headed disc, almost black, each scale of its flank rimmed with a glint of blue; one
 * bright white bar stands upright behind the pectoral. The dorsal and anal fins carry on the body's outline and sweep back to a point
 * above and below the clear yellow-orange tail, glowing orange toward their edges, which are rimmed electric blue. Yellow pectorals,
 * white pelvics, a sprinkle of blue dots on the nape and thin blue lines round the eye and the cheek.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, rays, scales, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const NIGHT = hex('#0d1130'), NAVY = hex('#1b2456'), GLINT = hex('#3f7fc4'), HEAD = hex('#161c40'), WHITE = hex('#f6fbff'), ELECTRIC = hex('#1f6bff'), SKY = hex('#58a8ff');
const EMBER = hex('#c8501a'), ORANGE = hex('#f07a1c'), TAIL = hex('#ffb30a'), GOLD = hex('#ffd32e'), BLACK = hex('#04050b');

const at = traced({ snout: [.222, .366], end: .879, tilt: 4, level: [.6, .318] });
const dorsal: XY[] = [[.345, .19], [.37, .167], [.4, .147], [.45, .121], [.5, .102], [.55, .089], [.6, .08], [.7, .074], [.77, .07], [.835, .064], [.812, .096], [.793, .132], [.78, .172], [.766, .208], [.752, .224]];
const anal: XY[] = [[.5, .497], [.55, .49], [.6, .483], [.65, .473], [.7, .458], [.76, .436], [.795, .418], [.816, .403], [.79, .386], [.772, .364], [.76, .335], [.754, .316]];
const bar = area(at([.497, .128], [.51, .124], [.522, .15], [.531, .19], [.544, .25], [.547, .31], [.546, .37], [.538, .414], [.526, .405], [.521, .36], [.514, .3], [.506, .23], [.496, .17]));
const rimAbove = stroke(at(...dorsal), .0075), rimBelow = stroke(at(...anal), .0075);
const glowAbove = stroke(at([.34, .185], [.4, .145], [.5, .1], [.6, .08], [.72, .078], [.8, .09], [.77, .19]), (t) => .012 + .045 * smoothstep(.55, .85, t));
const glowBelow = stroke(at([.57, .489], [.65, .473], [.73, .44], [.79, .405], [.755, .35]), (t) => .008 + .042 * smoothstep(.1, .7, t));
const nape = area(at([.302, .245], [.32, .205], [.345, .192], [.355, .215], [.345, .24], [.32, .252]));
const lines = [
  stroke(at([.262, .29], [.28, .299], [.3, .298], [.327, .298], [.338, .272], [.347, .25]), .0024), stroke(at([.281, .335], [.278, .315], [.285, .3]), .0025),
  stroke(at([.388, .31], [.4, .34], [.4, .365], [.388, .39], [.355, .422]), .0028), stroke(at([.33, .42], [.36, .43], [.392, .434]), .0022),
];
const gill = stroke(at([.394, .312], [.408, .345], [.406, .37], [.39, .397], [.365, .42]), (t) => .009 * Math.sin(Math.PI * t));
const mouth = stroke(at([.22, .367], [.235, .374], [.25, .384]), .0035), lip = area(at([.222, .35], [.24, .352], [.262, .382], [.25, .4], [.232, .395]));
const backAt = at.one([.75, .27])[0];

/** The whole side view, the fins' scaled roots with it. */
const flank = (x: number, y: number): RGB => {
  const body = smoothstep(.17, .3, x), rim = scales(x * 1.02, y, .021);
  let c = mix(HEAD, mix(NIGHT, NAVY, .45 * smoothstep(.2, -.25, y)), body);
  c = mix(c, GLINT, .62 * rim * body * (1 - .4 * smoothstep(.5, .8, x)));
  c = lay(c, EMBER, glowAbove(x, y), .03, .95); c = lay(c, EMBER, glowBelow(x, y), .03, .95);
  c = lay(c, ORANGE, rimAbove(x, y) + .012, .01, .8); c = lay(c, ORANGE, rimBelow(x, y) + .012, .01, .6);
  return lay(c, WHITE, bar(x, y));
};

export function buildKingAngelfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['king-angelfish'] as SharkRig, nose: .4,
    back: at([.222, .364], [.228, .342], [.245, .315], [.27, .277], [.3, .235], [.33, .2], [.36, .176], [.4, .154], [.45, .133], [.5, .12], [.55, .114], [.6, .116], [.65, .13], [.7, .163], [.735, .2], [.762, .23], [.78, .244], [.795, .264]),
    belly: at([.222, .366], [.228, .385], [.245, .41], [.27, .433], [.3, .455], [.35, .482], [.4, .496], [.45, .5], [.5, .496], [.55, .484], [.6, .462], [.65, .43], [.7, .385], [.735, .345], [.762, .317], [.78, .303], [.795, .284]),
    thick: [[0, .014], [.03, .036], [.08, .052], [.16, .064], [.28, .07], [.4, .066], [.52, .056], [.64, .042], [.76, .026], [.83, .014], [.885, .0008]],
    above: [[0, 2], [.12, 1.9], [.3, 1.35], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.5, 1.4], [1, 1.25]],
    paint: (x, y) => {
      let c = flank(x, y);
      const dots = scattered(x * 75, y * 75, 3, .5);
      c = lay(c, SKY, Math.min(nape(x, y), (.3 - dots.near) / 75), .0025);
      for (const line of lines) c = lay(c, ELECTRIC, line(x, y), .002);
      c = lay(c, hex('#9a4a1e'), gill(x, y), .003, .8);
      c = lay(c, hex('#2c3568'), lip(x, y), .006, .8);
      return lay(c, BLACK, mouth(x, y));
    },
  });
  fish.body();
  flushEdges(fish, { back: [.2, .85], belly: [.45, .85] });
  const fin = (rim: typeof rimAbove, count: number) => (t: number, v: number, x: number, y: number): RGB =>
    lay(mix(flank(x, y), BLACK, .35 * rays(t, count) * smoothstep(.45, .8, v)), ELECTRIC, rim(x, y), .002);
  fish.ridge({ from: at.one([.345, .19])[0], to: backAt, bone: 'Dorsal', cols: 30, edge: at(...dorsal), paint: fin(rimAbove, 34), sink: .02 });
  fish.ridge({ under: true, from: at.one([.5, .49])[0], to: backAt, cols: 24, edge: at(...anal), paint: fin(rimBelow, 28), sink: .02 });
  const tail = fish.tail({
    at: at.one([.772, .272])[0], half: .053, edge: at([.86, .355], [.866, .34], [.866, .3], [.87, .25], [.876, .2], [.872, .165], [.86, .147]),
    paint: (t, v) => mix(mix(hex('#c96a0c'), TAIL, smoothstep(0, .3, v)), GOLD, .55 * rays(t, 17) * smoothstep(.1, .5, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.42, .387]), base: [[0, -.035], [-.005, .03]], edge: [[.04, -.075], [.09, -.068], [.13, -.02], [.142, .05], [.135, .11], [.115, .145], [.08, .12]], out: .5, roll: .15,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    paint: (t, v) => mix(mix(NAVY, hex('#d99a1a'), smoothstep(.12, .4, v)), GOLD, .7 * rays(t, 14) * smoothstep(.2, .5, v)),
  });
  fish.pair({
    root: at.one([.415, .49]), base: [[-.015, 0], [.04, 0]], edge: [[.12, -.1], [.18, -.12], [.235, -.12], [.165, -.055], [.09, -.01]], out: .14, roll: -.15, cols: 8, rows: 4,
    paint: (t) => mix(mix(hex('#e4e83c'), hex('#f8faee'), smoothstep(.1, .55, t)), hex('#cfdcc4'), .5 * rays(t, 6)),
  });
  fish.eye({ at: at.one([.305, .318]), radius: .034, rings: [[1, hex('#0b1a4a')], [.84, hex('#3a2f16')], [.6, BLACK]] });
  return fish.rigBones({ tail, pectorals });
}
