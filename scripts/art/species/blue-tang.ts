/**
 * Blue tang, the palette surgeonfish (Paracanthurus hepatus): an oval, compressed reef fish with a pointed snout, a long,
 * low dorsal and anal fin running round to the tail stock, and a truncate tail with pointed corners. Royal blue, a little
 * paler below; the black "palette" runs from the eye back along the upper flank to the tail stock and its lower arm loops
 * round an oval blue patch behind the head; a yellow wedge runs from the tail stock into the yellow tail, which is edged
 * black above and below; the dorsal and anal fins are blue rimmed with black; the pectorals yellow.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: royal blue, a little paler below; the black palette; a yellow wedge on the tail stock.
const BLUE = hex('#2c50f0'), BELLY = hex('#5578f4'), BLACK = hex('#0b0f22'), YELLOW = hex('#ffd51f');
// Fins.
const FIN_BLUE = hex('#4660f2'), PELVIC = hex('#3a58e6');
const EYE = hex('#0e1018'), PUPIL = hex('#020306'), MOUTH = hex('#0a0f1c'), LIP = hex('#3a62e0');

const rig = SWIM_RIGS['blue-tang'] as SharkRig;

/** The palette's upper and lower edges (angles round the body) along it: from the eye back along the upper flank, rising
 * off the top toward the tail stock. Its lower arm loops round an oval blue patch behind the head. */
const up = (s: number) => .45 + .4 * (1 - smoothstep(.1, .24, s)) - .5 * smoothstep(.62, .76, s);
const low = (s: number) => 1.72 - .5 * (1 - smoothstep(.1, .3, s)) - .06 * smoothstep(.6, .75, s);
const OVAL = { s: .395, halfLength: .125, theta: 1.1, halfHeight: .3 };
/** How far the vertex colours' soft edges sit inside the palette; ribbons laid over them draw its crisp edges. */
const INSET = .12;

const skin = (s: number, theta: number, _p: Vector3): RGB => {
  const color = mix(BLUE, BELLY, smoothstep(1.9, 2.8, theta));
  const band = smoothstep(.095, .115, s) * smoothstep(up(s) + .02, up(s) + INSET - .02, theta) * (1 - smoothstep(low(s) - INSET + .02, low(s) - .02, theta));
  const oval = ((s - OVAL.s) / OVAL.halfLength) ** 2 + ((theta - OVAL.theta) / OVAL.halfHeight) ** 2;
  const black = band * smoothstep(.5, .8, oval);
  // The yellow wedge widening from the tail stock into the tail.
  const wedge = smoothstep(.71, .73, s) * (1 - smoothstep(-.03, .03, Math.abs(theta - 1.62) - 3.5 * (s - .71)));
  return mix(mix(color, BLACK, black), YELLOW, wedge);
};

export const BLUE_TANG: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .03,
  // An oval, a little over half as deep as long: a short, rounded snout, the back and belly arching evenly into a
  // narrow tail stock.
  width: [[0, .014], [.03, .032], [.08, .044], [.16, .052], [.28, .056], [.4, .054], [.52, .047], [.62, .038], [.71, .027], [.79, .018]],
  top: [[0, .045], [.03, .1], [.08, .155], [.16, .203], [.28, .23], [.4, .233], [.52, .218], [.62, .18], [.71, .11], [.79, .042]],
  bottom: [[0, .04], [.03, .088], [.08, .138], [.16, .186], [.28, .213], [.4, .216], [.52, .198], [.62, .162], [.71, .098], [.79, .04]],
  center: [[0, -.025], [.08, -.008], [.2, -.002], [.4, .002], [.79, .002]],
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

export function buildBlueTang() {
  const ctx = sharkContext(BLUE_TANG);
  const { mesh, bones } = ctx;
  ctx.body();

  /** A fin's colour: blue, rimmed with black along its free edge (u runs from the free edge across the section). */
  const finRim = (u: number) => mix(BLACK, FIN_BLUE, smoothstep(.06, .16, u));

  // Dorsal: long and low, from the nape round to the tail stock (on `Dorsal`). Pairs of [axial position, height]
  // from the buried base to the tip.
  sailFin(ctx, {
    front: [[.15, .19], [.19, .235], [.25, .262], [.33, .28], [.41, .288], [.49, .284], [.56, .27], [.62, .248], [.67, .222], [.71, .192], [.74, .166], [.76, .148]],
    back: [[.69, .095], [.695, .105], [.7, .114], [.706, .122], [.712, .128], [.719, .134], [.726, .138], [.733, .142], [.74, .144], [.748, .146], [.755, .147], [.76, .148]],
    thickness: .01, stations: 13, chordPoints: 9, bone: 'Dorsal',
    color: (_p, _v, u) => finRim(u),
  });
  // Anal fin: the same along the belly, from behind the vent to the tail stock.
  sailFin(ctx, {
    ventral: true,
    front: [[.36, -.195], [.4, -.232], [.45, -.256], [.5, -.27], [.55, -.273], [.6, -.265], [.64, -.248], [.675, -.225], [.705, -.198], [.73, -.174], [.75, -.156], [.762, -.144]],
    back: [[.69, -.085], [.695, -.095], [.7, -.104], [.706, -.112], [.712, -.118], [.718, -.124], [.725, -.129], [.732, -.134], [.74, -.138], [.748, -.141], [.756, -.143], [.762, -.144]],
    thickness: .01, stations: 11, chordPoints: 9,
    color: (_p, _v, u) => finRim(u),
  });

  // Small blue pelvic fins under the chest.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.33, side * 2.75);
    leafFin(ctx, {
      root: ctx.surface(.33, side * 2.75, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .16, -.28, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .1, half: (t) => .026 * Math.min(1, (t + .18) / .4) * (1 - t) ** .9,
      thickness: .007, stations: 6, chordPoints: 5, side,
      color: () => PELVIC,
    });
  }

  // Yellow pectorals, blue at the base.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .19, theta = side * 1.75;
    const root = ctx.surface(s, theta, 0);
    const yaw = .66;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(0, 1, 0),
      length: .13, half: (t) => .03 * Math.sqrt(Math.max(0, 1 - ((t - .36) / (t > .36 ? .64 : .43)) ** 2)),
      thickness: .007, stations: 7, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t) => mix(BLUE, YELLOW, smoothstep(.12, .3, t)),
    });
    pectorals.push(root);
  }

  // A truncate tail with pointed corners: yellow, edged black above and below.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .13, high: axis + .13,
    le: [[axis - .13, .99], [axis - .11, .945], [axis - .09, .905], [axis - .07, .865], [axis - .05, .825], [axis - .03, .795], [axis + .03, .795], [axis + .05, .825], [axis + .07, .865], [axis + .09, .905], [axis + .11, .945], [axis + .13, .99]],
    te: [[axis - .13, .99], [axis - .1, .983], [axis - .065, .977], [axis - .03, .974], [axis, .973], [axis + .03, .974], [axis + .065, .977], [axis + .1, .983], [axis + .13, .99]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (p, _v, u) => {
      const edge = .04 + .09 * u, dy = Math.abs(p.y - axis);
      return mix(YELLOW, BLACK, smoothstep(edge - .026, edge - .012, dy));
    },
  });

  // Eyes: dark, at the front of the palette; a small mouth at the tip of the snout.
  ctx.eyes({ s: .11, theta: 1, radius: .026, color: EYE, sink: .3, glint: false });
  ctx.eyes({ s: .108, theta: .99, radius: .012, color: PUPIL, sink: -.4 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 4 }, (_, i) => [.004 + .022 * i / 3, side * (1.68 + .12 * i / 3)] as const);
    ctx.ribbon(line, (t) => .0072 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0042 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
  }

  // Crisp edges for the palette, over the vertex colours' soft ones: black ribbons along its upper and lower edges, and
  // the blue oval as a ribbon whose width follows a rounded ellipse.
  /** Half the distance over the body between two angles round it at axial position s. */
  const across = (s: number, a: number, b: number) => ctx.surface(s, a, 0).distanceTo(ctx.surface(s, b, 0)) / 2;
  for (const side of [1, -1]) {
    const edge = (from: number, to: number, at: (s: number) => number) => {
      const line = Array.from({ length: 33 }, (_, i) => { const s = from + (to - from) * i / 32; return [s, side * at(s)] as const; });
      ctx.ribbon(line, (t) => across(from + (to - from) * t, at(from + (to - from) * t) - INSET / 2 - .025, at(from + (to - from) * t) + INSET / 2 + .025) * Math.min(1, t * 14, (1 - t) * 30), BLACK, .0016);
    };
    edge(.11, .66, (s) => up(s) + INSET / 2 + .025);
    edge(.11, .72, (s) => low(s) - INSET / 2 - .025);
    const from = OVAL.s - OVAL.halfLength, to = OVAL.s + OVAL.halfLength;
    const oval = Array.from({ length: 29 }, (_, i) => [from + (to - from) * i / 28, side * OVAL.theta] as const);
    ctx.ribbon(oval, (t) => {
      const s = from + (to - from) * t, d = OVAL.halfHeight * Math.max(0, 1 - Math.abs(2 * t - 1) ** 2.6) ** (1 / 2.6);
      return across(s, OVAL.theta - d, OVAL.theta + d);
    }, BLUE, .0024);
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
