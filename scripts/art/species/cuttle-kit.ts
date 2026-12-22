/**
 * The parts of a cuttlefish or squid, shared by those drawn after the giant cuttlefish: a mantle open over the head, the head, a pair of big eyes, four pairs of
 * arms on the rig's four bone chains, and the fin along each side on its seven (CUTTLEFISH_FINS in marine-rigs.ts). Each species gives its own outlines and its
 * own skin.
 *
 * Model space: the arms point to +Z, the mantle's end is at -Z; `a` runs round the body from the middle of its back (0) to the middle of its belly (pi).
 */
import { Vector3 } from 'three';
import { blendSkins, chainSkin, clamp, hex, path, smoothstep, TAU, type MeshBuilder, type RGB, type RGBA, type Skin } from './kit';
import { lay } from './draw';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

type Curve = (x: number) => number;
type Point = readonly [number, number, number];
const WHITE: RGB = [1, 1, 1], PUPIL = hex('#0a0709');

/** Bones: Root in the body's middle, the mantle's, and the head's, hinged at the mantle's front. */
export function cuttleBones(at: { root: Vector3; mantle: Vector3; head: Vector3 }): BoneSpec[] {
  return [{ name: 'Root', parent: null, position: at.root }, { name: 'Mantle', parent: 'Root', position: at.mantle }, { name: 'Head', parent: 'Root', position: at.head }];
}

/**
 * A tube along the body from `front` (which may lie further forward on its back than under it) to `end`, `wide` across, standing `over` its middle line (`y`) and
 * hanging `under` it: the mantle, closed at its end, or the head.
 */
export function drawTube(mesh: MeshBuilder, o: {
  front: (a: number) => number; end: number; wide: Curve; over: Curve; under: Curve; y?: Curve; skin: (z: number) => Skin;
  paint: (at: { a: number; z: number; v: number; p: Vector3 }) => RGB | RGBA; cols: number; rows: number; texels: readonly [number, number];
  /** Lumps: how far (units) the skin stands out there. */
  lumps?: (a: number, z: number) => number;
  /** How square its section is (1 an ellipse, less: fuller at its corners), and how the rows crowd toward the end (1 evenly). */
  square?: number; crowd?: number; tuck?: number;
}) {
  const { y = () => 0, square = .85, crowd = 1.15, tuck = .16 } = o;
  const surface = (a: number, v: number) => {
    const front = o.front(a), z = front + (o.end - front) * (crowd === 1 ? v : Math.sin(v * Math.PI / 2) ** crowd), c = Math.cos(a), s = Math.sin(a), w = Math.max(.0005, o.wide(z)), in_ = 1 - tuck * smoothstep(.07, 0, v);
    const p = new Vector3(Math.sign(s) * Math.abs(s) ** square * w * in_, y(z) + (c > 0 ? o.over(z) : o.under(z)) * c * in_, z);
    if (o.lumps) p.add(new Vector3(s, c, 0).multiplyScalar(o.lumps(Math.abs(a), z)));
    return p;
  };
  patch(mesh, {
    cols: o.cols, rows: o.rows, mirrored: true, texels: o.texels, at: (u, v) => surface(TAU * u - Math.PI, v),
    paint: (u, v, p) => o.paint({ a: Math.abs(TAU * u - Math.PI), z: p.z, v, p }), skin: (p) => o.skin(p.z), outward: (p) => p.clone().sub(new Vector3(0, y(p.z), clamp(p.z, o.end + .1, 9))),
  });
  return surface;
}

/**
 * One arm on a chain of two bones: its middle line, half its width and how flat it is, and which way its back faces (the angle round the bundle, 0 up, + to the
 * animal's left).
 */
export type CuttleArm = { group: 'U' | 'D'; line: readonly Point[]; width: Curve; flat: number; roll: number; paint: (at: { a: number; v: number; w: number }) => RGB | RGBA; texels?: readonly [number, number]; cols?: number; rows?: number; /** Its rows crowd to its tip, for a round one. */ round?: boolean };
/** Four pairs of arms (the left's are given, the right's mirror them), the upper two on the rig's upper chains; `joints` is where each chain's two hinges are, for the upper and the lower. */
export function drawCuttleArms(mesh: MeshBuilder, bones: BoneSpec[], arms: readonly CuttleArm[], joints: Readonly<Record<'U' | 'D', readonly [Point, Point]>>, hinge: readonly [number, number] = [.08, .5]) {
  const cells = new Map<number, Cell>();
  for (const [side, sx] of [['L', 1], ['R', -1]] as const) {
    for (const group of ['U', 'D'] as const) joints[group].forEach(([x, y, z], k) => bones.push({ name: `Arm${side}${group}${k + 1}`, parent: k ? `Arm${side}${group}1` : 'Head', position: new Vector3(sx * x, y, z) }));
    arms.forEach((arm, i) => {
      const line = path(arm.line.map(([x, y, z]) => [sx * x, y, z] as const)), names = [`Arm${side}${arm.group}1`, `Arm${side}${arm.group}2`];
      const frame = (v: number) => {
        const along = line(Math.min(1, v + .02)).sub(line(Math.max(0, v - .02))).normalize(), back = new Vector3(sx * Math.sin(arm.roll), Math.cos(arm.roll), .75);
        back.addScaledVector(along, -back.dot(along)).normalize();
        return { back, across: back.clone().cross(along) };
      };
      const samples = Array.from({ length: 16 }, (_, k) => line(k / 15));
      const made = patch(mesh, {
        cols: arm.cols ?? 8, rows: arm.rows ?? 9, mirrored: true, spread: arm.round ? (v) => Math.sin(v * Math.PI / 2) : undefined, texels: cells.get(i) ?? arm.texels ?? [44, 100],
        at: (u, v) => { const a = TAU * u - Math.PI, w = arm.width(v), { back, across } = frame(v); return line(v).addScaledVector(across, Math.sin(a) * w).addScaledVector(back, Math.cos(a) * w * arm.flat); },
        paint: (u, v) => arm.paint({ a: Math.abs(TAU * u - Math.PI), v, w: arm.width(v) }),
        skin: (_p, _u, v) => blendSkins({ Head: 1 }, chainSkin(v, hinge, names, 1), smoothstep(hinge[0] - .06, hinge[0] + .1, v)),
        outward: (p) => p.clone().sub(samples.reduce((best, c) => (c.distanceToSquared(p) < best.distanceToSquared(p) ? c : best))),
      });
      cells.set(i, made);
    });
  }
}

/** The fin along each side: a sheet from its root on the body (`root` at z) out by `breadth`, `rise` up or down there; `at`: the seven hinges' z, front to back. */
export function drawFins(mesh: MeshBuilder, bones: BoneSpec[], o: {
  from: number; to: number; at: readonly number[]; root: (z: number) => { x: number; y: number }; breadth: (t: number) => number; rise: (t: number, v: number) => number;
  paint: (at: { t: number; v: number }) => RGB | RGBA; cols?: number; rows?: number; texels?: readonly [number, number];
  /** How the columns crowd toward its end (1 evenly), and how far out its root holds still. */
  crowd?: number; still?: number;
  /** Which way it runs out where it lies: straight out from the body's side (0) or square to its edge (1). */
  square?: number;
  /** From how far along (0 to 1) the two begin to close behind the body, to meet there in one round end (left out: they stay apart). */
  close?: number;
}) {
  const { crowd = 1.1, still = .45, square = 1, close = 2 } = o, up = new Vector3(0, 1, 0);
  const zAt = (t: number) => o.from + (o.to - o.from) * (crowd === 1 ? t : Math.sin(t * Math.PI / 2) ** crowd);
  let cell: Cell | undefined;
  for (const side of [1, -1] as const) {
    const names = o.at.map((_, i) => `Fin${side > 0 ? 'L' : 'R'}${i + 1}`);
    o.at.forEach((z, i) => { const { x, y } = o.root(z); bones.push({ name: names[i], parent: 'Mantle', position: new Vector3(side * x, y, z) }); });
    cell = patch(mesh, {
      cols: o.cols ?? 30, rows: o.rows ?? 4, texels: cell ?? o.texels ?? [260, 40],
      at: (t, v) => {
        const z = zAt(t), { x, y } = o.root(z), slope = (o.root(z + .002).x - o.root(z - .002).x) / .004, turn = clamp((t - close) / Math.max(.001, 1 - close));
        const out = new Vector3(side, 0, -square * clamp(slope, -20, 20)).normalize().lerp(new Vector3(0, 0, -1), turn).normalize();
        const p = new Vector3(side * x * (1 - turn), y, z).addScaledVector(out, v * o.breadth(t));
        p.y += o.rise(t, v);
        return p;
      },
      paint: (t, v) => o.paint({ t, v }), skin: (p, _t, v) => blendSkins({ Mantle: 1 }, chainSkin(-p.z, o.at.map((z) => -z), names, -o.to + .02), smoothstep(0, still, v)), outward: () => up,
    });
  }
}

/**
 * The two big eyes: domes standing out of a swelling of the head. `pupil` is `w` (a cuttlefish's) or `round` (a squid's: `size` of the dome); `paint` colours the
 * rest at x (forward), y (up) and r from its middle, -1 to 1 each.
 */
export function drawBigEyes(mesh: MeshBuilder, o: {
  at: Vector3; out: Vector3; radius: number; height?: number; proud: number; lid?: { size: readonly [number, number, number]; paint: (u: number, v: number) => RGB | RGBA; texels?: readonly [number, number]; cols?: number; rows?: number; /** Its rows crowd to its tip, for a round one. */ round?: boolean };
  pupil: 'w' | 'round'; size?: number; paint: (x: number, y: number, r: number) => RGB; texels?: number; skin?: Skin;
}) {
  const skin = o.skin ?? { Head: 1 };
  let eye: Cell | undefined, lid: Cell | undefined;
  for (const side of [1, -1]) {
    const c = new Vector3(side * o.at.x, o.at.y, o.at.z), out = new Vector3(side * o.out.x, o.out.y, o.out.z).normalize();
    if (o.lid) {
      const { size: [sx, sy, sz], paint } = o.lid;
      lid = patch(mesh, {
        cols: o.lid.cols ?? 14, rows: o.lid.rows ?? 6, mirrored: true, texels: lid ?? o.lid.texels ?? [40, 34],
        at: (u, v) => { const phi = Math.PI * (.04 + .7 * v), a = TAU * u; return c.clone().add(new Vector3(side * Math.cos(phi) * sx, Math.sin(phi) * Math.cos(a) * sy, Math.sin(phi) * Math.sin(a) * sz)); },
        paint: (u, v) => paint(u, v), skin: () => skin, outward: (p) => p.clone().sub(c),
      });
    }
    eye = domeEye(mesh, {
      center: c.clone().addScaledVector(out, o.proud), out, radius: o.radius, height: o.height ?? .5, skin, cell: eye, texels: o.texels ?? 60, round: 16,
      paint: (x, y, r) => {
        let color = o.paint(x, y, r);
        if (o.pupil === 'w') {
          const w = -.02 - .2 * Math.cos(x * Math.PI * 2.1) * (Math.abs(x) < .72 ? 1 : 0);
          color = lay(color, PUPIL, Math.min(.105 - Math.abs(y - w - .02), .7 - Math.abs(x)), .04);
        } else color = lay(color, PUPIL, (o.size ?? .45) - r, .05);
        return lay(color, WHITE, .1 - Math.hypot(x - .3, y - .3), .04);
      },
    });
  }
}
