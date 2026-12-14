/**
 * Titan triggerfish (Balistoides viridescens): the biggest, heaviest triggerfish. A deep, diamond-oval, compressed
 * body with a big head, the eye high and far back, a strong mouth in thick pale lips, a stout trigger spine, a tall
 * second dorsal and anal fin opposite each other far back, a truncate tail. Gold-olive scales each edged dark so the
 * flank reads as a net; a pale pinkish-tan face with a dark crescent behind it; a pale tail stock; a dark-bordered
 * orange-yellow tail and fins edged dark.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: gold-olive scales in a dark net; a pale tan face; a pale tail stock.
const GOLD = hex('#c8962c'), NET = hex('#2c1c12'), FACE = hex('#d6a880'), BELLY = hex('#b8a888'), PALE = hex('#e6dfd0'), CRESCENT = hex('#2a2018'), UPPER = hex('#4a3c24');
// Fins.
const FIN = hex('#c89a34'), FIN_LOW = hex('#c89a34'), SPINE = hex('#2e2418'), TAILC = hex('#e0a030'), DARKEDGE = hex('#1c1812');
const EYE = hex('#d8d0b8'), PUPIL = hex('#020306'), MOUTH = hex('#2a1810'), LIP = hex('#d89a90');

const rig = SWIM_RIGS['titan-triggerfish'] as SharkRig;

const frac = (x: number) => x - Math.floor(x);
const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Gold scales edged dark in a diagonal net over the flank; darker over the back, paler grey below.
  const a = frac(s * 22 + theta * 1.7), b = frac(s * 22 - theta * 1.7);
  const net = Math.max(1 - smoothstep(.0, .2, Math.min(a, 1 - a)), 1 - smoothstep(.0, .2, Math.min(b, 1 - b)));
  const flank = smoothstep(.27, .34, s) * (1 - smoothstep(.62, .7, s));
  let c = mix(GOLD, UPPER, 1 - smoothstep(.1, .75, theta));
  c = mix(c, BELLY, smoothstep(2, 2.7, theta));
  c = mix(c, NET, net * .7 * flank * (1 - smoothstep(2.1, 2.6, theta)));
  // The pale tan face, a dark crescent behind it, a pale tail stock.
  c = mix(c, FACE, (1 - smoothstep(.2, .27, s)) * smoothstep(.8, 1.3, theta) * .9);
  c = mix(c, CRESCENT, smoothstep(.245, .26, s) * (1 - smoothstep(.3, .34, s)) * smoothstep(.2, .6, theta) * (1 - smoothstep(1.6, 2, theta)) * .85);
  c = mix(c, PALE, smoothstep(.62, .68, s) * smoothstep(.2, .9, theta) * .95);
  return mix(c, GOLD, .06 * noise(p.z * 80 + p.y * 60, 5));
};

export const TITAN_TRIGGERFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .02,
  width: [[0, .02], [.03, .034], [.1, .054], [.2, .07], [.32, .08], [.43, .08], [.53, .072], [.64, .054], [.72, .034], [.79, .022]],
  top: [[0, .035], [.03, .062], [.1, .11], [.2, .16], [.32, .19], [.43, .192], [.53, .18], [.64, .14], [.72, .076], [.79, .041]],
  bottom: [[0, .041], [.03, .064], [.1, .1], [.2, .16], [.32, .24], [.43, .272], [.53, .25], [.64, .185], [.72, .076], [.79, .035]],
  center: [[0, -.01], [.2, 0], [.79, 0]],
  squareTop: [[0, 2], [.79, 2]],
  squareBottom: [[0, 2], [.79, 2]],
  rings: 60, columnsAbove: 12, columnsBelow: 10,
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

export function buildTitanTriggerfish() {
  const ctx = sharkContext(TITAN_TRIGGERFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  // The trigger: a stout spine leaning back from the top of the head.
  sailFin(ctx, {
    front: [[.255, .165], [.265, .2], [.275, .235], [.285, .265], [.295, .29], [.305, .31], [.315, .325], [.33, .335]],
    back: [[.35, .176], [.346, .2], [.343, .225], [.34, .25], [.338, .275], [.336, .298], [.334, .318], [.33, .335]],
    thickness: .01, stations: 8, chordPoints: 5,
    color: () => SPINE,
  });
  /** The soft fins' colour: olive above (violet below), edged bright blue (v runs from the base to the tip). */
  const softFin = (ground: RGB, v: number, u: number) => mix(ground, DARKEDGE, Math.max(smoothstep(.86, 1, v), 1 - smoothstep(0, .1, u)) * .85);
  // The second dorsal, far back (on `Dorsal`), and the anal fin opposite it, each drawn out in front into a long pointed
  // lobe that sweeps back. Pairs of [axial position, height] from the buried base to the tip.
  sailFin(ctx, {
    front: [[.52, .165], [.528, .2], [.537, .235], [.547, .265], [.558, .292], [.57, .313], [.583, .329], [.597, .34], [.61, .346], [.622, .349], [.632, .35], [.64, .35]],
    back: [[.735, .07], [.728, .09], [.719, .11], [.708, .13], [.697, .152], [.686, .176], [.676, .2], [.666, .228], [.657, .258], [.65, .29], [.645, .322], [.64, .35]],
    thickness: .009, stations: 12, chordPoints: 8, bone: 'Dorsal',
    color: (_p, v, u) => softFin(FIN, v, u),
  });
  sailFin(ctx, {
    ventral: true,
    front: [[.56, -.22], [.568, -.252], [.577, -.282], [.587, -.306], [.598, -.325], [.61, -.34], [.622, -.35], [.634, -.356], [.645, -.359], [.654, -.36], [.661, -.36], [.666, -.36]],
    back: [[.74, -.07], [.734, -.09], [.727, -.11], [.718, -.132], [.709, -.156], [.7, -.182], [.692, -.21], [.685, -.24], [.678, -.27], [.673, -.302], [.669, -.332], [.666, -.36]],
    thickness: .009, stations: 12, chordPoints: 8,
    color: (_p, v, u) => softFin(FIN_LOW, v, u),
  });

  // Small olive pectorals behind the gill slit.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .27, theta = side * 1.72;
    const root = ctx.surface(s, theta, 0);
    const yaw = .66;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(0, 1, 0),
      length: .1, half: (t) => .036 * Math.sqrt(Math.max(0, 1 - ((t - .36) / (t > .36 ? .64 : .43)) ** 2)),
      thickness: .007, stations: 7, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: () => FIN,
    });
    pectorals.push(root);
  }

  // A truncate tail: an orange-yellow middle, a broad dark border.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .13, high: axis + .13,
    le: [[axis - .13, 1.0], [axis - .105, .95], [axis - .075, .89], [axis - .04, .835], [axis, .8], [axis + .04, .835], [axis + .075, .89], [axis + .105, .95], [axis + .13, 1.0]],
    te: [[axis - .13, 1.0], [axis - .1, 1.0], [axis - .065, .995], [axis - .03, .99], [axis, .988], [axis + .03, .99], [axis + .065, .995], [axis + .1, 1.0], [axis + .13, 1.0]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .13) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 18,
    color: (_p, v, u) => mix(TAILC, DARKEDGE, Math.max(smoothstep(.62, .85, u), smoothstep(.62, .85, Math.abs(2 * v - 1)))),
  });

  // The eye high and far back, a pale mottled iris; thick pale lips round a dark mouth line.
  ctx.eyes({ s: .19, theta: .75, radius: .026, color: EYE, sink: .3, glint: false });
  ctx.eyes({ s: .188, theta: .74, radius: .011, color: PUPIL, sink: -.4 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 5 }, (_, i) => [.002 + .02 * i / 4, side * (1.55 + .12 * i / 4)] as const);
    ctx.ribbon(line, (t) => .0105 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0048 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
    // A dark stripe from the mouth corner back along the cheek.
    ctx.ribbon([[.03, 1.62], [.09, 1.72], [.15, 1.82], [.2, 1.9]].map(([s, t]) => [s, side * t] as const), (t) => .006 * (1 - .5 * t), CRESCENT, .0015);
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
