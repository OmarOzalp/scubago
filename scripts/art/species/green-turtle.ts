/**
 * Green sea turtle (Chelonia mydas): a broad, smooth, heart-shaped shell whose plates (five down the middle, four a side, a ring round the edge) meet in thin pale seams, each
 * streaked outward from its corner in brown, cream and gold like a sunburst; a small, round, blunt head; long front flippers and short rear ones tiled with dark scales
 * between cream seams; pale yellow beneath. Shaped and coloured from photographs of it swimming.
 */
import { hex, mix, smoothstep, type RGB } from './kit';
import { lumps } from './draw';
import { buildTurtle, sunburst, type Plate } from './turtle-kit';

const BROWN = hex('#8a5a34'), DARK = hex('#4b2f1c'), GOLD = hex('#c79a4e'), CREAM = hex('#efe3b0'), OLIVE = hex('#8c8246');

const shell = (p: Plate): RGB => {
  const ray = sunburst(p, 26, p.kind === 'marginal' ? 7 : 3), r = Math.hypot(p.dx, p.dz);
  let c = mix(BROWN, OLIVE, .45 + .4 * lumps(p.x * 7 + 3, p.z * 7, 5));
  c = mix(c, DARK, .85 * smoothstep(.56, .34, ray));
  c = mix(c, GOLD, .7 * smoothstep(.56, .72, ray));
  // The cream runs out from the plate's corner and breaks up toward its edge.
  c = mix(c, CREAM, .85 * smoothstep(.7, .84, ray + .1 * lumps(p.x * 40, p.z * 40, 8)) * smoothstep(.0, .03, r));
  return mix(c, BROWN, .5 * smoothstep(.035, 0, r));
};

export const buildGreenTurtle = () => buildTurtle({
  outline: [[0, .012], [.015, .09], [.05, .175], [.12, .248], [.22, .294], [.33, .312], [.45, .308], [.57, .286], [.69, .245], [.8, .186], [.9, .112], [.97, .05], [1, .006]],
  front: .29, back: -.42, height: [[0, .012], [.05, .05], [.15, .09], [.3, .118], [.45, .122], [.6, .11], [.78, .078], [.92, .036], [1, .008]],
  plates: { middle: [[.07, .058], [.15, .094], [.225, .064], [.31, .102], [.39, .066], [.475, .1], [.55, .06], [.635, .086], [.71, .046], [.785, .064], [.87, .034]], seams: [[.31, .3], [.475, .5], [.635, .7]], ring: .86, edge: 12 },
  shell, seam: { color: hex('#f1e8c6'), width: .0024 }, belly: hex('#f1e6b8'), bellySeam: hex('#d3c284'),
  head: {
    top: [[.17, .032], [.24, .046], [.3, .054], [.36, .057], [.41, .05], [.445, .036], [.468, .018], [.48, -.004]],
    bottom: [[.17, -.036], [.24, -.044], [.3, -.046], [.36, -.045], [.41, -.043], [.445, -.039], [.468, -.033], [.48, -.026]],
    wide: [[.17, .04], [.24, .05], [.3, .06], [.36, .063], [.41, .054], [.445, .04], [.468, .024], [.48, .003]],
    eye: [.404, .02], eyeSize: .0185, mouth: [[.478, -.014], [.455, -.019], [.425, -.021], [.39, -.017], [.37, -.011]],
  },
  skin: { scale: hex('#4a3a26'), scale2: hex('#7a5130'), seam: hex('#efe4bd'), below: hex('#efe4c0'), beak: hex('#b89f6b'), beakStreak: hex('#5b472b'), iris: hex('#241d18'), neck: hex('#8f8156') },
  scales: { head: .026, flipper: .034 },
  frontFlipper: {
    le: [[.15, -.008, .235], [.29, -.014, .262], [.43, -.022, .2], [.55, -.03, .07], [.645, -.036, -.1]], te: [[.2, -.022, .075], [.31, -.026, .115], [.42, -.03, .075], [.53, -.034, -.02], [.645, -.036, -.1]], shoulder: [.2, -.02, .12], elbow: [.44, -.03, .06],
  },
  rearFlipper: { le: [[.12, -.018, -.29], [.21, -.022, -.33], [.262, -.026, -.41], [.255, -.028, -.475]], te: [[.1, -.022, -.38], [.15, -.025, -.425], [.2, -.027, -.465], [.255, -.028, -.475]], root: [.13, -.02, -.34] },
  claws: [.55],
});
