/**
 * Leatherback turtle (Dermochelys coriacea): the giant, and the only sea turtle with no plates. A long, barrel-chested, lute-shaped back of dark leathery skin, seven pale-edged ridges running
 * the length of it to a point behind; a thick neck and a big, blunt, triangular head; enormous, clawless front flippers, as long as its shell. Blue-black, spattered
 * all over with white, a pink spot on the crown. Shaped and coloured from photographs of it swimming.
 */
import { hex, mix, smoothstep, type RGB } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { buildTurtle, type Plate } from './turtle-kit';

const BLACK = hex('#23272f'), SLATE = hex('#4b545f'), PALE = hex('#c8d0d2'), WHITE = hex('#f0f3f1'), PINK = hex('#d88a8c'), RIDGE = [0, .27, .54, .82];

/** White flecks of all sizes, thicker in places. */
const spatter = (x: number, y: number, c: RGB, more = 0): RGB => {
  const thick = .5 * mottle(x * 7, y * 7, 3) + more, a = scattered(x / .021, y / .021, 5, .95), b = scattered(x / .011, y / .011, 9, .95);
  return lay(lay(c, PALE, .14 + .16 * a.own + .16 * thick - a.near, .09, .85), WHITE, .1 + .1 * b.own + .16 * thick - b.near, .1, .8);
};
const shell = (p: Plate): RGB => {
  let c = mix(BLACK, SLATE, .7 * smoothstep(-.3, .4, mottle(p.x * 9, p.z * 6, 6)));
  c = spatter(p.x, p.z, c);
  const off = Math.min(...RIDGE.map((at) => Math.abs(p.rim - at)));
  c = mix(c, BLACK, .5 * smoothstep(.07, .03, off));
  return mix(c, mix(PALE, SLATE, .25 + .3 * lumps(p.z * 40, p.rim * 9, 2)), .85 * smoothstep(.026, .01, off));
};

export const buildLeatherbackTurtle = () => buildTurtle({
  outline: [[0, .02], [.015, .1], [.05, .168], [.12, .218], [.22, .248], [.33, .254], [.45, .243], [.57, .216], [.69, .173], [.8, .12], [.9, .066], [.97, .024], [1, .003]],
  front: .27, back: -.46, height: [[0, .03], [.05, .078], [.14, .112], [.28, .132], [.44, .13], [.6, .11], [.78, .072], [.92, .032], [1, .004]], round: .62,
  ridges: { at: RIDGE, height: .011 },
  shell, seam: { color: hex('#c8d0d2'), width: .002 }, belly: hex('#c4b9bd'), bellySeam: hex('#5a5560'),
  head: {
    top: [[.16, .052], [.23, .058], [.29, .062], [.35, .066], [.4, .061], [.44, .047], [.47, .026], [.488, .004]],
    bottom: [[.16, -.054], [.23, -.056], [.29, -.055], [.35, -.054], [.4, -.051], [.44, -.046], [.47, -.037], [.488, -.026]],
    wide: [[.16, .062], [.23, .064], [.29, .067], [.35, .073], [.4, .065], [.44, .049], [.47, .03], [.488, .003]],
    eye: [.412, .012], eyeSize: .017, mouth: [[.487, -.012], [.465, -.022], [.44, -.017], [.41, -.03], [.375, -.028], [.35, -.02]], hook: .008,
  },
  skin: { scale: hex('#2b3039'), seam: hex('#c8d0d2'), below: hex('#cfb9bb'), beak: hex('#59616b'), beakStreak: hex('#e3e8e6'), iris: hex('#15161a'), neck: hex('#454b55') },
  scales: { head: 0, flipper: 0 },
  speckle: (x, y, c) => { const spots = spatter(x, y, mix(c, hex('#4b545f'), .5 * smoothstep(-.2, .4, mottle(x * 8, y * 8, 4))), -.02); return lay(spots, PINK, .012 - Math.hypot(x - 3.455, y), .006, x > 3 ? .85 : 0); },
  frontFlipper: {
    le: [[.14, -.008, .22], [.28, -.014, .265], [.45, -.024, .23], [.61, -.034, .09], [.74, -.044, -.12]], te: [[.19, -.022, .06], [.31, -.026, .115], [.45, -.032, .08], [.59, -.04, -.03], [.74, -.044, -.12]], shoulder: [.2, -.02, .12], elbow: [.48, -.032, .06], thickness: .05,
  },
  rearFlipper: { le: [[.1, -.018, -.29], [.2, -.022, -.32], [.265, -.026, -.4], [.26, -.028, -.485]], te: [[.07, -.022, -.38], [.13, -.025, -.43], [.19, -.027, -.475], [.26, -.028, -.485]], root: [.12, -.02, -.34] },
});
