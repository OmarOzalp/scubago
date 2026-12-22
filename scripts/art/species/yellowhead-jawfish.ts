/**
 * Yellowhead jawfish (Opistognathus aurifrons): a slender, finger-long fish that hovers over its burrow: a short, blunt, bright yellow head, nearly all huge
 * dark eye and wide, downturned mouth; behind it a smooth, pearly, pale blue body that tapers hardly at all, long low dorsal and anal
 * fins and a big round fan of a tail, all clear blue rimmed with a brighter blue; the pelvic fins hang down as long blue points.
 * Traced from a photograph of its side, its colours from ones hovering over the sand.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, mottle, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const SKY = hex('#86cfe9'), PEARL = hex('#cdedf6'), WHITE = hex('#fbfefe'), LILAC = hex('#d3cdf2'), YELLOW = hex('#ffcb12'), AMBER = hex('#f2a50a'), LEMON = hex('#ffe76a'), BLUE = hex('#2f6ff2'), AQUA = hex('#5aaef2'), INK = hex('#0a0f18'), OLIVE = hex('#8a6a08');

const at = traced({ snout: [.09, .381], end: .908, level: [.5, .38] });
const dorsal: XY[] = [[.262, .27], [.285, .259], [.33, .2505], [.4, .2475], [.48, .2445], [.55, .2405], [.61, .242], [.655, .25], [.695, .264], [.722, .283], [.73, .304], [.72, .326], [.706, .346]];
const anal: XY[] = [[.422, .455], [.445, .476], [.485, .5], [.535, .5145], [.6, .5165], [.655, .508], [.695, .494], [.718, .474], [.718, .452]];
const mouth = stroke(at([.088, .381], [.105, .386], [.125, .394], [.145, .4045], [.161, .4165]), (t) => .0042 - .0014 * t), lips = any(stroke(at([.094, .374], [.12, .383], [.147, .397], [.165, .411]), .0055), stroke(at([.095, .392], [.115, .3995], [.137, .4095], [.153, .42]), .0048));
const creases = any(stroke(at([.172, .388], [.18, .403], [.17, .42]), .0022), stroke(at([.207, .362], [.217, .385], [.21, .408]), .0024));
const gill = stroke(at([.262, .34], [.268, .365], [.258, .4], [.235, .432]), (t) => .005 * Math.sin(Math.PI * Math.min(1, t + .06))), throat = area(at([.1, .428], [.15, .418], [.2, .41], [.24, .39], [.3, .42], [.28, .47], [.12, .46]));
const line = stroke(at([.275, .312], [.36, .308], [.45, .314], [.55, .332], [.66, .352]), .0016);

const flank = (x: number, y: number, up = .5): RGB => {
  let c = mix(mix(WHITE, PEARL, smoothstep(.02, .4, up)), SKY, .85 * smoothstep(.5, .95, up));
  c = mix(c, LILAC, .4 * smoothstep(0, .6, mottle(x * 6, y * 9, 3)) * smoothstep(.9, .5, up));
  // Rows of tiny pearls, a scale each.
  const pearl = scattered(x * 74, y * 74, 2, .15);
  c = lay(c, WHITE, (.26 - pearl.near) / 74, .002, .6 * smoothstep(.22, .3, x) * smoothstep(.88, .8, x));
  // The head: yellow, deepest over the brow, fading out behind the gill cover.
  const head = smoothstep(.262, .13, x - .05 * (up - .6));
  return mix(c, mix(mix(LEMON, YELLOW, smoothstep(.12, .5, up)), AMBER, .7 * smoothstep(.72, 1, up)), head);
};

export function buildYellowheadJawfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['yellowhead-jawfish'] as SharkRig, nose: .4, texels: [512, 144], rings: 38, waist: [[0, .5], [.3, .5], [1, .5]],
    back: at([.09, .379], [.0915, .364], [.097, .349], [.108, .335], [.123, .3255], [.145, .318], [.175, .3095], [.21, .3015], [.25, .2965], [.3, .295], [.36, .2965], [.42, .301], [.48, .31], [.54, .322], [.6, .334], [.65, .344], [.69, .35], [.72, .356], [.745, .372]),
    belly: at([.09, .383], [.0925, .399], [.101, .4145], [.117, .4275], [.14, .4375], [.17, .443], [.205, .4445], [.25, .4485], [.3, .452], [.36, .4525], [.43, .4505], [.5, .447], [.58, .4435], [.65, .441], [.69, .439], [.72, .432], [.745, .416]),
    thick: [[0, .024], [.015, .042], [.05, .06], [.1, .068], [.18, .07], [.3, .064], [.45, .052], [.6, .037], [.72, .022], [.77, .012], [.8, .0008]],
    above: [[0, 2.2], [1, 2]], below: [[0, 2.2], [1, 2]],
    paint: (x, y, up) => {
      let c = flank(x, y, up);
      c = lay(c, PEARL, throat(x, y), .02, .8);
      c = lay(c, YELLOW, lips(x, y), .003, .95); c = lay(c, AMBER, creases(x, y), .002, .75);
      c = lay(c, mix(SKY, BLUE, .25), gill(x, y), .004, .6); c = lay(c, SKY, line(x, y), .0015, .7);
      return lay(c, OLIVE, mouth(x, y), .0022);
    },
  });
  fish.body();
  // The fins: clear blue between brighter rays, rimmed with a line of strong blue.
  const fin = (count: number, edge: readonly XY[], warm = 0) => { const rim = stroke(at(...edge), .0062); return (t: number, v: number, x: number, y: number): RGB =>
    lay(mix(mix(mix(PEARL, AQUA, .35 + .5 * v), LEMON, warm * smoothstep(.5, .1, t)), WHITE, .55 * rays(t, count, .28) * smoothstep(0, .2, v)), BLUE, rim(x, y), .003, .95); };
  fish.ridge({ from: at.one([.262, .297])[0], to: at.one([.7, .351])[0], bone: 'Dorsal', cols: 32, rows: 3, edge: at(...dorsal), paint: fin(27, dorsal, .55) });
  fish.ridge({ under: true, from: at.one([.422, .4505])[0], to: at.one([.7, .438])[0], cols: 24, rows: 3, edge: at(...anal), paint: fin(17, anal) });
  const fan: XY[] = [[.732, .447], [.76, .469], [.795, .483], [.832, .485], [.866, .471], [.892, .443], [.906, .405], [.907, .365], [.893, .327], [.87, .3], [.838, .286], [.803, .286], [.766, .302], [.733, .328]];
  const tail = fish.tail({ at: at.one([.712, .395])[0], half: .044, cols: 28, edge: at(...fan), paint: fin(16, fan), upperPivot: .03, lowerPivot: .03 });
  const pectorals = fish.pair({
    root: at.one([.272, .388]), base: [[0, -.022], [0, .022]], edge: [[.028, -.055], [.066, -.068], [.104, -.052], [.122, -.012], [.116, .03], [.08, .054], [.036, .046]], out: .62, roll: .12, cols: 14,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(PEARL, SKY, .4 * v), WHITE, .8 * rays(t, 15)),
  });
  fish.pair({ root: at.one([.265, .447]), base: [[-.012, 0], [.012, 0]], edge: [[-.004, -.05], [.004, -.1], [.018, -.152], [.03, -.17], [.036, -.13], [.042, -.08], [.038, -.03]], out: .22, roll: -.22, cols: 10, rows: 3, paint: (t, v) => mix(mix(AQUA, PEARL, .6 * rays(t, 4)), BLUE, .5 * smoothstep(.45, 1, v)) });
  fish.eye({ at: at.one([.1365, .354]), radius: .0315, rings: [[1, AMBER], [.9, LEMON], [.72, hex('#3b8de0')], [.62, INK]] });
  return fish.rigBones({ tail, pectorals });
}
