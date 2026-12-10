import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { router } from 'expo-router';
import { Try } from 'expo-router/build/views/Try';

import { AppError, ErrorScreen, ScreenError } from '@/components/error-screen';

// Where the failed screen is: a tab (the default here) or a page over the tabs.
let mockSegments = ['(tabs)'];
jest.mock('expo-router', () => ({ router: { replace: jest.fn() }, useSegments: () => mockSegments }));
// (going to a section is src/lib/sections.ts's, tested on expo-router's own navigators in section-navigation.test.js)
const mockGoToSection = jest.fn();
jest.mock('@/lib/sections', () => ({ ...jest.requireActual('@/lib/sections'), useGoToSection: () => mockGoToSection }));
jest.mock('@/global.css', () => ({}));
// The root layout, loaded for its exports only: what it pulls in at start-up is stood in for.
jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(async () => undefined), hideAsync: jest.fn(async () => undefined) }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('@/lib/store', () => ({ useAppStore: (select) => select({ init: async () => undefined, storageProblem: null }) }));
jest.mock('@/components/animated-icon', () => ({ AnimatedSplashOverlay: () => null }));
jest.mock('@/components/storage-problem', () => ({ StorageProblem: () => null }));

let root;
let consoleError;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  mockSegments = ['(tabs)'];
  // React and the screen itself report the error; the test only looks at what is drawn.
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  consoleError.mockRestore();
});

const texts = () => root.root.findAll((n) => typeof n.children?.[0] === 'string').map((n) => n.children.join(''));
const button = (title) => root.root.findAll((n) => n.props.title === title && typeof n.props.onPress === 'function')[0];

describe('the error screen', () => {
  test('a screen that fails says the log is safe, offers Try again and a way home, and shows what went wrong', async () => {
    const retry = jest.fn(async () => undefined);
    await act(async () => { root = create(<ScreenError error={new Error('Cannot read property name of undefined')} retry={retry} />); });
    expect(texts()).toContain('This page hit a snag');
    expect(texts().join(' ')).toMatch(/Your log is safe: nothing has been lost/);
    expect(texts()).toContain('Cannot read property name of undefined');
    await act(async () => button('Try again').props.onPress());
    expect(retry).toHaveBeenCalledTimes(1);
    await act(async () => button('Back to my home').props.onPress());
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(mockGoToSection).not.toHaveBeenCalled();
  });

  // A replace here swapped the page for a second copy of the tabs, stacked over the ones under it.
  test('on a page over the tabs, the way home closes the page back to Home rather than stacking the tabs again', async () => {
    mockSegments = ['species', '[id]'];
    await act(async () => { root = create(<ScreenError error={new Error('boom')} retry={jest.fn(async () => undefined)} />); });
    await act(async () => button('Back to my home').props.onPress());
    expect(mockGoToSection).toHaveBeenCalledWith('/');
    expect(router.replace).not.toHaveBeenCalled();
  });

  test('in a release build the error’s own words are not shown to the diver', async () => {
    const dev = global.__DEV__;
    global.__DEV__ = false;
    try {
      await act(async () => { root = create(<ScreenError error={new Error('Cannot read properties of undefined (reading name)')} retry={jest.fn(async () => undefined)} />); });
      expect(texts().join(' ')).not.toMatch(/Cannot read properties/);
      expect(texts()).toContain('This page hit a snag');
    } finally {
      global.__DEV__ = dev;
    }
  });

  test('the app failing as a whole has no navigator to go home with: only Try again', async () => {
    await act(async () => { root = create(<AppError error={new Error('boom')} retry={jest.fn(async () => undefined)} />); });
    expect(texts()).toContain('ScubaGo hit a snag');
    expect(button('Try again')).toBeDefined();
    expect(button('Back to my home')).toBeUndefined();
  });

  test('something thrown that is not an Error still draws', async () => {
    await act(async () => { root = create(<ErrorScreen error={'just a string'} retry={jest.fn(async () => undefined)} />); });
    expect(texts()).toContain('just a string');
  });

  test('inside expo-router’s boundary, a failing screen shows the card, and Try again draws the screen afresh', async () => {
    let fail = true;
    function Flaky() {
      if (fail) throw new Error('The sighting has no species');
      return <ScreenErrorProbe />;
    }
    await act(async () => { root = create(<Try catch={ScreenError}><Flaky /></Try>); });
    expect(texts()).toContain('This page hit a snag');
    expect(texts()).toContain('The sighting has no species');
    fail = false;
    await act(async () => button('Try again').props.onPress());
    expect(texts()).not.toContain('This page hit a snag');
    expect(root.root.findAll((n) => n.type === ScreenErrorProbe)).toHaveLength(1);
  });
});

function ScreenErrorProbe() {
  return null;
}

describe('the root layout', () => {
  test('gives every screen the calm error card, catches the app failing as a whole, and keeps three.js’s Clock notice off the screen', () => {
    const { LogBox } = require('react-native');
    const ignore = jest.spyOn(LogBox, 'ignoreLogs');
    const layout = require('@/app/_layout');
    expect(layout.unstable_settings.screenErrorBoundary).toBe(ScreenError);
    expect(typeof layout.ErrorBoundary).toBe('function');
    // In Expo Go this was a yellow warning bar every time a 3D scene opened.
    const patterns = ignore.mock.calls.flatMap(([list]) => list);
    expect(patterns.some((p) => p.test('THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.'))).toBe(true);
    // Only that one: other warnings still show.
    expect(patterns.some((p) => p.test('Each child in a list should have a unique "key" prop.'))).toBe(false);
  });
});
