import { Space } from '@/constants/theme';

/** On a website: the side column beside the island (the progress, the newest animals, the ways on) is this wide at most, and this wide at least to sit beside it. */
const SIDE_MAX = 420;
const SIDE_MIN = 360;
/** The island card is never smaller than this on a website. */
const HERO_MIN = 480;
/** The island card's shape (sanctuary-scene.tsx): it is as tall as it is wide, near enough. */
const SCENE_ASPECT = 420 / 390;
/** On a website, what stands above and below the island in the window (the top bar, the title, the chips under the island). */
const AROUND_HERO = 236;

/**
 * Home on a website (docs/design.md, "On the web"): the island as a large card, sized so it fits the window's
 * height, and beside it (or under it, when the window is narrow) a side column. On a phone, none of this: the
 * island is as wide as the screen and the rest follows under it.
 */
export function homeColumns(available: number, windowHeight: number): { hero: number; side: number; beside: boolean } {
  // As big as the window's height lets the whole card show, and never under 480.
  const tall = Math.max(HERO_MIN, Math.round((windowHeight - AROUND_HERO) * SCENE_ASPECT));
  // Beside the side column, when both fit: the island gives up what the column needs.
  const beside = Math.min(tall, available - Space.s8 - SIDE_MIN);
  if (beside >= HERO_MIN) return { hero: beside, side: Math.min(SIDE_MAX, available - beside - Space.s8), beside: true };
  return { hero: Math.min(available, tall), side: available, beside: false };
}
