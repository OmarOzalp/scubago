/**
 * Giant guitarfish (Glaucostegus typus): a ray built like a shark, the "shovelnose" of Indo-Pacific
 * sand and mud. A flat, wedge-shaped head, the front edges straight and meeting in a blunt, rounded point
 * about a fifth of the way along, the pectoral fins running on from it without a break to rounded corners
 * either side of the body; the small eyes on top near the snout, the spiracles just behind them, the mouth
 * and gill slits underneath. Behind the disc a stout, round, shark-like body with two tall dorsal fins of
 * nearly equal size set far back, and a tail with a long upper lobe and a small lower one. Sandy brown
 * to olive above, sprinkled with pale spots; white below.
 *
 * It follows the sawfish's body loft and shark rig (a ray swimming with a shark's tail) with a wedge
 * for the saw, and the pectorals shorter.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, noise, smoothstep, TAU, type RGB, type Skin } from './kit';
import { sharkContext, type SharkContext, type SharkDesign } from './shark';

const SPINE = hex('#6f6648'), BACK = hex('#a08a60'), FLANK = hex('#b5a073'), BELLY = hex('#f1ecdc');
const EDGE = hex('#c4b98f'), SPOT = hex('#e9e2c9');
const SAW = hex('#948761'), SAW_EDGE = hex('#b5a97f'), SAW_UNDER = hex('#e8e2cf');
const GILL = hex('#4f4833'), EYE = hex('#070806'), IRIS = hex('#4a3b1c'), MOUTH = hex('#5b5239'), JAW = hex('#d6cdaf'), SPIRACLE = hex('#4a432f');

const rig = SWIM_RIGS['giant-guitarfish'] as SharkRig;

/** The wedge head has no saw: the saw's tint only touches the very tip. */
const SAW_END = .02;

/** Where the dark back meets the cream underside: along the flat flank edge, a little lower on the rounder body. */
const boundary = (s: number) => 1.53 + .22 * smoothstep(.25, .62, s);

const skinColor = (s: number, theta: number, p: Vector3): RGB => {
  const saw = 1 - smoothstep(SAW_END - .012, SAW_END + .03, s);
  let upper = mix(mix(SPINE, BACK, smoothstep(.05, .7, theta)), FLANK, smoothstep(.5, 1.5, theta));
  // The saw is greyer, a little paler along the edges where the teeth are set.
  upper = mix(upper, SAW, saw);
  upper = mix(upper, SAW_EDGE, saw * .85 * smoothstep(.9, 1.45, theta));
  // A faint, irregular mottling keeps the hide from reading as flat plastic.
  upper = mix(upper, FLANK, .08 * noise(p.z * 58 + p.x * 46, 3));
  const under = mix(BELLY, SAW_UNDER, saw);
  return mix(upper, under, smoothstep(boundary(s) - .03, boundary(s) + .03, theta));
};

/** Section stations along the body: sparse along the straight saw, dense where the head flares. */
const STATIONS = [.0012, .005, .011, .02, .045, .08, .12, .16, .2, .24, .27, .3, .32, .34, .36, .38, .4, .42, .44, .47, .5, .53, .56, .6, .64, .68, .72, .76, .8];

export const GIANT_GUITARFISH: SharkDesign = {
  rig, nose: .4, bodyEnd: .8,
  // A long flat plank for the saw, then a flat triangular head that flares into the pectoral girdle,
  // then a stout, rounder body narrowing to the tail stock.
  width: [[0, 0], [.004, .014], [.02, .027], [.05, .045], [.1, .07], [.15, .094], [.2, .12], [.25, .144], [.3, .164], [.34, .172], [.38, .158], [.42, .12], [.46, .082], [.5, .062], [.55, .05], [.6, .042], [.66, .033], [.72, .0235], [.77, .0145], [.8, .0078]],
  top: [[0, 0], [.004, .003], [.05, .0055], [.1, .007], [.15, .0085], [.2, .0105], [.25, .0145], [.3, .0215], [.35, .028], [.4, .0345], [.45, .0405], [.5, .0445], [.55, .0455], [.6, .04], [.66, .033], [.72, .0252], [.77, .018], [.8, .0115]],
  bottom: [[0, 0], [.004, .0025], [.05, .0045], [.1, .0055], [.15, .0065], [.2, .0078], [.25, .0105], [.3, .0155], [.35, .02], [.4, .0262], [.45, .0315], [.5, .036], [.55, .0375], [.6, .0335], [.66, .0285], [.72, .0222], [.77, .016], [.8, .0088]],
  center: [[0, -.003], [.2, -.003], [.3, 0], [.5, .003], [.8, .007]],
  squareTop: [[0, 3.4], [.2, 3.6], [.3, 3.2], [.4, 2.7], [.5, 2.3], [.8, 2]],
  squareBottom: [[0, 3.6], [.2, 4], [.3, 3.4], [.4, 2.9], [.5, 2.4], [.8, 2]],
  rings: STATIONS.length, columnsAbove: 8, columnsBelow: 5,
  boundary, boundaryGap: .03,
  paint: skinColor,
};

/** The body loft on this species' own stations (the shared one spaces its rings for a shark's snout). */
function loft(ctx: SharkContext) {
  const { mesh, raw, skin, z, design } = ctx;
  const fold = (theta: number) => Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta)));
  const columns = (s: number) => {
    const b = design.boundary(s), gap = design.boundaryGap;
    const side: number[] = [];
    for (let i = 0; i <= design.columnsAbove; i++) side.push((b - gap) * i / design.columnsAbove);
    for (let i = 0; i <= design.columnsBelow; i++) side.push(b + gap + (Math.PI - b - gap) * i / design.columnsBelow);
    return [...side, ...side.slice(1, -1).reverse().map((t) => TAU - t)];
  };
  mesh.begin();
  const rows = STATIONS.map((s) => columns(s).map((theta) => {
    const p = raw(s, theta);
    return mesh.vertex(p, design.paint(s, fold(theta), p), skin(s));
  }));
  const m = rows[0].length;
  for (let j = 0; j < rows.length - 1; j++) {
    for (let k = 0; k < m; k++) mesh.quad(rows[j][k], rows[j][(k + 1) % m], rows[j + 1][(k + 1) % m], rows[j + 1][k]);
  }
  const tip = new Vector3(0, ctx.center(0), z(0));
  const c = mesh.vertex(tip, design.paint(0, 0, tip), skin(0));
  for (let k = 0; k < m; k++) mesh.tri(c, rows[0][(k + 1) % m], rows[0][k]);
  const last = rows[rows.length - 1];
  const endPoint = new Vector3(0, ctx.center(design.bodyEnd), z(design.bodyEnd) - .004);
  const e = mesh.vertex(endPoint, design.paint(design.bodyEnd, Math.PI / 2, endPoint), skin(design.bodyEnd));
  for (let k = 0; k < m; k++) mesh.tri(e, last[k], last[(k + 1) % m]);
  mesh.end();
}

/**
 * A fin outline from `at(t)`, the leading and trailing edge positions at t = height / full height
 * (the two meet at t = 1), sampled densely toward the tip so its rounding survives.
 */
function outline(height: number, at: (t: number) => readonly [number, number], sink = .012) {
  const ts = [0, .05, .12, .2, .3, .4, .5, .6, .7, .8, .88, .93, .96, .98, 1];
  const le = ts.map((t) => [t * height, at(t)[0]] as const), te = ts.map((t) => [t * height, at(t)[1]] as const);
  const below = (pts: typeof le) => (sink ? [[-sink, pts[0][1] - (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]) * sink] as const] : []);
  return { le: [...below(le), ...le], te: [...below(te), ...te] };
}

export function buildGiantGuitarfish() {
  const ctx = sharkContext(GIANT_GUITARFISH);
  const { mesh, bones } = ctx;
  loft(ctx);

  /** Fins are the back colour, a touch paler toward their free edges. */
  const finColor = (_p: Vector3, v: number, u: number) => mix(mix(BACK, FLANK, .25 + .35 * v + .25 * u), EDGE, .4 * smoothstep(.86, 1, u));

  // Two tall dorsals of nearly equal size, each a raked triangle with a concave rear edge.
  const dorsal = ctx.midlineFin({
    ...outline(.115, (t) => [.535 + .062 * t ** 1.2, .6 + .04 * (1 - t) ** 1.9 + .012 * Math.sqrt(1 - t) * t ** 8]),
    height: .115, thickness: .017, bone: 'Dorsal', stations: 12, color: finColor,
  });
  ctx.midlineFin({
    ...outline(.106, (t) => [.655 + .052 * t ** 1.2, .71 + .026 * (1 - t) ** 1.9 + .011 * Math.sqrt(1 - t) * t ** 8]),
    height: .106, thickness: .016, stations: 11, color: finColor,
  });

  // Broad triangular pectorals that begin on the side of the head: the front edge runs on out from the
  // head's flare in a long, slightly convex sweep to an angular tip, the rear edge nearly straight back to the pelvic origin.
  const SPAN = .055, SINK = .01, B = SPAN + SINK;
  const ts = [0, .1, .2, .3, .4, .5, .6, .7, .8, .88, .92, .95, .97, .985, 1];
  // Front and rear edges, then the corner at the tip rounded off a little so it is angular, not needle-sharp.
  const edge = (t: number) => {
    const front = B * (1.3 * t - .15 * t * t), rear = B * (1.4 - .25 * t + .03 * Math.sin(Math.PI * t));
    const round = t < .9 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - .9) / .1) ** 2));
    const mid = (front + rear) / 2, half = (rear - front) / 2 * round;
    return [mid - half, mid + half] as const;
  };
  const pectorals = ctx.pairedFin({
    rootS: .3, theta: 1.72, span: SPAN, droop: .05, sweep: 0, thickness: .013, stations: 15, sink: SINK,
    le: ts.map((t) => [t * B, edge(t)[0]] as const),
    te: ts.map((t) => [t * B, edge(t)[1]] as const),
    bone: (left) => (left ? 'PectoralL' : 'PectoralR'),
    color: (_p, v, u, _left, face) => (face > 0 ? mix(mix(BACK, FLANK, .2 + .3 * u + .2 * v), EDGE, .55 * smoothstep(.86, 1, u)) : mix(BELLY, SAW_UNDER, .4 * v)),
  });
  // Small pelvics under the first dorsal's front half.
  ctx.pairedFin({
    rootS: .52, theta: 2.35, span: .06, droop: .7, sweep: .15, thickness: .009, stations: 5,
    le: [[-.01, 0], [0, 0], [.025, .014], [.06, .042]],
    te: [[-.01, .056], [0, .057], [.025, .054], [.05, .048], [.06, .042]],
    color: (_p, v, _u, _left, face) => (face > 0 ? mix(BACK, FLANK, .4) : mix(BELLY, SAW_UNDER, .3 * v)),
  });

  const axis = ctx.center(rig.joints[4]);
  // A heterocercal tail: a long, tapering upper lobe with only a shallow notch, and a distinct, well-developed lower lobe.
  const tail = ctx.caudalFin({
    low: axis - .05, high: axis + .13,
    le: [[axis - .05, .93], [axis - .04, .9], [axis - .03, .852], [axis - .01, .81], [axis + .004, .782], [axis + .02, .786], [axis + .05, .822], [axis + .08, .868], [axis + .105, .915], [axis + .12, .96], [axis + .13, 1]],
    te: [[axis - .05, .93], [axis - .04, .925], [axis - .03, .905], [axis - .008, .885], [axis + .008, .875], [axis + .035, .9], [axis + .065, .94], [axis + .095, .972], [axis + .115, .986], [axis + .13, 1]],
    thickness: (y) => .004 + .015 * Math.max(0, 1 - Math.abs(y - axis) / .12) ** 1.2,
    upperPivot: .05, lowerPivot: .035, stations: 24,
    color: (_p, v, u) => mix(mix(BACK, FLANK, .15 + .3 * u + .1 * v), EDGE, .4 * smoothstep(.86, 1, u)),
  });

  // Small dark eyes on top of the head near the snout, the spiracles just behind them, and pale spots sprinkled over the back.
  ctx.eyes({ s: .195, theta: .24, radius: .0062, color: IRIS, sink: .35, glint: false });
  ctx.eyes({ s: .1935, theta: .235, radius: .0036, color: EYE, sink: -.2 });
  for (const side of [1, -1]) {
    const line = Array.from({ length: 5 }, (_, i) => [.228 + .02 * i / 4, side * (.58 - .06 * i / 4)] as const);
    ctx.ribbon(line, (t) => .0024 * Math.sin(Math.PI * (.1 + .8 * t)), SPIRACLE, .0008);
  }
  const hash = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 46; i++) {
    const s0 = .07 + .43 * hash(i + 1), th = .12 + 1.05 * hash(i + 77) * (1 + .25 * s0), side = i % 2 ? 1 : -1, r = .0028 + .0026 * hash(i + 191);
    ctx.ribbon(Array.from({ length: 5 }, (_, k) => [s0 + r * 1.6 * k / 4, side * th] as const), (t) => r * Math.sin(Math.PI * (.1 + .8 * t)) ** .6, SPOT, .0006);
  }

  // Underside: a broad crescent mouth over a faintly darker jaw band, the nostrils ahead of it, and five pairs of gill slits.
  ctx.ribbon(Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return [.215 - .007 * (1 - (2 * t - 1) ** 2), Math.PI + (t - .5) * .56] as const;
  }), (t) => .005 * Math.sin(Math.PI * (.04 + .92 * t)) ** .8, JAW, .0004);
  ctx.ribbon(Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return [.211 - .007 * (1 - (2 * t - 1) ** 2), Math.PI + (t - .5) * .58] as const;
  }), (t) => .0026 * (.35 + .65 * Math.sin(Math.PI * t) ** .6), MOUTH);
  for (const side of [1, -1]) {
    ctx.ribbon(Array.from({ length: 4 }, (_, i) => [.15 + .008 * i / 3, side * (2.85 + .08 * i / 3)] as const), (t) => .0018 * Math.sin(Math.PI * (.1 + .8 * t)), MOUTH);
  }
  ctx.gills({ from: .27, to: .345, count: 5, top: 2.5, bottom: 2.9, halfWidth: .0019, slant: .01, color: GILL });

  ctx.spineBones();
  bones.push(
    { name: 'TailUpper', parent: 'Tail', position: tail.upper },
    { name: 'TailLower', parent: 'Tail', position: tail.lower },
    { name: 'Dorsal', parent: rig.dorsalParent, position: dorsal.base },
    { name: 'PectoralL', parent: 'Root', position: pectorals[0] },
    { name: 'PectoralR', parent: 'Root', position: pectorals[1] },
  );
  return { mesh, bones };
}
