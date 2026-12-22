/** The rays of the bottom: a thin flat disc with a low broad body, the eyes standing up out of its back in two mounds with a big breathing hole behind each, and a stout-rooted tail. */
import type { RGB } from './kit';
import { area, lay } from './draw';
import { buildRay, underside, type Edge, type Ray } from './ray-kit';
import type { Points } from './shark';

export type Stingray = {
  lead: Edge; trail: Edge; nose: number; rear: number; high: number;
  /** The mounds the eyes stand in. */
  eye: { x: number; z: number; mound: number; high: number; radius: number; iris: RGB; rim: RGB };
  top: (x: number, z: number) => RGB; hole: RGB; lip: RGB; belly: RGB; margin: RGB; line: RGB; rim?: number;
  tail: Ray['tail']; joints: readonly number[]; pelvic: NonNullable<Ray['pelvics']>; dorsals?: Ray['dorsals']; extra?: Ray['extra']; wing?: Points; lie?: Points; /** Its disc is stiff and it swims with its tail (an electric ray). */ stiff?: boolean;
};

export function buildStingray(s: Stingray) {
  const { eye, nose, rear, high } = s, long = nose - rear, at = (t: number) => nose - long * t, lead = s.lead, under = underside({ belly: s.belly, margin: s.margin, line: s.line, mouth: at(.17), gills: at(.28), apart: .075, width: .05, rim: s.rim ?? .05 });
  const edge = (x: number, z: number) => Math.min(.5 - x, typeof lead === 'function' ? lead(x) - z : .5, typeof s.trail === 'function' ? z - s.trail(x) : .5);
  const hole = area([[eye.x + .012, eye.z - eye.mound * .55], [eye.x + .02, eye.z - eye.mound * 1.1], [eye.x + .01, eye.z - eye.mound * 1.75], [eye.x - .004, eye.z - eye.mound * 1.5], [eye.x - .004, eye.z - eye.mound * .8]]);
  return buildRay({
    lead, trail: s.trail, lie: s.lie ?? [[0, 0], [.2, -.002], [.5, -.01]],
    back: [[rear, high * .16], [at(.92), high * .28], [at(.78), high * .62], [at(.55), high], [at(.38), high * .98], [at(.24), high * .72], [at(.1), high * .3], [at(.03), high * .1], [nose, .003]],
    belly: [[rear, .004], [at(.8), high * .2], [at(.5), high * .3], [at(.2), high * .22], [nose, .003]], breadth: [[rear, .035], [at(.88), .07], [at(.6), .16], [at(.35), .19], [at(.12), .16], [nose, .12]],
    wing: s.wing ?? [[0, .006], [.2, .012], [.38, .008], [.5, .001]], bumps: [{ x: eye.x, z: eye.z, r: eye.mound, h: eye.high }, { x: eye.x + .008, z: eye.z - eye.mound * 1.15, r: eye.mound * .8, h: -eye.high * .3 }],
    across: [[0, 0], [.1, .025], [.2, .05], [.3, .076], [.4, .104], [.5, .15], [.6, .215], [.7, .29], [.8, .365], [.87, .419], [.93, .463], [1, .5]],
    top: (x, z) => lay(lay(s.top(x, z), s.lip, hole(x, z) + .007, .004, .7), s.hole, hole(x, z), .0025), bottom: (x, z) => under(x, z, edge(x, z)),
    eyes: { x: eye.x + eye.mound * .42, z: eye.z + eye.mound * .12, radius: eye.radius, out: [1, .75, .3], iris: eye.iris, rim: eye.rim, bar: true },
    tail: s.tail, joints: { wing: [.075, .15, .23, .31, .39], tail: s.joints }, rim: s.stiff ? undefined : { hinge: .11, from: at(.06), to: at(.94) }, pelvics: s.pelvic, dorsals: s.dorsals, extra: s.extra, head: { from: at(.3), lobes: [.04, 0, at(.05)] }, texels: [250, 230], rows: 17,
  });
}
/** Half an oval a hair wider than the disc, so its sides end round rather than in points, `power` 2 for a round one and more for a squarer. */
export const oval = (middle: number, long: number, power = 2, wide = .506): ((a: number) => number) => (a) => middle + long * Math.max(0, 1 - Math.min(1, a / wide) ** power) ** (1 / power);
