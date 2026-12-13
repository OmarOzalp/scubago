/**
 * Masked butterflyfish (Chaetodon semilarvatus), the Red Sea's golden butterflyfish: a tall, very thin oval disc with
 * a short pointed snout; the soft dorsal and anal fins round off the outline behind; a short rounded tail. Golden
 * yellow, crossed by thin orange-red vertical lines; a blue-grey teardrop mask round and below the eye; a dark line
 * near the edge of the dorsal and anal fins and the tail, rimmed pale.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: golden yellow, thin orange-red vertical lines; a blue-grey mask round the eye.
const YELLOW = hex('#ffc81c'), LINE = hex('#e0682a'), MASK = hex('#56607c'), DARK = hex('#3a2a1c'), RIM = hex('#fff0a0');
// Fins.
const FIN = hex('#ffcc2a'), PECTORAL = hex('#f2dc8a');
const EYE = hex('#1a1a20'), PUPIL = hex('#05070c'), MOUTH = hex('#3a2a12');

const rig = SWIM_RIGS['masked-butterflyfish'] as SharkRig;

const skin = (_s: number, _theta: number, _p: Vector3): RGB => YELLOW;

export const MASKED_BUTTERFLYFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .012,
  // A short pointed snout, then a tall oval disc curving round into a narrow tail stock; very thin from side to side.
  width: [[0, .01], [.02, .016], [.05, .022], [.08, .03], [.12, .038], [.18, .046], [.28, .05], [.4, .048], [.52, .042], [.62, .034], [.71, .025], [.79, .016]],
  top: [[0, .02], [.02, .035], [.05, .062], [.08, .1], [.12, .148], [.18, .196], [.28, .232], [.4, .24], [.52, .222], [.62, .172], [.71, .102], [.79, .036]],
  bottom: [[0, .018], [.02, .03], [.05, .052], [.08, .085], [.12, .13], [.18, .178], [.28, .214], [.4, .222], [.52, .202], [.62, .156], [.71, .092], [.79, .036]],
  center: [[0, -.035], [.05, -.03], [.1, -.018], [.2, -.004], [.4, .002], [.79, .002]],
  squareTop: [[0, 2], [.79, 2]],
  squareBottom: [[0, 2], [.79, 2]],
  rings: 64, columnsAbove: 8, columnsBelow: 7,
  boundary: () => 2.2, boundaryGap: .3,
  paint: skin,
};

/** Smooth curve through control points, parameterized 0..1 along the list. */
function spline(points: readonly (readonly [number, number])[]) {
  const n = points.length;
  const at = (i: number) => points[Math.min(n - 1, Math.max(0, i))];
  return (t: number): [number, number] => {
    const x = clamp(t) * (n - 1);
    const i = Math.min(n - 2, Math.floor(x)), f = x - i, f2 = f * f, f3 = f2 * f;
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c = (k: 0 | 1) => .5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f3);
    return [c(0), c(1)];
  };
}

/**
 * A fin along the back or belly drawn as an outline in the side view: matching points on its free
 * (front and top) edge and its trailing edge, from the buried base to the tip, as [axial position, height].
 * Each pair becomes one section, so a streamer swept back past the body is a long, thin wedge.
 */
function sailFin(ctx: SharkContext, options: {
  front: readonly (readonly [number, number])[]; back: readonly (readonly [number, number])[];
  thickness: number; stations?: number; chordPoints?: number; ventral?: boolean; bone?: string;
  color: (p: Vector3, v: number, u: number) => RGB;
}) {
  const front = spline(options.front), back = spline(options.back);
  const point = ([s, y]: readonly [number, number]) => new Vector3(0, y, ctx.z(s));
  const edge = options.ventral ? ctx.yBottom : ctx.yTop;
  fin(ctx.mesh, {
    stations: options.stations ?? options.front.length - 1, chordPoints: options.chordPoints, spacing: (t) => t,
    le: (v) => point(front(v)), te: (v) => point(back(v)),
    thickness: (v) => options.thickness * (1 - .6 * smoothstep(.5, 1, v)),
    side: new Vector3(1, 0, 0),
    color: options.color,
    skin: (p) => {
      const s = ctx.sOf(p.z);
      const base = ctx.skin(s);
      if (!options.bone) return base;
      // The front and middle sway with the dorsal bone; the streamer behind the body follows the tail.
      const lift = smoothstep(.015, .07, Math.abs(p.y - edge(s))) * (1 - smoothstep(.62, .78, s));
      return blendSkins(base, { [options.bone]: 1 }, lift);
    },
  });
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
      return options.bone ? blendSkins(base, { [options.bone]: 1 }, smoothstep(.1, .5, v)) : base;
    },
  });
}

export function buildMaskedButterflyfish() {
  const ctx = sharkContext(MASKED_BUTTERFLYFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** The soft fins' colour: yellow, a dark line near the rear edge, rimmed pale (u runs across the fin to its edge). */
  const softFin = (v: number, u: number) => mix(mix(FIN, DARK, smoothstep(.8, .86, u) * (1 - smoothstep(.9, .94, u)) * smoothstep(.3, .5, v)), RIM, smoothstep(.95, 1, u) * smoothstep(.3, .5, v));
  // The dorsal fin, low over the back in front and rounding off the disc behind (on `Dorsal`). Pairs of [axial
  // position, height] from the buried base to the tip.
  sailFin(ctx, {
    front: [[.2, .2], [.25, .24], [.3, .262], [.35, .276], [.4, .285], [.45, .29], [.5, .292], [.55, .29], [.59, .284], [.625, .274], [.655, .26], [.68, .242]],
    back: [[.72, .1], [.719, .12], [.717, .14], [.714, .16], [.71, .178], [.705, .194], [.7, .207], [.695, .218], [.69, .227], [.686, .234], [.683, .239], [.68, .242]],
    thickness: .01, stations: 12, chordPoints: 8, bone: 'Dorsal',
    color: (_p, v, u) => softFin(v, u),
  });
  // The anal fin, the same under the rear of the disc.
  sailFin(ctx, {
    ventral: true,
    front: [[.42, -.2], [.46, -.232], [.5, -.254], [.54, -.266], [.575, -.27], [.605, -.266], [.63, -.257], [.65, -.245], [.666, -.232], [.678, -.218], [.686, -.205], [.69, -.195]],
    back: [[.725, -.09], [.723, -.108], [.72, -.125], [.716, -.14], [.712, -.153], [.708, -.165], [.704, -.175], [.7, -.182], [.697, -.188], [.694, -.192], [.692, -.194], [.69, -.195]],
    thickness: .01, stations: 10, chordPoints: 8,
    color: (_p, v, u) => softFin(v, u),
  });

  // Small yellow pelvic fins under the chest.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.33, side * 2.75);
    leafFin(ctx, {
      root: ctx.surface(.33, side * 2.75, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .16, -.28, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .12, half: (t) => .03 * Math.min(1, (t + .18) / .4) * (1 - t) ** .9,
      thickness: .007, stations: 6, chordPoints: 5, side,
      color: () => FIN,
    });
  }

  // Small, pale rounded pectorals.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .205, theta = side * 1.72;
    const root = ctx.surface(s, theta, 0);
    const yaw = .66;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(0, 1, 0),
      length: .09, half: (t) => .04 * Math.sqrt(Math.max(0, 1 - ((t - .36) / (t > .36 ? .64 : .43)) ** 2)),
      thickness: .007, stations: 7, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: () => PECTORAL,
    });
    pectorals.push(root);
  }

  // A short rounded tail, yellow, a dark line near its edge, rimmed pale.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .1, high: axis + .1,
    le: [[axis - .1, .93], [axis - .085, .89], [axis - .065, .85], [axis - .04, .815], [axis - .015, .795], [axis + .015, .795], [axis + .04, .815], [axis + .065, .85], [axis + .085, .89], [axis + .1, .93]],
    te: [[axis - .1, .93], [axis - .08, .935], [axis - .05, .93], [axis, .92], [axis + .05, .93], [axis + .08, .935], [axis + .1, .93]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (_p, _v, u) => mix(mix(FIN, DARK, smoothstep(.78, .84, u) * (1 - smoothstep(.88, .92, u))), RIM, smoothstep(.93, 1, u)),
  });

  // A blue-grey teardrop mask from just above the eye down and back over the cheek; the dark eye within it; a small
  // mouth at the tip of the snout.
  for (const side of [1, -1]) {
    const line = [[.14, .72], [.148, .95], [.158, 1.2], [.17, 1.45], [.182, 1.7], [.19, 1.9]] as const;
    ctx.ribbon(line.map(([s, theta]) => [s, side * theta] as const), (t) => .046 * Math.sin(Math.PI * Math.min(1, .3 + .85 * t)) ** .6 * (1 - .4 * t), MASK, .0014);
    // Thin orange-red vertical lines across the body, leaning back a little toward the belly.
    for (let k = 0; k < 11; k++) {
      const s0 = .27 + .033 * k;
      const points = Array.from({ length: 9 }, (_, i) => {
        const theta = .25 + 2.6 * i / 8;
        return [s0 + .025 * (theta - 1.5) + .004 * Math.sin(theta * 5 + k), side * theta] as const;
      }).filter(([s]) => s < .68);
      if (points.length > 1) ctx.ribbon(points, () => .0026, LINE, .0012);
    }
  }
  ctx.eyes({ s: .14, theta: 1.05, radius: .02, color: EYE, sink: .2, glint: false });
  ctx.eyes({ s: .139, theta: 1.04, radius: .012, color: PUPIL, sink: -.3 });
  // A small mouth at the tip of the snout.
  for (const side of [1, -1]) {
    const line = Array.from({ length: 4 }, (_, i) => [.002 + .012 * i / 3, side * (1.6 + .1 * i / 3)] as const);
    ctx.ribbon(line, (t) => .0025 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0012);
  }

  ctx.spineBones();
  bones.push(
    { name: 'TailUpper', parent: 'Tail', position: tail.upper },
    { name: 'TailLower', parent: 'Tail', position: tail.lower },
    { name: 'Dorsal', parent: rig.dorsalParent, position: new Vector3(0, ctx.yTop(rig.dorsalAt), ctx.z(rig.dorsalAt)) },
    { name: 'PectoralL', parent: 'Root', position: pectorals[0] },
    { name: 'PectoralR', parent: 'Root', position: pectorals[1] },
  );
  return { mesh, bones };
}
