import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { Text } from 'react-native';
import { create } from 'react-test-renderer';

import { Screen } from '@/components/ui/screen';
import { sectionOf } from '@/components/ui/top-bar';
import { WebFrame } from '@/components/ui/web-frame';

jest.mock('@/global.css', () => ({}));
let mockDesktop = true;
jest.mock('@/hooks/use-layout', () => {
  const actual = jest.requireActual('@/hooks/use-layout');
  return { ...actual, useLayout: () => actual.layoutFor(mockDesktop ? 'wide' : 'compact'), useResponsive: (v) => actual.responsive(mockDesktop ? 'wide' : 'compact', v) };
});
let mockPath = '/field-guide';
jest.mock('expo-router', () => {
  const R = require('react');
  return {
    router: { push: jest.fn(), replace: jest.fn() },
    usePathname: () => mockPath,
    useIsFocused: () => true,
    // A link is its child, given the address (as expo-router's asChild does).
    Link: ({ children, href }) => R.cloneElement(children, { href }),
  };
});
// (where a section link goes is src/lib/sections.ts's, tested on expo-router's own navigators in top-bar-navigation.test.js)
const mockGoToSection = jest.fn();
jest.mock('@/lib/sections', () => ({ ...jest.requireActual('@/lib/sections'), useGoToSection: () => mockGoToSection }));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/lib/store', () => ({ useAppStore: (pick) => pick({ user: { id: 'u1', username: 'reefdiver' } }) }));

// Whether a screen is under the page drawn: WebFrame follows the stack's own state for it (the page is the route keyed 'this').
let mockUnder = true;
jest.mock('expo-router/react-navigation', () => ({
  useNavigationState: (select) => select({ routes: mockUnder ? [{ key: 'below' }, { key: 'this' }] : [{ key: 'this' }] }),
}));

let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; mockDesktop = true; mockUnder = true; });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });

const nav = (over = {}) => ({ canGoBack: () => true, goBack: jest.fn(), isFocused: () => true, ...over });
const render = async (el) => { await act(async () => { root = create(el); }); return root; };
const texts = () => root.root.findAllByType(Text).map((t) => [].concat(t.props.children).join(''));

test('on a website a modal route is a dialog: its title, a close button, the page under a scrim', async () => {
  const navigation = nav();
  await render(<WebFrame route={{ name: 'dive/count' }} navigation={navigation} options={{ title: 'Dives before ScubaGo' }}><Text>form</Text></WebFrame>);
  const dialog = root.root.findAll((n) => n.props.role === 'dialog' && n.props['aria-modal'] === true);
  expect(dialog.length).toBeGreaterThan(0);
  expect(texts()).toContain('Dives before ScubaGo');
  expect(texts()).toContain('form');
  const close = root.root.findAll((n) => n.props.accessibilityLabel === 'Close' && typeof n.props.onPress === 'function');
  // The scrim and the button both close it.
  expect(close.length).toBeGreaterThanOrEqual(2);
  await act(async () => close[close.length - 1].props.onPress());
  expect(navigation.goBack).toHaveBeenCalled();
});

test('on a phone the same route is the screen alone: no dialog, no top bar', async () => {
  mockDesktop = false;
  await render(<WebFrame route={{ name: 'dive/count' }} navigation={nav()} options={{ title: 'Dives before ScubaGo' }}><Text>form</Text></WebFrame>);
  expect(root.root.findAll((n) => n.props.role === 'dialog')).toHaveLength(0);
  expect(texts()).toEqual(['form']);
});

test('on a website every page has the top bar: the four sections, the current one marked, Log a dive and the diver', async () => {
  mockPath = '/species/whale-shark';
  await render(<WebFrame route={{ name: 'species/[id]' }} navigation={nav()} options={{ title: 'Whale Shark' }}><Text>page</Text></WebFrame>);
  expect(root.root.findAll((n) => n.props.role === 'banner').length).toBeGreaterThan(0);
  for (const label of ['Home', 'Sites', 'Logbook', 'Field guide', 'Log a dive']) expect(texts()).toContain(label);
  const current = root.root.findAll((n) => n.props['aria-current'] === 'page' && n.props.accessibilityLabel);
  expect(current.map((n) => n.props.accessibilityLabel)).toContain('Field guide');
  // Signed in: the diver's initial.
  expect(texts()).toContain('R');
});

test('the explorer has no top bar: it is the whole window', async () => {
  mockPath = '/explore';
  await render(<WebFrame route={{ name: '(tabs)' }} navigation={nav()} options={{}}><Text>ocean</Text></WebFrame>);
  expect(root.root.findAll((n) => n.props.role === 'banner')).toHaveLength(0);
});

test('a pushed page on a website starts with its back link and the actions its phone bar had, and ends with the footer', async () => {
  mockPath = '/species/whale-shark';
  const navigation = nav();
  await render(
    <WebFrame route={{ key: 'this', name: 'species/[id]' }} navigation={navigation} options={{ headerRight: () => <Text>more</Text> }}>
      <Screen><Text>body</Text></Screen>
    </WebFrame>,
  );
  const t = texts();
  expect(t).toContain('Back');
  expect(t).toContain('more');
  expect(t).toContain('How ScubaGo works');
  expect(t).toContain('Data & credits');
  expect(t.indexOf('Back')).toBeLessThan(t.indexOf('body'));
  const back = root.root.findAll((n) => n.props.accessibilityLabel === 'Back' && typeof n.props.onPress === 'function')[0];
  await act(async () => back.props.onPress());
  expect(navigation.goBack).toHaveBeenCalled();
});

test('opened from a link (nothing under it), a page goes back to its section', async () => {
  mockPath = '/site/richelieu-rock';
  mockUnder = false;
  await render(<WebFrame route={{ key: 'this', name: 'site/[id]' }} navigation={nav({ canGoBack: () => false })} options={{}}><Screen><Text>body</Text></Screen></WebFrame>);
  expect(texts()).toContain('Sites');
  expect(root.root.findAll((n) => n.props.accessibilityLabel === 'Back to Sites').length).toBeGreaterThan(0);
});

test('the section a page belongs to', () => {
  expect(sectionOf('/')).toBe('/');
  expect(sectionOf('/site/richelieu-rock')).toBe('/map');
  expect(sectionOf('/dive/abc')).toBe('/logbook');
  expect(sectionOf('/species/whale-shark')).toBe('/field-guide');
  expect(sectionOf('/rewards/islands')).toBe('/field-guide');
  expect(sectionOf('/you')).toBeNull();
});
