/**
 * Queen angelfish (Holacanthus ciliaris): blue-green, every scale rimmed with yellow, under an orange-washed back; a yellow face with electric-
 * blue lips, a blue-lidded orange eye and blue strokes along the gill cover; and on the nape its crown, a black spot freckled and
 * ringed with bright blue. The dorsal and anal fins sweep back to long points past the yellow tail, edged electric blue. The yellow
 * pectorals spring from a dark blue spot; the pelvics are yellow. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, rays, scales, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const TEAL = hex('#1d93b4'), BLUE = hex('#1a63bd'), RIM = hex('#ffe04e'), ORANGE = hex('#f08a26'), OLIVE = hex('#93a02c'), FACE = hex('#cfcb1a'), ELECTRIC = hex('#1f8bff'), SKY = hex('#35b4ff'), ROYAL = hex('#1a35c8');
const YELLOW = hex('#ffd60c'), GOLD = hex('#f2ae0a'), INK = hex('#0a0f3a'), BLACK = hex('#05060e');

const at = traced({ snout: [.135, .462], end: .922, tilt: 2.5, level: [.55, .385] });
const dorsal: XY[] = [[.32, .256], [.36, .231], [.42, .208], [.5, .187], [.6, .17], [.7, .159], [.8, .151], [.86, .15], [.91, .157], [.957, .172], [.9, .177], [.855, .184], [.825, .2], [.807, .222], [.798, .25], [.796, .28], [.787, .307]];
const anal: XY[] = [[.56, .6], [.62, .594], [.7, .576], [.77, .55], [.83, .52], [.88, .492], [.918, .474], [.875, .479], [.84, .478], [.816, .466], [.804, .444], [.799, .405]];
const rimAbove = any(stroke(at(...dorsal.slice(0, 10)), .0048), stroke(at(...dorsal.slice(9)), (t) => .0045 + .006 * Math.sin(Math.PI * t)));
const rimBelow = any(stroke(at(...anal.slice(0, 7)), .0048), stroke(at(...anal.slice(6)), (t) => .0045 + .006 * Math.sin(Math.PI * t)));
const royalAbove = stroke(at([.83, .195], [.805, .22], [.79, .25], [.785, .29]), .02), royalBelow = stroke(at([.86, .482], [.815, .472], [.795, .44], [.79, .41]), .02);
const wash = stroke(at([.3, .27], [.36, .235], [.42, .212], [.52, .185], [.65, .167], [.8, .155], [.9, .16]), .012);
const crownRing = area(at([.258, .327], [.272, .29], [.295, .25], [.33, .268], [.343, .29], [.334, .314], [.3, .331])), crown = area(at([.27, .305], [.285, .27], [.306, .272], [.317, .29], [.31, .306], [.288, .314]));
const face = area(at([.17, .43], [.2, .39], [.24, .375], [.29, .378], [.335, .39], [.345, .42], [.345, .455], [.325, .495], [.29, .518], [.24, .505], [.2, .478]));
const lips = any(area(at([.128, .465], [.14, .43], [.164, .426], [.173, .447], [.163, .463])), area(at([.15, .488], [.172, .478], [.19, .475], [.202, .505], [.19, .52], [.16, .51])));
const mouth = stroke(at([.133, .468], [.15, .474], [.169, .477]), .0045);
const gill = area(at([.32, .411], [.343, .392], [.357, .41], [.362, .432], [.373, .452], [.36, .477], [.336, .503], [.31, .52], [.333, .488], [.349, .457], [.341, .432]));
const gillEdge = stroke(at([.347, .392], [.36, .41], [.366, .432], [.377, .452], [.364, .479], [.34, .505], [.31, .524]), .0032);
const dashes = stroke(at([.305, .425], [.303, .455], [.297, .48], [.289, .507]), .0035), spine = stroke(at([.275, .523], [.3, .521], [.336, .526]), (t) => .0065 * (1 - .5 * t)), chin = stroke(at([.21, .526], [.25, .532], [.28, .53]), .0024);
const shoulder = area(at([.383, .41], [.395, .432], [.416, .438], [.402, .46], [.383, .478], [.386, .45])), armpit = disc(...at.one([.378, .5]), .042), lid = disc(...at.one([.254, .392]), .039);

/** The whole side view, the fins' scaled roots with it. */
const flank = (x: number, y: number): RGB => {
  const body = smoothstep(.22, .34, x);
  let c = mix(TEAL, BLUE, smoothstep(-.06, -.23, y));
  c = mix(c, OLIVE, .75 * smoothstep(-.12, .2, y) * smoothstep(.3, .6, x) * (1 - .6 * smoothstep(.8, .95, x)));
  c = lay(c, mix(ORANGE, OLIVE, .7 * smoothstep(.45, .85, x)), wash(x, y), .055, .95);
  return mix(c, RIM, .85 * smoothstep(.1, .75, scales(x, y, .0235)) * body * smoothstep(-.24, -.12, y) * (1 - .8 * smoothstep(.78, .87, x)));
};

export function buildQueenAngelfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['queen-angelfish'] as SharkRig, nose: .4, texels: [512, 168],
    back: at([.135, .459], [.14, .443], [.155, .43], [.17, .425], [.19, .4], [.22, .36], [.25, .32], [.28, .287], [.31, .264], [.36, .242], [.42, .224], [.5, .21], [.57, .211], [.64, .226], [.7, .256], [.75, .292], [.785, .31], [.805, .323], [.82, .345]),
    belly: at([.135, .463], [.14, .482], [.155, .495], [.17, .503], [.195, .515], [.22, .536], [.26, .561], [.3, .582], [.35, .601], [.42, .608], [.5, .602], [.57, .583], [.64, .55], [.7, .505], [.75, .452], [.785, .41], [.805, .392], [.82, .368]),
    thick: [[0, .016], [.03, .034], [.08, .05], [.16, .064], [.28, .071], [.42, .067], [.55, .056], [.68, .042], [.79, .025], [.84, .013], [.88, .0008]],
    above: [[0, 2], [.12, 1.9], [.3, 1.4], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.5, 1.4], [1, 1.25]],
    paint: (x, y) => {
      let c = lay(flank(x, y), FACE, face(x, y), .022);
      c = lay(c, ELECTRIC, crownRing(x, y), .0025);
      const dots = scattered(x * 82, y * 82, 5, .4);
      c = lay(c, BLACK, crown(x, y), .0025); c = lay(c, SKY, Math.min(crown(x, y) - .004, (.27 - dots.near) / 82), .002);
      c = lay(c, ELECTRIC, lips(x, y), .003); c = lay(c, hex('#b4681a'), mouth(x, y) + .002, .003); c = lay(c, BLACK, mouth(x, y) - .001, .002);
      c = lay(c, BLACK, gillEdge(x, y), .0022, .85); c = lay(c, ELECTRIC, gill(x, y), .0025);
      c = lay(c, SKY, Math.min(dashes(x, y), .003 + .005 * Math.sin(y * 300)), .002); c = lay(c, ELECTRIC, spine(x, y), .002); c = lay(c, INK, chin(x, y), .002, .7);
      c = lay(c, ROYAL, shoulder(x, y), .004, .9); c = lay(c, ELECTRIC, armpit(x, y), .003);
      c = lay(c, SKY, lid(x, y), .0025);
      return lay(c, YELLOW, x - at.one([.808, .35])[0], .02);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.24, .95], belly: [.5, .95] });
  const fin = (rim: typeof rimAbove, royal: typeof rimAbove) => (_t: number, _v: number, x: number, y: number): RGB => {
    const c = lay(flank(x, y), ROYAL, royal(x, y), .012, .9);
    return lay(c, SKY, rim(x, y), .002);
  };
  fish.ridge({ from: at.one([.32, .256])[0], to: at.one([.79, .311])[0], bone: 'Dorsal', cols: 34, sink: .02, edge: at(...dorsal), paint: fin(rimAbove, royalAbove) });
  fish.ridge({ under: true, from: at.one([.56, .59])[0], to: at.one([.79, .406])[0], cols: 28, sink: .02, edge: at(...anal), paint: fin(rimBelow, royalBelow) });
  const tail = fish.tail({
    at: at.one([.793, .357])[0], half: .054, cols: 24, edge: at([.878, .436], [.894, .438], [.902, .41], [.907, .37], [.905, .33], [.9, .3], [.905, .275], [.922, .252]),
    paint: (t, v) => mix(mix(GOLD, YELLOW, smoothstep(0, .4, v)), GOLD, .5 * (1 - rays(t, 18)) * smoothstep(.1, .5, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.372, .498]), base: [[0, -.032], [0, .03]], edge: [[.055, -.068], [.11, -.075], [.158, -.05], [.165, 0], [.162, .06], [.145, .1], [.09, .085]], out: .42, roll: .1, rows: 5,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    paint: (t, v) => lay(lay(mix(YELLOW, hex('#b8a40e'), .6 * (1 - rays(t, 15))), BLACK, .34 - v, .02), INK, .29 - v, .03),
  });
  fish.pair({
    root: at.one([.35, .598]), base: [[-.02, 0], [.03, 0]], edge: [[.12, -.045], [.2, -.06], [.27, -.055], [.17, -.02], [.09, .004]], out: .12, roll: -.15, cols: 8, rows: 4,
    paint: (t) => mix(YELLOW, hex('#c8c81a'), .6 * (1 - rays(t, 6))),
  });
  fish.eye({ at: at.one([.254, .403]), radius: .033, rings: [[1, hex('#7a5a10')], [.93, hex('#ff9d14')], [.52, BLACK]] });
  return fish.rigBones({ tail, pectorals });
}
