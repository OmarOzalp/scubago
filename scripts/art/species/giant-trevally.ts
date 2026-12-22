/**
 * Giant trevally (Caranx ignobilis): the big silver-grey bruiser of the jacks. A steep, blunt forehead over a heavy, slightly undershot jaw, a deep
 * chest, and from the middle back a clean wedge to the thinnest of tail roots, armoured on each side with a row of hard scutes, then a wide
 * sickle of a tail. Long, narrow, curved pectorals; the second dorsal and the anal fin each rise to a swept point and run on as a low fringe.
 * Darker above, pale beneath, peppered with fine black specks. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, disc, lay, lumps, mottle, rays, scattered, stroke, traced, type XY } from './draw';
import { fishContext } from './fish';

const BACK = hex('#435366'), FLANK = hex('#8ea2b4'), PALE = hex('#c9d5de'), BELLY = hex('#f3f7f9'), DARK = hex('#252d38'), FIN = hex('#5f6c7a'), LINE = hex('#6d7c8a'), SILVER = hex('#e9f0f5');

const at = traced({ snout: [.032, .372], end: .98, level: [.5, .34] });
const lobe: XY[] = [[.462, .204], [.485, .197], [.51, .183], [.54, .171], [.575, .165], [.612, .1645], [.592, .18], [.573, .196], [.562, .212], [.558, .226]];
const fringe: XY[] = [[.55, .22], [.6, .244], [.65, .271], [.7, .298], [.735, .317], [.758, .331]];
const anal: XY[] = [[.503, .464], [.53, .488], [.56, .51], [.587, .525], [.615, .533], [.602, .514], [.588, .492], [.582, .474], [.584, .46]];
const keel: XY[] = [[.572, .457], [.62, .44], [.66, .424], [.7, .404], [.735, .387], [.758, .371]];
// The tail's front edges, from the lower lobe's tip by way of the tail stock to the upper's, and its free edge the same way.
const front: XY[] = [[.966, .52], [.94, .504], [.91, .481], [.88, .452], [.85, .418], [.82, .383], [.795, .361], [.785, .35], [.795, .34], [.82, .325], [.85, .304], [.88, .281], [.91, .256], [.94, .237], [.98, .2175]];
const trail: XY[] = [[.968, .52], [.948, .488], [.928, .455], [.91, .422], [.897, .39], [.889, .366], [.888, .35], [.894, .334], [.91, .311], [.93, .285], [.95, .258], [.967, .235], [.982, .2175]];
const mouth = stroke(at([.03, .374], [.05, .378], [.075, .384], [.1, .39], [.128, .397]), (t) => .0042 - .0018 * t), lip = stroke(at([.034, .386], [.055, .392], [.085, .399], [.115, .403]), .0065), jaw = area(at([.045, .37], [.08, .372], [.115, .378], [.142, .392], [.135, .406], [.1, .394], [.07, .384]));
const gill = stroke(at([.24, .268], [.256, .29], [.265, .318], [.262, .35], [.245, .385], [.215, .42]), (t) => .0065 * Math.sin(Math.PI * Math.min(1, t + .12))), cheek = stroke(at([.18, .29], [.196, .33], [.19, .37], [.165, .405]), (t) => .003 * Math.sin(Math.PI * t));
const arch = stroke(at([.25, .275], [.3, .262], [.35, .262], [.4, .277], [.44, .3], [.475, .326], [.51, .343], [.55, .348]), .0022), row = stroke(at([.53, .347], [.6, .349], [.7, .351], [.8, .351]), (t) => .003 + .0075 * smoothstep(0, .6, t));
const nostril = disc(...at.one([.083, .3]), .003, 1.4), socket = disc(...at.one([.118, .307]), .031, 1.15);

const flank = (x: number, y: number, up: number): RGB => {
  let c = mix(mix(BELLY, PALE, smoothstep(.06, .32, up)), mix(FLANK, BACK, smoothstep(.62, .97, up)), smoothstep(.3, .68, up));
  c = mix(c, BACK, .16 * Math.max(0, mottle(x * 9, y * 9, 2)) * smoothstep(.35, .7, up));
  // The pale scars that stripe its back upright, and fine black specks behind the head.
  c = mix(c, SILVER, .27 * smoothstep(.74, .9, lumps(x * 95 - y * 26, y * 7, 5) * .5 + .5) * smoothstep(.5, .75, up) * smoothstep(.24, .34, x) * (1 - smoothstep(.55, .68, x)));
  const speck = scattered(x * 62, y * 62, 4, 1);
  return lay(c, hex('#12161d'), Math.min(((speck.own - .74) * .75 - speck.near) / 62, .3 - Math.abs(x - .42)), .0014, .9 * smoothstep(.2, .3, up) * smoothstep(.2, .25, x) * smoothstep(.72, .5, x));
};

export function buildGiantTrevally() {
  const fish = fishContext({
    rig: SWIM_RIGS['giant-trevally'] as SharkRig, nose: .4, texels: [512, 160], rings: 38, waist: [[0, .5], [.3, .52], [1, .5]],
    back: at([.032, .3755], [.0365, .361], [.0455, .334], [.062, .302], [.082, .275], [.105, .249], [.13, .227], [.155, .21], [.185, .199], [.225, .1945], [.29, .195], [.36, .198], [.42, .203], [.47, .208], [.52, .217], [.57, .239], [.62, .265], [.67, .292], [.71, .313], [.745, .329], [.775, .339], [.8, .343], [.83, .345]),
    belly: at([.032, .3775], [.034, .391], [.047, .407], [.075, .42], [.11, .429], [.15, .437], [.2, .443], [.28, .4475], [.36, .4475], [.42, .451], [.47, .459], [.505, .4645], [.55, .457], [.6, .439], [.65, .42], [.7, .399], [.74, .38], [.775, .364], [.8, .3585], [.83, .356]),
    thick: [[0, .018], [.03, .038], [.08, .055], [.16, .069], [.28, .078], [.42, .074], [.55, .059], [.66, .039], [.74, .022], [.79, .013], [.83, .007], [.843, .0008]],
    above: [[0, 2.1], [.4, 2], [1, 1.8]], below: [[0, 2.1], [.4, 2], [1, 1.8]],
    paint: (x, y, up) => {
      let c = flank(x, y, up);
      c = lay(c, PALE, jaw(x, y), .006, .7);
      c = lay(c, LINE, arch(x, y), .002, .6);
      // The scutes: a dark band ribbed with bright plates.
      const band = row(x, y), plate = Math.abs(((x * 62) % 1) - .5) * 2;
      c = lay(lay(c, DARK, band + .002, .002, .85), SILVER, Math.min(band, (.52 - plate) / 62), .0015, .95);
      c = lay(c, SILVER, gill(x, y), .004, .6); c = lay(c, LINE, gill(x + .009, y), .004, .45); c = lay(c, LINE, cheek(x, y), .004, .45);
      c = lay(c, SILVER, lip(x, y), .006, .5); c = lay(c, FLANK, socket(x, y), .01, .5);
      return lay(lay(c, DARK, nostril(x, y), .002), hex('#2b323c'), mouth(x, y), .0022);
    },
  });
  fish.body();
  const fin = (count: number, pale: number) => (t: number, v: number): RGB => mix(mix(mix(FIN, PALE, pale * smoothstep(0, .9, v)), DARK, .3 * rays(t, count) * smoothstep(.15, .5, v)), SILVER, .55 * smoothstep(.25, .42, t) * smoothstep(.62, .45, t) * smoothstep(.75, 1, v));
  const line = (count: number) => (t: number): RGB => mix(DARK, FIN, .3 + .5 * rays(t, count));
  fish.ridge({ from: at.one([.462, .2])[0], to: at.one([.572, .24])[0], bone: 'Dorsal', cols: 14, rows: 4, edge: at(...lobe), paint: fin(16, .35) });
  fish.ridge({ from: at.one([.55, .23])[0], to: at.one([.765, .334])[0], bone: 'Dorsal', cols: 12, rows: 1, edge: at(...fringe), paint: line(26) });
  // The low spiny first dorsal, all but folded away in its groove.
  fish.ridge({ from: at.one([.35, .2])[0], to: at.one([.45, .2])[0], cols: 10, rows: 1, edge: at([.36, .195], [.38, .19], [.4, .192], [.43, .199], [.455, .206]), paint: line(9) });
  fish.ridge({ under: true, from: at.one([.503, .464])[0], to: at.one([.6, .44])[0], cols: 14, rows: 4, edge: at(...anal), paint: (t, v) => mix(fin(14, .8)(t, v), PALE, .55) });
  fish.ridge({ under: true, from: at.one([.572, .45])[0], to: at.one([.765, .367])[0], cols: 12, rows: 1, edge: at(...keel), paint: line(24) });
  const [hx, hy] = at.one([.78, .35]);
  const tail = fish.forked({
    front: at(...front), trail: at(...trail), thickness: .012, stations: 26, upperPivot: .05, lowerPivot: .05,
    paint: (u, x, y) => mix(mix(mix(FLANK, FIN, smoothstep(0, .07, x - hx)), y > hy ? DARK : PALE, (y > hy ? .55 : .4) * smoothstep(.04, .16, Math.abs(y - hy))), DARK, .35 * rays(.5 + Math.atan2(y - hy, x - hx) / 2.6, 26) * smoothstep(.04, .1, x - hx) + .5 * smoothstep(.82, 1, u)),
  });
  const pectorals = fish.pair({
    root: at.one([.268, .363]), base: [[0, -.026], [0, .02]], edge: [[.022, -.045], [.05, -.052], [.085, -.036], [.14, -.01], [.195, .006], [.25, .009], [.292, .002], [.25, .022], [.195, .035], [.135, .04], [.07, .034]], out: .34, roll: .12, cols: 18, cup: .03,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v) => mix(mix(PALE, FIN, .75 * smoothstep(.35, .8, t)), DARK, .3 * rays(t, 14) * smoothstep(.1, .4, v)),
  });
  fish.pair({ root: at.one([.3, .445]), base: [[-.015, 0], [.03, 0]], edge: [[.028, -.032], [.058, -.055], [.068, -.034], [.092, -.016]], out: .2, roll: -.15, cols: 6, rows: 3, paint: (t) => mix(BELLY, FLANK, .5 * rays(t, 5)) });
  fish.eye({ at: at.one([.118, .307]), radius: .0215, rings: [[1, hex('#38424e')], [.88, hex('#93a2ae')], [.6, hex('#05070a')]] });
  return fish.rigBones({ tail, pectorals });
}
