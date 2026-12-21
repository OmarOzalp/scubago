import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { create } from 'react-test-renderer';
import { router } from 'expo-router';

import FieldGuideScreen from '@/app/(tabs)/field-guide';
import { CARD_GAP } from '@/components/species-card';
import { SITES_BY_ID } from '@/data/sites';
import { CATALOG } from '@/lib/catalog';
import { CATEGORY_LABEL, RARITY_COLOR } from '@/lib/rarity';
import { searchSpecies } from '@/lib/text-search';

// The theme module imports the web stylesheet, which Jest can't parse.
jest.mock('@/global.css', () => ({}));
let mockParams = {};
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => mockParams }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// Reduced motion: the progress ring only needs the hooks to exist.
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  useReducedMotion: () => true,
  useSharedValue: (v) => ({ get: () => v, set: () => {} }),
  useAnimatedProps: () => ({}),
  withDelay: (_, v) => v,
  withTiming: (v) => v,
  default: { View: require('react-native').View, createAnimatedComponent: (C) => C },
}));
// The plates are drawn from code and slow a render of every card down; their own tests cover them.
jest.mock('@/components/species-art', () => ({ SpeciesArt: ({ species }) => require('react').createElement('plate', { id: species.id }) }));
jest.mock('@/hooks/use-rewards', () => ({ useRewards: () => ({ ...mockRewards, ready: true }) }));
// (the web's first render matches its pre-rendered page; a phone's is always the real one)
let mockHydrated = true;
jest.mock('@/hooks/use-hydrated', () => ({ useHydrated: () => mockHydrated }));
let mockMine = [];
let mockRewards = { badges: [], collections: [], passport: [], islands: [] };
jest.mock('@/hooks/use-new-badges', () => ({ useNewBadges: () => ({ fresh: [], markSeen: () => {} }) }));
const mockSiteById = (id) => require('@/data/sites').SITES_BY_ID.get(id);
jest.mock('@/lib/store', () => ({ useMySightings: () => mockMine, useMyUserId: () => 'me', useSiteById: () => mockSiteById }));

const seen = (speciesId, sightedOn = '2026-03-12') => ({
  id: `${speciesId}@${sightedOn}`, userId: 'me', username: 'me', speciesId, siteId: 'yongala', sightedOn, isDemo: false, synced: true, createdAt: `${sightedOn}T10:00:00.000Z`,
});
const SEEN = ['grey-reef-shark', 'reef-manta', 'hawksbill-turtle'];
const nameOf = (id) => CATALOG.find((s) => s.id === id).commonName;

let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  router.push.mockClear();
  mockParams = {};
  mockHydrated = true;
  mockMine = SEEN.map((id) => seen(id));
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
});

const render = async () => { await act(async () => { root = create(<FieldGuideScreen />); }); };
const flat = (n) => (typeof n === 'string' ? n : n.children.map(flat).join(''));
/** The headings on the page (the screen's title, then each group's): the chips repeat the groups' names, so text alone can't tell. */
const headings = () => root.root.findAll((n) => n.type === 'Text' && n.props.accessibilityRole === 'header').map(flat);
const textOf = () => root.root.findAll((n) => n.type === 'Text').map(flat).join(' | ');
/** The species cards on the page, in order: the card and the pressable inside it carry the same props, so each is counted once. */
const cards = () =>
  root.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      /, (seen once|seen \d+ times|not seen yet)/.test(n.props.accessibilityLabel ?? '') &&
      n.parent?.props.accessibilityLabel !== n.props.accessibilityLabel,
  );
const cardNames = () => cards().map((c) => c.props.accessibilityLabel.split(',')[0]);
const searchBox = () => root.root.findAll((n) => n.props.accessibilityLabel === 'Search the field guide' && typeof n.props.onChangeText === 'function')[0];
const type = async (text) => act(async () => searchBox().props.onChangeText(text));
/** The line of a family (or of the rest of one), by its accessible name. */
const row = (name) => root.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === name && 'expanded' in (n.props.accessibilityState ?? {}))[0];
const toggle = (name) => act(async () => row(name).props.onPress());
/** The headings under "Look for next": the families with something in them. */
const FAMILIES = [CATEGORY_LABEL.shark, CATEGORY_LABEL.ray, CATEGORY_LABEL.turtle];
const countOf = (category) => CATALOG.filter((s) => s.category === category).length;
const NEXT = 3;

test('it opens on what the diver has seen: their plates by family, and a line for each family still to find', async () => {
  await render();
  expect(headings()).toEqual(['Field guide', 'Look for next', ...FAMILIES]);
  // Three to look for, then the diver's own: not 140 cards.
  expect(cardNames().slice(NEXT)).toEqual(SEEN.map(nameOf));
  expect(textOf()).toContain(`3 of ${CATALOG.length} species`);
  expect(textOf()).toContain(`1 of ${countOf('shark')}`);
  expect(searchBox()).toBeDefined();
  // Animals, Sets, Badges: under the title.
  expect(root.root.findAll((n) => n.props.accessibilityRole === 'tablist' && n.props.accessibilityLabel === 'Show').length).toBeGreaterThan(0);
  expect(row(`${countOf('shark') - 1} sharks still to find`)).toBeDefined();
  expect(row(`${CATEGORY_LABEL.fish}, ${countOf('fish')} to find`)).toBeDefined();
  // Nothing has narrowed it, so nothing says so.
  expect(textOf()).not.toContain('Showing');
});

test('"Look for next" is what the last site dived is known for and the diver has not logged, and says so', async () => {
  await render();
  const site = SITES_BY_ID.get('yongala');
  expect(textOf()).toContain(`Not in your guide yet, at ${site.name}`);
  const next = cardNames().slice(0, NEXT);
  const known = site.notableSpecies.map(nameOf);
  for (const name of next) {
    expect(known).toContain(name);
    expect(SEEN.map(nameOf)).not.toContain(name);
  }
  // Before a first dive it can only say what is seen near most sites, and never what the odds are.
  await act(async () => root.unmount());
  mockMine = [];
  await render();
  expect(textOf()).toContain('Recorded near most dive sites in their waters');
  expect(textOf()).not.toMatch(/1 in \d|%|chance|likely/i);
});

test('a family opens where it stands to the ones still to find, in pencil after the ones seen, and closes again', async () => {
  await render();
  const rest = `${countOf('shark') - 1} sharks still to find`;
  expect(row(rest).props.accessibilityState.expanded).toBe(false);
  await toggle(rest);
  const sharks = cards().filter((c) => CATALOG.find((s) => s.commonName === c.props.accessibilityLabel.split(',')[0]).category === 'shark' && !/^Look/.test(c.props.accessibilityLabel));
  expect(sharks.length).toBeGreaterThanOrEqual(countOf('shark'));
  const start = cardNames().indexOf('Grey Reef Shark');
  expect(cards()[start + 1].props.accessibilityLabel).toMatch(/not seen yet$/);
  expect(row('Fewer sharks').props.accessibilityState.expanded).toBe(true);
  await toggle('Fewer sharks');
  expect(cards()).toHaveLength(NEXT + SEEN.length);

  // A family with none of its own opens from its line.
  const fish = `${CATEGORY_LABEL.fish}, ${countOf('fish')} to find`;
  await toggle(fish);
  expect(row(fish).props.accessibilityState.expanded).toBe(true);
  expect(cards()).toHaveLength(NEXT + SEEN.length + countOf('fish'));
  await toggle(fish);
  expect(cards()).toHaveLength(NEXT + SEEN.length);
});

test('every animal in the catalogue can be reached: opened, the families hold all of them once', async () => {
  await render();
  for (const category of ['shark', 'ray', 'turtle']) {
    const left = countOf(category) - 1;
    await toggle(`${left} ${category}${left === 1 ? '' : 's'} still to find`);
  }
  for (const [category, title] of Object.entries(CATEGORY_LABEL)) if (row(`${title}, ${countOf(category)} to find`)) await toggle(`${title}, ${countOf(category)} to find`);
  expect(cardNames().slice(NEXT).sort()).toEqual(CATALOG.map((s) => s.commonName).sort());
});

test('a family with more plates than two rows shows the newest two rows, and its line opens all of it', async () => {
  const fish = CATALOG.filter((s) => s.category === 'fish').slice(0, 9);
  mockMine = fish.map((s, i) => seen(s.id, `2026-03-0${i + 1}`));
  const window = Dimensions.get('window');
  try {
    // (three plates a row at the normal text size)
    Dimensions.set({ window: { ...window, fontScale: 1 } });
    await render();
    expect(cardNames().slice(NEXT)).toEqual([...fish].reverse().slice(0, 6).map((s) => s.commonName));
    await toggle(`All ${countOf('fish')} fish`);
    expect(cards()).toHaveLength(NEXT + countOf('fish'));
  } finally {
    await act(async () => Dimensions.set({ window }));
  }
});

test('typing a name lists what matches in one grid, best first, and says how many', async () => {
  await render();
  await type('manta');
  const expected = searchSpecies(CATALOG, 'manta').map((s) => s.commonName);
  expect(expected.length).toBeGreaterThan(1);
  expect(cardNames()).toEqual(expected);
  expect(expected[0]).toMatch(/Manta/);
  expect(textOf()).toContain(`Showing ${expected.length} of ${CATALOG.length} species`);
  // The families' own headings are no use to a search, so they go.
  expect(headings()).toEqual(['Field guide']);

  await act(async () => cards()[0].props.onPress());
  expect(router.push).toHaveBeenCalledWith(`/species/${searchSpecies(CATALOG, 'manta')[0].id}`);
});

test('a scientific name or another name finds the animal, and a stray space or capital makes no difference', async () => {
  await render();
  await type('  Mobula  ');
  expect(cardNames()).toContain('Reef Manta Ray');
  await type('GREY REEF');
  expect(cardNames()[0]).toBe('Grey Reef Shark');
});

test('nothing matching says so, and the clear button brings the guide back', async () => {
  await render();
  await type('xyzzy');
  expect(cards()).toHaveLength(0);
  expect(textOf()).toContain('Nothing matches “xyzzy”.');
  const live = root.root.findAll((n) => n.props.accessibilityLiveRegion === 'polite');
  expect(live.length).toBeGreaterThan(0);

  const clear = root.root.findAll((n) => n.props.accessibilityLabel === 'Clear search' && typeof n.props.onPress === 'function')[0];
  await act(async () => clear.props.onPress());
  expect(cards()).toHaveLength(NEXT + SEEN.length);
  // The clear button is there only while there is something to clear, and it is a full 44 points.
  expect(root.root.findAll((n) => n.props.accessibilityLabel === 'Clear search')).toHaveLength(0);
});

test('a family\'s line and the clear button are each at least 44 points to hit', async () => {
  await render();
  const line = [row(`${countOf('shark') - 1} sharks still to find`).props.style].flatMap((f) => (typeof f === 'function' ? f({ pressed: false }) : f));
  expect(StyleSheet.flatten(line).minHeight).toBeGreaterThanOrEqual(44);
  await type('manta');
  const clear = root.root.findAll((n) => n.props.accessibilityLabel === 'Clear search' && typeof n.props.onPress === 'function')[0];
  const box = StyleSheet.flatten(clear.props.style({ pressed: false }));
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
});

// ---- The "Quiet Journal" pass: what the page no longer says, and the words it keeps for a screen reader ----

const words = (s) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,%/-]*/gu) || []).length;
const label = (n) => n.props.accessibilityLabel ?? '';
const isCard = (n) => typeof n.props.onPress === 'function' && /, (seen once|seen \d+ times|not seen yet)/.test(label(n));
/** The Text on the page that is not on a species card. */
const chromeTexts = () =>
  root.root
    .findAll((n) => n.type === 'Text')
    .filter((n) => {
      for (let p = n; p; p = p.parent) if (isCard(p)) return false;
      return true;
    })
    .map(flat);

test('the page has no eyebrow, says its title once, and has no corner link to collections (the Sets view replaces it)', async () => {
  await render();
  expect(textOf()).not.toMatch(/Your field guide/i);
  expect(chromeTexts().filter((t) => t === `3 of ${CATALOG.length} species`)).toHaveLength(1);
  expect(headings().filter((t) => t === 'Field guide')).toHaveLength(1);
  expect(root.root.findAll((n) => n.props.accessibilityRole === 'link')).toHaveLength(0);
  expect(textOf()).not.toContain('Collections');
  expect(textOf()).not.toContain('to fill');
  expect(root.root.findAll((n) => /percent of the field guide/.test(label(n)))).toHaveLength(0);
});

test('no card prints its rarity: the foot of its plate is its colour, a species still to find has a paler name, and a screen reader still hears the words', async () => {
  await render();
  await toggle(`${countOf('shark') - 1} sharks still to find`);
  // Not one "Not seen yet" on the page (it was on 117 cards), but each card says it to a screen reader.
  expect(textOf()).not.toContain('Not seen yet');
  const unseen = cards().filter((c) => /not seen yet$/.test(label(c)));
  expect(unseen).toHaveLength(NEXT + countOf('shark') - 1);
  const tiger = CATALOG.find((s) => s.id === 'tiger-shark');
  const card = unseen.find((c) => label(c).startsWith(`${tiger.commonName},`));
  expect(label(card)).toBe(`${tiger.commonName}, ${tiger.rarity.toLowerCase()}, not seen yet`);
  // Still to find, a short dash of the colour is the hunting hint; it is the same colour a seen card of the rarity has.
  const mark = (c) => StyleSheet.flatten(c.findAll((n) => n.props.testID === 'rarity-edge' && typeof n.type === 'string')[0].props.style).backgroundColor;
  expect(mark(card)).toBe(RARITY_COLOR[tiger.rarity]);
  const seenCard = cards().find((c) => label(c).startsWith('Grey Reef Shark,'));
  expect(mark(seenCard)).toBe(RARITY_COLOR[CATALOG.find((s) => s.id === 'grey-reef-shark').rarity]);
  // Rarity is the colour alone: no card, seen or not, prints the word.
  const rarityWords = new Set(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary']);
  expect(textOf().split(' | ').filter((t) => rarityWords.has(t.replace(/\s+×\d+$/, '')))).toHaveLength(0);
});

test('species names are 15 points (subheadStrong in the scale), two lines allowed and always kept, so the cards of a row are one height', async () => {
  await render();
  const name = root.root.findAll((n) => n.type === 'Text' && flat(n) === 'Grey Reef Shark')[0];
  const style = StyleSheet.flatten(name.props.style);
  expect(style.fontSize).toBe(15);
  expect(name.props.numberOfLines).toBe(2);
  expect(name.props.ellipsizeMode).toBe('tail');
  expect(style.minHeight).toBeGreaterThanOrEqual(2 * style.lineHeight);
});

test('copy budget: besides the species, the page says at most 80 words, no line over 10, and a first run says less', async () => {
  await render();
  const chrome = chromeTexts();
  // The title and count, the Animals, Sets, Badges control, what to look for next, and each family's name and count.
  const said = chrome.reduce((n, t) => n + words(t), 0);
  expect(said).toBeLessThanOrEqual(80);
  expect(chrome.filter((t) => words(t) > 10)).toEqual([]);
  await act(async () => root.unmount());

  mockMine = [];
  await render();
  expect(chromeTexts().reduce((n, t) => n + words(t), 0)).toBeLessThan(said);
  expect(chromeTexts().filter((t) => t === `0 of ${CATALOG.length} species`)).toHaveLength(1);
});

// The bug: covered by a species page, the guide (hidden by the web) measured 0 wide and drew all 120 cards
// narrower than nothing: "<svg> attribute width: A negative value is not valid (-5.46)", 120 times.
test('covered by another screen (measured 0 wide), the guide keeps its cards as they were; a real width still counts', async () => {
  const widthOfACard = () => { const s = cards()[0].props.style; return StyleSheet.flatten(typeof s === 'function' ? s({ pressed: false }) : s).width; };
  await render();
  const grid = root.root.findAll((n) => n.type === 'View' && typeof n.props.onLayout === 'function')[0];
  const layout = (width) => act(async () => grid.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 900 } } }));
  const before = widthOfACard();
  await layout(0);
  expect(widthOfACard()).toBe(before);
  await layout(5);
  expect(widthOfACard()).toBeGreaterThanOrEqual(0);
  await layout(600);
  expect(widthOfACard()).toBe(Math.floor((600 - CARD_GAP * 3) / 4));
});

test('three cards a row at the normal text size and two at 150%, so a name at that size has room', async () => {
  const widthOfACard = () => { const s = cards()[0].props.style; return StyleSheet.flatten(typeof s === 'function' ? s({ pressed: false }) : s).width; };
  const window = Dimensions.get('window');
  try {
    Dimensions.set({ window: { ...window, fontScale: 1 } });
    await render();
    expect(widthOfACard()).toBe(Math.floor((358 - CARD_GAP * 2) / 3));
    await act(async () => root.unmount());
    Dimensions.set({ window: { ...window, fontScale: 1.5 } });
    await render();
    expect(widthOfACard()).toBe(Math.floor((358 - CARD_GAP) / 2));
  } finally {
    Dimensions.set({ window });
  }
});

// ---- Sets and Badges: the other two views of one collection ----

const LOGGED = ['grey-reef-shark', 'whitetip-reef-shark', 'green-turtle', 'reef-manta', 'blacktip-reef-shark'];
const withRewards = () => {
  const { SITES } = require('@/data/sites');
  const { evaluateRewards } = require('@/lib/rewards');
  const { CATALOG_BY_ID } = require('@/lib/catalog');
  mockMine = LOGGED.map((id, i) => ({ ...seen(id, `2026-03-0${i + 1}`), siteId: 'shark-yolanda' }));
  mockRewards = evaluateRewards({ sightings: mockMine, dives: [], sites: new Map(SITES.map((s) => [s.id, s])), catalog: CATALOG_BY_ID });
};
const segment = (label) => root.root.findAll((n) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function' && n.findAll((m) => m.type === 'Text').map(flat).join('') === label)[0];
const press = (node) => act(async () => node.props.onPress());

test('the control reads Animals, Sets, Badges, and Animals is first', async () => {
  await render();
  expect(['Animals', 'Sets', 'Badges'].map((l) => !!segment(l))).toEqual([true, true, true]);
  expect(segment('Animals').props['aria-selected']).toBe(true);
});

test('Sets lists every collection with "x of y"; tapping one opens its page', async () => {
  withRewards();
  await render();
  await press(segment('Sets'));
  expect(cards()).toHaveLength(0);
  const sets = root.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityHint === 'Opens the collection');
  expect(sets.length).toBeGreaterThan(5);
  const reef = mockRewards.collections.find((c) => !c.completed && c.found > 0);
  expect(textOf()).toContain(`of ${reef.total}`);
  // What is left is in the words a screen reader reads, not printed under every set.
  expect(textOf()).not.toContain(reef.hint);
  expect(sets.some((n) => n.props.accessibilityLabel.includes(reef.hint))).toBe(true);
  await press(sets.find((n) => n.props.accessibilityLabel.startsWith(reef.title)));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/rewards/collections/[id]', params: { id: reef.id } });
});

test('Badges lists every badge by kind with "x of y", a locked one says its next step, and there is no "Latest" repeating the grid', async () => {
  withRewards();
  await render();
  await press(segment('Badges'));
  expect(textOf()).not.toContain('Latest');
  expect(headings()).toEqual(expect.arrayContaining(['Firsts', 'Milestones', 'Places']));
  const earned = mockRewards.badges.filter((b) => b.kind === 'first' && b.earned).length;
  const total = mockRewards.badges.filter((b) => b.kind === 'first').length;
  expect(root.root.findAll((n) => n.props.accessibilityLabel === `${earned} of ${total} earned`).length).toBeGreaterThan(0);
  const locked = mockRewards.badges.find((b) => !b.earned && b.hint && !b.ladder && b.kind === 'first');
  expect(textOf()).toContain(locked.hint);
  const tile = root.root.findAll((n) => typeof n.props.onPress === 'function' && n.props.accessibilityHint === 'Opens the badge' && (n.props.accessibilityLabel ?? '').startsWith(`${locked.title},`))[0];
  await press(tile);
  expect(router.push).toHaveBeenCalledWith({ pathname: '/rewards/[badge]', params: { badge: locked.id } });
});

test('a link with ?view=badges or ?view=sets opens on that view', async () => {
  withRewards();
  mockParams = { view: 'badges' };
  await render();
  expect(segment('Badges').props['aria-selected']).toBe(true);
  await act(async () => root.unmount());
  mockParams = { view: 'sets' };
  await render();
  expect(segment('Sets').props['aria-selected']).toBe(true);
});

test('on the web, a page opened straight on ?view=badges starts as its pre-rendered Animals, then shows Badges (no React error #418)', async () => {
  withRewards();
  mockParams = { view: 'badges' };
  mockHydrated = false;
  await render();
  expect(segment('Animals').props['aria-selected']).toBe(true);
  mockHydrated = true;
  await act(async () => root.update(<FieldGuideScreen />));
  expect(segment('Badges').props['aria-selected']).toBe(true);
});

test('the title stays "Field guide" and the count under it follows the view: species seen, sets complete, badges earned', async () => {
  withRewards();
  await render();
  const count = (text) => expect([headings()[0], textOf().includes(text)]).toEqual(['Field guide', true]);
  count(`${LOGGED.length} of ${CATALOG.length} species`);
  await press(segment('Sets'));
  count(`${mockRewards.collections.filter((c) => c.completed).length} of ${mockRewards.collections.length} sets complete`);
  await press(segment('Badges'));
  count(`${mockRewards.badges.filter((b) => b.earned).length} of ${mockRewards.badges.length} badges`);
});
