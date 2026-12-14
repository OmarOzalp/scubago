/**
 * Munk's devil ray (Mobula munkiana): the small devil ray of the eastern Pacific, a miniature of the
 * mantas on the same winged sheet (`reef-manta.ts`), told apart by its colour: a smoky purple-grey back,
 * a touch paler over the shoulders and darkening toward the wing tips and rear edges, no pale shoulder
 * patches and no bold belly spots; white below with a narrow grey rim, and forward-rolled cephalic fins.
 */
import { buildManta, leadingEdge, sheet, trailingEdge, type MantaLook } from './reef-manta';
import { clamp, hex, mix, smoothstep, type RGB } from './kit';

const BACK = hex('#55536b'), SHOULDER = hex('#706e87'), TIP = hex('#3d3c52'), BELLY = hex('#f3f3f0'), MARGIN = hex('#7b7a8a');
const MOUTH = hex('#33323f'), GILL = hex('#a7a6b3'), SPOT = hex('#6c6b7c');

function top(x: number, u: number): RGB {
  const a = Math.abs(x), z = sheet(x, u, true).z;
  // Paler over the shoulders behind the head, darker along the rear edge and out to the tips.
  const shoulder = smoothstep(.02, .06, leadingEdge(a) - z) * (1 - smoothstep(.12, .3, a)) * smoothstep(-.1, .05, z);
  const rear = smoothstep(.7, 1, (leadingEdge(a) - z) / Math.max(.01, leadingEdge(a) - trailingEdge(a))) * smoothstep(.1, .3, a);
  return mix(mix(BACK, SHOULDER, shoulder * .6), TIP, clamp(rear * .6 + smoothstep(.34, .5, a) * .6));
}
function bottom(x: number, u: number): RGB {
  const a = Math.abs(x);
  return mix(BELLY, MARGIN, clamp(smoothstep(.82, .97, u) * smoothstep(.1, .2, a) * .8 + smoothstep(.42, .5, a) * .7));
}

const MUNKS: MantaLook = {
  back: BACK, belly: BELLY, gill: GILL, mouth: MOUTH, spot: SPOT, top, bottom,
  mouthWidth: (t) => .0036 * Math.sin(Math.PI * (.08 + .84 * t)) ** .5,
  spots: [[-.008, .6, .004], [.01, .55, .0035]],
};

export const buildMunksDevilRay = () => buildManta(MUNKS);
