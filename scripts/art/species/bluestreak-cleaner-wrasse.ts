/**
 * Bluestreak cleaner wrasse (Labroides dimidiatus): a slim little finger of a fish with a pointed snout and a small, low mouth. One black
 * stripe runs from the snout through the eye to the tail, thin on the head and widening until it fills the tail; the back above it is sandy
 * in front, and everything beside it turns from silver to a glowing sky blue behind. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges } from './reef-disc-kit';

const BLACK = hex('#0a0d14'), SAND = hex('#d9c994'), SILVER = hex('#eef1ee'), BLUE = hex('#3fb8f8'), ELECTRIC = hex('#1c84f4'), CLEAR = hex('#a9d8f0'), DARK = hex('#2a3138');

const at = traced({ snout: [.27, .308], end: .815, level: [.5, .293] });
const stripe = area(at(
  [.26, .302], [.275, .2985], [.29, .291], [.31, .287], [.34, .285], [.37, .28], [.4, .272], [.44, .2635], [.48, .2585], [.53, .2555], [.6, .2545], [.66, .2555], [.71, .2565], [.76, .2595], [.83, .265],
  [.83, .318], [.798, .3165], [.782, .304], [.76, .3], [.72, .296], [.68, .289], [.62, .282], [.55, .2805], [.48, .2795], [.44, .281], [.4, .287], [.37, .292], [.34, .2965], [.32, .2965], [.29, .304], [.275, .311], [.26, .315],
));
const above = area(at([.25, .301], [.29, .291], [.34, .285], [.38, .277], [.44, .2635], [.53, .2555], [.66, .2555], [.84, .263], [.84, .2], [.25, .2]), true);
const mouth = stroke(at([.269, .309], [.279, .3105], [.288, .3135]), .0026), gill = stroke(at([.385, .3], [.392, .315], [.4, .335]), (t) => .0055 * Math.sin(Math.PI * Math.min(1, t + .1)));

/** The whole side view, body and tail. */
const flank = (x: number, y: number): RGB => {
  const behind = smoothstep(.22, .55, x);
  let c = mix(mix(SILVER, BLUE, behind), ELECTRIC, .7 * smoothstep(.7, .95, x));
  c = lay(c, mix(SAND, BLUE, smoothstep(.45, .8, x)), above(x, y), .006);
  c = mix(c, ELECTRIC, .35 * smoothstep(-.06, -.1, y) * smoothstep(.2, .4, x));
  c = mix(c, SILVER, .5 * scales(x, y, .03) * smoothstep(.3, .4, x) * smoothstep(.75, .6, x) * smoothstep(.02, -.01, y));
  return lay(c, BLACK, stripe(x, y), .0025);
};

export function buildBluestreakCleanerWrasse() {
  const fish = fishContext({
    rig: SWIM_RIGS['bluestreak-cleaner-wrasse'] as SharkRig, nose: .4, texels: [512, 128], rings: 38,
    back: at([.27, .3065], [.274, .3], [.285, .2905], [.3, .28], [.32, .27], [.35, .26], [.38, .2525], [.42, .247], [.47, .2445], [.53, .2445], [.58, .247], [.62, .251], [.66, .2545], [.7, .2555], [.73, .257], [.752, .264], [.768, .282]),
    belly: at([.27, .3095], [.277, .3145], [.295, .3205], [.32, .33], [.35, .338], [.39, .3425], [.44, .347], [.5, .3445], [.55, .3385], [.6, .332], [.65, .3245], [.69, .319], [.725, .318], [.75, .311], [.768, .29]),
    thick: [[0, .01], [.03, .02], [.08, .034], [.16, .046], [.28, .054], [.42, .053], [.55, .045], [.68, .034], [.8, .021], [.87, .01], [.915, .001]],
    above: [[0, 2], [1, 1.9]], below: [[0, 2], [1, 1.9]],
    paint: (x, y) => lay(lay(flank(x, y), DARK, gill(x, y), .003, .85), BLACK, mouth(x, y), .002),
  });
  fish.body();
  flushEdges(fish, { back: [.82, 1], belly: [.82, 1] });
  const fin = (count: number, edge: readonly XY[]) => { const rim = stroke(at(...edge), .006); return (t: number, _v: number, x: number, y: number): RGB => lay(mix(mix(BLUE, CLEAR, .4), DARK, .45 * rays(t, count)), ELECTRIC, rim(x, y), .003); };
  const dorsal: XY[] = [[.385, .2515], [.41, .2365], [.46, .2275], [.52, .2255], [.58, .229], [.63, .2375], [.66, .2475], [.662, .2545]], anal: XY[] = [[.505, .3445], [.54, .3515], [.59, .354], [.64, .3465], [.668, .3345], [.665, .3225]];
  fish.ridge({ from: at.one([.385, .252])[0], to: at.one([.655, .2545])[0], bone: 'Dorsal', cols: 24, rows: 3, edge: at(...dorsal), paint: fin(24, dorsal) });
  fish.ridge({ under: true, from: at.one([.505, .344])[0], to: at.one([.655, .324])[0], cols: 18, rows: 3, edge: at(...anal), paint: fin(16, anal) });
  const tail = fish.tail({
    at: at.one([.735, .288])[0], half: .055, cols: 24, edge: at([.77, .327], [.79, .331], [.803, .326], [.81, .31], [.8145, .288], [.814, .268], [.805, .254], [.79, .249], [.77, .249]),
    paint: (t, v, x, y) => lay(mix(mix(BLUE, ELECTRIC, .4), CLEAR, .4 * rays(t, 14) * smoothstep(.2, .5, v)), BLACK, stripe(x, y), .0025), upperPivot: .03, lowerPivot: .03,
  });
  const pectorals = fish.pair({
    root: at.one([.405, .322]), base: [[0, -.016], [0, .016]], edge: [[.03, -.036], [.065, -.035], [.095, -.012], [.1, .014], [.08, .03], [.04, .028]], out: .6, roll: .1, cols: 10, rows: 3,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(CLEAR, SILVER, .7 * rays(t, 10)), DARK, .12 - v, .06),
  });
  fish.pair({ root: at.one([.425, .342]), base: [[-.015, 0], [.02, 0]], edge: [[.05, -.028], [.09, -.042], [.12, -.04], [.09, -.014], [.055, 0]], out: .15, roll: -.15, cols: 6, rows: 3, paint: (t) => mix(CLEAR, SILVER, .7 * rays(t, 4)) });
  fish.eye({ at: at.one([.311, .293]), radius: .0195, rings: [[1, hex('#20262c')], [.88, hex('#cfdcdc')], [.52, BLACK]] });
  return fish.rigBones({ tail, pectorals });
}
