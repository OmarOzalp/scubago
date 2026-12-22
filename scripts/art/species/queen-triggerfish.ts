/**
 * Queen triggerfish (Balistes vetula): a deep, stiff, sloping-faced fish, golden green over a violet-blue flank and an orange-yellow throat, with
 * two bright blue bands curving across the cheek from the mouth, dark lines raying out from the eye set far back and high, and a blue
 * band round the tail stock. The second dorsal sweeps up to a point and trails low behind, the anal fin points down to match, and the
 * tail's corners draw out into long threads; every one is edged in electric blue. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, lumps, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const GREEN = hex('#829348'), VIOLET = hex('#5a62e2'), THROAT = hex('#f5a02e'), GOLD = hex('#e2b93a'), ELECTRIC = hex('#1f6fff'), SKY = hex('#3cbcff'), DARK = hex('#2a2412'), FIN = hex('#55562a'), LIP = hex('#7f93a0'), BLACK = hex('#07070a');

const at = traced({ snout: [.09, .319], end: .87, level: [.42, .335] });
const dorsal: XY[] = [[.442, .181], [.452, .155], [.472, .12], [.498, .086], [.525, .066], [.565, .05], [.542, .078], [.534, .108], [.546, .145], [.578, .176], [.612, .212], [.641, .25], [.655, .282], [.655, .314]];
const anal: XY[] = [[.462, .478], [.466, .512], [.473, .55], [.484, .583], [.496, .594], [.52, .566], [.56, .536], [.6, .5], [.635, .458], [.658, .412], [.66, .37]];
const front: XY[] = [[.96, .512], [.9, .503], [.85, .491], [.81, .475], [.78, .456], [.75, .43], [.725, .4], [.706, .372], [.695, .358], [.695, .322], [.706, .297], [.73, .26], [.76, .222], [.79, .197], [.83, .177], [.88, .16], [.93, .151], [.985, .146]];
const trail: XY[] = [[.96, .513], [.9, .4965], [.86, .478], [.825, .453], [.803, .425], [.794, .395], [.791, .35], [.791, .31], [.793, .27], [.8, .238], [.818, .211], [.85, .188], [.9, .165], [.94, .153], [.985, .1465]];
const upper = stroke(at([.122, .283], [.16, .294], [.2, .308], [.23, .325], [.256, .348], [.276, .374], [.284, .398], [.272, .432]), (t) => .009 * (.55 + .6 * t) * (1 - .5 * smoothstep(.75, 1, t)));
const lower = any(stroke(at([.118, .318], [.15, .332], [.18, .345], [.21, .362], [.235, .385], [.244, .408]), .0052), stroke(at([.1, .3], [.115, .31], [.122, .327], [.118, .345], [.104, .358]), .0045));
const eyeLines = any(
  ...([[[.165, .254], [.2, .258], [.235, .271], [.257, .293], [.272, .32], [.276, .35]], [[.256, .25], [.276, .266], [.291, .286], [.305, .297], [.318, .297]], [[.262, .262], [.28, .29], [.296, .306], [.314, .314]], [[.205, .222], [.195, .238], [.206, .249]], [[.248, .212], [.26, .19], [.285, .18]], [[.258, .226], [.275, .205], [.3, .19]]] as XY[][]).map((line) => stroke(at(...line), .0032)),
);
const lips = area(at([.08, .32], [.093, .3], [.108, .306], [.117, .325], [.112, .345], [.1, .354], [.085, .345])), mouth = stroke(at([.088, .32], [.1, .323], [.108, .322]), .003);
const band = area(at([.646, .29], [.676, .29], [.673, .34], [.678, .4], [.645, .4], [.65, .345]), true), maze = area(at([.674, .29], [.72, .27], [.732, .33], [.722, .39], [.678, .4]), true);
const inner = stroke(at([.712, .29], [.727, .31], [.729, .34], [.726, .37], [.712, .392]), .0075), outer = stroke(at([.79, .222], [.778, .26], [.781, .3], [.782, .345], [.78, .385], [.785, .42], [.8, .45], [.825, .47]), .0085);

/** Wavy threads of blue and gold, as cover the rear of its flank. */
const wavy = (x: number, y: number) => smoothstep(-.25, .25, Math.sin(y * 460 - x * 90 + 5 * lumps(x * 42, y * 40, 3) + 2.5 * lumps(x * 110, y * 100, 9)));
const flank = (x: number, y: number): RGB => {
  let c = mix(GREEN, GOLD, .5 * smoothstep(.12, .02, y) * smoothstep(.55, .3, x));
  c = mix(c, VIOLET, .92 * smoothstep(.2, .34, x) * smoothstep(-.2, -.06, y) * smoothstep(.13, -.02, y));
  c = mix(c, THROAT, smoothstep(.02, -.1, y + .45 * (x - .1)) * smoothstep(.62, .4, x));
  // Fine dark lines slanting over the back; blue and gold threads behind.
  c = mix(c, DARK, .42 * smoothstep(.55, 1, scales(x + .5 * y, y, .021)) * smoothstep(.2, .3, x) * smoothstep(-.1, .05, y));
  c = mix(c, mix(GOLD, ELECTRIC, wavy(x, y)), .85 * smoothstep(.42, .62, x) * smoothstep(.16, .06, y));
  c = lay(c, mix(GOLD, ELECTRIC, wavy(y, x)), maze(x, y), .004);
  return lay(c, SKY, band(x, y), .004);
};

export function buildQueenTriggerfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['queen-triggerfish'] as SharkRig, nose: .4, texels: [512, 184], rings: 38,
    back: at([.09, .316], [.094, .305], [.108, .294], [.13, .275], [.16, .249], [.19, .225], [.22, .204], [.26, .181], [.3, .168], [.35, .163], [.4, .17], [.44, .18], [.5, .199], [.55, .228], [.6, .27], [.635, .305], [.655, .318], [.675, .314], [.695, .322], [.712, .34]),
    belly: at([.09, .322], [.094, .342], [.108, .361], [.13, .383], [.17, .412], [.21, .439], [.26, .469], [.3, .489], [.35, .507], [.4, .51], [.44, .498], [.48, .472], [.55, .431], [.6, .4], [.635, .375], [.655, .366], [.675, .37], [.695, .361], [.712, .344]),
    thick: [[0, .018], [.03, .034], [.08, .05], [.16, .066], [.28, .077], [.42, .074], [.55, .062], [.66, .042], [.73, .026], [.77, .013], [.8, .001]],
    above: [[0, 2], [.3, 1.75], [1, 1.6]], below: [[0, 2], [.4, 1.8], [1, 1.6]],
    paint: (x, y) => {
      let c = lay(flank(x, y), DARK, eyeLines(x, y), .002, .9);
      c = lay(c, LIP, lips(x, y), .004); c = lay(c, BLACK, mouth(x, y), .002);
      return lay(c, SKY, Math.max(upper(x, y), lower(x, y)), .0028);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.7, 1], belly: [.7, 1] });
  fish.ridge({ from: at.one([.3, .168])[0], to: at.one([.41, .172])[0], erect: 1 / .42, cols: 10, rows: 3, edge: at([.303, .163], [.325, .148], [.355, .143], [.385, .155], [.412, .168]), paint: (t, v) => lay(mix(FIN, DARK, .6 * rays(t, 3)), ELECTRIC, v - .75, .08) });
  const fin = (count: number, edge: readonly XY[]) => { const rim = stroke(at(...edge), .0078); return (t: number, v: number, x: number, y: number): RGB =>
    lay(mix(mix(GREEN, FIN, smoothstep(0, .25, v)), ELECTRIC, .6 * rays(t, count, .2) * smoothstep(.05, .2, v)), ELECTRIC, rim(x, y), .0025); };
  fish.ridge({ from: at.one([.442, .181])[0], to: at.one([.648, .308])[0], ripple: true, cols: 30, edge: at(...dorsal), paint: fin(26, dorsal), bow: .008 });
  fish.ridge({ under: true, ripple: true, from: at.one([.462, .485])[0], to: at.one([.648, .37])[0], cols: 26, edge: at(...anal), paint: fin(24, anal), bow: .008 });
  const [hx, hy] = at.one([.66, .34]), low = stroke(at(...front.slice(0, 8)), .0065), high = stroke(at(...front.slice(10)), .0065);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .008, stations: 34, upperPivot: .06, lowerPivot: .06,
    paint: (_u, x, y) => {
      let c = mix(FIN, ELECTRIC, .4 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.2, 26, .2) * smoothstep(.1, .2, x - hx));
      c = lay(c, mix(GOLD, ELECTRIC, wavy(y, x)), maze(x, y), .004);
      return lay(c, ELECTRIC, Math.max(inner(x, y), outer(x, y), low(x, y), high(x, y)), .003);
    },
  });
  const pectorals = fish.pair({
    root: at.one([.292, .345]), base: [[0, -.03], [0, .03]], edge: [[.035, -.065], [.075, -.055], [.105, -.01], [.112, .035], [.09, .065], [.045, .058]], out: .5, roll: .1, cols: 10,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(VIOLET, FIN, .3), ELECTRIC, .8 * rays(t, 12) * smoothstep(0, .3, v)),
  });
  fish.eye({ at: at.one([.237, .232]), radius: .03, rings: [[1, hex('#3a3412')], [.86, hex('#c98a2a')], [.52, BLACK]] });
  return fish.rigBones({ tail, pectorals });
}
