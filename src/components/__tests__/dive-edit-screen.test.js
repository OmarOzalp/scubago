import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { ScrollView, TextInput } from 'react-native';
import { create } from 'react-test-renderer';
import EditDiveScreen from '@/app/dive/edit';
import { confirmAction } from '@/lib/confirm';
import { router } from 'expo-router';

let mockOptions = null;
let mockGuard = null;
const mockDisable = jest.fn();
let mockNavigation = null;
let mockState = null;

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => ({ id: 'd-26' }),
  useNavigation: () => mockNavigation,
  // (the discard guard tells the way to a section which screen asks: src/lib/sections.ts)
  useRoute: () => ({ key: 'screen-1' }),
  Stack: { Screen: ({ options }) => { mockOptions = { ...mockOptions, ...options }; return null; } },
}));
jest.mock('expo-router/react-navigation', () => ({
  // As in expo-router: the hook hands back the way to lift the block, and `repeat` lifts it and sends the action again.
  usePreventRemove: (preventRemove, callback) => { mockGuard = { preventRemove, callback }; return mockDisable; },
}));
jest.mock('@/global.css', () => ({}));
jest.mock('@/components/external-link', () => ({ ExternalLink: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/lib/confirm', () => ({ confirmAction: jest.fn(async () => true) }));
jest.mock('@/lib/store', () => ({
  useAppStore: (select) => select(mockState),
  useAllSites: () => require('@/data/sites').SITES,
  useSiteById: () => (id) => require('@/data/sites').SITES_BY_ID.get(id),
  useMyDives: () => mockState.dives,
  useMyUserId: () => 'local',
}));

const SITE = require('@/data/sites').SITES.find((s) => s.name === 'Blue Corner');

let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockOptions = null;
  mockGuard = null;
  mockNavigation = { dispatch: jest.fn() };
  mockState = {
    ready: true,
    user: null,
    sightings: [],
    dives: [{ id: 'd-26', userId: 'local', number: 26, siteId: SITE.id, divedOn: '2026-10-16', maxDepthM: 28, synced: true, createdAt: '2026-10-16T10:00:00Z' }],
    updateDive: jest.fn(async () => {}),
  };
  jest.clearAllMocks();
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });

const render = async () => { await act(async () => { root = create(<EditDiveScreen />); }); };
const byTitle = (title) => root.root.findAll((n) => n.props.title === title && typeof n.props.onPress === 'function')[0];
const press = async (node) => { await act(async () => node.props.onPress()); };
const field = (label) => root.root.findAll((n) => n.type === TextInput && n.props.accessibilityLabel === label)[0];
const typeInto = async (label, text) => { await act(async () => field(label).props.onChangeText(text)); };
const changeSite = () => root.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Change the site') && typeof n.props.onPress === 'function')[0];

describe('the site picker on the edit page', () => {
  test('Back from "Choose the site" closes the picker, not the screen, and keeps the edits', async () => {
    await render();
    await typeInto('Max depth (m)', '31');
    await press(changeSite());
    expect(mockOptions.title).toBe('Choose the site');
    const back = mockOptions.headerLeft({ tintColor: '#000' }).props;
    expect(back.label).toBe('Back to No. 26');
    await act(async () => back.onPress());
    expect(router.back).not.toHaveBeenCalled();
    // Back on the page, with what was typed still there, and the navigator's own arrow again.
    expect(mockOptions.title).toBe('Edit page');
    expect(mockOptions.headerLeft).toBeUndefined();
    expect(field('Max depth (m)').props.value).toBe('31');
  });

  test('Android’s back does the same, and lets go when the picker isn’t open', async () => {
    const { BackHandler, Platform } = require('react-native');
    const original = Platform.OS;
    Platform.OS = 'android';
    const listeners = [];
    const add = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => { listeners.push(handler); return { remove: jest.fn() }; });
    try {
      await render();
      let handled;
      await act(async () => { handled = listeners.at(-1)(); });
      expect(handled).toBe(false);
      await press(changeSite());
      await act(async () => { handled = listeners.at(-1)(); });
      expect(handled).toBe(true);
      expect(mockOptions.title).toBe('Edit page');
    } finally {
      add.mockRestore();
      Platform.OS = original;
    }
  });
});

describe('leaving the edit page', () => {
  test('is free until something is changed, then asks, and leaves only when the diver says so', async () => {
    await render();
    expect(mockGuard.preventRemove).toBe(false);
    await typeInto('Max depth (m)', '31');
    expect(mockGuard.preventRemove).toBe(true);

    const action = { type: 'POP' };
    const repeat = () => mockNavigation.dispatch(action);
    confirmAction.mockResolvedValueOnce(false);
    await act(async () => { mockGuard.callback({ data: { action }, repeat }); });
    expect(confirmAction).toHaveBeenCalledWith(expect.objectContaining({ title: 'Discard your changes?', destructive: true }));
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    expect(mockGuard.preventRemove).toBe(true);
    confirmAction.mockResolvedValueOnce(true);
    await act(async () => { mockGuard.callback({ data: { action }, repeat }); });
    expect(mockNavigation.dispatch).toHaveBeenCalledWith(action);
    expect(mockGuard.preventRemove).toBe(false);
  });

  test('a change put back as it was is no change', async () => {
    await render();
    await typeInto('Max depth (m)', '31');
    await typeInto('Max depth (m)', '28');
    expect(mockGuard.preventRemove).toBe(false);
  });

  test('a changed site counts', async () => {
    await render();
    await press(changeSite());
    const other = require('@/data/sites').SITES.find((s) => s.id !== SITE.id);
    await act(async () => {
      root.root.findByType(require('@/components/site-picker').SitePicker).props.onPick(other);
    });
    expect(mockGuard.preventRemove).toBe(true);
  });

  test('saving closes the page without the question', async () => {
    await render();
    await typeInto('Max depth (m)', '31');
    await press(byTitle('Save changes'));
    expect(mockState.updateDive).toHaveBeenCalledWith('d-26', expect.objectContaining({ maxDepthM: 31 }));
    expect(router.back).toHaveBeenCalledTimes(1);
    // The block is lifted before the close, so the navigator lets it through without the question.
    expect(mockDisable).toHaveBeenCalledTimes(1);
    expect(mockDisable.mock.invocationCallOrder[0]).toBeLessThan(router.back.mock.invocationCallOrder[0]);
    expect(mockGuard.preventRemove).toBe(false);
    expect(confirmAction).not.toHaveBeenCalled();
  });
});

describe('a problem on the edit page', () => {
  const inside = (parent, text) => parent.findAll((n) => n.children?.join?.('') === text).length > 0;
  const texts = () => root.root.findAll((n) => typeof n.children?.[0] === 'string').map((n) => n.children.join(''));
  const bars = () => root.root.findAll((n) => n.type?.name === 'BottomBar');

  test('Save changes is pinned under the page', async () => {
    await render();
    const save = byTitle('Save changes');
    expect(root.root.findAllByType(ScrollView).every((scroll) => scroll.findAll((n) => n === save).length === 0)).toBe(true);
    expect(bars().some((bar) => bar.findAll((n) => n === save).length > 0)).toBe(true);
  });

  test('something typed that is not a number is said under its field, which is focused', async () => {
    await render();
    await typeInto('Max depth (m)', '28m');
    await press(byTitle('Save changes'));
    expect(mockState.updateDive).not.toHaveBeenCalled();
    const scroll = root.root.findAllByType(ScrollView)[0];
    expect(inside(scroll, 'Maximum depth has to be a number.')).toBe(true);
    expect(bars().some((bar) => inside(bar, 'Maximum depth has to be a number.'))).toBe(false);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(field('Max depth (m)').instance.focus).toHaveBeenCalled();
    await typeInto('Max depth (m)', '28');
    expect(texts()).not.toContain('Maximum depth has to be a number.');
  });

  test('a check by the log is under its field too, and one about the page as a whole is above the button', async () => {
    mockState.updateDive = jest.fn(async () => { throw new Error('Maximum depth has to be between 0 and 350.'); });
    await render();
    await typeInto('Max depth (m)', '500');
    await press(byTitle('Save changes'));
    expect(inside(root.root.findAllByType(ScrollView)[0], 'Maximum depth has to be between 0 and 350.')).toBe(true);

    mockState.updateDive = jest.fn(async () => { throw new Error('Could not save the page'); });
    await typeInto('Max depth (m)', '30');
    await press(byTitle('Save changes'));
    expect(bars().some((bar) => inside(bar, 'Could not save the page'))).toBe(true);
  });
});
