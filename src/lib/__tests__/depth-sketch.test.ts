import { describe, expect, test } from '@jest/globals';

import { averageOf, sketchPoints } from '@/lib/depth-sketch';

const inOrder = (points: { t: number }[]) => points.every((p, i) => i === 0 || p.t >= points[i - 1].t);

describe('sketchPoints', () => {
  test('goes from the surface to the deepest point, along it, and back to the surface', () => {
    const points = sketchPoints({ maxDepthM: 18, minutes: 52 });
    expect(points.map((p) => p.depth)).toEqual([0, 1, 1, 0]);
    expect(points[0].t).toBe(0);
    expect(points[3].t).toBe(1);
    expect(inOrder(points)).toBe(true);
    // Down at 18 metres a minute, up at 9.
    expect(points[1].t).toBeCloseTo(1 / 52, 5);
    expect(1 - points[2].t).toBeCloseTo(2 / 52, 5);
  });

  test('with an average depth, the sketch averages it', () => {
    for (const [maxDepthM, avgDepthM, minutes] of [[30, 16, 45], [18, 12, 60], [40, 28, 38]]) {
      const points = sketchPoints({ maxDepthM, avgDepthM, minutes });
      expect(averageOf(points) * maxDepthM).toBeCloseTo(avgDepthM, 1);
      expect(inOrder(points)).toBe(true);
    }
  });

  test('odd figures still draw: a bounce dive, no time, an average deeper than the deepest', () => {
    for (const dive of [{ maxDepthM: 60, minutes: 3 }, { maxDepthM: 12 }, { maxDepthM: 12, avgDepthM: 20, minutes: 40 }, { maxDepthM: 40, avgDepthM: 1, minutes: 30 }]) {
      const points = sketchPoints(dive);
      expect(inOrder(points)).toBe(true);
      for (const p of points) {
        expect(p.t).toBeGreaterThanOrEqual(0);
        expect(p.t).toBeLessThanOrEqual(1);
        expect(p.depth).toBeGreaterThanOrEqual(0);
        expect(p.depth).toBeLessThanOrEqual(1);
      }
    }
  });
});
