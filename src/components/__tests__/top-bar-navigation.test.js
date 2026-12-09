// The web's top bar (src/components/ui/top-bar.tsx) must change section from a tab, and close back to a section from a page or
// a dialog stacked over the tabs, without stacking a second copy of the tabs. In expo-router 58 a <Link dismissTo> pressed on a tab
// is aimed at the tab navigator, which has no POP_TO, so it did nothing: every section link and the logo were dead on the website
// whenever a tab was on screen (and the diver lands on a tab after every section link). These run the app's real TabLayout and
// TopBar in expo-router's own navigators. Each journey ends on a tab, where the old links were dead.
//
// A dialog with unsaved work (a Log or an edit: useDiscardGuard) asks before it closes. The website's dialog does not hold the
// keyboard, so Tab reaches the top bar under its scrim: a section link pressed there must ask once, leave everything as it was
// on Cancel, and close back to the section on Discard (round 1's helper stacked the tabs over the open dialog instead).
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { Platform, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';

import TabLayout from '@/app/(tabs)/_layout';
import { isPlainClick } from '@/components/ui/press';
import { TopBar } from '@/components/ui/top-bar';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { renderRouter } from '@/test-support/render-router';

jest.mock('@/components/icon', () => ({ Icon: () => null }));
jest.mock('@/lib/store', () => ({ useAppStore: (select) => select({ ready: true, user: null }) }));
// The guard's question, answered as the test says: true is Discard, false is Cancel.
let mockAnswer = false;
const mockAsked = [];
jest.mock('@/lib/confirm', () => ({
  confirmAction: async ({ title }) => {
    mockAsked.push(title);
    return mockAnswer;
  },
}));

const Tab = (name) =>
  function TabScreen() {
    return (
      <View>
        <TopBar />
        <Text>{name}</Text>
      </View>
    );
  };
const Page = () => (
  <View>
    <TopBar />
    <Text>page</Text>
  </View>
);
/** An edit with unsaved work in it, as a website's dialog: no bar of its own (the page's is under its scrim), and it asks before it closes. */
function Editing() {
  useDiscardGuard(true);
  return <Text>edit (unsaved)</Text>;
}

const routes = {
  _layout: () => (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="log/new" options={{ presentation: 'modal' }} />
      <Stack.Screen name="dive/edit" options={{ presentation: 'modal' }} />
    </Stack>
  ),
  '(tabs)/_layout': TabLayout,
  '(tabs)/index': Tab('index'),
  '(tabs)/map': Tab('map'),
  '(tabs)/logbook': Tab('logbook'),
  '(tabs)/field-guide': Tab('field-guide'),
  '(tabs)/explore': () => <Text>explore</Text>,
  'species/[id]': Page,
  'log/new': Page,
  'dive/edit': Editing,
  you: () => <Text>you</Text>,
};

let app;
afterEach(async () => {
  if (app) await app.unmount();
  app = null;
  mockAnswer = false;
  mockAsked.length = 0;
  // (on the web a Back is history.go, which settles a moment later: let it, so the next test's app does not hear it)
  if (Platform.OS === 'web') await act(async () => new Promise((resolve) => setTimeout(resolve, 200)));
});

const start = async (url) => {
  app = await renderRouter(routes, { initialUrl: url });
};
const open = async (href) => {
  await act(async () => {
    router.push(href);
  });
};
const path = () => app.getPathname();
/** The navigators as one line (render-router's describe): the focused route of each marked with *. */
const where = () => app.describe();
/** How many (tabs) groups the navigators hold: a section link must never stack a second one. */
const tabsCopies = () => (where().match(/\(tabs\)/g) ?? []).length;
/** The root stack's screens, bottom to top (under expo-router's own __root). */
const stack = () => app.getRootState().routes[0].state.routes.map((r) => r.name);

/** The top bar's link with this label, in the last-drawn bar (the focused screen's). */
function linkIn(label) {
  // Link hands its Pressable onClick on the web and onPress on native.
  const key = Platform.OS === 'web' ? 'onClick' : 'onPress';
  // Only inside a top bar: in a test the compact tab bar also draws "Sites" and the rest, and its tabs work either way.
  const bar = app.renderer.root.findAll((n) => typeof n.type !== 'string' && n.props.role === 'banner').at(-1);
  if (!bar) throw new Error(`no top bar at ${path()}`);
  const nodes = bar.findAll((n) => typeof n.type !== 'string' && n.props.accessibilityLabel === label && typeof n.props[key] === 'function');
  const inside = (n, o) => {
    for (let p = n.parent; p; p = p.parent) if (p === o) return true;
    return false;
  };
  // The outermost match: the Pressable itself, not the View it draws with the same label.
  const node = nodes.filter((n) => !nodes.some((o) => o !== n && inside(n, o))).at(-1);
  if (!node) throw new Error(`no "${label}" link in the top bar at ${path()}`);
  return { node, key };
}

/**
 * A click (web) or a tap (native) on the top bar's link with this label: a plain left click unless `mouse` says otherwise. On the
 * web it is fired on the element the link draws (the browser's <a>), as a browser's click reaches it: through react-native-web's
 * Pressable, whose own click handler calls the press (a Link's merged onClick on the Pressable never runs in a browser).
 */
async function press(label, mouse = {}) {
  const { node, key } = linkIn(label);
  const event = {
    defaultPrevented: false,
    button: 0,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...mouse,
    currentTarget: { target: '' },
    nativeEvent: { button: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...mouse },
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {},
    persist() {},
  };
  const host = Platform.OS === 'web' ? node.findAll((n) => typeof n.type === 'string' && typeof n.props.onClick === 'function')[0] : null;
  if (Platform.OS === 'web') {
    if (host?.type !== 'a' || host.props.href !== node.props.href) throw new Error(`"${label}" draws no <a href> to click at ${path()}`);
  }
  await act(async () => {
    if (host) host.props.onClick(event);
    else node.props[key](event);
  });
  return event;
}

describe('the top bar on a tab', () => {
  test.each([
    ['Sites', '/map'],
    ['Logbook', '/logbook'],
    ['Field guide', '/field-guide'],
  ])('"%s" switches to %s from Home', async (label, to) => {
    await start('/');
    await press(label);
    expect(path()).toBe(to);
    expect(tabsCopies()).toBe(1);
  });

  test('"Home" and the logo go back to Home from another tab, and every section goes on from there', async () => {
    await start('/map');
    await press('Home');
    expect(path()).toBe('/');
    await press('Field guide');
    expect(path()).toBe('/field-guide');
    await press('ScubaGo, home');
    expect(path()).toBe('/');
    await press('Logbook');
    expect(path()).toBe('/logbook');
    await press('Sites');
    expect(path()).toBe('/map');
    expect(tabsCopies()).toBe(1);
  });

  test('the section on screen does nothing (its own view, ?show=dived, stays), and the others still go', async () => {
    await start('/map?show=dived');
    const before = app.getRootState();
    await press('Sites');
    expect(app.getRootState()).toBe(before);
    expect(path()).toBe('/map');
    expect(app.getParams()).toEqual({ show: 'dived' });
    await press('Logbook');
    expect(path()).toBe('/logbook');
    expect(tabsCopies()).toBe(1);
  });

  test('each is a real link, with its address for the browser, and a plain click on it goes there in the app', async () => {
    await start('/');
    expect(linkIn('Sites').node.props.href).toBe('/map');
    expect(linkIn('ScubaGo, home').node.props.href).toBe('/');
    const event = await press('Sites');
    expect(event.defaultPrevented).toBe(true);
    expect(path()).toBe('/map');
  });

  // (the web's: a phone has no modifier keys, and expo-router's Link follows every tap there)
  (Platform.OS === 'web' ? test : test.skip)('a Cmd, Ctrl, Shift or Alt click, or a middle click, is left to the browser (a new tab)', async () => {
    await start('/');
    const before = app.getRootState();
    for (const mouse of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      const event = await press('Sites', mouse);
      // (not taken: the browser does what it does with the link's address)
      expect(event.defaultPrevented).toBe(false);
      expect(app.getRootState()).toBe(before);
    }
  });
});

describe('a click on a link', () => {
  test('a tap or a plain left click is the app’s; one with Cmd, Ctrl, Shift or Alt, or another button, is the browser’s', () => {
    // A tap (native: no mouse at all), and a plain left click on the web (React's event, and the DOM's under it).
    expect(isPlainClick({ nativeEvent: { locationX: 4, locationY: 4 } })).toBe(true);
    expect(isPlainClick({ nativeEvent: { button: 0 } })).toBe(true);
    expect(isPlainClick({ button: 0 })).toBe(true);
    for (const mouse of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { button: 2 }]) {
      expect(isPlainClick({ nativeEvent: { button: 0, ...mouse } })).toBe(false);
    }
  });
});

describe('the top bar over the tabs', () => {
  test('from a page over the tabs, a section closes the page instead of stacking the tabs again, and the sections go on from the tab', async () => {
    await start('/');
    await open('/species/x');
    expect(path()).toBe('/species/x');
    await press('Field guide');
    expect(path()).toBe('/field-guide');
    expect(stack()).toEqual(['(tabs)']);
    expect(where()).toBe('__root*[(tabs)*[index,field-guide*]]');
    // Where the audit found the bar dead again: on the tab a section link had just landed on.
    await press('Sites');
    expect(path()).toBe('/map');
    expect(tabsCopies()).toBe(1);
  });

  test('from a page opened straight from a link (nothing under it), a section opens over it, Back comes back to it, and the sections go on', async () => {
    await start('/species/x');
    await press('Sites');
    expect(path()).toBe('/map');
    // (one copy of the tabs, over the page: the browser's Back, or Android's, comes back to the page)
    expect(stack()).toEqual(['species/[id]', '(tabs)']);
    await press('Home');
    expect(path()).toBe('/');
    expect(tabsCopies()).toBe(1);
    await act(async () => {
      router.back();
    });
    expect(path()).toBe('/species/x');
  });

  test('from a dialog over a tab, a section closes the dialog, and the sections go on from there', async () => {
    await start('/map');
    await open('/log/new');
    await press('Logbook');
    expect(path()).toBe('/logbook');
    expect(stack()).toEqual(['(tabs)']);
    await press('Field guide');
    expect(path()).toBe('/field-guide');
    expect(tabsCopies()).toBe(1);
  });

  test('from a dialog over a page over a tab, the logo closes both, back to Home, and the sections go on from there', async () => {
    await start('/logbook');
    await open('/species/x');
    await open('/log/new');
    await press('ScubaGo, home');
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
    expect(where()).toBe('__root*[(tabs)*[logbook,index*]]');
    await press('Logbook');
    expect(path()).toBe('/logbook');
    expect(tabsCopies()).toBe(1);
  });
});

describe('the top bar under a dialog with unsaved work (the keyboard reaches the bar under the scrim)', () => {
  test('Cancel leaves the dialog open as it was, with one copy of the tabs; asked again, Discard closes it on the section; the sections go on', async () => {
    await start('/map');
    await open('/dive/edit');
    const before = app.getRootState();
    await press('Logbook');
    expect(mockAsked).toEqual(['Discard this entry?']);
    // (round 1: the tabs were stacked over the open dialog, at /logbook, and Back led back into the dialog)
    expect(path()).toBe('/dive/edit');
    expect(stack()).toEqual(['(tabs)', 'dive/edit']);
    expect(app.getRootState()).toBe(before);
    mockAnswer = true;
    await press('Logbook');
    expect(mockAsked).toHaveLength(2);
    expect(path()).toBe('/logbook');
    expect(stack()).toEqual(['(tabs)']);
    await press('Field guide');
    expect(path()).toBe('/field-guide');
    expect(tabsCopies()).toBe(1);
    expect(mockAsked).toHaveLength(2);
  });

  test('Discard at once closes the dialog on the section the diver pressed, not the tab under it', async () => {
    mockAnswer = true;
    await start('/map');
    await open('/dive/edit');
    await press('Field guide');
    expect(mockAsked).toEqual(['Discard this entry?']);
    // (round 1: Discard took the tabs it had just stacked away, and left the diver on the dialog)
    expect(path()).toBe('/field-guide');
    expect(stack()).toEqual(['(tabs)']);
    await press('Sites');
    expect(path()).toBe('/map');
    expect(tabsCopies()).toBe(1);
  });

  test('the logo, under a dialog with unsaved work over a page over a tab: Discard closes both, back to Home', async () => {
    mockAnswer = true;
    await start('/logbook');
    await open('/species/x');
    await open('/dive/edit');
    await press('ScubaGo, home');
    expect(mockAsked).toHaveLength(1);
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
    await press('Sites');
    expect(path()).toBe('/map');
    expect(tabsCopies()).toBe(1);
  });

  test('under a dialog with unsaved work over a page opened from a link: Cancel leaves both; Discard opens the section over the page', async () => {
    await start('/species/x');
    await open('/dive/edit');
    await press('Sites');
    expect(mockAsked).toHaveLength(1);
    expect(path()).toBe('/dive/edit');
    expect(stack()).toEqual(['species/[id]', 'dive/edit']);
    mockAnswer = true;
    await press('Sites');
    expect(path()).toBe('/map');
    expect(stack()).toEqual(['species/[id]', '(tabs)']);
    await press('Logbook');
    expect(path()).toBe('/logbook');
    expect(tabsCopies()).toBe(1);
  });
});
