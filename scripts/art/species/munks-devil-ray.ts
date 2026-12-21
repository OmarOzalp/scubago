/**
 * Munk's devil ray (Mobula munkiana): the little devil ray of the Sea of Cortez that gathers in thousands and leaps. Broad, triangular wings on a narrow head with two short lobes; plain lavender
 * grey, almost mauve, above, with a faint dark collar and a dark edge along the wings, white beneath.
 * Traced from a photograph of it over the sand at night.
 */
import { hex, mix, smoothstep } from './kit';
import { lay, lumps, stroke } from './draw';
import { buildManta } from './manta-kit';

const collar = stroke([[.0, .11], [.05, .108], [.1, .092], [.14, .07]], .012), DUSK = hex('#4c4a62'), PALE = hex('#a9a8c6');

export const buildMunksDevilRay = () => buildManta({
  lead: [[0, .222], [.035, .224], [.05, .226], [.06, .212], [.07, .186], [.085, .164], [.13, .146], [.2, .12], [.29, .076], [.38, .02], [.45, -.04], [.5, -.098]],
  trail: [[0, -.244], [.03, -.238], [.07, -.214], [.13, -.176], [.2, -.146], [.29, -.122], [.38, -.112], [.45, -.107], [.5, -.102]],
  back: hex('#63607f'), sheen: hex('#8684a8'), belly: hex('#f6f4f5'), margin: hex('#8b879f'), eye: hex('#1f1a1c'), mouth: hex('#3b394b'),
  marks: (x, z, c) => {
    c = lay(c, DUSK, collar(x, z), .012, .6);
    c = mix(c, PALE, .4 * smoothstep(-.1, .4, lumps(x * 5 + 2, z * 5, 7)) * smoothstep(.05, .2, x));
    return mix(c, DUSK, .6 * smoothstep(.02, .005, z + .11 + .08 * Math.max(0, .2 - x)) * smoothstep(.12, .25, x));
  },
  lobe: { x: .055, long: .05, wide: .02, tip: hex('#c9c6d6') }, tail: .42,
});
