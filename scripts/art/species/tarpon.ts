/**
 * Tarpon (Megalops atlanticus): the silver king. A flat-topped head whose lower jaw swings up in front like a bucket, so that the mouth opens
 * at the very top of the snout; a huge eye; a deep, flat-sided body plated in enormous mirror-bright scales; one short dorsal amidships whose
 * last ray trails back in a long thread; a sickle of an anal fin and a big, wide, deeply forked dark tail.
 * Traced from photographs of its side (the head from one swimming with its mouth closed).
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { clamp, hex, mix, smoothstep, type RGB } from './kit';
import { any, area, lay, rays, scales, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const BACK = hex('#2f5058'), TEAL = hex('#6d9198'), SILVER = hex('#e6eef2'), MIRROR = hex('#ffffff'), EDGE = hex('#8a9fa8'), DUSK = hex('#4a5a60'), DARK = hex('#26333a'), LINE = hex('#3f5158'), GOLD = hex('#cdbf86');

const at = traced({ snout: [.0635, .338], end: .97, level: [.5, .348] });
const dorsal: XY[] = [[.502, .246], [.52, .23], [.545, .212], [.57, .2], [.592, .193], [.615, .188], [.608, .204], [.601, .224], [.6, .244], [.606, .262]];
const anal: XY[] = [[.6, .44], [.615, .462], [.635, .485], [.66, .506], [.688, .521], [.688, .498], [.692, .472], [.704, .448], [.725, .425], [.75, .409], [.772, .396]];
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.97, .492], [.94, .477], [.905, .454], [.87, .425], [.84, .401], [.815, .386], [.8, .362], [.815, .338], [.84, .323], [.87, .299], [.905, .27], [.94, .247], [.97, .232]];
const trail: XY[] = [[.972, .492], [.955, .464], [.935, .434], [.91, .404], [.888, .381], [.877, .362], [.888, .343], [.91, .32], [.935, .29], [.955, .26], [.972, .232]];
const mouth = stroke(at([.0815, .327], [.0845, .345], [.0965, .3738], [.1127, .3976], [.133, .4149], [.155, .4246], [.176, .4271]), (t) => .0034 - .0016 * t);
const plate = stroke(at([.0985, .355], [.1087, .3805], [.127, .3995], [.149, .4122], [.171, .4165], [.1805, .4235]), .0015), jaw = area(at([.06, .335], [.079, .325], [.084, .35], [.0965, .376], [.1127, .4], [.133, .417], [.155, .427], [.18, .43], [.17, .46], [.1, .43], [.06, .36]));
const gill = stroke(at([.256, .346], [.279, .367], [.2915, .39], [.288, .412], [.271, .433], [.243, .4475]), (t) => .0042 * Math.sin(Math.PI * Math.min(1, t + .08))), rim = stroke(at([.264, .345], [.288, .366], [.302, .39], [.298, .415], [.28, .438]), (t) => .007 * Math.sin(Math.PI * t));
const plates = any(stroke(at([.2147, .3646], [.2198, .3956], [.2328, .4173], [.2457, .4299]), .0012), stroke(at([.1541, .3516], [.168, .3733], [.1988, .3802], [.2134, .3648], [.216, .345]), .0012), stroke(at([.2147, .3336], [.2242, .316], [.245, .315], [.2566, .3362], [.2426, .3571], [.2219, .3583], [.2147, .3336]), .0012));
const nape = area(at([.06, .32], [.1, .331], [.15, .3335], [.2, .327], [.26, .314], [.3, .3], [.3, .24], [.1, .25]));

const SCALE = .0215;
/** Each scale catches the light its own way: a number of its own, 0 to 1. */
const own = (x: number, y: number) => { const row = Math.round(y / SCALE), v = (y / SCALE - row), k = Math.floor(x / SCALE - (row & 1) * .5 - .5 + 1.4 * v * v); const h = Math.sin(k * 127.1 + row * 311.7) * 43758.5; return h - Math.floor(h); };

const flank = (x: number, y: number, up: number): RGB => {
  let c = mix(mix(MIRROR, SILVER, smoothstep(0, .3, up)), mix(TEAL, BACK, smoothstep(.8, .97, up)), smoothstep(.62, .9, up));
  const body = smoothstep(.255, .275, x - .03 * clamp((y + .1) * 4)) * (1 - smoothstep(.82, .87, x)), high = smoothstep(.55, .9, up), edge = scales(x, y, SCALE);
  c = mix(c, mix(EDGE, MIRROR, .75), .55 * body * (own(x, y) > .55 ? 1 : 0) * (1 - .85 * high));
  c = mix(c, mix(EDGE, TEAL, .4), .3 * body * (own(x, y) < .22 ? 1 : 0) * (1 - high));
  return mix(c, mix(EDGE, GOLD, .85 * high), edge * body * (.62 - .08 * high));
};

export function buildTarpon() {
  const fish = fishContext({
    rig: SWIM_RIGS.tarpon as SharkRig, nose: .4, texels: [512, 176], rings: 40,
    back: at([.0635, .3375], [.0655, .331], [.071, .3275], [.082, .325], [.105, .323], [.135, .3195], [.17, .3135], [.205, .3045], [.245, .291], [.29, .275], [.34, .2645], [.4, .2575], [.46, .252], [.52, .2525], [.57, .2605], [.62, .275], [.67, .291], [.72, .3085], [.76, .322], [.8, .333], [.825, .341], [.85, .353]),
    belly: at([.0635, .3385], [.066, .354], [.0725, .369], [.085, .388], [.105, .4085], [.13, .4245], [.16, .437], [.2, .4465], [.25, .4515], [.31, .4525], [.38, .4525], [.45, .4505], [.52, .4485], [.58, .4445], [.62, .4385], [.66, .4275], [.7, .4135], [.74, .4005], [.78, .3915], [.81, .387], [.83, .382], [.85, .371]),
    thick: [[0, .012], [.015, .02], [.05, .033], [.1, .044], [.18, .052], [.3, .056], [.45, .053], [.58, .042], [.7, .026], [.78, .016], [.83, .009], [.868, .0008]],
    above: [[0, 2.2], [.2, 2.2], [.5, 2], [1, 1.8]], below: [[0, 2], [.3, 1.8], [1, 1.7]],
    paint: (x, y, up) => {
      let c = flank(x, y, up);
      c = lay(c, BACK, nape(x, y), .014, .85); c = lay(c, MIRROR, jaw(x, y), .003, .55);
      c = lay(c, LINE, plates(x, y), .0015, .55); c = lay(c, MIRROR, rim(x, y), .003, .8); c = lay(c, DARK, gill(x, y), .002, .8);
      c = lay(c, LINE, plate(x, y), .0014, .75);
      // (The tip of the jaw is dusky, as the snout is.)
      c = lay(c, BACK, .012 - Math.hypot(x - .006, y - at.one([.0635, .332])[1]), .008, .7);
      return lay(c, DARK, mouth(x, y), .0018);
    },
  });
  fish.body();
  const fin = (count: number, pale = 0) => (t: number, v: number): RGB => mix(mix(mix(EDGE, DUSK, smoothstep(0, .35, v)), SILVER, pale), DARK, .5 * rays(t, count) * smoothstep(.05, .3, v));
  fish.ridge({ from: at.one([.502, .25])[0], to: at.one([.606, .268])[0], bone: 'Dorsal', cols: 16, rows: 4, edge: at(...dorsal), paint: fin(13) });
  // The last ray of the dorsal, drawn out in a thread that arches back over the tail stock.
  fish.ridge({ from: 0, to: 0, bone: 'Dorsal', cols: 14, rows: 1, base: at([.592, .276], [.62, .2715], [.655, .2745], [.69, .284], [.722, .298], [.75, .315]), edge: at([.594, .252], [.622, .262], [.657, .2695], [.691, .281], [.723, .2965], [.75, .3145]), paint: () => DUSK });
  fish.ridge({ under: true, from: at.one([.6, .44])[0], to: at.one([.772, .393])[0], cols: 20, rows: 4, edge: at(...anal), paint: fin(20) });
  const [hx, hy] = at.one([.8, .362]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .012, stations: 28, upperPivot: .05, lowerPivot: .05,
    paint: (u, x, y) => mix(mix(mix(SILVER, DUSK, smoothstep(.025, .06, x - hx)), DARK, .5 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.4, 28) * smoothstep(.04, .1, x - hx)), DARK, .45 * smoothstep(.7, 1, u)),
  });
  const pectorals = fish.pair({
    root: at.one([.292, .43]), base: [[-.004, -.012], [.014, .014]], edge: [[.022, -.05], [.045, -.085], [.075, -.112], [.092, -.115], [.093, -.09], [.082, -.055], [.062, -.022], [.036, .008]], out: .42, roll: -.05, cols: 14,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: fin(13, .35),
  });
  fish.pair({ root: at.one([.44, .448]), base: [[-.012, 0], [.022, 0]], edge: [[.016, -.042], [.036, -.07], [.056, -.075], [.07, -.05], [.074, -.022], [.07, -.004]], out: .18, roll: -.12, cols: 10, rows: 3, paint: fin(9, .45) });
  fish.eye({ at: at.one([.1385, .3545]), radius: .0225, rings: [[1, hex('#3c4a4c')], [.86, hex('#b8b48c')], [.55, hex('#06090b')]] });
  return fish.rigBones({ tail, pectorals });
}
