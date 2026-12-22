/**
 * Clown triggerfish (Balistoides conspicillum): a deep, stiff, black diamond of a fish with its eye set far back and high. Big white ovals
 * crowd its belly; a yellow saddle netted with black lies over its back; its lips are bright orange-yellow, ringed by a white line, and a
 * pale yellow bar crosses the snout before the eye. The tail stock is yellow, dotted, and the black tail wears a pale yellow crescent.
 * The second dorsal and the anal fin stand opposite each other, clear, with an orange line at their roots. Traced from a photograph
 * of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges, ovals } from './reef-disc-kit';

const BLACK = hex('#0c0b0e'), SOOT = hex('#1c1a20'), WHITE = hex('#fbfdff'), YELLOW = hex('#ffd313'), ORANGE = hex('#ff9f0a'), CREAM = hex('#f6f2a0'), CLEAR = hex('#bcd2e2'), RAY = hex('#7f9ab4');

const at = traced({ snout: [.139, .348], end: .88, tilt: 1, level: [.5, .345] });
const spot = (x: number, y: number, a: number, b: number, tip = 0) => [...at.one([x / 100, y / 100]), a / 105 * at.scale, b / 105 * at.scale, tip] as [number, number, number, number, number];
const spots = ovals([
  spot(21.2, 44, 2.1, 1.3, -.4), spot(24.9, 44.6, 2, 2.9), spot(28.5, 41.2, 2, 2.1), spot(32.8, 39.8, 1.9, 2.5), spot(37.2, 38.2, 1.9, 2.7), spot(28.7, 46, 2.1, 2.6), spot(33.2, 45, 2.1, 2.7), spot(38.6, 44, 2.9, 2.6),
  spot(31.4, 49.4, 2.5, 1.5), spot(36.8, 48.6, 2.2, 1.7), spot(41.7, 50, 2.4, 1.8), spot(49, 50.6, 2, 1.1, .1), spot(44.4, 52.4, 2, .7), spot(36.9, 51.7, 1.9, .6), spot(43.8, 39.8, 2.3, 2.5), spot(51.4, 38.9, 3.1, 3.2),
  spot(59.1, 38.7, 2.3, 3.4), spot(65, 36.6, 1.9, 2.6), spot(46.4, 46.2, 3.2, 3), spot(54, 45.6, 2.5, 2.6, .5), spot(58.2, 46.1, 1.4, 2.3, -.7), spot(62.7, 43, 1.4, 1.9, -.5), spot(67.1, 40, 1.1, 2, -.7), spot(68.3, 31, 1.2, 1.8, .3),
]);
const saddle = area(at([.32, .206], [.36, .188], [.4, .165], [.5, .16], [.555, .175], [.57, .21], [.572, .25], [.565, .285], [.53, .291], [.48, .284], [.44, .295], [.41, .3], [.387, .283], [.376, .25], [.352, .226]));
const lips = area(at([.1, .345], [.15, .31], [.178, .299], [.198, .32], [.207, .35], [.199, .378], [.176, .396], [.15, .4], [.12, .39])), ring = stroke(at([.176, .292], [.204, .317], [.216, .35], [.208, .38], [.176, .405]), .0042);
const mouth = stroke(at([.137, .348], [.153, .35], [.169, .345]), .0055), bar = stroke(at([.226, .267], [.255, .272], [.287, .289], [.317, .309]), (t) => .0105 * (.75 + .25 * Math.sin(Math.PI * t)));
const stock = area(at([.697, .3], [.72, .29], [.749, .289], [.755, .305], [.751, .33], [.735, .342], [.715, .347], [.698, .335])), under = ovals([spot(71.6, 35.4, 2.3, 1.5, .2)]);
const pips = ovals(([[71, 31], [72.4, 30], [73.8, 31.5], [72.2, 33.2], [74.4, 29.9]] as XY[]).map(([x, y]) => spot(x, y, .52, .52))), dots = ovals([70, 71.2, 72.4, 73.6, 74.6].map((x, i) => spot(x, 32.9 - .18 * i, .26, .26)));
const crescent = area(at([.797, .192], [.776, .215], [.786, .25], [.798, .29], [.798, .34], [.79, .378], [.795, .395], [.817, .413], [.827, .388], [.837, .34], [.84, .29], [.831, .24], [.812, .2]));

/** The flank, and the tail stock that runs on into the tail. */
const flank = (x: number, y: number): RGB => {
  let c = mix(SOOT, BLACK, smoothstep(.08, -.12, y));
  const cell = scattered(x * 36, y * 36, 11, .72);
  c = lay(c, lay(YELLOW, BLACK, (cell.next - cell.near - .19) / 72, .0018), saddle(x, y), .006);
  c = lay(c, WHITE, spots(x, y), .0022);
  c = lay(c, YELLOW, stock(x, y), .003); c = lay(c, WHITE, Math.max(under(x, y), pips(x, y)), .0018);
  return lay(c, BLACK, dots(x, y), .0014);
};

export function buildClownTriggerfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['clown-triggerfish'] as SharkRig, nose: .4, texels: [512, 200], rings: 38,
    back: at([.139, .345], [.144, .331], [.158, .314], [.185, .294], [.22, .268], [.26, .24], [.3, .213], [.34, .193], [.38, .181], [.44, .175], [.5, .179], [.55, .188], [.6, .207], [.65, .241], [.69, .28], [.715, .296], [.74, .293], [.765, .302], [.785, .322]),
    belly: at([.139, .351], [.143, .372], [.158, .392], [.185, .42], [.21, .449], [.235, .474], [.27, .496], [.31, .511], [.37, .523], [.44, .527], [.5, .518], [.55, .5], [.6, .468], [.65, .422], [.69, .385], [.715, .367], [.74, .358], [.765, .347], [.785, .328]),
    thick: [[0, .02], [.03, .04], [.08, .056], [.16, .07], [.28, .08], [.42, .078], [.55, .066], [.68, .045], [.78, .026], [.84, .012], [.88, .001]],
    above: [[0, 2], [.3, 1.75], [1, 1.6]], below: [[0, 2], [.4, 1.8], [1, 1.6]],
    paint: (x, y) => {
      let c = lay(flank(x, y), BLACK, ring(x, y) + .006, .003); c = lay(c, ORANGE, lips(x, y), .003); c = lay(c, YELLOW, lips(x, y) - .012, .014, .6);
      c = lay(c, WHITE, ring(x, y), .002); c = lay(c, hex('#1a0d06'), mouth(x, y), .0025);
      return lay(c, CREAM, bar(x, y), .0025);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.76, 1], belly: [.76, 1] });
  // The trigger, the stout first dorsal, half folded in its groove.
  fish.ridge({ from: at.one([.385, .18])[0], to: at.one([.5, .179])[0], erect: 1 / .42, cols: 10, rows: 3, edge: at([.392, .172], [.408, .148], [.43, .137], [.455, .145], [.48, .16], [.503, .174]), paint: (t) => mix(BLACK, SOOT, rays(t, 4)) });
  const fin = (t: number, v: number): RGB => lay(mix(mix(CLEAR, WHITE, .5 * smoothstep(.4, 1, v)), RAY, .45 * rays(t, 24)), ORANGE, .2 - v, .05);
  fish.ridge({ from: at.one([.55, .188])[0], to: at.one([.705, .29])[0], ripple: true, cols: 20, edge: at([.552, .184], [.575, .161], [.605, .149], [.64, .151], [.68, .168], [.71, .194], [.726, .226], [.724, .26], [.71, .288]), paint: fin, bow: .008 });
  fish.ridge({ under: true, ripple: true, from: at.one([.578, .485])[0], to: at.one([.705, .37])[0], cols: 20, edge: at([.578, .489], [.6, .511], [.63, .53], [.665, .532], [.7, .511], [.728, .475], [.742, .43], [.738, .395], [.715, .37]), paint: fin, bow: .008 });
  const tail = fish.tail({
    at: at.one([.742, .326])[0], half: .044, edge: at([.783, .388], [.808, .416], [.832, .424], [.848, .413], [.862, .383], [.873, .345], [.88, .3], [.876, .256], [.861, .221], [.837, .196], [.808, .185], [.782, .208]),
    cols: 26, paint: (t, v, x, y) => lay(lay(flank(x, y), mix(CREAM, WHITE, .4 * rays(t, 20)), crescent(x, y), .004), WHITE, v - .972, .015),
  });
  const pectorals = fish.pair({
    root: at.one([.392, .385]), base: [[0, -.028], [0, .026]], edge: [[.03, -.055], [.07, -.04], [.1, .005], [.112, .05], [.095, .075], [.045, .055]], out: .55, roll: .1, cols: 10,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(CLEAR, RAY, .7 * rays(t, 11)), BLACK, .15 - v, .05),
  });
  fish.eye({ at: at.one([.351, .255]), radius: .029, rings: [[1, SOOT], [.86, hex('#6a5530')], [.66, hex('#050507')]] });
  return fish.rigBones({ tail, pectorals });
}
