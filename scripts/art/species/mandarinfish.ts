/**
 * Mandarinfish (Synchiropus splendidus): the painted dragonet: a stout, soft little body and a broad head whose eyes swell up like turrets over a small,
 * pouting blue mouth. Broad blue-green ribbons loop and curl along the flank, each edged in midnight blue, on a ground of burning orange;
 * the cheek is a green panel framed in yellow and electric blue, the shoulder indigo splashed with yellow. A first dorsal like a little pennant,
 * a long second one, a broad fan of a tail streaked with orange fire and rimmed in blue, and pelvic fins as big as fans on which it walks.
 * The whole pattern is traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { any, area, disc, lay, mottle, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const TEAL = hex('#1cb594'), BLUE = hex('#178fd0'), NIGHT = hex('#0b1138'), ORANGE = hex('#ff6a0a'), UMBER = hex('#a84f14'), ELECTRIC = hex('#2238ee'), INDIGO = hex('#1b1b86'), YELLOW = hex('#ffe21c'), GREEN = hex('#5fcf96'), OLIVE = hex('#97951f'), SAGE = hex('#7f9070'), LIP = hex('#67b6e2'), RIM = hex('#1526c8'), PLUM = hex('#5b3a5c');

const at = traced({ snout: [.082, .371], end: .985, level: [.5, .36] });
const ribbon = (width: number, ...points: XY[]) => stroke(at(...points), width);
// The ribbons, from the head back.
const ribbons = any(
  ribbon(.0068, [.236, .266], [.248, .281], [.254, .305], [.252, .33], [.245, .35], [.239, .366]), ribbon(.0108, [.266, .252], [.286, .266], [.299, .285], [.302, .31], [.299, .335], [.29, .356], [.274, .378]),
  ribbon(.0118, [.342, .246], [.362, .268], [.385, .29], [.41, .305], [.438, .311], [.456, .304], [.471, .288], [.481, .266], [.488, .24]), ribbon(.0115, [.446, .308], [.441, .335], [.431, .358], [.417, .38]),
  ribbon(.0098, [.339, .338], [.36, .328], [.374, .313], [.383, .302]), ribbon(.0068, [.353, .334], [.367, .352], [.374, .366]),
  ribbon(.0122, [.471, .464], [.477, .428], [.483, .388], [.49, .358], [.506, .337], [.53, .328], [.555, .335], [.573, .354], [.581, .378], [.588, .399], [.605, .41], [.64, .409], [.676, .411], [.698, .43]),
  ribbon(.0108, [.532, .238], [.534, .275], [.534, .299]), ribbon(.0122, [.567, .232], [.582, .264], [.6, .295], [.62, .32], [.638, .342], [.658, .353], [.682, .353], [.702, .342], [.716, .324], [.723, .3]),
  ribbon(.0086, [.771, .305], [.766, .338], [.755, .365], [.746, .39], [.742, .42], [.742, .45]), ribbon(.0062, [.523, .386], [.527, .404], [.534, .424]), ribbon(.0066, [.451, .378], [.444, .39], [.439, .402]),
);
const eyelets = any(...([[.334, .274, .0098, 1], [.337, .302, .0098, 1.25], [.317, .263, .005, 1.4], [.5, .306, .0088, .9], [.562, .309, .0108, .85], [.588, .331, .0082, 1.1], [.432, .277, .0064, 1], [.517, .376, .0066, 1], [.54, .382, .0088, .9], [.559, .398, .0055, 1], [.56, .421, .0072, 1], [.612, .373, .0058, .9], [.626, .39, .0062, .7], [.643, .312, .0062, 1], [.659, .305, .0068, 1], [.675, .315, .0064, .9], [.636, .294, .0058, 1.2], [.705, .384, .0108, 1.4], [.728, .348, .0066, 1], [.737, .318, .006, 1.1], [.404, .258, .005, 1.8]] as const).map(([x, y, r, w]) => disc(...at.one([x, y]), r * 1.08, w)));
// The face.
const panel = area(at([.118, .37], [.15, .369], [.18, .3725], [.21, .378], [.232, .372], [.243, .387], [.236, .407], [.2, .4045], [.17, .402], [.14, .395])), browAbove = ribbon(.0044, [.138, .25], [.147, .264], [.154, .277], [.169, .285], [.178, .297], [.198, .303]), browBelow = ribbon(.0044, [.12, .285], [.121, .31], [.134, .321], [.155, .33], [.171, .335], [.19, .33]);
const frame = any(ribbon(.0046, [.1, .366], [.14, .3625], [.175, .3655], [.21, .3715], [.232, .3665], [.247, .345]), ribbon(.0042, [.13, .398], [.165, .4065], [.2, .4095], [.226, .4135], [.243, .408], [.25, .388], [.244, .366]), ribbon(.0034, [.243, .41], [.253, .424], [.249, .436], [.225, .443]));
const brow = area(at([.105, .345], [.113, .3], [.13, .265], [.15, .24], [.2, .235], [.215, .27], [.2, .3], [.19, .335], [.17, .338], [.15, .333], [.125, .325])), muzzle = area(at([.07, .35], [.1, .33], [.12, .318], [.15, .334], [.185, .345], [.2, .37], [.12, .366]));
const lips = area(at([.07, .35], [.095, .352], [.112, .362], [.125, .375], [.118, .392], [.098, .402], [.07, .395])), chin = area(at([.09, .4], [.14, .4], [.2, .412], [.245, .42], [.25, .44], [.24, .46], [.12, .44]));
const mouth = ribbon(.0024, [.08, .3665], [.092, .3735], [.106, .376]), shoulder = area(at([.249, .372], [.27, .384], [.292, .366], [.312, .376], [.326, .405], [.322, .435], [.29, .452], [.258, .444], [.248, .41]));
const splash = any(ribbon(.0052, [.249, .36], [.262, .363], [.262, .376], [.252, .379]), ribbon(.0052, [.255, .397], [.265, .394], [.269, .402]), disc(...at.one([.249, .407]), .0056), ribbon(.0042, [.26, .418], [.274, .418]), ribbon(.0042, [.262, .431], [.278, .431]), ribbon(.0048, [.283, .388], [.281, .38], [.291, .373]), ribbon(.0046, [.291, .409], [.303, .409]), ribbon(.004, [.287, .4295], [.296, .4295]), disc(...at.one([.314, .419]), .0048));

const flank = area(at([.312, .375], [.35, .352], [.4, .372], [.425, .41], [.42, .47], [.3, .48], [.29, .42]));

/** The pattern of its flank: ribbons and eyelets of blue, midnight round them, then orange, brightest where they meet. */
const painted = (x: number, y: number): RGB => {
  const d = Math.max(ribbons(x, y), eyelets(x, y)) + .0008 * mottle(x * 90, y * 90, 3), low = smoothstep(.02, -.1, y), front = smoothstep(.2, .1, x);
  let c = mix(UMBER, mix(UMBER, NIGHT, .55), .5 * smoothstep(-.05, -.12, y) + .3 * smoothstep(.1, .6, mottle(x * 12, y * 12, 6)));
  c = lay(c, ORANGE, d + .0118, .0045);
  c = lay(c, NIGHT, d + .0056, .0013);
  return lay(c, mix(TEAL, BLUE, Math.min(1, .9 * low + .8 * front + .62 * smoothstep(.0015, .0075, d))), d, .0013);
};

export function buildMandarinfish() {
  const fish = fishContext({
    rig: SWIM_RIGS.mandarinfish as SharkRig, nose: .4, texels: [512, 184], rings: 44, round: 28, waist: [[0, .5], [.12, .5], [.3, .45], [1, .5]],
    back: at([.082, .369], [.0835, .361], [.089, .3545], [.098, .345], [.108, .3285], [.117, .31], [.124, .291], [.133, .271], [.144, .256], [.158, .247], [.174, .2445], [.188, .249], [.2, .2585], [.213, .2645], [.235, .263], [.27, .256], [.31, .2495], [.36, .2465], [.42, .2455], [.48, .2485], [.54, .2565], [.6, .271], [.65, .286], [.7, .3], [.74, .308], [.775, .313], [.8, .325]),
    belly: at([.082, .373], [.084, .3835], [.09, .3915], [.099, .3965], [.112, .398], [.13, .4025], [.16, .4145], [.2, .4315], [.24, .448], [.28, .4605], [.33, .47], [.39, .4755], [.45, .4755], [.5, .4695], [.55, .4615], [.6, .4555], [.65, .4515], [.7, .447], [.74, .4425], [.775, .4375], [.8, .425]),
    thick: [[0, .016], [.012, .028], [.03, .036], [.06, .05], [.1, .066], [.15, .077], [.24, .084], [.36, .082], [.5, .069], [.62, .051], [.72, .032], [.78, .018], [.815, .0008]],
    above: [[0, 2], [.05, 2.4], [.16, 2.8], [.24, 2.2], [1, 1.8]], below: [[0, 2], [.3, 2.2], [1, 1.8]],
    paint: (x, y) => {
      let c = painted(x, y);
      // Its belly in blue shade.
      c = mix(c, mix(INDIGO, BLUE, .55), .95 * Math.max(smoothstep(-.06, -.105, y) * smoothstep(.5, .36, x), smoothstep(-.004, .02, flank(x, y))) * smoothstep(.0, -.012, Math.max(ribbons(x, y), eyelets(x, y))));
      c = lay(c, SAGE, muzzle(x, y), .004); c = lay(c, mix(OLIVE, ORANGE, .5 * smoothstep(.06, .1, x)), brow(x, y), .005);
      c = lay(c, mix(SAGE, OLIVE, .4), chin(x, y), .004);
      const lines = Math.max(browAbove(x, y), browBelow(x, y));
      c = lay(c, YELLOW, lines + .006, .002, .85 * smoothstep(-.002, .004, brow(x, y) + .008)); c = lay(c, NIGHT, lines + .0022, .0014); c = lay(c, ELECTRIC, lines, .0012);
      c = lay(c, YELLOW, panel(x, y), .0016); c = lay(c, mix(GREEN, LIP, smoothstep(.09, .04, x)), panel(x, y) - .0062, .003);
      c = lay(c, INDIGO, shoulder(x, y), .003); c = lay(c, YELLOW, splash(x, y), .0014);
      c = lay(c, NIGHT, frame(x, y) + .0016, .0012, .7); c = lay(c, mix(ELECTRIC, LIP, smoothstep(.13, .06, x)), frame(x, y), .0012);
      c = lay(c, LIP, lips(x, y), .003);
      return lay(c, hex('#1d4c86'), mouth(x, y), .0016);
    },
  });
  fish.body();
  /** Flames of orange and flecks of blue along the rays, inside a rim of electric blue. */
  const flames = (count: number, from: RGB, x0: number, blue: number) => (t: number, v: number): RGB => {
    const fleck = scattered(t * count, v * 3.6 + .3, x0, .55), tongue = smoothstep(.42, .3, fleck.near) * smoothstep(.03, .16, v);
    return mix(mix(mix(from, NIGHT, .45 + .25 * v), fleck.own < blue ? BLUE : mix(ORANGE, YELLOW, .35 * smoothstep(.2, 0, fleck.near)), tongue), RIM, smoothstep(.76, .86, v));
  };
  fish.ridge({
    from: at.one([.335, .25])[0], to: at.one([.452, .247])[0], bone: 'Dorsal', cols: 16, rows: 4, edge: at([.336, .214], [.35, .184], [.374, .156], [.408, .134], [.446, .122], [.424, .15], [.424, .178], [.442, .202], [.46, .224], [.468, .241]),
    paint: (t, v) => { const s = Math.sin(v * 21 - t * 5); return mix(mix(mix(ORANGE, YELLOW, .3 * v), NIGHT, smoothstep(.05, .4, s)), BLUE, Math.max(smoothstep(.55, .85, s), .9 * smoothstep(.84, .95, v))); },
  });
  fish.ridge({
    from: at.one([.488, .25])[0], to: at.one([.752, .309])[0], bone: 'Dorsal', cols: 28, rows: 5, edge: at([.503, .222], [.535, .2], [.575, .188], [.62, .187], [.665, .198], [.705, .215], [.74, .235], [.762, .258], [.77, .281], [.763, .305]),
    paint: (t, v, x, y) => mix(painted(x, y), flames(11, UMBER, 3, .4)(t, v), smoothstep(.1, .32, v)),
  });
  fish.ridge({ under: true, from: at.one([.535, .462])[0], to: at.one([.735, .443])[0], cols: 20, rows: 3, edge: at([.55, .478], [.585, .499], [.63, .515], [.68, .52], [.725, .514], [.752, .495], [.756, .47], [.748, .449]), paint: flames(10, UMBER, 5, .25) });
  const tail = fish.tail({
    at: at.one([.778, .375])[0], half: .062, cols: 28, rows: 5, edge: at([.8, .458], [.828, .495], [.858, .52], [.89, .528], [.925, .513], [.955, .475], [.975, .425], [.985, .37], [.98, .32], [.962, .287], [.93, .272], [.89, .272], [.845, .284], [.8, .3]),
    paint: (t, v, x, y) => mix(mix(painted(x, y), mix(mix(UMBER, NIGHT, .5), ORANGE, rays(t, 13, .05) ** 2 * smoothstep(.04, .16, v)), smoothstep(.02, .12, v)), RIM, smoothstep(.76, .85, v)),
  });
  const pectorals = fish.pair({
    root: at.one([.372, .395]), base: [[0, -.028], [.004, .03]], edge: [[.026, -.09], [.066, -.132], [.115, -.14], [.156, -.11], [.172, -.056], [.16, .004], [.118, .05], [.055, .062]], out: .62, roll: .1, cols: 18, rows: 4,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v, x, y) => mix(mix(mix(mix(BLUE, INDIGO, .5), BLUE, .8 * smoothstep(.05, .7, v)), NIGHT, .55 * (1 - rays(t, 15, .35)) * smoothstep(.05, .25, v)), mix(ORANGE, UMBER, .4), .75 * smoothstep(.3, .1, scattered(x * 44, y * 44, 3, .7).near) * smoothstep(.12, .3, v) * smoothstep(.72, .5, v)),
  });
  fish.pair({
    root: at.one([.318, .456]), base: [[-.024, .004], [.03, 0]], edge: [[-.046, -.05], [-.052, -.1], [-.03, -.152], [.014, -.186], [.066, -.188], [.108, -.156], [.122, -.104], [.106, -.052]], out: .42, roll: -.52, cols: 20, rows: 5,
    paint: flames(12, INDIGO, 8, .42),
  });
  fish.eye({ at: at.one([.2, .318]), radius: .0415, dome: .62, rings: [[1, PLUM], [.68, ELECTRIC], [.57, hex('#ff5a1e')], [.36, hex('#04060c')]] });
  return fish.rigBones({ tail, pectorals });
}
