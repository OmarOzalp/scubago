/**
 * Clown triggerfish (Balistoides conspicillum): the reef's loudest-dressed triggerfish. A deep, diamond-oval,
 * compressed body, the belly deeper than the back; a big head with the eye set high and far back and a small mouth at
 * the tip of a longish snout; the first dorsal fin a tall black spine (the "trigger") that locks upright; the second
 * dorsal and the anal fin opposite each other far back; a fan of a tail on a short tail stock. Black, the lower half
 * covered in big white spots; an olive saddle reticulated with black over the upper back; bright orange lips and a pale
 * bar on the snout in front of the eye; the tail stock yellow, spotted black; the second dorsal and anal fins pale with
 * an orange line at their base; the tail banded black, pale and black.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: black; white spots below; an olive saddle and a yellow tail stock, both reticulated with black; orange lips.
const BLACK = hex('#16171a'), WHITE = hex('#f4f4ee'), SADDLE = hex('#c2ae3a'), STOCK = hex('#d6c054'), ORANGE = hex('#f29a18');
const BAR = hex('#dccb92');
// Fins.
const FIN = hex('#e9e2de'), FIN_RIM = hex('#d9b8b0'), TAIL_PALE = hex('#e2ead2');
const EYE = hex('#3c5c86'), PUPIL = hex('#020306'), MOUTH = hex('#3a1a08'), LIP = hex('#f29a18');

const rig = SWIM_RIGS['clown-triggerfish'] as SharkRig;

const skin = (s: number, theta: number, _p: Vector3): RGB => {
  // The saddle over the upper back between the eye and the second dorsal, and the yellow tail stock.
  const saddle = smoothstep(.2, .25, s) * (1 - smoothstep(.47, .53, s)) * (1 - smoothstep(.7, .95, theta));
  const stock = smoothstep(.66, .7, s);
  // (Their black dots are laid on top as spots.)
  const color = mix(mix(BLACK, SADDLE, saddle), STOCK, stock);
  // Bright orange lips round the mouth at the tip of the snout.
  return mix(color, ORANGE, 1 - smoothstep(.022, .034, s));
};

export const CLOWN_TRIGGERFISH: SharkDesign = {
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

export function buildClownTriggerfish() {
  const ctx = sharkContext(CLOWN_TRIGGERFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  // The trigger: a tall black spine leaning back from the top of the head.
  sailFin(ctx, {
    front: [[.255, .165], [.265, .2], [.275, .235], [.285, .265], [.295, .29], [.305, .31], [.315, .325], [.33, .335]],
    back: [[.35, .176], [.346, .2], [.343, .225], [.34, .25], [.338, .275], [.336, .298], [.334, .318], [.33, .335]],
    thickness: .01, stations: 8, chordPoints: 5,
    color: () => BLACK,
  });
  /** The soft fins' colour: pale, an orange line along the base, a pinkish rim (v runs from the base to the tip). */
  const softFin = (v: number, u: number) => mix(mix(ORANGE, FIN, smoothstep(.05, .12, v)), FIN_RIM, .6 * (1 - smoothstep(0, .12, u)));
  // The second dorsal, far back (on `Dorsal`), and the anal fin opposite it. Pairs of [axial position, height] from the
  // buried base to the tip.
  sailFin(ctx, {
    front: [[.52, .165], [.535, .2], [.55, .222], [.57, .232], [.6, .228], [.63, .214], [.66, .195], [.69, .17], [.715, .145], [.735, .122], [.75, .105], [.76, .095]],
    back: [[.725, .068], [.73, .073], [.735, .078], [.74, .082], [.745, .086], [.748, .088], [.751, .09], [.754, .092], [.756, .093], [.758, .094], [.759, .095], [.76, .095]],
    thickness: .009, stations: 12, chordPoints: 8, bone: 'Dorsal',
    color: (_p, v, u) => softFin(v, u),
  });
  sailFin(ctx, {
    ventral: true,
    front: [[.575, -.212], [.59, -.245], [.605, -.265], [.625, -.275], [.65, -.27], [.675, -.255], [.7, -.232], [.72, -.205], [.735, -.178], [.748, -.152], [.756, -.13], [.762, -.115]],
    back: [[.73, -.07], [.734, -.077], [.738, -.083], [.742, -.089], [.746, -.094], [.75, -.099], [.753, -.103], [.756, -.107], [.758, -.11], [.76, -.112], [.761, -.114], [.762, -.115]],
    thickness: .009, stations: 12, chordPoints: 8,
    color: (_p, v, u) => softFin(v, u),
  });

  // Small pale pectorals behind the gill slit.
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
      color: (t) => mix(BLACK, FIN, smoothstep(.06, .2, t)),
    });
    pectorals.push(root);
  }

  // A fan of a tail, the corners drawn out a little: black at the base, a broad pale band, a black margin.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .125, high: axis + .125,
    le: [[axis - .125, .935], [axis - .1, .87], [axis - .075, .83], [axis - .05, .806], [axis - .025, .79], [axis, .786], [axis + .025, .79], [axis + .05, .806], [axis + .075, .83], [axis + .1, .87], [axis + .125, .935]],
    te: [[axis - .125, .935], [axis - .118, .965], [axis - .09, .975], [axis - .05, .968], [axis, .964], [axis + .05, .968], [axis + .09, .975], [axis + .118, .965], [axis + .125, .935]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (_p, _v, u) => mix(BLACK, TAIL_PALE, smoothstep(.25, .38, u) * (1 - smoothstep(.72, .8, u))),
  });

  // Eyes set high and far back, a slate-blue iris; a small mouth in the orange lips.
  ctx.eyes({ s: .19, theta: .75, radius: .024, color: EYE, sink: .3, glint: false });
  ctx.eyes({ s: .188, theta: .74, radius: .011, color: PUPIL, sink: -.4 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 4 }, (_, i) => [.002 + .012 * i / 3, side * (1.55 + .1 * i / 3)] as const);
    ctx.ribbon(line, (t) => .0072 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0042 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
  }

  /** A ribbon laid along the body at angle theta, from s - halfLength to s + halfLength (world units), its half-width
   * following an ellipse: a smooth round spot. */
  const blot = (s: number, theta: number, halfLength: number, halfHeight: number, color: RGB, lift = .0018) => {
    const gs = ctx.surface(s + .002, theta, 0).distanceTo(ctx.surface(s - .002, theta, 0)) / .004, ds = halfLength / gs;
    const line = Array.from({ length: 9 }, (_, i) => [s - ds + 2 * ds * i / 8, theta] as const);
    ctx.ribbon(line, (t) => halfHeight * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) ** .8, color, lift);
  };
  /** The angle round the section at s that lies a distance d (world units) below its middle, or -1 past the keel. */
  const below = (s: number, d: number) => {
    let walked = 0, a = Math.PI / 2, at = ctx.surface(s, a, 0);
    while (walked < d) {
      if (a >= Math.PI - .03) return -1;
      const next = ctx.surface(s, a + .01, 0);
      walked += next.distanceTo(at); at = next; a += .01;
    }
    return a;
  };
  // The big white spots over the lower half, packed in staggered rows so that only a black net shows between them:
  // the top row starts behind the pectoral, the lower rows reach forward to the chin; all end at the tail stock, and
  // stay clear of the keel.
  const spots: [number, number, number][] = [];
  for (let row = 0; row < 6; row++) {
    const d = .03 + .07 * row, start = .38 - .07 * row, end = .68 - .02 * row;
    for (let s = start + (row % 2) * .044; s <= end; s += .088) {
      const theta = below(s, d), keel = below(s, d + .03);
      if (theta < 0 || keel < 0) continue;
      const taper = Math.min(1, .75 + 3 * Math.min(s - start, end - s));
      spots.push([s, theta, taper * (.92 + .16 * noise(row * 7.3 + s * 31, 2))]);
    }
  }
  for (const side of [1, -1]) {
    // A ribbon is flat across, so on the tight curve toward the keel it sinks in the middle and shows as a ring: there
    // the spots are fans round a centre on the skin instead.
    for (const [s, theta, size] of spots) {
      if (theta < 2.35) blot(s, side * theta, .042 * size, .033 * size, WHITE, .0035);
      else ctx.spot(s, side * theta, .034 * size, WHITE, 1.25, .0025);
    }
    // Black dots over the yellow saddle and the tail stock, scattered by a low-discrepancy sequence.
    for (let k = 0; k < 56; k++) {
      const n = k + (side > 0 ? 0 : 56), s = .22 + .3 * ((.5 + .7548776662 * n) % 1), theta = .12 + .7 * ((.5 + .5698402910 * n) % 1);
      if (theta < .95 - 2.2 * Math.max(0, .26 - s) && theta < .9 - 1.5 * Math.max(0, s - .46)) ctx.spot(s, side * theta, .0068, BLACK, 1, .0016);
    }
    for (let k = 0; k < 14; k++) {
      const n = k + (side > 0 ? 0 : 14), s = .69 + .06 * ((.5 + .7548776662 * n) % 1), theta = .25 + 2.6 * ((.5 + .5698402910 * n) % 1);
      ctx.spot(s, side * theta, .0042, BLACK, 1, .0014);
    }
    // The pale bar on the snout, in front of and below the eye.
    ctx.ribbon(Array.from({ length: 6 }, (_, i) => [.04 + .13 * i / 5, side * (1.2 - .3 * i / 5)] as const), (t) => .009 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 6)), BAR, .0016);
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
