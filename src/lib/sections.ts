import { router, useNavigationContainerRef, type Href } from 'expo-router';

/**
 * The root stack's screen that holds the tabs (src/app/(tabs)/_layout.tsx): Home, Sites, Logbook and the field guide, and the
 * island explorer, a tab with no button of its own.
 */
export const TABS_ROUTE = '(tabs)';

/** As much of a navigator's state as finding the way to a section needs. */
type NavState = { index?: number; routeNames?: readonly string[]; routes: readonly NavRoute[] };
type NavRoute = { name: string; state?: NavState };

/**
 * The root stack: the navigator that has the tabs as one of its screens. It sits under expo-router's own `__root`, so this
 * follows the focused route down until it finds it.
 */
function rootStackOf(state: NavState | undefined): NavState | undefined {
  for (let s = state; s; s = s.routes[s.index ?? 0]?.state) {
    if (s.routeNames?.includes(TABS_ROUTE) || s.routes.some((r) => r.name === TABS_ROUTE)) return s;
  }
  return undefined;
}

/** The tab an address is for ('/' is Home's `index`, '/map' is `map`) and whether it carries params of its own. */
function tabOf(href: Href): { name: string; params: boolean } {
  const [path = '', query] = (typeof href === 'string' ? href : href.pathname).split('?');
  const name = path.split('/').filter((part) => part !== '' && !part.startsWith('(')).join('/') || 'index';
  const params = typeof href === 'string' ? !!query : Object.keys(href.params ?? {}).length > 0;
  return { name, params };
}

/**
 * Go to a section (one of the tabs, `href` its address), from wherever the diver is, without ever stacking a second copy of the
 * tabs. `state` is the navigators' state as it is now (useGoToSection passes it).
 *
 * - On a tab, it switches tab. On the section already on screen, a plain address does nothing, as the phone's tab bar does.
 * - Over the tabs (a page, a dialog, a dialog over a page), it closes everything stacked over them first, then switches tab.
 * - On a page or a dialog opened straight from a link (or a reload), with no tabs under it, the section opens over it (anything
 *   opened over that page closed first): the one copy of the tabs, and the browser's Back (or Android's) comes back to the page.
 *
 * Why not `router.dismissTo(href)`, which closes back to a section in one go: in expo-router 58, pressed on a tab it is aimed at
 * the tab navigator, which has no POP_TO, so it does nothing at all. That left the website's top bar dead on every tab.
 */
export function goToSection(href: Href, state: NavState | undefined): void {
  const stack = rootStackOf(state);
  const top = stack?.index ?? -1;
  if (!stack || top < 0) {
    router.navigate(href);
    return;
  }
  const tabsAt = stack.routes.findIndex((route, i) => i <= top && route.name === TABS_ROUTE);
  if (tabsAt === top) {
    const tabs = stack.routes[top].state;
    const shown = tabs?.routes[tabs.index ?? 0]?.name;
    const want = tabOf(href);
    if (shown === want.name && !want.params) return;
    router.navigate(href);
  } else if (tabsAt >= 0) {
    // (POP of that many: router.dismissAll() when the tabs are at the bottom, as they always are but for a page opened from a link)
    router.dismiss(top - tabsAt);
    router.navigate(href);
  } else {
    if (top > 0) router.dismissAll();
    router.navigate(href);
  }
}

/** For a screen or a button: a function that goes to a section (goToSection), read against the navigators as they are when it is called. */
export function useGoToSection(): (href: Href) => void {
  const container = useNavigationContainerRef();
  return (href) => goToSection(href, container.isReady() ? (container.getRootState() as NavState | undefined) : undefined);
}
