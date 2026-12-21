import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { Modal } from 'react-native';
import { create } from 'react-test-renderer';
import { router } from 'expo-router';
import DivePageScreen from '@/app/dive/[id]';

// The header's buttons are drawn by the navigator; here the screen's own options are drawn in its place.
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ id: 'd1' }),
  Stack: { Screen: ({ options }) => (options?.headerRight ? options.headerRight() : null) },
}));
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, useReducedMotion: () => true, default: { View: require('react-native').View } }));
jest.mock('@/lib/confirm', () => ({ confirmAction: jest.fn(async () => true) }));
let mockDives = [];
let mockSightings = [];
jest.mock('@/lib/store', () => ({
  useAppStore: (select) => select({ sightings: mockSightings, user: null, backendEnabled: false, deleteDive: jest.fn() }),
  useAllSites: () => require('@/data/sites').SITES,
  useSiteById: () => (id) => require('@/data/sites').SITES_BY_ID.get(id),
  useMyDives: () => mockDives,
  useMyUserId: () => 'local',
}));

const dive = (over = {}) => ({ id: 'd1', userId: 'local', number: 87, siteId: 'shark-yolanda', divedOn: '2026-03-12', maxDepthM: 28, centreName: 'Red Sea Divers', notes: 'Notes only for me', synced: true, createdAt: '2026-03-12T12:00:00Z', ...over });
const sighting = (id, speciesId, over = {}) => ({ id, userId: 'local', username: 'you', speciesId, siteId: 'shark-yolanda', sightedOn: '2026-03-12', diveId: 'd1', isDemo: false, synced: true, createdAt: '2026-03-12T10:00:00Z', ...over });

let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; mockDives = [dive()]; mockSightings = []; });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });

const render = async () => { await act(async () => { root = create(<DivePageScreen />); }); };
const shareButton = () => root.root.findAll((n) => n.props.accessibilityHint === 'Shows a picture of this logbook page to share' && typeof n.props.onPress === 'function');
const texts = () => root.root.findAll((n) => typeof n.children?.[0] === 'string').map((n) => n.children.join(''));
const button = (label) => root.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
const titled = (title) => root.root.findAll((n) => n.props.title === title && typeof n.props.onPress === 'function');

describe('the dive page’s Share button', () => {
  test('is in the page’s header, and opens that dive’s card without its notes or its private sightings', async () => {
    mockSightings = [sighting('a', 'reef-manta'), sighting('b', 'whale-shark', { visibility: 'private' })];
    await render();
    expect(shareButton().length).toBeGreaterThan(0);
    await act(async () => shareButton()[0].props.onPress());
    expect(root.root.findAllByType(Modal)).toHaveLength(1);
    const shown = texts();
    expect(shown).toEqual(expect.arrayContaining(['Share this dive', 'Not verified', '1 private sighting is left off this card.']));
    // The page behind lists every animal and the notes (it is the diver's own); the card in the preview has only the shared animal and no notes.
    // (on the page a name may have "first" written after it)
    expect(shown.filter((t) => t.startsWith('Reef Manta Ray'))).toHaveLength(2);
    expect(shown.filter((t) => t.startsWith('Whale Shark'))).toHaveLength(1);
    expect(shown.filter((t) => t === 'Notes only for me')).toHaveLength(1);
  });

  test('is not there when the page isn’t in the diver’s log', async () => {
    mockDives = [];
    await render();
    expect(shareButton()).toHaveLength(0);
  });
});

describe('the dive page’s actions', () => {
  test('Edit is a header button, and there is no Edit or Share button left at the foot of the page', async () => {
    await render();
    expect(button('Edit page').length).toBeGreaterThan(0);
    await act(async () => button('Edit page')[0].props.onPress());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/dive/edit', params: { id: 'd1' } });
    expect(titled('Edit page')).toHaveLength(0);
    expect(titled('Share this page')).toHaveLength(0);
  });

  test('signing is a link on the page, whether or not the page is signed', async () => {
    await render();
    expect(button('Ask your buddy to sign this page').length).toBeGreaterThan(0);
    await act(async () => root.unmount());
    mockDives = [dive({ signature: { name: 'Maya', svg: '<svg/>', at: '2026-03-12T12:00:00Z' } })];
    await render();
    expect(button('Add a signature').length).toBeGreaterThan(0);
  });

  test('deleting waits in the “…” menu beside Share and Edit, and is not on the page', async () => {
    await render();
    expect(texts()).not.toContain('Delete page');
    expect(root.root.findAll((n) => n.props.accessibilityLabel === 'More actions for this page' && typeof n.props.onPress === 'function').length).toBeGreaterThan(0);
  });

  test('a plate under “Seen on this dive” tells a screen reader how rare the animal is and what was written about it, not the site again', async () => {
    mockSightings = [sighting('a', 'reef-manta', { notes: 'Came in over the cleaning station' }), sighting('b', 'whale-shark'), sighting('c', 'unlisted', { notes: 'A nudibranch I could not name' })];
    await render();
    const labels = root.root.findAll((n) => typeof n.props.onPress === 'function').map((n) => n.props.accessibilityLabel ?? '');
    expect(labels.some((l) => /^Reef Manta Ray, .*Uncommon · Came in over the cleaning station$/.test(l))).toBe(true);
    expect(labels.some((l) => /^Whale Shark, .*Rare$/.test(l))).toBe(true);
    expect(labels.some((l) => /A nudibranch I could not name$/.test(l))).toBe(true);
    // The site is in the page's head, once, not under every animal.
    expect(texts().filter((t) => t.includes('Shark & Yolanda'))).toHaveLength(1);
  });
});
