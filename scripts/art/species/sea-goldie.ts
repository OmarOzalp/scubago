/**
 * Sea goldie, the lyretail anthias (Pseudanthias squamipinnis), drawn as the orange female that makes up most of a
 * shoal: a small, slender, compressed oval; a short pointed snout with a terminal mouth; a big eye; one long dorsal
 * fin; a rounded anal fin; long pelvic fins; a deeply forked lyre tail with long pointed lobes. Orange-gold, yellower
 * on the flank; a violet stripe edged orange from below the eye down to the pectoral base; a violet ring round the
 * eye; the fins orange-yellow, the tail lobes and pelvic tips edged magenta.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: orange-gold, yellower on the flank and paler below; fine scales edged a deeper orange.
const BACK = hex('#f06a3a'), FLANK = hex('#ffb83a'), LOWER = hex('#ffbc44'), BELLY = hex('#ffc874'), FACE = hex('#f6784e');
const SCALE_EDGE = hex('#d4561e');
const VIOLET = hex('#a656d8'), MOUTH = hex('#7a2a10');
// Fins.
const FIN = hex('#f8a03a'), FIN_EDGE = hex('#e0447a'), PECTORAL = hex('#ffb85a'), PELVIC = hex('#ffc23e');
const IRIS = hex('#f07a2a'), IRIS_RIM = hex('#b45ae0'), PUPIL = hex('#06090a');

const rig = SWIM_RIGS['sea-goldie'] as SharkRig;
const SQUARE = 2.1;

// Body sections: [s, back y, belly y, half width]. A slender, compressed oval, deepest a third of the way along: a
// short pointed snout, the mouth at its tip a little above the middle; tapering to a slim tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .012, -.008, .01],
  [.01, .034, -.026, .02],
  [.03, .068, -.056, .032],
  [.06, .104, -.088, .042],
  [.1, .138, -.118, .05],
  [.15, .162, -.14, .055],
  [.2, .176, -.152, .057],
  [.28, .182, -.156, .057],
  [.36, .176, -.15, .055],
  [.44, .16, -.136, .05],
  [.52, .136, -.115, .043],
  [.6, .104, -.088, .034],
  [.68, .068, -.058, .025],
  [.75, .044, -.038, .017],
  [.81, .032, -.028, .013],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Orange-gold, the back and the head a pinker orange, golden on the flank, paler below.
  const t = theta + .05 * noise(p.z * 30 + p.y * 18, 3);
  const flank = mix(mix(BACK, FLANK, smoothstep(.3, 1.3, t)), LOWER, smoothstep(1.6, 2.3, t));
  const face = (1 - smoothstep(.16, .26, s)) * (1 - .5 * smoothstep(2, 2.7, t));
  return mix(mix(mix(flank, BELLY, smoothstep(2.3, 2.95, t)), FACE, .8 * face), FLANK, .06 * noise(p.z * 110 + p.y * 90, 6));
};

export const SEA_GOLDIE: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .012,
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

export function buildSeaGoldie() {
  const ctx = sharkContext(SEA_GOLDIE);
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

  // A small terminal mouth at the tip of the snout: thin lips round a dark gape.
  const lip = (y: number, corner: number) => {
    const half = [corner, corner * .6, corner * .25, corner * .05].map((s) => ctx.surface(s, angle(s, y), -.0008));
    return [...half, new Vector3(0, y, ctx.z(-.004)), ...[...half].reverse().map((p) => new Vector3(-p.x, p.y, p.z))];
  };
  tube(ctx, lip(.004, .024), (t) => .001 + .003 * Math.sin(Math.PI * t) ** .6, () => PECTORAL, { sides: 6, stations: 10 });
  tube(ctx, lip(-.002, .022), (t) => .001 + .0025 * Math.sin(Math.PI * t) ** .6, () => MOUTH, { sides: 4, stations: 8 });

  // One long dorsal fin, the spiny front a little taller, the soft rear rounded (on `Dorsal`): orange, edged magenta.
  const dorsal = ctx.midlineFin({
    le: [[-.012, .17], [0, .175], [.02, .18], [.04, .19], [.052, .21], [.06, .25], [.064, .33], [.066, .45]],
    te: [[-.012, .7], [0, .695], [.02, .685], [.035, .665], [.048, .64], [.058, .6], [.063, .54], [.066, .45]],
    height: .066, thickness: .007, stations: 12, chordPoints: 7, bone: 'Dorsal',
    color: (_p, v) => mix(FIN, FIN_EDGE, smoothstep(.82, 1, v)),
  });
  // The anal fin, under the soft dorsal: rounded, yellow-orange, edged magenta.
  ctx.midlineFin({
    le: [[-.012, .47], [0, .475], [.02, .49], [.035, .52], [.05, .57], [.058, .61]],
    te: [[-.012, .69], [0, .685], [.02, .675], [.035, .66], [.05, .64], [.058, .61]],
    height: .062, thickness: .007, stations: 9, chordPoints: 6, ventral: true,
    color: (_p, v) => mix(PELVIC, FIN_EDGE, smoothstep(.78, 1, v)),
  });

  // Long pointed pelvic fins under the pectoral bases: yellow, tipped magenta.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.27, side * 2.65);
    leafFin(ctx, {
      root: ctx.surface(.27, side * 2.65, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .12, -.3, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .15, half: (t) => .022 * Math.min(1, (t + .18) / .4) * (1 - t) ** .8,
      thickness: .007, stations: 5, chordPoints: 5, side,
      color: (t) => mix(mix(PELVIC, FIN_EDGE, smoothstep(.35, .7, t)), VIOLET, smoothstep(.7, .95, t)),
    });
  }

  // Pale orange pectoral fins behind the gill cover.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .225, theta = side * angle(s, -.04);
    const root = ctx.surface(s, theta, 0);
    const yaw = .3;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.012),
      axis: new Vector3(side * Math.sin(yaw), -.07, -Math.cos(yaw)).normalize(), up: new Vector3(side * .2, 1, 0).normalize(),
      length: .1, half: (t) => .03 * Math.sqrt(Math.max(0, 1 - ((t - .38) / (t > .38 ? .62 : .42)) ** 2)),
      thickness: .007, stations: 8, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: () => PECTORAL,
    });
    pectorals.push(root);
  }

  // A deeply forked lyre tail drawn out into long pointed lobes: orange, the lobes edged magenta.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .14, high: axis + .14,
    le: [[axis - .14, 1.08], [axis - .115, .985], [axis - .085, .905], [axis - .055, .85], [axis - .027, .812], [axis, .8], [axis + .027, .812], [axis + .055, .85], [axis + .085, .905], [axis + .115, .985], [axis + .14, 1.08]],
    te: [[axis - .14, 1.08], [axis - .13, 1.05], [axis - .11, 1.01], [axis - .08, .965], [axis - .045, .935], [axis, .925], [axis + .045, .935], [axis + .08, .965], [axis + .11, 1.01], [axis + .13, 1.05], [axis + .14, 1.08]],
    thickness: (y) => .004 + .014 * Math.max(0, 1 - Math.abs(y - axis) / .1) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 14,
    color: (_p, v) => mix(FIN, FIN_EDGE, smoothstep(.78, .94, Math.abs(2 * v - 1))),
  });

  // A big eye: a violet ring round an orange iris and a black pupil.
  const eyeS = .075, eyeY = .026;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .022, color: IRIS_RIM, sink: .45, glint: false });
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .017, color: IRIS, sink: .2, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .0095, color: PUPIL, sink: -.3 });

  for (const side of [1, -1]) {
    // A violet stripe edged orange from below the eye down and back to the pectoral base.
    const stripe = [[.074, .006], [.1, -.006], [.13, -.018], [.165, -.03], [.2, -.038], [.218, -.04]] as const;
    ctx.ribbon(flank(side, stripe), (t) => .0058 * (.4 + .6 * Math.sin(Math.PI * Math.min(1, .1 + t)) ** .5), VIOLET, .0012);

    // Fine scales: the rounded rear margin of each, in staggered rows, a little deeper orange than the skin.
    const rows = [.5, .85, 1.2, 1.55, 1.9, 2.25];
    rows.forEach((theta, r) => {
      const pitch = .036;
      for (let s = .24 + (r % 2) * pitch / 2; s < .7; s += pitch) {
        const reach = .011 * (1 - .5 * smoothstep(.4, .8, s));
        const arc = [-1.35, -.45, .45, 1.35].map((phi) => [s + reach * Math.cos(phi), side * clamp(theta + .16 * Math.sin(phi), .15, 2.95)] as const);
        const mid = ctx.raw(s, side * theta);
        ctx.ribbon(arc, () => .0013, mix(skin(s, theta, mid), SCALE_EDGE, .4 + .15 * noise(s * 40 + r * 7, 33)), .0009);
      }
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
