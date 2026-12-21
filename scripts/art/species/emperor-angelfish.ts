/**
 * Emperor angelfish (Pomacanthus imperator), grown up: an oblong, flat-sided, blunt-faced fish, sky blue under some twenty yellow lines that
 * climb gently from behind the shoulder to the back; a pale, almost white snout, a black mask through the eye edged in electric blue, an
 * olive-yellow nape running down behind it, and a black patch over the pectoral, blue-edged in front, that darkens the whole chest.
 * The dorsal fin ends in a corner over the tail, white along its top and yellow behind; the anal is dark, with blue lines and a blue
 * rim; the tail is clear orange-yellow. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const BLUE = hex('#4aa3e2'), DEEP = hex('#3785d4'), LINE = hex('#ffe04a'), NAPE = hex('#d3c24e'), PALE = hex('#f4f6ee'), FACE = hex('#eceffa'), BLACK = hex('#0a0a14'), CHEST = hex('#1a1620');
const ELECTRIC = hex('#2f6cff'), YELLOW = hex('#ffcf14'), TAIL = hex('#ffa60c'), NAVY = hex('#0d1436');

const at = traced({ snout: [.079, .442], end: .98, tilt: 1.5, level: [.6, .41] });
const dorsal: XY[] = [[.28, .252], [.35, .217], [.42, .197], [.5, .187], [.6, .183], [.7, .187], [.78, .194], [.84, .203], [.876, .211], [.86, .226], [.867, .26], [.866, .3], [.856, .336], [.838, .366]];
const anal: XY[] = [[.5, .63], [.6, .638], [.68, .633], [.76, .623], [.82, .606], [.85, .58], [.867, .54], [.866, .5], [.855, .472], [.838, .457]];
// The yellow lines, top to bottom, in hundredths; their half widths.
const line = (width: number, ...points: XY[]) => stroke(at(...points.map(([x, y]) => [x / 100, y / 100] as const)), (t) => .88 * width * smoothstep(-.08, .15, t) * (1 - .45 * smoothstep(.6, 1, t)));
const lines = any(
  line(.0034, [34, 28], [38, 25.5], [42, 23.2], [46, 21.3], [50, 20.4]), line(.0036, [34, 30.5], [38, 27.3], [42, 25], [46, 22.8], [50, 21.3], [55, 20.2]),
  line(.004, [34.5, 32], [38, 29.7], [42, 27.3], [46, 25.2], [50, 23.2], [54, 21.3], [59, 20.3], [66, 20.2], [74, 20.9]),
  line(.0045, [35.5, 34], [40, 31], [44, 28.5], [48, 26.3], [52, 23.9], [56, 22.4], [60, 21.6], [66, 21.4], [72, 21.7], [79, 22.6]),
  line(.0052, [36, 36], [40, 33.5], [44, 30.9], [47, 29.7], [50, 28], [55, 25.6], [60, 23.9], [65, 22.7], [70, 22.6], [80, 23.4]),
  line(.0058, [36.5, 37.8], [40, 36.2], [45, 33.4], [50, 31], [55, 28.5], [60, 26.8], [65, 24.8], [70, 24.1], [75, 24.1], [82, 24.3]),
  line(.006, [37, 40], [41, 38.6], [46, 36.2], [50, 34.4], [55, 32], [60, 30.1], [65, 28], [70, 26.7], [75, 25.9], [83, 25.2]),
  line(.006, [38, 41.7], [42, 40.3], [48, 38], [54, 35.5], [58, 33.8], [62, 32.4], [67, 30.3], [72, 28.6], [78, 27], [83, 26.2]),
  line(.006, [38, 44], [43, 42.5], [48, 41], [54, 39], [59, 37], [65, 34.8], [71, 32.2], [77, 29.6], [81, 27.8], [84, 27.3]),
  line(.006, [39, 45.8], [44, 44.3], [50, 43.3], [55, 42.3], [60, 40.6], [66, 38], [72, 35.2], [78, 32.5], [81, 30.2], [83.5, 28.4]),
  line(.006, [39, 48], [44, 46.5], [50, 45.8], [55, 45.1], [60, 43.7], [66, 41], [72, 38.3], [78, 35.8], [81, 33.2], [84, 30]), line(.0035, [81, 37], [82.4, 35.3], [83.8, 32.5]),
  line(.006, [38.5, 50], [44, 49], [50, 48.4], [56, 47.8], [61, 46.4], [66, 44.2], [71, 42], [77, 39.6], [82, 38.7], [86, 37.9]),
  line(.006, [38.5, 52], [44, 51.2], [50, 51], [56, 50.6], [60, 49.7], [66, 47.5], [72, 45], [78, 42.4], [83, 41], [86.5, 39.8]),
  line(.006, [38, 53.7], [44, 53.5], [52, 53.3], [58, 52.8], [64, 51.2], [70, 49], [76, 46.7], [80, 45], [86, 42]),
  line(.0058, [38, 55.2], [44, 55.6], [52, 55.8], [58, 55.1], [66, 53.5], [72, 51.3], [77, 48.8], [79.8, 46]), line(.0052, [38, 57], [44, 57.6], [52, 58], [60, 57.2], [68, 55.7], [74, 53.5], [78, 51.2], [81, 48.5]),
  line(.0046, [38, 58.8], [44, 59.4], [52, 59.9], [60, 59.4], [67, 58.1], [74, 55.9], [79, 52.9], [81.5, 50]), line(.0035, [39, 60.4], [46, 61.1], [52, 61.5], [60, 61.3], [68, 59.9], [74, 57.9], [79, 55]),
);
const blueLines = any(...([[[72, 60], [77, 57.6], [80.5, 54.5], [83, 50.5]], [[74, 61], [79, 58.5], [82.3, 55.2], [84.4, 50.5]], [[76, 61.7], [81, 59.2], [84.2, 55.6], [85.6, 50.5], [84, 47]]] as XY[][]).map((l) => line(.0026, ...l)));
const mask = area(at([.148, .397], [.166, .372], [.187, .35], [.22, .358], [.246, .388], [.262, .43], [.252, .47], [.236, .508], [.224, .53], [.219, .52], [.23, .48], [.226, .447], [.208, .423], [.18, .404]));
const maskRims = any(
  stroke(at([.18, .356], [.2, .352], [.222, .359], [.247, .388], [.263, .425], [.26, .45], [.248, .485], [.233, .517], [.224, .532]), .0058),
  stroke(at([.146, .398], [.165, .4], [.182, .405], [.209, .424], [.227, .447], [.231, .48], [.222, .518], [.213, .532], [.235, .548], [.284, .556]), .0042),
);
const face = area(at([.05, .44], [.09, .38], [.145, .392], [.182, .404], [.209, .423], [.228, .448], [.231, .48], [.222, .52], [.213, .536], [.19, .543], [.15, .55], [.1, .53]), true);
const nape = area(at([.17, .34], [.23, .27], [.3, .2], [.42, .18], [.38, .25], [.35, .3], [.345, .335], [.32, .33], [.303, .35], [.298, .39], [.293, .43], [.275, .48], [.255, .52], [.235, .531], [.224, .53], [.24, .49], [.258, .45], [.258, .41], [.24, .375], [.2, .352]));
const patch = area(at([.3, .37], [.31, .342], [.33, .332], [.349, .345], [.36, .375], [.367, .41], [.376, .45], [.386, .5], [.384, .55], [.376, .6], [.36, .66], [.28, .66], [.16, .58], [.15, .54], [.2, .545], [.24, .536], [.266, .515], [.285, .47], [.297, .42]));
const patchRim = stroke(at([.348, .338], [.33, .33], [.312, .337], [.301, .36], [.297, .4], [.29, .44], [.275, .48], [.256, .515], [.24, .532], [.225, .532]), .0055);
const rimAnal = stroke(at(...anal), .0055), rimDorsal = stroke(at([.88, .211], [.86, .226], [.867, .26], [.866, .3], [.856, .336], [.838, .366]), .005), crown = stroke(at(...dorsal.slice(0, 9)), (t) => .03 * smoothstep(0, .3, t) - .01);
const yellowCorner = area(at([.8, .19], [.9, .19], [.9, .37], [.825, .37], [.838, .33], [.84, .28], [.825, .22]), true), darkAnal = area(at([.6, .65], [.7, .608], [.76, .585], [.8, .545], [.815, .5], [.82, .455], [.9, .45], [.9, .65]), true);
const mouth = stroke(at([.078, .444], [.092, .448], [.106, .456]), .003), stock = at.one([.86, .41])[0];

/** The whole side view, body and fins. */
const flank = (x: number, y: number): RGB => {
  let c = mix(BLUE, DEEP, smoothstep(0, -.2, y));
  c = lay(c, CHEST, darkAnal(x, y), .03);
  c = lay(c, ELECTRIC, blueLines(x, y), .002);
  c = lay(c, LINE, lines(x, y), .0022);
  c = lay(c, NAPE, nape(x, y), .018);
  c = lay(c, YELLOW, yellowCorner(x, y), .02);
  c = lay(c, PALE, crown(x, y), .014, .9);
  // The black patch's edge is feathered, the scales behind it dark one by one.
  c = lay(c, BLACK, patch(x, y) + .012 * Math.sin(y * 260 + x * 60) * smoothstep(.3, .33, x), .006);
  return mix(c, CHEST, smoothstep(-.17, -.215, y) * (1 - smoothstep(.36, .42, x)));
};

export function buildEmperorAngelfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['emperor-angelfish'] as SharkRig, nose: .4, texels: [512, 200],
    back: at([.079, .44], [.084, .424], [.098, .416], [.112, .416], [.13, .406], [.155, .388], [.18, .357], [.21, .323], [.25, .279], [.3, .245], [.35, .225], [.42, .209], [.5, .203], [.6, .208], [.68, .23], [.74, .265], [.79, .315], [.83, .355], [.855, .369], [.876, .384], [.89, .404]),
    belly: at([.079, .443], [.084, .464], [.095, .474], [.108, .492], [.13, .517], [.16, .54], [.2, .565], [.25, .598], [.3, .62], [.35, .628], [.42, .629], [.5, .624], [.6, .604], [.68, .568], [.74, .527], [.79, .487], [.83, .462], [.855, .453], [.876, .438], [.89, .418]),
    thick: [[0, .016], [.03, .038], [.08, .052], [.16, .065], [.28, .072], [.42, .068], [.55, .058], [.68, .044], [.79, .029], [.86, .015], [.905, .0008]],
    above: [[0, 2], [.12, 1.9], [.3, 1.4], [1, 1.25]], below: [[0, 2], [.3, 1.9], [.5, 1.4], [1, 1.25]],
    paint: (x, y) => {
      let c = lay(flank(x, y), FACE, face(x, y), .003);
      c = lay(c, BLACK, mask(x, y), .003);
      c = lay(c, ELECTRIC, any(maskRims, patchRim)(x, y), .0025);
      c = lay(c, TAIL, x - at.one([.852, .41])[0], .02);
      return lay(c, hex('#5a5f80'), mouth(x, y));
    },
  });
  fish.body();
  flushEdges(fish, { back: [.24, .92], belly: [.45, .92] });
  fish.ridge({
    from: at.one([.28, .252])[0], to: at.one([.83, .355])[0], bone: 'Dorsal', cols: 30, sink: .02, edge: at(...dorsal),
    paint: (_t, _v, x, y) => lay(flank(x, y), hex('#4f9cff'), rimDorsal(x, y), .002),
  });
  fish.ridge({
    under: true, from: at.one([.5, .62])[0], to: at.one([.83, .46])[0], cols: 26, sink: .02, edge: at(...anal),
    paint: (_t, _v, x, y) => lay(lay(flank(x, y), NAVY, rimAnal(x, y) + .022, .012, .8), ELECTRIC, Math.max(rimAnal(x, y), blueLines(x, y)), .002),
  });
  const tail = fish.tail({
    at: stock, half: .044, edge: at([.94, .497], [.962, .483], [.974, .445], [.98, .4], [.976, .355], [.965, .333], [.945, .317]),
    paint: (t, v) => mix(TAIL, YELLOW, .65 * rays(t, 18) * smoothstep(.05, .4, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.335, .49]), base: [[0, -.035], [0, .035]], edge: [[.05, -.075], [.1, -.06], [.135, -.015], [.14, .04], [.12, .085], [.07, .085]], out: .42, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    paint: (t, v) => mix(BLACK, hex('#2c4a8e'), .7 * rays(t, 14) * smoothstep(.3, .8, v)),
  });
  fish.pair({
    root: at.one([.32, .618]), base: [[-.02, 0], [.03, 0]], edge: [[.1, -.035], [.17, -.045], [.22, -.04], [.15, -.015], [.08, .005]], out: .1, roll: -.15, cols: 8, rows: 4,
    paint: (t) => lay(mix(hex('#8a3f1a'), CHEST, smoothstep(.15, .5, t)), ELECTRIC, .12 - t, .04),
  });
  fish.eye({ at: at.one([.216, .405]), radius: .026, rings: [[1, BLACK], [.8, hex('#4a5fb0')], [.62, hex('#04040a')]] });
  return fish.rigBones({ tail, pectorals });
}
