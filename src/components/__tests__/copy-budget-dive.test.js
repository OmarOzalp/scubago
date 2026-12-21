import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { router } from 'expo-router';
import DivePageScreen from '@/app/dive/[id]';
import { screenTexts, screenWords } from '@/test-support/screen-words';

// A dive's page: at most 50 words in all (it was 104, then 75), and nothing about where the page is saved or when it was written
// when that is the day of the dive. The page's one title is the dive's number, set on the page itself, so the header shows none.
const BUDGET = 50;

let mockHeader;
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true), canDismiss: jest.fn(() => true) },
  useLocalSearchParams: () => ({ id: 'd1' }),
  Stack: { Screen: ({ options }) => { mockHeader = options; return options?.headerRight ? options.headerRight() : null; } },
}));
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, useReducedMotion: () => true, default: { View: require('react-native').View } }));
jest.mock('@/lib/confirm', () => ({ confirmAction: jest.fn(async () => true) }));
let mockDives = [];
let mockSightings = [];
jest.mock('@/lib/store', () => ({
  // Signed out, in a build with a server: where the old page said "Saved on this device only. Sign in to back it up".
  useAppStore: (select) => select({ sightings: mockSightings, user: null, backendEnabled: true, syncing: false, requestSync: jest.fn(), deleteDive: jest.fn() }),
  useAllSites: () => require('@/data/sites').SITES,
  useSiteById: () => (id) => require('@/data/sites').SITES_BY_ID.get(id),
  useMyDives: () => mockDives,
  useMyUserId: () => 'local',
}));

const dive = (over = {}) => ({
  id: 'd1', userId: 'local', number: 25, siteId: 'shark-yolanda', divedOn: '2026-03-12', timeIn: '07:50', bottomTimeMin: 47, maxDepthM: 24,
  synced: false, createdAt: '2026-03-12T12:00:00', ...over,
});
const sighting = (id, speciesId) => ({ id, userId: 'local', username: 'you', speciesId, siteId: 'shark-yolanda', sightedOn: '2026-03-12', diveId: 'd1', isDemo: false, synced: false, createdAt: '2026-03-12T10:00:00' });

let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockDives = [dive()];
  mockSightings = [sighting('a', 'reef-manta'), sighting('b', 'whale-shark')];
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });
const render = async () => { await act(async () => { root = create(<DivePageScreen />); }); };
const link = (label) => root.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];

describe('the dive page’s copy budget', () => {
  test('stays within the budget, milestone bookplate and all', async () => {
    await render();
    expect(screenWords(root.toJSON())).toBeLessThanOrEqual(BUDGET);
  });

  test('says nothing about where the page is saved, and nothing about when it was written on the day of the dive', async () => {
    await render();
    const text = screenTexts(root.toJSON()).join(' | ');
    expect(text).not.toMatch(/Saved on this device|Sign in to back it up|Written in ScubaGo|Written /);
  });

  test('an old page written later says when, and an edited one says so', async () => {
    mockDives = [dive({ createdAt: '2026-04-02T12:00:00', updatedAt: '2026-04-03T12:00:00' })];
    await render();
    expect(screenTexts(root.toJSON()).join(' | ')).toMatch(/Written .*2026 · edited .*2026/);
  });

  test('signing is one link beside the buddy’s name, and the page explains nothing', async () => {
    await render();
    const texts = screenTexts(root.toJSON());
    expect(texts).toContain('Ask for a signature');
    expect(link('Ask your buddy to sign this page')).toBeDefined();
    expect(texts.join(' ')).not.toMatch(/No signatures yet|certifications|About signatures/);
    await act(async () => link('Ask your buddy to sign this page').props.onPress());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/dive/sign', params: { id: 'd1' } });
  });

  test('conditions and gear are one line until it is opened', async () => {
    mockDives = [dive({ entry: 'boat', gas: 'nitrox', o2Percent: 32, weightKg: 6, rating: 4 })];
    await render();
    const line = root.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === 'Conditions and gear')[0];
    expect(screenTexts(root.toJSON()).join(' ')).not.toContain('Boat');
    await act(async () => line.props.onPress());
    expect(screenTexts(root.toJSON())).toEqual(expect.arrayContaining(['Entry', 'Boat', 'Gas', 'Nitrox 32%', 'Weight', '6 kg', 'Rating']));
  });

  test('a page with no depth or time has a small “Add depth and time” link that opens the edit, not a yellow note', async () => {
    mockDives = [dive({ maxDepthM: undefined, bottomTimeMin: undefined })];
    await render();
    expect(screenTexts(root.toJSON()).join(' ')).not.toMatch(/No depth or time on this page yet/);
    const [link] = root.root.findAll((n) => n.props.accessibilityLabel === 'Add depth and time' && typeof n.props.onPress === 'function');
    await act(async () => link.props.onPress());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/dive/edit', params: { id: 'd1' } });
  });

  test('“Seen on this dive” has one heading, with no count above it, and marks the animals first logged on it', async () => {
    mockSightings = [sighting('a', 'reef-manta'), sighting('b', 'whale-shark'), { ...sighting('z', 'whale-shark'), diveId: 'd0', sightedOn: '2026-01-02' }];
    await render();
    const texts = screenTexts(root.toJSON());
    expect(texts).toContain('Seen on this dive');
    expect(texts.join(' ')).not.toMatch(/\d+ sightings?\b/);
    // The manta was new that day; the whale shark had been logged on an earlier dive.
    expect(link('Reef Manta Ray, the first time you logged it, Uncommon')).toBeDefined();
    expect(link('Whale Shark, Rare')).toBeDefined();
  });

  test('the number is the page’s title, not the header’s too, and the animals do not each say “Only you”', async () => {
    mockSightings = [{ ...sighting('a', 'reef-manta'), visibility: 'private' }, { ...sighting('b', 'whale-shark'), visibility: 'private' }];
    await render();
    // (the window's title, and what a screen reader calls the screen)
    expect(mockHeader.title).toBe('Dive 25');
    expect(mockHeader.headerTitle).toBe('');
    expect(screenTexts(root.toJSON()).join(' ')).toMatch(/Dive\s*25/);
    expect(screenTexts(root.toJSON()).join(' ')).not.toContain('Only you');
  });
});
