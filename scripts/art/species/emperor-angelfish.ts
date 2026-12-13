/**
 * Emperor angelfish (Pomacanthus imperator): the Indo-Pacific's showpiece angelfish, built like the king angelfish
 * but a little longer and with its dorsal and anal fins rounded behind rather than drawn into streamers: an almost
 * disc-shaped, very compressed body, a short snout with a small mouth, a strong spine at the gill cover's lower
 * corner, a rounded-square tail fan. Deep blue, ruled from head to tail with many thin yellow stripes; a black mask
 * across the eye edged in electric blue; a broad black band behind the gill cover, from the nape down over the
 * pectoral's base, edged in blue; a pale blue-white snout; a yellow-orange tail; a dark blue anal fin.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { blendSkins, clamp, fin, hex, mix, noise, smoothstep, TAU, type RGB, type Skin } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

// Body: a deep royal blue ruled with thin yellow stripes; a black mask and band, edged in electric blue; a pale snout.
const BACK = hex('#1f3f9a'), FLANK = hex('#2a4cae'), BELLY = hex('#3a5bb8'), STRIPE = hex('#ffd23a');
const MASK = hex('#0b0f1e'), EDGE = hex('#5fc8ff'), SNOUT = hex('#c9dcf0'), BROW = hex('#a8b23a');
// Fins.
const FIN_DEEP = hex('#14287a'), FIN_BLUE = hex('#2a4cae'), FIN_YELLOW = hex('#f2c63a'), TURQUOISE = hex('#8fdcff');
const TAIL_ORANGE = hex('#ffb414'), TAIL_YELLOW = hex('#ffd82a');
const PECTORAL = hex('#121a3a'), PECTORAL_RIM = hex('#f0c43a');
const PELVIC = hex('#1c2f80'), PELVIC_TIP = hex('#ffd23a');
const EYE = hex('#c7952c'), PUPIL = hex('#05070c'), MOUTH = hex('#0a0f1c'), LIP = hex('#9fc0e8');

const rig = SWIM_RIGS['emperor-angelfish'] as SharkRig;

const skin = (s: number, theta: number, p: Vector3): RGB => {
  // Royal blue, a little deeper on the back; the snout pale blue-white. (The stripes, mask and band are drawn on as ribbons.)
  const t = theta + .06 * noise(p.z * 36 + p.y * 20, 3);
  const color = mix(mix(BACK, FLANK, smoothstep(.25, 1.5, t)), BELLY, smoothstep(2, 2.95, t));
  // A yellow-green brow over the head and nape, and a pale face in front of the mask.
  const brow = mix(color, BROW, .9 * (1 - smoothstep(.17, .24, s)) * (1 - smoothstep(.55, .9, t)));
  return mix(brow, SNOUT, .92 * (1 - smoothstep(.06, .09, s)) * smoothstep(.5, .8, t));
};

export const EMPEROR_ANGELFISH: SharkDesign = {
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

export function buildEmperorAngelfish() {
  const ctx = sharkContext(EMPEROR_ANGELFISH);
  const { mesh, bones } = ctx;
  ctx.body();

  /** A fin's colour: dark blue, a thin turquoise margin along its free edges (u runs across the section). */
  const finBlue = (v: number, u: number) => {
    const margin = 1 - smoothstep(0, .035, Math.min(u, 1 - u));
    return mix(mix(FIN_DEEP, FIN_BLUE, smoothstep(0, .5, v)), TURQUOISE, margin);
  };

  // Dorsal: low spines from the nape, rising to the soft part, rounded off behind (on `Dorsal`); striped yellow and
  // blue like the body, with a pale blue margin. Pairs of [axial position, height] from the buried base to the tip.
  sailFin(ctx, {
    front: [[.15, .226], [.185, .275], [.235, .318], [.3, .352], [.38, .372], [.46, .376], [.54, .366], [.62, .345], [.69, .318], [.75, .288], [.8, .256], [.84, .225]],
    back: [[.735, .035], [.745, .06], [.755, .085], [.765, .11], [.775, .135], [.79, .16], [.805, .182], [.818, .2], [.828, .212], [.835, .219], [.839, .223], [.84, .225]],
    thickness: .012, stations: 13, chordPoints: 9, bone: 'Dorsal',
    color: (p, v, u) => mix(mix(FIN_BLUE, FIN_YELLOW, smoothstep(.5, .75, ctx.sOf(p.z)) * .9 + .1 * v), TURQUOISE, 1 - smoothstep(0, .05, Math.min(u, 1 - u))),
  });
  // Anal fin: rounded too, dark blue with a pale blue margin.
  sailFin(ctx, {
    ventral: true,
    front: [[.47, -.232], [.505, -.268], [.55, -.295], [.61, -.312], [.67, -.315], [.72, -.305], [.765, -.285], [.8, -.258], [.825, -.23], [.84, -.205], [.848, -.19], [.85, -.18]],
    back: [[.735, -.03], [.745, -.055], [.755, -.08], [.765, -.105], [.775, -.125], [.785, -.145], [.8, -.16], [.815, -.17], [.83, -.176], [.842, -.179], [.848, -.18], [.85, -.18]],
    thickness: .012, stations: 11, chordPoints: 9,
    color: (_p, v, u) => finBlue(v, u),
  });

  // Long, pointed dark blue pelvic fins, yellow at the leading edge's tip, hanging back from under the chest.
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

  // Rounded pectoral paddles in the black band, rimmed with gold.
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
      color: (t) => mix(PECTORAL, PECTORAL_RIM, smoothstep(.75, .98, t)),
    });
    pectorals.push(root);
  }

  // A rounded-square tail fan, yellow-orange, deeper at the base.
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
  ctx.eyes({ s: .1, theta: 1.3, radius: .031, color: EYE, sink: .4, glint: false });
  ctx.eyes({ s: .097, theta: 1.28, radius: .0125, color: PUPIL, sink: -.3 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 5 }, (_, i) => [.006 + .034 * i / 4, side * (1.72 + .16 * i / 4)] as const);
    ctx.ribbon(line, (t) => .0072 * (.5 + .5 * Math.sin(Math.PI * t)), LIP, .0008);
    ctx.ribbon(line, (t) => .0042 * (.5 + .5 * Math.sin(Math.PI * t)), MOUTH, .0016);
  }

  /** The angle round the body at axial position s of the flank point at height y. */
  const angle = (s: number, y: number) => {
    const c = ctx.center(s), up = y >= c;
    const f = clamp(Math.abs(y - c) / (up ? ctx.top(s) : ctx.bottom(s)), 0, 1);
    return Math.acos(up ? f : -f);
  };
  for (const side of [1, -1]) {
    // The black band behind the gill cover, from the nape down over the pectoral's base, edged in electric blue.
    const band = (offset: number) => Array.from({ length: 13 }, (_, i) => {
      const theta = .25 + 2.2 * i / 12;
      return [.205 + offset + .012 * Math.sin(theta), side * theta] as const;
    });
    ctx.ribbon(band(0), () => .028, MASK, .0024);
    ctx.ribbon(band(-.03), () => .004, EDGE, .0026);
    ctx.ribbon(band(.03), () => .004, EDGE, .0026);
    // The mask: a black bar from the forehead down through the eye, edged in electric blue.
    const mask = (offset: number) => Array.from({ length: 9 }, (_, i) => {
      const theta = .35 + 1.75 * i / 8;
      return [.1 + offset + .01 * (theta - 1.3), side * theta] as const;
    });
    ctx.ribbon(mask(0), () => .016, MASK, .0024);
    ctx.ribbon(mask(-.019), () => .0035, EDGE, .0026);
    ctx.ribbon(mask(.019), () => .0035, EDGE, .0026);
    // Thin, parallel yellow stripes from behind the band back over the flank, rising a little toward the tail,
    // each ending where it runs off the back or the belly.
    for (let k = 0; k < 26; k++) {
      const y0 = -.42 + .024 * k;
      const line: (readonly [number, number])[] = [];
      for (let i = 0; i <= 24; i++) {
        const s = .245 + .53 * i / 24, y = y0 + .34 * (s - .245);
        const c = ctx.center(s), reach = y >= c ? ctx.top(s) : ctx.bottom(s);
        if (Math.abs(y - c) > reach * .95) { if (line.length) break; continue; }
        line.push([s, side * angle(s, y)]);
      }
      if (line.length > 2) ctx.ribbon(line, (t) => .0038 * Math.min(1, t * 10, (1 - t) * 10), STRIPE, .0016);
    }
  }

  // The strong spine at the lower corner of the gill cover, pointing back and down.
  for (const side of [1, -1]) {
    const theta = side * 2.1;
    const from = ctx.surface(.17, theta, -.004);
    thorn(ctx, from, from.clone().add(new Vector3(side * .014, -.036, -.04)), new Vector3(side * .005, -.008, -.008), .009, EDGE, ctx.skin(.17));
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
