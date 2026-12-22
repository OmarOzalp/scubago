/**
 * Pieces the traced sharks share (traced-shark.ts, fish.ts): shading between two lines read off the photograph, gill slits and mouths drawn
 * as lines of the side view, teeth, and a tail whose two edges are given rung by rung, so that a lobe may lie as low, or curve as far, as
 * the species' own.
 */
import { Vector3 } from 'three';
import { blendSkins, clamp, curve, eye, fin, hex, mix, path, smoothstep, type RGB, type RGBA } from './kit';
import type { Cell } from './sheet';
import { smooth, type XY } from './draw';
import { blunt, fishContext, type FishContext, type FishShape } from './fish';
import type { SharkRig } from '../../../src/lib/marine-rigs';
import type { Points } from './shark';

export type Edges = { front: Points; trail: Points; thickness?: number };
export type Part = 'dorsal' | 'dorsal2' | 'anal' | 'pelvic' | 'pectoral' | 'tail';
/** A fin's colour: `u` across it (front to trailing edge), `v` out to its tip (a tail's: lower tip to upper), its place in the side view, its lower face. */
export type FinPaint = (part: Part, u: number, v: number, x: number, y: number, under: boolean) => RGB | RGBA;
type Wing = Edges & { root: XY; droop: number; sweep?: number; curl?: number; twist?: number; sink?: number };
/**
 * A fin that lies flat, as a ray's or an angelshark's does, given as it is seen from above: [along the body, out from its middle line]. Its
 * place in the paint is the same, so that a marking runs on from the body over it. `height`: how high it lies, that far out.
 */
export type Flat = Edges & { height: (out: number) => number; stations?: number; chordPoints?: number };
/** Lines on the skin, in the side view. */
export type Lines = { lines: readonly (readonly XY[])[]; width: number; color: RGB };

export type DrawnShark = Omit<FishShape, 'rig'> & {
  rig: SharkRig;
  dorsal: Edges; dorsal2?: Edges; anal?: Edges;
  /** Its front and trailing edges from the lower lobe's tip, by the stock, to the upper's: as many points of each, one against the other. */
  tail: Edges & { upperPivot?: number; lowerPivot?: number; stations?: number; chordPoints?: number };
  /** Drawn flat, as [back along the body, out from it] from `root` (in the side view). */
  pectoral: Wing | Flat; pelvic?: Wing | Flat;
  fin: FinPaint;
  eye?: { at: XY; radius: number; rings: readonly (readonly [number, RGB])[]; pupil?: (x: number, y: number) => number; dome?: number; sink?: number };
  gills?: Lines;
  /** Its mouth, from where it leaves the outline under the snout back to its corner. */
  mouth?: { line: readonly XY[]; width?: number; color: RGB };
  nostrils?: Lines;
  extra?: (fish: FishContext) => void;
};

/** How much of the back's colour there is, 0 to 1, between two lines along the flank: all of the belly's under `low`, all of the back's over `high`. */
export function shade(low: Points, high: Points) {
  const a = curve(low), b = curve(high);
  return (x: number, y: number) => smoothstep(a(x), Math.max(a(x) + 1e-4, b(x)), y);
}

/** A line of the side view, painted on both flanks. */
export function drawLine(fish: FishContext, line: readonly XY[], width: number | ((t: number) => number), color: RGB, { lift = .002, across = false } = {}) {
  const points = smooth(line, false, 5).map(([x, y]) => [Math.max(.001, x), fish.angle(Math.max(.001, x), y)] as [number, number]);
  // (a mouth's runs on under the snout to meet the other side's)
  if (across) points.unshift([points[0][0] - .001, Math.PI]);
  fish.ribbon(points, typeof width === 'number' ? (t) => width * (.35 + .65 * Math.sin(Math.PI * clamp(t, .02, .98))) : width, color, lift);
}

/** Small pointed teeth along a line of the side view: [place, how long, which way (degrees from straight down, back)]. */
export function teeth(fish: FishContext, at: readonly (readonly [XY, number, number])[], color = hex('#f7f4ea'), wide = .3) {
  const { mesh } = fish;
  for (const [[x, y], long, lean] of at) for (const side of [1, -1]) {
    const theta = side * fish.angle(x, y), root = fish.surface(x, theta, -.001), n = fish.normal(x, theta), weights = fish.skin(x);
    const way = new Vector3(0, -Math.cos(lean * Math.PI / 180), -Math.sin(lean * Math.PI / 180)), tip = root.clone().addScaledVector(way, long).addScaledVector(n, Math.abs(long) * .22);
    const along = new Vector3(0, way.z, -way.y).multiplyScalar(Math.abs(long) * wide);
    mesh.begin();
    const ring = [root.clone().add(along), root.clone().addScaledVector(n, Math.abs(long) * wide * .9), root.clone().sub(along)].map((p) => mesh.vertex(p, color, weights));
    const top = mesh.vertex(tip, color, weights);
    mesh.tri(ring[0], ring[1], top); mesh.tri(ring[1], ring[2], top);
    mesh.end({ closed: false, outward: () => n });
  }
}

/** Small stiff points standing out sideways (a saw's teeth): each from [along the body, out] at a height, `long` and a little swept back. */
export function pegs(fish: FishContext, at: Points, y: number, long: number, wide: number, color: RGB, tip: RGB) {
  const { mesh } = fish;
  for (const [s, out] of at) for (const side of [1, -1]) {
    const weights = fish.skin(s), corner = (back: number, up: number, reach: number, c: RGB) => mesh.vertex(new Vector3(side * (out + reach), y + up, fish.z(s + back)), c, weights);
    mesh.begin();
    const ring = [corner(-wide, 0, 0, color), corner(0, wide * .7, 0, color), corner(wide, 0, 0, color), corner(0, -wide * .7, 0, color)], top = corner(wide * .5, 0, long, tip);
    for (let k = 0; k < 4; k++) mesh.tri(ring[k], ring[(k + 1) % 4], top);
    mesh.tri(ring[0], ring[2], ring[1]); mesh.tri(ring[0], ring[3], ring[2]);
    mesh.end();
  }
}

/** Two lines with as many points, at the same rungs: at `v` (0 to 1) of the way along both together. */
function rungs(front: readonly Vector3[], trail: readonly Vector3[]) {
  const knots = [0];
  for (let i = 1; i < front.length; i++) knots.push(knots[i - 1] + .5 * (front[i].distanceTo(front[i - 1]) + trail[i].distanceTo(trail[i - 1])));
  const total = knots[knots.length - 1], n = front.length;
  const line = (p: readonly Vector3[]) => {
    const slope = p.map((_, i) => {
      if (i === 0 || i === n - 1) { const j = i === 0 ? 0 : n - 2; return p[j + 1].clone().sub(p[j]).divideScalar(knots[j + 1] - knots[j]); }
      const h0 = knots[i] - knots[i - 1], h1 = knots[i + 1] - knots[i];
      return p[i].clone().sub(p[i - 1]).multiplyScalar(h1 / h0).add(p[i + 1].clone().sub(p[i]).multiplyScalar(h0 / h1)).divideScalar(h0 + h1);
    });
    return (v: number) => {
      const k = clamp(v) * total;
      let i = 0;
      while (i < n - 2 && k > knots[i + 1]) i++;
      const h = knots[i + 1] - knots[i], t = clamp((k - knots[i]) / h), t2 = t * t, t3 = t2 * t;
      return p[i].clone().multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(slope[i], h * (t3 - 2 * t2 + t)).addScaledVector(p[i + 1], -2 * t3 + 3 * t2).addScaledVector(slope[i + 1], h * (t3 - t2));
    };
  };
  return { front: line(front), trail: line(trail) };
}

/** An upright tail drawn rung by rung (see DrawnShark); its pivots are where its lobes' own bones sit. */
export function tailFin(fish: FishContext, options: Edges & { upperPivot?: number; lowerPivot?: number; stations?: number; chordPoints?: number; paint: (u: number, v: number, x: number, y: number) => RGB | RGBA }) {
  const { ctxRig, up = .05, low = .04 } = { ctxRig: fish.design.rig, up: options.upperPivot, low: options.lowerPivot };
  const axis = fish.center(ctxRig.joints[4]), place = (points: Points) => points.map(([x, y]) => new Vector3(0, y, fish.z(x))), edges = rungs(place(options.front), place(options.trail));
  // Where along it the stock is: it is thickest there, and thins toward both tips.
  let stock = 0, best = Infinity;
  for (let i = 0; i <= 100; i++) { const d = Math.abs(edges.front(i / 100).y - axis); if (d < best) { best = d; stock = i / 100; } }
  const thick = options.thickness ?? .02;
  fin(fish.mesh, {
    stations: options.stations ?? 25, chordPoints: options.chordPoints ?? 6, rootPoint: true, le: edges.front, te: edges.trail, side: new Vector3(1, 0, 0),
    thickness: (v) => .003 + thick * Math.max(0, 1 - Math.abs(v - stock) / (.62 * (v > stock ? 1 - stock : stock))) ** 1.2,
    color: (p, v, u) => options.paint(u, v, fish.sOf(p.z), p.y),
    skin: (p) => {
      const weights = blendSkins(fish.skin(fish.sOf(p.z)), { TailUpper: 1 }, smoothstep(up - .02, up + .07, p.y - axis));
      return blendSkins(weights, { TailLower: 1 }, smoothstep(low - .015, low + .05, axis - p.y));
    },
  });
  const pivot = (y: number) => {
    let at = edges.front(stock), near = Infinity;
    for (let i = 0; i <= 100; i++) { const p = edges.front(i / 100).lerp(edges.trail(i / 100), .5), d = Math.abs(p.y - axis - y); if (d < near) { near = d; at = p; } }
    return new Vector3(0, axis + y, at.z);
  };
  return { upper: pivot(up), lower: pivot(-low), stock };
}

function flat(fish: FishContext, shape: Flat, thickness: number, paint: (u: number, v: number, x: number, out: number, under: boolean) => RGB | RGBA, bone?: (left: boolean) => string) {
  const cells: Cell[] = [], line = (points: Points, side: number) => path(points.map(([s, out]) => [side * out, shape.height(out), fish.z(s)] as const));
  return [1, -1].map((side) => {
    const le = line(shape.front, side), te = line(shape.trail, side);
    fin(fish.mesh, {
      stations: shape.stations ?? 12, chordPoints: shape.chordPoints ?? 8, cells, le, te, side: new Vector3(0, 1, 0), thickness: (v) => thickness * (1 - .85 * v),
      color: (p, v, u, face) => paint(u, v, fish.sOf(p.z), Math.abs(p.x), face < 0),
      skin: (p, v) => { const weights = fish.skin(fish.sOf(p.z)); return bone ? blendSkins(weights, { [bone(side > 0)]: 1 }, smoothstep(.25, .75, v)) : weights; },
    });
    return le(.2).lerp(te(.2), .5);
  });
}

export function drawnShark(design: DrawnShark) {
  const { fin: paint } = design, end = design.back[design.back.length - 1][0], thick = blunt(design.thick);
  // The body ends inside the tail: it thins into it, and takes its colour where the two meet.
  let stock = .4;
  const fish = fishContext({
    ...design, thick: [...design.thick.filter(([x]) => x < end - .05), [end - .045, thick(end - .045)], [end, .35 * thick(end)]],
    paint: (x, y, up, p) => { const c = design.paint(x, y, up, p), t = smoothstep(end - .09, end - .03, x - .04 * (1 - up)); return t > 0 ? mix(c, paint('tail', .2, stock, x, y, false).slice(0, 3) as RGB, t) : c; },
  });
  fish.body();
  const upright = (part: Part, edges: Edges, thickness: number, bone?: string) => fish.blade({ ...(bone ? {} : { stations: 7, chordPoints: 6 }), ...edges, thickness: edges.thickness ?? thickness, bone, paint: (u, v, x, y) => paint(part, u, v, x, y, false) });
  upright('dorsal', design.dorsal, .018, 'Dorsal');
  if (design.dorsal2) upright('dorsal2', design.dorsal2, .009);
  if (design.anal) upright('anal', design.anal, .009);
  const pair = (part: 'pectoral' | 'pelvic', shape: Wing | Flat, thickness: number, size: object, bone?: (left: boolean) => string) => ('root' in shape
    ? fish.wings({ ...size, ...shape, thickness: shape.thickness ?? thickness, bone, paint: (u, v, under) => paint(part, u, v, 0, 0, under) })
    : flat(fish, shape, shape.thickness ?? thickness, (u, v, x, y, under) => paint(part, u, v, x, y, under), bone));
  const pectorals = pair('pectoral', design.pectoral, .016, {}, (left) => (left ? 'PectoralL' : 'PectoralR'));
  if (design.pelvic) pair('pelvic', design.pelvic, .009, { stations: 7, chordPoints: 6 });
  const tail = tailFin(fish, { ...design.tail, paint: (u, v, x, y) => paint('tail', u, v, x, y, false) });
  stock = tail.stock;
  if (design.eye) fish.eye(design.eye);
  for (const group of [design.gills, design.nostrils]) for (const line of group?.lines ?? []) drawLine(fish, line, group!.width, group!.color);
  if (design.mouth) drawLine(fish, design.mouth.line, (t) => (design.mouth!.width ?? .0018) * (1 - .35 * t), design.mouth.color, { across: true });
  design.extra?.(fish);
  return fish.rigBones({ tail, pectorals });
}

/** Points swung about one of them by `degrees` (a lobe or a fin the photograph caught mid-stroke, held as the others hold it). */
export function swung(points: readonly XY[], about: XY, degrees: number): [number, number][] {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return points.map(([x, y]) => { const u = x - about[0], v = y - about[1]; return [about[0] + u * c - v * s, about[1] + u * s + v * c]; });
}

/** An eye with an upright slit of a pupil, `tall` times as high as it is wide. */
export const slit = (tall: number) => (x: number, y: number) => Math.hypot(x * tall, y);
/** A shark's eye from the outside in: the rim of the lid, the iris, the pupil (a share of its width). */
export const eyeRings = (rim: string, iris: string, pupil = .55) => [[1, hex(rim)], [.84, hex(iris)], [pupil, hex('#040506')]] as const;

/** The low keel along each side of a fast shark's tail stock: from `at` (in the side view), `long` back and `out` from the flank. */
export function keels(fish: FishContext, { at, long, out, color }: { at: XY; long: number; out: number; color: RGB }) {
  fish.wings({
    root: at, sweep: Math.atan((fish.width(at[0]) - fish.width(at[0] + .8 * long)) / (.8 * long)), thickness: .006, sink: .004, stations: 4, chordPoints: 4, paint: () => color,
    front: [[0, -.004], [.25 * long, .7 * out], [.55 * long, out]], trail: [[long, -.004], [.92 * long, .5 * out], [.55 * long, out]],
  });
}

/**
 * Like draw.ts's `traced`, for an animal photographed mid-turn: `centre`, points along the middle of its body, is drawn out straight and level,
 * and everything read off the photograph goes with it. `along`: where shares of the photographed length (from the snout) truly lie, for one
 * seen from near its head or its tail; the nearer part is drawn smaller by as much, in height too.
 */
export function levelled({ snout, end, centre, along }: { snout: XY; end: number; centre: Points; along?: Points }) {
  const middle = curve(centre), scale = 1 / (end - snout[0]), real = along ? curve(along) : (s: number) => s;
  const one = ([x, y]: XY): [number, number] => {
    const s = (x - snout[0]) * scale, near = along ? (real(Math.min(1, s + .04)) - real(Math.max(0, s - .04))) / (Math.min(1, s + .04) - Math.max(0, s - .04)) : 1;
    return [s < 0 || s > 1 ? s : real(s), (middle(x) - y) * scale * near];
  };
  return Object.assign((...points: XY[]) => points.map(one), { one, scale });
}

/**
 * Places round the body, for markings that must keep their shape over a broad back: from a point of the skin, how far it is round from the
 * back's middle, and that as a share: 0 at the back, 1 where the body is widest, 2 at the belly.
 */
export function girth({ back, belly, thick, waist = .5 }: { back: Points; belly: Points; thick: Points; waist?: Points | number }) {
  const top = blunt(back), low = blunt(belly), wide = blunt(thick), widest = typeof waist === 'number' ? () => waist : curve(waist);
  return (x: number, p: Vector3) => {
    const middle = low(x) + (top(x) - low(x)) * widest(x), half = Math.max(1e-4, wide(x)), up = top(x) - middle, down = middle - low(x);
    const share = Math.atan2(Math.abs(p.x) / half, (p.y - middle) / Math.max(1e-4, p.y >= middle ? up : down)) / (Math.PI / 2);
    const quarter = (h: number) => Math.PI / 2 * Math.sqrt((half * half + h * h) / 2);
    return { share, around: share <= 1 ? share * quarter(up) : quarter(up) + (share - 1) * quarter(down), quarter: quarter(up) };
  };
}

/** A soft, tapering thread hanging from the skin (a nurse shark's barbel): from `at` in the side view, `long`, trailing `lean` degrees back and out a little. */
export function barbel(fish: FishContext, { at: [x, y], long, thick, lean, out = .15, color, tip = color }: { at: XY; long: number; thick: number; lean: number; out?: number; color: RGB; tip?: RGB }) {
  for (const side of [1, -1]) {
    const theta = side * fish.angle(x, y), root = fish.surface(x, theta, -.002), weights = fish.skin(x), rows: number[][] = [], count = 5;
    fish.mesh.begin();
    for (let j = 0; j <= 4; j++) {
      const t = j / 4, a = lean * Math.PI / 180 * (.4 + 1.2 * t), middle = root.clone().add(new Vector3(side * out * t, -Math.cos(a) * t, -Math.sin(a) * t).multiplyScalar(long)), r = thick * (1 - .75 * t);
      rows.push(Array.from({ length: count }, (_, k) => { const w = 2 * Math.PI * k / count; return fish.mesh.vertex(middle.clone().add(new Vector3(Math.cos(w) * r, 0, Math.sin(w) * r)), mix(color, tip, t), weights); }));
    }
    for (let j = 0; j < 4; j++) for (let k = 0; k < count; k++) fish.mesh.quad(rows[j][k], rows[j][(k + 1) % count], rows[j + 1][(k + 1) % count], rows[j + 1][k]);
    fish.mesh.tri(rows[4][0], rows[4][1], rows[4][2]); fish.mesh.tri(rows[4][0], rows[4][2], rows[4][3]); fish.mesh.tri(rows[4][0], rows[4][3], rows[4][4]);
    fish.mesh.end();
  }
}

/**
 * A hammerhead's hammer: a thin wing from side to side at the snout, carried by the head alone. Its front and its rear edge, from the middle to
 * the end of one side, as [out, back from the snout], point against point; `droop` lowers its ends. The eyes sit at the ends.
 */
export function hammer(fish: FishContext, options: { front: Points; rear: Points; thickness: number; y: number; droop: number; eye: { radius: number; rim: RGB; iris: RGB }; paint: (u: number, out: number, under: boolean) => RGB }) {
  const { mesh } = fish, half = options.front[options.front.length - 1][0], head = { Head: 1 };
  const side = (points: Points) => {
    const place = (sign: number) => points.map(([out, back]) => new Vector3(sign * out, options.y - options.droop * (out / half) ** 2, fish.z(back - .013)));
    return [...place(1).reverse(), ...place(-1).slice(points[0][0] === 0 ? 1 : 0)];
  };
  const edges = rungs(side(options.front), side(options.rear));
  fin(mesh, {
    stations: 33, chordPoints: 7, rootPoint: true, spacing: (t) => .5 - .5 * (.45 * Math.cos(Math.PI * t) + .55 * (1 - 2 * t)), le: edges.front, te: edges.trail, side: new Vector3(0, 1, 0),
    thickness: (v) => options.thickness * (.42 + .58 * (1 - Math.abs(2 * v - 1)) ** 1.2), skin: () => head,
    color: (p, _v, u, face) => options.paint(u, Math.abs(p.x) / half, face < 0),
  });
  const { eye: ends } = options, last = options.front.length - 1, back = (options.front[last][1] + options.rear[last][1]) / 2;
  for (const sign of [1, -1]) {
    const out = new Vector3(sign, .12, .18), at = (depth: number) => new Vector3(sign * (half - depth), options.y - options.droop + .001, fish.z(back - .013));
    eye(mesh, at(.006), out, ends.radius, ends.rim, head, .6, false);
    eye(mesh, at(.0045), out, ends.radius * .82, ends.iris, head, .7);
  }
}

/** Points read off a photograph taken from above, the snout to the left, as places on a flat animal: [along the body, out from its middle line]. */
export function fromAbove({ snout, end, middle }: { snout: number; end: number; middle: number }) {
  const scale = 1 / (end - snout);
  return (...points: XY[]) => points.map(([x, y]) => [(x - snout) * scale, Math.abs(y - middle) * scale] as [number, number]);
}
