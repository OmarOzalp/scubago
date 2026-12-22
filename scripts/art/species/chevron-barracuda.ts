/**
 * Chevron barracuda (Sphyraena qenie), the barracuda of the great turning schools: slimmer and straighter than its big cousin, a bright silver rod behind a
 * long, sharp head with a dark, jutting lower jaw and a very large eye. Down its flank run some eighteen dark bars, close and even as a ladder,
 * each bent at the middle so that they make a row of chevrons pointing forward; no blotches. The second dorsal and the anal stand opposite
 * each other far back, and the forked tail is dusky with a black hind edge.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, mottle, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const BACK = hex('#4e6467'), STEEL = hex('#9fb3b4'), SILVER = hex('#e3ebe8'), WHITE = hex('#fbfdfb'), BAR = hex('#263a40'), INK = hex('#10161a'), FIN = hex('#4a5759'), PALE = hex('#c8d2c6'), JAW = hex('#3c5254');

const at = traced({ snout: [.025, .167], end: 1.004, level: [.5, .1555] });
const second: XY[] = [[.612, .1055], [.632, .0995], [.655, .095], [.678, .0912], [.698, .089], [.69, .0985], [.692, .107], [.704, .1135]];
const anal: XY[] = [[.63, .2135], [.65, .2185], [.675, .2235], [.7, .2275], [.7245, .2285], [.714, .217], [.71, .207], [.714, .196]];
// The tail, from the lower lobe's tip by the stock to the upper's: its front edges, and its free edge.
const front: XY[] = [[1, .2445], [.972, .2275], [.942, .2085], [.913, .191], [.885, .1765], [.862, .167], [.85, .155], [.85, .133], [.863, .1185], [.89, .101], [.92, .0785], [.95, .0595], [.98, .0455], [1.004, .0405]];
const trail: XY[] = [[1, .2445], [.988, .2245], [.972, .2035], [.957, .1855], [.945, .1705], [.939, .16], [.94, .151], [.9405, .143], [.9385, .135], [.941, .1185], [.948, .1], [.961, .079], [.981, .0585], [1.004, .0405]];

/** Eighteen bars, the upper half of each leaning back up from the bend, the lower half back down. */
const bars = any(...Array.from({ length: 18 }, (_, i) => {
  const x = .357 + .0281 * i, t = i / 17, drop = 1 - .3 * t, top = .1115 + .008 * smoothstep(.6, 1, t);
  return stroke(at([x + .007, top], [x + .002, top + .012], [x - .001, top + .026 * drop], [x + .004, top + .042 * drop], [x + .0115, top + .06 * drop]), (s) => (.0084 - .0018 * t) * (1 - .62 * s ** 1.3) + .0004);
}));
const mouth = stroke(at([.028, .1665], [.045, .16], [.07, .1555], [.1, .1555], [.13, .1625], [.146, .172]), (t) => .0017 + .0007 * t);
const jaw = area(at([.027, .167], [.05, .1625], [.08, .1585], [.11, .1605], [.14, .17], [.15, .179], [.13, .184], [.1, .1815], [.06, .1765], [.036, .1715]));
const lip = stroke(at([.046, .153], [.075, .15], [.105, .1515], [.13, .158], [.147, .168]), .0012);
const gill = stroke(at([.243, .1185], [.259, .129], [.268, .1455], [.264, .164], [.252, .183], [.236, .2005]), (t) => .0042 * Math.sin(Math.PI * Math.min(1, t + .1)) + .0005), cheek = stroke(at([.205, .128], [.216, .15], [.21, .176], [.19, .196]), .0013);
const fang = (x: number, y: number, long: number) => area(at([x - .003, y], [x + .003, y], [x + .0004, y + long]), true);
const teeth = any(fang(.043, .1595, .0055), fang(.0515, .1575, .0055), fang(.0605, .1565, .005), fang(.0695, .156, .005), fang(.079, .1555, .0045));

const flank = (x: number, y: number, up: number): RGB => {
  let c = mix(mix(WHITE, SILVER, smoothstep(.1, .4, up)), mix(STEEL, BACK, smoothstep(.86, 1, up)), smoothstep(.72, .96, up));
  c = mix(c, STEEL, .3 * scales(x, y, .0085) * smoothstep(.27, .33, x) * smoothstep(.05, .3, up));
  const head = smoothstep(.27, .22, x);
  return mix(c, mix(BACK, STEEL, .4), .55 * head * smoothstep(.55, .85, up) + .18 * head * Math.max(0, mottle(x * 26, y * 26, 3)));
};

export function buildChevronBarracuda() {
  const fish = fishContext({
    rig: SWIM_RIGS['chevron-barracuda'] as SharkRig, nose: .44, texels: [512, 128], rings: 42, round: 24,
    back: at([.025, .1662], [.03, .1625], [.04, .1575], [.06, .1515], [.09, .1455], [.12, .1365], [.15, .1275], [.18, .124], [.22, .12], [.26, .1165], [.3, .1135], [.36, .1105], [.45, .1085], [.55, .1085], [.61, .1095], [.66, .1115], [.72, .1145], [.78, .118], [.83, .1195], [.86, .121], [.89, .13]),
    belly: at([.025, .1678], [.029, .1715], [.04, .1775], [.06, .185], [.09, .1935], [.13, .2025], [.17, .208], [.22, .212], [.28, .2145], [.35, .216], [.45, .2165], [.55, .215], [.62, .2105], [.67, .2035], [.72, .1935], [.77, .1825], [.82, .173], [.86, .1675], [.89, .158]),
    thick: [[0, .004], [.02, .0095], [.05, .016], [.09, .023], [.14, .031], [.2, .037], [.3, .041], [.45, .042], [.58, .038], [.68, .03], [.76, .021], [.82, .0135], [.86, .0075], [.89, .0008]],
    above: [[0, 2.2], [.2, 2.2], [.4, 2.1], [1, 2]], below: [[0, 2.2], [.2, 2.1], [1, 2]],
    paint: (x, y, up) => {
      let c = lay(flank(x, y, up), BAR, bars(x, y), .0018, .92 - .3 * smoothstep(.68, .45, up));
      c = lay(c, JAW, jaw(x, y), .003, .85); c = lay(c, JAW, lip(x, y), .0012, .8);
      c = lay(c, INK, gill(x, y), .0022, .85); c = lay(c, STEEL, cheek(x, y), .003, .7);
      return lay(lay(c, INK, mouth(x, y), .0011), WHITE, teeth(x, y), .0008);
    },
  });
  fish.body();
  const fin = (count: number) => (t: number, v: number): RGB => mix(mix(mix(PALE, FIN, smoothstep(.05, .45, v)), INK, .4 * rays(t, count) * smoothstep(.1, .4, v)), INK, .55 * smoothstep(.78, .98, v));
  fish.ridge({ from: at.one([.4, .11])[0], to: at.one([.465, .109])[0], bone: 'Dorsal', cols: 12, rows: 2, edge: at([.405, .1], [.418, .0885], [.426, .0905], [.434, .0915], [.443, .0965], [.453, .1], [.47, .1075]), paint: (t, v) => mix(mix(STEEL, FIN, .7 * v), INK, .5 * rays(t, 5)) });
  fish.ridge({ from: at.one([.608, .11])[0], to: at.one([.7, .114])[0], bone: 'Dorsal', cols: 14, rows: 4, edge: at(...second), paint: fin(11) });
  fish.ridge({ under: true, from: at.one([.622, .21])[0], to: at.one([.71, .195])[0], cols: 14, rows: 4, edge: at(...anal), paint: (t, v) => mix(fin(11)(t, v), PALE, .45 * (1 - t)) });
  const [hx, hy] = at.one([.85, .144]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .011, stations: 28, upperPivot: .045, lowerPivot: .045,
    paint: (u, x, y) => {
      const c = mix(mix(mix(SILVER, PALE, .5), FIN, smoothstep(.02, .085, x - hx)), INK, .45 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.6, 26) * smoothstep(.03, .09, x - hx));
      return lay(c, INK, u - .87, .07, .9);
    },
  });
  const pectorals = fish.pair({
    root: at.one([.281, .148]), base: [[0, -.011], [0, .012]], edge: [[.018, -.018], [.042, -.014], [.063, .002], [.07, .018], [.05, .022], [.024, .019]], out: .45, roll: .1, cols: 10, rows: 3,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(PALE, FIN, .55 * smoothstep(.1, .8, v)), INK, .3 * rays(t, 9)),
  });
  fish.pair({ root: at.one([.345, .213]), base: [[-.012, 0], [.012, 0]], edge: [[.026, -.02], [.046, -.028], [.056, -.018], [.054, -.005]], out: .2, roll: -.35, cols: 6, rows: 3, paint: (t) => mix(SILVER, STEEL, .5 * rays(t, 5)) });
  fish.eye({ at: at.one([.158, .1405]), radius: .0168, rings: [[1, hex('#27343a')], [.84, hex('#dde4d8')], [.62, hex('#05070a')]] });
  return fish.rigBones({ tail, pectorals });
}
