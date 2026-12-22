/**
 * Yellow boxfish (Ostracion cubicus), young: a living yellow dice. Its body is a hard box, almost as wide as it is high, flat-sided with
 * rounded edges and a flat back end; the forehead drops straight to a small, puckered snout, the eye is big, and round black spots, each
 * about as big as its pupil, are scattered all over it. From the back of the box comes a narrow stock with a long, rounded, greenish-yellow
 * tail; the other fins are small, clear fans. Traced from photographs of it from its side and from ahead.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, curve, hex, mix, smoothstep, type RGB } from './kit';
import { lay, rays } from './draw';
import { fishContext, type FishContext } from './fish';

const YELLOW = hex('#ffc60a'), SUN = hex('#ffdc1c'), AMBER = hex('#f7a508'), BLACK = hex('#100d08'), LIP = hex('#f6b878'), LIME = hex('#dfda1c'), LEAF = hex('#b0ba14'), CLEAR = hex('#ffe86a');

/** Its spots: on the flank [back from the snout, up], on the roof and the floor [back, out from the middle], and on the face and the back end [out, up]. */
const FLANK = [
  [.165, .195], [.222, .13], [.165, .065], [.24, .02], [.31, -.045], [.2, -.1], [.28, -.155], [.36, -.185], [.395, .015], [.42, .125], [.515, .115], [.5, -.02], [.605, .02], [.61, .105], [.665, -.05],
  [.51, -.15], [.395, -.115], [.6, -.18], [.61, -.085], [.33, .2], [.255, .215], [.45, .21], [.55, .19], [.158, -.04], [.15, -.125], [.46, -.215], [.205, -.185],
] as const;
const ROOF = [[.17, .05], [.2, .15], [.27, .1], [.29, 0], [.35, .17], [.38, .07], [.46, .13], [.48, .02], [.55, .17], [.58, .08], [.645, .02], [.64, .14]] as const;
const FACE = [[0, .155], [.07, .205], [.085, .09], [0, .05], [.148, .03], [.15, .15], [.085, -.02], [.14, -.085]] as const;
/** How square it is along it: 2 is round. */
const SQUARE = [[0, 2], [.05, 2], [.09, 3], [.16, 4.4], [.66, 4.4], [.7, 2.6], [.73, 2]] as const;
const near = (marks: readonly (readonly [number, number])[], a: number, b: number, r: number) => { let best = -1; for (const [x, y] of marks) best = Math.max(best, r - Math.hypot(a - x, b - y)); return best; };

export function buildYellowBoxfish() {
  const fish: FishContext = fishContext({
    rig: SWIM_RIGS['yellow-boxfish'] as SharkRig, nose: .4, texels: [512, 330], rings: 50, round: 32,
    back: [[0, -.066], [.012, -.05], [.03, -.038], [.048, -.026], [.06, -.005], [.068, .05], [.076, .12], [.09, .185], [.115, .232], [.16, .262], [.24, .275], [.35, .271], [.46, .25], [.56, .219], [.63, .19], [.665, .17], [.682, .15], [.692, .105], [.7, .065], [.715, .052], [.76, .047], [.8, .042], [.84, .018]],
    belly: [[0, -.086], [.012, -.1], [.03, -.106], [.05, -.112], [.075, -.128], [.1, -.15], [.14, -.184], [.2, -.214], [.28, -.237], [.38, -.249], [.5, -.252], [.6, -.249], [.65, -.24], [.678, -.222], [.69, -.15], [.7, -.055], [.715, -.032], [.76, -.026], [.8, -.022], [.84, .002]],
    thick: [[0, .02], [.012, .032], [.03, .036], [.048, .044], [.06, .068], [.072, .118], [.088, .165], [.115, .2], [.17, .222], [.28, .235], [.45, .238], [.58, .23], [.64, .216], [.674, .195], [.688, .125], [.698, .05], [.715, .034], [.77, .024], [.81, .012], [.84, .002]],
    above: SQUARE, below: SQUARE,
    waist: [[0, .5], [1, .5]],
    paint: (x, round, _up, at) => {
      // (A flat side is one long panel from the middle of the flank to its corner: painted where the panel has a point, not where the curve would.)
      const c0 = fish.center(x), power = curve(SQUARE)(x) / 2, t = clamp((round - c0) / (round > c0 ? fish.top(x) : fish.bottom(x)), -1, 1), theta = Math.acos(Math.sign(t) * Math.abs(t) ** power);
      const step = Math.PI / 16, k = Math.min(15, Math.floor(theta / step + 1e-6)), panel = fish.raw(x, k * step).lerp(fish.raw(x, (k + 1) * step), clamp(theta / step - k));
      const y = panel.y, across = at.x === 0 ? 0 : Math.abs(panel.x), side = across / Math.max(.001, fish.width(x)), high = Math.abs(y - c0) / Math.max(.001, y > c0 ? fish.top(x) : fish.bottom(x)), top = smoothstep(-.03, .03, high - side), front = x < .112 && y > -.12;
      let c = mix(mix(YELLOW, AMBER, .5 * smoothstep(.02, -.24, y)), SUN, .7 * smoothstep(0, .22, y));
      c = mix(c, LIME, .45 * smoothstep(.69, .8, x));
      // Each face of the box carries its own spots.
      const spots = front ? near(FACE, across, y, .0185) : Math.max(near(FLANK, x, y, .0205 - .003 * smoothstep(.2, .1, x)) - .05 * top, near(ROOF, x, across, .0185) - .05 * (1 - top));
      c = lay(c, BLACK, x > .69 ? -1 : spots, .0022);
      c = lay(c, LIP, .022 - x, .012, .9);
      return lay(c, BLACK, Math.min(.0035 - Math.abs(y + .076), .016 - x), .002, .75);
    },
  });
  fish.body();
  /** Boxes have their sides' height in their corners: the height that puts a fin or an eye on the flank at `y`. */
  const onSide = (s: number, y: number) => { const c = fish.center(s), h = y >= c ? fish.top(s) : fish.bottom(s), t = clamp((y - c) / h, -1, 1); return c + h * Math.sign(t) * Math.abs(t) ** 2.2; };
  const fan = (count: number) => (t: number, v: number): RGB => mix(mix(YELLOW, CLEAR, smoothstep(.05, .5, v)), AMBER, .55 * rays(t, count));
  fish.ridge({ from: .575, to: .645, ripple: true, cols: 12, edge: [[.572, .222], [.565, .28], [.575, .335], [.605, .362], [.645, .352], [.675, .315], [.685, .265], [.665, .205]], paint: fan(9), bow: .006 });
  fish.ridge({ under: true, ripple: true, from: .625, to: .678, cols: 12, sink: .02, edge: [[.625, -.25], [.63, -.29], [.655, -.325], [.69, -.33], [.722, -.305], [.735, -.265], [.72, -.225], [.69, -.2]], paint: fan(9), bow: .006 });
  const tail = fish.tail({
    at: .775, half: .03, cols: 22, edge: [[.82, -.052], [.87, -.07], [.92, -.074], [.965, -.058], [.993, -.022], [1, .014], [.993, .052], [.965, .086], [.92, .1], [.87, .094], [.82, .074]],
    paint: (t, v) => mix(mix(YELLOW, LIME, smoothstep(0, .35, v)), LEAF, .55 * rays(t, 10) * smoothstep(.1, .4, v)), upperPivot: .03, lowerPivot: .03,
  });
  const pectorals = fish.pair({
    root: [.42, onSide(.42, -.075)], base: [[0, -.026], [0, .026]], edge: [[.035, -.062], [.08, -.066], [.115, -.035], [.122, .015], [.1, .055], [.05, .056]], out: .75, roll: .1, cols: 10,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: fan(10),
  });
  fish.eye({ at: [.33, onSide(.33, .085)], radius: .05, rings: [[1, AMBER], [.94, SUN], [.7, hex('#fff08a')], [.55, BLACK]], dome: .62 });
  return fish.rigBones({ tail, pectorals });
}
