/**
 * Lingcod (Ophiodon elongatus): a long, heavy-headed greenling of the cold Pacific coast. A big, broad head with a
 * large mouth reaching back past the eye, an elongate body tapering to a strong tail stock, a long dorsal fin with a
 * shallow notch, a long anal fin, big fan-shaped pectorals and a broad, nearly square tail. Olive-grey mottled all
 * over with dark olive blotches and paler blue-grey patches, a pale belly, mottled fins, an orange-gold tail edge.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: olive-grey mottled with dark olive and pale blue-grey blotches, a pale belly.
const BASE = hex('#8e9478'), DARKSPOT = hex('#445234'), PALEPATCH = hex('#b0bcb2'), BELLY = hex('#d6dcd2'), HEAD = hex('#7e826a');
const MOUTH = hex('#2a2418'), LIP = hex('#a8a48a');
// Fins.
const FIN = hex('#8a9672'), FIN_SPOT = hex('#3c4a30'), FIN_EDGE = hex('#c88a38'), PECTORAL = hex('#8a9a78');
const IRIS = hex('#d8b840'), IRIS_RIM = hex('#5a4a18'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['lingcod'] as SharkRig;
const SQUARE = 2.1;

// Body sections: [s, back y, belly y, half width]. An elongate, heavy-headed fish: a big, broad head with a large mouth
// (a little over a quarter of the length), the body tapering evenly to a strong tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .01, -.01, .008],
  [.015, .04, -.034, .022],
  [.04, .07, -.06, .035],
  [.08, .088, -.076, .045],
  [.14, .098, -.084, .05],
  [.22, .1, -.086, .05],
  [.32, .094, -.08, .046],
  [.42, .085, -.072, .04],
  [.52, .075, -.064, .035],
  [.62, .062, -.054, .029],
  [.7, .05, -.044, .023],
  [.76, .042, -.037, .018],
  [.81, .038, -.033, .015],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Mottled all over: dark olive blotches and paler patches in a leopard-like scatter, a plain pale belly.
  const n1 = noise(p.z * 42 + p.y * 75, 4), n2 = noise(p.z * 58 - p.y * 61, 9), n3 = noise(p.z * 36 - p.y * 70, 12), n4 = noise(p.z * 63 + p.y * 47, 15);
  let c = mix(HEAD, BASE, smoothstep(.1, .3, s));
  c = mix(c, PALEPATCH, .75 * smoothstep(.17, .27, n3 * n4 * 1.7));
  c = mix(c, DARKSPOT, .9 * smoothstep(.2, .3, n1 * n2 * 1.7) * (1 - smoothstep(1.7, 2.3, theta)));
  return mix(c, BELLY, smoothstep(1.9, 2.7, theta));
};

export const LINGCOD: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .01,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
  squareBottom: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
  rings: 64, columnsAbove: 8, columnsBelow: 7,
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

export function buildLingcod() {
  const ctx = sharkContext(LINGCOD);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos((up ? 1 : -1) * f ** (SQUARE / 2));
  };
  const flank = (side: number, points: readonly (readonly [number, number])[]) => points.map(([s, y]) => [s, side * angle(s, y)] as const);

  // A big mouth: the lips running back below the eye, the lower jaw a little the longer, a dark gape.
  for (const side of [1, -1]) {
    const gape = [[.004, 2.05], [.06, 1.85], [.12, 1.76], [.18, 1.82], [.22, 1.96]] as const;
    ctx.ribbon(gape.map(([s, t]) => [s, side * t] as const), (t) => .0058 * (.6 + .4 * Math.sin(Math.PI * t)), MOUTH, .0013);
    ctx.ribbon(gape.map(([s, t]) => [s, side * (t - .12)] as const), (t) => .0022 * (.6 + .4 * Math.sin(Math.PI * t)), LIP, .0011);
  }

  // A long dorsal fin: a spiny front part, a shallow notch, a taller soft part behind (on `Dorsal`); a long anal fin.
  const finColor = (v: number, u: number) => mix(mix(FIN, FIN_SPOT, .55 * smoothstep(.3, .6, noise(v * 9 + u * 13, 5)) * (1 - smoothstep(.85, 1, v))), FIN_EDGE, .25 * smoothstep(.85, 1, v));
  const dorsal = ctx.midlineFin({
    le: [[-.012, .22], [0, .225], [.014, .24], [.03, .27], [.04, .34], [.044, .42], [.04, .47], [.032, .5], [.032, .52], [.044, .56], [.05, .62], [.046, .68], [.03, .74]],
    te: [[-.012, .78], [0, .775], [.012, .765], [.026, .76], [.036, .75], [.046, .74], [.05, .735], [.044, .73], [.03, .74]],
    height: .05, thickness: .006, stations: 14, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v, u) => finColor(v, u),
  });
  ctx.midlineFin({
    le: [[-.012, .5], [0, .505], [.014, .53], [.026, .58], [.032, .64], [.03, .7], [.022, .74]],
    te: [[-.012, .78], [0, .775], [.01, .765], [.018, .755], [.022, .74]],
    height: .034, thickness: .006, stations: 9, chordPoints: 6, ventral: true,
    color: (_p, v, u) => finColor(v, u),
  });

  // Tiny pelvic fins under the pectoral bases.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.22, side * 2.7);
    leafFin(ctx, {
      root: ctx.surface(.22, side * 2.7, 0).addScaledVector(normal, -.008),
      axis: new Vector3(side * .1, -.3, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .07, half: (t) => .014 * Math.min(1, (t + .18) / .4) * (1 - t) ** .8,
      thickness: .005, stations: 5, chordPoints: 5, side,
      color: () => FIN,
    });
  }

  // Clear, rounded pectorals behind the gill cover, held low.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .26, theta = side * angle(s, -.03);
    const root = ctx.surface(s, theta, 0);
    const yaw = .3;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.07, -Math.cos(yaw)).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .13, half: (t) => .05 * Math.sqrt(Math.max(0, 1 - ((t - .4) / (t > .4 ? .6 : .42)) ** 2)),
      thickness: .006, stations: 9, chordPoints: 8, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t) => mix(PECTORAL, FIN_SPOT, .25 * smoothstep(.3, .7, noise(t * 9, 3))),
    });
    pectorals.push(root);
  }

  // A rounded tail with a longer middle: black, a bright blue edge along the top and bottom.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .095, high: axis + .095,
    le: [[axis - .095, .97], [axis - .08, .92], [axis - .055, .87], [axis - .03, .825], [axis, .8], [axis + .03, .825], [axis + .055, .87], [axis + .08, .92], [axis + .095, .97]],
    te: [[axis - .095, .97], [axis - .08, .985], [axis - .05, .995], [axis - .02, 1], [axis, 1.002], [axis + .02, 1], [axis + .05, .995], [axis + .08, .985], [axis + .095, .97]],
    thickness: (y) => .004 + .011 * Math.max(0, 1 - Math.abs(y - axis) / .1) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 16,
    color: (_p, v, u) => mix(mix(FIN, FIN_SPOT, .35 * smoothstep(.3, .55, noise(v * 11 + u * 7, 8))), FIN_EDGE, .6 * smoothstep(.8, 1, u)),
  });

  // A smallish eye near the front, set in the black stripe: a pale ring round a dark pupil.
  const eyeS = .1, eyeY = .034;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .02, color: IRIS_RIM, sink: .45, glint: false });
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .0165, color: IRIS, sink: .2, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .009, color: PUPIL, sink: -.3 });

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
