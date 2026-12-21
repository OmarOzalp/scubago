/**
 * Drawing on an animal's skin (sheet.ts), in its side view: x back from the snout and y up, in units of the model. Shapes give how far inside
 * them a point is (negative outside), so an edge can be as crisp or as soft as wanted; colours are laid over one another with `lay`.
 */
import { clamp, mix, smoothstep, type RGB } from './kit';

export type XY = readonly [number, number];
export type Shape = (x: number, y: number) => number;

/** A smooth line through points (Catmull–Rom), `per` steps between each two; `closed` runs back round to the first. */
export function smooth(points: readonly XY[], closed = false, per = 8): [number, number][] {
  const n = points.length, at = (i: number) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
  const out: [number, number][] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 0; j < per; j++) {
      const f = j / per, f2 = f * f, f3 = f2 * f;
      const c = (k: 0 | 1) => .5 * (2 * p1[k] + (p2[k] - p0[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * f3);
      out.push([c(0), c(1)]);
    }
  }
  if (!closed) out.push([at(n - 1)[0], at(n - 1)[1]]);
  return out;
}

/** A line's nearest place to a point: how far it is, and how far along the line (0 to 1). */
function nearest(line: readonly XY[]) {
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = lengths[lengths.length - 1] || 1;
  return (x: number, y: number) => {
    let best = Infinity, t = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i], dx = line[i + 1][0] - ax, dy = line[i + 1][1] - ay;
      const f = clamp(((x - ax) * dx + (y - ay) * dy) / Math.max(1e-12, dx * dx + dy * dy));
      const d = Math.hypot(x - ax - dx * f, y - ay - dy * f);
      if (d < best) { best = d; t = (lengths[i] + (lengths[i + 1] - lengths[i]) * f) / total; }
    }
    return { d: best, t };
  };
}
const bounds = (line: readonly XY[], by: number) => {
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
  return [Math.min(...xs) - by, Math.max(...xs) + by, Math.min(...ys) - by, Math.max(...ys) + by];
};

/** A band along a smooth line: `width` its half width (or that along it, 0 to 1). */
export function stroke(points: readonly XY[], width: number | ((t: number) => number), straight = false): Shape {
  const line = straight ? points.map(([x, y]) => [x, y] as const) : smooth(points), find = nearest(line), w = typeof width === 'number' ? () => width : width;
  const most = Math.max(...Array.from({ length: 21 }, (_, i) => w(i / 20))), [x0, x1, y0, y1] = bounds(line, most + .03);
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return -1;
    const { d, t } = find(x, y);
    return w(t) - d;
  };
}

/** What a smooth outline holds. */
export function area(points: readonly XY[], straight = false): Shape {
  const line = straight ? points.map(([x, y]) => [x, y] as const) : smooth(points, true), ring = [...line, line[0]], find = nearest(ring), [x0, x1, y0, y1] = bounds(line, .03);
  return (x, y) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return -1;
    let inside = false;
    for (let i = 0; i < ring.length - 1; i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[i + 1];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    const { d } = find(x, y);
    return inside ? d : -d;
  };
}
/** A round (or oval) mark. */
export const disc = (cx: number, cy: number, r: number, wide = 1): Shape => (x, y) => r - Math.hypot((x - cx) / wide, y - cy);
/** Either of several shapes. */
export const any = (...shapes: Shape[]): Shape => (x, y) => { let best = -1; for (const shape of shapes) best = Math.max(best, shape(x, y)); return best; };

/** Lay a colour over another where a shape is (`inside`, how far inside it): edges `soft` units wide, `strength` of it at most. */
export const lay = (under: RGB, colour: RGB, inside: number, soft = .002, strength = 1): RGB => (inside <= -soft ? under : mix(under, colour, strength * smoothstep(-soft, soft, inside)));

const hash = (x: number, y: number, seed: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
/** Smooth noise over the plane, -1 to 1, a lump about 1 across. */
export function lumps(x: number, y: number, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  const row = (k: number) => hash(i, k, seed) * (1 - a) + hash(i + 1, k, seed) * a;
  return (row(j) * (1 - b) + row(j + 1) * b) * 2 - 1;
}
/** The same at several sizes at once: blotches with ragged edges. */
export const mottle = (x: number, y: number, seed = 0, octaves = 3) => { let sum = 0, all = 0; for (let o = 0; o < octaves; o++) { const w = .55 ** o; sum += w * lumps(x * 2 ** o, y * 2 ** o, seed + o * 7); all += w; } return sum / all; };

/** Marks scattered evenly but not in rows, about 1 apart: how far the nearest is, how far the next, and a number of its own (0 to 1). */
export function scattered(x: number, y: number, seed = 0, jitter = .8) {
  const i = Math.floor(x), j = Math.floor(y);
  let near = 9, next = 9, own = 0;
  for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
    const d = Math.hypot(a + .5 + jitter * (hash(a, b, seed) - .5) - x, b + .5 + jitter * (hash(a, b, seed + 3) - .5) - y);
    if (d < near) { next = near; near = d; own = hash(a, b, seed + 5); } else if (d < next) next = d;
  }
  return { near, next, own };
}

/** A fish's scales, in overlapping rows `size` units apart: 0 at a scale's middle to 1 at its free edge (toward the tail), as x and y run. */
export function scales(x: number, y: number, size: number) {
  const row = Math.round(y / size), shift = (row & 1) * .5, u = x / size - shift, cell = u - Math.floor(u), v = y / size - row;
  // Each scale's edge is an arc bulging toward the tail.
  const arc = cell - .5 + 1.4 * v * v, d = arc - Math.floor(arc + .5);
  return smoothstep(.3, 0, Math.abs(d));
}

/** Rays of a fin: 1 on a ray, 0 between, `count` of them across it (t, 0 to 1); `wide` is a ray's share of its place. */
export const rays = (t: number, count: number, wide = .3) => { const f = Math.abs((t * count) % 1 - .5) * 2; return 1 - smoothstep(wide, Math.min(1, wide + .45), 1 - f); };

/**
 * Points read off a photograph of the animal from its side, head to the left (x across it and y down it, in shares of its width), as places
 * on the model: the snout's tip at x = 0, `end` (the tail's) at x = 1, turned level by `tilt` degrees (a head hanging that much too low),
 * with the point `level` at y = 0.
 */
export function traced({ snout, end, tilt = 0, level }: { snout: XY; end: number; tilt?: number; level: XY }) {
  const a = tilt * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const turn = ([x, y]: XY): [number, number] => { const u = x - snout[0], v = snout[1] - y; return [u * c + v * s, v * c - u * s]; };
  const scale = 1 / (turn([end, level[1]])[0]), middle = turn(level)[1];
  const one = (point: XY): [number, number] => { const [u, v] = turn(point); return [u * scale, (v - middle) * scale]; };
  return Object.assign((...points: XY[]) => points.map(one), { one, scale });
}
