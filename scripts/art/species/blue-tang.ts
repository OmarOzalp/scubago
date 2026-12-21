/**
 * Blue tang, the palette surgeonfish (Paracanthurus hepatus): an oval, compressed reef fish with a pointed snout, a long, low dorsal and
 * anal fin running round to the tail stock, and a truncate tail with pointed corners. Bright azure; the black "palette" runs from the eye
 * back along the upper flank to the tail stock and its lower arm loops round an oval blue patch behind the head; a yellow wedge runs from
 * the tail stock into the yellow tail, edged black above and below; the dorsal and anal fins blue, rimmed with black.
 * Traced from a photograph of its side.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, rays, stroke, traced } from './draw';
import { fishContext } from './fish';

const BLUE = hex('#2380f6'), LIGHT = hex('#419cff'), DEEP = hex('#1a55dd'), BLACK = hex('#0a0a10'), YELLOW = hex('#e9dc13'), LIME = hex('#a9cf1c'), FRECKLE = hex('#27406b');

const at = traced({ snout: [.1, .405], end: .975, tilt: 5, level: [.79, .225] });
const palette = area(at([.163, .285], [.172, .25], [.2, .205], [.25, .172], [.3, .155], [.4, .135], [.5, .125], [.6, .128], [.7, .15], [.8, .18], [.83, .225], [.81, .262], [.7, .29], [.6, .302], [.5, .315], [.43, .32], [.38, .308], [.348, .272], [.335, .235], [.32, .219], [.29, .218], [.265, .235], [.246, .27], [.234, .3], [.2, .318], [.172, .31]));
const patch = area(at([.334, .235], [.35, .212], [.4, .2], [.47, .2], [.53, .212], [.573, .24], [.56, .262], [.5, .28], [.43, .287], [.38, .277], [.35, .255]));
const wedge = area(at([.728, .245], [.76, .223], [.8, .198], [.86, .17], [.92, .15], [1, .138], [1, .275], [.92, .264], [.84, .258], [.77, .257]), true);
const gill = stroke(at([.283, .305], [.29, .34], [.277, .37], [.255, .4], [.232, .425]), (t) => .0022 * Math.sin(Math.PI * Math.min(1, t + .1)));
const mouth = stroke(at([.098, .408], [.112, .414], [.13, .415]), .0024);

export function buildBlueTang() {
  const fish = fishContext({
    rig: SWIM_RIGS['blue-tang'] as SharkRig, nose: .42,
    back: at([.1, .403], [.113, .36], [.135, .305], [.162, .258], [.2, .208], [.25, .175], [.3, .158], [.4, .14], [.5, .132], [.6, .136], [.67, .153], [.72, .172], [.765, .192], [.8, .198]),
    belly: at([.1, .403], [.115, .435], [.15, .46], [.2, .485], [.25, .503], [.3, .515], [.35, .517], [.4, .51], [.47, .492], [.55, .458], [.62, .422], [.7, .365], [.77, .295], [.8, .262]),
    thick: [[0, .012], [.03, .034], [.08, .05], [.16, .062], [.28, .068], [.4, .064], [.52, .055], [.62, .043], [.71, .028], [.8, .012]],
    waist: [[0, .5], [.2, .55], [.8, .5]], above: [[0, 2], [1, 1.7]], below: [[0, 2], [1, 1.75]],
    paint: (x, y, up) => {
      let c: RGB = mix(LIGHT, BLUE, smoothstep(.3, .75, up));
      c = mix(c, DEEP, .55 * smoothstep(.86, 1, up));
      // The freckled snout before the eye.
      c = mix(c, FRECKLE, .5 * smoothstep(.35, .6, mottle(x * 90, y * 90, 4, 2)) * (1 - smoothstep(.09, .13, x)) * smoothstep(.02, .05, x));
      c = lay(c, BLACK, palette(x, y));
      c = lay(c, mix(BLUE, DEEP, .3), patch(x, y));
      c = lay(c, YELLOW, wedge(x, y));
      c = lay(c, DEEP, gill(x, y), .002, .6);
      return lay(c, hex('#123a86'), mouth(x, y));
    },
  });
  fish.body();
  const fin = (count: number) => (t: number, v: number): RGB => {
    const c = mix(mix(DEEP, BLUE, smoothstep(0, .5, v)), LIGHT, .35 * rays(t, count));
    return mix(c, BLACK, smoothstep(.74, .8, v));
  };
  fish.ridge({ from: at.one([.25, .17])[0], to: at.one([.778, .19])[0], bone: 'Dorsal', cols: 24, paint: fin(44), edge: at([.245, .172], [.262, .15], [.3, .131], [.35, .115], [.4, .109], [.45, .105], [.5, .105], [.55, .108], [.6, .113], [.65, .125], [.7, .143], [.74, .16], [.77, .174], [.785, .187]) });
  fish.ridge({ under: true, from: at.one([.46, .495])[0], to: at.one([.793, .27])[0], cols: 20, paint: fin(38), edge: at([.455, .497], [.475, .5], [.5, .492], [.55, .478], [.6, .46], [.65, .43], [.7, .395], [.75, .345], [.79, .29], [.806, .27]) });
  const tail = fish.tail({
    at: at.one([.795, .23])[0], half: .036, edge: at([.977, .29], [.973, .25], [.968, .21], [.971, .165], [.976, .127]),
    paint: (t, v, x, y) => lay(mix(mix(YELLOW, LIME, smoothstep(0, .9, v)), YELLOW, .6 * rays(t, 18)), BLACK, -wedge(x, y), .002),
  });
  // The pectoral: clear blue with a yellow-green stripe at its root; small pelvics under the chest.
  const pectorals = fish.pair({
    root: at.one([.275, .365]), base: [[0, -.018], [0, .022]], edge: [[.045, -.045], [.085, -.035], [.115, -.005], [.12, .03], [.1, .055], [.06, .05]], out: .55, roll: .2,
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    paint: (t, v) => mix(mix(LIME, BLUE, smoothstep(.1, .3, v)), mix(DEEP, BLUE, rays(t, 13)), smoothstep(.2, .45, v)),
  });
  fish.pair({ root: at.one([.31, .505]), base: [[-.02, 0], [.025, 0]], edge: [[.05, -.075], [.07, -.055], [.085, -.02]], out: .2, roll: -.15, cols: 6, rows: 3, paint: (t) => mix(DEEP, LIGHT, .6 * rays(t, 5)) });
  fish.eye({ at: at.one([.199, .291]), radius: .032, rings: [[1, BLACK], [.82, hex('#2f2618')], [.5, hex('#020306')]] });
  return fish.rigBones({ tail, pectorals });
}
