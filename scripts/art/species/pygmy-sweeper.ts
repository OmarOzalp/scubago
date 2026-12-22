/**
 * Pygmy sweeper (Parapriacanthus ransonneti), the glassfish of the caves: a finger-long, glassy copper fish, all eye and belly: a blunt lime-yellow
 * head with an enormous dark eye in a glowing yellow-green ring and a mouth that turns up; the back nearly level, the belly deep under the
 * short, pointed dorsal and then rising in one long slope, edged by the anal fin, to a thin tail stock and a forked tail. A row of dark
 * ticks shows through along the middle. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, disc, lay, mottle, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const COPPER = hex('#cf7440'), EMBER = hex('#9f5230'), PEACH = hex('#f0bd97'), LIME = hex('#c6cb4c'), GREEN = hex('#84923a'), GOLD = hex('#e9bd55'), PEARL = hex('#fbeeda'), DARK = hex('#5a2c20'), INK = hex('#0a0d14'), RED = hex('#c4552f');

const at = traced({ snout: [.113, .327], end: .935, level: [.5, .345] });
const dorsal: XY[] = [[.402, .249], [.43, .222], [.46, .198], [.488, .182], [.512, .176], [.52, .197], [.527, .224], [.538, .252], [.556, .278]];
const anal: XY[] = [[.496, .468], [.522, .488], [.552, .502], [.582, .503], [.615, .49], [.655, .467], [.7, .441], [.745, .414], [.782, .389], [.786, .362]];
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.925, .442], [.9, .43], [.87, .411], [.84, .389], [.812, .366], [.79, .35], [.782, .331], [.79, .312], [.812, .298], [.84, .277], [.87, .256], [.9, .239], [.933, .226]];
const trail: XY[] = [[.927, .442], [.918, .42], [.902, .396], [.885, .372], [.87, .35], [.864, .333], [.87, .316], [.886, .295], [.905, .272], [.923, .248], [.935, .226]];
const mouth = stroke(at([.111, .327], [.124, .341], [.138, .357], [.152, .373]), (t) => .0031 - .0012 * t), jaw = area(at([.108, .33], [.122, .345], [.136, .36], [.15, .377], [.158, .398], [.13, .385], [.112, .35]));
const gill = stroke(at([.31, .3], [.332, .335], [.338, .372], [.322, .41], [.29, .44]), (t) => .005 * Math.sin(Math.PI * Math.min(1, t + .08))), cheek = stroke(at([.272, .36], [.288, .385], [.28, .412], [.25, .428]), (t) => .003 * Math.sin(Math.PI * t));
const spine = stroke(at([.42, .336], [.55, .34], [.68, .343], [.775, .33]), .0058), seam = stroke(at([.52, .45], [.6, .422], [.7, .383], [.775, .352]), .0035), gut = area(at([.37, .4], [.43, .392], [.48, .41], [.47, .445], [.4, .45]));
const nostril = disc(...at.one([.148, .308]), .004, 1.2);

const flank = (x: number, y: number, up = .5): RGB => {
  let c = mix(mix(PEACH, COPPER, smoothstep(.02, .5, up)), EMBER, .75 * smoothstep(.65, 1, up));
  c = mix(c, PEARL, .6 * smoothstep(.26, .05, up) * smoothstep(.55, .4, x) + .3 * smoothstep(.12, 0, Math.abs(up - .52)) * smoothstep(.3, .45, x));
  // The head and the shoulder glow yellow-green, fading back into the copper.
  const head = smoothstep(.4, .15, x + .1 * (up - .5) + .05 * mottle(x * 13, y * 13, 3));
  c = mix(c, mix(mix(GOLD, LIME, smoothstep(.05, .4, up)), GREEN, .75 * smoothstep(.6, 1, up)), .96 * head);
  return mix(c, GOLD, .35 * smoothstep(.46, .3, x) * smoothstep(.5, .15, up) * (1 - head));
};

export function buildPygmySweeper() {
  const fish = fishContext({
    rig: SWIM_RIGS['pygmy-sweeper'] as SharkRig, nose: .4, texels: [448, 144], rings: 38, waist: [[0, .5], [.25, .55], [.6, .6], [1, .5]],
    back: at([.113, .3255], [.117, .318], [.126, .3085], [.145, .295], [.172, .28], [.205, .2675], [.245, .2585], [.295, .2525], [.345, .2495], [.395, .25], [.445, .259], [.5, .2715], [.55, .2815], [.6, .2895], [.65, .2945], [.7, .299], [.74, .304], [.775, .31], [.8, .317], [.825, .328]),
    belly: at([.113, .3285], [.116, .34], [.125, .357], [.142, .381], [.165, .403], [.195, .425], [.235, .4455], [.285, .4605], [.34, .47], [.395, .474], [.45, .4715], [.5, .462], [.55, .4455], [.6, .4265], [.65, .4065], [.7, .386], [.74, .3685], [.775, .354], [.8, .346], [.825, .336]),
    thick: [[0, .016], [.02, .034], [.06, .053], [.12, .066], [.22, .069], [.35, .06], [.48, .045], [.6, .032], [.72, .02], [.8, .012], [.84, .006], [.87, .0008]],
    above: [[0, 2.1], [1, 1.8]], below: [[0, 2], [.4, 1.8], [1, 1.6]],
    paint: (x, y, up) => {
      let c = flank(x, y, up);
      c = lay(c, mix(EMBER, GREEN, .35), gut(x, y), .02, .4);
      const tick = Math.abs(((x * 46) % 1) - .5) * 2;
      c = lay(c, EMBER, spine(x, y) - .003, .004, .3); c = lay(c, DARK, Math.min(spine(x, y), (tick - .6) / 92), .0022, .6);
      c = lay(c, RED, seam(x, y), .003, .7);
      c = lay(c, mix(LIME, PEARL, .5), jaw(x, y), .005, .55);
      c = lay(c, mix(GREEN, DARK, .25), Math.max(gill(x, y), cheek(x, y)), .003, .6);
      return lay(lay(c, DARK, nostril(x, y), .002, .7), hex('#4a3a10'), mouth(x, y), .0025);
    },
  });
  fish.body();
  const fin = (count: number) => (t: number, v: number): RGB => mix(mix(mix(COPPER, PEACH, smoothstep(0, .8, v)), RED, .55 * rays(t, count) * smoothstep(.05, .3, v)), RED, .6 * smoothstep(.12, 0, t));
  fish.ridge({ from: at.one([.4, .25])[0], to: at.one([.553, .281])[0], bone: 'Dorsal', cols: 16, edge: at(...dorsal), paint: fin(12) });
  fish.ridge({ under: true, from: at.one([.496, .463])[0], to: at.one([.775, .354])[0], cols: 24, rows: 3, edge: at(...anal), paint: fin(23) });
  const [hx, hy] = at.one([.785, .331]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .009, stations: 28, upperPivot: .04, lowerPivot: .04,
    paint: (u, x, y) => mix(mix(mix(COPPER, PEACH, smoothstep(.02, .1, x - hx)), RED, .5 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.4, 22) * smoothstep(.02, .06, x - hx) + .5 * smoothstep(.2, 0, u)), DARK, .45 * smoothstep(.09, .13, Math.abs(y - hy))),
  });
  const pectorals = fish.pair({
    root: at.one([.35, .408]), base: [[0, -.016], [0, .018]], edge: [[.035, -.045], [.075, -.056], [.12, -.05], [.15, -.03], [.13, -.004], [.09, .018], [.045, .028]], out: .5, roll: .12, cols: 12, rows: 3,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(COPPER, PEACH, .4 + .5 * v), RED, .5 * rays(t, 11)),
  });
  fish.pair({ root: at.one([.34, .468]), base: [[-.014, 0], [.018, 0]], edge: [[.03, -.034], [.062, -.05], [.09, -.05], [.075, -.024], [.05, -.004]], out: .18, roll: -.2, cols: 8, rows: 3, paint: (t) => mix(COPPER, PEACH, .7 * rays(t, 5)) });
  fish.eye({ at: at.one([.223, .352]), radius: .0455, dome: .3, sink: .1, rings: [[1, hex('#7d8436')], [.9, hex('#dfe04a')], [.6, hex('#f1f2cf')], [.53, INK]] });
  return fish.rigBones({ tail, pectorals });
}
