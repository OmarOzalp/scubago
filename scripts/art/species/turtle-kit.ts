/**
 * The sea turtles: a domed shell with its plates (scutes) drawn on it from above, a pale plastron under it, a head and flippers tiled with scales
 * between pale seams. Each species brings its own outline, its plates, its colours and its head.
 *
 * Model space: head tip near z = +.5, tail tip near z = -.5 (one body length), nose +Z, Y up, +X the animal's left.
 */
import { Vector3 } from 'three';
import { blendSkins, chainSkin, clamp, curve, fin, MeshBuilder, mix, path, smoothstep, TAU, type RGB } from './kit';
import { lay, lumps, mottle, scattered, stroke, type XY } from './draw';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';
import type { Points } from './shark';

type P3 = readonly [number, number, number];
/** Where a place on the shell is: which plate, how near its seam, and the place seen from the plate's own middle (where its growth rings and streaks start). */
export type Plate = { kind: 'vertebral' | 'costal' | 'marginal'; index: number; seam: number; dx: number; dz: number; x: number; z: number; rim: number };

export type Turtle = {
  /** The shell from above: half its width along it (0 its front to 1 its rear; units), and where its front and rear lie. */
  outline: Points; front: number; back: number;
  /** How high it stands along its middle, and how the dome falls to the rim (.5 round, more flat-topped less). */
  height: Points; round?: number;
  /** Teeth along the rear rim, how far each stands out. */
  teeth?: number;
  /** Its plates, on one half: the edge of the middle row [along (0 to 1), half width], waists and corners by turns from the first waist; where along the shell each seam between the side plates
   * leaves that edge and where it meets the ring of edge plates (`ring`, a share of the way out). None: a shell with no plates. */
  plates?: { middle: Points; seams: readonly (readonly [from: number, to: number])[]; ring: number; edge: number };
  /** Ridges running along it, [half-way out at the middle (0 to 1)], and how high. */
  ridges?: { at: readonly number[]; height: number };
  shell: (plate: Plate) => RGB; seam: { color: RGB; width: number };
  belly: RGB; bellySeam: RGB;
  /** The head: its top, its underside and half its width, along z from the neck (first) to the beak's tip (last). */
  head: { top: Points; bottom: Points; wide: Points; eye: readonly [z: number, y: number]; eyeSize: number; mouth: readonly XY[]; hook?: number };
  skin: { scale: RGB; scale2?: RGB; seam: RGB; below: RGB; beak: RGB; beakStreak?: RGB; iris: RGB; neck: RGB };
  /** Size of the scales on the head and the flippers (0: smooth skin, `speckle` instead). */
  scales: { head: number; flipper: number };
  speckle?: (x: number, y: number, c: RGB) => RGB;
  frontFlipper: { le: readonly P3[]; te: readonly P3[]; shoulder: P3; elbow: P3; thickness?: number };
  rearFlipper: { le: readonly P3[]; te: readonly P3[]; root: P3 };
  claws?: readonly number[];
};

/** Streaks running out from a plate's middle: 0 to 1, about `count` round it. */
export const sunburst = (p: Plate, count: number, seed: number) => { const a = Math.atan2(p.dz, p.dx), r = Math.hypot(p.dx, p.dz); return .5 + .5 * lumps(Math.cos(a) * count * .32 + p.index * 9 + seed, Math.sin(a) * count * .32 + r * 5, seed + p.index) + .25 * lumps(Math.cos(a) * count * .8, Math.sin(a) * count * .8 + r * 9, seed + 3); };

export function buildTurtle(t: Turtle) {
  const mesh = new MeshBuilder(), bones: BoneSpec[] = [{ name: 'Root', parent: null, position: new Vector3(0, 0, -.02) }, { name: 'Head', parent: 'Root', position: new Vector3(0, .004, .26) }, { name: 'Tail', parent: 'Root', position: new Vector3(0, -.012, -.4) }];
  const long = t.front - t.back, wide = curve(t.outline), high = curve(t.height), zAt = (q: number) => t.front - long * q, RIM = .001, round = t.round ?? .55, still = { Root: 1 };
  const tooth = (q: number) => (t.teeth ? t.teeth * smoothstep(.55, .8, q) * (1 - ((q * 24) % 1)) : 0);

  // --- The shell, drawn as seen from above ---
  const lines: { shape: (x: number, y: number) => number }[] = [];
  const { plates } = t, middle = plates ? curve(plates.middle) : () => 0, ringAt = plates?.ring ?? 1;
  if (plates) {
    // (in units, x across and y along the shell)
    const at = (q: number, x: number): XY => [x, q * long], half = t.seam.width;
    const ring = Array.from({ length: 33 }, (_, i) => { const q = .035 + .93 * i / 32; return at(q, wide(q) * ringAt); });
    lines.push({ shape: stroke([at(.035, 0), ...ring, at(.965, 0)], half, true) }, { shape: stroke(plates.middle.map(([q, x]) => at(q, x)), half, true) });
    plates.middle.forEach(([q, x], i) => { if (i % 2 === 0) lines.push({ shape: stroke([at(q, 0), at(q, x)], half, true) }); });
    for (const [from, to] of plates.seams) lines.push({ shape: stroke([at(from, middle(from)), at(to, wide(to) * ringAt)], half, true) });
    for (let i = 0; i < plates.edge; i++) { const q = .06 + .9 * (i / (plates.edge - 1)) ** .92; lines.push({ shape: stroke([at(q, wide(q) * ringAt), at(q + (q - .5) * .03, wide(q) * 1.03)], half, true) }); }
  }
  const paintShell = (across: number, q: number): RGB => {
    const w = wide(q), x = across * w, z = q * long;
    let seam = 9;
    for (const { shape } of lines) seam = Math.min(seam, -shape(x, z));
    let kind: Plate['kind'] = 'costal', index = 0, cx = 0, cz = 0;
    if (plates) {
      const nodes = plates.middle, edges = [plates.middle[0][0], ...plates.seams.map(([a, b]) => (a + b) / 2), .93];
      if (across > ringAt || q < .035 || q > .965) { kind = 'marginal'; index = Math.floor(q * plates.edge); cx = w * ringAt; cz = (index + .5) / plates.edge * long; }
      else if (x < middle(q)) { kind = 'vertebral'; while (index < nodes.length / 2 - 1 && q > nodes[Math.min(nodes.length - 1, (index + 1) * 2)][0]) index++; cx = 0; cz = Math.min(.93, nodes[Math.min(nodes.length - 1, index * 2 + 2)][0]) * long - .02; }
      else {
        // (a side plate, by which seams it lies between: they slant)
        const slant = (k: number) => { const [a, b] = plates.seams[k], f = clamp((x - middle(a)) / Math.max(.01, wide(b) * ringAt - middle(a))); return a + (b - a) * f; };
        while (index < plates.seams.length && q > slant(index)) index++;
        const [a, b] = [edges[index] ?? .05, edges[index + 1] ?? .93];
        cz = (a + (b - a) * .8) * long; cx = middle((a + b) / 2) + .012;
      }
    }
    const c = t.shell({ kind, index, seam, dx: x - cx, dz: z - cz, x, z, rim: across });
    return plates ? lay(mix(c, [c[0] * .45, c[1] * .45, c[2] * .45], .6 * smoothstep(.012, .002, seam)), t.seam.color, -seam, .0016, .85) : c;
  };
  const top = (u: number, v: number) => {
    const across = 1 - 2 * u, q = v, w = Math.max(.0005, wide(q)) * (1 + tooth(q) * smoothstep(.8, 1, Math.abs(across))), h = high(q);
    let y = RIM + h * (1 - Math.abs(across) ** 2.3) ** round;
    if (t.ridges) for (const at of t.ridges.at) for (const side of at ? [1, -1] : [1]) y += t.ridges.height * Math.exp(-(((across - side * at) / .035) ** 2)) * smoothstep(0, .12, q) * smoothstep(1.02, .9, q);
    return new Vector3(across * w, y, zAt(q));
  };
  const columns = t.ridges ? 36 : 22;
  patch(mesh, { cols: columns, rows: 20, mirrored: true, texels: [150, 290], spread: (v) => .5 - .5 * Math.cos(Math.PI * v), at: top, outward: () => new Vector3(0, 1, 0), skin: () => still, paint: (u, v) => paintShell(1 - 2 * u, v) });
  // The plastron and the shell's underside.
  patch(mesh, {
    cols: 12, rows: 12, mirrored: true, texels: [44, 90], spread: (v) => .5 - .5 * Math.cos(Math.PI * v), outward: () => new Vector3(0, -1, 0), skin: () => still,
    at: (u, v) => { const across = 1 - 2 * u, w = Math.max(.0005, wide(v)) * (1 + tooth(v) * smoothstep(.8, 1, Math.abs(across))); return new Vector3(across * w, RIM - .062 * Math.min(1, high(v) / .08) * (1 - Math.abs(across) ** 3) ** .8, zAt(v)); },
    paint: (u, v) => { const across = 1 - 2 * u; let c = mix(t.belly, t.skin.scale, .55 * smoothstep(.78, .98, across)); c = mix(c, t.bellySeam, .4 * smoothstep(0, .5, mottle(across * 5, v * 9, 4))); return lay(c, t.bellySeam, .006 - Math.min(across * .3, Math.abs(((v * 5.6) % 1) - .5) * .12), .004, .8 * smoothstep(.75, .6, across)); },
  });

  /** Skin tiled with scales about `size` across, a pale seam between them. */
  const tiles = (x: number, y: number, size: number, seed: number, seamWidth = .036): RGB => {
    const { near, next, own } = scattered(x / size, y / size, seed, .62);
    const plate = mix(t.skin.scale, t.skin.scale2 ?? t.skin.scale, smoothstep(.35, .75, own));
    return lay(mix(plate, t.skin.seam, .22 * smoothstep(.3, .0, next - near - .12)), t.skin.seam, seamWidth * 2 - (next - near), .045);
  };

  // --- The head and neck ---
  const { head } = t, hTop = curve(head.top), hBottom = curve(head.bottom), hWide = curve(head.wide), zNeck = head.top[0][0], zBeak = head.top[head.top.length - 1][0], NECK = zNeck + .32 * (zBeak - zNeck);
  const mouth = stroke(head.mouth, .0032), [eyeZ, eyeY] = head.eye;
  const headAt = (u: number, v: number) => { const a = TAU * u - Math.PI, z = zNeck + (zBeak - zNeck) * v, m = (hTop(z) + hBottom(z)) / 2, k = Math.sin(a), c = Math.cos(a); return new Vector3(Math.sign(k) * Math.abs(k) ** .88 * hWide(z), m + (hTop(z) - m) * c, z); };
  patch(mesh, {
    cols: 18, rows: 18, mirrored: true, texels: [110, 170], spread: (v) => 1 - (1 - v) ** 1.35, at: headAt, outward: (p) => p.clone().sub(new Vector3(0, (hTop(p.z) + hBottom(p.z)) / 2, Math.min(p.z, zBeak - .03))),
    skin: (p) => blendSkins(still, { Head: 1 }, smoothstep(.2, .28, p.z)),
    paint: (u, _v, p) => {
      const round = Math.abs(TAU * u - Math.PI), arc = round * .055, { z } = p;
      const neck = smoothstep(NECK + .02, NECK - .02, z), low = smoothstep(1.75, 2.15, round + .2 * smoothstep(zBeak - .06, zBeak, z)), beak = smoothstep(zBeak - .058, zBeak - .038, z + .03 * smoothstep(1.2, .4, round));
      let c = t.scales.head ? tiles(z, arc, t.scales.head * (1 + .7 * smoothstep(.9, .2, round)), 11) : t.skin.scale;
      if (t.speckle) c = t.speckle(z * 1.3 + 3, arc * 1.3, c);
      c = mix(c, mix(t.skin.neck, t.skin.below, smoothstep(1.2, 2.2, round) + .25 * lumps(z * 60, arc * 60, 6)), neck);
      c = mix(c, t.skin.below, low * .94);
      c = mix(c, t.skin.beak, beak * .95);
      if (t.skin.beakStreak) c = mix(c, t.skin.beakStreak, .8 * beak * smoothstep(.05, .35, lumps(arc * 95, z * 26, 9)) * (1 - low));
      return lay(c, mix(t.skin.scale, [0, 0, 0], .5), mouth(z, p.y), .002, .95 * smoothstep(.35, .7, round));
    },
  });
  // The beak's hook.
  if (head.hook) patch(mesh, { cols: 8, rows: 4, mirrored: true, texels: [8, 12], skin: () => ({ Head: 1 }), outward: (p) => p.clone().sub(new Vector3(0, hBottom(zBeak), zBeak - .02)), paint: () => t.skin.beak, at: (u, v) => { const a = TAU * u, r = .014 * (1 - v ** 1.5), z = zBeak - .012 + .016 * v; return new Vector3(Math.sin(a) * r, (hTop(zBeak) + hBottom(zBeak)) / 2 + .006 + Math.cos(a) * r - head.hook! * v * v, z); } });
  let eye: Cell | undefined;
  for (const side of [1, -1]) {
    const m = (hTop(eyeZ) + hBottom(eyeZ)) / 2, k = Math.sqrt(Math.max(0, 1 - ((eyeY - m) / (hTop(eyeZ) - m)) ** 2)), at = new Vector3(side * hWide(eyeZ) * k ** .88, eyeY, eyeZ), out = new Vector3(side, .32, .42).normalize();
    eye = domeEye(mesh, {
      center: at.addScaledVector(out, -.002), out, radius: head.eyeSize, height: .5, skin: { Head: 1 }, cell: eye, texels: 48,
      // A dark, wet eye between heavy pale lids.
      paint: (x, y, r) => {
        const open = .62 - Math.abs(y + .05 - .1 * x) - .5 * x * x;
        let c = lay(mix(t.skin.scale, t.skin.seam, .35 + .3 * smoothstep(.1, -.1, Math.sin(r * 26))), t.skin.scale, r - .9, .05);
        c = lay(c, t.skin.iris, open, .06);
        c = lay(c, [.012, .01, .01], Math.min(open, .4 - Math.hypot(x, y + .03)), .06);
        return lay(c, [1, 1, 1], .1 - Math.hypot(x - .18, y - .16), .04);
      },
    });
  }

  // --- Flippers ---
  const flipper = (le: (v: number) => Vector3, te: (v: number) => Vector3, thickness: number, stations: number, skin: (v: number) => Record<string, number>, reach: number, cells: Cell[]) => fin(mesh, {
    stations, chordPoints: 7, le, te, cells, thickness: (v) => thickness * (1 - .65 * v), side: new Vector3(0, 1, 0), skin: (_p, v) => skin(v),
    color: (_p, v, u, face) => {
      const across = le(v).distanceTo(te(v)) * u, along = v * reach;
      if (face < 0) return mix(t.skin.below, t.skin.scale, .55 * smoothstep(.12, .0, u) + .35 * smoothstep(.75, 1, v) + .2 * smoothstep(0, .4, lumps(along * 30, across * 30, 5)));
      // (large scales along the front edge, smaller behind)
      let c = t.scales.flipper ? tiles(along, across * 1.15, t.scales.flipper * (1.15 - .45 * smoothstep(.1, .7, u)), 21) : t.skin.scale;
      if (t.speckle) c = t.speckle(along, across, c);
      return mix(c, t.skin.seam, .75 * smoothstep(.93, .99, u) * (t.scales.flipper ? 1 : .3));
    },
  });
  const line = (points: readonly P3[], side: number) => path(points.map((p) => [p[0] * side, p[1], p[2]] as const)), frontCells: Cell[] = [], rearCells: Cell[] = [];
  for (const side of [1, -1]) {
    const f = t.frontFlipper, le = line(f.le, side), te = line(f.te, side), [upper, lower] = side > 0 ? ['FrontL1', 'FrontL2'] : ['FrontR1', 'FrontR2'], skin = (v: number) => blendSkins(still, chainSkin(v, [0, .45], [upper, lower], 1), smoothstep(.02, .12, v));
    flipper(le, te, f.thickness ?? .042, 15, skin, .62, frontCells);
    for (const v of t.claws ?? []) {
      const a = le(v), out = a.clone().sub(te(v)).setY(0).normalize(), ahead = le(Math.min(1, v + .04)).sub(le(v)).normalize(), tip = a.clone().addScaledVector(out, .012).addScaledVector(ahead, .02), up = new Vector3(0, .006, 0), weights = skin(v);
      mesh.begin();
      const [p, q, r, s] = [a.clone().addScaledVector(ahead, .007), a.clone().addScaledVector(ahead, -.007), a.clone().add(up), tip].map((point, i) => mesh.vertex(point, i === 3 ? t.skin.seam : t.skin.scale, weights));
      mesh.tri(p, r, s); mesh.tri(r, q, s); mesh.tri(q, p, s);
      mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(a) });
    }
    bones.push({ name: upper, parent: 'Root', position: new Vector3(side * f.shoulder[0], f.shoulder[1], f.shoulder[2]) }, { name: lower, parent: upper, position: new Vector3(side * f.elbow[0], f.elbow[1], f.elbow[2]) });
    const r = t.rearFlipper, name = side > 0 ? 'RearL' : 'RearR';
    flipper(line(r.le, side), line(r.te, side), .026, 9, (v) => blendSkins(still, { [name]: 1 }, smoothstep(.05, .3, v)), .3, rearCells);
    bones.push({ name, parent: 'Root', position: new Vector3(side * r.root[0], r.root[1], r.root[2]) });
  }
  // A short tail under the shell's rear.
  patch(mesh, {
    cols: 8, rows: 4, mirrored: true, texels: [12, 24], outward: (p) => p.clone().setZ(0).add(new Vector3(0, .014, 0)), skin: (p) => blendSkins(still, { Tail: 1 }, smoothstep(-.39, -.43, p.z)),
    at: (u, v) => { const a = TAU * u, r = .024 * (1 - v) ** .7 + .0005, z = t.back + .05 - (t.back + .05 + .5) * v; return new Vector3(Math.sin(a) * r, -.014 + Math.cos(a) * r * .8, z); },
    paint: (u, v) => mix(tiles(v * .1, u * .05, .012, 5), t.skin.below, smoothstep(.25, .1, Math.abs(u - .5) < .25 ? 0 : 1) * .2),
  });
  return { mesh, bones };
}
