/**
 * Bluestreak cleaner wrasse (Labroides dimidiatus): a slender, elongated, torpedo-shaped wrasse, deepest a third of the
 * way back, with a pointed snout and a small terminal mouth. Pale yellow-white over the head and front of the back
 * washing to blue toward the tail, a broad black stripe from the snout through the eye along the flank, widening
 * toward the tail, a white belly; a low dorsal and anal fin, small pectorals, a rounded tail with a longer middle,
 * black with a bright blue edge above and below.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, path, smoothstep, TAU, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: yellow-white over the head and front of the back, blue toward the tail; a black lateral stripe; a white belly.
const YELLOW = hex('#f0d64a'), PALE = hex('#e8e4d0'), BLUE = hex('#2c6fd8'), DEEP = hex('#1c3f9a'), BLACK = hex('#0c0e16'), BELLY = hex('#f2f3f0');
const STREAK = hex('#9fd8ff'), MOUTH = hex('#2a2a30');
// Fins.
const FIN_CLEAR = hex('#c9d8e8'), PECTORAL = hex('#d8e4ee'), TAIL_BLUE = hex('#38a2ff');
const IRIS = hex('#e8d8a8'), IRIS_RIM = hex('#16171c'), PUPIL = hex('#05070a');

const rig = SWIM_RIGS['bluestreak-cleaner-wrasse'] as SharkRig;
const SQUARE = 2.1;

// Body sections: [s, back y, belly y, half width]. Long and slender, a little over six times as long as deep, deepest
// about a third of the way back; a pointed snout, a straight belly, a slim tail stock.
const SECTIONS: readonly (readonly [number, number, number, number])[] = [
  [0, .008, -.006, .006],
  [.012, .026, -.022, .014],
  [.035, .046, -.04, .022],
  [.07, .062, -.054, .028],
  [.12, .074, -.063, .032],
  [.2, .09, -.074, .036],
  [.3, .09, -.074, .036],
  [.4, .082, -.068, .033],
  [.5, .068, -.058, .028],
  [.6, .058, -.05, .024],
  [.7, .048, -.042, .019],
  [.76, .04, -.036, .015],
  [.81, .034, -.03, .012],
];
const column = (pick: (row: readonly number[]) => number) => SECTIONS.map((row) => [row[0], pick(row)] as const);

const skin = (s: number, theta: number, p: Vector3): RGB => {
  const t = theta + .03 * noise(p.z * 30 + p.y * 18, 3);
  // The back: yellow-white up front, blue behind; the black stripe from the snout back, widening toward the tail; white below.
  const back = mix(mix(YELLOW, PALE, smoothstep(.4, 1, t) * .4), mix(BLUE, DEEP, smoothstep(0, .6, t)), smoothstep(.22, .5, s));
  const stripeTop = .75 - .12 * smoothstep(.1, .7, s), stripeBottom = 1.75 + .35 * smoothstep(.3, .8, s);
  const band = smoothstep(stripeTop - .09, stripeTop + .09, t) * (1 - smoothstep(stripeBottom - .12, stripeBottom + .12, t));
  const base = mix(back, BLACK, band);
  return mix(base, BELLY, smoothstep(stripeBottom - .05, stripeBottom + .4, t));
};

export const BLUESTREAK_CLEANER_WRASSE: SharkDesign = {
  rig, nose: .4, bodyEnd: .81, frontDome: .006,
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

export function buildBluestreakCleanerWrasse() {
  const ctx = sharkContext(BLUESTREAK_CLEANER_WRASSE);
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
  tube(ctx, lip(.001, .02), (t) => .0008 + .0022 * Math.sin(Math.PI * t) ** .6, () => PALE, { sides: 6, stations: 10 });
  tube(ctx, lip(-.003, .018), (t) => .0008 + .002 * Math.sin(Math.PI * t) ** .6, () => MOUTH, { sides: 4, stations: 8 });

  // A long, low dorsal fin and a matching anal fin, clear with a faint blue edge (the dorsal on `Dorsal`).
  const clear = (v: number) => mix(FIN_CLEAR, STREAK, smoothstep(.7, 1, v));
  const dorsal = ctx.midlineFin({
    le: [[-.012, .22], [0, .225], [.015, .25], [.026, .3], [.032, .42], [.034, .55], [.032, .68], [.024, .74]],
    te: [[-.012, .78], [0, .775], [.012, .765], [.02, .75], [.024, .74]],
    height: .026, thickness: .005, stations: 12, chordPoints: 6, bone: 'Dorsal',
    color: (_p, v) => clear(v),
  });
  ctx.midlineFin({
    le: [[-.012, .38], [0, .385], [.014, .42], [.022, .5], [.027, .6], [.026, .7], [.02, .74]],
    te: [[-.012, .76], [0, .755], [.01, .75], [.016, .745], [.02, .74]],
    height: .022, thickness: .005, stations: 9, chordPoints: 6, ventral: true,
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
      color: () => FIN_CLEAR,
    });
  }

  // Clear, rounded pectorals behind the gill cover, held low.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .17, theta = side * angle(s, -.03);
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
    low: axis - .085, high: axis + .085,
    le: [[axis - .085, .93], [axis - .07, .89], [axis - .05, .85], [axis - .027, .815], [axis, .8], [axis + .027, .815], [axis + .05, .85], [axis + .07, .89], [axis + .085, .93]],
    te: [[axis - .085, .93], [axis - .07, .96], [axis - .045, .99], [axis - .02, 1.005], [axis, 1.01], [axis + .02, 1.005], [axis + .045, .99], [axis + .07, .96], [axis + .085, .93]],
    thickness: (y) => .003 + .01 * Math.max(0, 1 - Math.abs(y - axis) / .09) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 16,
    color: (_p, v) => mix(BLACK, TAIL_BLUE, smoothstep(.55, .85, Math.abs(2 * v - 1))),
  });

  // A smallish eye near the front, set in the black stripe: a pale ring round a dark pupil.
  const eyeS = .06, eyeY = .012;
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .014, color: IRIS, sink: .45, glint: false });
  ctx.eyes({ s: eyeS, theta: angle(eyeS, eyeY), radius: .0115, color: IRIS_RIM, sink: .3, glint: false });
  ctx.eyes({ s: eyeS - .001, theta: angle(eyeS, eyeY), radius: .0075, color: PUPIL, sink: -.3 });

  for (const side of [1, -1]) {
    // The pale blue streak along the upper flank above the black stripe, from the head to the tail base.
    const streak = [[.05, .026], [.12, .044], [.22, .05], [.34, .048], [.46, .042], [.58, .035], [.7, .03], [.78, .026]] as const;
    ctx.ribbon(flank(side, streak), (t) => .0045 * (.5 + .5 * Math.sin(Math.PI * Math.min(1, .15 + t)) ** .5), STREAK, .0011);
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
