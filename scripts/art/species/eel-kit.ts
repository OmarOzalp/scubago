/**
 * What the long, legless animals share (the green moray, the wolf eel, the sea krait), on the moray's rig: one body lofted from the outlines of its back and
 * belly, its lips corners of their own so that the lower jaw can open, painted along it (x, back from the snout) and round it (q, from the back's middle);
 * the lining of its mouth and its teeth; its eyes; and the folds of fin along its back and belly.
 *
 * Model space: snout at z = +.5, tail tip at z = -.5 (one body length).
 */
import { Vector3 } from 'three';
import type { MorayRig } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, clamp, curve, MeshBuilder, smoothstep, TAU, type RGB, type Skin } from './kit';
import { blunt } from './fish';
import { domeEye } from './patch';
import type { BoneSpec } from './export';
import type { Points } from './shark';
import type { Cell } from './sheet';

const WHITE: RGB = [1, 1, 1];
export const zAt = (x: number) => .5 - x;

export type Eel = {
  rig: MorayRig;
  /** The outlines, x back from the snout: the back, the belly, half its thickness. */
  back: Points; belly: Points; thick: Points;
  /** Where the closed lips meet, from the snout to `corner`. */
  gape: Points; corner: number;
  /** Lips that stand out: how far (units) at `off` above (or below) the gape. */
  lips?: (x: number, off: number) => number;
  /** Where the rings are along the head; behind it they run evenly to the tail. */
  head: readonly number[]; rings?: number;
  /** How much of the picture's width the first fifth of the animal gets. */
  share?: number; texels?: readonly [number, number];
  /** The skin's colour at `x`, `q` round from the back's middle (below 0 out on the fin along the back, past the belly's middle on the one beneath), `y` high. */
  skin: (x: number, q: number, y: number) => RGB;
};
export type EelTools = ReturnType<typeof eelBody>;

export function eelBody(eel: Eel) {
  const mesh = new MeshBuilder(), { rig, corner } = eel, [neck, ...rest] = rig.joints, bodies = Array.from({ length: 8 }, (_, i) => `Body${i + 1}`);
  const back = blunt(eel.back), belly = blunt(eel.belly), thick = blunt(eel.thick), gape = curve(eel.gape), middle = (x: number) => (back(x) + belly(x)) / 2;
  /** A point of the skin: `a` round the body from the back's middle (0) to the belly's (pi), either way. */
  const point = (x: number, a: number) => {
    const m = middle(x), c = Math.cos(a), s = Math.sin(a), y = c >= 0 ? m + (back(x) - m) * c : m + (m - belly(x)) * c;
    const lip = eel.lips && x < corner * 1.35 ? eel.lips(x, y - gape(Math.min(x, corner))) : 0;
    return new Vector3(thick(x) * Math.sign(s) * Math.abs(s) ** (c > 0 ? 1.08 : .92) + lip * s, y + lip * .3 * c, zAt(x));
  };
  /** The angle at which the skin is as high as `y`. */
  const angleAt = (x: number, y: number) => { const m = middle(x); return Math.acos(clamp(y >= m ? (y - m) / (back(x) - m) : (y - m) / (m - belly(x)), -.95, .95)); };
  const gapeAngle = (x: number) => angleAt(x, gape(Math.min(x, corner)));
  const girth = (x: number) => (back(x) - belly(x) + 2 * thick(x)) * .78;

  const bones: BoneSpec[] = [
    { name: 'Root', parent: null, position: new Vector3(0, 0, zAt(neck)) }, { name: 'Head', parent: 'Root', position: new Vector3(0, 0, zAt(neck)) }, { name: 'Jaw', parent: 'Head', position: new Vector3(0, gape(corner), zAt(corner)) },
    ...bodies.map((name, i) => ({ name, parent: i ? bodies[i - 1] : 'Root', position: new Vector3(0, 0, zAt(i ? rest[i - 1] : neck)) })),
  ];
  const chain = (x: number): Skin => chainSkin(x, rig.joints, bodies, 1);
  /** Ahead of the neck on the head; the lower jaw, ahead of its corner, on the jaw. */
  const weight = (x: number, jaw = false): Skin => {
    const head = smoothstep(neck + .03, neck - .03, x);
    if (head <= 0) return chain(x);
    const drop = jaw && x < corner ? smoothstep(corner, corner * .68, x) : 0;
    return blendSkins(chain(x), drop > 0 ? blendSkins({ Head: 1 }, { Jaw: 1 }, drop) : { Head: 1 }, head);
  };

  const share = eel.share ?? .4, across = (x: number) => (x < .2 ? x / .2 * share : share + (x - .2) / .8 * (1 - share)), along = (u: number) => (u < share ? u / share * .2 : .2 + (u - share) / (1 - share) * .8);
  const cell = mesh.sheet.cell(0, 0, (u, v) => { const x = along(u); return eel.skin(x, v * girth(x), point(x, v * Math.PI).y); }, eel.texels ?? [512, 128]);

  // Rings: over the back from one side of the gape to the other, then under the belly.
  const OVER = 11, UNDER = 9, last = eel.head[eel.head.length - 1], count = eel.rings ?? 27;
  const xs = [...eel.head, ...Array.from({ length: count }, (_, i) => last + (1 - last) * (i + 1) / count)];
  mesh.begin();
  const rings = xs.map((x) => {
    const g = gapeAngle(x), open = x < corner - 1e-6;
    const add = (a: number, jaw: boolean) => mesh.vertex(point(x, a), WHITE, weight(x, jaw), undefined, [cell, across(x), Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI]);
    const over = Array.from({ length: OVER }, (_, i) => add(-g + 2 * g * i / (OVER - 1), false));
    const start = open ? add(g, true) : over[OVER - 1], end = open ? add(-g, true) : over[0];
    return { over, under: [start, ...Array.from({ length: UNDER }, (_, i) => add(g + (TAU - 2 * g) * (i + 1) / (UNDER + 1), true)), end] };
  });
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j], b = rings[j + 1];
    for (let k = 0; k < OVER - 1; k++) mesh.quad(a.over[k], b.over[k], b.over[k + 1], a.over[k + 1]);
    for (let k = 0; k <= UNDER; k++) mesh.quad(a.under[k], b.under[k], b.under[k + 1], a.under[k + 1]);
  }
  const first = rings[0], end = rings[rings.length - 1], front = gape(0);
  const nose = mesh.vertex(new Vector3(0, (back(0) + front) / 2, zAt(-.0012)), WHITE, { Head: 1 }, undefined, [cell, 0, .35]), chin = mesh.vertex(new Vector3(0, (belly(0) + front) / 2, zAt(-.0002)), WHITE, { Jaw: 1 }, undefined, [cell, 0, .75]);
  for (let k = 0; k < OVER - 1; k++) mesh.tri(nose, first.over[k], first.over[k + 1]);
  for (let k = 0; k <= UNDER; k++) mesh.tri(chin, first.under[k], first.under[k + 1]);
  const tip = mesh.vertex(new Vector3(0, middle(1), -.503), WHITE, chain(1), undefined, [cell, 1, .5]), around = [...end.over, ...end.under.slice(1, -1)];
  for (let k = 0; k < around.length; k++) mesh.tri(tip, around[(k + 1) % around.length], around[k]);
  mesh.end();
  return { eel, mesh, bones, back, belly, thick, gape, middle, point, angleAt, gapeAngle, girth, chain, weight, neck };
}

/** The mouth: a lining between the jaws, and teeth: [x, how long, on the lower jaw, half how wide]. */
export function eelMouth(tools: EelTools, options: { lining: RGB; tooth: RGB; teeth: readonly (readonly [number, number, boolean, number?])[]; roof?: number; inset?: number }) {
  const { mesh, gape, point, gapeAngle, eel: { corner } } = tools, roof = options.roof ?? .009, count = 7;
  mesh.begin();
  const rows = Array.from({ length: count }, (_, i) => {
    const x = corner * (1 - .92 * i / (count - 1)), w = Math.abs(point(x, gapeAngle(x)).x) * .92, y = gape(x), z = zAt(x), low: Skin = i ? { Jaw: 1 } : { Head: 1 };
    const add = (px: number, py: number, weights: Skin) => mesh.vertex(new Vector3(px, py, z), options.lining, weights);
    return { ul: add(w, y + .0012, { Head: 1 }), ur: add(-w, y + .0012, { Head: 1 }), ll: add(w, y - .0012, low), lr: add(-w, y - .0012, low), roof: add(0, y + roof, { Head: 1 }), floor: add(0, y - roof * .7, low) };
  });
  for (let j = 0; j < rows.length - 1; j++) {
    const a = rows[j], b = rows[j + 1];
    mesh.quad(a.ul, b.ul, b.roof, a.roof); mesh.quad(a.roof, b.roof, b.ur, a.ur); mesh.quad(a.ll, a.floor, b.floor, b.ll); mesh.quad(a.floor, a.lr, b.lr, b.floor); mesh.quad(a.roof, b.roof, b.floor, a.floor);
  }
  mesh.end({ closed: false, outward: (i) => new Vector3(0, gape(.5 - mesh.point(i).z) - mesh.point(i).y, 0) });
  if (!options.teeth.length) return;
  mesh.begin();
  for (const [x, long, low, wide = .0022] of options.teeth) for (const side of [1, -1]) {
    const dir = low ? 1 : -1, w = Math.abs(point(x, gapeAngle(x)).x) * (options.inset ?? .82) * side, y = gape(x) - dir * .001, z = zAt(x), weights = { [low ? 'Jaw' : 'Head']: 1 };
    mesh.tri(mesh.vertex(new Vector3(w, y, z - wide), options.tooth, weights), mesh.vertex(new Vector3(w, y, z + wide), options.tooth, weights), mesh.vertex(new Vector3(w * .94, y + dir * long, z - wide * .4), options.tooth, weights));
  }
  mesh.end({ closed: false, outward: (i) => new Vector3(Math.sign(mesh.point(i).x), 0, 0) });
}

/** Its eyes, at `x` and `y` of the side view. */
export function eelEyes(tools: EelTools, options: { x: number; y: number; radius: number; height?: number; sink?: number; out?: readonly [number, number, number]; paint: (x: number, y: number, r: number) => RGB }) {
  const { mesh, point, angleAt } = tools, [ox, oy, oz] = options.out ?? [1, .4, .22];
  let cell: Cell | undefined;
  for (const side of [1, -1]) {
    const out = new Vector3(side * ox, oy, oz).normalize();
    cell = domeEye(mesh, { center: point(options.x, side * angleAt(options.x, options.y)).addScaledVector(out, -(options.sink ?? .001)), out, radius: options.radius, height: options.height ?? .55, skin: { Head: 1 }, cell, texels: 34, paint: options.paint });
  }
}

/** Two short tubes standing on the snout (a moray's nostrils): from `x`, `a` round from the back, `long`. */
export function eelTubes(tools: EelTools, options: { x: number; a: number; long: number; radius: number; dir: readonly [number, number, number]; root: RGB; rim: RGB; hole: RGB }) {
  const { mesh, point } = tools, { long, radius } = options;
  for (const side of [1, -1]) {
    const base = point(options.x, side * options.a), out = new Vector3(side * options.dir[0], options.dir[1], options.dir[2]).normalize(), u = new Vector3(0, 1, 0).cross(out).normalize(), w = out.clone().cross(u);
    mesh.begin();
    const rim = [0, 1].map((k) => Array.from({ length: 6 }, (_, i) => mesh.vertex(base.clone().addScaledVector(out, k * long - .002).addScaledVector(u, Math.cos(TAU * i / 6) * radius).addScaledVector(w, Math.sin(TAU * i / 6) * radius), k ? options.rim : options.root, { Head: 1 })));
    const end = mesh.vertex(base.clone().addScaledVector(out, long * .72), options.hole, { Head: 1 });
    for (let i = 0; i < 6; i++) { mesh.quad(rim[0][i], rim[0][(i + 1) % 6], rim[1][(i + 1) % 6], rim[1][i]); mesh.tri(rim[1][i], rim[1][(i + 1) % 6], end); }
    mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(base) });
  }
}

/** A fold of fin along the back (or the belly, `under`) from `from` to the tail's tip, `height` along it; its rays lean back by `lean` of that. */
export function eelFold(tools: EelTools, options: { under?: boolean; from: number; height: (x: number) => number; lean?: number; count?: number; texels?: readonly [number, number]; paint: (x: number, v: number, q: number, y: number) => RGB; wave?: number }) {
  const { mesh, back, belly, girth, neck, weight, chain } = tools, { from, height } = options, dir = options.under ? -1 : 1, lean = options.lean ?? .35;
  const at = (x: number, v: number) => new Vector3((options.wave ?? .0012) * v * Math.sin(x * 60) * dir, (options.under ? belly(x) + .004 : back(x) - .004) + dir * v * (height(x) + .004), zAt(Math.min(1.01, x + lean * v * height(x))));
  const cell = mesh.sheet.cell(0, 0, (t, v) => { const x = from + (1 - from) * t, p = at(x, v); return options.paint(.5 - p.z, v, options.under ? girth(x) + v * height(x) : -v * height(x), p.y); }, options.texels ?? [380, 22]);
  mesh.begin();
  // (closer together at both ends, where its edge turns)
  const count = options.count ?? 32, rows = Array.from({ length: count + 1 }, (_, i) => {
    const u = i / count, t = u - .125 * Math.sin(TAU * u), x = from + (1 - from) * t;
    return [0, .5, 1].map((v) => mesh.vertex(at(x, v), WHITE, x < neck + .03 ? weight(x) : chain(x), undefined, [cell, t, v]));
  });
  for (let i = 0; i < count; i++) for (let k = 0; k < 2; k++) mesh.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]);
  mesh.end({ closed: false, outward: () => new Vector3(1, 0, 0) });
}
