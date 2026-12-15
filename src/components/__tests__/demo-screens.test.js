/**
 * The demo log on screen: Home offers it only on a first run, signed out and with nothing logged; the
 * banner says so on every screen with the way out; screens that sign in or change the log ask to
 * leave the demo first.
 */
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { Text } from 'react-native';
import { create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import HomeScreen from '@/app/(tabs)/index';
import { DemoFrame } from '@/components/demo/demo-banner';
import { DemoGate } from '@/components/demo/leave-demo-first';

jest.mock('@/global.css', () => ({}));
jest.mock('react-native-reanimated', () => ({ __esModule: true, useReducedMotion: () => true, default: { View: require('react-native').View } }));
jest.mock('react-native-safe-area-context', () => {
  const { createContext } = require('react');
  return { SafeAreaInsetsContext: createContext({ top: 20, bottom: 0, left: 0, right: 0 }), useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false } }));
// (going to a section is src/lib/sections.ts's, tested on expo-router's own navigators in section-navigation.test.js)
const mockGoToSection = jest.fn();
jest.mock('@/lib/sections', () => ({ ...jest.requireActual('@/lib/sections'), useGoToSection: () => mockGoToSection }));
jest.mock('@/components/home/sanctuary-scene', () => ({ SanctuaryScene: () => null }));
jest.mock('@/components/home/home-editor', () => ({ HomeEditor: () => null }));
jest.mock('@/components/home/three/sanctuary-environment', () => ({ WATER: { island: '#88ccc4', kelp: '#88ccc4', volcanic: '#88ccc4', mangrove: '#88ccc4', wreck: '#88ccc4' } }));
jest.mock('@/hooks/use-home-preferences', () => ({ useHomePreferences: () => ({ loading: false, preferences: { name: 'My island' }, error: '', saving: false, save: async () => true }) }));
jest.mock('@/hooks/use-scene-active', () => ({ useSceneActive: () => false, useSceneVisible: () => false }));
jest.mock('@/hooks/use-discovery-moments', () => ({
  useDiscoveryMoments: ({ level }) => ({ now: null, featured: [], waiting: [], level, loading: false, onArrived: () => {}, tag: null, banner: null, note: null, busy: false }),
}));
jest.mock('@/lib/macro-life', () => ({ macroResidents: () => [] }));
jest.mock('@/lib/swimming', () => ({ noneSwim: () => true }));

let mockState;
let mockSightings = [];
let mockDives = [];
jest.mock('@/lib/store', () => {
  const useAppStore = (select) => select(mockState);
  useAppStore.getState = () => mockState;
  return {
    useAppStore,
    useMySightings: () => mockSightings,
    useMyDives: () => mockDives,
    useMyUserId: () => 'local',
    useNextDiveNumber: () => 1,
  };
});

let root;
beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockSightings = [];
  mockDives = [];
  mockState = { ready: true, backendEnabled: true, user: null, demo: false, enterDemo: jest.fn(async () => undefined), leaveDemo: jest.fn(async () => undefined) };
  router.push.mockClear();
  mockGoToSection.mockClear();
  await AsyncStorage.clear();
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });

const render = async (node) => { await act(async () => { root = create(node); }); };
const texts = () => root.root.findAll((n) => n.type === Text).map((n) => [n.props.children].flat().join(''));
const byTitle = (title) => root.root.findAll((n) => typeof n.props.onPress === 'function' && n.findAll((c) => c.type === Text && [c.props.children].flat().join('') === title).length > 0)[0];
const press = async (node) => { await act(async () => node.props.onPress()); };

describe('Home’s offer of the demo log', () => {
  test('sits beside “Log your first dive” on a first run, signed out, and opens the demo', async () => {
    await render(<HomeScreen />);
    expect(texts()).toEqual(expect.arrayContaining(['Log your first dive', 'Explore a demo log']));
    await press(byTitle('Explore a demo log'));
    expect(mockState.enterDemo).toHaveBeenCalledTimes(1);
  });

  test('is never offered to a diver with a log of their own', async () => {
    mockDives = [{ id: 'd1', userId: 'local', number: 1, siteId: 'shark-yolanda', divedOn: '2026-03-12' }];
    await render(<HomeScreen />);
    expect(texts()).not.toContain('Explore a demo log');
    await act(async () => root.unmount());
    mockDives = [];
    mockSightings = [{ id: 's1', userId: 'local', username: 'you', speciesId: 'reef-manta', siteId: 'shark-yolanda', sightedOn: '2026-03-12', isDemo: false, synced: true, createdAt: '2026-03-12T10:00:00Z' }];
    await render(<HomeScreen />);
    expect(texts()).not.toContain('Explore a demo log');
  });

  test('is not offered to a signed-in diver, even with an empty log', async () => {
    mockState.user = { id: 'uid-a', username: 'alice' };
    await render(<HomeScreen />);
    expect(texts()).toContain('Log your first dive');
    expect(texts()).not.toContain('Explore a demo log');
  });
});

describe('the banner', () => {
  test('shows on every screen while the demo is on, with the way out and sign-in', async () => {
    mockState.demo = true;
    await render(<DemoFrame><Text>a screen</Text></DemoFrame>);
    expect(texts()).toEqual(['You’re exploring a demo log', 'Sign in', 'Start your own log', 'a screen']);
    await press(byTitle('Start your own log'));
    expect(mockState.leaveDemo).toHaveBeenCalledTimes(1);
    expect(mockGoToSection).toHaveBeenCalledWith('/');
    await press(byTitle('Sign in'));
    expect(router.push).toHaveBeenCalledWith('/auth');
  });

  test('is not there otherwise; while on, it takes the status bar’s room and the screens under it leave none', async () => {
    const { SafeAreaInsetsContext } = require('react-native-safe-area-context');
    const Probe = () => <Text>{`top ${React.useContext(SafeAreaInsetsContext).top}`}</Text>;
    await render(<DemoFrame><Probe /></DemoFrame>);
    expect(texts()).toEqual(['top 20']);
    mockState = { ...mockState, demo: true };
    await act(async () => root.update(<DemoFrame><Probe /></DemoFrame>));
    expect(texts()).toEqual(['You’re exploring a demo log', 'Sign in', 'Start your own log', 'top 0']);
  });
});

describe('screens that sign in or change the log', () => {
  test('ask to leave the demo first, and show themselves once it is left', async () => {
    mockState.demo = true;
    await render(<DemoGate purpose="log"><Text>the log flow</Text></DemoGate>);
    expect(texts()).not.toContain('the log flow');
    expect(texts()).toContain('Leave the demo to log a dive');
    await press(byTitle('Leave the demo and log a dive'));
    expect(mockState.leaveDemo).toHaveBeenCalledTimes(1);
    mockState = { ...mockState, demo: false };
    await act(async () => root.update(<DemoGate purpose="log"><Text>the log flow</Text></DemoGate>));
    expect(texts()).toEqual(['the log flow']);
  });

  test('“Keep exploring” goes back without leaving', async () => {
    mockState.demo = true;
    await render(<DemoGate purpose="sign-in"><Text>sign in</Text></DemoGate>);
    expect(texts()).toContain('Leave the demo to sign in');
    await press(byTitle('Keep exploring'));
    expect(mockState.leaveDemo).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});
