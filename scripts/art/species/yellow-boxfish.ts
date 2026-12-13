/**
 * Yellow boxfish (Ostracion cubicus), drawn as the bright juvenile everyone knows: a little box of a fish, its body
 * sealed in a rigid carapace with a flat back, near-square sides and rounded edges, from which only the fins, the
 * mouth, the eyes and the tail stock move; a blunt snout with a small pursed mouth low at its tip; big eyes set high;
 * no pelvic fins; one small rounded dorsal and anal fin far back, opposite each other; small fluttering pectorals; a
 * rounded tail fan on a short, free tail stock. Bright yellow, peppered all over the carapace with black spots.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: bright yellow, a little paler below; black spots.
const YELLOW = hex('#ffd414'), BELLY = hex('#f6df5c'), SPOT = hex('#141410');
// Fins: yellow, a little translucent-looking (paler), the tail dusky at the rim.
const FIN = hex('#f4d75a'), TAIL = hex('#f6cc2c'), TAIL_RIM = hex('#b89a2c');
const EYE = hex('#2a2412'), EYE_RIM = hex('#e8b818'), PUPIL = hex('#020306'), MOUTH = hex('#3a2a10'), LIP = hex('#f0c040');

const rig = SWIM_RIGS['yellow-boxfish'] as SharkRig;

const skin = (_s: number, theta: number, _p: Vector3): RGB => mix(YELLOW, BELLY, smoothstep(2, 2.8, theta));

export const YELLOW_BOXFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .045,
  // The carapace: a box nearly as wide as deep with a blunt front, ending at .6 in a short, free, narrow tail stock.
  width: [[0, .08], [.03, .14], [.08, .18], [.16, .2], [.3, .208], [.44, .205], [.55, .185], [.62, .14], [.67, .08], [.72, .045], [.79, .034]],
  top: [[0, .09], [.03, .15], [.08, .2], [.16, .228], [.3, .238], [.44, .235], [.55, .215], [.62, .165], [.67, .1], [.72, .062], [.79, .046]],
  bottom: [[0, .088], [.03, .146], [.08, .194], [.16, .222], [.3, .232], [.44, .229], [.55, .208], [.62, .158], [.67, .095], [.72, .058], [.79, .044]],
  center: [[0, -.03], [.1, -.01], [.3, 0], [.79, 0]],
  // Squared-off sections over the carapace, round again on the tail stock.
  squareTop: [[0, 2.2], [.1, 3.2], [.52, 3.4], [.62, 2.6], [.68, 2], [.79, 2]],
  squareBottom: [[0, 2.2], [.1, 2.8], [.52, 2.9], [.62, 2.4], [.68, 2], [.79, 2]],
  rings: 48, columnsAbove: 10, columnsBelow: 8,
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

export function buildYellowBoxfish() {
  const ctx = sharkContext(YELLOW_BOXFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  // One small rounded dorsal fin far back on the carapace (on `Dorsal`), and the anal fin opposite it. Pairs of [axial
  // position, height] from the buried base to the tip.
  sailFin(ctx, {
    front: [[.56, .19], [.572, .215], [.585, .232], [.598, .242], [.612, .246], [.626, .243], [.638, .235], [.649, .222], [.657, .207], [.663, .192], [.667, .18], [.669, .172]],
    back: [[.63, .11], [.635, .12], [.64, .128], [.645, .136], [.65, .143], [.654, .149], [.658, .155], [.661, .16], [.664, .165], [.666, .168], [.668, .171], [.669, .172]],
    thickness: .008, stations: 9, chordPoints: 7, bone: 'Dorsal',
    color: (_p, v) => mix(YELLOW, FIN, smoothstep(.1, .5, v)),
  });
  sailFin(ctx, {
    ventral: true,
    front: [[.56, -.183], [.572, -.208], [.585, -.225], [.598, -.235], [.612, -.239], [.626, -.236], [.638, -.228], [.649, -.215], [.657, -.2], [.663, -.185], [.667, -.173], [.669, -.165]],
    back: [[.63, -.105], [.635, -.115], [.64, -.123], [.645, -.131], [.65, -.138], [.654, -.144], [.658, -.15], [.661, -.155], [.664, -.159], [.666, -.162], [.668, -.164], [.669, -.165]],
    thickness: .008, stations: 9, chordPoints: 7,
    color: (_p, v) => mix(BELLY, FIN, smoothstep(.1, .5, v)),
  });

  // Small, rounded, fluttering pectorals behind the eyes (boxfish have no pelvic fins).
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .25, theta = side * 1.62;
    const root = ctx.surface(s, theta, 0);
    const yaw = .66;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(0, 1, 0),
      length: .09, half: (t) => .036 * Math.sqrt(Math.max(0, 1 - ((t - .36) / (t > .36 ? .64 : .43)) ** 2)),
      thickness: .007, stations: 7, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t) => mix(YELLOW, FIN, smoothstep(.1, .4, t)),
    });
    pectorals.push(root);
  }

  // A rounded tail fan, yellow, dusky at the rim.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .11, high: axis + .11,
    le: [[axis - .11, .91], [axis - .09, .86], [axis - .07, .825], [axis - .045, .795], [axis - .02, .776], [axis + .02, .776], [axis + .045, .795], [axis + .07, .825], [axis + .09, .86], [axis + .11, .91]],
    te: [[axis - .11, .91], [axis - .09, .955], [axis - .06, .98], [axis - .03, .992], [axis, .996], [axis + .03, .992], [axis + .06, .98], [axis + .09, .955], [axis + .11, .91]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (_p, _v, u) => mix(TAIL, TAIL_RIM, .7 * smoothstep(.8, 1, u)),
  });

  // Big eyes set high, a golden rim round a dark iris; a small pursed mouth low on the blunt snout.
  ctx.eyes({ s: .13, theta: .82, radius: .034, color: EYE_RIM, sink: .1, glint: false });
  ctx.eyes({ s: .13, theta: .82, radius: .024, color: EYE, sink: -.15, glint: false });
  ctx.eyes({ s: .128, theta: .81, radius: .012, color: PUPIL, sink: -.8 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 4 }, (_, i) => [.002 + .014 * i / 3, side * (1.95 + .1 * i / 3)] as const);
    ctx.ribbon(line, (t) => .0072 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0042 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
  }

  // Black spots peppered over the carapace, scattered evenly but irregularly (a low-discrepancy sequence), of mixed
  // sizes, smaller toward the snout and the tail stock, clear of the eyes. On the squared sections even steps of angle
  // bunch up at the corners, so the spots are spaced by distance round the section instead.
  const around: [number, number][] = [[0, 0]];
  for (let i = 1; i <= 120; i++) {
    const a = Math.PI * i / 120;
    around.push([a, around[i - 1][1] + ctx.surface(.3, a, 0).distanceTo(ctx.surface(.3, Math.PI * (i - 1) / 120, 0))]);
  }
  const angleAt = (f: number) => {
    const target = f * around[around.length - 1][1], i = Math.max(1, around.findIndex(([, d]) => d >= target));
    const [a0, d0] = around[i - 1], [a1, d1] = around[i];
    return a0 + (a1 - a0) * (target - d0) / Math.max(1e-9, d1 - d0);
  };
  for (const side of [1, -1]) {
    for (let k = 0; k < 150; k++) {
      const n = k + (side > 0 ? 0 : 75);
      const s = .07 + .54 * ((.5 + .7548776662 * n) % 1), theta = angleAt(.03 + .94 * ((.5 + .5698402910 * n) % 1));
      if (Math.hypot((s - .13) / .06, (theta - .82) / .3) < 1) continue;
      const r = (.0075 + .005 * (.5 + .5 * noise(n * 4.7, 1))) * (1 - .3 * smoothstep(.48, .59, s)) * (1 - .3 * (1 - smoothstep(.06, .14, s)));
      ctx.spot(s, side * theta, r, SPOT, 1, .0016);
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
