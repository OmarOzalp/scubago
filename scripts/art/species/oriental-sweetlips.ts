/**
 * Oriental sweetlips (Plectorhinchus vittatus): an oblong, compressed grunt with a steep, rounded forehead; a small
 * mouth low on the snout with thick, fleshy lips; a big eye ringed yellow; one long dorsal fin, low and spiny in front
 * and taller behind; a squarish tail; bright yellow pelvic fins. White, banded lengthwise with broad black stripes
 * that run from the snout and converge toward the tail; the back edged yellow; the fins yellow, blotched black.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: white, banded black lengthwise; the back edged yellow.
const WHITE = hex('#f2f2ec'), BELLY = hex('#f6f4ea'), STRIPE = hex('#1c2028'), YELLOW = hex('#f4c42a');
// The lips, the fins and the eye.
const LIP = hex('#e2cf8a'), LIP_SHADE = hex('#b8a466'), MOUTH = hex('#2a2418');
const FIN = hex('#f4c62c'), BLOTCH = hex('#20201a');
const IRIS = hex('#f0c030'), PUPIL = hex('#06090a');

const rig = SWIM_RIGS['oriental-sweetlips'] as SharkRig;
const SQUARE = 2.2;

// Body sections: [s, back y, belly y, half width]. An oblong, deepest a third of the way along: a steep, rounded
// forehead falling to the mouth low on the snout; tapering to a stout tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .03, -.034, .026],
  [.01, .058, -.052, .036],
  [.03, .088, -.074, .049],
  [.06, .114, -.094, .06],
  [.1, .133, -.11, .068],
  [.15, .146, -.122, .074],
  [.2, .153, -.13, .077],
  [.28, .156, -.134, .078],
  [.36, .153, -.131, .076],
  [.44, .144, -.123, .071],
  [.52, .129, -.111, .064],
  [.6, .108, -.095, .054],
  [.68, .082, -.074, .043],
  [.75, .058, -.054, .032],
  [.81, .043, -.04, .024],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (_s: number, theta: number, _p: Vector3): RGB => {
  // White (the black stripes are laid on top), the back edged yellow along the dorsal fin's base.
  return mix(mix(YELLOW, WHITE, smoothstep(.12, .3, theta)), BELLY, smoothstep(2.3, 2.9, theta));
};

export const ORIENTAL_SWEETLIPS: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .025,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2.4], [.2, SQUARE], [.81, SQUARE]],
  squareBottom: [[0, 2.4], [.2, SQUARE], [.81, SQUARE]],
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

/** Black blotches over a fin, by position: 0 on the yellow, 1 on a blotch. */
const blotches = (p: Vector3) => smoothstep(.3, .55, Math.sin(p.z * 95 + 1.3 * Math.sin(p.y * 70)) * Math.sin(p.y * 90 + 1.1 * Math.sin(p.z * 60)));

export function buildOrientalSweetlips() {
  const ctx = sharkContext(ORIENTAL_SWEETLIPS);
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

  // The thick, fleshy lips, the upper overlapping the lower.
  const mouth = (y: number, front: number, corner: number) => {
    const half = [corner, corner * .72, corner * .46, corner * .22, corner * .06].map((s) => ctx.surface(s, angle(s, y), -.001));
    const left = [...half, new Vector3(0, y, ctx.z(front))];
    return [...left, ...[...half].reverse().map((p) => new Vector3(-p.x, p.y, p.z))];
  };
  tube(ctx, mouth(-.012, -.014, .04), (t) => .004 + .013 * Math.sin(Math.PI * t) ** .6,
    (_t, a) => mix(LIP, LIP_SHADE, .5 * (.5 - .5 * Math.cos(a))), { flat: 1.05, sides: 8, stations: 14 });
  tube(ctx, mouth(-.03, -.008, .036), (t) => .004 + .011 * Math.sin(Math.PI * t) ** .6,
    (_t, a) => mix(LIP_SHADE, LIP, .5 * (.5 + .5 * Math.cos(a))), { flat: .9, sides: 7, stations: 14 });
  // The gape between them.
  tube(ctx, mouth(-.021, -.002, .036), (t) => .0015 + .004 * Math.sin(Math.PI * t) ** .5, () => MOUTH, { sides: 4, stations: 8 });

  // One long dorsal fin, low and spiny in front, taller and rounded behind (on `Dorsal`): yellow, blotched black.
  const dorsal = ctx.midlineFin({
    le: [[-.012, .16], [0, .165], [.015, .18], [.026, .22], [.032, .3], [.036, .45], [.046, .55], [.052, .6]],
    te: [[-.012, .74], [0, .735], [.016, .72], [.032, .7], [.044, .67], [.05, .63], [.052, .6]],
    height: .052, thickness: .009, stations: 14, chordPoints: 8, bone: 'Dorsal',
    color: (p) => mix(FIN, BLOTCH, blotches(p)),
  });
  // The anal fin, under the soft dorsal: yellow, blotched black.
  ctx.midlineFin({
    le: [[-.012, .47], [0, .475], [.02, .5], [.035, .54], [.048, .6]],
    te: [[-.012, .755], [0, .75], [.02, .735], [.035, .7], [.048, .6]],
    height: .048, thickness: .009, stations: 9, chordPoints: 6, ventral: true,
    color: (p) => mix(FIN, BLOTCH, blotches(p)),
  });

  // Bright yellow pelvic fins under the pectoral bases.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.27, side * 2.65);
    leafFin(ctx, {
      root: ctx.surface(.27, side * 2.65, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .12, -.3, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .11, half: (t) => .026 * Math.min(1, (t + .18) / .4) * (1 - t) ** .6,
      thickness: .007, stations: 5, chordPoints: 5, side,
      color: () => FIN,
    });
  }

  // Yellow pectoral fins behind the gill cover.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .24, theta = side * angle(s, -.02);
    const root = ctx.surface(s, theta, 0);
    const yaw = .3;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.012),
      axis: new Vector3(side * Math.sin(yaw), -.07, -Math.cos(yaw)).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .12, half: (t) => .036 * Math.sqrt(Math.max(0, 1 - ((t - .38) / (t > .38 ? .62 : .42)) ** 2)),
      thickness: .007, stations: 8, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t) => mix(STRIPE, FIN, smoothstep(.04, .14, t)),
    });
    pectorals.push(root);
  }

  // A squarish tail, its trailing edge nearly straight: yellow, blotched black.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .125, high: axis + .125,
    le: [[axis - .115, .965], [axis - .09, .9], [axis - .065, .855], [axis - .04, .825], [axis - .02, .81], [axis, .805], [axis + .02, .81], [axis + .04, .825], [axis + .065, .855], [axis + .09, .9], [axis + .115, .965]],
    te: [[axis - .115, .965], [axis - .1, .985], [axis - .07, .99], [axis - .035, .985], [axis, .982], [axis + .035, .985], [axis + .07, .99], [axis + .1, .985], [axis + .115, .965]],
    thickness: (y) => .004 + .014 * Math.max(0, 1 - Math.abs(y - axis) / .1) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 22,
    color: (p) => mix(FIN, BLOTCH, blotches(p)),
  });

  // A big eye, ringed yellow.
  const eyeS = .1, eyeY = .03;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .024, color: IRIS, sink: .4, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .015, color: PUPIL, sink: -.2 });

  for (const side of [1, -1]) {
    // Broad black stripes from the snout to the tail, set at fixed fractions of the body's depth so that they converge
    // toward the tail stock; the white between them a little narrower than the black.
    const fractions = [.72, .43, .14, -.15, -.44, -.72];
    fractions.forEach((f, k) => {
      const at = (s: number) => ctx.center(s) + f * (f > 0 ? ctx.top(s) : ctx.bottom(s));
      // A stripe that would cross the eye starts behind it; the rest run from the snout.
      const crosses = Math.abs(at(eyeS) - eyeY) < .03;
      const start = crosses ? eyeS + .035 : .03 + .05 * Math.max(0, f);
      const points = Array.from({ length: 17 }, (_, i) => {
        const s = start + (.805 - start) * i / 16;
        return [s, at(s)] as [number, number];
      });
      const width = k === 5 ? .008 : .0155;
      ctx.ribbon(flank(side, points), (t) => width * Math.min(1, t / .06) * (1 - .55 * t), STRIPE, .0013);
    });
  }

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
