/**
 * An octopus's parts, shared by the octopuses: eight arms lying where each species lays them, the web between them, the head and the bag of a mantle
 * behind it, the eyes and the horns over them. Each species gives its own outlines, its own pose and its own skin; only the bones are the same
 * (OCTOPUS_ARMS in marine-rigs.ts).
 *
 * Model space: forward (the way it walks) is +Z, the floor it stands on is y = 0; the arms span about one unit, the mantle trails behind (toward -Z).
 */
import { Vector3 } from 'three';
import { OCTOPUS_ARMS, octopusArmBone, OCTOPUS_SEGMENTS } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, clamp, hex, mix, smoothstep, TAU, type MeshBuilder, type RGB, type Skin } from './kit';
import { lay, lumps } from './draw';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const WHITE: RGB = [1, 1, 1];
type Curve = (x: number) => number;

/** One arm's lie: how far its tip curls (rad, + to the animal's left), a lazier bend before it, and from where along it (0 to 1) and how suddenly the curl begins. */
export type Lie = readonly [curl: number, bend: number, from?: number, power?: number];
export type Arm = {
  name: string; angle: number;
  /** Its middle line (y as `height` says) and the way it heads (rad from +Z toward +X), at a length `d` along it, seen from above. */
  middle: (d: number) => Vector3; way: (d: number) => number;
  /** The way it runs there in space, the way across it (level), and its own up. */
  frame: (d: number) => { along: Vector3; across: Vector3; up: Vector3 };
  skin: (d: number) => Skin;
};
export type ArmsShape = {
  /** Where the arms meet (Root sits here). */
  crown: Vector3;
  /** Each arm's segment joints, as lengths along it seen from above, and its end. */
  joints: readonly number[]; end: number;
  /** Its middle's height along it, and one arm's own lift besides. */
  height: Curve; lift?: (d: number, name: string) => number;
  lies: Readonly<Record<string, Lie>>;
  /** Where along it the arms leave the head and begin to move. */
  loose?: readonly [number, number];
  /** Its joints lie in the arm itself, not on the floor under it (an arm held up off the floor). */
  held?: boolean;
  /** An arm longer or shorter than the rest (a share of its length). */
  length?: Readonly<Record<string, number>>;
};

/** The eight arms' lines and bones (`Root` too); draw them with `drawArms`. */
export function layArms(bones: BoneSpec[], shape: ArmsShape): Arm[] {
  const { crown, joints, end, height, lift = () => 0, lies, loose = [.05, .1] } = shape, STEPS = 140;
  bones.push({ name: 'Root', parent: null, position: crown.clone() });
  return OCTOPUS_ARMS.map(({ name, angle }) => {
    const [curl, bend, from = .5, power = 1.5] = lies[name], long = shape.length?.[name] ?? 1;
    const points: Vector3[] = [new Vector3(crown.x, 0, crown.z)], ways: number[] = [];
    for (let i = 0; i < STEPS; i++) {
      const t = i / STEPS, way = angle + bend * Math.sin(Math.PI * clamp((t - .12) / .7)) + curl * Math.max(0, (t - from) / (1 - from)) ** power;
      ways.push(way);
      points.push(points[i].clone().add(new Vector3(Math.sin(way), 0, Math.cos(way)).multiplyScalar(end * long / STEPS)));
    }
    ways.push(ways[STEPS - 1]);
    const middle = (d: number) => { const f = clamp(d / end) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)); return points[i].clone().lerp(points[i + 1], f - i).setY(height(d) + lift(d, name)); };
    const way = (d: number) => { const f = clamp(d / end) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)); return ways[i] + (ways[i + 1] - ways[i]) * (f - i); };
    const frame = (d: number) => {
      const h = way(d), a = Math.max(0, d - .006), b = Math.min(end, d + .006), rise = Math.atan2(middle(b).y - middle(a).y, (b - a) * long);
      const across = new Vector3(Math.cos(h), 0, -Math.sin(h)), along = new Vector3(Math.sin(h) * Math.cos(rise), Math.sin(rise), Math.cos(h) * Math.cos(rise));
      return { along, across, up: along.clone().cross(across) };
    };
    const names = Array.from({ length: OCTOPUS_SEGMENTS }, (_, s) => octopusArmBone(name, s + 1));
    names.forEach((bone, s) => bones.push({ name: bone, parent: s ? names[s - 1] : 'Root', position: shape.held ? middle(joints[s]) : middle(joints[s]).setY(Math.min(.03, height(joints[s]))) }));
    return { name, angle, middle, way, frame, skin: (d) => blendSkins({ Root: 1 }, chainSkin(d, joints, names, end), smoothstep(loose[0], loose[1], d)) };
  });
}

/** Where on an arm's skin a texel is: `d` along it, `w` half its width there; `q` round it, 0 the middle of its underside, .5 its edge, 1 the top; `side` how far (units) from the middle of its back. */
export type OnArm = { d: number; w: number; q: number; side: number };
/** The arms, round a flat underside, all wearing one picture (or `skins` of them). */
export function drawArms(mesh: MeshBuilder, arms: Arm[], o: {
  from: number; end: number; width: Curve; paint: (at: OnArm, arm: Arm) => RGB;
  /** How much it stands over its middle line and hangs under it, as shares of its half width. */
  over?: number | Curve; under?: number; cols?: number; rows?: number; texels?: readonly [number, number];
  /** Each arm wears its own picture (marks that differ from arm to arm). */
  own?: boolean;
}) {
  const { from, end, width, under = .16 } = o, over = typeof o.over === 'function' ? o.over : () => (o.over as number | undefined) ?? .72;
  let cell: Cell | undefined;
  for (const arm of arms) {
    const along = (v: number) => from + (end - from) * v, line = Array.from({ length: 40 }, (_, i) => arm.middle(along(i / 39)));
    const made = patch(mesh, {
      cols: o.cols ?? 8, rows: o.rows ?? 18, mirrored: true, texels: (!o.own && cell) || (o.texels ?? [44, 250]), spread: (v) => v * (1.15 - .15 * v),
      // (six sides: a corner at each edge, its back and its underside)
      ...(o.cols === 6 && { gather: (u: number) => [0, .22, .36, .5, .64, .78, 1][Math.round(u * 6)] }),
      at: (u, v) => {
        const d = along(v), a = TAU * u - Math.PI / 2, w = width(d), { across, up } = arm.frame(d);
        return arm.middle(d).addScaledVector(across, Math.cos(a) * w).addScaledVector(up, (Math.sin(a) > 0 ? over(d) : under) * w * Math.sin(a));
      },
      paint: (u, v) => { const q = u * 2, d = along(v), w = width(d); return o.paint({ d, w, q, side: (1 - q) * w * 1.6 }, arm); },
      skin: (_p, _u, v) => arm.skin(along(v)),
      outward: (p) => p.clone().sub(line.reduce((best, c) => (c.distanceToSquared(p) < best.distanceToSquared(p) ? c : best))).add(new Vector3(0, p.y > line[0].y ? 1e-4 : 0, 0)),
    });
    cell ??= made;
  }
}

/** Two rows of suckers down the underside of an arm (and a pale one at its edge, which shows from the side): `inside` how far within one a texel is. */
export function sucker({ d, w, q }: OnArm, pitch: number, at = .24, size = .17) {
  const beat = ((d % pitch) / pitch - .5) * pitch;
  return size * w - Math.hypot(beat, (q - at) * w * 1.7);
}

/** Where on the skirt a texel is: `t` across from arm to arm (0 and 1 on an arm), `d` out along the arms, `round` from its back (0) to its front (1). */
export type OnSkirt = { t: number; v: number; d: number; round: number };
/**
 * The web between the arms, one skirt all the way round: down from the head like a tent and out over the floor, its edge drawn back in a bow between each two.
 * It wears one picture, the same on its left as on its right.
 */
export function drawSkirt(mesh: MeshBuilder, arms: Arm[], o: {
  crown: Vector3; from: number;
  /** How far out along the arms it is webbed, and how far its edge is drawn back at its middle (`wide`: the angle between the two arms, rad). */
  reach: number; bow: (wide: number) => number;
  /** How it stands off the arms' own height: at a length `d` out and `t` across. */
  stand?: (d: number, t: number) => number;
  paint: (at: OnSkirt) => RGB; across?: number; rows?: number; texels?: readonly [number, number];
}) {
  const order = [...arms].sort((a, b) => a.angle - b.angle), n = order.length, per = o.across ?? 6;
  const { stand = (d, t) => .012 * Math.min(1, d / .05) * (1 - .55 * Math.sin(Math.PI * t)) } = o;
  // (u runs once round it from the middle of its back)
  const place = (u: number, v: number) => {
    const g = clamp(u) * n - .5, i = Math.floor(g), t = g - i, a = order[(i + n) % n], b = order[(i + 1) % n], wide = ((b.angle - a.angle) % TAU + TAU) % TAU;
    return { a, b, t, d: o.from + (o.reach - o.bow(wide) * Math.sin(Math.PI * t) ** .7 - o.from) * v };
  };
  patch(mesh, {
    cols: n * per, rows: o.rows ?? 7, mirrored: true, texels: o.texels ?? [250, 110],
    at: (u, v) => {
      const { a, b, t, d } = place(u, v), p = a.middle(d), q = b.middle(d), high = p.y + (q.y - p.y) * t, r = Math.hypot(p.x - o.crown.x, p.z - o.crown.z) * (1 - t) + Math.hypot(q.x - o.crown.x, q.z - o.crown.z) * t;
      // Round the crown rather than straight across from arm to arm.
      const m = p.lerp(q, t).sub(o.crown).setY(0), k = Math.min(1.35, r / Math.max(1e-5, m.length()));
      return m.multiplyScalar(1 + (k - 1) * .8).add(o.crown).setY(high + stand(d, t));
    },
    paint: (u, v) => { const { t, d } = place(u, v); return o.paint({ t, v, d, round: 1 - Math.abs(1 - 2 * u) }); },
    skin: (_p, u, v) => { const { a, b, t, d } = place(u, v); return blendSkins(a.skin(d), b.skin(d), t); }, outward: () => new Vector3(0, 1, 0),
  });
}

/** Head and mantle: rings round a line up out of the skirt, over the neck and back into the bag. `round` in its paint is 0 along the back to 1 under the belly. */
export type BodyShape = {
  neck: Vector3; spine: (v: number) => Vector3; wide: Curve; tall: Curve;
  /** Where along the line (0 to 1) the mantle's own bone takes over. */
  hinge: readonly [number, number];
  paint: (at: { v: number; round: number; p: Vector3 }) => RGB;
  /** Lumps on it: how far (units) its skin stands out at `v` along and `round` it, either side alike. */
  lumps?: (v: number, round: number) => number;
  cols?: number; rows?: number; texels?: readonly [number, number];
};
export function drawBody(mesh: MeshBuilder, bones: BoneSpec[], o: BodyShape) {
  bones.push({ name: 'Mantle', parent: 'Root', position: o.neck.clone() });
  const side = new Vector3(1, 0, 0), skin = (v: number) => blendSkins({ Root: 1 }, { Mantle: 1 }, smoothstep(o.hinge[0], o.hinge[1], v));
  /** A place on it: `v` along it, `a` round it (0 along its back, + to its left, pi under it), and which way is out there. */
  const surface = (v: number, a: number) => {
    const c = o.spine(v), ahead = o.spine(Math.min(1, v + .01)).sub(o.spine(Math.max(0, v - .01))).normalize(), up = side.clone().cross(ahead).normalize();
    const w = o.wide(v), t = o.tall(v), out = side.clone().multiplyScalar(Math.sin(a) / Math.max(.002, w)).addScaledVector(up, Math.cos(a) / Math.max(.002, t)).normalize();
    const p = c.addScaledVector(side, Math.sin(a) * w).addScaledVector(up, Math.cos(a) * t);
    if (o.lumps) p.addScaledVector(out, o.lumps(v, Math.abs(a) / Math.PI) * smoothstep(1, .93, v));
    return { p, out };
  };
  const line = Array.from({ length: 30 }, (_, i) => o.spine(i / 29));
  patch(mesh, {
    cols: o.cols ?? 20, rows: o.rows ?? 22, mirrored: true, texels: o.texels ?? [150, 200],
    // (closer together over the head and at the bag's round end)
    spread: (v) => v - .55 * Math.sin(TAU * v) / TAU,
    at: (u, v) => surface(v, TAU * u - Math.PI).p, paint: (u, v, p) => o.paint({ v, round: (.5 - u) * 2, p }), skin: (_p, _u, v) => skin(v),
    outward: (p) => p.clone().sub(line.reduce((best, c) => (c.distanceToSquared(p) < best.distanceToSquared(p) ? c : best))),
  });
  return { surface, skin };
}

const STRIPS = new WeakMap<MeshBuilder, Map<string, Cell>>();
/**
 * A flap or horn of skin standing on the body: from `base` to `tip`, `thick` either way across at its foot and `flat` of that the other way. `blunt` is how wide it
 * still is three quarters of the way up (a share of its foot; none: it runs straight to a point); `round`: its tip is
 * rounded off, as a leaf's.
 */
export function flap(mesh: MeshBuilder, o: { base: Vector3; tip: Vector3; across: Vector3; thick: number; flat?: number; blunt?: number; round?: boolean; foot: RGB; end: RGB; skin: Skin; sides?: number }) {
  const n = o.sides ?? 4, up = o.tip.clone().sub(o.base).normalize(), across = o.across.clone().addScaledVector(up, -o.across.dot(up)).normalize(), other = up.clone().cross(across);
  // A strip of picture from its foot's colour to its tip's, one for all of the same colours.
  const strips = STRIPS.get(mesh) ?? new Map<string, Cell>(), key = [...o.foot, ...o.end].join();
  STRIPS.set(mesh, strips);
  const cell = strips.get(key) ?? mesh.sheet.cell(0, 0, (_u, v) => mix(o.foot, o.end, smoothstep(.1, 1, v)), [4, 20]);
  strips.set(key, cell);
  const ring = (at: number, size: number) => Array.from({ length: n }, (_, k) => mesh.vertex(o.base.clone().lerp(o.tip, at).addScaledVector(across, Math.cos(TAU * k / n) * o.thick * size).addScaledVector(other, Math.sin(TAU * k / n) * o.thick * size * (o.flat ?? 1)), WHITE, o.skin, undefined, [cell, .5, at]));
  mesh.begin();
  const foot = ring(0, 1), waist = o.round ? ring(.5, Math.max(1, o.blunt ?? 1)) : foot, top = o.blunt ? ring(o.round ? .85 : .7, o.blunt) : foot, tip = mesh.vertex(o.tip, WHITE, o.skin, undefined, [cell, .5, 1]);
  for (let k = 0; k < n; k++) { const next = (k + 1) % n; if (o.round) mesh.quad(foot[k], foot[next], waist[next], waist[k]); if (o.blunt) mesh.quad(waist[k], waist[next], top[next], top[k]); mesh.tri(tip, top[k], top[next]); }
  mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(o.base.clone().lerp(o.tip, .3)) });
}

/**
 * Skin standing in small, soft flaps, each hanging over the next down the skin (y), about `size` units apart: `rim` is 1 on a flap's free edge, `under` 1 in the
 * shade just below it.
 */
export function flaps(x: number, y: number, size: number, seed = 0) {
  const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v);
  let rim = 0, under = 0;
  for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
    const jump = (k: number) => lumps(a * 7.3 + k * 3.1, b * 5.7 + k * 1.7, seed + k), dx = u - (a + .5 + .4 * jump(1)), dy = v - (b + .5 + .4 * jump(2)), wide = .42 + .16 * jump(3);
    if (Math.abs(dx) > wide) continue;
    // Its edge is a round hem, lowest in its middle.
    const hem = .34 * Math.sqrt(1 - (dx / wide) ** 2) - .06, off = dy - hem;
    rim = Math.max(rim, smoothstep(.09, .02, Math.abs(off + .05)) * smoothstep(wide, wide * .8, Math.abs(dx)));
    under = Math.max(under, off > 0 ? smoothstep(.26, .02, off) : 0);
  }
  return { rim, under: under * (1 - rim) };
}

const PUPIL = hex('#0b0807');
/**
 * The pair of eyes: each a dome on a turret of skin, its pupil a dark bar lying level. `paint` colours the dome under the pupil at x (forward), y (up) and r from its
 * middle, -1 to 1 each; `turret` the skin round it (0 at its top to 1 at its foot).
 */
export function drawEyes(mesh: MeshBuilder, o: {
  at: Vector3; out: Vector3; radius: number; height?: number; skin?: Skin;
  bump: readonly [number, number, number]; turret: (u: number, v: number) => RGB; paint: (x: number, y: number, r: number) => RGB; pupil?: readonly [number, number]; texels?: number;
  /** How far the dome stands out from the turret's middle. */
  proud: number; cols?: number; rows?: number;
}) {
  const skin = o.skin ?? { Root: 1 }, [long, thick] = o.pupil ?? [.42, .2];
  let eye: Cell | undefined, bump: Cell | undefined;
  for (const side of [1, -1]) {
    const c = new Vector3(side * o.at.x, o.at.y, o.at.z), out = new Vector3(side * o.out.x, o.out.y, o.out.z).normalize();
    bump = patch(mesh, {
      cols: o.cols ?? 12, rows: o.rows ?? 6, mirrored: true, texels: bump ?? [40, 40],
      at: (u, v) => { const phi = Math.PI * (.02 + .78 * v), a = TAU * u; return c.clone().add(new Vector3(Math.sin(phi) * Math.sin(a) * o.bump[0], Math.cos(phi) * o.bump[1], Math.sin(phi) * Math.cos(a) * o.bump[2])); },
      paint: (u, v) => o.turret(u, v), skin: () => skin, outward: (p) => p.clone().sub(c),
    });
    eye = domeEye(mesh, {
      center: c.clone().addScaledVector(out, o.proud), out, radius: o.radius, height: o.height ?? .55, skin, cell: eye, texels: o.texels ?? 48,
      paint: (x, y, r) => {
        const color = lay(o.paint(x, y, r), PUPIL, thick - Math.max(Math.abs(y + .02), Math.abs(x) - long), .06);
        return lay(color, WHITE, .12 - Math.hypot(x - .26, y - .36), .05);
      },
    });
  }
}

/** A colour's darker (below 0) or lighter (above) self. */
export const shade = (c: RGB, by: number): RGB => (by < 0 ? mix(c, [0, 0, 0], -by) : mix(c, WHITE, by));
