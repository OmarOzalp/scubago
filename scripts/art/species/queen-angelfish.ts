/**
 * Queen angelfish (Holacanthus ciliaris): the Caribbean's most brilliant reef angel, the king angelfish's cousin and
 * built the same way: an almost disc-shaped, very compressed body, a short snout with a small mouth, a strong spine at
 * the gill cover's lower corner, dorsal and anal fins drawn out into long pointed streamers that trail past the tail, a
 * rounded-square tail fan, rounded pectoral paddles and long pelvics. Its scales are blue-green, each rimmed with gold,
 * so the flank reads olive-gold over blue; the face is golden with a blue muzzle; on the forehead sits the "crown", a
 * dark spot speckled and ringed with electric blue; the dorsal and anal fins are blue edged in electric blue with
 * golden streamers, the tail, pectorals and pelvics bright yellow, a dark blue spot at the pectoral's base.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, smoothstep, TAU, type RGB, type Skin } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: blue-green scales rimmed with gold (olive-gold over blue), greener on the back, yellower low and forward.
const BACK = hex('#38a89a'), FLANK = hex('#a8c83c'), BELLY = hex('#f2d22a'), FACE = hex('#c8cf3c'), MUZZLE = hex('#3f78d0');
const SCALE = hex('#d6b23a'), CROWN = hex('#122c5e'), ELECTRIC = hex('#3fb6ff');
const GILL_EDGE = hex('#3f9ee8');
// Fins.
const FIN_BLUE = hex('#3c7fa6'), STREAMER = hex('#ffc229');
const TAIL_ORANGE = hex('#ffc400'), TAIL_YELLOW = hex('#ffd92a');
const PECTORAL_YELLOW = hex('#ffd31f'), PECTORAL_SPOT = hex('#15306a');
const PELVIC = hex('#ffcf26'), PELVIC_TIP = hex('#f0a51a');
const EYE = hex('#f0a020'), PUPIL = hex('#05070c'), MOUTH = hex('#0a0f1c'), LIP = hex('#5f93d0');

const rig = SWIM_RIGS['queen-angelfish'] as SharkRig;

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Blue-green on the back, olive-gold down the flank, yellow low and toward the tail; the face golden, the
  // muzzle blue; a fine net of gold scale rims over it all.
  const t = theta + .06 * noise(p.z * 36 + p.y * 20, 3);
  let color = mix(mix(BACK, FLANK, smoothstep(.25, 1.6, t)), BELLY, smoothstep(2, 2.9, t));
  color = mix(color, BELLY, .45 * smoothstep(.55, .78, s));
  color = mix(color, FACE, .85 * (1 - smoothstep(.13, .24, s)));
  color = mix(color, MUZZLE, .8 * (1 - smoothstep(.03, .07, s)) * smoothstep(1.2, 1.8, t));
  return mix(color, SCALE, .3 * smoothstep(.1, .8, noise(p.z * 90 + p.y * 70, 6)) * smoothstep(.2, .3, s));
};

export const QUEEN_ANGELFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .79, frontDome: .032,
  // A disc: the forehead rises steeply from the snout, the back and belly arch to a peak a third of the
  // way along, and both curve round into a narrow tail stock; only a few centimetres thick.
  width: [[0, .014], [.03, .034], [.08, .048], [.16, .056], [.28, .06], [.4, .058], [.52, .05], [.62, .04], [.71, .03], [.79, .02]],
  top: [[0, .05], [.03, .115], [.08, .185], [.16, .245], [.28, .282], [.4, .285], [.52, .262], [.62, .21], [.71, .118], [.79, .04]],
  bottom: [[0, .04], [.03, .09], [.08, .15], [.16, .215], [.28, .262], [.4, .272], [.52, .25], [.62, .2], [.71, .108], [.79, .04]],
  center: [[0, -.035], [.08, -.012], [.2, -.004], [.4, .002], [.79, .002]],
  squareTop: [[0, 2], [.79, 2]],
  squareBottom: [[0, 2], [.79, 2]],
  rings: 32, columnsAbove: 6, columnsBelow: 5,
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

/** A small curved thorn rising from the body: the preopercular spine. */
function thorn(ctx: SharkContext, from: Vector3, to: Vector3, bow: Vector3, radius: number, color: RGB, weights: Skin) {
  const { mesh } = ctx;
  const axis = to.clone().sub(from), w = axis.clone().normalize();
  const u = new Vector3(0, 1, 0).cross(w).normalize(), v = w.clone().cross(u);
  const sides = 5, segments = 3;
  mesh.begin();
  const rings: number[][] = [];
  for (let j = 0; j < segments; j++) {
    const t = j / segments;
    const c = from.clone().addScaledVector(axis, t).addScaledVector(bow, t * t);
    const r = radius * (1 - t) ** .8;
    rings.push(Array.from({ length: sides }, (_, i) => {
      const a = TAU * i / sides;
      return mesh.vertex(c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r), color, weights);
    }));
  }
  for (let j = 0; j < segments - 1; j++) {
    for (let i = 0; i < sides; i++) mesh.quad(rings[j][i], rings[j][(i + 1) % sides], rings[j + 1][(i + 1) % sides], rings[j + 1][i]);
  }
  const tip = mesh.vertex(to.clone().add(bow), color, weights);
  const base = mesh.vertex(from, color, weights);
  for (let i = 0; i < sides; i++) {
    mesh.tri(tip, rings[segments - 1][i], rings[segments - 1][(i + 1) % sides]);
    mesh.tri(base, rings[0][(i + 1) % sides], rings[0][i]);
  }
  mesh.end();
}

export function buildQueenAngelfish() {
  const ctx = sharkContext(QUEEN_ANGELFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** A fin's colour: blue, golden toward the body, a thin electric-blue margin along its free edges (u runs across the section). */
  const finBlue = (v: number, u: number) => {
    const margin = 1 - smoothstep(0, .07, Math.min(u, 1 - u));
    return mix(mix(mix(FLANK, BACK, smoothstep(0, .4, v)), FIN_BLUE, .35 * smoothstep(.4, .8, v)), ELECTRIC, margin);
  };

  // Dorsal: low spines from the nape, rising to the soft part, whose rear is drawn out into a pointed
  // streamer that trails over the tail (on `Dorsal`). Pairs of [axial position, height] from the buried
  // base to the tip: the free front edge, and the trailing edge sweeping back and up to meet it.
  sailFin(ctx, {
    front: [[.15, .226], [.185, .275], [.235, .318], [.3, .352], [.38, .372], [.46, .374], [.54, .358], [.62, .328], [.71, .292], [.805, .258], [.9, .238], [.995, .226]],
    back: [[.735, .035], [.745, .06], [.755, .085], [.765, .11], [.78, .14], [.8, .168], [.825, .19], [.855, .205], [.89, .216], [.925, .222], [.96, .225], [.995, .226]],
    thickness: .012, stations: 15, chordPoints: 9, bone: 'Dorsal',
    color: (_p, v, u) => mix(finBlue(v, u), STREAMER, smoothstep(.64, .82, v)),
  });
  // Anal fin: the same, mirrored on the belly, a touch smaller.
  sailFin(ctx, {
    ventral: true,
    front: [[.47, -.232], [.505, -.268], [.55, -.295], [.61, -.315], [.68, -.322], [.75, -.312], [.82, -.292], [.89, -.272], [.94, -.257], [.975, -.248], [.99, -.244], [.995, -.242]],
    back: [[.735, -.03], [.745, -.055], [.755, -.08], [.765, -.105], [.78, -.133], [.8, -.16], [.83, -.183], [.86, -.2], [.9, -.215], [.94, -.228], [.97, -.236], [.995, -.242]],
    thickness: .012, stations: 13, chordPoints: 9,
    color: (_p, v, u) => finBlue(v, u),
  });

  // Long, pointed yellow pelvic fins hanging back from under the chest.
  for (const side of [1, -1]) {
    const normal = ctx.normal(.33, side * 2.75);
    leafFin(ctx, {
      root: ctx.surface(.33, side * 2.75, 0).addScaledVector(normal, -.01),
      axis: new Vector3(side * .16, -.28, -.95).normalize(), up: new Vector3(side * .1, .95, -.3).normalize(),
      length: .2, half: (t) => .036 * Math.min(1, (t + .18) / .4) * (1 - t) ** .9,
      thickness: .007, stations: 6, chordPoints: 5, side,
      color: (t) => mix(PELVIC, PELVIC_TIP, .5 * smoothstep(.7, 1, t)),
    });
  }

  // Rounded pectoral paddles, bright yellow, a dark blue spot at the base.
  const pectorals: Vector3[] = [];
  for (const side of [1, -1]) {
    const s = .205, theta = side * 1.72;
    const root = ctx.surface(s, theta, 0);
    const yaw = .66;
    leafFin(ctx, {
      root: root.clone().addScaledVector(ctx.normal(s, theta), -.01),
      axis: new Vector3(side * Math.sin(yaw), -.05, -Math.cos(yaw)).normalize(), up: new Vector3(0, 1, 0),
      length: .15, half: (t) => .062 * Math.sqrt(Math.max(0, 1 - ((t - .36) / (t > .36 ? .64 : .43)) ** 2)),
      thickness: .007, stations: 7, chordPoints: 7, bone: side > 0 ? 'PectoralL' : 'PectoralR', side,
      color: (t) => mix(PECTORAL_SPOT, PECTORAL_YELLOW, smoothstep(.1, .2, t)),
    });
    pectorals.push(root);
  }

  // A rounded-square tail fan, all bright yellow.
  const axis = ctx.center(rig.joints[4]);
  const tail = ctx.caudalFin({
    low: axis - .138, high: axis + .138,
    le: [[axis - .138, .965], [axis - .122, .93], [axis - .1, .87], [axis - .072, .82], [axis - .044, .795], [axis - .016, .783], [axis + .016, .783], [axis + .044, .795], [axis + .072, .82], [axis + .1, .87], [axis + .122, .93], [axis + .138, .965]],
    te: [[axis - .138, .965], [axis - .127, .985], [axis - .1, .998], [axis - .055, 1], [axis, .992], [axis + .055, 1], [axis + .1, .998], [axis + .127, .985], [axis + .138, .965]],
    thickness: (y) => .004 + .012 * Math.max(0, 1 - Math.abs(y - axis) / .11) ** 1.2,
    upperPivot: .04, lowerPivot: .04, stations: 20,
    color: (_p, _v, u) => mix(TAIL_ORANGE, TAIL_YELLOW, smoothstep(.1, .85, u)),
  });

  // Eyes: a golden iris and a black pupil; a small mouth with pale lips at the tip of the snout.
  ctx.eyes({ s: .1, theta: 1.3, radius: .038, color: ELECTRIC, sink: .5, glint: false });
  ctx.eyes({ s: .1, theta: 1.3, radius: .027, color: EYE, sink: .2, glint: false });
  ctx.eyes({ s: .097, theta: 1.28, radius: .0125, color: PUPIL, sink: -.3 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 5 }, (_, i) => [.006 + .034 * i / 4, side * (1.72 + .16 * i / 4)] as const);
    ctx.ribbon(line, (t) => .0072 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0042 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
  }

  // A thin blue line along the gill cover's edge.
  const edge = Array.from({ length: 41 }, (_, i) => {
    const theta = -2.25 + 4.5 * i / 40;
    return [.2 + .02 * Math.exp(-(((Math.abs(theta) - 1.5) / .85) ** 2)), theta] as const;
  });
  ctx.ribbon(edge, (t) => .0042 * Math.sqrt(clamp(1 - (2 * t - 1) ** 8)), GILL_EDGE, .002);

  // A dark blue spot ringed with electric blue at each pectoral's base.
  for (const side of [1, -1]) {
    ctx.spot(.2, side * 1.72, .024, ELECTRIC, 1, .0016);
    ctx.spot(.2, side * 1.72, .017, PECTORAL_SPOT, 1, .0026);
  }
  // The crown on the forehead: a dark blue spot, ringed with electric blue and speckled with it.
  ctx.spot(.16, 0, .036, ELECTRIC, 1, .0016);
  ctx.spot(.16, 0, .028, CROWN, 1, .0026);
  for (let i = 0; i < 7; i++) {
    const a = TAU * i / 7;
    ctx.spot(.16 + .013 * Math.cos(a), .1 * Math.sin(a), .0032, ELECTRIC, 1, .0034);
  }

  // The strong spine at the lower corner of the gill cover, pointing back and down.
  for (const side of [1, -1]) {
    const theta = side * 2.1;
    const from = ctx.surface(.17, theta, -.004);
    thorn(ctx, from, from.clone().add(new Vector3(side * .014, -.036, -.04)), new Vector3(side * .005, -.008, -.008), .009, ELECTRIC, ctx.skin(.17));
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
