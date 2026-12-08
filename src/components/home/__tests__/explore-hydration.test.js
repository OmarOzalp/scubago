import { afterEach, beforeAll, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { renderToString } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { Dimensions } from 'react-native';
import { useWindowSize } from '@/app/(tabs)/explore';
import { DemoBannerHeight } from '@/components/demo/demo-banner';

// A page opened straight at /explore on the web: the explorer's HTML is rendered ahead with a window of 0 x 0, then hydrated in the browser
// (react-dom's own server render and hydration, the way the web export does it). The screen's size must come out as the HTML had it while
// hydrating, then the real one, less the demo banner (the explorer was 0 x 0 for good, a blank page, when the two differed while hydrating).
// Only the size hook is rendered: the screen around it is the native renderer's (explore-screen.test.js).
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gesture-handler', () => ({ Gesture: {}, GestureDetector: ({ children }) => children, GestureHandlerRootView: ({ children }) => children }));
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => false }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => ({}), useIsFocused: () => true, useFocusEffect: () => {} }));
jest.mock('@/components/home/sanctuary-scene', () => ({ SanctuaryScene: () => null }));
jest.mock('@/components/home/three/explorer-camera', () => ({ ExplorerCamera: () => null }));
jest.mock('@/components/home/three/tap-target', () => ({ tapScaleAt: () => 1 }));
jest.mock('@/components/home/three/sanctuary-environment', () => ({ WATER: { island: '#88ccc4' } }));

/** The size the explorer is drawn at, written where the HTML (and the hydrated page) can be read. */
function Probe() {
  const { width, height } = useWindowSize();
  return <div id="explorer" data-size={`${width}x${height}`} />;
}
const page = (banner) => <DemoBannerHeight.Provider value={banner}><Probe /></DemoBannerHeight.Provider>;

// A browser's document for react-dom to hydrate in (jest's jsdom environment can't host react-native's own test set-up, so the page is a
// jsdom of its own, its globals lent to this test's).
let hydrateRoot;
beforeAll(() => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  for (const key of Object.getOwnPropertyNames(dom.window)) if (!(key in global)) { try { global[key] = dom.window[key]; } catch { /* read-only */ } }
  global.document = dom.window.document;
  ({ hydrateRoot } = require('react-dom/client'));
});

let container, root, errors;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  errors = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  container.remove();
  errors.mockRestore();
});
const size = () => container.querySelector('#explorer').getAttribute('data-size');

test('loaded straight at /explore with the demo banner, the HTML is 0 x 0 and the page hydrates to the window less the banner, with no mismatch', async () => {
  const window = Dimensions.get('window');
  container.innerHTML = renderToString(page(81));
  expect(size()).toBe('0x0');
  await act(async () => { root = hydrateRoot(container, page(81)); });
  expect(size()).toBe(`${window.width}x${window.height - 81}`);
  // (no hydration mismatch: the first render while hydrating is the HTML's)
  expect(errors.mock.calls.filter(([message]) => /hydrat/i.test(String(message)))).toEqual([]);
});

test('with the banner up but not yet measured it stays 0 x 0 until it is, then is sized once, less the banner', async () => {
  const window = Dimensions.get('window');
  container.innerHTML = renderToString(page(null));
  await act(async () => { root = hydrateRoot(container, page(null)); });
  // (hydrated, but the banner's height is not known: not the window's height, to be shrunk a frame later)
  expect(size()).toBe('0x0');
  await act(async () => root.render(page(81)));
  expect(size()).toBe(`${window.width}x${window.height - 81}`);
});

test('without the banner the page hydrates to the whole window', async () => {
  const window = Dimensions.get('window');
  container.innerHTML = renderToString(page(0));
  expect(size()).toBe('0x0');
  await act(async () => { root = hydrateRoot(container, page(0)); });
  expect(size()).toBe(`${window.width}x${window.height}`);
});
