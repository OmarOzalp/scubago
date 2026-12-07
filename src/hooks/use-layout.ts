import { useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

import { Breakpoints, PageLayout } from '@/constants/theme';

/**
 * How the app is laid out for the window (docs/design.md, "On the web"):
 * - `compact`: a phone. Every native build is compact whatever its size, and so is a narrow browser window:
 *   the bottom tab bar, one column, sheets that fill the screen.
 * - `medium` (744 to 1179 wide, a tablet or a small window) and `wide` (1180 and up, a laptop or desktop):
 *   the web as a website, with the top bar, pages laid out for the width, and dialogs.
 */
export type Breakpoint = 'compact' | 'medium' | 'wide';

/** The breakpoint for a window `width` points wide, on the web. */
export function breakpointFor(width: number): Breakpoint {
  if (width >= Breakpoints.wide) return 'wide';
  if (width >= Breakpoints.medium) return 'medium';
  return 'compact';
}

const noSubscription = () => () => undefined;

/** False while React hydrates the web's pre-rendered HTML (and on the server), true from then on. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noSubscription, () => true, () => false);
}

/**
 * The breakpoint, following the window as it is resized. On a phone (iOS and Android) it is always `compact`.
 * The web's pages are drawn ahead of time with no window, as a phone's: React hydrates them as `compact` (as
 * the HTML was drawn), and the real breakpoint follows at once (the HTML shell keeps a wide window's page
 * hidden for that moment: src/app/+html.tsx).
 */
export function useBreakpoint(): Breakpoint {
  const hydrated = useHydrated();
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || !hydrated) return 'compact';
  return breakpointFor(width);
}

export type Layout = {
  breakpoint: Breakpoint;
  /** medium or wide: the website's layout (top bar, dialogs, columns). */
  desktop: boolean;
  /** wide only: room for a side column. */
  wide: boolean;
  /** The page's side gutter: 16 on a phone, 24 at medium, 32 at wide. */
  gutter: number;
  /** How wide the page's column may grow: 720 on a phone, 1200 on a website. */
  maxWidth: number;
};

/** The breakpoint and what follows from it: the page's gutter and width, and whether there is a top bar. */
export function useLayout(): Layout {
  const breakpoint = useBreakpoint();
  return layoutFor(breakpoint);
}

export function layoutFor(breakpoint: Breakpoint): Layout {
  const page = PageLayout[breakpoint];
  return { breakpoint, desktop: breakpoint !== 'compact', wide: breakpoint === 'wide', gutter: page.gutter, maxWidth: page.maxWidth };
}

/** A value per breakpoint: `pick({ compact: 3, medium: 5, wide: 7 })`; medium falls back to compact, wide to medium. */
export function useResponsive<T>(values: { compact: T; medium?: T; wide?: T }): T {
  return responsive(useBreakpoint(), values);
}

export function responsive<T>(breakpoint: Breakpoint, values: { compact: T; medium?: T; wide?: T }): T {
  if (breakpoint === 'wide') return values.wide ?? values.medium ?? values.compact;
  if (breakpoint === 'medium') return values.medium ?? values.compact;
  return values.compact;
}
