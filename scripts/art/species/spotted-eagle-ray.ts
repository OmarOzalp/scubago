/**
 * Spotted eagle ray (Aetobatus): a night sky of white dots over a dark plum-black back, on long swept wings; a flat duck's bill of a snout under a rounded brow; white beneath; a black whip of a tail
 * twice as long as its body. Its dots are small and close over the head and wings' front, larger toward the back, and run on over the lobes beside its tail. Traced from a photograph from above.
 */
import { hex, mix, smoothstep } from './kit';
import { lay, lumps, scattered } from './draw';
import { buildEagle } from './eagle-ray-kit';

const NIGHT = hex('#1d141d'), PLUM = hex('#3d2630'), DOT = hex('#f7f5ec');
const back = (x: number, z: number) => {
  const c = mix(mix(NIGHT, PLUM, .75 * smoothstep(.3, .04, x) * smoothstep(-.3, .05, z)), NIGHT, .4 * smoothstep(-.2, .6, lumps(x * 9, z * 9, 2)));
  const size = .0285, { near, own } = scattered(x / size, z / size, 11, .5), r = (.135 + .04 * own) * (1 + .35 * smoothstep(.12, -.18, z)) * (1 - .45 * smoothstep(.17, .24, z));
  return lay(c, DOT, (r - near) * size, .0013, x < .003 ? 0 : 1);
};

export const buildSpottedEagleRay = () => buildEagle({
  lead: [[0, .29], [.02, .287], [.045, .27], [.06, .23], [.068, .19], [.078, .162], [.1, .148], [.14, .134], [.2, .108], [.3, .055], [.4, -.012], [.47, -.075], [.5, -.115]],
  trail: [[0, -.262], [.04, -.255], [.07, -.24], [.12, -.205], [.2, -.168], [.3, -.145], [.4, -.136], [.47, -.13], [.5, -.12]], nose: .29, rear: -.262,
  head: { wide: .062, from: .15, high: .044, deep: .026, bill: .055 },
  top: back, belly: hex('#f7f6f2'), margin: hex('#4a3a42'), line: hex('#6a5c60'), cheek: .056,
  eye: { z: .196, radius: .0115, iris: hex('#2b1d20'), rim: hex('#120c10') },
  tail: { length: .95, radius: .0095, joints: [-.32, -.52, -.78], paint: (_t, under) => mix(hex('#17110f'), hex('#5b4f50'), .4 * smoothstep(.75, 1, under)) },
  dorsal: { back: .012, long: .03, high: .02, paint: hex('#2a1c22') }, pelvic: { out: .036, back: .07, breadth: .042, paint: back },
});
