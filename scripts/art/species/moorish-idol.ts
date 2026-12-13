/**
 * Moorish idol (Zanclus cornutus): the reef's banner fish. A tall, disc-shaped, very compressed body; a long, tubular
 * snout ending in a small mouth, below a steep forehead; the dorsal fin's front spines drawn out into a long, white,
 * whip-like streamer that arcs back over the body to past the tail; a tall, triangular anal fin; a short tail fan. White
 * and yellow, crossed by two broad black bands, the first from the nape down through the eye to the pelvic fins, the
 * second from the dorsal's rear down over the anal fin; an orange saddle on the snout; a black tail with a white rim.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: white and yellow, crossed by two broad black bands; an orange saddle on the snout.
const WHITE = hex('#f6f4ec'), YELLOW = hex('#ffd83a'), BLACK = hex('#101114'), ORANGE = hex('#f29a2e');
// Fins.
const STREAMER = hex('#f8f6f0'), FIN_YELLOW = hex('#f6d24a'), PECTORAL = hex('#e8dca0');
const EYE = hex('#c7a03c'), PUPIL = hex('#05070c'), MOUTH = hex('#1a1612');

const rig = SWIM_RIGS['moorish-idol'] as SharkRig;

/** How far into one of the two black bands a point is: each band leans back a little toward the belly. */
const band = (s: number, theta: number) => {
  const lean = .04 * (theta - 1.4);
  const first = smoothstep(.145, .16, s - lean) * (1 - smoothstep(.295, .31, s - lean));
  const second = smoothstep(.49, .505, s - lean * 1.4) * (1 - smoothstep(.65, .665, s - lean * 1.4));
  return Math.max(first, second);
};

const skin = (s: number, theta: number, _p: Vector3): RGB => {
  // White, washing to yellow over the upper flank between the bands and behind the second; a yellow snout with an
  // orange saddle on top.
  const wash = Math.max(.9 * smoothstep(.3, .46, s) * (1 - smoothstep(1.6, 2.6, theta)), smoothstep(.67, .71, s), .85 * (1 - smoothstep(.07, .1, s)));
  let color = mix(WHITE, YELLOW, wash);
  color = mix(color, ORANGE, (1 - smoothstep(.06, .09, s)) * smoothstep(.02, .035, s) * (1 - smoothstep(.6, 1.1, theta)));
  return mix(color, BLACK, band(s, theta));
};

export const MOORISH_IDOL: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .012,
  // A long tube of a snout, then a steep forehead into a tall disc that curves round into a narrow tail stock;
  // very thin from side to side.
  width: [[0, .008], [.02, .012], [.05, .016], [.08, .024], [.12, .036], [.18, .046], [.28, .05], [.4, .048], [.52, .042], [.62, .034], [.71, .025], [.79, .016]],
  top: [[0, .012], [.02, .016], [.05, .022], [.08, .045], [.12, .12], [.18, .21], [.28, .27], [.4, .28], [.52, .255], [.62, .2], [.71, .11], [.79, .036]],
  bottom: [[0, .01], [.02, .014], [.05, .02], [.08, .04], [.12, .1], [.18, .18], [.28, .245], [.4, .262], [.52, .24], [.62, .19], [.71, .1], [.79, .036]],
  center: [[0, -.06], [.05, -.055], [.1, -.03], [.2, -.004], [.4, .002], [.79, .002]],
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

export function buildMoorishIdol() {
  const ctx = sharkContext(MOORISH_IDOL);
  const { mesh, bones } = ctx;
  ctx.body();

  // Dorsal: from the nape, the front spines drawn out into a long white streamer that arcs back over the body to past
  // the tail (on `Dorsal`). Pairs of [axial position, height] from the buried base to the streamer's tip.
  sailFin(ctx, {
    front: [[.17, .24], [.19, .33], [.21, .42], [.24, .51], [.28, .59], [.33, .66], [.4, .72], [.5, .76], [.62, .78], [.75, .78], [.88, .765], [1, .75]],
    back: [[.52, .24], [.48, .31], [.44, .39], [.41, .47], [.39, .54], [.39, .61], [.42, .67], [.5, .73], [.62, .755], [.75, .76], [.88, .752], [1, .75]],
    thickness: .01, stations: 15, chordPoints: 7, bone: 'Dorsal',
    color: (p, v) => {
      // The first band runs on up the sail's leaning front; the second just reaches its rear base.
      const s = ctx.sOf(p.z), k = s - .48 * (p.y - .24);
      const front = smoothstep(.12, .135, k) * (1 - smoothstep(.255, .27, k)) * (1 - smoothstep(.6, .66, p.y));
      const rear = band(s, .3) * (1 - smoothstep(.1, .2, v));
      return mix(mix(STREAMER, FIN_YELLOW, .6 * smoothstep(.3, .45, s) * (1 - smoothstep(.1, .3, v))), BLACK, Math.max(front, rear));
    },
  });
  // Anal fin: tall and triangular, black where the second band runs down into it, white behind, with a pale rim.
  sailFin(ctx, {
    ventral: true,
    front: [[.42, -.24], [.46, -.29], [.5, -.33], [.54, -.36], [.58, -.385], [.62, -.4], [.66, -.41], [.7, -.42]],
    back: [[.74, -.05], [.735, -.1], [.73, -.16], [.725, -.22], [.72, -.28], [.715, -.33], [.71, -.37], [.705, -.4], [.7, -.42]],
    thickness: .01, stations: 9, chordPoints: 7,
    color: (_p, v, u) => mix(BLACK, STREAMER, (1 - smoothstep(0, .07, Math.min(u, 1 - u))) * smoothstep(.15, .4, v)),
  });

  // Small black pelvic fins under the chest.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.33, side * 2.75);
    leafFin(ctx, {
      root: ctx.surface(.33, side * 2.75, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .16, -.28, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .12, half: (t) => .03 * Math.min(1, (t + .18) / .4) * (1 - t) ** .9,
      thickness: .007, stations: 6, chordPoints: 5, side,
      color: () => BLACK,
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

  // A short tail fan, black with a white rim.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .1, high: axis + .1,
    le: [[axis - .1, .93], [axis - .085, .89], [axis - .065, .85], [axis - .04, .815], [axis - .015, .795], [axis + .015, .795], [axis + .04, .815], [axis + .065, .85], [axis + .085, .89], [axis + .1, .93]],
    te: [[axis - .1, .93], [axis - .08, .935], [axis - .05, .93], [axis, .92], [axis + .05, .93], [axis + .08, .935], [axis + .1, .93]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (_p, _v, u) => mix(BLACK, WHITE, smoothstep(.85, .95, u)),
  });

  // Eyes: a golden iris and a black pupil; a small mouth with pale lips at the tip of the snout.
  ctx.eyes({ s: .175, theta: 1.05, radius: .024, color: EYE, sink: .4, glint: false });
  ctx.eyes({ s: .173, theta: 1.04, radius: .012, color: PUPIL, sink: -.3 });
  // A small mouth at the end of the tube.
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
