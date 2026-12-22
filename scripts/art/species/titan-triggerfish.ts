/**
 * Titan triggerfish (Balistoides viridescens): the biggest triggerfish, a deep, heavy slab with a blunt face and strong teeth. Every scale
 * of its flank is yellow round a dark middle, so it wears a golden net; the cheeks are orange, the chin lilac-white, and between them a
 * dark moustache runs back over the lip; a black-brown patch goes from the eye down round the pectoral. The eye is pale and lined. The
 * fins are yellow with broad dark rims, the tail stock pale. Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';
import { flushEdges, tiles } from './reef-disc-kit';

const YELLOW = hex('#eec221'), GOLD = hex('#d89a16'), DARK = hex('#33240f'), PLUM = hex('#5e4048'), PATCH = hex('#2c1a20'), ORANGE = hex('#f2a216'), LILAC = hex('#dcdaea'), PALE = hex('#f7edae'), WHITE = hex('#f7f8f4');
const RIM = hex('#241a22'), FIN = hex('#e6c25e'), LIP = hex('#7c6a7c'), PINK = hex('#d8b2bc'), BLACK = hex('#08070a'), SLATE = hex('#3a4450');

const at = traced({ snout: [.128, .4], end: .962, tilt: 5, level: [.5, .345] });
const dorsal: XY[] = [[.553, .13], [.575, .1], [.6, .065], [.63, .036], [.66, .024], [.682, .03], [.691, .062], [.698, .1], [.711, .144], [.737, .178], [.77, .192], [.8, .196], [.787, .218], [.765, .242]];
const anal: XY[] = [[.62, .522], [.64, .556], [.67, .581], [.7, .589], [.733, .583], [.752, .556], [.782, .521], [.812, .488], [.831, .447], [.836, .4], [.826, .365], [.8, .355]];
const tailEdge: XY[] = [[.868, .398], [.895, .444], [.926, .473], [.938, .44], [.95, .39], [.961, .33], [.967, .27], [.963, .214], [.93, .209], [.896, .218], [.866, .242]];
const cheek = area(at([.165, .318], [.19, .285], [.25, .262], [.31, .262], [.35, .28], [.362, .32], [.375, .37], [.375, .42], [.33, .413], [.27, .397], [.22, .37], [.185, .347]));
const chin = area(at([.12, .43], [.19, .405], [.25, .413], [.33, .423], [.38, .44], [.43, .48], [.47, .54], [.52, .6], [.5, .66], [.3, .62], [.15, .52]));
const patch = area(at([.325, .2], [.36, .183], [.4, .19], [.42, .25], [.46, .31], [.49, .36], [.497, .42], [.475, .462], [.43, .47], [.4, .43], [.377, .35], [.357, .28]));
const moustache = stroke(at([.128, .372], [.15, .352], [.18, .352], [.215, .371], [.25, .394], [.3, .41], [.345, .419]), (t) => .017 * (1 - .75 * t));
const lips = area(at([.1, .4], [.128, .375], [.16, .368], [.192, .39], [.188, .425], [.16, .45], [.12, .45])), mouth = stroke(at([.126, .403], [.15, .405], [.178, .398]), .006), teeth = area(at([.125, .392], [.146, .394], [.146, .414], [.127, .415]), true);
const edges = [stroke(at(...dorsal), (t) => .016 + .012 * smoothstep(.25, .5, t) * smoothstep(.95, .7, t)), stroke(at(...anal), .018), stroke(at(...tailEdge.slice(2, 8)), .024)];
const tailBand = stroke(at([.868, .24], [.884, .27], [.882, .31], [.872, .35], [.866, .4]), .012);

/** The flank, and the pale tail stock that runs on into the tail. */
const flank = (x: number, y: number): RGB => {
  const scale = tiles(x, y, .05), behind = smoothstep(.62, .82, x), back = smoothstep(.13, .26, y + .1 * x), rim = 1 - smoothstep(.0085, .0165, scale.inside);
  let c = mix(mix(DARK, PLUM, .7 * back), mix(YELLOW, GOLD, .8 * back), .12 + .88 * rim);
  c = mix(c, mix(PALE, DARK, .45 * (1 - rim)), .85 * behind);
  return c;
};

export function buildTitanTriggerfish() {
  const fish = fishContext({
    rig: SWIM_RIGS['titan-triggerfish'] as SharkRig, nose: .4, texels: [512, 200], rings: 38,
    back: at([.128, .398], [.132, .378], [.143, .354], [.16, .327], [.18, .292], [.21, .247], [.25, .202], [.29, .17], [.33, .149], [.38, .133], [.43, .126], [.49, .125], [.55, .13], [.6, .145], [.65, .173], [.7, .206], [.74, .234], [.78, .252], [.815, .259], [.845, .264], [.866, .284], [.882, .306]),
    belly: at([.128, .404], [.132, .43], [.145, .455], [.165, .476], [.2, .502], [.25, .53], [.3, .551], [.35, .574], [.4, .596], [.45, .61], [.49, .612], [.53, .602], [.57, .574], [.62, .521], [.67, .46], [.72, .406], [.77, .366], [.815, .351], [.845, .349], [.866, .333], [.882, .31]),
    thick: [[0, .024], [.03, .046], [.08, .062], [.16, .078], [.28, .09], [.42, .088], [.55, .074], [.68, .052], [.79, .031], [.85, .016], [.9, .001]],
    above: [[0, 2], [.3, 1.8], [1, 1.6]], below: [[0, 2], [.4, 1.8], [1, 1.6]],
    paint: (x, y) => {
      const speck = scattered(x * 46, y * 46, 4, .5);
      let c = mix(flank(x, y), lay(PLUM, GOLD, (.2 - speck.near) / 46, .002), smoothstep(.33, .24, x));
      c = lay(c, lay(ORANGE, DARK, (.1 - speck.near) / 46, .002, .8), cheek(x, y), .008);
      c = lay(c, lay(LILAC, SLATE, (.13 - speck.near) / 46, .0025, .7), chin(x, y), .012);
      c = lay(c, PATCH, patch(x, y) + .008, .014, .95);
      c = lay(c, SLATE, moustache(x, y), .004); c = lay(c, mix(LIP, PINK, smoothstep(-.01, -.05, y - at.one([.15, .39])[1])), lips(x, y), .005);
      c = lay(c, BLACK, mouth(x, y), .003);
      return lay(c, WHITE, teeth(x, y), .002, .9);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.8, 1], belly: [.8, 1] });
  fish.ridge({ from: at.one([.41, .128])[0], to: at.one([.51, .126])[0], erect: 1 / .42, cols: 10, rows: 3, edge: at([.413, .12], [.43, .1], [.455, .093], [.485, .104], [.512, .121]), paint: (t) => mix(RIM, PLUM, .7 * rays(t, 3)) });
  const fin = (count: number, edge: (typeof edges)[number]) => (t: number, v: number, x: number, y: number): RGB => lay(mix(mix(GOLD, FIN, smoothstep(0, .3, v)), DARK, .5 * rays(t, count, .22) * smoothstep(.1, .3, v)), RIM, edge(x, y), .006);
  fish.ridge({ from: at.one([.553, .132])[0], to: at.one([.762, .245])[0], ripple: true, cols: 28, edge: at(...dorsal), paint: fin(27, edges[0]), bow: .008 });
  fish.ridge({ under: true, ripple: true, from: at.one([.62, .521])[0], to: at.one([.798, .357])[0], cols: 24, edge: at(...anal), paint: fin(24, edges[1]), bow: .008 });
  const tail = fish.tail({
    at: at.one([.842, .306])[0], half: .049, cols: 26, edge: at(...tailEdge),
    paint: (t, v, x, y) => lay(lay(mix(mix(PALE, hex('#f0a860'), smoothstep(.2, .45, v)), DARK, .4 * rays(t, 18, .22) * smoothstep(.3, .5, v)), RIM, tailBand(x, y), .005), RIM, edges[2](x, y), .006),
  });
  const pectorals = fish.pair({
    root: at.one([.422, .415]), base: [[0, -.034], [0, .034]], edge: [[.035, -.075], [.08, -.065], [.118, -.012], [.125, .045], [.1, .082], [.048, .07]], out: .55, roll: .1, cols: 12,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => lay(mix(YELLOW, DARK, .5 * rays(t, 13, .22) * smoothstep(.15, .4, v)), RIM, v - .82, .06),
  });
  fish.eye({ at: at.one([.34, .229]), radius: .031, rings: [[1, PLUM], [.92, hex('#d3dccb')], [.5, BLACK]] });
  return fish.rigBones({ tail, pectorals });
}
