/** The mantas and the devil ray: broad, pointed, swept wings, a wide mouth at the very front between two rolled lobes, a whip of a tail with a small fin at its root. */
import { mix, smoothstep, type RGB } from './kit';
import { any, area, lay, lumps, stroke, type XY } from './draw';
import { buildRay, lobes, type Ray } from './ray-kit';
import type { Points } from './shark';

export type Manta = {
  lead: Points; trail: Points;
  back: RGB; sheen: RGB; belly: RGB; margin: RGB; eye: RGB;
  /** What is painted on the back over its plain colour, and on the belly. */
  marks: (x: number, z: number, c: RGB) => RGB; under?: (x: number, z: number, c: RGB) => RGB;
  /** The lobes: how far out, how long and how deep. */
  lobe: { x: number; long: number; wide: number; tip: RGB };
  mouth: RGB; head?: number; tail: number; depth?: number;
};

export function buildManta(m: Manta) {
  const front = m.lead[0][1], gills = Array.from({ length: 5 }, (_, i) => stroke([[.028, front - .075 - .026 * i], [.045, front - .073 - .026 * i], [.064, front - .078 - .026 * i]] as XY[], (t) => .0022 * Math.sin(Math.PI * (.1 + .8 * t)))), slits = any(...gills);
  const mouth = area([[-.01, front + .01], [.05, front + .012], [.066, front - .002], [.05, front - .012], [0, front - .014], [-.01, front - .014]]), depth = m.depth ?? 1;
  return buildRay({
    lead: m.lead, trail: m.trail,
    back: [[-.26, .006], [-.18, .018], [-.08, .032], [.03, .042], [.12, .042], [.18, .032], [.24, .02]].map(([z, y]) => [z, y * depth] as const),
    belly: [[-.26, .003], [-.18, .012], [-.05, .024], [.08, .034], [.16, .034], [.2, .026], [.24, .016]].map(([z, y]) => [z, y * depth] as const),
    breadth: [[-.24, .04], [-.1, .085], [.05, .11], [.15, .1], [.22, .09]], wing: [[0, .012], [.08, .024], [.16, .021], [.3, .012], [.42, .007], [.5, .002]], lie: [[0, 0], [.3, -.004], [.5, -.022]],
    top: (x, z) => {
      let c = mix(m.back, m.sheen, .35 * smoothstep(-.2, .5, lumps(x * 7, z * 7, 3)) + .25 * smoothstep(.1, .45, x));
      c = m.marks(x, z, c);
      return mix(c, m.back, .7 * smoothstep(.02, .0, Math.abs(x)) * smoothstep(.1, -.05, z));
    },
    bottom: (x, z) => {
      let c = m.belly;
      c = mix(c, m.margin, smoothstep(.3, .5, x + .05 * lumps(x * 9, z * 9, 2)) * .85);
      c = m.under?.(x, z, c) ?? c;
      c = lay(c, m.margin, slits(x, z), .0016, .95);
      return lay(c, m.mouth, mouth(x, z), .003);
    },
    eyes: { x: m.lobe.x + .012, z: front - .03, y: .004, radius: .0105, out: [1, .12, .25], iris: m.eye, rim: m.back },
    tail: { from: m.trail[0][1] + .015, length: m.tail, radius: .0085, taper: 1, paint: (_t, under) => mix(m.back, m.belly, .25 * smoothstep(.7, 1, under)) },
    joints: { wing: [.085, .16, .24, .32, .4], tail: [m.trail[0][1] + .02, m.trail[0][1] - .35 * m.tail, m.trail[0][1] - .65 * m.tail] },
    pelvics: { at: m.trail[0][1] + .03, out: .032, back: .055, breadth: .03, paint: m.back }, dorsals: [{ at: m.trail[0][1] + .045, long: .032, high: .026, lean: .018, paint: () => m.back }],
    head: { from: front - .1, lobes: [m.lobe.x, .002, front + .004] }, texels: [230, 200],
    extra: lobes({ x: m.lobe.x, z: front - .004, long: m.lobe.long, wide: m.lobe.wide, paint: (v, inner) => mix(inner ? mix(m.back, m.belly, .5) : m.back, m.lobe.tip, smoothstep(.35, .8, v)) }),
  } satisfies Ray);
}
