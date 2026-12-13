/**
 * Yellowhead jawfish (Opistognathus aurifrons): a small, elongated burrow-dweller of Caribbean sand and rubble. A
 * blunt, rounded head with a big eye set far forward and a large mouth; a long body tapering gently to a rounded tail;
 * one long, low dorsal fin and a long anal fin; small pelvic fins under the throat. The head golden yellow, the body a
 * pearly pale blue-white, the fins translucent pale blue edged a deeper blue.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: golden head, pearly pale blue-white body, white belly.
const HEAD = hex('#f2c22a'), BODY = hex('#cfdcf2'), PEARL = hex('#e8eef8'), BELLY = hex('#f4f6fa'), LILAC = hex('#b8c0ea');
const MOUTH = hex('#5a4210'), LIP = hex('#f6d860');
// Fins.
const FIN = hex('#a8c4f0'), FIN_EDGE = hex('#3a64d4'), PECTORAL = hex('#dce6f6'), PELVIC = hex('#f2eecc');
const IRIS = hex('#1a1408'), IRIS_RIM = hex('#d8a420'), PUPIL = hex('#06090a');

const rig = SWIM_RIGS['yellowhead-jawfish'] as SharkRig;
const SQUARE = 2;

// Body sections: [s, back y, belly y, half width]. Elongated: a blunt, rounded head, deepest just behind it, the body
// tapering gently to a slim tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .036, -.04, .026],
  [.01, .056, -.06, .036],
  [.03, .07, -.074, .045],
  [.06, .078, -.08, .05],
  [.1, .086, -.086, .053],
  [.15, .089, -.088, .053],
  [.2, .089, -.087, .051],
  [.28, .086, -.083, .048],
  [.36, .082, -.079, .044],
  [.44, .078, -.074, .04],
  [.52, .073, -.069, .036],
  [.6, .068, -.064, .032],
  [.68, .062, -.058, .027],
  [.75, .056, -.052, .022],
  [.81, .05, -.047, .018],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // A golden head, the gold running a little way back along the nape; a pearly pale blue-white body, lilac toward the
  // tail, white below.
  const t = theta + .05 * noise(p.z * 30 + p.y * 18, 3);
  const body = mix(mix(mix(BODY, PEARL, smoothstep(.8, 1.8, t)), LILAC, .5 * smoothstep(.45, .8, s)), BELLY, smoothstep(2.2, 2.9, t));
  const head = (1 - smoothstep(.13 + .1 * (1 - smoothstep(0, 1.2, t)), .2 + .12 * (1 - smoothstep(0, 1.2, t)), s)) * (1 - .7 * smoothstep(1.9, 2.6, t));
  return mix(body, HEAD, head);
};

export const YELLOWHEAD_JAWFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .04,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.81, SQUARE]],
  squareBottom: [[0, 2], [.81, SQUARE]],
  rings: 36, columnsAbove: 7, columnsBelow: 6,
  boundary: () => 2.2, boundaryGap: .3,
  paint: skin,
};

/**
 * A smooth sausage along a path, tapering to nothing at both ends: a lip or a beak plate. `flat` squashes
 * it vertically; `color` is given the fraction along the path and the angle round it (0 = up).
 */
function tube(ctx: SharkContext, points: readonly Vector3[], radius: (t: number) => number, color: (t: number, a: number) => RGB,
  options: { sides?: number; stations?: number; flat?: number } = {}) {
  const { mesh } = ctx;
  const sides = options.sides ?? 8, stations = options.stations ?? 10, flat = options.flat ?? 1;
  const along = path(points.map((p) => [p.x, p.y, p.z] as const));
  mesh.begin();
  const rings: number[][] = [];
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const c = along(t), tangent = along(Math.min(1, t + .01)).sub(along(Math.max(0, t - .01))).normalize();
    const binormal = tangent.clone().cross(up).normalize(), normal = binormal.clone().cross(tangent);
    const r = radius(t);
    rings.push(Array.from({ length: sides }, (_, k) => {
      const a = TAU * k / sides;
      const p = c.clone().addScaledVector(normal, Math.cos(a) * r * flat).addScaledVector(binormal, Math.sin(a) * r);
      return mesh.vertex(p, color(t, a), ctx.skin(0));
    }));
  }
  for (let i = 0; i < stations; i++) {
    for (let k = 0; k < sides; k++) mesh.quad(rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]);
  }
  const start = mesh.vertex(along(0), color(0, 0), ctx.skin(0));
  const end = mesh.vertex(along(1), color(1, 0), ctx.skin(0));
  for (let k = 0; k < sides; k++) {
    mesh.tri(start, rings[0][(k + 1) % sides], rings[0][k]);
    mesh.tri(end, rings[stations][k], rings[stations][(k + 1) % sides]);
  }
  mesh.end();
}

/**
 * A flat, leaf-shaped fin on a straight axis out of a point on the body: `half(t)` is its half-width
 * (along `up`) at fraction t of its length, so a rounded paddle or a pointed blade is just a curve.
 */
function leafFin(ctx: SharkContext, options: {
  root: Vector3; axis: Vector3; up: Vector3; length: number; half: (t: number) => number;
  thickness: number; stations: number; chordPoints?: number; bone?: string; side: number;
  color: (t: number, u: number) => RGB;
}) {
  const centre = (t: number) => options.root.clone().addScaledVector(options.axis, options.length * t);
  fin(ctx.mesh, {
    stations: options.stations, chordPoints: options.chordPoints, spacing: (t) => t,
    le: (v) => centre(v).addScaledVector(options.up, options.half(v)),
    te: (v) => centre(v).addScaledVector(options.up, -options.half(v)),
    thickness: (v) => options.thickness * (1 - .6 * v),
    side: new Vector3(options.side, 0, 0),
    color: (_p, v, u) => options.color(v, u),
    skin: (p, v) => {
      const base = ctx.skin(ctx.sOf(p.z));
      return options.bone ? blendSkins(base, { [options.bone]: 1 }, smoothstep(.2, .7, v)) : base;
    },
  });
}

export function buildYellowheadJawfish() {
  const ctx = sharkContext(YELLOWHEAD_JAWFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };
  /** A flank line given as [s, y] points, as [s, theta] points on one side. */
  const flank = (side: number, points: readonly (readonly [number, number])[]) => points.map(([s, y]) => [s, side * angle(s, y)] as const);

  // A large mouth, the gape running back under the eye: yellow lips round a dark gape.
  const lip = (y: number, corner: number) => {
    const half = [corner, corner * .6, corner * .25, corner * .05].map((s) => ctx.surface(s, angle(s, y), -.0008));
    return [...half, new Vector3(0, y, ctx.z(.004)), ...[...half].reverse().map((p) => new Vector3(-p.x, p.y, p.z))];
  };
  tube(ctx, lip(-.014, .06), (t) => .0015 + .004 * Math.sin(Math.PI * t) ** .6, () => LIP, { sides: 6, stations: 12 });
  tube(ctx, lip(-.022, .056), (t) => .0012 + .003 * Math.sin(Math.PI * t) ** .6, () => MOUTH, { sides: 4, stations: 10 });

  // One long, low dorsal fin from the nape nearly to the tail (on `Dorsal`): translucent pale blue, edged deeper blue.
  const dorsal = ctx.midlineFin({
    le: [[-.012, .2], [0, .205], [.02, .215], [.035, .24], [.045, .3], [.052, .45], [.056, .6], [.058, .73]],
    te: [[-.012, .81], [0, .808], [.02, .804], [.035, .798], [.045, .79], [.052, .78], [.056, .762], [.058, .73]],
    height: .058, thickness: .007, stations: 12, chordPoints: 7, bone: 'Dorsal',
    color: (_p, v) => mix(FIN, FIN_EDGE, smoothstep(.82, 1, v)),
  });
  // A long anal fin under the rear half: the same.
  ctx.midlineFin({
    le: [[-.012, .42], [0, .425], [.02, .44], [.035, .47], [.045, .55], [.05, .65], [.053, .73]],
    te: [[-.012, .81], [0, .808], [.02, .804], [.035, .796], [.045, .785], [.05, .765], [.053, .73]],
    height: .053, thickness: .007, stations: 9, chordPoints: 6, ventral: true,
    color: (_p, v) => mix(FIN, FIN_EDGE, smoothstep(.78, 1, v)),
  });

  // Small, slender pelvic fins under the throat.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.14, side * 2.65);
    leafFin(ctx, {
      root: ctx.surface(.14, side * 2.65, 0).addScaledVector(normal, -.008),
      axis: new Vector3(side * .12, -.3, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .09, half: (t) => .01 * Math.min(1, (t + .18) / .4) * (1 - t) ** .8,
      thickness: .007, stations: 5, chordPoints: 5, side,
      color: () => PELVIC,
    });
  }

  // Rounded, pale pectoral fins behind the gill cover.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .2, theta = side * angle(s, -.015);
    const root = ctx.surface(s, theta, 0);
    const yaw = .3;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.012),
      axis: new Vector3(side * Math.sin(yaw), -.07, -Math.cos(yaw)).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .1, half: (t) => .036 * Math.sqrt(Math.max(0, 1 - ((t - .38) / (t > .38 ? .62 : .42)) ** 2)),
      thickness: .007, stations: 8, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: () => PECTORAL,
    });
    pectorals.push(root);
  }

  // A rounded tail: translucent pale blue, edged deeper blue.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .09, high: axis + .09,
    le: [[axis - .09, .85], [axis - .07, .83], [axis - .05, .815], [axis - .03, .806], [axis - .015, .802], [axis, .8], [axis + .015, .802], [axis + .03, .806], [axis + .05, .815], [axis + .07, .83], [axis + .09, .85]],
    te: [[axis - .09, .85], [axis - .085, .92], [axis - .07, .975], [axis - .04, 1.005], [axis, 1.015], [axis + .04, 1.005], [axis + .07, .975], [axis + .085, .92], [axis + .09, .85]],
    thickness: (y) => .004 + .014 * Math.max(0, 1 - Math.abs(y - axis) / .1) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 14,
    color: (_p, v, u) => mix(FIN, FIN_EDGE, Math.max(smoothstep(.82, .96, u), smoothstep(.85, .97, Math.abs(2 * v - 1)))),
  });

  // A big eye set far forward and high: a gold ring round a dark iris and a black pupil.
  const eyeS = .065, eyeY = .03;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .03, color: IRIS_RIM, sink: .45, glint: false });
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .024, color: IRIS, sink: .2, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .014, color: PUPIL, sink: -.3 });

  ctx.spineBones();
  bones.push(
    { name: 'TailUpper', parent: 'Tail', position: tail.upper },
    { name: 'TailLower', parent: 'Tail', position: tail.lower },
    { name: 'Dorsal', parent: rig.dorsalParent, position: dorsal.base },
    { name: 'PectoralL', parent: 'Root', position: pectorals[0] },
    { name: 'PectoralR', parent: 'Root', position: pectorals[1] },
  );
  return { mesh, bones };
}
