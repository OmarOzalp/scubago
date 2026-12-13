/**
 * Longnose hawkfish (Oxycirrhites typus): a slender perch with a long, pointed, tube-like snout and a small mouth,
 * a long dorsal fin whose spines end in ragged tufts, small pelvic fins forward of the pectorals and a small rounded
 * tail. Cream-white crossed by a red-orange grid (a chequered pattern of lines), the snout and belly pinker.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: cream-white crossed by a red-orange grid (a chequerboard of lines), pinker over the snout and belly.
const CREAM = hex('#f4e9da'), RED = hex('#d02f18'), BELLY = hex('#f6efe4'), SNOUT = hex('#e8a590');
const MOUTH = hex('#7a2a1c');
// Fins.
const FIN = hex('#f0c8b0'), FIN_RED = hex('#d85a3a'), PECTORAL = hex('#f2d6c4');
const IRIS = hex('#d8a040'), IRIS_RIM = hex('#a83a22'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['longnose-hawkfish'] as SharkRig;
const SQUARE = 2.1;

// Body sections: [s, back y, belly y, half width]. Slender, a long pointed snout drawn out to a tip, deepest a third of the
// way back, a straight belly, a slim tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .006, -.004, .004],
  [.025, .014, -.011, .008],
  [.07, .026, -.021, .014],
  [.13, .04, -.034, .021],
  [.2, .054, -.048, .028],
  [.3, .064, -.058, .033],
  [.4, .066, -.06, .034],
  [.5, .06, -.054, .031],
  [.6, .05, -.045, .026],
  [.7, .04, -.036, .02],
  [.76, .034, -.03, .016],
  [.81, .03, -.026, .013],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

/** 1 on a line of width w (a fraction of a cell) at the cell edges of x scaled by `cells`. */
const edge = (x: number, cells: number, w: number) => { const f = x * cells - Math.floor(x * cells); return 1 - smoothstep(w * .5, w, Math.min(f, 1 - f)); };
const skin = (s: number, theta: number, p: Vector3): RGB => {
  const t = theta + .02 * noise(p.z * 30 + p.y * 18, 3);
  // The red grid: lines across the body, and lines along it (theta), over the flank behind the head.
  const grid = edge(s, 24, .26) * smoothstep(.1, .2, s) * (1 - smoothstep(.72, .8, s));
  let c = mix(CREAM, RED, .85 * grid);
  c = mix(c, BELLY, smoothstep(2.35, 2.85, t) * .8);
  return mix(c, SNOUT, (1 - smoothstep(.07, .16, s)) * .7);
};

export const LONGNOSE_HAWKFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .004,
  width: column((r) => r[3]),
  top: column((r) => (r[1] - r[2]) / 2),
  bottom: column((r) => (r[1] - r[2]) / 2),
  center: column((r) => (r[1] + r[2]) / 2),
  squareTop: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
  squareBottom: [[0, 2], [.2, SQUARE], [.81, SQUARE]],
  rings: 56, columnsAbove: 7, columnsBelow: 7,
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

export function buildLongnoseHawkfish() {
  const ctx = sharkContext(LONGNOSE_HAWKFISH);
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
  tube(ctx, lip(.001, .02), (t) => .0008 + .0022 * Math.sin(Math.PI * t) ** .6, () => SNOUT, { sides: 6, stations: 10 });
  tube(ctx, lip(-.003, .018), (t) => .0008 + .002 * Math.sin(Math.PI * t) ** .6, () => MOUTH, { sides: 4, stations: 8 });

  // One long dorsal, its spines drawn up into a tall, ragged front (the fringe of tufts), a low soft rear; a short anal fin.
  const clear = (v: number) => mix(FIN, FIN_RED, smoothstep(.4, 1, v) * .6);
  const dorsal = ctx.midlineFin({
    le: [[-.012, .24], [0, .245], [.014, .27], [.03, .3], [.04, .34], [.044, .4], [.042, .5], [.036, .6], [.026, .68], [.02, .72]],
    te: [[-.012, .76], [0, .755], [.012, .75], [.02, .745], [.03, .74], [.036, .73], [.044, .72], [.042, .72], [.02, .72]],
    height: .044, thickness: .005, stations: 12, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v) => clear(v),
  });
  ctx.midlineFin({
    le: [[-.012, .5], [0, .505], [.012, .53], [.02, .58], [.024, .66], [.02, .72]],
    te: [[-.012, .76], [0, .755], [.01, .75], [.016, .74], [.02, .72]],
    height: .024, thickness: .005, stations: 8, chordPoints: 6, ventral: true,
    color: (_p, v) => clear(v),
  });

  // Tiny pelvic fins under the pectoral bases.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.26, side * 2.7);
    leafFin(ctx, {
      root: ctx.surface(.26, side * 2.7, 0).addScaledVector(normal, -.008),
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
      length: .075, half: (t) => .022 * Math.sqrt(Math.max(0, 1 - ((t - .4) / (t > .4 ? .6 : .42)) ** 2)),
      thickness: .005, stations: 8, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: () => PECTORAL,
    });
    pectorals.push(root);
  }

  // A rounded tail with a longer middle: black, a bright blue edge along the top and bottom.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .052, high: axis + .052,
    le: [[axis - .052, .9], [axis - .043, .87], [axis - .03, .84], [axis - .015, .815], [axis, .8], [axis + .015, .815], [axis + .03, .84], [axis + .043, .87], [axis + .052, .9]],
    te: [[axis - .052, .9], [axis - .043, .93], [axis - .03, .955], [axis - .015, .97], [axis, .975], [axis + .015, .97], [axis + .03, .955], [axis + .043, .93], [axis + .052, .9]],
    thickness: (y) => .003 + .008 * Math.max(0, 1 - Math.abs(y - axis) / .06) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 14,
    color: (_p, v) => mix(FIN, FIN_RED, .35 + .4 * smoothstep(.5, 1, Math.abs(2 * v - 1))),
  });

  // A smallish eye near the front, set in the black stripe: a pale ring round a dark pupil.
  const eyeS = .105, eyeY = .02;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .016, color: IRIS_RIM, sink: .45, glint: false });
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .0125, color: IRIS, sink: .2, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .007, color: PUPIL, sink: -.3 });

  // The horizontal bars of the grid, four lines along the flank each side.
  for (const side of [1, -1]) {
    for (const y of [.048, .022, -.004, -.03]) {
      const line = [[.16, y * .55], [.26, y * .9], [.4, y], [.55, y * .85], [.68, y * .6]] as const;
      ctx.ribbon(flank(side, line), () => .0016, RED, .0011);
    }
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
