/**
 * Trumpetfish (Aulostomus chinensis): a long, slim, rod-like fish, its snout a long tube ending in a small mouth with a
 * short barbel under the chin; the dorsal and anal fins small and far back, opposite each other, a small rounded tail.
 * Brown-grey, paler below, with fine pale lines along the flank, a dusky stripe low on the flank and pale mottling on
 * the snout; a dark spot in the tail.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: brown-grey above, paler below, fine pale lines along the flank, a dark stripe low on the flank.
const BACK = hex('#8a7d62'), FLANK = hex('#a09478'), BELLY = hex('#d8ceb4'), LINE = hex('#d9d2b8'), DARK = hex('#3a3328'), BLOTCH = hex('#cfc7ac');
const MOUTH = hex('#3a2a1a'), YELLOW = hex('#d8b030');
// Fins.
const FIN = hex('#a8a086'), PECTORAL = hex('#c0b89c');
const IRIS = hex('#d8c890'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['trumpetfish'] as SharkRig;
const SQUARE = 2.1;

// Body sections: [s, back y, belly y, half width]. A rod: a long tube of a snout (to about a third of the way), the head
// and body deepening a little behind it and tapering to a slim tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .0068, -.0059, .0059],
  [.03, .0119, -.0102, .0085],
  [.1, .0153, -.0136, .0102],
  [.2, .0187, -.017, .0119],
  [.27, .0272, -.0238, .0153],
  [.33, .0374, -.0323, .0187],
  [.4, .0425, -.0365, .0204],
  [.5, .0425, -.0365, .0195],
  [.6, .0374, -.0314, .017],
  [.68, .0298, -.0255, .0127],
  [.75, .0221, -.0187, .0093],
  [.81, .017, -.0153, .0068],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  const t = theta + .03 * noise(p.z * 30 + p.y * 18, 3);
  let c = mix(mix(BACK, FLANK, smoothstep(.4, 1.3, t)), BELLY, smoothstep(2.0, 2.7, t));
  // A pale mottling on the tube of the snout and cheek.
  c = mix(c, BLOTCH, .5 * smoothstep(.45, .6, noise(s * 120 + t * 9, 7)) * (1 - smoothstep(.2, .32, s)));
  // A dusky stripe low on the flank over the rear of the body.
  c = mix(c, DARK, .45 * smoothstep(.3, .45, s) * (1 - smoothstep(1.55, 1.75, t)) * smoothstep(1.15, 1.35, t));
  return c;
};

export const TRUMPETFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .004,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
  squareBottom: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
  rings: 48, columnsAbove: 6, columnsBelow: 6,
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

export function buildTrumpetfish() {
  const ctx = sharkContext(TRUMPETFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };
  const flank = (side: number, points: readonly (readonly [number, number])[]) => points.map(([s, y]) => [s, side * angle(s, y)] as const);

  // The small mouth, a dark slit at the tip of the tube, and the short barbel under the chin.
  ctx.spot(.003, 1.2, .004, MOUTH, 1, .001);
  ctx.spot(.003, -1.2, .004, MOUTH, 1, .001);
  tube(ctx, [new Vector3(0, -.016, ctx.z(.2)), new Vector3(0, -.03, ctx.z(.215)), new Vector3(0, -.044, ctx.z(.222))], (t) => .003 * (1 - .6 * t), () => BELLY, { sides: 5, stations: 5 });

  // Fine pale lines along the flank, from the head back to the tail stock.
  for (const side of [1, -1]) {
    for (const y of [.036, .018, .002, -.012]) {
      const line = [[.3, y * .8], [.4, y], [.5, y], [.6, y * .85], [.7, y * .6]] as const;
      ctx.ribbon(flank(side, line), () => .0013, LINE, .0009);
    }
  }

  // Two small soft fins far back, the dorsal and the anal, opposite each other.
  const dorsal = ctx.midlineFin({
    le: [[-.012, .58], [0, .585], [.012, .6], [.02, .63], [.026, .68], [.028, .72]],
    te: [[-.012, .74], [0, .735], [.012, .73], [.02, .725], [.028, .72]],
    height: .028, thickness: .004, stations: 8, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v) => mix(FIN, DARK, smoothstep(.8, 1, v) * .4),
  });
  ctx.midlineFin({
    le: [[-.012, .58], [0, .585], [.012, .6], [.02, .63], [.026, .68], [.028, .72]],
    te: [[-.012, .74], [0, .735], [.012, .73], [.02, .725], [.028, .72]],
    height: .026, thickness: .004, stations: 8, chordPoints: 6, ventral: true,
    color: (_p, v) => mix(FIN, DARK, smoothstep(.8, 1, v) * .4),
  });

  // Small clear pectorals just behind the gill cover.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .3, theta = side * angle(s, -.01);
    const root = ctx.surface(s, theta, 0);
    const yaw = .3;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.008),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .06, half: (t) => .016 * Math.sqrt(Math.max(0, 1 - ((t - .4) / (t > .4 ? .6 : .42)) ** 2)),
      thickness: .004, stations: 7, chordPoints: 6, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: () => PECTORAL,
    });
    pectorals.push(root);
  }

  // A small rounded tail with a dark spot at its middle.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .04, high: axis + .04,
    le: [[axis - .04, .88], [axis - .032, .86], [axis - .022, .835], [axis - .011, .81], [axis, .8], [axis + .011, .81], [axis + .022, .835], [axis + .032, .86], [axis + .04, .88]],
    te: [[axis - .04, .88], [axis - .032, .92], [axis - .022, .95], [axis - .011, .965], [axis, .97], [axis + .011, .965], [axis + .022, .95], [axis + .032, .92], [axis + .04, .88]],
    thickness: (y) => .003 + .007 * Math.max(0, 1 - Math.abs(y - axis) / .045) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 12,
    color: (_p, v, u) => mix(FIN, DARK, smoothstep(.2, .4, u) * (1 - smoothstep(.55, .75, u)) * .6 * (1 - Math.abs(2 * v - 1))),
  });

  // The eye, set well back on the head.
  const eyeS = .3, eyeY = .006;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .015, color: IRIS, sink: .4, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .0085, color: PUPIL, sink: -.3 });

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
