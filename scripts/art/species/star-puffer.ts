/**
 * Starry pufferfish (Arothron stellatus), drawn as the adult, the biggest of the puffers: a long, heavy body with a
 * broad, blunt, dog-like face; a small eye ringed gold; a pale beak of fused teeth; rounded dorsal and anal fins far
 * back, opposite each other; a rounded tail fan; no pelvic fins. Pale grey-beige, pinker below, densely covered all
 * over (fins too) with small black spots, and a big black blotch round the base of each pectoral fin.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, smoothstep, type RGB } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: pale grey-beige, pinker below; small black spots; a black blotch round each pectoral's base.
// (The back is darker than the skin between the spots really is: it stands for their dense cover, which is more than
// the triangle budget can draw.)
const BACK = hex('#9d958b'), BELLY = hex('#ece0da'), SPOT = hex('#151412');
// Fins: pale grey-beige.
const FIN = hex('#aea59a'), TAIL = hex('#a39a90'), TAIL_RIM = hex('#6e665e');
const EYE = hex('#2a2620'), EYE_RIM = hex('#c9a046'), PUPIL = hex('#020306'), MOUTH = hex('#2a2620'), LIP = hex('#f2eee6');

const rig = SWIM_RIGS['star-puffer'] as SharkRig;

const skin = (s: number, theta: number, _p: Vector3): RGB => {
  // Fleshy pale lips round the mouth at the tip of the snout.
  const lips = (1 - smoothstep(.02, .045, s)) * (1 - smoothstep(.3, .55, Math.abs(theta - 1.72)));
  return mix(mix(BACK, BELLY, smoothstep(1.55, 2.25, theta)), LIP, lips);
};

export const STAR_PUFFER: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .03,
  // A long, heavy body with a broad, blunt face, tapering gently to a long tail stock.
  width: [[0, .045], [.03, .08], [.08, .124], [.16, .142], [.26, .146], [.36, .14], [.46, .126], [.55, .102], [.62, .078], [.68, .058], [.74, .044], [.79, .036]],
  top: [[0, .04], [.03, .074], [.08, .114], [.16, .138], [.26, .148], [.36, .146], [.46, .134], [.55, .114], [.62, .092], [.68, .07], [.74, .054], [.79, .046]],
  bottom: [[0, .036], [.03, .07], [.08, .114], [.16, .144], [.26, .155], [.36, .15], [.46, .134], [.55, .11], [.62, .086], [.68, .065], [.74, .05], [.79, .044]],
  center: [[0, -.01], [.2, 0], [.79, 0]],
  squareTop: [[0, 2], [.79, 2]],
  squareBottom: [[0, 2], [.79, 2]],
  rings: 32, columnsAbove: 10, columnsBelow: 8,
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

export function buildStarPuffer() {
  const ctx = sharkContext(STAR_PUFFER);
  const { mesh, bones } = ctx;
  ctx.body();

  // One rounded dorsal fin far back (on `Dorsal`), and the anal fin opposite it. Pairs of [axial
  // position, height] from the buried base to the tip.
  sailFin(ctx, {
    front: [[.52, .118], [.533, .14], [.547, .157], [.562, .168], [.577, .173], [.592, .172], [.606, .166], [.618, .155], [.628, .141], [.636, .127], [.641, .115], [.644, .107]],
    back: [[.6, .088], [.605, .091], [.61, .094], [.615, .097], [.62, .099], [.624, .101], [.628, .103], [.632, .104], [.636, .105], [.639, .106], [.642, .107], [.644, .107]],
    thickness: .008, stations: 9, chordPoints: 7, bone: 'Dorsal',
    color: (_p, v) => mix(BACK, FIN, smoothstep(.1, .5, v)),
  });
  sailFin(ctx, {
    ventral: true,
    front: [[.52, -.112], [.533, -.136], [.547, -.153], [.562, -.164], [.577, -.169], [.592, -.168], [.606, -.162], [.618, -.151], [.628, -.137], [.636, -.123], [.641, -.111], [.644, -.103]],
    back: [[.6, -.082], [.605, -.085], [.61, -.088], [.615, -.091], [.62, -.093], [.624, -.095], [.628, -.097], [.632, -.098], [.636, -.099], [.639, -.1], [.642, -.101], [.644, -.103]],
    thickness: .008, stations: 9, chordPoints: 7,
    color: (_p, v) => mix(BELLY, FIN, smoothstep(.1, .5, v)),
  });

  // Rounded pectorals behind the head, black at the base (puffers have no pelvic fins).
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .33, theta = side * 1.6;
    const root = ctx.surface(s, theta, 0);
    const yaw = .66;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(0, 1, 0),
      length: .1, half: (t) => .05 * Math.sqrt(Math.max(0, 1 - ((t - .62) / (t > .62 ? .38 : .7)) ** 2)),
      thickness: .007, stations: 7, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t) => mix(SPOT, FIN, smoothstep(.12, .3, t)),
    });
    pectorals.push(root);
  }

  // A rounded tail fan, tan, dusky at the rim.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .11, high: axis + .11,
    le: [[axis - .11, .91], [axis - .09, .86], [axis - .07, .825], [axis - .045, .795], [axis - .02, .776], [axis + .02, .776], [axis + .045, .795], [axis + .07, .825], [axis + .09, .86], [axis + .11, .91]],
    te: [[axis - .11, .91], [axis - .09, .955], [axis - .06, .98], [axis - .03, .992], [axis, .996], [axis + .03, .992], [axis + .06, .98], [axis + .09, .955], [axis + .11, .91]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (_p, _v, u) => mix(TAIL, TAIL_RIM, .6 * smoothstep(.8, 1, u)),
  });

  // Big eyes set high, a golden rim round a dark iris; a small pursed mouth low on the blunt snout.
  ctx.eyes({ s: .17, theta: .9, radius: .032, color: EYE_RIM, sink: .25, glint: false });
  ctx.eyes({ s: .17, theta: .9, radius: .027, color: EYE, sink: 0, glint: false });
  ctx.eyes({ s: .168, theta: .9, radius: .017, color: PUPIL, sink: -.5 });
  for (const side of [1, -1]) {
    // A pale beak of fused teeth at the front of the snout.
    const line = Array.from({ length: 6 }, (_, i) => [.001 + .036 * i / 5, side * (1.7 - .1 * (i / 5) ** 2)] as const);
    ctx.ribbon(line, (t) => .02 * (.45 + .55 * Math.cos(Math.PI * t / 2)), LIP, .0012);
    ctx.ribbon(line, (t) => .0035 * (.4 + .6 * Math.cos(Math.PI * t / 2)), MOUTH, .002);
  }

  // A big black blotch round the base of each pectoral fin, then small black spots densely all over, scattered evenly
  // but irregularly (a low-discrepancy sequence), smaller on the tail stock, clear of the eyes; spaced by distance
  // round the section.
  for (const side of [1, -1]) ctx.spot(.335, side * 1.6, .034, SPOT, 1.4, .0018);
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
    for (let k = 0; k < 280; k++) {
      const n = k + (side > 0 ? 0 : 140);
      const s = .04 + .7 * ((.5 + .7548776662 * n) % 1), theta = angleAt(.02 + .96 * ((.5 + .5698402910 * n) % 1));
      if (Math.hypot((s - .17) / .05, (theta - .9) / .3) < 1 || Math.hypot((s - .335) / .05, (theta - 1.6) / .3) < 1) continue;
      if (s < .06 && Math.abs(theta - 1.7) < .3) continue;
      const r = (.0042 + .002 * (.5 + .5 * noise(n * 4.7, 1))) * (1 - .3 * smoothstep(.6, .74, s));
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
