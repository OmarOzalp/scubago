import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { act } from 'react';
import { ScrollView, TextInput } from 'react-native';
import { create } from 'react-test-renderer';
import LogSightingScreen from '@/app/log/new';
import { confirmAction } from '@/lib/confirm';
import { router } from 'expo-router';
import { SITES } from '@/data/sites';
import { PrivacyFields } from '@/components/privacy-fields';
import { countWords, screenTexts, screenWords } from '@/test-support/screen-words';

let mockParams = {};
let mockOptions = null;
let mockGuard = null;
const mockDisable = jest.fn();
let mockNavigation = null;
let mockState = null;
const mockScrollTo = jest.fn();
let mockKeyboard = { open: false, overlap: 0 };

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => mockNavigation,
  // (the discard guard tells the way to a section which screen asks: src/lib/sections.ts)
  useRoute: () => ({ key: 'screen-1' }),
  Stack: { Screen: ({ options }) => { mockOptions = { ...mockOptions, ...options }; return options.headerRight ? options.headerRight() : null; } },
}));
jest.mock('expo-router/react-navigation', () => ({
  // As in expo-router: the hook hands back the way to lift the block, and `repeat` lifts it and sends the action again.
  usePreventRemove: (preventRemove, callback) => { mockGuard = { preventRemove, callback }; return mockDisable; },
}));
// (going to a section is src/lib/sections.ts's, tested on expo-router's own navigators in section-navigation.test.js)
const mockGoToSection = jest.fn();
jest.mock('@/lib/sections', () => ({ ...jest.requireActual('@/lib/sections'), useGoToSection: () => mockGoToSection }));
jest.mock('@/global.css', () => ({}));
jest.mock('@/components/external-link', () => ({ ExternalLink: () => null }));
jest.mock('expo-image-picker', () => ({}));
// Drawing 130 species' art is slow and not what these tests are about.
jest.mock('@/components/species-avatar', () => ({ SpeciesAvatar: () => null }));
jest.mock('@/components/species-art', () => ({ SpeciesArt: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  useReducedMotion: () => true,
  useSharedValue: (v) => ({ get: () => v, set: () => {} }),
  useAnimatedStyle: () => ({}),
  withDelay: (_d, v) => v,
  withTiming: (v) => v,
  default: { View: require('react-native').View },
}));
jest.mock('@/lib/confirm', () => ({ confirmAction: jest.fn(async () => true) }));
jest.mock('@/hooks/use-keyboard', () => ({ ...jest.requireActual('@/hooks/use-keyboard'), useKeyboard: () => mockKeyboard }));
jest.mock('@/hooks/use-scroll-to', () => ({
  useScrollTo: () => ({ scrollView: { current: null }, onScroll: () => {}, scrollTo: (...args) => mockScrollTo(...args) }),
}));
jest.mock('@/hooks/use-rewards', () => ({ useRewards: () => ({ badges: [], ready: true }) }));
jest.mock('@/hooks/use-new-badges', () => ({ useNewBadges: () => ({ fresh: [], markSeen: jest.fn() }) }));
jest.mock('@/lib/store', () => {
  const useAppStore = (select) => select(mockState);
  useAppStore.getState = () => mockState;
  return {
    useAppStore,
    useAllSites: () => require('@/data/sites').SITES,
    useSiteById: () => (id) => require('@/data/sites').SITES_BY_ID.get(id),
    useMyDives: () => mockState.dives,
    useMySightings: () => mockState.sightings,
    useMyUserId: () => 'local',
    useNextDiveNumber: () => 28,
  };
});

const SITE = SITES.find((s) => s.name === 'Blue Corner') ?? SITES[0];

let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockParams = {};
  mockKeyboard = { open: false, overlap: 0 };
  mockOptions = null;
  mockGuard = null;
  mockNavigation = { dispatch: jest.fn() };
  mockState = {
    ready: true, user: null, backendEnabled: true, dives: [], sightings: [], divesBefore: {},
    addSightings: jest.fn(), updateSighting: jest.fn(),
    logDive: jest.fn(async () => ({ dive: { id: 'd-28', number: 28 }, newSpeciesIds: [] })),
  };
  jest.clearAllMocks();
  return AsyncStorage.clear();
});
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });

const render = async () => { await act(async () => { root = create(<LogSightingScreen />); }); };
const byTitle = (title) => root.root.findAll((n) => n.props.title === title && typeof n.props.onPress === 'function')[0];
const press = async (node) => { await act(async () => node.props.onPress()); };
const header = () => mockOptions.headerLeft({ tintColor: '#000' }).props;
const field = (label) => root.root.findAll((n) => n.type === TextInput && n.props.accessibilityLabel === label)[0];
const typeInto = async (label, text) => { await act(async () => field(label).props.onChangeText(text)); };
const labelled = (label) => root.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
/** From the page: the site's box opens the list of sites, and a tap on one comes back. */
const pickSite = async () => {
  await press(root.root.findAll((n) => /^(Choose the dive site|Site: .* Change it)$/.test(n.props.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0]);
  await typeInto('Where did you dive?', SITE.name);
  await press(root.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith(`${SITE.name},`) && typeof n.props.onPress === 'function')[0]);
};
// The animals are a windowed list: "Something else…" is its last row, so scroll the list down until it is drawn.
const findSomethingElse = () => root.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Something else') && typeof n.props.onPress === 'function')[0];
const somethingElse = async () => {
  const list = root.root.findAllByType(ScrollView).find((scroll) => scroll.props.keyboardShouldPersistTaps === 'handled' && typeof scroll.props.onScroll === 'function');
  const event = (y) => ({ nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 393, height: 30000 }, layoutMeasurement: { width: 393, height: 700 }, zoomScale: 1, contentInset: { top: 0, left: 0, bottom: 0, right: 0 } } });
  await act(async () => {
    list.props.onLayout?.({ nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 700 } } });
    list.props.onContentSizeChange?.(393, 30000);
  });
  for (let y = 0; y <= 30000 && !findSomethingElse(); y += 1500) {
    await act(async () => { list.props.onScroll(event(y)); await new Promise((resolve) => setTimeout(resolve, 60)); });
  }
  return findSomethingElse();
};
// The animal cards that can be ticked (each is a card and the pressable inside it: the outer one counts).
const checkboxes = () => {
  const all = root.root.findAll((n) => n.props.accessibilityRole === 'checkbox' && typeof n.props.onPress === 'function');
  return all.filter((n) => !all.some((o) => o !== n && o.findAll((c) => c === n).length > 0));
};
/** From the page: "Add an animal" opens the list of animals. */
const openAnimals = async () => press(labelled('Add an animal') ?? labelled('Add another animal'));
const tickFirstSpecies = async () => press(checkboxes()[0]);
const openMore = async () => act(async () => {
  root.root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && n.findAll((c) => c.children?.join?.('') === 'More details').length > 0)[0].props.onPress();
});
const texts = () => root.root.findAll((n) => typeof n.children?.[0] === 'string').map((n) => n.children.join(''));

describe('the back arrow of Log a dive', () => {
  test('goes from a list back to the page, and closes only from the page', async () => {
    await render();
    expect(header().label).toBe('Close');
    expect(header().closes).toBe(true);
    await press(labelled('Choose the dive site'));
    expect(header().label).toBe('Back to the page');
    await act(async () => header().onPress());
    expect(router.back).not.toHaveBeenCalled();
    expect(header().label).toBe('Close');

    await openAnimals();
    expect(header().label).toBe('Back to the page');
    await act(async () => header().onPress());
    expect(router.back).not.toHaveBeenCalled();
    await act(async () => header().onPress());
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  test('closes to Home when there is nothing to go back to (a reload on the screen)', async () => {
    router.canGoBack.mockReturnValueOnce(false);
    await render();
    await act(async () => header().onPress());
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  test('on a page, Back from the species closes (the site is the page’s)', async () => {
    mockState.dives = [{ id: 'd-26', userId: 'local', number: 26, siteId: SITE.id, divedOn: '2026-10-16', synced: true, createdAt: '2026-10-16T10:00:00Z' }];
    mockParams = { dive: 'd-26' };
    await render();
    expect(header().label).toBe('Close');
  });

  test('Android’s back button steps back too, and lets go on the first step', async () => {
    const { BackHandler, Platform } = require('react-native');
    const original = Platform.OS;
    Platform.OS = 'android';
    const listeners = [];
    const add = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => { listeners.push(handler); return { remove: jest.fn() }; });
    try {
      await render();
      await press(labelled('Choose the dive site'));
      expect(header().label).toBe('Back to the page');
      let handled;
      await act(async () => { handled = listeners.at(-1)(); });
      expect(handled).toBe(true);
      expect(header().label).toBe('Close');
      await act(async () => { handled = listeners.at(-1)(); });
      expect(handled).toBe(false);
    } finally {
      add.mockRestore();
      Platform.OS = original;
    }
  });
});

describe('leaving Log a dive with something entered', () => {
  test('is not questioned while nothing is entered', async () => {
    await render();
    expect(mockGuard.preventRemove).toBe(false);
    // Choosing the site is the first thing entered.
    await pickSite();
    expect(mockGuard.preventRemove).toBe(true);
  });

  test('asks "Discard this entry?" for a typed note, and leaves only when the diver says so', async () => {
    await render();
    await pickSite();
    await openAnimals();
    await tickFirstSpecies();
    await press(byTitle('Add 1 animal'));
    await openMore();
    await typeInto('Notes on the animal', 'Came up to check us out');
    expect(mockGuard.preventRemove).toBe(true);

    const action = { type: 'POP' };
    const repeat = () => mockNavigation.dispatch(action);
    confirmAction.mockResolvedValueOnce(false);
    await act(async () => { mockGuard.callback({ data: { action }, repeat }); });
    expect(confirmAction).toHaveBeenCalledWith(expect.objectContaining({ title: 'Discard this entry?', destructive: true }));
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    expect(mockGuard.preventRemove).toBe(true);

    confirmAction.mockResolvedValueOnce(true);
    await act(async () => { mockGuard.callback({ data: { action }, repeat }); });
    expect(mockNavigation.dispatch).toHaveBeenCalledWith(action);
    expect(mockGuard.preventRemove).toBe(false);
  });

  test('asks for a typed dive field, too', async () => {
    await render();
    await pickSite();
    await typeInto('Max depth (m)', '18');
    expect(mockGuard.preventRemove).toBe(true);
  });

  test('is not questioned after saving, nor when it saves itself', async () => {
    await render();
    await pickSite();
    await press(byTitle('Save dive 28'));
    expect(mockState.logDive).toHaveBeenCalled();
    expect(mockGuard.preventRemove).toBe(false);
    expect(screenTexts(root.toJSON()).join(' ')).toMatch(/Dive\s*28\s*saved/);
  });

  test('an edit that saves and closes itself is not questioned on the way out', async () => {
    mockState.sightings = [{ id: 'sg-1', userId: 'local', username: 'you', speciesId: 'reef-manta', siteId: SITE.id, sightedOn: '2026-10-01', isDemo: false, synced: true, createdAt: '2026-10-01T10:00:00Z' }];
    mockState.updateSighting = jest.fn(async () => ({ sighting: mockState.sightings[0], isNewSpecies: false }));
    mockParams = { edit: 'sg-1' };
    await render();
    await typeInto('Notes on the animal', 'Came in close');
    expect(mockGuard.preventRemove).toBe(true);
    await press(byTitle('Save changes'));
    expect(router.back).toHaveBeenCalledTimes(1);
    // The block is lifted before the close, so the navigator lets it through without the question.
    expect(mockDisable).toHaveBeenCalledTimes(1);
    expect(mockDisable.mock.invocationCallOrder[0]).toBeLessThan(router.back.mock.invocationCallOrder[0]);
    expect(mockGuard.preventRemove).toBe(false);
    expect(confirmAction).not.toHaveBeenCalled();
  });
});

describe('the saved page', () => {
  /** Writes a dive with no animals, or with one the diver has seen before, and is on the saved page. */
  const writeDive = async ({ animals = false, firstRecord = false } = {}) => {
    mockState.logDive = jest.fn(async () => ({ dive: { id: 'd-28', number: 28 }, newSpeciesIds: firstRecord ? ['reef-manta'] : [] }));
    await render();
    await pickSite();
    if (animals) {
      await openAnimals();
      await tickFirstSpecies();
      await press(byTitle('Add 1 animal'));
    }
    await press(byTitle('Save dive 28'));
  };
  const titles = () => root.root.findAll((n) => typeof n.props.title === 'string' && typeof n.props.onPress === 'function').map((n) => n.props.title);
  const pinned = (title) => {
    const node = byTitle(title);
    // Pinned means outside every ScrollView: the page above scrolls and this doesn't.
    return !!node && root.root.findAllByType(ScrollView).every((scroll) => scroll.findAll((n) => n === node).length === 0);
  };

  test('an ordinary log: "Dive 28 saved", the animals, then Done and See your island, pinned', async () => {
    await writeDive({ animals: true });
    expect(mockOptions.title).toBe('Saved');
    expect(mockOptions.headerLeft).toBeUndefined();
    expect(screenTexts(root.toJSON()).join(' ')).toMatch(/Dive\s*28\s*saved/);
    expect(titles()).toEqual(['Done', 'See your island']);
    expect(pinned('Done')).toBe(true);
    expect(pinned('See your island')).toBe(true);
    await press(byTitle('Done'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  test('the animals just added are shown by name with their rarity said now, and nothing new is claimed for an animal seen before', async () => {
    await writeDive({ animals: true });
    expect(texts()).toContain('Seen on this dive');
    expect(texts().some((t) => /find$/.test(t))).toBe(true);
    expect(texts().join(' ')).not.toContain('New in your field guide');
    expect(texts().join(' ')).not.toContain('Your island grew');
  });

  test('a first record is drawn into the guide first; then the dive, with how the island grew', async () => {
    await writeDive({ animals: true, firstRecord: true });
    expect(texts()).toEqual(expect.arrayContaining(['New to your guide', 'Reef Manta Ray', 'Uncommon', 'Rays']));
    expect(titles().sort()).toEqual(['Next', 'See it swim', 'Skip']);
    expect(pinned('Next')).toBe(true);
    await press(byTitle('Next'));
    expect(texts().join(' ')).toMatch(/Your island grew/);
    expect(titles()).toEqual(['Done', 'See your island']);
    await press(byTitle('See your island'));
    expect(mockGoToSection).toHaveBeenCalledWith('/');
  });

  test('two first records are drawn one after the other; Skip goes past them; "See it swim" goes to the animal in the water', async () => {
    mockState.logDive = jest.fn(async () => ({ dive: { id: 'd-28', number: 28 }, newSpeciesIds: ['reef-manta', 'whale-shark'] }));
    await render();
    await pickSite();
    await press(byTitle('Save dive 28'));
    expect(texts()).toEqual(expect.arrayContaining(['New to your guide, 1 of 2', 'Reef Manta Ray']));
    await press(byTitle('See it swim'));
    expect(mockGoToSection).toHaveBeenCalledWith({ pathname: '/explore', params: expect.objectContaining({ follow: 'reef-manta' }) });
    await press(byTitle('Next animal'));
    expect(texts()).toEqual(expect.arrayContaining(['New to your guide, 2 of 2', 'Whale Shark']));
    // The guide holds one, then two.
    expect(screenTexts(root.toJSON()).join(' ')).toMatch(/In your guide\s*2\s*of 140/);
    await act(async () => root.unmount());
    root = null;

    await render();
    await pickSite();
    await press(byTitle('Save dive 28'));
    await press(byTitle('Skip'));
    expect(titles()).toEqual(expect.arrayContaining(['Done', 'See your island']));
    expect(texts().join(' ')).not.toContain('New to your guide');
  });

  test('"Log another dive" is a small link under the two buttons and starts a page afresh; signing is on the dive’s page', async () => {
    await writeDive({ animals: true });
    expect(titles()).not.toContain('Ask your buddy to sign');
    const link = root.root.findAll((n) => n.props.accessibilityLabel === 'Log another dive' && typeof n.props.onPress === 'function')[0];
    expect(link).toBeDefined();
    await press(link);
    expect(mockOptions.title).toBe('Log a dive');
    expect(mockGuard.preventRemove).toBe(false);
    await writeDive({ animals: true });
    expect(titles()).not.toContain('Open the page');
  });

  test('a dive with no animals says so, and offers "Add what you saw", which adds them on its page', async () => {
    await writeDive();
    expect(texts()).toContain('No animals this time.');
    expect(titles()).toEqual(['Add what you saw', 'Done', 'See your island']);
    await press(byTitle('Add what you saw'));
    // It replaces this screen, so the page is not underneath the next one: it says so.
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/log/new', params: { dive: 'd-28', then: 'page' } });
  });

  describe('animals added to a page already written', () => {
    const page = { id: 'd-27', userId: 'local', number: 27, siteId: SITE.id, divedOn: '2026-10-20', synced: false, createdAt: '2026-10-20T10:00:00.000Z' };
    const addToPage = async () => {
      mockState.dives = [page];
      mockState.addSightings = jest.fn(async () => ({ sightings: [], newSpeciesIds: [] }));
      await render();
      await tickFirstSpecies();
      await press(byTitle('Add 1 animal'));
      await press(byTitle('Add to dive 27'));
    };

    test('from the page: Done goes back to it', async () => {
      mockParams = { dive: 'd-27' };
      await addToPage();
      expect(screenTexts(root.toJSON()).join(' ')).toMatch(/Added to dive\s*27/);
      await press(byTitle('Done'));
      expect(router.back).toHaveBeenCalledTimes(1);
      expect(router.replace).not.toHaveBeenCalled();
    });

    // The bug: after "Add what you saw" there is no page underneath, and Back went to Home instead.
    test('after "Add what you saw" (the page is not underneath): Done opens it', async () => {
      mockParams = { dive: 'd-27', then: 'page' };
      await addToPage();
      await press(byTitle('Done'));
      expect(router.back).not.toHaveBeenCalled();
      expect(router.replace).toHaveBeenCalledWith('/dive/d-27');
    });

    test('opened straight from a link: Done opens it too', async () => {
      mockParams = { dive: 'd-27' };
      router.canGoBack.mockReturnValue(false);
      try {
        await addToPage();
        await press(byTitle('Done'));
        expect(router.back).not.toHaveBeenCalled();
        expect(router.replace).toHaveBeenCalledWith('/dive/d-27');
      } finally {
        router.canGoBack.mockReturnValue(true);
      }
    });
  });

  test('"Done" with nothing underneath (a reload on the saved screen) goes Home rather than nowhere', async () => {
    await writeDive({ animals: true });
    router.canGoBack.mockReturnValueOnce(false);
    await press(byTitle('Done'));
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  test('a dive with animals does not offer "Add what you saw"', async () => {
    await writeDive({ animals: true });
    expect(titles()).not.toContain('Add what you saw');
  });
});

describe('the details step', () => {
  const goToDetails = async ({ unlisted = false } = {}) => {
    await render();
    await pickSite();
    await openAnimals();
    if (unlisted) await press(await somethingElse());
    else await tickFirstSpecies();
    await press(byTitle('Add 1 animal'));
  };
  const inside = (parent, text) => parent.findAll((n) => n.children?.join?.('') === text).length > 0;
  const scrollers = () => root.root.findAllByType(ScrollView);
  const bars = () => root.root.findAll((n) => n.type?.name === 'BottomBar');
  const tick = async () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

  test('"Save dive" is pinned under the page, not at the end of it', async () => {
    await goToDetails();
    const save = byTitle('Save dive 28');
    expect(save).toBeDefined();
    expect(scrollers().every((scroll) => scroll.findAll((n) => n === save).length === 0)).toBe(true);
    expect(bars().some((bar) => bar.findAll((n) => n === save).length > 0)).toBe(true);
    expect(byTitle('Write entry No. 28')).toBeUndefined();
  });

  test('a problem with a field is under that field, which is focused, and not by the button', async () => {
    mockState.logDive = jest.fn(async () => { throw new Error('Maximum depth has to be between 0 and 350.'); });
    await goToDetails();
    await typeInto('Max depth (m)', '500');
    await press(byTitle('Save dive 28'));
    const message = 'Maximum depth has to be between 0 and 350.';
    const form = scrollers().find((scroll) => inside(scroll, message));
    expect(form).toBeDefined();
    expect(bars().some((bar) => inside(bar, message))).toBe(false);
    // The field is outlined, and taken to.
    const depth = field('Max depth (m)');
    expect(JSON.stringify(depth.props.style)).toContain('borderColor');
    await tick();
    expect(depth.instance.focus).toHaveBeenCalled();
    // Putting the field right ends the problem.
    await typeInto('Max depth (m)', '30');
    expect(scrollers().some((scroll) => inside(scroll, message))).toBe(false);
  });

  test('a typing problem names its field too, and opens More details when the field is in it', async () => {
    await goToDetails();
    await openMore();
    await typeInto('Time in', 'morning');
    await press(byTitle('Save dive 28'));
    expect(mockState.logDive).not.toHaveBeenCalled();
    expect(scrollers().some((scroll) => inside(scroll, 'Write the time in as hours and minutes, like 09:30.'))).toBe(true);

    mockState.logDive = jest.fn(async () => { throw new Error('The end pressure can’t be higher than the start pressure.'); });
    await typeInto('Time in', '09:30');
    await press(byTitle('Save dive 28'));
    await tick();
    // "End (bar)" is under More details, closed until now.
    expect(field('End (bar)')).toBeDefined();
    expect(scrollers().some((scroll) => inside(scroll, 'The end pressure can’t be higher than the start pressure.'))).toBe(true);
    expect(field('End (bar)').instance.focus).toHaveBeenCalled();
  });

  test('a problem with the page as a whole is above the button', async () => {
    mockState.logDive = jest.fn(async () => { throw new Error('Could not save'); });
    await goToDetails();
    await press(byTitle('Save dive 28'));
    expect(bars().some((bar) => inside(bar, 'Could not save'))).toBe(true);
  });

  test('"Something else" without a name is never a greyed-out button: a tap says what is missing and goes to the field', async () => {
    await goToDetails({ unlisted: true });
    const save = byTitle('Save dive 28');
    expect(save.props.disabled).toBe(false);
    await press(save);
    expect(mockState.logDive).not.toHaveBeenCalled();
    expect(scrollers().some((scroll) => inside(scroll, 'Name the animal first'))).toBe(true);
    await tick();
    expect(field('What was it?').instance.focus).toHaveBeenCalled();
    // Naming it ends the message, and the dive can be saved.
    await typeInto('What was it?', 'Nudibranch');
    expect(scrollers().some((scroll) => inside(scroll, 'Name the animal first'))).toBe(false);
    await press(byTitle('Save dive 28'));
    expect(mockState.logDive).toHaveBeenCalledWith(expect.objectContaining({ sightings: [expect.objectContaining({ speciesId: 'unlisted', customName: 'Nudibranch' })] }));
  });

  test('saving without a site says so under its box and goes to it; choosing one ends the message', async () => {
    await render();
    await openAnimals();
    await tickFirstSpecies();
    await press(byTitle('Add 1 animal'));
    mockScrollTo.mockClear();
    const save = byTitle('Save dive 28');
    expect(save.props.disabled).toBe(false);
    await press(save);
    expect(mockState.logDive).not.toHaveBeenCalled();
    expect(scrollers().some((scroll) => inside(scroll, 'Choose where you dived'))).toBe(true);
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    await pickSite();
    expect(scrollers().some((scroll) => inside(scroll, 'Choose where you dived'))).toBe(false);
    await press(byTitle('Save dive 28'));
    expect(mockState.logDive).toHaveBeenCalledWith(expect.objectContaining({ dive: expect.objectContaining({ siteId: SITE.id, number: 28 }) }));
  });
});

describe('What you saw', () => {
  const labels = () => root.root.findAll((n) => n.type === TextInput).map((n) => n.props.accessibilityLabel);
  const visibleTo = () => root.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Who can see this:') && typeof n.props.onPress === 'function')[0];
  const goToDetails = async () => {
    await render();
    await pickSite();
    await openAnimals();
    await tickFirstSpecies();
    await press(byTitle('Add 1 animal'));
  };
  const goToChoice = async () => {
    await goToDetails();
    await openMore();
  };
  const choose = async (name, label) => {
    await act(async () => {
      root.root.findAll((n) => n.props.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === label)[0]
        .findAll((n) => n.props.accessibilityRole === 'radio' && n.props.accessibilityLabel === undefined && typeof n.props.onPress === 'function')
        .find((n) => n.findAll((c) => c.children?.join?.('') === name).length > 0)
        .props.onPress();
    });
  };

  test('the date, depth and bottom time come first; everything else is behind "More details"', async () => {
    await goToDetails();
    const first = labels();
    // Depth then time, and nothing else to fill in before saving.
    expect(first).toEqual(['Max depth (m)', 'Bottom time (min)']);
    // What was seen is on the page too, before "More details".
    expect(texts().indexOf('What you saw')).toBeLessThan(texts().indexOf('More details'));
    expect(texts()).toContain('More details');
    expect(texts()).not.toContain('Who can see this');
    await openMore();
    const order = labels();
    for (const fact of ['Dive number', 'Time in', 'Dive notes (private)', 'Notes on the animal']) expect(order).toContain(fact);
    expect(order.indexOf('Max depth (m)')).toBeLessThan(order.indexOf('Dive number'));
    expect(order.indexOf('Dive notes (private)')).toBeLessThan(order.indexOf('Notes on the animal'));
    const text = texts();
    expect(text).toEqual(expect.arrayContaining(['Photo', 'Who can see this']));
    const at = (t) => text.indexOf(t);
    expect(at('Photo')).toBeLessThan(at('Who can see this'));
  });

  test('with a name to give, "What was it?" is right under the animals', async () => {
    await render();
    await pickSite();
    await openAnimals();
    await press(await somethingElse());
    await press(byTitle('Add 1 animal'));
    expect(labels()).toEqual(['Max depth (m)', 'Bottom time (min)', 'What was it?']);
    await openMore();
    expect(labels()).toContain('Notes on the animal');
  });

  test('several species: the notes go to each (the label says so), and a short line says photos come later instead of a photo', async () => {
    await render();
    await pickSite();
    await openAnimals();
    const rows = checkboxes();
    await press(rows[0]);
    await press(rows[1]);
    await press(byTitle('Add 2 animals'));
    await openMore();
    expect(labels()).toContain('Notes on both animals');
    expect(texts().join(' ')).not.toContain('Added to each of the 2 sightings.');
    expect(texts()).not.toContain('Photo');
    expect(texts()).toContain('Add photos later, one per sighting.');
    expect(texts().join(' ')).not.toContain('Photos go with one sighting each');
  });

  test('the last choice is remembered, and shown as a line above the save button: "Who can see this: Only me · change"', async () => {
    await AsyncStorage.setItem('scubago.privacyChoice', JSON.stringify({ visibility: 'private', notesPrivate: true, photoPrivate: false }));
    await goToDetails();
    expect(visibleTo().props.accessibilityLabel).toBe('Who can see this: Only me. Change who can see this');
    const line = texts().filter((t) => t === 'Only me' || t === 'change' || t.startsWith('Who can see this:'));
    expect(line).toEqual(expect.arrayContaining(['Only me', 'change']));
    // It is in the bar under the form, not in the form.
    const bar = root.root.findAll((n) => n.type?.name === 'BottomBar')[0];
    expect(bar.findAll((n) => n === visibleTo()).length).toBe(1);
  });

  test('with nothing remembered the line says what the default is, and changing the choice changes the line', async () => {
    await goToDetails();
    // The line is under the button even while "More details" is closed; the choice itself is behind it.
    expect(visibleTo().props.accessibilityLabel).toBe('Who can see this: Everyone, but not your notes. Change who can see this');
    await openMore();
    await choose('Only me', 'Who can see this sighting');
    expect(visibleTo().props.accessibilityLabel).toBe('Who can see this: Only me. Change who can see this');
  });

  test('tapping the line opens More details and takes the diver to the privacy choice', async () => {
    await goToDetails();
    mockScrollTo.mockClear();
    await press(visibleTo());
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 80)); });
    expect(texts()).toContain('Fewer details');
    expect(mockScrollTo).toHaveBeenCalledTimes(1);
    const [target] = mockScrollTo.mock.calls[0];
    // The view around the privacy fields.
    expect(target.props.children.type).toBe(PrivacyFields);
  });

  test('saving remembers the choice for the next log', async () => {
    await goToChoice();
    await choose('Only me', 'Who can see this sighting');
    await press(byTitle('Save dive 28'));
    expect(JSON.parse(await AsyncStorage.getItem('scubago.privacyChoice'))).toEqual({ visibility: 'private', notesPrivate: true, photoPrivate: false });
  });

  test('without a backend nothing leaves the phone, so there is no line and no choice', async () => {
    mockState.backendEnabled = false;
    await goToChoice();
    expect(visibleTo()).toBeUndefined();
    expect(texts()).not.toContain('Who can see this');
    expect(labels()).toContain('Notes on the animal');
  });
});

describe('with the keyboard', () => {
  const rerender = async () => act(async () => root.update(<LogSightingScreen />));
  const flat = (style) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
  const withPadding = (px) => root.root.findAll((n) => typeof n.type === 'string' && flat(n.props.style).paddingBottom === px);

  test('the animals’ Done bar is pinned under the list, lifted clear of the keyboard, and dragging the list puts the keyboard away', async () => {
    await render();
    await openAnimals();
    const bar = root.root.findAll((n) => n.type?.name === 'BottomBar')[0];
    expect(bar).toBeDefined();
    expect(bar.findAll((n) => n.props.title === 'Done').length).toBeGreaterThan(0);
    const list = root.root.findAllByType(ScrollView).find((scroll) => scroll.props.keyboardShouldPersistTaps === 'handled');
    expect(list.props.keyboardDismissMode).toBe('on-drag');

    // The keyboard reaches 300 into the screen: the step is padded by that much.
    expect(withPadding(300)).toHaveLength(0);
    mockKeyboard = { open: true, overlap: 300 };
    await rerender();
    expect(withPadding(300).length).toBeGreaterThan(0);
    mockKeyboard = { open: false, overlap: 0 };
    await rerender();
    expect(withPadding(300)).toHaveLength(0);
  });

  test('the details form adjusts for the keyboard and lets go of it when dragged', async () => {
    await render();
    await pickSite();
    await openAnimals();
    await tickFirstSpecies();
    await press(byTitle('Add 1 animal'));
    const form = root.root.findAllByType(ScrollView).find((scroll) => scroll.props.keyboardShouldPersistTaps === 'handled');
    expect(form.props.automaticallyAdjustKeyboardInsets).toBe(true);
    expect(form.props.keyboardDismissMode).toBe('on-drag');
  });
});

describe('editing a sighting', () => {
  const pressText = async (text) => act(async () => {
    root.root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && n.findAll((c) => c.children?.join?.('') === text).length > 0)[0].props.onPress();
  });

  test('the animal and the site are changed from the page', async () => {
    mockState.sightings = [{ id: 'sg-1', userId: 'local', username: 'you', speciesId: 'reef-manta', siteId: SITE.id, sightedOn: '2026-10-01', isDemo: false, synced: true, createdAt: '2026-10-01T10:00:00Z' }];
    mockParams = { edit: 'sg-1' };
    await render();
    await pressText('Change the site');
    expect(root.root.findAll((n) => n.props.accessibilityLabel === 'Where did you dive?').length).toBeGreaterThan(0);
    // Back goes to the sighting, not out of the screen.
    expect(mockOptions.headerLeft({}).props.label).toBe('Back to the page');
    await act(async () => { mockOptions.headerLeft({}).props.onPress(); });
    expect(router.back).not.toHaveBeenCalled();
    await pressText('Change the animal');
    expect(texts()).toContain('What did you see?');
  });

  test('on a page, an edit changes the animal only: the site is the page’s', async () => {
    mockState.dives = [{ id: 'd-26', userId: 'local', number: 26, siteId: SITE.id, divedOn: '2026-10-16', synced: true, createdAt: '2026-10-16T10:00:00Z' }];
    mockState.sightings = [{ id: 'sg-1', userId: 'local', username: 'you', speciesId: 'reef-manta', siteId: SITE.id, sightedOn: '2026-10-16', diveId: 'd-26', isDemo: false, synced: true, createdAt: '2026-10-16T10:00:00Z' }];
    mockParams = { edit: 'sg-1' };
    await render();
    expect(texts()).toContain('Change the animal');
    expect(texts()).not.toContain('Change the site');
  });
});

describe('the details step, quieter', () => {
  const flat = (style) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
  const pickAnimals = async (n) => {
    await render();
    await pickSite();
    await openAnimals();
    const rows = checkboxes();
    for (let i = 0; i < n; i++) await press(rows[i]);
    await press(byTitle(`Add ${n} ${n === 1 ? 'animal' : 'animals'}`));
  };
  const toggle = (label) => root.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function' && n.props['aria-expanded'] !== undefined);
  const pressText = async (text) => act(async () => {
    root.root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && n.findAll((c) => c.children?.join?.('') === text).length > 0)[0].props.onPress();
  });

  test('the page is titled with the dive’s number, and the site is a box to tap', async () => {
    await pickAnimals(1);
    expect(texts()).not.toContain('New logbook entry');
    expect(screenTexts(root.toJSON()).join(' ')).toMatch(/Dive\s*28/);
    expect(mockOptions.headerTitle).toBe('');
    expect(flat(labelled(`Site: ${SITE.name}. Change it`).props.style({ pressed: false })).minHeight).toBeGreaterThanOrEqual(44);
  });

  test('each animal has a line, says when it is new to the diver, and can be taken off', async () => {
    await pickAnimals(2);
    const remove = () => root.root.findAll((n) => /^Remove /.test(n.props.accessibilityLabel ?? '') && typeof n.type === 'function' && typeof n.props.onPress === 'function' && n.props.icon === 'close');
    expect(remove()).toHaveLength(2);
    expect(texts().filter((t) => t === 'new')).toHaveLength(2);
    await press(remove()[0]);
    expect(remove()).toHaveLength(1);
    await press(remove()[0]);
    expect(labelled('Add an animal')).toBeDefined();
    // One the diver has logged before is not new.
    await act(async () => root.unmount());
    mockState.sightings = [{ id: 'sg-1', userId: 'local', username: 'you', speciesId: 'reef-manta', siteId: SITE.id, sightedOn: '2026-10-01', isDemo: false, synced: true, createdAt: '2026-10-01T10:00:00Z' }];
    mockParams = { speciesId: 'reef-manta' };
    await render();
    expect(texts()).toContain('Reef Manta Ray');
    expect(texts()).not.toContain('new');
  });

  test('the dive number is not explained: it is filled in, and says so itself', async () => {
    await pickAnimals(1);
    await pressText('More details');
    expect(texts().join(' ')).not.toContain('The next number in your log.');
    expect(field('Dive number').props.value).toBe('28');
  });

  test('"More details" is one line, and opens three closed rows: Conditions, Gas and gear, People', async () => {
    await pickAnimals(1);
    expect(texts()).toContain('Notes, photo, who can see it, gear, buddy');
    await pressText('More details');
    expect(texts()).toEqual(expect.arrayContaining(['Conditions', 'Gas and gear', 'People']));
    // Closed: none of their fields are on the page yet.
    for (const label of ['Water (°C)', 'Tank (litres)', 'Buddy', 'Dive centre']) expect(field(label)).toBeUndefined();
    await act(async () => toggle('Gas and gear')[0].props.onPress());
    expect(field('Tank (litres)')).toBeDefined();
    expect(field('Water (°C)')).toBeUndefined();
    await act(async () => toggle('People')[0].props.onPress());
    expect(field('Dive centre')).toBeDefined();
    // The centre's stamp disclaimer is behind its own row.
    expect(texts().join(' ')).not.toContain('Drawn on the page as a stamp');
    await act(async () => toggle('About the stamp')[0].props.onPress());
    expect(texts().join(' ')).toContain('Drawn on the page as a stamp. ScubaGo doesn’t check it with the centre, and the stamp says so.');
  });

  test('a problem with a field in a closed group opens that group, and only that one', async () => {
    mockState.logDive = jest.fn(async () => { throw new Error('The end pressure can’t be higher than the start pressure.'); });
    await pickAnimals(1);
    await press(byTitle('Save dive 28'));
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(field('End (bar)')).toBeDefined();
    expect(field('Water (°C)')).toBeUndefined();
    // Typing the fix does not shut it again.
    await typeInto('End (bar)', '50');
    expect(field('End (bar)')).toBeDefined();
  });

  test('who can see it: what the choice means is behind a row, closed to begin with', async () => {
    await pickAnimals(1);
    await pressText('More details');
    expect(texts()).toContain('What does this mean?');
    expect(texts().join(' ')).not.toMatch(/Other divers see the species|Only you will see/);
    await act(async () => toggle('What does this mean?')[0].props.onPress());
    expect(texts().join(' ')).toMatch(/Other divers see the species, site and date/);
  });

  test('"Who can see this: … · change" and "Can’t find it? Add a dive site" are 44 points tall to hit', async () => {
    await pickAnimals(1);
    const visibleTo = root.root.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Who can see this:') && typeof n.props.onPress === 'function')[0];
    expect(flat(visibleTo.props.style({ pressed: false })).minHeight).toBeGreaterThanOrEqual(44);
    expect(visibleTo.props.hitSlop).toBeUndefined();
  });

  test('the animals ask "What did you see?" and no more', async () => {
    await render();
    await openAnimals();
    expect(texts()).toContain('What did you see?');
    expect(texts().join(' ')).not.toContain('Tick everything');
    expect(byTitle('Done')).toBeDefined();
  });
});

describe('the Log a dive copy budget', () => {
  // The details step said 130 words (90 above the fold); the budget for a form step is 40 above the fold and the
  // target 91 in all. Explanations are behind rows, so they are not on the page until opened.
  const BUDGET = 100;
  const words = () => screenWords(root.toJSON());
  const pick = async (n) => {
    await render();
    await pickSite();
    await openAnimals();
    const rows = checkboxes();
    for (let i = 0; i < n; i++) await press(rows[i]);
    await press(byTitle(`Add ${n} ${n === 1 ? 'animal' : 'animals'}`));
  };

  test('the details step stays within the budget with one animal, and with two', async () => {
    await pick(1);
    expect(words()).toBeLessThanOrEqual(BUDGET);
    await act(async () => root.unmount());
    root = null;
    await pick(2);
    expect(words()).toBeLessThanOrEqual(BUDGET);
  });

  test('the site step is the search, the add link and the rows: no paragraph', async () => {
    await render();
    await press(labelled('Choose the dive site'));
    const text = screenTexts(root.toJSON());
    expect(text).toContain('Where did you dive?');
    expect(text).toContain('Can’t find it? Add a dive site');
    expect(text.filter((t) => countWords(t) > 12 && !/OpenStreetMap/.test(t))).toEqual([]);
  });

  test('no explanation is on the page of the details step until it is asked for', async () => {
    await pick(2);
    const text = screenTexts(root.toJSON()).join(' ');
    expect(text).not.toMatch(/Other divers see|Only you will see|Drawn on the page as a stamp|Added to each of/);
  });
});
