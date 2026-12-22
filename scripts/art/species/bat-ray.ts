/**
 * Bat ray (Myliobatis californica): the eagle ray of California's kelp and bays. A thick, blunt, raised head with no bill to speak of, on heavy
 * wings shaped like a bat's; plain dark brown to olive-black above, white beneath, with a dark whip of a tail about as long as its wings are wide. Traced from a photograph from above.
 */
import { hex, mix, smoothstep } from './kit';
import { lumps, mottle } from './draw';
import { buildEagle } from './eagle-ray-kit';

const TOP = hex('#33291f'), WARM = hex('#574634'), DARK = hex('#1c1712');
const back = (x: number, z: number) => mix(mix(mix(TOP, WARM, .6 * smoothstep(-.35, .5, mottle(x * 11, z * 8, 4)) * smoothstep(.45, .1, x)), DARK, .65 * smoothstep(.2, .5, x + .04 * lumps(x * 12, z * 12, 3))), DARK, .5 * smoothstep(.02, .004, x) * smoothstep(.12, 0, z));

export const buildBatRay = () => buildEagle({
  lead: [[0, .25], [.03, .247], [.055, .232], [.07, .205], [.079, .17], [.09, .15], [.12, .138], [.2, .102], [.3, .046], [.4, -.022], [.47, -.08], [.5, -.122]],
  trail: [[0, -.262], [.05, -.25], [.1, -.215], [.2, -.17], [.3, -.15], [.4, -.142], [.47, -.137], [.5, -.128]], nose: .25, rear: -.262,
  head: { wide: .072, from: .14, high: .054, deep: .03, bill: .022 },
  top: back, belly: hex('#f4f1e9'), margin: hex('#6b5d4e'), line: hex('#7a6c60'), cheek: .072,
  eye: { z: .186, radius: .0125, iris: hex('#6a4d22'), rim: hex('#1c140d') },
  tail: { length: .72, radius: .011, joints: [-.3, -.46, -.66], paint: (_t, under) => mix(hex('#1f1a15'), hex('#6b6055'), .4 * smoothstep(.75, 1, under)) },
  dorsal: { back: .02, long: .034, high: .024, paint: DARK }, pelvic: { out: .034, back: .055, breadth: .042, paint: TOP },
});
