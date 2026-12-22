import { add, cross, dot, random, unit, type V3 } from './kit';

/** Light worked out ahead of time: how much of the sun, a little soft at its edges, and how much of the open sky reaches each of many points past everything that stands in the way. */

/** Triangles that stand in the light, three corners each, one after another. */
export type Blockers = number[];
/** The way to the sun over the islands (OCEAN.sun). */
export const SUN = unit([-3, 8, 4]);

/** The least distance along `way` at which each cell of a plane across it meets a blocker (seen from far off along it): a shadow map, drawn in software. */
function shadowMap(blockers: Blockers, way: V3, reach: number, size: number) {
  const u = unit(cross(Math.abs(way[1]) > .95 ? [1, 0, 0] : [0, 1, 0], way)), v = cross(way, u), depth = new Float32Array(size * size).fill(-1e9), scale = size / (2 * reach);
  const px = new Float64Array(3), py = new Float64Array(3), pd = new Float64Array(3);
  for (let t = 0; t < blockers.length; t += 9) {
    for (let k = 0; k < 3; k++) {
      const x = blockers[t + k * 3], y = blockers[t + k * 3 + 1], z = blockers[t + k * 3 + 2];
      px[k] = (x * u[0] + y * u[1] + z * u[2] + reach) * scale; py[k] = (x * v[0] + y * v[1] + z * v[2] + reach) * scale; pd[k] = x * way[0] + y * way[1] + z * way[2];
    }
    const x0 = Math.max(0, Math.floor(Math.min(px[0], px[1], px[2]))), x1 = Math.min(size - 1, Math.ceil(Math.max(px[0], px[1], px[2])));
    const y0 = Math.max(0, Math.floor(Math.min(py[0], py[1], py[2]))), y1 = Math.min(size - 1, Math.ceil(Math.max(py[0], py[1], py[2])));
    const area = (px[1] - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (py[1] - py[0]);
    if (Math.abs(area) < 1e-9) continue;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const cx = i + .5, cy = j + .5;
      const a = ((px[1] - cx) * (py[2] - cy) - (px[2] - cx) * (py[1] - cy)) / area, b = ((px[2] - cx) * (py[0] - cy) - (px[0] - cx) * (py[2] - cy)) / area, c = 1 - a - b;
      if (a < 0 || b < 0 || c < 0) continue;
      const d = a * pd[0] + b * pd[1] + c * pd[2], at = j * size + i;
      if (d > depth[at]) depth[at] = d;
    }
  }
  return (p: V3, bias: number) => {
    const i = Math.floor((dot(p, u) + reach) * scale), j = Math.floor((dot(p, v) + reach) * scale);
    return i < 0 || j < 0 || i >= size || j >= size || depth[j * size + i] <= dot(p, way) + bias;
  };
}

/** For each point: how much of the sun reaches it (0..1) and how much of the sky, over the side its normal faces. */
export function lightAt(blockers: Blockers, points: readonly V3[], normals: readonly V3[], reach: number, { suns = 20, skies = 56, size = 900, bias = .016 } = {}) {
  const sun = new Float32Array(points.length), sky = new Float32Array(points.length), weight = new Float32Array(points.length), rand = random(4242);
  const a = unit(cross([0, 1, 0], SUN)), b = cross(SUN, a);
  for (let s = 0; s < suns; s++) {
    const r = .055 * Math.sqrt((s + .5) / suns), t = s * 2.39996, lit = shadowMap(blockers, unit(add(add(SUN, a, Math.cos(t) * r), b, Math.sin(t) * r)), reach, size);
    for (let i = 0; i < points.length; i++) if (lit(add(points[i], normals[i], .006), bias)) sun[i] += 1 / suns;
  }
  for (let s = 0; s < skies; s++) {
    // (directions spread evenly over the dome, none quite along the ground)
    const y = .12 + .88 * (s + rand()) / skies, t = s * 2.39996, r = Math.sqrt(1 - y * y), way: V3 = [Math.cos(t) * r, y, Math.sin(t) * r], lit = shadowMap(blockers, way, reach, size >> 1);
    for (let i = 0; i < points.length; i++) {
      const facing = Math.max(0, dot(normals[i], way));
      weight[i] += facing;
      if (facing > 0 && lit(add(points[i], normals[i], .012), bias * 1.6)) sky[i] += facing;
    }
  }
  for (let i = 0; i < points.length; i++) sky[i] /= Math.max(1e-6, weight[i]);
  return { sun, sky };
}
