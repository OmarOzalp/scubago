/**
 * Olive ridley turtle (Lepidochelys olivacea): the smallest of the sea turtles, nearly as wide as it is long. A round, high, flat-topped shell of plain olive grey with many narrow plates, six
 * or more a side; a broad, triangular, large-eyed head with a hooked beak; grey-olive skin scaled in paler lines, cream beneath.
 * Shaped and coloured from photographs of it on the beach and in the water.
 */
import { hex, mix, smoothstep, type RGB } from './kit';
import { lumps, mottle } from './draw';
import { buildTurtle, sunburst, type Plate } from './turtle-kit';

const OLIVE = hex('#7f8157'), GREY = hex('#a3a184'), DARK = hex('#4e5038'), MOSS = hex('#9aa24a');

const shell = (p: Plate): RGB => {
  const ray = sunburst(p, 14, 8), rings = .5 + .5 * Math.sin(p.seam * 620);
  let c = mix(OLIVE, GREY, .7 * smoothstep(.45, .75, ray));
  c = mix(c, DARK, .7 * smoothstep(.05, .45, mottle(p.x * 10, p.z * 10, 5)));
  c = mix(c, MOSS, .45 * smoothstep(.1, .45, mottle(p.x * 15 + 3, p.z * 15, 9)));
  // Growth rings, faint, inside each seam.
  return mix(c, DARK, .16 * rings * smoothstep(.04, .01, p.seam) + .2 * smoothstep(.1, .5, lumps(p.x * 44, p.z * 44, 3)));
};

export const buildOliveRidleyTurtle = () => buildTurtle({
  outline: [[0, .014], [.012, .11], [.045, .205], [.11, .275], [.21, .32], [.33, .338], [.46, .334], [.59, .31], [.71, .264], [.82, .196], [.91, .118], [.97, .054], [1, .008]],
  front: .26, back: -.42, height: [[0, .014], [.05, .064], [.13, .112], [.25, .138], [.42, .142], [.6, .13], [.78, .092], [.92, .044], [1, .008]], round: .46, teeth: .045,
  plates: { middle: [[.06, .05], [.13, .068], [.2, .05], [.28, .07], [.36, .05], [.445, .068], [.52, .046], [.6, .06], [.68, .036], [.76, .048], [.86, .026]], seams: [[.13, .13], [.25, .25], [.37, .38], [.49, .51], [.6, .64], [.7, .75]], ring: .87, edge: 14 },
  shell, seam: { color: hex('#c9c6a2'), width: .002 }, belly: hex('#f0ebcf'), bellySeam: hex('#c9c39a'),
  head: {
    top: [[.15, .034], [.22, .048], [.28, .058], [.35, .062], [.4, .056], [.44, .042], [.47, .022], [.488, 0]],
    bottom: [[.15, -.036], [.22, -.046], [.28, -.049], [.35, -.048], [.4, -.046], [.44, -.041], [.47, -.034], [.488, -.026]],
    wide: [[.15, .042], [.22, .054], [.28, .067], [.35, .071], [.4, .06], [.44, .043], [.47, .026], [.488, .003]],
    eye: [.405, .022], eyeSize: .021, mouth: [[.487, -.012], [.46, -.018], [.425, -.022], [.39, -.019], [.365, -.012]], hook: .02,
  },
  skin: { scale: hex('#6d6b4c'), scale2: hex('#85805a'), seam: hex('#dcd6b2'), below: hex('#efe9cd'), beak: hex('#b6ab7c'), beakStreak: hex('#8a5f38'), iris: hex('#2b2b28'), neck: hex('#a39c78') },
  scales: { head: .029, flipper: .03 },
  frontFlipper: {
    le: [[.15, -.008, .22], [.29, -.014, .255], [.42, -.022, .2], [.53, -.03, .08], [.62, -.036, -.08]], te: [[.21, -.022, .06], [.31, -.026, .1], [.42, -.03, .06], [.525, -.034, -.02], [.62, -.036, -.08]], shoulder: [.2, -.02, .12], elbow: [.43, -.03, .06],
  },
  rearFlipper: { le: [[.13, -.018, -.28], [.23, -.022, -.32], [.285, -.026, -.4], [.275, -.028, -.475]], te: [[.11, -.022, -.37], [.165, -.025, -.42], [.22, -.027, -.462], [.275, -.028, -.475]], root: [.13, -.02, -.34] },
  claws: [.48, .62],
});
