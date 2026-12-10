// A pushed page on a website starts with a back link (WebFrame, the root stack's screenLayout on the web). Over the tabs it says
// "Back" and goes back to the page under it; opened straight from a link, with nothing under it, it names the page's section and
// puts that section in its place. The frame read `navigation.canGoBack()` while drawing, and a page drawn as it was pushed read
// the stack from before the push and kept that answer: every page opened in the app said "Back to Field guide" (or its own
// section), and swapped itself for a second copy of the tabs over the first. These run the real WebFrame in expo-router's own
// navigators, at a website's width.
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { Platform, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';

import TabLayout from '@/app/(tabs)/_layout';
import { Screen } from '@/components/ui/screen';
import { WebFrame } from '@/components/ui/web-frame';
import { renderRouter } from '@/test-support/render-router';

jest.mock('@/global.css', () => ({}));
jest.mock('@/components/icon', () => ({ Icon: () => null }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('@/lib/store', () => ({ useAppStore: (select) => select({ ready: true, user: null }) }));
// A website (wide): the top bar, and a page's own back link.
jest.mock('@/hooks/use-layout', () => {
  const actual = jest.requireActual('@/hooks/use-layout');
  return { ...actual, useLayout: () => actual.layoutFor('wide'), useResponsive: (v) => actual.responsive('wide', v) };
});

const Tab = (name) =>
  function TabScreen() {
    return (
      <View>
        <Text>{name}</Text>
      </View>
    );
  };
const Page = () => (
  <Screen kind="pushed">
    <Text>page</Text>
  </Screen>
);
const routes = {
  _layout: () => (
    <Stack screenOptions={{ headerShown: false }} screenLayout={(props) => <WebFrame {...props} />}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  ),
  '(tabs)/_layout': TabLayout,
  '(tabs)/index': Tab('index'),
  '(tabs)/map': Tab('map'),
  '(tabs)/logbook': Tab('logbook'),
  '(tabs)/field-guide': Tab('field-guide'),
  '(tabs)/explore': Tab('explore'),
  'species/[id]': Page,
  'site/[id]': Page,
};

let app;
afterEach(async () => {
  if (app) await app.unmount();
  app = null;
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
/** The root stack's screens, bottom to top (under expo-router's own __root). */
const stack = () => app.getRootState().routes[0].state.routes.map((r) => r.name);

/** The back link at the top of the page on screen (the last one drawn: pages under it keep theirs). */
function backLink() {
  const links = app.renderer.root.findAll(
    (n) => typeof n.type !== 'string' && n.props.accessibilityRole === 'link' && typeof n.props.onPress === 'function' && /^Back/.test(n.props.accessibilityLabel ?? ''),
  );
  const link = links.at(-1);
  if (!link) throw new Error(`no back link at ${path()}`);
  return link;
}
async function pressBack() {
  await act(async () => {
    backLink().props.onPress();
  });
}

describe('a pushed page’s back link on a website', () => {
  test('on a page opened in the app it says "Back" and goes back to the page under it: one copy of the tabs', async () => {
    await start('/field-guide');
    await open('/species/x');
    expect(backLink().props.accessibilityLabel).toBe('Back');
    await pressBack();
    expect(path()).toBe('/field-guide');
    expect(stack()).toEqual(['(tabs)']);
  });

  test('on a page over a page it goes back one page at a time, each saying "Back"', async () => {
    await start('/map');
    await open('/site/blue-corner');
    expect(backLink().props.accessibilityLabel).toBe('Back');
    await open('/species/x');
    expect(backLink().props.accessibilityLabel).toBe('Back');
    await pressBack();
    expect(path()).toBe('/site/blue-corner');
    expect(backLink().props.accessibilityLabel).toBe('Back');
    await pressBack();
    expect(path()).toBe('/map');
    expect(stack()).toEqual(['(tabs)']);
  });

  test('opened straight from a link it names its section and becomes it; a page opened from there says "Back"', async () => {
    await start('/species/x');
    expect(backLink().props.accessibilityLabel).toBe('Back to Field guide');
    await pressBack();
    expect(path()).toBe('/field-guide');
    expect(stack()).toEqual(['(tabs)']);
    await open('/species/y');
    expect(backLink().props.accessibilityLabel).toBe('Back');
    await pressBack();
    expect(path()).toBe('/field-guide');
    expect(stack()).toEqual(['(tabs)']);
  });
});
