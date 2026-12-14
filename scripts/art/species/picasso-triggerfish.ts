/**
 * Picasso triggerfish, the lagoon triggerfish (Rhinecanthus aculeatus): a stout, diamond-oval trigger with a long,
 * cone-shaped head, the eye high and far back, a small mouth at the tip of the snout, a stout trigger spine, low
 * second dorsal and anal fins opposite each other far back, a squarish tail. Cream and pale olive, the snout and head
 * greyer; blue bars round the eye and blue lines from the eye to the mouth and chest, an orange line from the mouth
 * corner back to the pectoral; an orange-brown saddle behind the head, a big black patch on the flank crossed by white
 * diagonal stripes, black stripes on the tail stock.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: cream, pale olive above and on the snout; an orange-brown saddle, a black flank patch with white stripes.
const CREAM = hex('#f0ead0'), OLIVE = hex('#aeb07e'), GREY = hex('#c4c6a0'), BLACK = hex('#1a1612'), WHITE = hex('#f6f4ea');
const ORANGE = hex('#e08a2a'), BLUE = hex('#42b8ff'), TAILSTOCK = hex('#8e9460');
// Fins.
const FIN = hex('#d6d8c4'), FIN_LOW = hex('#d6d8c4'), SPINE = hex('#7c805c');
const EYE = hex('#6a4a22'), PUPIL = hex('#020306'), MOUTH = hex('#5a3a18'), LIP = hex('#e8c47a');
const FIN_HEIGHT = .8;

const rig = SWIM_RIGS['picasso-triggerfish'] as SharkRig;

/** 1 inside a band centred at `c` with half-width `w`, soft over `e`. */
const inBand = (x: number, c: number, w: number, e = .012) => 1 - smoothstep(w - e, w + e, Math.abs(x - c));
const skin = (s: number, theta: number, p: Vector3): RGB => {
  const upper = 1 - smoothstep(.5, 1.15, theta);
  let c = mix(CREAM, mix(OLIVE, GREY, 1 - smoothstep(.12, .3, s)), upper * .85);
  c = mix(c, TAILSTOCK, smoothstep(.55, .68, s) * (1 - smoothstep(.9, 1.6, theta)) * .8);
  // The orange-brown saddle behind the head, slanting back.
  c = mix(c, ORANGE, inBand(s, .345 + .03 * theta, .026, .02) * (1 - smoothstep(.75, .95, theta)));
  // The black patch on the flank, crossed by three white stripes that slope up toward the tail.
  c = mix(c, BLACK, inBand(s, .46, .15, .045) * inBand(theta, 1.5, .62, .22));
  // Fine noise on the cream so it is not flat.
  return mix(c, CREAM, .05 * noise(p.z * 80 + p.y * 60, 5));
};

export const PICASSO_TRIGGERFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .02,
  width: [[0, .02], [.03, .032], [.1, .05], [.2, .064], [.32, .072], [.43, .072], [.53, .066], [.64, .05], [.72, .034], [.79, .022]],
  top: [[0, .035], [.03, .06], [.1, .1], [.2, .145], [.32, .172], [.43, .175], [.53, .162], [.64, .125], [.72, .07], [.79, .04]],
  bottom: [[0, .045], [.03, .068], [.1, .098], [.2, .15], [.32, .222], [.43, .25], [.53, .23], [.64, .17], [.72, .074], [.79, .034]],
  center: [[0, -.01], [.2, 0], [.79, 0]],
  squareTop: [[0, 2], [.79, 2]],
  squareBottom: [[0, 2], [.79, 2]],
  rings: 64, columnsAbove: 11, columnsBelow: 9,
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
  const point = ([s, y]: readonly [number, number]) => new Vector3(0, y * FIN_HEIGHT, ctx.z(s));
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

export function buildPicassoTriggerfish() {
  const ctx = sharkContext(PICASSO_TRIGGERFISH);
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
  const softFin = (ground: RGB, v: number, u: number) => mix(ground, OLIVE, .5 * smoothstep(.7, 1, v) + .3 * (1 - smoothstep(0, .1, u)));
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

  // A squarish tail, cream-grey with a darker edge.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .11, high: axis + .11,
    le: [[axis - .11, 1.02], [axis - .09, .96], [axis - .065, .9], [axis - .035, .84], [axis, .8], [axis + .035, .84], [axis + .065, .9], [axis + .09, .96], [axis + .11, 1.02]],
    te: [[axis - .11, 1.02], [axis - .09, 1.0], [axis - .06, .985], [axis - .03, .975], [axis, .97], [axis + .03, .975], [axis + .06, .985], [axis + .09, 1.0], [axis + .11, 1.02]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 18,
    color: (_p, v, u) => mix(FIN, OLIVE, smoothstep(.7, 1, u) * .6 + smoothstep(.8, 1, Math.abs(2 * v - 1)) * .3),
  });

  // The eye high and far back: a gold-brown iris; blue bars round it; a small mouth.
  ctx.eyes({ s: .19, theta: .75, radius: .024, color: EYE, sink: .3, glint: false });
  ctx.eyes({ s: .188, theta: .74, radius: .011, color: PUPIL, sink: -.4 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 4 }, (_, i) => [.002 + .012 * i / 3, side * (1.55 + .1 * i / 3)] as const);
    ctx.ribbon(line, (t) => .0072 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0042 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
    // Blue bars across the brow, in front of and behind the eye.
    for (const [s0, w] of [[.155, .009], [.175, .007], [.215, .007]] as const) {
      ctx.ribbon([[s0, .32], [s0 + .004, .55], [s0 + .008, .8], [s0 + .02, 1.05], [s0 + .035, 1.3]].map(([s, t]) => [s, side * t] as const), () => w, BLUE, .0016);
    }
    // Blue lines from the eye down to the mouth and chest, an orange line from the mouth corner back to the pectoral.
    for (const line of [[[.19, 1.1], [.21, 1.3], [.23, 1.5], [.255, 1.7]], [[.12, 1.25], [.15, 1.5], [.18, 1.75], [.22, 1.95]]] as const) {
      ctx.ribbon(line.map(([s, t]) => [s, side * t] as const), () => .0035, BLUE, .0015);
    }
    ctx.ribbon([[.015, 1.7], [.07, 1.85], [.14, 2.05], [.21, 2.22], [.27, 2.3]].map(([s, t]) => [s, side * t] as const), (t) => .0045 * (1 - .3 * t), ORANGE, .0015);
    // Three white stripes across the black patch, sloping up toward the tail.
    for (const k of [0, 1, 2]) {
      ctx.ribbon([[.42, 1.35 + .3 * k], [.5, 1.3 + .3 * k], [.58, 1.22 + .3 * k], [.62, 1.18 + .3 * k]].map(([s, t]) => [s, side * t] as const), (t) => .0075 * (1 - .4 * t), WHITE, .0017);
    }
    // Black stripes on the tail stock, running down and back.
    for (let k = 0; k < 3; k++) {
      ctx.ribbon([[.64 + .006 * k, .6 + .15 * k], [.67 + .006 * k, .85 + .15 * k], [.7 + .006 * k, 1.1 + .15 * k]].map(([s, t]) => [s, side * t] as const), () => .003, BLACK, .0013);
    }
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
