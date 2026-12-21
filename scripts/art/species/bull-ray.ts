/**
 * Bull ray (Aetomylaeus bovinus), the duckbill ray of the Mediterranean and the eastern Atlantic: a long, flat, pale bill beneath a high brow; warm brown above, crossed by pale blue-grey bars that run
 * from wing to wing; white below the eye and beneath, its wings edged in white, and a tail as pale as its belly. Traced from photographs from the side and from above.
 */
import { hex, mix, smoothstep } from './kit';
import { any, lay, lumps, stroke } from './draw';
import { buildEagle } from './eagle-ray-kit';

const TOP = hex('#8a6243'), DEEP = hex('#6d4a32'), BAR = hex('#bfb6ac'), WHITE = hex('#f5f3ee');
const bars = any(...[.12, .07, .02, -.03, -.08, -.13].map((z, i) => stroke([[.012, z], [.09, z + .012], [.18, z - .004 - .004 * i], [.29, z - .045 - .004 * i]], (t) => .0085 * (1 - .5 * t))));
const back = (x: number, z: number) => {
  let c = mix(mix(TOP, DEEP, .55 * smoothstep(.22, .48, x)), DEEP, .3 * smoothstep(-.2, .5, lumps(x * 10, z * 10, 5)));
  c = lay(c, BAR, bars(x, z) + .0045 * lumps(x * 30, z * 45, 8), .0085, .62);
  return lay(c, hex('#dcd2c5'), z - .24, .014);
};

export const buildBullRay = () => buildEagle({
  lead: [[0, .315], [.02, .312], [.04, .296], [.054, .26], [.062, .215], [.07, .18], [.085, .158], [.12, .15], [.2, .146], [.28, .134], [.38, .098], [.46, .036], [.5, -.02]],
  trail: [[0, -.245], [.04, -.24], [.08, -.222], [.15, -.182], [.25, -.128], [.34, -.086], [.42, -.056], [.47, -.036], [.5, -.024]], nose: .315, rear: -.245,
  head: { wide: .058, from: .16, high: .05, deep: .026, bill: .078 },
  top: back, belly: WHITE, margin: hex('#b9ab9c'), line: hex('#8f8478'), cheek: .05,
  eye: { z: .2, radius: .0125, iris: hex('#54371f'), rim: hex('#d8cfc2') },
  tail: { length: .95, radius: .0095, joints: [-.34, -.6, -.86], paint: (t, under) => mix(mix(hex('#c9bfb2'), hex('#6e6258'), .8 * smoothstep(.25, .8, t)), WHITE, .6 * smoothstep(.5, .9, under)) },
  dorsal: { back: -.028, long: .032, high: .03, paint: DEEP }, pelvic: { out: .034, back: .055, breadth: .04, paint: (x) => mix(TOP, BAR, .6 * smoothstep(.03, .05, x)) }, lie: [[0, 0], [.15, .002], [.3, 0], [.5, -.026]],
});
