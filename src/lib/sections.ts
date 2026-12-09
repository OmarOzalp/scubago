import { router, useNavigationContainerRef, type Href } from 'expo-router';

import { isDialogRoute } from '@/lib/dialog-routes';

/**
 * The root stack's screen that holds the tabs (src/app/(tabs)/_layout.tsx): Home, Sites, Logbook and the field guide, and the
 * island explorer, a tab with no button of its own.
 */
export const TABS_ROUTE = '(tabs)';

/** As much of a navigator's state as finding the way to a section needs. */
type NavState = { index?: number; routeNames?: readonly string[]; routes: readonly NavRoute[] };
type NavRoute = { key?: string; name: string; state?: NavState };

/**
 * The screens that ask before they close (useDiscardGuard, while they hold unsaved work), by route key. goToSection reads it: a
 * screen that asks can only hold up one action, and if the diver chooses Discard it runs that action again, whole.
 */
const asking = new Set<string>();

/** For useDiscardGuard: the screen with this route key asks before it closes, until the function this returns is called. */
export function askBeforeClosing(routeKey: string): () => void {
  asking.add(routeKey);
  return () => {
    asking.delete(routeKey);
  };
}

/** Whether closing this route closes a screen that asks first: the route itself, or a screen in a navigator inside it. */
function asks(route: NavRoute): boolean {
  return (route.key !== undefined && asking.has(route.key)) || (route.state?.routes.some(asks) ?? false);
}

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
 * - Over the tabs (a page, a dialog, a dialog over a page), it closes everything stacked over them, then switches tab.
 * - On a page opened straight from a link (or a reload), with no tabs under it, the section opens over it (anything opened over
 *   that page closed first): the one copy of the tabs, and the browser's Back (or Android's) comes back to the page. A dialog or
 *   the not-found page opened that way is replaced instead: its job is done once the diver has left it.
 *
 * Closing and then switching are two actions, and they are not atomic: the second is worked out once the first has gone
 * through, or been held up. They are two so that the browser's history gets its step: Back from the section goes to the tab
 * the page was opened over, where a single action would leave the history with no way back but out of the website. A screen
 * that asks before it closes (a Log or an edit with unsaved work: useDiscardGuard) holds up the close, and the switch would then
 * stack the tabs over it. So when anything that would be closed is asking, this sends one action instead, `dismissTo`: the
 * screen asks once, Cancel leaves everything as it was, and Discard runs that action again whole, closing back to the section.
 *
 * Why not `router.dismissTo(href)` every time, the one action: in expo-router 58, pressed on a tab it is aimed at the tab
 * navigator, which has no POP_TO, so it does nothing at all. That left the website's top bar dead on every tab. Over the tabs it
 * is aimed at the root stack, which does handle it.
 */
export function goToSection(href: Href, state: NavState | undefined): void {
  const stack = rootStackOf(state);
  const top = stack?.index ?? -1;
  if (!stack || top < 0) {
    router.navigate(href);
    return;
  }
  // (routes after `index` are preloaded: not on screen, and nothing to close)
  const open = stack.routes.slice(0, top + 1);
  const tabsAt = open.findIndex((route) => route.name === TABS_ROUTE);
  if (tabsAt === top) {
    const tabs = open[top].state;
    const shown = tabs?.routes[tabs.index ?? 0]?.name;
    const want = tabOf(href);
    if (shown === want.name && !want.params) return;
    router.navigate(href);
    return;
  }
  // What is closed first: everything over the tabs, or with no tabs under it, everything over the screen at the bottom.
  if (open.slice(tabsAt >= 0 ? tabsAt + 1 : 1).some(asks)) {
    // (over the tabs: back to them, on the section; with no tabs, the top screen is replaced by them)
    router.dismissTo(href);
    return;
  }
  if (tabsAt >= 0) {
    // (POP of that many: router.dismissAll() when the tabs are at the bottom, as they always are but for a page opened from a link)
    router.dismiss(top - tabsAt);
    router.navigate(href);
    return;
  }
  if (top > 0) router.dismissAll();
  const bottom = open[0].name;
  if (isDialogRoute(bottom) || bottom === '+not-found') router.replace(href);
  else router.navigate(href);
}

/** For a screen or a button: a function that goes to a section (goToSection), read against the navigators as they are when it is called. */
export function useGoToSection(): (href: Href) => void {
  const container = useNavigationContainerRef();
  return (href) => goToSection(href, container.isReady() ? (container.getRootState() as NavState | undefined) : undefined);
}
