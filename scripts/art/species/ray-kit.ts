/**
 * The rays, drawn from above: the outline of the disc by its front and rear edges, half its span out from the middle, a body rising along the middle and thinning into the
 * wings, both faces painted in the same plan (x out from the middle, z ahead), and a tail. Eleven species, from the mantas to the electric ray, each with its own.
 *
 * Model space: the span is one unit, wing tip to wing tip; nose +Z, Y up, +X the animal's left.
 */
import { Vector3 } from 'three';
import { blendSkins, chainSkin, clamp, curve, fin, MeshBuilder, mix, smoothstep, TAU, type RGB, type Skin } from './kit';
import { any, lay, stroke, type XY } from './draw';
import { RIM } from '../../../src/lib/marine-rigs';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';
import type { Points } from './shark';

/** An edge of the disc: read off a photograph at a few places, or worked out. */
export type Edge = Points | ((a: number) => number);
const edgeOf = (edge: Edge) => (typeof edge === 'function' ? edge : curve(edge));
export type Ray = {
  /** The disc's front and rear edges: [out from the middle, 0 to .5; ahead]. */
  lead: Edge; trail: Edge;
  /** Along the body's middle: how high its back stands and how deep its belly hangs over the wings' plane, and how far out that carries, [ahead, units]. */
  back: Points; belly: Points; breadth: Points;
  /** How square the body is across, along its middle (2: a gentle rise; 5: a head with sides of its own). */
  square?: Points;
  /** How thick the wings are, out along them; how the wings lie (up or down at the tips). */
  wing: Points; lie?: Points;
  /** Bumps on the back (eyes' sockets): place, reach and height. */
  bumps?: readonly { x: number; z: number; r: number; h: number }[];
  top: (x: number, z: number) => RGB; bottom: (x: number, z: number) => RGB;
  /** Eyes at [out, ahead], on the back or at the side of the head (`y`), facing `out`. */
  eyes: { x: number; z: number; y?: number; radius: number; out: readonly [number, number, number]; iris: RGB; rim: RGB; bar?: boolean };
  tail: { from: number; length: number; radius: number; paint: (t: number, under: number) => RGB; flat?: number; taper?: number; fold?: { over?: Points; under?: Points; paint: (t: number, v: number) => RGB }; spine?: { at: number; length: number; color: RGB } };
  joints: { wing: readonly number[]; tail: readonly number[] };
  /** A stingray: hinged round its edge, in parts down each side, rather than out along its wings: how far out the hinge runs, and from where to where the parts are, front to back. */
  rim?: { hinge: number; from: number; to: number };
  /** Fins at the root of the tail: the pelvics [out, back, breadth], and a small upright one. */
  pelvics?: { at: number; out: number; back: number; breadth: number; paint: RGB | ((x: number, z: number) => RGB) };
  dorsals?: readonly { at: number; long: number; high: number; lean: number; paint: (u: number, v: number) => RGB }[];
  extra?: (mesh: MeshBuilder, tools: RayTools) => void;
  /** Where the head begins to move by itself, and where its two lobes are rooted. */
  head: { from: number; lobes: readonly [number, number, number] };
  texels?: readonly [number, number]; cols?: number; rows?: number;
  /** Where the columns fall, from the middle (0) to a tip (1): how far out, for a head with steep sides. */
  across?: Points;
};
export type RayTools = { top: (x: number, z: number) => Vector3; skin: (x: number, z: number) => Skin; lead: (a: number) => number; trail: (a: number) => number };

const airfoil = (u: number) => 5 * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4);

export function buildRay(ray: Ray) {
  const mesh = new MeshBuilder(), bones: BoneSpec[] = [], lead = edgeOf(ray.lead), trail = edgeOf(ray.trail), square = ray.square ? curve(ray.square) : () => 2, back = curve(ray.back), belly = curve(ray.belly), breadth = curve(ray.breadth), wing = curve(ray.wing), lie = ray.lie ? curve(ray.lie) : () => 0;
  const { joints, tail } = ray, tailEnd = tail.from - tail.length;
  /** Its weights where its edge is hinged (`rim`): between the two parts it lies nearest, the more the farther out. */
  const edged = (a: number, side: string, z: number, rim: NonNullable<Ray['rim']>): Skin => {
    const place = clamp((rim.from - z) / (rim.from - rim.to), 0, 1) * (RIM - 1), i = Math.min(RIM - 2, Math.floor(place));
    return blendSkins({ Root: 1 }, blendSkins({ [`Rim${side}${i + 1}`]: 1 }, { [`Rim${side}${i + 2}`]: 1 }, place - i), smoothstep(rim.hinge * .4, rim.hinge + .16, a));
  };
  const skin = (x: number, z: number): Skin => {
    const a = Math.abs(x), side = x >= 0 ? 'L' : 'R', middle = 1 - smoothstep(.06, .12, a);
    const wings = ray.rim ? edged(a, side, z, ray.rim) : chainSkin(a, [0, ...joints.wing], ['Root', ...joints.wing.map((_, i) => `Wing${side}${i + 1}`)], .5);
    return blendSkins(blendSkins(wings, { Head: 1 }, smoothstep(ray.head.from, ray.head.from + .07, z) * middle), { Tail1: 1 }, smoothstep(tail.from + .06, tail.from + .01, z) * (1 - smoothstep(.03, .08, a)));
  };
  /** The disc at a place: its upper or lower face. */
  const face = (x: number, z: number, over: boolean) => {
    const a = Math.min(.5, Math.abs(x)), front = lead(a), rear = trail(a), u = clamp((front - z) / Math.max(1e-4, front - rear));
    const inside = Math.min(front - z, z - rear), edge = Math.sqrt(clamp(inside / .045)) * (2 - Math.sqrt(clamp(inside / .045))) * clamp(inside / .004);
    const body = (over ? back(z) : belly(z)) * Math.exp(-1.7 * (a / Math.max(.01, breadth(z))) ** square(z)) * edge;
    let y = lie(a) + (over ? 1 : -1) * (body + airfoil(u) * wing(a));
    if (over) for (const bump of ray.bumps ?? []) y += bump.h * Math.exp(-(((a - bump.x) / bump.r) ** 2 + ((z - bump.z) / (bump.r * 1.25)) ** 2)) * edge;
    return new Vector3(x, y, z);
  };
  // Across: closer together over the head and body and toward the tips.
  const places = ray.across ? curve(ray.across) : (t: number) => .5 * (.5 * t + .5 * (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2));
  const [w, h] = ray.texels ?? [210, 220];
  for (const over of [true, false]) patch(mesh, {
    cols: over || ray.rim ? ray.cols ?? 40 : 28, rows: over || ray.rim ? ray.rows ?? 15 : 9, mirrored: true, texels: over ? [w, h] : [Math.round(w * .55), Math.round(h * .55)], spread: (v) => .55 * (.5 - .5 * Math.cos(Math.PI * v)) + .45 * v,
    gather: (u) => .5 - Math.sign(1 - 2 * u) * places(Math.abs(1 - 2 * u)),
    at: (u, v) => { const x = .5 - u, a = Math.min(.5, Math.abs(x)), front = lead(a), rear = trail(a); return face(x, front - (front - rear) * v, over); },
    paint: (_u, _v, p) => (over ? ray.top : ray.bottom)(Math.abs(p.x), p.z), skin: (p) => skin(p.x, p.z), outward: () => new Vector3(0, over ? 1 : -1, 0),
  });

  // --- Eyes ---
  let eye: Cell | undefined;
  for (const side of [1, -1]) {
    const e = ray.eyes, at = e.y === undefined ? face(side * e.x, e.z, true) : new Vector3(side * e.x, e.y, e.z), look = new Vector3(side * e.out[0], e.out[1], e.out[2]).normalize();
    eye = domeEye(mesh, {
      center: at.addScaledVector(look, -e.radius * .1), out: look, radius: e.radius, height: .6, skin: skin(side * e.x, e.z), cell: eye, texels: 40,
      paint: (x, y, r) => { let c = lay(e.rim, e.iris, .82 - r, .06); c = lay(c, [.01, .01, .012], e.bar ? .2 - Math.max(Math.abs(y), Math.abs(x) - .4) : .46 - r, .06); return lay(c, [1, 1, 1], .15 - Math.hypot(x - .22, y - .3), .05); },
    });
  }

  // --- The tail ---
  const along = (z: number) => chainSkin(-z, [0, ...joints.tail.map((j) => -j)], ['Root', 'Tail1', 'Tail2', 'Tail3'], -tailEnd), axis = (back(tail.from) - belly(tail.from)) * .3;
  const thick = (t: number) => tail.radius * Math.max(.04, (1 - t) ** (tail.taper ?? .8));
  patch(mesh, {
    cols: 8, rows: 14, mirrored: true, texels: [12, 220], outward: (p) => p.clone().sub(new Vector3(0, axis, p.z)), skin: (p) => along(p.z),
    at: (u, t) => { const a = TAU * u - Math.PI, r = thick(t); return new Vector3(Math.sin(a) * r, axis * (1 - t) + Math.cos(a) * r * (tail.flat ?? .8), tail.from + .02 - (tail.length + .02) * t); }, paint: (u, t) => tail.paint(t, 1 - u * 2),
  });
  const { fold, spine } = tail;
  for (const [points, sign] of [[fold?.over, 1], [fold?.under, -1]] as const) {
    if (!points || !fold) continue;
    const high = curve(points);
    patch(mesh, {
      cols: 18, rows: 2, texels: [160, 14], outward: () => new Vector3(1, 0, 0), skin: (p) => along(p.z), paint: (t, v) => fold.paint(t, v),
      at: (t, v) => { const s = points[0][0] + (points[points.length - 1][0] - points[0][0]) * t; return new Vector3(0, axis * (1 - s) + sign * (thick(s) * (tail.flat ?? .8) * .8 + v * high(s)), tail.from - tail.length * s); },
    });
  }
  if (spine) {
    const z = tail.from - tail.length * spine.at, y = axis * (1 - spine.at) + thick(spine.at) * .8, weights = along(z), id = (dx: number, dy: number, dz: number) => mesh.vertex(new Vector3(dx, y + dy, z + dz), spine.color, weights);
    mesh.begin();
    const [a, b, c, d] = [id(.004, 0, 0), id(-.004, 0, 0), id(0, .005, 0), id(0, .012, -spine.length)];
    mesh.tri(a, c, d); mesh.tri(c, b, d); mesh.tri(b, a, d);
    mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(new Vector3(0, y, mesh.point(i).z)) });
  }

  // --- Small fins ---
  const { pelvics } = ray;
  if (pelvics) for (const side of [1, -1]) {
    // A rounded lobe running back and out from the tail's root.
    const paint = typeof pelvics.paint === 'function' ? pelvics.paint : () => pelvics.paint as RGB, from = new Vector3(side * .01, -.003, pelvics.at), way = new Vector3(side * pelvics.out, -.002, -pelvics.back), across = new Vector3(-way.z * side, 0, way.x * side).normalize();
    const half = (v: number) => .5 * pelvics.breadth * (.75 + .25 * Math.sin(Math.PI * Math.min(1, v * 1.2))) * Math.sqrt(Math.max(.0009, 1 - v ** 4));
    fin(mesh, {
      stations: 8, chordPoints: 4, spacing: (t) => 1 - (1 - t) ** 1.7, le: (v) => from.clone().addScaledVector(way, v).addScaledVector(across, half(v)), te: (v) => from.clone().addScaledVector(way, v).addScaledVector(across, -half(v)),
      thickness: (v) => .009 * (1 - .7 * v), side: new Vector3(0, 1, 0), color: (p, _v, _u, up) => (up > 0 ? paint(Math.abs(p.x), p.z) : ray.bottom(.02, tail.from + .05)), skin: (p) => blendSkins({ Root: 1 }, { Tail1: 1 }, .6 * smoothstep(tail.from + .05, tail.from, p.z)),
    });
  }
  for (const d of ray.dorsals ?? []) fin(mesh, {
    stations: 7, chordPoints: 5, le: (v) => new Vector3(0, axis + d.high * v, d.at - d.lean * v), te: (v) => new Vector3(0, axis + d.high * v * .96, d.at - d.long - d.lean * .55 * v + .3 * d.long * Math.sin(Math.PI * v) * .4),
    thickness: (v) => .01 * (1 - .7 * v), side: new Vector3(1, 0, 0), color: (_p, v, u) => d.paint(u, v), skin: (p) => along(p.z),
  });
  ray.extra?.(mesh, { top: (x, z) => face(x, z, true), skin, lead, trail });

  bones.push(
    { name: 'Root', parent: null, position: new Vector3() }, { name: 'Head', parent: 'Root', position: new Vector3(0, .004, ray.head.from) },
    ...(ray.rim ? [] : [1, -1].map((side) => ({ name: side > 0 ? 'CephalicL' : 'CephalicR', parent: 'Head', position: new Vector3(side * ray.head.lobes[0], ray.head.lobes[1], ray.head.lobes[2]) }))),
    ...(['L', 'R'] as const).flatMap((side) => ray.rim ? Array.from({ length: RIM }, (_, i) => ({ name: `Rim${side}${i + 1}`, parent: 'Root', position: new Vector3((side === 'L' ? 1 : -1) * ray.rim!.hinge, 0, ray.rim!.from + (ray.rim!.to - ray.rim!.from) * i / (RIM - 1)) })) : joints.wing.map((a, i) => ({ name: `Wing${side}${i + 1}`, parent: i ? `Wing${side}${i}` : 'Root', position: new Vector3((side === 'L' ? 1 : -1) * a, lie(a), lead(a) - .4 * (lead(a) - trail(a))) }))),
    ...joints.tail.map((z, i) => ({ name: `Tail${i + 1}`, parent: i ? `Tail${i}` : 'Root', position: new Vector3(0, axis, z) })),
  );
  return { mesh, bones };
}

/** The rolled lobes at the front of a manta's head, forward horns moving with `CephalicL` and `CephalicR`. */
export function lobes(options: { x: number; z: number; long: number; wide: number; toe?: number; paint: (v: number, inner: boolean) => RGB }) {
  return (mesh: MeshBuilder) => {
    let cell: Cell | undefined;
    for (const side of [1, -1]) {
      const bone = side > 0 ? 'CephalicL' : 'CephalicR';
      cell = patch(mesh, {
        cols: 10, rows: 9, texels: cell ?? [30, 60], outward: (p) => p.clone().sub(new Vector3(side * (options.x - (options.toe ?? .01) * 0.5), 0, p.z)), skin: (_p, _u, v) => blendSkins({ Head: 1 }, { [bone]: 1 }, smoothstep(.05, .4, v)),
        at: (u, v) => { const a = TAU * u, w = options.wide * (1 - .55 * v) * Math.sqrt(Math.max(.0004, 1 - Math.max(0, (v - .75) / .25) ** 2)); return new Vector3(side * (options.x - (options.toe ?? .01) * v * v + Math.cos(a) * w * .42), .003 - .016 * v + Math.sin(a) * w, options.z + (options.long + .02) * v - .02); },
        paint: (u, v) => options.paint(v, Math.cos(TAU * u) < 0),
      });
    }
  };
}

/** A ray's white underside: its margin, the slit of its mouth, its nostrils and five gills a side. */
export function underside(options: { belly: RGB; margin: RGB; line: RGB; mouth: number; gills: number; apart?: number; width?: number; rim?: number }) {
  const { mouth, gills, apart = .06, width = .04 } = options;
  const lines = any(stroke([[-.01, mouth], [width * .6, mouth + .002], [width, mouth - .006]], .0022), stroke([[width * .55, mouth + .018], [width * .95, mouth + .02]] as XY[], .0026),
    ...Array.from({ length: 5 }, (_, i) => stroke([[apart - .004 * i, gills - .024 * i], [apart + .018 - .004 * i, gills + .003 - .024 * i], [apart + .034 - .005 * i, gills - .002 - .024 * i]], (t) => .0018 * Math.sin(Math.PI * (.1 + .8 * t)))));
  return (x: number, z: number, edge: number) => lay(mix(options.belly, options.margin, .9 * smoothstep(options.rim ?? .05, 0, edge)), options.line, lines(x, z), .0016, .8);
}
