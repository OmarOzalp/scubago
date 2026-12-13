/**
 * Queen triggerfish (Balistes vetula): the Caribbean's big, gaudy triggerfish. A deep, diamond-oval, compressed body;
 * the eye set high and far back; a small mouth at the tip of a longish snout; the first dorsal fin a stout spine (the
 * "trigger"); the second dorsal and the anal fin opposite each other far back, each drawn out in front into a long
 * pointed lobe; a lunate tail with long streamers. Olive-yellow above, shading to violet-blue below; the face
 * yellow-orange with two bright blue curved stripes; dark lines radiating from the eye; a blue band round the tail
 * base; the fins edged bright blue.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: olive above, olive-yellow on the flank, violet-blue below; a yellow-orange face; bright blue stripes and rims.
const OLIVE = hex('#6a7a42'), FLANK = hex('#a09c52'), VIOLET = hex('#7e6ccc'), FACE = hex('#efb43a'), BLUE = hex('#3aa6ff');
const LINE = hex('#3a3222');
// Fins.
const FIN = hex('#6f7a58'), FIN_LOW = hex('#6a6aa8'), SPINE = hex('#4a4e34');
const EYE = hex('#4a4222'), PUPIL = hex('#020306'), MOUTH = hex('#2a1e10'), LIP = hex('#c8903a');

const rig = SWIM_RIGS['queen-triggerfish'] as SharkRig;

const skin = (s: number, theta: number, _p: Vector3): RGB => {
  // Olive above, olive-yellow on the flank, violet-blue below; the face yellow-orange below the eye.
  const body = mix(mix(OLIVE, FLANK, smoothstep(.4, 1.3, theta)), VIOLET, smoothstep(1.7, 2.4, theta));
  const face = (1 - smoothstep(.2, .3, s)) * smoothstep(.75, 1.2, theta) * (1 - .5 * smoothstep(2.3, 2.8, theta));
  // A blue band round the tail base.
  const band = smoothstep(.668, .678, s) * (1 - smoothstep(.69, .7, s));
  return mix(mix(body, FACE, .85 * face), BLUE, band);
};

export const QUEEN_TRIGGERFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .02,
  // A diamond-oval, a little over half as deep as long: the back rising straight from the snout to the trigger and
  // running nearly level to the second dorsal; the belly deeper, its lowest point under the middle of the body.
  width: [[0, .02], [.03, .032], [.1, .05], [.2, .064], [.32, .072], [.43, .072], [.53, .066], [.64, .052], [.72, .034], [.79, .022]],
  top: [[0, .035], [.03, .06], [.1, .105], [.2, .152], [.32, .179], [.43, .181], [.53, .17], [.64, .135], [.72, .076], [.79, .041]],
  bottom: [[0, .041], [.03, .062], [.1, .094], [.2, .152], [.32, .228], [.43, .26], [.53, .24], [.64, .18], [.72, .076], [.79, .035]],
  center: [[0, -.01], [.2, 0], [.79, 0]],
  squareTop: [[0, 2], [.79, 2]],
  squareBottom: [[0, 2], [.79, 2]],
  rings: 48, columnsAbove: 11, columnsBelow: 9,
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

export function buildQueenTriggerfish() {
  const ctx = sharkContext(QUEEN_TRIGGERFISH);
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
  const softFin = (ground: RGB, v: number, u: number) => mix(ground, BLUE, Math.max(smoothstep(.88, 1, v), 1 - smoothstep(0, .1, u)));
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

  // A lunate tail drawn out into long streamers: olive above, violet below, edged bright blue.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .15, high: axis + .15,
    le: [[axis - .15, 1.07], [axis - .125, .99], [axis - .1, .925], [axis - .075, .87], [axis - .05, .83], [axis - .025, .8], [axis, .79], [axis + .025, .8], [axis + .05, .83], [axis + .075, .87], [axis + .1, .925], [axis + .125, .99], [axis + .15, 1.07]],
    te: [[axis - .15, 1.07], [axis - .138, 1.04], [axis - .115, .995], [axis - .085, .958], [axis - .055, .935], [axis - .025, .923], [axis, .92], [axis + .025, .923], [axis + .055, .935], [axis + .085, .958], [axis + .115, .995], [axis + .138, 1.04], [axis + .15, 1.07]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (p, v, u) => mix(mix(FIN, FIN_LOW, smoothstep(axis - .02, axis - .06, p.y)), BLUE, Math.max(smoothstep(.82, .95, u), smoothstep(.8, .95, Math.abs(2 * v - 1)))),
  });

  // Eyes set high and far back, a dark gold iris; a small mouth.
  ctx.eyes({ s: .19, theta: .75, radius: .024, color: EYE, sink: .3, glint: false });
  ctx.eyes({ s: .188, theta: .74, radius: .011, color: PUPIL, sink: -.4 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 4 }, (_, i) => [.002 + .012 * i / 3, side * (1.55 + .1 * i / 3)] as const);
    ctx.ribbon(line, (t) => .0072 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0042 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
  }

  for (const side of [1, -1]) {
    // Two bright blue curved stripes over the face: one from the corner of the mouth up and back under the eye, the
    // other lower, sweeping back over the cheek to the throat.
    const upper = [[.03, 1.46], [.07, 1.52], [.11, 1.6], [.15, 1.7], [.19, 1.82], [.23, 1.95], [.27, 2.06]] as const;
    const lower = [[.05, 1.84], [.09, 1.95], [.13, 2.06], [.17, 2.16], [.21, 2.25], [.25, 2.32], [.28, 2.37]] as const;
    for (const line of [upper, lower]) ctx.ribbon(line.map(([s, theta]) => [s, side * theta] as const), (t) => .0105 * Math.sin(Math.PI * Math.min(1, .12 + t)) ** .4, BLUE, .0016);
    // Dark lines radiating from the eye.
    for (const a of [-1.2, -.6, 0, .6, 1.2, 2.6, 3.2]) {
      const line = [0, 1].map((k) => [.19 + Math.cos(a) * (.02 + .022 * k), side * (.75 + Math.sin(a) * (.12 + .12 * k))] as const);
      ctx.ribbon(line, (t) => .0022 * (1 - .6 * t), LINE, .0014);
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
