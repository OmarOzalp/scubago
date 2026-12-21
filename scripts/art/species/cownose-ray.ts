/**
 * Cownose ray (Rhinoptera bonasus): named for its face, a square, high forehead indented in the middle over a two-lobed snout, the cow's nose. Golden brown wings, long, swept and sharply pointed, hollow behind;
 * white beneath; a thin brown tail. It flies in schools of hundreds. Traced from a photograph from above.
 */
import { hex, mix, smoothstep } from './kit';
import { lay, lumps, mottle, stroke } from './draw';
import { buildEagle } from './eagle-ray-kit';

const TOP = hex('#8d6b45'), GOLD = hex('#a68252'), DARK = hex('#634a2f'), line = stroke([[0, .2], [.03, .188], [.055, .17]], .0022);
const back = (x: number, z: number) => {
  let c = mix(TOP, GOLD, .6 * smoothstep(-.6, .7, mottle(x * 6, z * 6, 6)) * smoothstep(.4, .1, x));
  c = mix(c, DARK, .7 * smoothstep(.24, .5, x + .03 * lumps(x * 14, z * 14, 2)));
  c = mix(c, DARK, .45 * smoothstep(.014, .002, x) * smoothstep(.15, .05, z));
  c = lay(c, DARK, line(x, z), .003, .5);
  return mix(c, hex('#b98c6c'), .5 * smoothstep(.27, .3, z));
};

export const buildCownoseRay = () => buildEagle({
  lead: [[0, .278], [.018, .287], [.045, .304], [.07, .302], [.09, .28], [.098, .24], [.1, .2], [.106, .165], [.125, .142], [.17, .11], [.22, .074], [.33, -.012], [.44, -.1], [.5, -.162]],
  trail: [[0, -.262], [.055, -.252], [.11, -.224], [.16, -.2], [.22, -.186], [.33, -.176], [.44, -.17], [.5, -.168]], nose: .305, rear: -.262,
  head: { wide: .092, from: .15, high: .046, deep: .028, bill: .05 },
  top: back, belly: hex('#f6f1e6'), margin: hex('#a18a62'), line: hex('#94826a'), cheek: .093,
  eye: { z: .212, radius: .0115, iris: hex('#8a6530'), rim: hex('#4d3820') },
  tail: { length: .8, radius: .0085, joints: [-.36, -.6, -.86], paint: (_t, under) => mix(hex('#5b4530'), hex('#a08a6c'), .4 * smoothstep(.75, 1, under)) },
  dorsal: { back: .004, long: .034, high: .024, paint: DARK }, pelvic: { out: .034, back: .055, breadth: .04, paint: TOP }, crease: [{ x: 0, z: .262, r: .022, h: -.016 }, { x: .052, z: .245, r: .034, h: .008 }],
});
