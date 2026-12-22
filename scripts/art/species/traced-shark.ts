/**
 * Sharks drawn from their side view (fish.ts, draw.ts): the body's outline, the thick fins by their front and trailing edges, the gill
 * slits, the mouth under the snout and the eye, each traced from photographs of the species.
 */
import type { SharkRig } from '../../../src/lib/marine-rigs';
import { hex, type RGB } from './kit';
import { fishContext, type FishContext, type FishShape } from './fish';
import type { Points } from './shark';

type Edges = { front: Points; trail: Points; thickness?: number };
export type SharkPart = 'dorsal' | 'dorsal2' | 'anal' | 'pelvic' | 'pectoral' | 'tail';
export type TracedShark = Omit<FishShape, 'rig'> & {
  rig: SharkRig;
  dorsal: Edges; dorsal2?: Edges; anal?: Edges;
  /** Lobe to lobe, from the lower's tip up. */
  tail: Edges & { upperPivot?: number; lowerPivot?: number };
  /** Drawn flat, as [back along the body, out from it] from `root` (in the side view). */
  pectoral: Edges & { root: readonly [number, number]; droop: number; sweep?: number; curl?: number; twist?: number };
  pelvic?: Edges & { root: readonly [number, number]; droop: number; sweep?: number };
  /** A fin's colour: `u` across it (front to trailing edge), `v` out to its tip, the place in the side view, and its lower face. */
  fin: (part: SharkPart, u: number, v: number, x: number, y: number, under: boolean) => RGB;
  eye: { at: readonly [number, number]; radius: number; rings: readonly (readonly [number, RGB])[]; pupil?: (x: number, y: number) => number };
  /** The gill slits: where the first and the last are, and how high up and down they run (each in the side view). */
  gills?: { from: number; to: number; count: number; top: number; bottom: number; lean?: number; width?: number; color: RGB };
  /** The mouth, an arc under the snout: how far back its middle and its corners are, and the angle round the body from the belly to a corner. */
  mouth?: { middle: number; corner: number; reach: number; width?: number; color: RGB };
  nostrils?: { at: number; color: RGB };
  extra?: (fish: FishContext) => void;
};

export function tracedShark(design: TracedShark) {
  const fish = fishContext(design), { fin } = design;
  fish.body();
  const upright = (part: SharkPart, edges: Edges, thickness: number, bone?: string) => fish.blade({ ...edges, thickness: edges.thickness ?? thickness, bone, paint: (u, v, x, y) => fin(part, u, v, x, y, false) });
  upright('dorsal', design.dorsal, .018, 'Dorsal');
  if (design.dorsal2) upright('dorsal2', design.dorsal2, .009);
  if (design.anal) upright('anal', design.anal, .009);
  const pectorals = fish.wings({ ...design.pectoral, thickness: design.pectoral.thickness ?? .016, bone: (left) => (left ? 'PectoralL' : 'PectoralR'), paint: (u, v, under) => fin('pectoral', u, v, 0, 0, under) });
  if (design.pelvic) fish.wings({ ...design.pelvic, thickness: design.pelvic.thickness ?? .009, stations: 7, chordPoints: 6, paint: (u, v, under) => fin('pelvic', u, v, 0, 0, under) });
  const tail = fish.forked({ ...design.tail, thickness: design.tail.thickness ?? .02, upperPivot: design.tail.upperPivot ?? .05, lowerPivot: design.tail.lowerPivot ?? .04, paint: (u, x, y) => fin('tail', u, 0, x, y, false) });
  fish.eye(design.eye);
  const { gills, mouth, nostrils } = design;
  if (gills) for (let i = 0; i < gills.count; i++) {
    const s = gills.from + (gills.to - gills.from) * i / Math.max(1, gills.count - 1), lean = gills.lean ?? .008;
    fish.ribbon(Array.from({ length: 8 }, (_, j) => { const t = j / 7, y = gills.top + (gills.bottom - gills.top) * t; return [s + lean * (t - .5) - .004 * Math.sin(Math.PI * t), fish.angle(s, y)] as const; }),
      (t) => (gills.width ?? .0016) * (.35 + .65 * Math.sin(Math.PI * t)), gills.color, .002);
  }
  if (mouth) fish.ribbon(Array.from({ length: 15 }, (_, i) => { const t = i / 14; return [mouth.middle + (mouth.corner - mouth.middle) * t ** 2, Math.PI - mouth.reach * t] as const; }),
    (t) => (mouth.width ?? .0022) * (1 - .4 * t), mouth.color, .002);
  if (nostrils) fish.ribbon([[nostrils.at, Math.PI - .75], [nostrils.at + .006, Math.PI - .95]], () => .0022, nostrils.color, .002);
  design.extra?.(fish);
  return fish.rigBones({ tail, pectorals });
}

/** A shark's dark eye in its thin pale rim, its pupil an upright slit where `slit` is under 1. */
export const sharkEye = (iris: string, rim: string, pupil = .5) => [[1, hex(rim)], [.86, hex(iris)], [pupil, hex('#040506')]] as const;
