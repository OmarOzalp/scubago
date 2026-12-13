/**
 * Pygmy sweeper (Parapriacanthus ransonneti): a small, slender, compressed, glassy fish with a blunt head and a big
 * golden eye, a short dorsal and anal fin and a forked tail. Coppery gold, the back deeper amber and the belly paler,
 * a faint dark spot at the base of each pectoral fin; the fins clear amber. In life it hangs in dense golden clouds.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: glassy coppery gold, the back a deeper amber, the belly paler; a faint dark spot at the pectoral base.
const BACK = hex('#c8742a'), FLANK = hex('#e09a38'), BELLY = hex('#f0cf8c'), SPOT = hex('#6a3a1a');
const MOUTH = hex('#7a4a1c');
// Fins.
const FIN = hex('#e8c47a'), PECTORAL = hex('#f2dca0');
const IRIS = hex('#f0c030'), IRIS_RIM = hex('#a06a14'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['pygmy-sweeper'] as SharkRig;
const SQUARE = 2.1;

// Body sections: [s, back y, belly y, half width]. A small, slender, compressed fish with a blunt head and big eye, deepest
// a third of the way back, tapering to a slim tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .012, -.008, .008],
  [.012, .034, -.026, .017],
  [.035, .058, -.048, .026],
  [.07, .082, -.07, .033],
  [.12, .1, -.086, .038],
  [.2, .11, -.094, .04],
  [.3, .108, -.092, .039],
  [.4, .098, -.083, .035],
  [.5, .084, -.07, .03],
  [.6, .066, -.055, .024],
  [.7, .05, -.042, .018],
  [.76, .04, -.034, .014],
  [.81, .034, -.028, .011],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  const t = theta + .03 * noise(p.z * 30 + p.y * 18, 3);
  const c = mix(mix(BACK, FLANK, smoothstep(.3, 1.1, t)), BELLY, smoothstep(1.9, 2.6, t));
  return mix(c, FLANK, .1 * noise(p.z * 110 + p.y * 90, 6));
};

export const PYGMY_SWEEPER: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .008,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
  squareBottom: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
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

export function buildPygmySweeper() {
  const ctx = sharkContext(PYGMY_SWEEPER);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };
  const flank = (side: number, points: readonly (readonly [number, number])[]) => points.map(([s, y]) => [s, side * angle(s, y)] as const);

  // A small terminal mouth at the tip of the snout.
  const lip = (y: number, corner: number) => {
    const half = [corner, corner * .6, corner * .25, corner * .05].map((s) => ctx.surface(s, angle(s, y), -.0008));
    return [...half, new Vector3(0, y, ctx.z(-.003)), ...[...half].reverse().map((p) => new Vector3(-p.x, p.y, p.z))];
  };
  tube(ctx, lip(.001, .02), (t) => .0008 + .0022 * Math.sin(Math.PI * t) ** .6, () => PECTORAL, { sides: 6, stations: 10 });
  tube(ctx, lip(-.003, .018), (t) => .0008 + .002 * Math.sin(Math.PI * t) ** .6, () => MOUTH, { sides: 4, stations: 8 });

  // One short dorsal and a matching anal fin, clear amber (the dorsal on `Dorsal`).
  const clear = (v: number) => mix(FIN, BACK, smoothstep(.75, 1, v) * .5);
  const dorsal = ctx.midlineFin({
    le: [[-.012, .3], [0, .305], [.014, .33], [.026, .38], [.034, .46], [.038, .55], [.034, .62], [.026, .66]],
    te: [[-.012, .7], [0, .695], [.012, .69], [.02, .68], [.026, .66]],
    height: .038, thickness: .005, stations: 10, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v) => clear(v),
  });
  ctx.midlineFin({
    le: [[-.012, .42], [0, .425], [.014, .46], [.024, .52], [.03, .6], [.026, .67]],
    te: [[-.012, .74], [0, .735], [.01, .72], [.02, .7], [.026, .67]],
    height: .03, thickness: .005, stations: 8, chordPoints: 6, ventral: true,
    color: (_p, v) => clear(v),
  });

  // Tiny pelvic fins under the pectoral bases.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.2, side * 2.7);
    leafFin(ctx, {
      root: ctx.surface(.2, side * 2.7, 0).addScaledVector(normal, -.008),
      axis: new Vector3(side * .1, -.3, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .07, half: (t) => .014 * Math.min(1, (t + .18) / .4) * (1 - t) ** .8,
      thickness: .005, stations: 5, chordPoints: 5, side,
      color: () => FIN,
    });
  }

  // Clear, rounded pectorals behind the gill cover, held low.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .2, theta = side * angle(s, -.03);
    const root = ctx.surface(s, theta, 0);
    const yaw = .3;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.07, -Math.cos(yaw)).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .08, half: (t) => .024 * Math.sqrt(Math.max(0, 1 - ((t - .4) / (t > .4 ? .6 : .42)) ** 2)),
      thickness: .005, stations: 8, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: () => PECTORAL,
    });
    pectorals.push(root);
  }

  // A rounded tail with a longer middle: black, a bright blue edge along the top and bottom.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .1, high: axis + .1,
    le: [[axis - .1, .99], [axis - .08, .93], [axis - .055, .88], [axis - .03, .835], [axis, .81], [axis + .03, .835], [axis + .055, .88], [axis + .08, .93], [axis + .1, .99]],
    te: [[axis - .1, .99], [axis - .09, .975], [axis - .07, .95], [axis - .04, .93], [axis, .92], [axis + .04, .93], [axis + .07, .95], [axis + .09, .975], [axis + .1, .99]],
    thickness: (y) => .003 + .01 * Math.max(0, 1 - Math.abs(y - axis) / .09) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 14,
    color: (_p, v) => mix(FIN, BACK, smoothstep(.6, 1, Math.abs(2 * v - 1)) * .4),
  });

  // A smallish eye near the front, set in the black stripe: a pale ring round a dark pupil.
  const eyeS = .075, eyeY = .012;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .027, color: IRIS_RIM, sink: .45, glint: false });
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .022, color: IRIS, sink: .2, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .012, color: PUPIL, sink: -.3 });

  for (const side of [1, -1]) ctx.spot(.205, side * angle(.205, -.03), .012, SPOT, 1, .0012);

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
