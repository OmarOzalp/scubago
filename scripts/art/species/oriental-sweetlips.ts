/**
 * Oriental sweetlips (Plectorhinchus vittatus): a long, high-backed reef fish in black-brown and white stripes that run the length of it, its
 * steep face yellow between them, with a big yellow-ringed eye and thick, soft yellow lips low at the front. Every fin is bright
 * yellow; the dorsal, the anal and the square-cut tail are spotted with black. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, rays, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges, ovals } from './reef-disc-kit';

const WHITE = hex('#fafbf6'), STRIPE = hex('#231621'), YELLOW = hex('#ffd21a'), GOLD = hex('#f2b012'), BLACK = hex('#120c10'), LIP = hex('#f8c63a');

const at = traced({ snout: [.087, .419], end: .92, tilt: 5, level: [.45, .335] });
const line = (width: number, ...points: XY[]) => stroke(at(...points.map(([x, y]) => [x / 100, y / 100] as const)), (t) => width * smoothstep(-.03, .1, t) * (1 - .35 * smoothstep(.75, 1, t)));
const dark = any(
  line(.0105, [20.5, 28.7], [25, 27], [30, 25.7], [40, 24.6], [50, 24.2], [58, 24.8], [64, 26.4], [70, 28.7]), line(.0135, [14.5, 31.2], [20, 30.4], [30, 29], [40, 27.8], [50, 27.1], [60, 27.2], [66, 28.4], [73, 29.3]),
  line(.0145, [11.5, 34.6], [15, 33.6], [20, 33.9], [30, 32.9], [40, 31.8], [50, 30.7], [60, 30.2], [70, 29.9], [83, 30.4]), line(.0125, [10.3, 37.3], [14, 36.9], [20, 36.8], [30, 36.4], [40, 35.3], [50, 34.6], [60, 33.7], [70, 33.1], [83, 33.2]),
  line(.0085, [9.8, 39.2], [15, 40], [22, 41], [28, 41.6]), line(.0068, [32, 39.6], [42, 39], [50, 38.2], [60, 37], [70, 35.4]), line(.0052, [15.5, 43], [20, 43.7], [25, 44.2]), line(.0046, [29, 43.1], [40, 42.5], [50, 40.8], [60, 38.8]),
);
const face = area(at([.07, .43], [.08, .37], [.11, .32], [.16, .285], [.22, .26], [.24, .27], [.205, .3], [.19, .325], [.15, .345], [.14, .39], [.17, .42], [.165, .46], [.1, .47]));
const back = stroke(at([.18, .29], [.24, .262], [.3, .246], [.4, .234], [.5, .23], [.58, .233], [.66, .255], [.74, .284], [.82, .28]), (t) => .0095 - .003 * t);
const lips = area(at([.07, .41], [.095, .409], [.12, .417], [.145, .424], [.163, .433], [.165, .446], [.145, .457], [.1, .458], [.07, .44])), mouth = stroke(at([.086, .421], [.105, .427], [.13, .4305], [.156, .434]), .0042);
const gill = stroke(at([.292, .372], [.29, .4], [.278, .435], [.25, .458]), (t) => .0035 * Math.sin(Math.PI * t));
const spot = (x: number, y: number, a: number, b: number, tip = 0) => [...at.one([x / 100, y / 100]), a / 83, b / 83, tip] as const;
const spots = ovals([
  spot(60, 23, .8, .4), spot(63.2, 24, .9, .55), spot(64.2, 26.1, .9, .5, -.2), spot(67.4, 25.3, 1, .5, -.2), spot(68.7, 26.5, 1, .5, .2), spot(70, 27.6, .9, .5, .2), spot(66, 23.2, .8, .4, -.3), spot(56, 21.8, .8, .4), spot(51, 21, .8, .4), spot(46, 20.8, .7, .4), spot(69.6, 24.4, .6, .4, -.5),
  spot(63.5, 39.5, .7, .6), spot(66, 40, 1, .8, .3), spot(62.5, 42.6, 1, .5), spot(66.4, 42.8, 1, .5), spot(60, 41, .7, .4),
  spot(79, 27.5, .6, .8, .4), spot(81, 28, .7, .9), spot(82.5, 25.8, .8, .9), spot(85.5, 25.4, .9, .8, .4), spot(88.5, 24, 1.2, 1, .3), spot(88.3, 21.2, .8, .7, .5), spot(86, 22.8, .7, .6, .5), spot(84, 28, .9, .9, .3), spot(88, 26.6, 1.5, .8, .4), spot(86.3, 28.6, .5, .4),
  spot(89, 28.2, 1.1, .6, .1), spot(85.5, 30.4, 1, .8, .2), spot(89, 30.1, 1, .5), spot(88, 32, 1, .6, -.1), spot(86.5, 33.5, 2, .8, -.2), spot(81.5, 35.4, .9, .5, -.1), spot(84.6, 35.2, .8, .7), spot(88, 35.9, 1.2, .9, -.1), spot(83, 37, .8, .6, -.4), spot(85.6, 37.4, .9, .7, -.4),
  spot(88.4, 38.4, 1.1, .7, -.4), spot(84.4, 38.8, .7, .5, -.5), spot(87.2, 40.2, 1.2, .7, -.6),
]);

/** The flank, its stripes running on into the tail. */
const flank = (x: number, y: number): RGB => {
  let c = lay(WHITE, YELLOW, back(x, y), .004);
  c = lay(c, YELLOW, face(x, y), .012);
  return lay(c, STRIPE, dark(x, y), .0028);
};

export function buildOrientalSweetlips() {
  const fish = fishContext({
    rig: SWIM_RIGS['oriental-sweetlips'] as SharkRig, nose: .4, texels: [512, 200], rings: 38,
    back: at([.087, .416], [.09, .404], [.096, .391], [.104, .366], [.116, .34], [.136, .317], [.165, .298], [.2, .278], [.25, .256], [.3, .242], [.36, .231], [.42, .226], [.48, .226], [.54, .231], [.6, .243], [.65, .263], [.7, .281], [.74, .287], [.77, .285], [.8, .29], [.825, .314]),
    belly: at([.087, .422], [.09, .436], [.099, .447], [.115, .454], [.14, .457], [.18, .462], [.25, .466], [.32, .467], [.4, .463], [.47, .449], [.53, .431], [.58, .415], [.63, .396], [.68, .373], [.73, .356], [.77, .352], [.8, .345], [.825, .322]),
    thick: [[0, .024], [.03, .04], [.08, .055], [.16, .07], [.28, .08], [.42, .078], [.55, .064], [.68, .044], [.8, .026], [.86, .012], [.9, .001]],
    above: [[0, 2], [1, 1.8]], below: [[0, 2.1], [1, 1.9]],
    paint: (x, y) => {
      let c = lay(flank(x, y), LIP, lips(x, y), .004); c = lay(c, STRIPE, gill(x, y), .003, .5);
      return lay(c, hex('#7a3f12'), mouth(x, y), .003);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.8, 1], belly: [.8, 1] });
  const fin = (count: number, edge: readonly XY[]) => { const rim = stroke(at(...edge), .005); return (t: number, v: number, x: number, y: number): RGB =>
    lay(lay(mix(YELLOW, GOLD, .55 * rays(t, count) * smoothstep(.05, .3, v)), BLACK, spots(x, y), .0025), BLACK, rim(x, y), .003, .85); };
  const dorsal: XY[] = [[.27, .248], [.29, .222], [.33, .205], [.39, .196], [.45, .194], [.51, .201], [.555, .208], [.6, .204], [.65, .208], [.69, .225], [.713, .248], [.717, .27], [.705, .284]], anal: XY[] = [[.565, .418], [.59, .43], [.63, .442], [.665, .441], [.687, .427], [.686, .404], [.672, .377]];
  fish.ridge({ from: at.one([.27, .249])[0], to: at.one([.695, .28])[0], bone: 'Dorsal', cols: 32, edge: at(...dorsal), paint: fin(32, dorsal) });
  fish.ridge({ under: true, from: at.one([.565, .42])[0], to: at.one([.665, .38])[0], cols: 14, edge: at(...anal), paint: fin(11, anal) });
  const tail = fish.tail({
    at: at.one([.785, .318])[0], half: .044, cols: 26, edge: at([.836, .391], [.87, .41], [.9, .427], [.911, .4], [.914, .36], [.911, .32], [.914, .27], [.92, .225], [.92, .2], [.89, .21], [.86, .23], [.825, .256]),
    paint: (t, v, x, y) => lay(lay(mix(mix(flank(x, y), YELLOW, smoothstep(.04, .14, v)), GOLD, .5 * rays(t, 18) * smoothstep(.3, .5, v)), BLACK, spots(x, y), .0025), BLACK, v - .935, .02),
  });
  const pectorals = fish.pair({
    root: at.one([.315, .402]), base: [[0, -.022], [0, .022]], edge: [[.055, -.05], [.115, -.05], [.17, -.022], [.185, .012], [.14, .035], [.07, .036]], out: .5, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(YELLOW, GOLD, .6 * rays(t, 13)), STRIPE, .1 - v, .05),
  });
  fish.pair({ root: at.one([.35, .463]), base: [[-.02, 0], [.03, 0]], edge: [[.07, -.055], [.12, -.085], [.18, -.085], [.13, -.03], [.08, 0]], out: .18, roll: -.2, cols: 8, rows: 4, paint: (t, v) => lay(mix(YELLOW, GOLD, .6 * rays(t, 6)), BLACK, v - .9, .05, .8) });
  fish.eye({ at: at.one([.167, .364]), radius: .035, rings: [[1, BLACK], [.92, YELLOW], [.56, BLACK]] });
  return fish.rigBones({ tail, pectorals });
}
