/**
 * Stoplight parrotfish (Sparisoma viride), drawn as the terminal-phase male: a stout, elongated oval body with a
 * blunt, rounded head; a small mouth low on the snout, its teeth fused into two pale beak plates; the eye set high;
 * one long, low dorsal fin and a shorter anal fin; broad pectorals it rows with; a lunate tail with long lobes.
 * Bright teal-green, every big scale edged darker; a pink-orange band from the mouth to below the eye and another
 * along the gill cover's edge; a yellow spot at the top of the gill cover and a yellow patch at the tail base; the
 * tail green with an orange crescent and a blue rim, the dorsal fin edged pink, the anal fin blue-violet.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: teal-green, bluer on the face, paler and yellower below; big scales edged darker.
const BACK = hex('#2a9a82'), FLANK = hex('#45b89a'), LOWER = hex('#6ec8a2'), BELLY = hex('#a2d8a6');
const FACE = hex('#2fa9b4'), SCALE_EDGE = hex('#1d5f62'), SCALE_PALE = hex('#4f9c88');
const PINK = hex('#ef8a6c'), YELLOW = hex('#f4cc2a');
// Beak plates and their lips; the fins.
const BEAK = hex('#cfe4d8'), BEAK_SHADE = hex('#8ab4a4'), MOUTH = hex('#1a2a28');
const BLUE_RIM = hex('#2f73b8'), FIN = hex('#2f9a82'), FIN_DARK = hex('#23786a'), FIN_EDGE = hex('#c8648e'), ANAL = hex('#5a66b4');
const PECTORAL = hex('#56b8a8'), PECTORAL_BASE = hex('#2c8478'), PELVIC = hex('#6a78bc'), PELVIC_TIP = hex('#d07a92');
const TAIL_ORANGE = hex('#f09a3a');
const IRIS = hex('#d2502e'), IRIS_RIM = hex('#f0d090'), PUPIL = hex('#06090a');

const rig = SWIM_RIGS['stoplight-parrotfish'] as SharkRig;
const SQUARE = 2.2;

// Body sections: [s, back y, belly y, half width]. A stout, elongated oval, deepest a third of the way along: the head
// blunt and round, the snout falling in a convex curve to the mouth a little below the middle; tapering to a stout
// tail stock.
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

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Teal-green, the back darker, paler and yellower below; the face bluer. A yellow patch on the top of the tail base.
  const t = theta + .05 * noise(p.z * 30 + p.y * 18, 3);
  const flank = mix(mix(BACK, FLANK, smoothstep(.2, 1.1, t)), LOWER, smoothstep(1.5, 2.3, t));
  const body = mix(flank, BELLY, smoothstep(2.3, 2.95, t));
  const face = (1 - smoothstep(.1, .22, s)) * (1 - .6 * smoothstep(1.8, 2.6, t));
  const patch = smoothstep(.735, .75, s) * (1 - smoothstep(.79, .81, s)) * (1 - smoothstep(.8, 1.15, t));
  return mix(mix(mix(body, FACE, .8 * face), YELLOW, .9 * patch), FLANK, .06 * noise(p.z * 110 + p.y * 90, 6));
};

export const STOPLIGHT_PARROTFISH: SharkDesign = {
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

export function buildStoplightParrotfish() {
  const ctx = sharkContext(STOPLIGHT_PARROTFISH);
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

  // The beak: two small plates of fused teeth at the mouth, the upper overlapping the lower.
  const mouth = (y: number, front: number, corner: number) => {
    const half = [corner, corner * .72, corner * .46, corner * .22, corner * .06].map((s) => ctx.surface(s, angle(s, y), -.001));
    const left = [...half, new Vector3(0, y, ctx.z(front))];
    return [...left, ...[...half].reverse().map((p) => new Vector3(-p.x, p.y, p.z))];
  };
  const teeth = (t: number) => 1 + .08 * Math.cos(TAU * 6 * t);
  tube(ctx, mouth(-.008, -.012, .042), (t) => (.003 + .011 * Math.sin(Math.PI * t) ** .6) * teeth(t),
    (t, a) => mix(BEAK, BEAK_SHADE, .5 * (.5 - .5 * Math.cos(a)) + .1 * (.5 - .5 * Math.cos(TAU * 6 * t))), { flat: 1.05, sides: 8, stations: 14 });
  tube(ctx, mouth(-.024, -.006, .038), (t) => (.003 + .008 * Math.sin(Math.PI * t) ** .6) * teeth(t),
    (t, a) => mix(BEAK_SHADE, BEAK, .5 * (.5 + .5 * Math.cos(a))), { flat: .9, sides: 7, stations: 14 });
  // The gape between them.
  tube(ctx, mouth(-.0165, -.002, .038), (t) => .0015 + .004 * Math.sin(Math.PI * t) ** .5, () => MOUTH, { sides: 4, stations: 8 });

  // One long, low dorsal fin of even height, rounded behind (on `Dorsal`): green, edged pink.
  const dorsal = ctx.midlineFin({
    le: [[-.012, .17], [0, .175], [.02, .19], [.035, .22], [.045, .3], [.05, .45], [.052, .56]],
    te: [[-.012, .755], [0, .75], [.02, .735], [.035, .71], [.045, .67], [.05, .62], [.052, .56]],
    height: .052, thickness: .009, stations: 12, chordPoints: 7, bone: 'Dorsal',
    color: (_p, v, u) => mix(mix(FIN, FIN_DARK, .35 * (1 - u)), FIN_EDGE, smoothstep(.8, 1, v)),
  });
  // The anal fin, under the soft dorsal: blue-violet, edged pink.
  ctx.midlineFin({
    le: [[-.012, .47], [0, .475], [.02, .5], [.035, .54], [.048, .6]],
    te: [[-.012, .755], [0, .75], [.02, .735], [.035, .7], [.048, .6]],
    height: .048, thickness: .009, stations: 9, chordPoints: 6, ventral: true,
    color: (_p, v) => mix(ANAL, FIN_EDGE, smoothstep(.75, 1, v)),
  });

  // Small pointed pelvic fins under the pectoral bases.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.27, side * 2.65);
    leafFin(ctx, {
      root: ctx.surface(.27, side * 2.65, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .12, -.3, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .1, half: (t) => .02 * Math.min(1, (t + .18) / .4) * (1 - t) ** .8,
      thickness: .007, stations: 5, chordPoints: 5, side,
      color: (t) => mix(PELVIC, PELVIC_TIP, smoothstep(.3, 1, t)),
    });
  }

  // Broad pectoral fins behind the gill cover, which it rows with: blue-green, darker at the base.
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
      color: (t) => mix(PECTORAL_BASE, PECTORAL, smoothstep(.05, .5, t)),
    });
    pectorals.push(root);
  }

  // A lunate tail with long lobes: green, an orange crescent inside a blue rim.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .125, high: axis + .125,
    le: [[axis - .125, 1], [axis - .1, .93], [axis - .07, .865], [axis - .045, .83], [axis - .022, .81], [axis, .805], [axis + .022, .81], [axis + .045, .83], [axis + .07, .865], [axis + .1, .93], [axis + .125, 1]],
    te: [[axis - .125, 1], [axis - .11, .985], [axis - .085, .95], [axis - .055, .915], [axis - .025, .897], [axis, .893], [axis + .025, .897], [axis + .055, .915], [axis + .085, .95], [axis + .11, .985], [axis + .125, 1]],
    thickness: (y) => .004 + .014 * Math.max(0, 1 - Math.abs(y - axis) / .1) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 14,
    color: (_p, v, u) => mix(mix(FIN, TAIL_ORANGE, smoothstep(.5, .62, u) * (1 - smoothstep(.78, .86, u))), BLUE_RIM, Math.max(smoothstep(.86, .95, u), smoothstep(.8, .95, Math.abs(2 * v - 1)))),
  });

  // The eye, set high on the head: a pale ring round a red iris and a black pupil.
  const eyeS = .09, eyeY = .048;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .019, color: IRIS_RIM, sink: .45, glint: false });
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .015, color: IRIS, sink: .2, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .0075, color: PUPIL, sink: -.3 });

  for (const side of [1, -1]) {
    // A pink-orange band along the edge of the gill cover, a yellow spot at its top.
    const cover = Array.from({ length: 9 }, (_, j) => {
      const t = j / 8;
      return [.2 + .02 * Math.sin(Math.PI * t) ** .8 - .02 * t, .095 - .2 * t] as const;
    });
    ctx.ribbon(flank(side, cover), (t) => .0045 * (.3 + .7 * Math.sin(Math.PI * t) ** .5), PINK, .0012);
    ctx.spot(.2, side * angle(.2, .105), .0105, YELLOW, 1, .0014);
    // A pink-orange band from the corner of the mouth back below the eye, fading behind it.
    const band = [[.03, -.016], [.055, -.004], [.075, .01], [.095, .022], [.12, .03], [.15, .035]] as const;
    ctx.ribbon(flank(side, band), (t) => .0052 * (1 - .7 * t), PINK, .0012);

    // Big scales: the rounded rear margin of each, in rows that stagger from one to the next.
    const rows = [.45, .8, 1.15, 1.5, 1.85, 2.2];
    rows.forEach((theta, r) => {
      const pitch = .046;
      for (let s = .24 + (r % 2) * pitch / 2; s < .72; s += pitch) {
        const reach = .015 * (1 - .5 * smoothstep(.4, .8, s));
        const arc = [-1.35, -.45, .45, 1.35].map((phi) => [s + reach * Math.cos(phi), side * clamp(theta + .2 * Math.sin(phi), .15, 2.95)] as const);
        const mid = ctx.raw(s, side * theta);
        const dark = mix(skin(s, theta, mid), SCALE_EDGE, .45 + .15 * noise(s * 40 + r * 7, 33));
        ctx.ribbon(arc, () => .0017, theta > 2.3 ? mix(dark, SCALE_PALE, .3) : dark, .0009);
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
