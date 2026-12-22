import { PLATE_OUTLINES } from './plate-files';

/** The shape every plate is printed in. */
export const PLATE_BOX = { width: 200, height: 128 } as const;
/** The box the outlines are written in (scripts/art/plates/plate-view.ts): a plate's, five times the size. */
export const OUTLINE_BOX = { width: 1000, height: 640 } as const;

const kept = new Map<string, { x: number; y: number; width: number; height: number } | null>();

/** Where on its plate an animal is (in OUTLINE_BOX), found from its outline: whole steps, each from the point before. Null for a species with no plate. */
export function plateBounds(id: string) {
  const had = kept.get(id);
  if (had !== undefined) return had;
  const outline = PLATE_OUTLINES[id];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const loop of outline?.split('M').slice(1) ?? []) {
    const n = loop.match(/-?\d+/g)!.map(Number);
    for (let i = 0, x = 0, y = 0; i + 1 < n.length; i += 2) { x += n[i]; y += n[i + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  const bounds = x1 > x0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
  kept.set(id, bounds);
  return bounds;
}
