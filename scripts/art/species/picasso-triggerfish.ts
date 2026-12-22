/**
 * Picasso triggerfish (Rhinecanthus aculeatus): a long-faced, flat, angular fish painted like a canvas. Sand-coloured cheeks over a white
 * belly, parted by a bright yellow band that runs from the lips to below the pectoral, a blue line across the upper lip; a dark band
 * with blue lines down from the eye, and three blue-and-black stripes between the eyes; a black flank with slanting white bars over
 * the anal fin, an orange-brown wedge up to the dorsal, and black rows of spines on the pale tail stock. Traced from a photograph of
 * its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, rays, scales, stroke, traced } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const SAND = hex('#ddceb2'), BUFF = hex('#c9ac8a'), WHITE = hex('#f7fafc'), BLACK = hex('#120e18'), YELLOW = hex('#ffb60a'), BLUE = hex('#2f9dea'), SKY = hex('#8fd4f8'), ORANGE = hex('#e07a12'), RUST = hex('#6e2c0c'), OLIVE = hex('#a9a873');
const CLEAR = hex('#d3dfe8'), RAY = hex('#9db0c2'), LIP = hex('#f2b45a');

const at = traced({ snout: [.028, .415], end: .965, tilt: -4, level: [.45, .36] });
const belly = area(at([.02, .47], [.08, .465], [.15, .483], [.22, .488], [.3, .487], [.36, .496], [.4, .51], [.44, .5], [.44, .47], [.42, .42], [.43, .385], [.46, .4], [.5, .45], [.54, .5], [.565, .51], [.54, .62], [.3, .62], [.05, .55]));
const band = area(at([.055, .385], [.07, .368], [.095, .39], [.13, .425], [.17, .45], [.23, .465], [.3, .47], [.36, .482], [.4, .487], [.43, .484], [.432, .5], [.41, .512], [.38, .503], [.33, .49], [.24, .49], [.17, .487], [.11, .478], [.08, .46], [.085, .43]));
const lips = area(at([0, .42], [.03, .393], [.06, .4], [.09, .435], [.1, .455], [.085, .472], [.03, .47])), lipLine = stroke(at([.048, .385], [.075, .397], [.103, .42], [.128, .453]), (t) => .0052 * (.7 + .4 * Math.sin(Math.PI * t))), mouth = stroke(at([.027, .428], [.045, .433], [.068, .444]), .0045);
const eyeBand = area(at([.3, .24], [.325, .235], [.352, .25], [.37, .29], [.388, .335], [.392, .38], [.39, .44], [.388, .475], [.365, .45], [.34, .4], [.318, .345], [.303, .29]));
const blues = any(
  stroke(at([.24, .226], [.275, .24], [.3, .262], [.302, .3], [.316, .355], [.34, .415], [.365, .45], [.388, .466]), .0044), stroke(at([.318, .27], [.332, .315], [.355, .365], [.375, .415], [.386, .458]), .0036), stroke(at([.348, .19], [.356, .23], [.367, .275], [.386, .32], [.392, .37], [.384, .4]), .0036),
);
const crown = area(at([.235, .235], [.27, .2], [.32, .175], [.35, .185], [.357, .22], [.34, .228], [.3, .228], [.275, .245])), crownBars = any(stroke(at([.25, .215], [.275, .226], [.3, .243]), .0055), stroke(at([.285, .197], [.3, .21], [.312, .226]), .0052), stroke(at([.315, .185], [.332, .2], [.345, .222]), .0055));
const flankBlack = area(at([.37, .25], [.42, .225], [.5, .205], [.56, .2], [.62, .205], [.67, .215], [.69, .25], [.7, .31], [.68, .35], [.64, .36], [.67, .4], [.65, .43], [.61, .46], [.58, .488], [.55, .497], [.5, .455], [.47, .41], [.43, .375], [.392, .395], [.392, .33]));
const wedge = area(at([.482, .238], [.505, .19], [.53, .14], [.6, .14], [.585, .175], [.57, .21], [.55, .245], [.52, .235])), wedgeCore = area(at([.503, .238], [.525, .17], [.54, .14], [.57, .14], [.562, .175], [.548, .238], [.525, .245]));
const bars = any(
  area(at([.476, .358], [.49, .356], [.52, .39], [.56, .425], [.605, .46], [.595, .478], [.575, .483], [.545, .455], [.505, .41], [.476, .378])), area(at([.499, .35], [.515, .358], [.55, .39], [.59, .425], [.64, .45], [.615, .462], [.58, .44], [.54, .41], [.503, .37])),
  area(at([.568, .353], [.59, .358], [.63, .385], [.68, .398], [.725, .395], [.69, .42], [.64, .41], [.595, .388], [.568, .365])), area(at([.598, .336], [.62, .343], [.66, .358], [.71, .366], [.755, .362], [.74, .382], [.69, .385], [.64, .373], [.6, .352])),
);
const green = area(at([.61, .362], [.66, .38], [.71, .388], [.735, .383], [.7, .4], [.65, .396], [.615, .38]));
const patch = area(at([.7, .302], [.73, .292], [.78, .288], [.825, .291], [.835, .318], [.8, .331], [.77, .335], [.74, .33], [.704, .335])), spines = any(...[0, 1, 2].map((row) => stroke(at([.708 + .022 * row, .303 + .0125 * row], [.76, .2985 + .0125 * row], [.828, .2985 + .0125 * row]), (t) => .0052 * (.62 + .38 * Math.sin(t * 40)))));

export function buildPicassoTriggerfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['picasso-triggerfish'] as SharkRig, nose: .4, texels: [512, 200], rings: 38,
    back: at([.028, .412], [.034, .396], [.048, .383], [.075, .362], [.11, .328], [.16, .286], [.21, .245], [.25, .213], [.29, .19], [.34, .174], [.4, .165], [.46, .159], [.52, .16], [.58, .172], [.64, .192], [.7, .222], [.75, .25], [.785, .264], [.815, .263], [.845, .275], [.868, .302]),
    belly: at([.028, .418], [.032, .448], [.045, .468], [.07, .49], [.11, .508], [.16, .528], [.22, .543], [.29, .556], [.35, .565], [.42, .569], [.48, .562], [.53, .54], [.58, .496], [.64, .45], [.7, .405], [.75, .365], [.785, .346], [.815, .338], [.845, .328], [.868, .306]),
    thick: [[0, .018], [.03, .032], [.08, .046], [.16, .062], [.28, .076], [.42, .076], [.55, .064], [.68, .045], [.78, .027], [.85, .013], [.89, .001]],
    above: [[0, 2], [.3, 1.75], [1, 1.6]], below: [[0, 2], [.4, 1.8], [1, 1.6]],
    paint: (x, y) => {
      let c = mix(SAND, BUFF, smoothstep(.05, .2, x) * smoothstep(-.05, .1, y) * .7);
      c = mix(c, hex('#ddccc6'), smoothstep(.6, .8, x));
      c = mix(c, BUFF, .3 * scales(x, y, .019) * smoothstep(.1, .2, x));
      c = lay(c, WHITE, belly(x, y), .006);
      c = lay(c, BLACK, flankBlack(x, y), .022, .96);
      c = lay(c, ORANGE, wedge(x, y), .012, .95); c = lay(c, RUST, wedgeCore(x, y), .012, .9);
      c = lay(c, mix(WHITE, SKY, .8 * smoothstep(.62, .52, x)), bars(x, y), .0025); c = lay(c, OLIVE, green(x, y), .003);
      c = lay(c, OLIVE, eyeBand(x, y), .003); c = lay(c, BLACK, eyeBand(x - .028, y - .01), .005, .9);
      c = lay(c, BLUE, crown(x, y), .003); c = lay(c, BLACK, crownBars(x, y), .0025);
      c = lay(c, mix(BLUE, SKY, smoothstep(.1, -.05, y)), blues(x, y), .002);
      c = lay(c, YELLOW, band(x, y), .003); c = lay(c, LIP, lips(x, y), .006, .9); c = lay(c, SKY, lipLine(x, y), .002);
      c = lay(c, WHITE, patch(x, y), .003); c = lay(c, BLACK, spines(x, y), .002);
      return lay(c, hex('#4a2410'), mouth(x, y), .0025);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.78, 1], belly: [.78, 1] });
  fish.ridge({ from: at.one([.4, .165])[0], to: at.one([.5, .159])[0], erect: 1 / .42, cols: 10, rows: 3, edge: at([.405, .157], [.425, .137], [.45, .131], [.475, .143], [.5, .157]), paint: (t) => mix(BLACK, hex('#5a5560'), .6 * rays(t, 3)) });
  const fin = (count: number) => (t: number, v: number): RGB => mix(mix(CLEAR, WHITE, smoothstep(.5, 1, v)), RAY, .5 * rays(t, count) * smoothstep(.05, .3, v));
  fish.ridge({ from: at.one([.56, .168])[0], to: at.one([.755, .25])[0], ripple: true, cols: 20, edge: at([.565, .164], [.6, .148], [.64, .122], [.675, .1], [.692, .112], [.705, .15], [.74, .185], [.775, .215], [.775, .238], [.755, .252]), paint: fin(25), bow: .008 });
  fish.ridge({ under: true, ripple: true, from: at.one([.588, .485])[0], to: at.one([.77, .355])[0], cols: 20, edge: at([.588, .488], [.6, .52], [.62, .545], [.645, .553], [.69, .535], [.74, .5], [.785, .45], [.802, .4], [.798, .362], [.778, .355]), paint: fin(22), bow: .008 });
  const tail = fish.tail({
    at: at.one([.822, .301])[0], half: .037, cols: 24, edge: at([.858, .4], [.895, .428], [.932, .438], [.945, .415], [.958, .37], [.97, .32], [.97, .27], [.96, .21], [.953, .16], [.925, .165], [.89, .193], [.855, .23]),
    paint: (t, v) => mix(mix(hex('#ddd0d4'), CLEAR, smoothstep(0, .35, v)), RAY, .5 * rays(t, 18) * smoothstep(.1, .4, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.4, .43]), base: [[0, -.028], [0, .028]], edge: [[.03, -.05], [.07, -.04], [.095, .005], [.098, .045], [.075, .065], [.035, .055]], out: .5, roll: .1, cols: 10,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(hex('#e9d3c8'), WHITE, smoothstep(0, .6, v)), RAY, .45 * rays(t, 12)),
  });
  fish.eye({ at: at.one([.331, .243]), radius: .031, rings: [[1, YELLOW], [.84, hex('#8a5416')], [.55, hex('#050507')]] });
  return fish.rigBones({ tail, pectorals });
}
