/**
 * Bony fishes, built from their side view: the back's and the belly's outlines traced from photographs of the species (x back from the snout
 * and y up, the fish about one unit long), how thick the body is along them, and each fin as a sheet between its base and its free edge.
 * The body is shark.ts's loft; its skin and fins are painted a texel at a time in the same side view (draw.ts), so a marking goes where
 * it is on the photograph.
 */
import { Vector3 } from 'three';
import { blendSkins, clamp, curve, fin, path, smoothstep, type RGB, type RGBA, type Skin } from './kit';
import { patch } from './patch';
import { sharkContext, type Points, type Profile, type SharkContext, type SharkDesign } from './shark';
import type { Cell } from './sheet';
import { MEDIAN_BONES, type SharkRig } from '../../../src/lib/marine-rigs';
import type { BoneSpec } from './export';

export type FishShape = {
  rig: SharkRig;
  /** The snout's place ahead of the model's middle. */
  nose: number;
  /** The outlines, from the snout's tip to where the body ends inside the tail fin: [x, y]. Both start at the snout. */
  back: Points; belly: Points;
  /** Half the body's thickness along it. */
  thick: Points;
  /** How high up between the belly and the back it is thickest (0 to 1; .5). */
  waist?: Profile;
  /** Its section above and below that: 2 an oval, less a wedge, more a box. */
  above?: Profile; below?: Profile;
  rings?: number; round?: number;
  /** Lumps in its skin (shark.ts). */
  bumps?: (s: number, theta: number) => number;
  /** Its colour at each point of the side view (`up`: 0 at the belly's edge to 1 at the back's). */
  paint: (x: number, y: number, up: number, p: Vector3) => RGB;
  texels?: readonly [number, number];
};

/** A smooth curve through points whose start is round, as a snout's outline is, not pointed: drawn against the root of x near it. */
export function blunt(points: Points) {
  const drawn = curve(points.map(([x, y]) => [Math.sqrt(Math.max(0, x)), y] as const));
  return (x: number) => drawn(Math.sqrt(Math.max(0, x)));
}

export function fishDesign(shape: FishShape): SharkDesign {
  const back = blunt(shape.back), belly = blunt(shape.belly), thick = blunt(shape.thick);
  const waist = shape.waist === undefined ? () => .5 : typeof shape.waist === 'function' ? shape.waist : curve(shape.waist);
  const center = (s: number) => belly(s) + (back(s) - belly(s)) * waist(s);
  const round = shape.round ?? 24;
  return {
    rig: shape.rig, nose: shape.nose, bodyEnd: shape.back[shape.back.length - 1][0],
    width: thick, center, top: (s) => Math.max(1e-4, back(s) - center(s)), bottom: (s) => Math.max(1e-4, center(s) - belly(s)),
    squareTop: shape.above ?? [[0, 2], [1, 1.8]], squareBottom: shape.below ?? [[0, 2], [1, 2]],
    rings: shape.rings ?? 34, columnsAbove: Math.ceil(round / 4), columnsBelow: Math.floor(round / 4),
    boundary: () => Math.PI / 2, boundaryGap: .1, texels: shape.texels, bumps: shape.bumps,
    paint: (s, _theta, p) => shape.paint(s, p.y, clamp((p.y - belly(s)) / Math.max(1e-5, back(s) - belly(s))), p),
  };
}

/** Paints a fin's sheet: `t` along it (0 to 1), `v` from its base to its free edge, and the place in the side view (a pair's: back and up from its root). */
type FinPaint = (t: number, v: number, x: number, y: number) => RGB | RGBA;
/** Weights for a corner of a sheet, from where it is (`v`: 0 at its base to 1 at its free edge; `t` along it). */
type FinSkin = (p: Vector3, v: number, t: number) => Skin;

export type FishContext = ReturnType<typeof fishContext>;
export function fishContext(shape: FishShape) {
  const ctx: SharkContext = sharkContext(fishDesign(shape)), { mesh } = ctx, { rig } = shape;
  const back = ctx.yTop, belly = ctx.yBottom;
  /** The bones of the fins it swims with (`ridge`, ripple). */
  const ripples: BoneSpec[] = [];

  /**
   * A sheet from `base` to `edge` (both 0 to 1 along it), its rays running straight between them unless `bend` moves them; one picture for
   * both its faces. `cols` along it, `rows` out from its base. The shared cell of a pair is handed back to give to the other.
   */
  function sheet(options: {
    base: (t: number) => Vector3; edge: (t: number) => Vector3; cols: number; rows: number; paint: (t: number, v: number, p: Vector3) => RGB | RGBA; skin: FinSkin;
    bend?: (p: Vector3, t: number, v: number) => void; facing: Vector3; cell?: Cell;
  }) {
    const at = (t: number, v: number) => { const p = options.base(t).lerp(options.edge(t), v); options.bend?.(p, t, v); return p; };
    let cell = options.cell;
    if (!cell) {
      let along = 0, out = 0;
      for (let i = 0; i <= 12; i++) {
        out = Math.max(out, at(i / 12, 0).distanceTo(at(i / 12, 1)));
        if (i) along += Math.max(at(i / 12, .7).distanceTo(at((i - 1) / 12, .7)), at(i / 12, 0).distanceTo(at((i - 1) / 12, 0)));
      }
      cell = mesh.sheet.cell(along, out, (t, v) => options.paint(t, v, at(t, v)));
    }
    mesh.begin();
    const rows = Array.from({ length: options.rows + 1 }, (_, j) => Array.from({ length: options.cols + 1 }, (_, i) => {
      const t = i / options.cols, v = j / options.rows, p = at(t, v);
      return mesh.vertex(p, [1, 1, 1], options.skin(p, v, t), undefined, [cell!, t, v]);
    }));
    for (let j = 0; j < options.rows; j++) for (let i = 0; i < options.cols; i++) mesh.quad(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]);
    mesh.end({ closed: false, outward: () => options.facing });
    return cell;
  }
  const flat = (points: Points) => path(points.map(([x, y]) => [0, y, ctx.z(x)] as const));

  /**
   * A fin along the back or the belly: from `from` to `to` along the body, out to its free edge (points from the front ray's tip to the last
   * ray's), its base buried `sink`. Its outer part sways with `bone` (the dorsal's: 'Dorsal'), if given.
   */
  function ridge(options: { from: number; to: number; edge: Points; under?: boolean; paint: FinPaint; bone?: string; /** A triggerfish's locking spine: its outline drawn half folded, and how many times as high it stands up on `Dorsal` (SharkRig.sail). */ erect?: number; /** One it swims with (SharkRig.median): in three parts, front to back. */ ripple?: boolean; cols?: number; rows?: number; sink?: number; bow?: number; base?: Points }) {
    const outline = options.under ? belly : back, sink = (options.sink ?? .012) * (options.under ? -1 : 1), drawn = flat(options.edge);
    const edge = options.erect ? (t: number) => { const p = drawn(t), foot = back(ctx.sOf(p.z)); p.y = foot + (p.y - foot) * options.erect!; return p; } : drawn;
    const base = options.base ? flat(options.base) : (t: number) => { const s = options.from + (options.to - options.from) * t; return new Vector3(0, outline(s) - sink, ctx.z(s)); };
    const names = MEDIAN_BONES.slice(options.under ? 3 : 0, options.under ? 6 : 3);
    if (options.ripple) names.forEach((name, i) => {
      const position = base((i + .5) / 3), weights = Object.entries(ctx.skin(Math.min(ctx.sOf(position.z), .97)));
      ripples.push({ name, parent: weights.sort((a, b) => b[1] - a[1])[0][0], position });
    });
    /** Between the two parts it lies nearest along the fin. */
    const parts = (t: number): Skin => { const at = clamp(t * 3 - .5, 0, 2), i = Math.min(1, Math.floor(at)); return blendSkins({ [names[i]]: 1 }, { [names[i + 1]]: 1 }, at - i); };
    return sheet({
      base, edge, cols: options.cols ?? 18, rows: options.rows ?? 4, facing: new Vector3(1, 0, 0),
      paint: (t, v, p) => options.paint(t, v, ctx.sOf(p.z), p.y),
      bend: options.bow ? (p, t, v) => { p.x += options.bow! * v * v * Math.sin(t * 5 + 1); } : undefined,
      skin: (p, v, t) => {
        const weights = ctx.skin(Math.min(ctx.sOf(p.z), .97));
        if (options.ripple) return blendSkins(weights, parts(t), .95 * smoothstep(.04, .4, v));
        if (options.erect) return blendSkins(weights, { Dorsal: 1 }, smoothstep(0, .3, v));
        return options.bone ? blendSkins(weights, { [options.bone]: 1 }, .85 * smoothstep(.15, .8, v)) : weights;
      },
    });
  }

  /** The tail: from the end of the body (`at`, `half` its height there) out to its free edge, from the lower lobe's tip round to the upper's. */
  function tail(options: { at: number; half: number; edge: Points; paint: FinPaint; cols?: number; rows?: number; upperPivot?: number; lowerPivot?: number }) {
    const axis = ctx.center(options.at), edge = flat(options.edge), up = options.upperPivot ?? .04, low = options.lowerPivot ?? .04;
    sheet({
      base: (t) => new Vector3(0, axis + options.half * (2 * t - 1), ctx.z(options.at)), edge, cols: options.cols ?? 22, rows: options.rows ?? 6, facing: new Vector3(1, 0, 0),
      paint: (t, v, p) => options.paint(t, v, ctx.sOf(p.z), p.y),
      skin: (p) => {
        const weights = blendSkins(ctx.skin(ctx.sOf(p.z)), { TailUpper: 1 }, smoothstep(up - .02, up + .07, p.y - axis));
        return blendSkins(weights, { TailLower: 1 }, smoothstep(low - .015, low + .05, axis - p.y));
      },
    });
    const pivot = (y: number) => new Vector3(0, axis + y, ctx.z(options.at + .05));
    return { upper: pivot(up), lower: pivot(-low) };
  }

  /**
   * A pair of fins from the flank: `root` its place in the side view, drawn flat as it would lie back along the body (points [back, up] from
   * the root), then swung out from it by `out` (radians) and rolled by `roll` (its upper edge outward). `base` runs up its root.
   */
  function pair(options: {
    root: readonly [number, number]; base: Points; edge: Points; out: number; roll?: number; droop?: number; paint: FinPaint; bone?: (left: boolean) => string; cols?: number; rows?: number; cup?: number; sink?: number;
  }) {
    const [s, y] = options.root, roots: Vector3[] = [];
    const theta = Math.acos(clamp((y - ctx.center(s)) / (y >= ctx.center(s) ? ctx.top(s) : ctx.bottom(s)), -1, 1));
    let cell: Cell | undefined;
    for (const side of [1, -1]) {
      const at = ctx.surface(s, side * theta, -(options.sink ?? .006));
      const line = (points: Points) => path(points.map(([a, b]) => [0, b, -a] as const));
      const turn = (p: Vector3) => p.applyAxisAngle(new Vector3(0, 0, 1), -side * (options.roll ?? 0)).applyAxisAngle(new Vector3(1, 0, 0), options.droop ?? 0).applyAxisAngle(new Vector3(0, 1, 0), -side * options.out).add(at);
      const base = line(options.base), edge = line(options.edge), reach = Math.max(...options.edge.map(([a, b]) => Math.hypot(a, b)));
      cell = sheet({
        base: (t) => base(t), edge: (t) => edge(t), cols: options.cols ?? 12, rows: options.rows ?? 4, cell,
        facing: turn(new Vector3(side, 0, 0)).sub(at),
        bend: (p) => { const a = Math.hypot(p.y, p.z) / reach; p.x += side * (options.cup ?? .04) * reach * 4 * a * (1 - a); turn(p); },
        paint: (t, v) => { const p = base(t).lerp(edge(t), v); return options.paint(t, v, -p.z, p.y); },
        skin: (p, v) => {
          const weights = ctx.skin(ctx.sOf(p.z));
          return options.bone ? blendSkins(weights, { [options.bone(side > 0)]: 1 }, smoothstep(.02, .4, v)) : weights;
        },
      });
      roots.push(at);
    }
    return roots;
  }

  /**
   * A thick fin on the back or belly (a shark's, a dolphin's), drawn in the side view: its `front` and its `trail`ing edge, each from its root
   * (inside the body) to its tip. Painted by the share across it (`u`, front to trailing edge) and out along it (`v`).
   */
  function blade(options: { front: Points; trail: Points; thickness: number; paint: (u: number, v: number, x: number, y: number) => RGB | RGBA; bone?: string; stations?: number; chordPoints?: number }) {
    const front = flat(options.front), trail = flat(options.trail);
    fin(mesh, {
      stations: options.stations ?? 10, chordPoints: options.chordPoints ?? 7, le: front, te: trail, thickness: (v) => options.thickness * (1 - .8 * v), side: new Vector3(1, 0, 0),
      color: (p, v, u) => options.paint(u, v, ctx.sOf(p.z), p.y),
      skin: (p, v) => { const weights = ctx.skin(ctx.sOf(p.z)); return options.bone ? blendSkins(weights, { [options.bone]: 1 }, smoothstep(.12, .55, v)) : weights; },
    });
  }
  /**
   * A pair of thick fins from the flanks, drawn flat as they lie stretched straight out from the body: `front` and `trail`, from the root to the tip,
   * as [back along the body from the root's place, out from it]. `droop` lowers the tips, `sweep` turns them back, `twist` tips the front edge down.
   * Painted by `u` (front to trailing edge), `v` (out along it) and `under` (its lower face).
   */
  function wings(options: {
    root: readonly [number, number]; front: Points; trail: Points; thickness: number; droop?: number; sweep?: number; twist?: number; curl?: number;
    paint: (u: number, v: number, under: boolean) => RGB | RGBA; bone?: (left: boolean) => string; stations?: number; chordPoints?: number; sink?: number;
  }) {
    const [s, y] = options.root, theta = angle(s, y), roots: Vector3[] = [], cells: Cell[] = [], span = Math.max(...options.front.map(([, b]) => b));
    for (const side of [1, -1]) {
      const at = ctx.surface(s, side * theta, -(options.sink ?? .012));
      const turn = (p: Vector3) => {
        p.y -= (options.curl ?? 0) * (Math.abs(p.x) / span) ** 2;
        return p.applyAxisAngle(new Vector3(1, 0, 0), options.twist ?? 0).applyAxisAngle(new Vector3(0, 1, 0), side * (options.sweep ?? 0)).applyAxisAngle(new Vector3(0, 0, 1), -side * (options.droop ?? 0)).add(at);
      };
      const line = (points: Points) => { const drawn = path(points.map(([a, b]) => [side * b, 0, -a] as const)); return (v: number) => turn(drawn(v)); };
      const up = turn(new Vector3(0, 1, 0)).sub(turn(new Vector3()));
      fin(mesh, {
        stations: options.stations ?? 11, chordPoints: options.chordPoints ?? 7, cells, le: line(options.front), te: line(options.trail), thickness: (v) => options.thickness * (1 - .8 * v), side: up,
        color: (_p, v, u, face) => options.paint(u, v, face < 0),
        skin: (p, v) => { const weights = ctx.skin(ctx.sOf(p.z)); return options.bone ? blendSkins(weights, { [options.bone(side > 0)]: 1 }, smoothstep(.1, .5, v)) : weights; },
      });
      roots.push(at);
    }
    return roots;
  }
  /**
   * A thick upright tail (a shark's), drawn in the side view: its `front` edge from the lower lobe's tip up to the upper's, by way of the tail stock (inside
   * the body), and its `trail`ing edge the same way, through the fork.
   */
  function forked(options: { front: Points; trail: Points; thickness: number; paint: (u: number, x: number, y: number) => RGB | RGBA; upperPivot: number; lowerPivot: number; stations?: number }) {
    const axis = ctx.center(rig.joints[4]), flip = (points: Points) => points.map(([x, y]) => [y, x] as const), front = flip(options.front);
    const low = front[0][0], high = front[front.length - 1][0];
    return ctx.caudalFin({
      le: front, te: flip(options.trail), low, high, stations: options.stations ?? 26, upperPivot: options.upperPivot, lowerPivot: options.lowerPivot,
      thickness: (y) => .003 + options.thickness * Math.max(0, 1 - Math.abs(y - axis) / (.6 * (y > axis ? high - axis : axis - low))) ** 1.2,
      color: (p, _v, u) => options.paint(u, ctx.sOf(p.z), p.y),
    });
  }

  /**
   * A stalk or a limb: a round tube through `points` (in the model's own space), `radius` along it (0 to 1), painted along it and round it (`a`, 0 on top
   * to 1 beneath), moving with `skin`. The picture is handed back, for its twin on the other side.
   */
  function stalk(options: { points: readonly Vector3[]; radius: (t: number) => number; paint: (t: number, a: number) => RGB; skin: Skin | ((p: Vector3, t: number) => Skin); sides?: number; stations?: number; texels?: readonly [number, number] | Cell; flat?: number }) {
    const line = path(options.points.map((p) => [p.x, p.y, p.z] as const)), { skin } = options;
    const frame = (t: number) => {
      const c = line(t), ahead = line(Math.min(1, t + .01)).sub(line(Math.max(0, t - .01))).normalize();
      const side = ahead.clone().cross(new Vector3(0, 1, .001)).normalize();
      return { c, side, top: side.clone().cross(ahead) };
    };
    return patch(mesh, {
      cols: options.sides ?? 8, rows: options.stations ?? 8, mirrored: true, texels: options.texels ?? [16, 48],
      at: (u, t) => { const { c, side, top } = frame(t), a = Math.PI * 2 * u, r = options.radius(t); return c.addScaledVector(top, Math.cos(a) * r * (options.flat ?? 1)).addScaledVector(side, Math.sin(a) * r); },
      paint: (u, t) => options.paint(t, u * 2), skin: (p, _u, t) => (typeof skin === 'function' ? skin(p, t) : skin),
      outward: (p) => { let near = Infinity, best = options.points[0]; for (let i = 0; i <= 20; i++) { const c = line(i / 20), d = c.distanceToSquared(p); if (d < near) { near = d; best = c; } } return p.clone().sub(best); },
    });
  }

  /** The angle round the body of a point of its side view. */
  const angle = (s: number, y: number) => { const c = ctx.center(s); return Math.acos(clamp((y - c) / (y >= c ? ctx.top(s) : ctx.bottom(s)), -1, 1)); };
  /** An eye by its place in the side view, its `rings` from the outside in (shark.ts, `eyeball`). */
  const eye = (options: { at: readonly [number, number]; radius: number; rings: readonly (readonly [number, RGB])[]; sink?: number; dome?: number; pupil?: (x: number, y: number) => number }) =>
    ctx.eyeball({ ...options, s: options.at[0], theta: angle(...options.at) });

  /** The bones of the fins it swims with; one it has not got still has its bones, resting at the middle of its back or belly. */
  function medianBones() {
    if (rig.median) for (const name of MEDIAN_BONES) ctx.bones.push(ripples.find((bone) => bone.name === name)
      ?? { name, parent: rig.dorsalParent, position: new Vector3(0, (name.startsWith('Anal') ? belly : back)(rig.dorsalAt), ctx.z(rig.dorsalAt)) });
  }

  /** The bones: the spine's, the tail's lobes, the dorsal's and the pectorals' at their roots. */
  function rigBones(parts: { tail: { upper: Vector3; lower: Vector3 }; pectorals: Vector3[]; dorsal?: Vector3 }) {
    ctx.spineBones();
    ctx.bones.push(
      { name: 'TailUpper', parent: 'Tail', position: parts.tail.upper }, { name: 'TailLower', parent: 'Tail', position: parts.tail.lower },
      { name: 'Dorsal', parent: rig.dorsalParent, position: parts.dorsal ?? new Vector3(0, back(rig.dorsalAt), ctx.z(rig.dorsalAt)) },
      { name: 'PectoralL', parent: 'Root', position: parts.pectorals[0] }, { name: 'PectoralR', parent: 'Root', position: parts.pectorals[1] },
    );
    medianBones();
    return { mesh, bones: ctx.bones };
  }
  return { ...ctx, back, belly, sheet, ridge, tail, pair, blade, wings, forked, stalk, eye, angle, medianBones, rigBones };
}
