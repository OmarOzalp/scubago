/** The eagle rays: long pointed wings swept from a deep body, a head of its own standing out ahead of them with the eyes at its sides, a whip of a tail much longer than the body. */
import type { RGB } from './kit';
import { lay } from './draw';
import { buildRay, underside, type Edge, type Ray } from './ray-kit';
import type { Points } from './shark';

export type EagleRay = {
  lead: Edge; trail: Edge; nose: number; rear: number;
  /** The head: half its breadth, where it leaves the wings, how high its brow stands and how deep its jaw hangs, how long the bill ahead of the brow. */
  head: { wide: number; from: number; high: number; deep: number; bill: number };
  top: (x: number, z: number) => RGB; belly: RGB; margin: RGB; line: RGB;
  /** The head's side below this line (out from the middle) is the belly's colour. */
  cheek?: number;
  eye: { z: number; radius: number; iris: RGB; rim: RGB; y?: number };
  tail: { length: number; radius: number; joints: readonly number[]; paint: (t: number, under: number) => RGB };
  dorsal: { back: number; long: number; high: number; paint: RGB }; pelvic: { out: number; back: number; breadth: number; paint: RGB | ((x: number, z: number) => RGB) };
  lie?: Points; crease?: Ray['bumps'];
};

export function buildEagle(e: EagleRay) {
  const { head, nose, rear } = e, under = underside({ belly: e.belly, margin: e.margin, line: e.line, mouth: nose - head.bill - .045, gills: head.from - .02, apart: .042, width: .042 });
  const edge = typeof e.lead === 'function' ? undefined : e.lead, brow = nose - head.bill;
  return buildRay({
    lead: e.lead, trail: e.trail, lie: e.lie ?? [[0, 0], [.15, 0], [.3, -.006], [.5, -.02]],
    back: [[rear, .007], [rear + .07, .02], [rear + .16, .038], [-.02, .05], [.08, .05], [head.from, head.high * 1.02], [brow - .045, head.high], [brow - .015, head.high * .72], [brow + .008, head.high * .34], [nose - .012, .009], [nose, .004]],
    belly: [[rear, .003], [rear + .08, .012], [-.04, .024], [.08, .03], [head.from, head.deep], [brow - .03, head.deep * .9], [brow + .01, head.deep * .5], [nose - .01, .008], [nose, .003]],
    breadth: [[rear, .035], [rear + .1, .07], [-.02, .1], [.08, .1], [head.from, head.wide * 1.12], [brow, head.wide * 1.06], [nose, head.wide]], square: [[.04, 2], [head.from + .02, 4.5], [nose, 5]],
    wing: [[0, .012], [.07, .028], [.13, .03], [.2, .02], [.32, .011], [.43, .006], [.5, .002]], bumps: e.crease,
    across: [[0, 0], [.1, .025], [.2, head.wide * .68], [.29, head.wide * .92], [.36, head.wide * 1.05], [.43, head.wide * 1.28], [.56, .155], [.7, .25], [.85, .375], [.94, .455], [1, .5]],
    top: (x, z) => (e.cheek !== undefined && z > head.from + .008 ? lay(e.top(x, z), e.belly, Math.min(x - e.cheek, (z - head.from - .02) * .6), .004) : e.top(x, z)),
    bottom: (x, z) => under(x, z, Math.min(edge ? .5 - x : .5, x > .1 ? z - (rear + .12) + .1 : .2)),
    eyes: { x: head.wide + .002, z: e.eye.z, y: e.eye.y ?? head.high * .32, radius: e.eye.radius, out: [1, .12, .2], iris: e.eye.iris, rim: e.eye.rim },
    tail: { from: rear + .012, length: e.tail.length, radius: e.tail.radius, taper: .75, paint: e.tail.paint, spine: { at: .1, length: .07, color: [.72, .68, .58] } },
    joints: { wing: [.075, .15, .23, .31, .39], tail: e.tail.joints }, pelvics: { at: rear + .035, ...e.pelvic },
    dorsals: [{ at: rear - e.dorsal.back, long: e.dorsal.long, high: e.dorsal.high, lean: e.dorsal.long * .8, paint: () => e.dorsal.paint }],
    head: { from: head.from, lobes: [head.wide * .5, 0, brow] }, texels: [240, 220], rows: 19,
  });
}
