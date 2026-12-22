/**
 * Dogtooth tuna (Gymnosarda unicolor): the reef wall's own tuna, longer and slimmer than the open sea's. A long, pointed head with a big mouth that hangs a little open on
 * rows of stout conical teeth, and a large, pink-ringed eye; a smooth, scaleless body, steel blue above and pale silver on the flank, without a
 * stripe or a spot; and its lateral line, dark and wavy, dropping in a crooked curve behind the second dorsal. The fins are dark, the second
 * dorsal's and the anal's tips white; grey finlets, a thin crescent of a tail. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, lumps, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { finlets } from './tuna-kit';

const SLATE = hex('#26343f'), STEEL = hex('#52707f'), FLANK = hex('#9db4c1'), PALE = hex('#c9d8df'), WHITE = hex('#f4f8f9'), ROSE = hex('#d29c93'), INK = hex('#0e1418'), FIN = hex('#333d44'), OLIVE = hex('#6d6d57'), GUM = hex('#2c1519');

const at = traced({ snout: [.012, .168], end: .98, tilt: -1, level: [.5, .165] });
const dorsal: { front: XY[]; trail: XY[] } = { front: [[.516, .072], [.53, .052], [.55, .036], [.575, .024], [.608, .014]], trail: [[.582, .08], [.582, .062], [.586, .046], [.594, .031], [.608, .014]] };
const anal: { front: XY[]; trail: XY[] } = { front: [[.612, .238], [.628, .258], [.648, .275], [.672, .288], [.704, .298]], trail: [[.664, .224], [.664, .246], [.672, .264], [.685, .281], [.704, .298]] };
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.98, .32], [.958, .295], [.937, .262], [.917, .222], [.902, .187], [.888, .164], [.882, .15], [.885, .135], [.892, .113], [.902, .083], [.914, .052], [.93, .024], [.948, .006]];
const trail: XY[] = [[.982, .32], [.972, .285], [.96, .247], [.948, .211], [.938, .18], [.934, .155], [.935, .13], [.938, .1], [.942, .069], [.946, .037], [.95, .006]];
// The mouth, open on its teeth: the upper jaw's edge above, the lower's beneath, to a corner under the eye.
const gape = area(at([.006, .158], [.03, .1575], [.06, .1635], [.1, .1725], [.135, .1825], [.155, .1905], [.13, .1895], [.09, .1865], [.05, .184], [.006, .178]));
const lips = any(stroke(at([.012, .1555], [.03, .1565], [.06, .1625], [.1, .1715], [.135, .1815], [.156, .1905]), .0018), stroke(at([.156, .191], [.13, .1905], [.09, .1875], [.05, .185], [.008, .18]), .0016));
const maxilla = stroke(at([.05, .1555], [.09, .164], [.13, .175], [.156, .188], [.153, .199], [.14, .1965]), (t) => .0014 + .0012 * Math.sin(Math.PI * t));
const fang = (x: number, y: number, long: number) => area(at([x - .003, y], [x + .003, y], [x + .0006, y + long]), true);
const upper = (x: number) => .1565 + .27 * Math.max(0, x - .035), lower = (x: number) => .1838 + .06 * (x - .05);
const teeth = any(...[.02, .036, .052, .068, .084, .1, .115].map((x, i) => fang(x, upper(x), .0088 - .0007 * i)), ...[.027, .043, .059, .075, .091, .106].map((x, i) => fang(x, lower(x), -.0088 + .0007 * i)));
const gill = stroke(at([.252, .097], [.282, .125], [.293, .16], [.289, .205], [.268, .245], [.236, .264]), (t) => .0045 * Math.sin(Math.PI * Math.min(1, t + .1))), cheek = stroke(at([.243, .14], [.253, .175], [.245, .215], [.222, .243], [.186, .252]), (t) => .0026 * Math.sin(Math.PI * t));
const line = stroke(at([.3, .096], [.36, .088], [.44, .092], [.505, .097], [.535, .103], [.555, .119], [.585, .131], [.612, .1335], [.64, .144], [.67, .1495], [.7, .1585], [.735, .157], [.765, .1495], [.8, .1485], [.85, .1475]), (t) => .0012 + .0009 * smoothstep(.35, .5, t));
const sheenAt = stroke(at([.3, .118], [.4, .11], [.5, .113], [.6, .118], [.7, .127], [.8, .138], [.86, .145]), (t) => .013 * (1 - .6 * t)), nostril = disc(...at.one([.083, .139]), .0024, 2), socket = disc(...at.one([.1545, .142]), .035, 1.1), cord = at.one([.17, 0])[0];

export function buildDogtoothTuna() {
  const [stock] = at.one([.86, 0]), [gillAt] = at.one([.27, 0]);
  const fish = fishContext({
    rig: SWIM_RIGS['dogtooth-tuna'] as SharkRig, nose: .46, texels: [512, 160], rings: 42, round: 24, waist: [[0, .5], [.3, .48], [1, .5]],
    back: at([.012, .1645], [.0135, .1565], [.022, .149], [.035, .1435], [.06, .1335], [.09, .1205], [.12, .1055], [.15, .0915], [.18, .0805], [.22, .0695], [.26, .0615], [.3, .0565], [.35, .0535], [.4, .0525], [.45, .0535], [.5, .0565], [.55, .0635], [.6, .073], [.65, .0845], [.7, .098], [.75, .112], [.8, .126], [.84, .1355], [.87, .1405], [.89, .1435], [.92, .148]),
    belly: at([.012, .1715], [.0115, .179], [.02, .192], [.04, .2095], [.07, .2255], [.1, .2375], [.15, .254], [.2, .266], [.25, .2745], [.3, .2815], [.34, .285], [.39, .286], [.43, .2825], [.48, .276], [.53, .2675], [.58, .258], [.62, .249], [.66, .237], [.7, .222], [.74, .206], [.78, .189], [.82, .174], [.85, .1655], [.87, .162], [.89, .1595], [.92, .154]),
    thick: [[0, .01], [.02, .021], [.05, .033], [.1, .048], [.16, .06], [.25, .071], [.36, .074], [.48, .069], [.59, .057], [.69, .041], [.77, .027], [.83, .019], [.87, .017], [.9, .016], [.925, .007], [.935, .0008]],
    above: [[0, 2.1], [.4, 2.05], [.8, 1.8], [1, 1.7]], below: [[0, 2.1], [.4, 2.05], [.8, 1.8], [1, 1.7]],
    paint: (x, y, up) => {
      // Steel above, a pale gleam along the upper flank, silver beneath: plain, smooth skin.
      let c = mix(mix(WHITE, PALE, smoothstep(.05, .22, up)), FLANK, smoothstep(.2, .5, up));
      c = lay(c, WHITE, sheenAt(x, y), .012, .65 * smoothstep(gillAt, gillAt + .12, x));
      c = mix(c, mix(STEEL, SLATE, smoothstep(.76, .95, up)), smoothstep(.66, .8, up + .012 * lumps(x * 40, y * 40, 3)));
      c = mix(c, STEEL, .2 * smoothstep(.15, .6, lumps(x * 7, y * 30, 4)) * smoothstep(.12, .3, up));
      // A pink flush on the jaws and the edge of the gill cover.
      const flush = smoothstep(-.3, .7, lumps(x * 42, y * 60, 6));
      c = mix(c, ROSE, .2 * flush * smoothstep(gillAt + .06, gillAt - .06, x) * smoothstep(.42, .2, up));
      c = lay(c, STEEL, socket(x, y), .012, .35);
      c = lay(c, SLATE, line(x, y), .0012, .8);
      c = lay(c, STEEL, cheek(x, y), .003, .6); c = lay(c, WHITE, gill(x + .006, y), .003, .5); c = lay(c, SLATE, gill(x, y), .0022, .65);
      c = mix(c, FIN, .7 * smoothstep(stock - .04, stock + .02, x));
      c = lay(c, SLATE, x < cord ? maxilla(x, y) : -1, .0012, .7);
      c = lay(lay(c, INK, nostril(x, y), .0015), INK, lips(x, y), .0012);
      return lay(lay(c, GUM, gape(x, y), .0012), WHITE, teeth(x, y), .0009);
    },
  });
  fish.body();
  const sickle = (points: { front: XY[]; trail: XY[] }, bone?: string) => fish.blade({
    front: at(...points.front), trail: at(...points.trail), thickness: .009, bone, stations: 10, chordPoints: 5,
    paint: (u, v): RGB => mix(mix(mix(STEEL, FIN, smoothstep(.02, .3, v)), INK, .3 * rays(u, 6)), WHITE, smoothstep(.74, .84, v)),
  });
  sickle(dorsal, 'Dorsal'); sickle(anal);
  // The long spiny dorsal, all but folded away.
  fish.ridge({ from: at.one([.31, .06])[0], to: at.one([.505, .058])[0], cols: 16, rows: 1, edge: at([.318, .049], [.335, .042], [.36, .041], [.4, .043], [.45, .049], [.508, .057]), paint: (t) => mix(SLATE, STEEL, .7 * rays(t, 13)) });
  const places = (...xs: number[]) => xs.map((x) => at.one([x, 0])[0]);
  finlets(fish, { at: places(.628, .664, .699, .733, .765, .796, .825), long: .02, tall: .0135, colour: hex('#7d8c93'), edge: FIN });
  finlets(fish, { under: true, at: places(.7, .733, .765, .796, .826), long: .02, tall: .0135, colour: hex('#8b999f'), edge: FIN });
  const [hx, hy] = at.one([.885, .15]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .013, stations: 28, upperPivot: .05, lowerPivot: .05,
    paint: (u, x, y) => mix(mix(mix(hex('#22303c'), OLIVE, .9 * smoothstep(.02, .06, Math.abs(y - hy))), FIN, .75 * smoothstep(.55, 1, u) + .6 * smoothstep(.2, 0, u)), INK, .3 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.6, 24) * smoothstep(.03, .08, x - hx)),
  });
  const pectorals = fish.pair({
    root: at.one([.303, .152]), base: [[.014, -.018], [0, .015]], edge: [[.016, -.0195], [.032, -.029], [.052, -.034], [.08, -.031], [.12, -.02], [.168, -.006], [.12, .008], [.08, .018], [.04, .0225], [.012, .019]], out: .36, roll: .14, cols: 20, rows: 3, cup: .03, sink: .014,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(FIN, OLIVE, .5 * smoothstep(.2, .7, v) * smoothstep(.95, .4, t)), INK, .35 * rays(t, 13) * smoothstep(.1, .4, v)),
  });
  fish.pair({ root: at.one([.33, .276]), base: [[-.012, 0], [.024, 0]], edge: [[.024, -.024], [.046, -.036], [.056, -.026], [.06, -.01]], out: .18, roll: -.2, cols: 6, rows: 3, paint: (t, v) => mix(mix(PALE, FIN, .7 * smoothstep(.2, .8, v)), INK, .3 * rays(t, 5)) });
  fish.eye({ at: at.one([.1545, .142]), radius: .0255, rings: [[1, hex('#2b2a2b')], [.86, hex('#c9a794')], [.7, hex('#5d4038')], [.63, INK]] });
  return fish.rigBones({ tail, pectorals });
}
