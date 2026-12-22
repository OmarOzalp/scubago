/**
 * Loggerhead turtle (Caretta caretta): the one with the big head. A massive, broad, square-jawed head on a thick neck; a heart-shaped, red-brown shell, longer than wide, with five plates a
 * side and a warm orange edge; stout, short front flippers with two claws. Rusty brown above with yellow-orange seams, creamy yellow
 * beneath. Shaped and coloured from photographs of it on the reef.
 */
import { hex, mix, smoothstep, type RGB } from './kit';
import { lumps, mottle } from './draw';
import { buildTurtle, sunburst, type Plate } from './turtle-kit';

const RED = hex('#94462a'), BROWN = hex('#5e3020'), TAN = hex('#c98a56'), ALGAE = hex('#8d8462'), ORANGE = hex('#e28a3c');

const shell = (p: Plate): RGB => {
  const ray = sunburst(p, 20, 5);
  let c = mix(RED, BROWN, .9 * smoothstep(.55, .25, ray));
  c = mix(c, TAN, .7 * smoothstep(.62, .82, ray));
  c = mix(c, ALGAE, .55 * smoothstep(.0, .4, mottle(p.x * 8, p.z * 8, 7)) * smoothstep(.8, .3, p.rim));
  c = mix(c, BROWN, .4 * smoothstep(.1, .4, lumps(p.x * 34, p.z * 34, 3)));
  return p.kind === 'marginal' ? mix(c, ORANGE, .7 * smoothstep(.86, .99, p.rim)) : c;
};

export const buildLoggerheadTurtle = () => buildTurtle({
  outline: [[0, .014], [.015, .1], [.05, .182], [.12, .242], [.22, .278], [.33, .29], [.45, .282], [.57, .26], [.69, .22], [.8, .166], [.9, .102], [.97, .046], [1, .008]],
  front: .25, back: -.45, height: [[0, .014], [.05, .056], [.15, .102], [.28, .13], [.42, .134], [.58, .12], [.76, .084], [.92, .038], [1, .008]], round: .58, teeth: .07,
  plates: { middle: [[.06, .062], [.14, .088], [.21, .062], [.29, .092], [.37, .062], [.455, .09], [.53, .056], [.615, .078], [.69, .042], [.77, .058], [.86, .03]], seams: [[.14, .15], [.29, .3], [.455, .48], [.615, .67]], ring: .86, edge: 13 },
  shell, seam: { color: hex('#e8b67c'), width: .0024 }, belly: hex('#f3dd9f'), bellySeam: hex('#d3a55c'),
  head: {
    top: [[.13, .042], [.2, .058], [.26, .072], [.33, .078], [.39, .072], [.435, .054], [.468, .028], [.485, .002]],
    bottom: [[.13, -.044], [.2, -.056], [.26, -.061], [.33, -.06], [.39, -.057], [.435, -.052], [.468, -.044], [.485, -.034]],
    wide: [[.13, .05], [.2, .066], [.26, .083], [.33, .089], [.39, .078], [.435, .058], [.468, .036], [.485, .004]],
    eye: [.395, .03], eyeSize: .021, mouth: [[.484, -.016], [.455, -.023], [.415, -.028], [.375, -.026], [.345, -.017]], hook: .012,
  },
  skin: { scale: hex('#7d3a20'), scale2: hex('#4a2a1c'), seam: hex('#f0c98a'), below: hex('#f4dfa8'), beak: hex('#d8a862'), beakStreak: hex('#7a5433'), iris: hex('#221712'), neck: hex('#c39a66') },
  scales: { head: .034, flipper: .034 },
  frontFlipper: {
    le: [[.15, -.008, .215], [.27, -.014, .25], [.39, -.022, .2], [.49, -.03, .08], [.565, -.036, -.07]], te: [[.2, -.022, .055], [.29, -.026, .095], [.39, -.03, .055], [.48, -.034, -.02], [.565, -.036, -.07]], shoulder: [.2, -.02, .12], elbow: [.4, -.03, .06], thickness: .05,
  },
  rearFlipper: { le: [[.12, -.018, -.29], [.22, -.022, -.33], [.275, -.026, -.41], [.265, -.028, -.48]], te: [[.1, -.022, -.38], [.155, -.025, -.43], [.21, -.027, -.47], [.265, -.028, -.48]], root: [.13, -.02, -.34] },
  claws: [.5, .66],
});
