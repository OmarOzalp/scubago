/** Metres a minute a careful diver goes down and comes up: the slopes at the two ends of the sketch. */
const DOWN = 18;
const UP = 9;

/**
 * The turning points of a dive's sketch, each with how far through the dive it is (0 to 1) and how deep (0 at the surface, 1 at the
 * deepest). Down to the deepest point, along the bottom, and up. With an average depth on the page the bottom slopes so that the
 * sketch averages it, as a dive that works its way up a reef does; without one the bottom is level.
 */
export function sketchPoints({ maxDepthM, avgDepthM, minutes }: { maxDepthM: number; avgDepthM?: number; minutes?: number }): { t: number; depth: number }[] {
  const time = minutes && minutes > 0 ? minutes : 45;
  // Neither end takes more than a third of the dive, however short and deep.
  const down = Math.min(maxDepthM / DOWN / time, 1 / 3);
  const shape = (end: number) => {
    const up = Math.min((end * maxDepthM) / UP / time, 1 / 3);
    return [
      { t: 0, depth: 0 },
      { t: down, depth: 1 },
      { t: 1 - up, depth: end },
      { t: 1, depth: 0 },
    ];
  };
  if (avgDepthM === undefined || avgDepthM <= 0 || avgDepthM >= maxDepthM) return shape(1);
  const target = avgDepthM / maxDepthM;
  let low = 0.05;
  let high = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (averageOf(shape(mid)) < target) low = mid;
    else high = mid;
  }
  return shape((low + high) / 2);
}

/** The mean depth along the points, as a share of the deepest. */
export function averageOf(points: readonly { t: number; depth: number }[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += ((points[i].depth + points[i - 1].depth) / 2) * (points[i].t - points[i - 1].t);
  return sum;
}
