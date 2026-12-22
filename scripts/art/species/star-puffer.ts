/**
 * Star puffer (Arothron stellatus): the giant of the puffers, a long, thick-bodied, smooth fish with a blunt face, a high brow over the eye and
 * a small mouth with a parrot's beak. White, and covered from lips to tail in fine black dots, close-set over the back and finer on
 * the face; round the root of the pectoral they swell into a rosette of black blotches. One short dorsal and one anal fin far back, a
 * broad, spotted tail. Traced from photographs of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, disc, lay, rays, scattered, stroke, traced } from './draw';
import { fishContext, type FishContext } from './fish';
import { flushEdges, ovals, round } from './reef-disc-kit';

const WHITE = hex('#f7f7f0'), SAND = hex('#e6e2d0'), BLACK = hex('#14110f'), GREY = hex('#9aa0a2'), PINK = hex('#d9c2b6'), BEAK = hex('#fffdf4');

const at = traced({ snout: [.06, .305], end: .945, tilt: 2, level: [.45, .275] });
const blotch = (x: number, y: number, a: number, b: number, tip = 0) => [...at.one([x / 100, y / 100]), a / 88, b / 88, tip] as const;
const rosette = ovals([blotch(35.2, 25.8, 1.5, 2.2, .3), blotch(39.3, 23.8, 2.3, 1.8, -.2), blotch(35.3, 30.4, 1.3, 2, -.1), blotch(38.6, 34.2, 1.9, 1.5, .3), blotch(43, 35.6, 1.9, 1.2, -.2), blotch(43.6, 24.8, 1.3, 1.1)]), root = disc(...at.one([.39, .295]), .062);
const mouth = stroke(at([.058, .306], [.072, .309], [.09, .316]), .0052), beak = area(at([.05, .296], [.07, .297], [.076, .306], [.072, .318], [.05, .318])), lips = disc(...at.one([.06, .306]), .036);

/** The whole side view, body and fins: dots `big` (their share of their place) on white. */
function dots(x: number, y: number, step: number, big: number) {
  const mark = scattered(x / step, y / step * .92, 5, .62);
  return (big * (.82 + .36 * mark.own) - mark.near) * step;
}
/** The body, `arc` round it from the middle of the flank. */
const skin = (x: number, arc: number): RGB => {
  const back = smoothstep(-.02, .14, arc), belly = smoothstep(-.09, -.17, arc), face = smoothstep(.2, .06, x);
  return lay(mix(WHITE, SAND, .7 * back), BLACK, dots(x, arc, .0196, .335 + .09 * back - .2 * belly - .07 * face), .0015);
};

export function buildStarPuffer() {
  const fish: FishContext = fishContext({
    rig: SWIM_RIGS['star-puffer'] as SharkRig, nose: .4, texels: [512, 260], rings: 40, round: 28,
    back: at([.06, .302], [.063, .286], [.074, .27], [.095, .253], [.12, .236], [.142, .214], [.155, .188], [.172, .165], [.2, .151], [.25, .14], [.3, .133], [.36, .126], [.42, .127], [.5, .136], [.56, .145], [.61, .158], [.66, .184], [.71, .204], [.755, .214], [.79, .213], [.815, .224], [.832, .25]),
    belly: at([.06, .308], [.064, .328], [.078, .348], [.105, .368], [.145, .392], [.2, .411], [.26, .42], [.35, .422], [.42, .42], [.5, .41], [.56, .395], [.62, .371], [.67, .35], [.715, .331], [.755, .321], [.79, .319], [.815, .306], [.832, .28]),
    thick: [[0, .034], [.02, .056], [.06, .082], [.12, .112], [.2, .136], [.32, .145], [.46, .134], [.58, .108], [.68, .074], [.77, .045], [.83, .024], [.88, .003]],
    above: [[0, 2], [.2, 2.2], [1, 2]], below: [[0, 2], [.25, 2.5], [.6, 2.3], [1, 2]], waist: [[0, .5], [.2, .46], [1, .5]],
    paint: (x, y, _up, p) => {
      let c = skin(x, round(fish, x, p));
      c = lay(c, PINK, lips(x, y), .02, .5);
      c = lay(c, WHITE, root(x, y), .012); c = lay(c, BLACK, rosette(x, y), .0028);
      c = lay(c, BEAK, beak(x, y), .003);
      return lay(c, BLACK, mouth(x, y), .003);
    },
  });
  fish.body();
  flushEdges(fish, { back: [.86, 1], belly: [.86, 1] });
  const spotted = (count: number, from: number) => (t: number, v: number, x: number, y: number): RGB => lay(mix(mix(WHITE, GREY, .35 * smoothstep(.2, 1, v)), GREY, .5 * rays(t, count) * smoothstep(.1, .4, v)), BLACK, dots(x, y, .0185, .32) - .02 * smoothstep(from, 1, v), .0016);
  fish.ridge({ from: at.one([.603, .156])[0], to: at.one([.662, .186])[0], ripple: true, cols: 14, edge: at([.605, .148], [.614, .1], [.63, .058], [.648, .045], [.67, .058], [.688, .092], [.695, .13], [.683, .163], [.664, .187]), paint: spotted(11, .75), bow: .006 });
  fish.ridge({ under: true, ripple: true, from: at.one([.668, .35])[0], to: at.one([.72, .33])[0], cols: 12, edge: at([.668, .354], [.686, .384], [.712, .414], [.74, .434], [.757, .418], [.767, .38], [.763, .345], [.742, .335], [.722, .331]), paint: spotted(10, .75), bow: .006 });
  const tail = fish.tail({
    at: at.one([.786, .266])[0], half: .058, cols: 22, edge: at([.835, .329], [.88, .333], [.915, .324], [.933, .297], [.944, .262], [.942, .222], [.924, .192], [.88, .186], [.835, .199]),
    paint: (t, v, x, y) => lay(lay(mix(WHITE, GREY, .4 * rays(t, 11) * smoothstep(.2, .5, v)), BLACK, dots(x, y, .021, .36), .0016), BLACK, v - .92, .05, .7),
  });
  const pectorals = fish.pair({
    root: at.one([.412, .3]), base: [[0, -.036], [0, .036]], edge: [[.045, -.07], [.095, -.07], [.13, -.03], [.137, .025], [.11, .065], [.05, .066]], out: .6, roll: .1,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (t, v, x, y) => lay(mix(WHITE, GREY, .55 * rays(t, 13) + .2 * v), BLACK, dots(x + .5, y, .02, .24), .0016),
  });
  fish.eye({ at: at.one([.231, .23]), radius: .031, rings: [[1, SAND], [.9, hex('#2f2a1c')], [.78, hex('#8f8a3a')], [.5, hex('#050607')]] });
  return fish.rigBones({ tail, pectorals });
}
