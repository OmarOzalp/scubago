// The web's top bar (src/components/ui/top-bar.tsx) must change section from a tab, and close back to a section from a page or
// a dialog stacked over the tabs, without stacking a second copy of the tabs. In expo-router 58 a <Link dismissTo> pressed on a tab
// is aimed at the tab navigator, which has no POP_TO, so it did nothing: every section link and the logo were dead on the website.
// These run the app's real TabLayout and TopBar in expo-router's own navigators.
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { Platform, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';

import TabLayout from '@/app/(tabs)/_layout';
import { TopBar } from '@/components/ui/top-bar';
import { renderRouter } from '@/test-support/render-router';

jest.mock('@/components/icon', () => ({ Icon: () => null }));
jest.mock('@/lib/store', () => ({ useAppStore: (select) => select({ ready: true, user: null }) }));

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

const routes = {
  _layout: () => (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="log/new" options={{ presentation: 'modal' }} />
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
  you: () => <Text>you</Text>,
};

let app;
afterEach(async () => {
  if (app) await app.unmount();
  app = null;
});

const start = async (url) => {
  app = await renderRouter(routes, { initialUrl: url });
};
const path = () => app.getPathname();
/** How many (tabs) groups the navigators hold: a section link must never stack a second one. */
const tabsCopies = () => (app.describe().match(/\(tabs\)/g) ?? []).length;

/** A plain left click (web) or a tap (native) on the top bar's link with this label, in the last-drawn bar (the focused screen's). */
async function press(label) {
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
  const event = {
    defaultPrevented: false,
    button: 0,
    currentTarget: { target: '' },
    nativeEvent: { button: 0 },
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {},
    persist() {},
  };
  await act(async () => {
    node.props[key](event);
  });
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

  test('"Home" and the logo go back to Home from another tab', async () => {
    await start('/map');
    await press('Home');
    expect(path()).toBe('/');
    await press('Field guide');
    expect(path()).toBe('/field-guide');
    await press('ScubaGo, home');
    expect(path()).toBe('/');
    expect(tabsCopies()).toBe(1);
  });

  test('the current section does nothing', async () => {
    await start('/logbook');
    await press('Logbook');
    expect(path()).toBe('/logbook');
    expect(tabsCopies()).toBe(1);
  });
});

describe('the top bar over the tabs', () => {
  test('from a page over the tabs, a section closes the page instead of stacking the tabs again', async () => {
    await start('/');
    await act(async () => {
      router.push('/species/x');
    });
    expect(path()).toBe('/species/x');
    await press('Field guide');
    expect(path()).toBe('/field-guide');
    expect(tabsCopies()).toBe(1);
    expect(app.describe()).not.toContain('species');
  });

  test('from a page opened straight from a link (nothing under it), a section lands on the tabs', async () => {
    await start('/species/x');
    await press('Sites');
    expect(path()).toBe('/map');
    expect(tabsCopies()).toBe(1);
  });

  test('from a dialog over the tabs, a section closes the dialog', async () => {
    await start('/map');
    await act(async () => {
      router.push('/log/new');
    });
    await press('Logbook');
    expect(path()).toBe('/logbook');
    expect(tabsCopies()).toBe(1);
  });
});
