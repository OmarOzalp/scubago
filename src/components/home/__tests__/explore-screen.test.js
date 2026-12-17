import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { createAudioPlayer } from 'expo-audio';
import { formatDate } from '@/components/sighting-row';
import ExploreScreen from '@/app/(tabs)/explore';
import { forgetKeeping, relieveMemory } from '../explorer-keep';
import { cardEntryView, EXPLORER, islandView, zoomRange } from '@/lib/explorer-view';
import { rememberCardEntry } from '../explorer-origin';

// How many tap gestures the screen makes (none: the explorer tells a double tap from a quick pinch itself).
let mockTapGestures = 0;
jest.mock('react-native-gesture-handler', () => {
  const chain = () => new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : () => chain()) });
  return {
    Gesture: { Pan: chain, Pinch: chain, Tap: () => { mockTapGestures++; return chain(); }, Simultaneous: () => ({}) },
    GestureDetector: ({ children }) => children,
    GestureHandlerRootView: ({ children, style }) => <root style={style}>{children}</root>,
  };
});
// tap-target loads three.js, which jest can't; the explorer only needs its zoom to tap-scale rule.
const tapScaleAt = (zoom) => 14 / (.42 * zoom);
jest.mock('../three/tap-target', () => ({ tapScaleAt: (zoom) => 14 / (.42 * zoom) }));
jest.mock('@/global.css', () => ({}));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ play: jest.fn(), pause: jest.fn(), remove: jest.fn() })),
}));
let mockForeground = true;
jest.mock('@/hooks/use-scene-active', () => ({ useSceneVisible: () => mockForeground && mockFocused }));
let mockReduced = false;
jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => mockReduced }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 20, bottom: 30, left: 0, right: 0 }) }));
// The screen is a tab: focused (on show) or not (closed, still mounted). A test turns focus on and off, then draws the screen again.
let mockFocused = true, mockParams = {};
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    // (setParams changes the route's params, as the router does: the screen reads them as it draws next)
    router: { back: jest.fn(), replace: jest.fn(), push: jest.fn(), dismiss: jest.fn(), canGoBack: () => true, setParams: jest.fn((changed) => { mockParams = { ...mockParams, ...changed }; }) },
    useLocalSearchParams: () => mockParams,
    useIsFocused: () => mockFocused,
    useFocusEffect: (callback) => { const focused = mockFocused; useEffect(() => (focused ? callback() : undefined), [callback, focused]); },
  };
});
jest.mock('@/components/home/sanctuary-scene', () => ({ SanctuaryScene: (props) => <scene {...props} /> }));
jest.mock('@/components/home/three/explorer-camera', () => ({ ExplorerCamera: () => null }));
jest.mock('@/components/home/three/sanctuary-environment', () => ({ WATER: { island: '#88ccc4', lagoon: '#8fd3c9', cove: '#7fc0b9' } }));
jest.mock('@/hooks/use-home-preferences', () => ({ useHomePreferences: () => ({ loading: false, preferences: { habitat: 'island', name: 'Home' } }) }));
// The diver's sightings (a test may log some).
let mockSightings = [];
jest.mock('@/lib/store', () => ({
  useAppStore: (select) => select({ ready: true }),
  useSiteById: () => (id) => id === 'blue-corner' ? { name: 'Blue Corner' } : undefined,
  useMySightings: () => mockSightings,
  useMyUserId: () => 'me',
}));

let root;
beforeEach(async () => { global.IS_REACT_ACT_ENVIRONMENT = true; jest.useFakeTimers(); mockSightings = []; mockFocused = true; mockParams = {}; forgetKeeping(); delete process.env.EXPO_PUBLIC_EXPLORER_KEEP; await AsyncStorage.clear(); });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; mockReduced = false; jest.useRealTimers(); });

test('the explorer draws the island full screen with its own camera, and its buttons zoom, show the whole ocean and close it', async () => {
  await act(async () => { root = create(<ExploreScreen />); });
  const scene = () => root.root.findByType('scene');
  const explorer = scene().props.explorer.camera.props.explorer;
  expect(scene().props.habitat).toBe('island');
  // It learns the screen's size from layout, then starts all the way out, the whole ocean in view.
  const surface = root.root.findAll((node) => typeof node.props.onLayout === 'function' && node.props.collapsable === false)[0];
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  const range = zoomRange({ width: 390, height: 844, level: 1 });
  expect(explorer.view.zoom).toBeCloseTo(range.min, 6);
  expect(scene().props.explorer.tapScale).toBeCloseTo(tapScaleAt(range.min), 6);
  // The scene reads the zoom as it is now, for the reef's small life.
  expect(scene().props.explorer.zoom()).toBe(explorer.view.zoom);

  // Zoom in with the button: once the move settles, tap targets shrink in the world to keep their size on screen.
  const press = (label) => root.root.findByProps({ accessibilityLabel: label }).props.onPress();
  await act(async () => { press('Zoom in'); for (let i = 0; i < 120; i++) explorer.step(1 / 60); });
  expect(explorer.view.zoom).toBeGreaterThan(range.min * 1.5);
  expect(scene().props.explorer.tapScale).toBeCloseTo(tapScaleAt(explorer.view.zoom), 6);
  await act(async () => { press('Show the whole ocean'); for (let i = 0; i < 120; i++) explorer.step(1 / 60); });
  expect(explorer.view.zoom).toBeCloseTo(range.min, 6);
  // All the way out already: zooming out leaves it there.
  await act(async () => { press('Zoom out'); for (let i = 0; i < 120; i++) explorer.step(1 / 60); });
  expect(explorer.view.zoom).toBeCloseTo(range.min, 6);

  press('Close the explorer');
  expect(router.back).toHaveBeenCalled();
  // The hint is there to start with (it says to tap an animal, too), and fades.
  expect(root.root.findAll((node) => node.props.children === 'Tap an animal to meet it.\nPinch to zoom, drag to look around.').length).toBeGreaterThan(0);
});

test('it tells the scene which islands to build first and which kept picture of its opening view to show: the key is known once the screen is measured', async () => {
  twoIslands();
  await act(async () => { root = create(<ExploreScreen />); });
  const scene = () => root.root.findByType('scene').props.explorer;
  expect(scene().pictureKey).toBeNull();
  const surface = root.root.findAll((node) => typeof node.props.onLayout === 'function' && node.props.collapsable === false)[0];
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  // The islands in the ocean, the level, the island it opens on and the shape of the screen.
  expect(scene().pictureKey).toBe('2|coral-reef,kelp-forest|1|coral-reef|0.46');
  // The island it opens on is built first, its neighbours in view with it, then the rest (the Kelp Forest lies 25 units away: out of view on a phone).
  const { order, near } = scene().near();
  expect(order).toEqual(['coral-reef', 'kelp-forest']);
  expect(near).toBe(1);
  // The picture is of the view while nothing has moved it.
  expect(scene().opening()).toBe(true);
  const explorer = scene().camera.props.explorer;
  await act(async () => { explorer.zoomBy(EXPLORER.step); });
  expect(scene().opening()).toBe(false);
  // The scene can hear the view move (to let the picture go).
  expect(scene().watch).toBe(explorer.watch);
});

test('under the demo banner the explorer is the window less the banner, so its buttons at the bottom stay on screen; without it, the window', async () => {
  const { useWindowDimensions } = require('react-native');
  const { DemoBannerHeight } = require('@/components/demo/demo-banner');
  const Probe = () => { probe.window = useWindowDimensions(); return null; };
  const probe = {};
  const rootStyle = () => styleOf(root.root.findByType('root'));
  await act(async () => { root = create(<DemoBannerHeight.Provider value={84}><Probe /><ExploreScreen /></DemoBannerHeight.Provider>); });
  expect(probe.window.height).toBeGreaterThan(84);
  expect(rootStyle().height).toBe(probe.window.height - 84);
  expect(rootStyle().width).toBe(probe.window.width);
  // The zoom buttons are laid out from the bottom of that.
  const controls = root.root.findAll((node) => node.type === 'View' && node.findAll((n) => n.props.accessibilityLabel === 'Zoom in').length > 0 && styleOf(node).position === 'absolute');
  expect(styleOf(controls[controls.length - 1]).bottom).toBe(0);
  await act(async () => root.unmount());
  await act(async () => { root = create(<><Probe /><ExploreScreen /></>); });
  expect(rootStyle().height).toBe(probe.window.height);
});

test('opened again from Home’s card with its scene kept, it starts with the island where the card showed it, then eases to its own view; built afresh, it opens there at once', async () => {
  await act(async () => { root = create(<ExploreScreen />); });
  const surface = root.root.findAll((node) => typeof node.props.onLayout === 'function' && node.props.collapsable === false)[0];
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  const explorer = root.root.findByType('scene').props.explorer.camera.props.explorer, frame = explorer.frame;
  const card = { x: 195, y: 253, zoom: 30.5 }, rest = islandView(frame, 0, 0);
  const reopen = async () => {
    mockFocused = false; await act(async () => root.update(<ExploreScreen />));
    rememberCardEntry(card);
    mockFocused = true; await act(async () => root.update(<ExploreScreen />));
  };
  // Closed (the scene kept, still mounted) and opened again from the card: where the card had the island, and on to its own view.
  await reopen();
  expect(explorer.view).toEqual(cardEntryView(frame, 0, 0, card));
  expect(explorer.opening).toBe(true);
  await act(async () => { for (let i = 0; i < 150; i++) explorer.step(1 / 60); });
  expect(explorer.view.z).toBeCloseTo(rest.z, 2);
  expect(explorer.view.zoom).toBeCloseTo(rest.zoom, 2);
  // Opened from elsewhere (no card): straight there; the card's place is taken once.
  mockFocused = false; await act(async () => root.update(<ExploreScreen />));
  mockFocused = true; await act(async () => root.update(<ExploreScreen />));
  expect(explorer.view).toEqual(rest);
  // A phone short of memory lets the closed scene go: built afresh (its kept picture standing in), it opens on its own view at once.
  relieveMemory();
  mockFocused = false; await act(async () => root.update(<ExploreScreen />));
  await act(async () => { jest.advanceTimersByTime(2000); });
  expect(root.root.findAllByType('scene')).toHaveLength(0);
  rememberCardEntry(card);
  mockFocused = true; await act(async () => root.update(<ExploreScreen />));
  expect(explorer.view).toEqual(rest);
});

test('no tap gesture on the screen: one would count two quick pinches as a double tap and zoom in', async () => {
  await act(async () => { root = create(<ExploreScreen />); });
  expect(mockTapGestures).toBe(0);
});

test('with small life on the reef, the hint says it is there to find up close', async () => {
  const sighting = (speciesId, i) => ({ id: `s${i}`, speciesId, siteId: 'blue-corner', sightedOn: '2026-01-0' + (i + 1), isDemo: false });
  mockSightings = [sighting('reef-manta', 0), sighting('pygmy-seahorse', 1), sighting('giant-clam', 2)];
  await act(async () => { root = create(<ExploreScreen />); });
  const hint = root.root.findAll((node) => typeof node.props.children === 'string' && node.props.children.includes('small creatures'));
  expect(hint.length).toBeGreaterThan(0);
  expect(hint[0].props.children).toBe('Tap an animal to meet it.\n2 small creatures live on the reef. Zoom in to find them.');
});

// The sightings of two islands' animals: Home's reef and the Kelp Forest.
const twoIslands = () => {
  const sighting = (speciesId, i) => ({ id: `s${i}`, speciesId, siteId: 'blue-corner', sightedOn: '2026-01-0' + (i + 1), isDemo: false });
  mockSightings = [sighting('reef-manta', 0), sighting('sea-otter', 1)];
};
const { StyleSheet } = require('react-native');
const styleOf = (node) => StyleSheet.flatten(node.props.style);

test('the title pill is the island’s name alone, and a long home name is cut short rather than run into the buttons', async () => {
  await act(async () => { root = create(<ExploreScreen />); });
  const label = root.root.findAll((node) => node.props.numberOfLines === 1 && node.props.children === 'Home');
  expect(label.length).toBeGreaterThan(0);
  expect(label[0].props.numberOfLines).toBe(1);
  // Nothing in front of it, and it is not drawn in capitals: the old line read “YOUR OCEAN · MY LITTLE ISL…”.
  expect(root.root.findAll((node) => typeof node.props.children === 'string' && /YOUR OCEAN/i.test(node.props.children))).toHaveLength(0);
  // The pill itself shrinks to what the buttons leave it, and a screen reader still hears whose island it is.
  const pill = root.root.findAll((node) => node.props.accessibilityLiveRegion === 'polite')[0];
  expect(styleOf(pill).flexShrink).toBe(1);
  expect(pill.props.accessibilityLabel).toBe('Your island, Home');
});

const buttonsLabelled = (match) => root.root.findAll((node) => typeof node.props.onPress === 'function' && typeof node.props.accessibilityLabel === 'string' && match(node.props.accessibilityLabel));
const once = (nodes) => [...new Map(nodes.map((n) => [n.props.onPress, n])).values()];

test('with several islands, one compact switcher replaces the island buttons; its list rows are at least 44 points tall; the hint does not repeat what it shows', async () => {
  twoIslands();
  await act(async () => { root = create(<ExploreScreen />); });
  // No row of big buttons: nothing offers to sail until the switcher is opened.
  expect(buttonsLabelled((l) => l.endsWith('Sail there'))).toHaveLength(0);
  const switcher = once(buttonsLabelled((l) => l.endsWith('Choose an island')));
  expect(switcher).toHaveLength(1);
  expect(switcher[0].props.accessibilityLabel).toBe('Home. Choose an island');
  expect(switcher[0].props.accessibilityState).toEqual({ expanded: false });
  expect(switcher[0].props.accessibilityRole).toBe('button');
  await act(async () => switcher[0].props.onPress());
  expect(once(buttonsLabelled((l) => l.endsWith('Choose an island')))[0].props.accessibilityState).toEqual({ expanded: true });
  // (The host views, whose style is the one drawn.)
  const rows = root.root.findAll((node) => node.type === 'View' && typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.endsWith('Sail there'));
  expect(rows.map((r) => r.props.accessibilityLabel)).toEqual(['Home, Coral Reef, in view. Sail there', 'Kelp Forest. Sail there']);
  for (const row of rows) expect(styleOf(row).minHeight).toBeGreaterThanOrEqual(44);
  // The row names the island as the pill does (the diver's own name for Home's, with its habitat as a quiet second line), and the current one is marked selected with a check.
  expect(rows[0].props.accessibilityState).toEqual({ selected: true });
  expect(rows[1].props.accessibilityState).toEqual({ selected: false });
  const shown = rows.map((row) => row.findAll((n) => n.type === 'Text').map((n) => [n.props.children].flat().join('')));
  expect(shown).toEqual([['Home', 'Coral Reef', '1 / 87'], ['Kelp Forest', '1 / 15']]);
  expect(rows[0].findAll((n) => n.props.name === 'check' || n.type === 'svg').length + rows[0].findAll((n) => n.props.weight === 'bold').length).toBeGreaterThan(0);
  expect(rows[1].findAll((n) => n.props.weight === 'bold')).toHaveLength(0);
  expect(texts()).toContain('View all islands');
  expect(texts().some((text) => text.startsWith('Tap an animal to meet it'))).toBe(false);
});

test('choosing an island in the switcher sails there and closes the list; the explorer keeps its X, zoom and locate buttons', async () => {
  twoIslands();
  await act(async () => { root = create(<ExploreScreen />); });
  const explorer = root.root.findByType('scene').props.explorer.camera.props.explorer;
  const visit = jest.spyOn(explorer, 'visit');
  await act(async () => once(buttonsLabelled((l) => l.endsWith('Choose an island')))[0].props.onPress());
  await act(async () => once(buttonsLabelled((l) => l === 'Kelp Forest. Sail there'))[0].props.onPress());
  expect(visit).toHaveBeenCalledWith(1);
  expect(buttonsLabelled((l) => l.endsWith('Sail there'))).toHaveLength(0);
  for (const label of ['Close the explorer', 'Zoom in', 'Zoom out', 'Show the whole ocean']) expect(buttonsLabelled((l) => l === label).length).toBeGreaterThan(0);
});

test('with one island there is nothing to switch: the title is plain text', async () => {
  await act(async () => { root = create(<ExploreScreen />); });
  expect(buttonsLabelled((l) => l.endsWith('Choose an island'))).toHaveLength(0);
});

const hintShown = () => root.root.findAll((node) => typeof node.props.children === 'string' && node.props.children.startsWith('Tap an animal to meet it')).length > 0;
const open = async () => { await act(async () => { root = create(<ExploreScreen />); }); };
const leave = async () => { await act(async () => root.unmount()); root = null; };

test('the hint is there the first three times the explorer opens, and never after', async () => {
  for (let visit = 1; visit <= 3; visit++) {
    await open();
    expect(hintShown()).toBe(true);
    await leave();
  }
  expect(await AsyncStorage.getItem('scubago.explorerHintShown.v1')).toBe('3');
  await open();
  expect(hintShown()).toBe(false);
  // Everything else is still there.
  expect(root.root.findAll((node) => node.props.accessibilityLabel === 'Zoom in').length).toBeGreaterThan(0);
});

// Every piece of text the overlay draws (a Text's children joined: a count beside a word is one line).
const texts = () => root.root.findAll((node) => node.type === 'Text').map((node) => [node.props.children].flat().join(''));
const words = (text) => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,%/+-]*/gu)?.length ?? 0;

// The copy budget, updated deliberately with the island guide and the meet card (meet-in-the-water): each is counted on its own.
test('copy budget: the hint reads in at most 13 words; besides the island’s name the overlay says one line of the guide (at most 5 words), and a meet card no sentence', async () => {
  await open();
  const hint = root.root.findAll((node) => typeof node.props.children === 'string' && node.props.children.startsWith('Tap an animal to meet it'))[0];
  expect(words(hint.props.children)).toBeLessThanOrEqual(13);
  // Nothing logged: nothing lives here to guide to.
  expect(texts()).toEqual(['Home', hint.props.children]);
  await leave();
  // The demo diver's islands: the guide's one line under the name.
  demoSightings();
  await open();
  const shown = texts(), line = shown.find((text) => / logged · /.test(text));
  expect(shown).toEqual(['Home', line, expect.stringMatching(/^Tap an animal to meet it/)]);
  expect(words(line)).toBeLessThanOrEqual(5);
  // A meet card: a name, two small chips and two buttons (and the guide's line, the name and nothing else; the hint steps aside).
  await act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  const card = root.root.findByProps({ testID: 'meet-card' });
  const said = card.findAll((node) => node.type === 'Text').map((node) => [node.props.children].flat().join(''));
  expect(said).toEqual(['Reef Manta Ray', 'Uncommon', expect.stringMatching(/^Logged /), expect.stringMatching(/^First seen/), 'Species page', 'See in 3D']);
  expect(said.filter((text) => !text.startsWith('First seen')).reduce((sum, text) => sum + words(text), 0)).toBeLessThanOrEqual(12);
  expect(texts().filter((text) => !said.includes(text))).toEqual(['Home', line]);
});

/** The scene's props (the explorer's SanctuaryScene: its ways to meet an animal, the pose board, who is kept on show). */
const scene = () => root.root.findByType('scene').props;
/** The demo diver's whole log (more species at Home's island than it shows at once). */
const demoSightings = () => {
  const { buildDemoLog } = require('@/lib/demo-log');
  mockSightings = buildDemoLog('2026-12-07').sightings;
};
/** The pose board answering for every species, wherever (a reader standing in for the islands' swimming): `seen` says whether it is in sight. */
const answerFor = (seen = true) => scene().poses.join({ pose: (id, out) => { out.x = 1; out.y = 0; out.z = 1; out.heading = 0; out.length = 2; out.seen = seen; out.arriving = false; return true; }, species: () => [] });
const pressLabel = async (label) => { await act(async () => once(buttonsLabelled((l) => l === label))[0].props.onPress()); };

test('a tap on an animal meets it: the camera follows it (never busy), and its card has its name, rarity, times logged, its page, the 3D close-up and a close, every target 44 points or more, announced', async () => {
  const { AccessibilityInfo } = require('react-native');
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  const sighting = (speciesId, i) => ({ id: `s${i}`, speciesId, siteId: 'blue-corner', sightedOn: '2026-01-0' + (i + 1), isDemo: false });
  mockSightings = [sighting('reef-manta', 0), sighting('reef-manta', 1), sighting('whale-shark', 2)];
  await open();
  const surface = root.root.findAll((node) => typeof node.props.onLayout === 'function' && node.props.collapsable === false)[0];
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  const explorer = scene().explorer.camera.props.explorer;
  answerFor();
  // (the scene says who is on the island: the manta is on show, so it is kept there while it is met)
  const { startLineup } = require('@/lib/swimming');
  await act(async () => scene().onLineups(new Map([['coral-reef', startLineup(scene().islands[0].residents)]])));
  await act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  expect(explorer.following).toBe(true);
  expect(scene().explorer.busy()).toBe(false);
  expect(scene().featured).toEqual({ 'coral-reef': ['reef-manta'] });
  expect(texts()).toContain(`First seen at Blue Corner · ${formatDate('2026-01-01')}`);
  expect(announce).toHaveBeenLastCalledWith('Reef Manta Ray. Uncommon, logged 2 times.');
  const card = root.root.findByProps({ testID: 'meet-card' });
  for (const target of card.findAll((node) => node.type === 'View' && node.props.accessibilityRole === 'button')) {
    const style = styleOf(target);
    expect(Math.max(style.minHeight ?? 0, style.height ?? 0)).toBeGreaterThanOrEqual(44);
  }
  await pressLabel('Reef Manta Ray: species page');
  expect(router.push).toHaveBeenLastCalledWith('/species/reef-manta');
  await pressLabel('See the reef manta ray in 3D');
  expect(router.push).toHaveBeenLastCalledWith({ pathname: '/inspect', params: { species: 'reef-manta' } });
  // Another tap on the water (a finger) stops the follow, the card staying; the close takes the card away.
  explorer.touch([{ id: 1, x: 0, y: 0 }], 0);
  expect(explorer.following).toBe(false);
  expect(root.root.findAllByProps({ testID: 'meet-card' }).length).toBeGreaterThan(0);
  await pressLabel('Close');
  expect(root.root.findAllByProps({ testID: 'meet-card' })).toHaveLength(0);
  expect(scene().featured).toBeUndefined();
  announce.mockRestore();
});

test('a tap follows the swimmer and names its response briefly before restoring the dive memory', async () => {
  demoSightings();
  await open();
  answerFor();
  const respond = jest.fn().mockReturnValueOnce('somersault').mockReturnValue(null);
  const leave = scene().poses.onEncounter(respond);
  const tap = () => act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  await tap();
  expect(respond).toHaveBeenCalledWith('reef-manta', expect.any(Function));
  expect(scene().explorer.camera.props.explorer.following).toBe(true);
  expect(texts()).toContain('Feeding loop');
  await tap();
  expect(texts()).toContain('Feeding loop');
  await act(async () => jest.advanceTimersByTime(3700));
  expect(texts()).not.toContain('Feeding loop');
  expect(texts().some((t) => t.startsWith('First seen'))).toBe(true);
  leave();
  await tap();
  expect(respond).toHaveBeenCalledTimes(2);
});

test('preparing a move keeps the memory visible and taking the camera back cancels outstanding labels', async () => {
  demoSightings();
  await open();
  answerFor();
  const cancel = jest.fn();
  let notice;
  scene().poses.onEncounter((id, notify) => { notice = notify; return null; }, cancel);
  await act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  expect(texts().some(t => t.startsWith('First seen'))).toBe(true);
  await act(async () => notice('somersault'));
  expect(texts()).toContain('Feeding loop');
  cancel.mockClear();
  await act(async () => scene().explorer.camera.props.explorer.zoomBy(2));
  expect(cancel).toHaveBeenCalled();
  await act(async () => notice('manta-leap'));
  expect(texts()).not.toContain('Leaping clear');
});

test('another tap on the same preparing animal preserves the original notification', async () => {
  demoSightings();
  await open();
  scene().poses.join({ pose: (_, out) => { out.seen = true; out.wide = true; return true; }, species: () => [] });
  const respond = jest.fn(() => null);
  scene().poses.onEncounter(respond);
  await act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  await act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  expect(respond).toHaveBeenCalledTimes(1);
  await act(async () => respond.mock.calls[0][1]('somersault'));
  expect(texts()).toContain('Feeding loop');
});

test('landscape keeps the close, inspection and species actions on a short card', async () => {
  demoSightings();
  await open();
  answerFor();
  const surface = root.root.findAll(n => n.props.collapsable === false && n.props.onLayout)[0];
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 844, height: 390 } } }));
  await act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  expect(root.root.findAllByProps({ testID: 'meet-card' })[0].props.style).toBeDefined();
  expect(texts()).not.toContain('Uncommon');
  expect(texts()).toEqual(expect.arrayContaining(['See in 3D', 'Species page']));
  await pressLabel('Close');
});

test('Reduce Motion opens the card without asking the animal to move', async () => {
  mockReduced = true;
  demoSightings();
  await open();
  answerFor();
  const respond = jest.fn(() => 'somersault');
  scene().poses.onEncounter(respond);
  await act(async () => scene().onMeet('reef-manta', 'coral-reef'));
  expect(respond).not.toHaveBeenCalled();
  expect(texts()).toContain('Reef Manta Ray');
});

test('the island guide: one line for the island in view; opened, follow one on show, call one in (it is kept on show at its island, and followed as it comes), or open the area’s set still to find', async () => {
  demoSightings();
  await open();
  const surface = root.root.findAll((node) => typeof node.props.onLayout === 'function' && node.props.collapsable === false)[0];
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  const explorer = scene().explorer.camera.props.explorer;
  const { guideFor } = require('../island-guide');
  const { startLineup } = require('@/lib/swimming');
  const home = scene().islands.find((place) => place.key === 'coral-reef'), lineup = startLineup(home.residents);
  await act(async () => scene().onLineups(new Map([['coral-reef', lineup]])));
  const found = new Set(scene().residents.map((r) => r.species.id)), guide = guideFor('coral-reef', home.residents, lineup, found);
  const chip = once(buttonsLabelled((l) => l.endsWith('Island guide')))[0];
  expect(chip.props.accessibilityLabel).toBe(`${guide.here} animals logged, ${guide.toFind} still to find. Island guide`);
  await act(async () => chip.props.onPress());
  // Follow one on show.
  const anyone = answerFor();
  await pressLabel(`${guide.onShow[0].species.commonName}, swimming now. Follow it`);
  expect(explorer.following).toBe(true);
  expect(buttonsLabelled((l) => l.endsWith('Follow it'))).toHaveLength(0);
  // Call one in: kept on show at its island, the follow waiting for it to come into view, the card saying it is on its way.
  await act(async () => once(buttonsLabelled((l) => l.endsWith('Island guide')))[0].props.onPress());
  const called = guide.waiting[0].species;
  await pressLabel(`${called.commonName}, waiting its turn. Call it in`);
  expect(scene().featured).toEqual({ 'coral-reef': [called.id] });
  expect(explorer.awaiting).toBe(true);
  expect(root.root.findByProps({ testID: 'meet-card' }).findAll((node) => node.type === 'Text').map((node) => node.props.children)).toContain('On its way');
  // One of the reef's small creatures: the view is taken to it once (it stays at home on its perch: not followed), zoomed in close, with its card.
  anyone();
  scene().poses.join({ pose: (id, out) => { if (id !== guide.onReef[0].species.id) return false; Object.assign(out, { x: .5, y: -.3, z: .8, heading: 0, length: .4, halfLength: .2, halfWidth: .2, seen: true, arriving: false, kind: 'fixed' }); return true; }, species: () => [] });
  await act(async () => once(buttonsLabelled((l) => l.endsWith('Island guide')))[0].props.onPress());
  const before = explorer.view.zoom;
  await pressLabel(`${guide.onReef[0].species.commonName}, on the reef. Zoom in on it`);
  expect(explorer.following).toBe(false);
  expect(explorer.moving).toBe(true);
  await act(async () => { for (let i = 0; i < 240; i++) explorer.step(1 / 60); });
  expect(explorer.view.zoom).toBeGreaterThan(before * 2);
  expect(root.root.findByProps({ testID: 'meet-card' }).findAll((node) => node.type === 'Text').map((node) => node.props.children)[0]).toBe(guide.onReef[0].species.commonName);
  expect(scene().featured).toBeUndefined();
  // The rest still to find, area by area: each area's set in the field guide (at Home's island, the Open Ocean's too).
  await act(async () => once(buttonsLabelled((l) => l.endsWith('Island guide')))[0].props.onPress());
  const ocean = guide.areas.find((area) => area.id === 'open-ocean');
  await pressLabel(`${ocean.toFind} still to find in the Open Ocean. Open them in the field guide`);
  expect(router.push).toHaveBeenLastCalledWith('/rewards/collections/area-open-ocean');
});

test('opened to follow an animal (Home’s meet card: ?follow=), it is called in at its island, kept on show, and followed as it comes into view', async () => {
  demoSightings();
  mockParams = { island: 'coral-reef', follow: 'reef-manta' };
  await open();
  const explorer = scene().explorer.camera.props.explorer;
  expect(scene().featured).toEqual({ 'coral-reef': ['reef-manta'] });
  expect(explorer.awaiting).toBe(true);
  expect(root.root.findAllByProps({ testID: 'meet-card' }).length).toBeGreaterThan(0);
  // (a species not logged, or one that does not swim, is not followed)
  await leave();
  mockParams = { follow: 'not-a-species' };
  await open();
  expect(scene().featured).toBeUndefined();
});

test('the label names the met animal’s island while the view is on it (followed, or awaited); once a finger stops the follow, the island in view again, the card staying', async () => {
  twoIslands();
  await open();
  const surface = root.root.findAll((node) => typeof node.props.onLayout === 'function' && node.props.collapsable === false)[0];
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  const explorer = scene().explorer.camera.props.explorer;
  const label = () => once(buttonsLabelled((l) => l.endsWith('Choose an island')))[0].props.accessibilityLabel;
  expect(label()).toBe('Home. Choose an island');
  const anyone = answerFor();
  // The sea otter met at the Kelp Forest (the view still over Home's island as the follow begins).
  await act(async () => scene().onMeet('sea-otter', 'kelp-forest'));
  expect(explorer.following).toBe(true);
  expect(label()).toBe('Kelp Forest. Choose an island');
  // A finger lands: the follow stops, the card stays, and the label names the island in view.
  await act(async () => explorer.touch([{ id: 1, x: 0, y: 0 }], 0));
  expect(explorer.following).toBe(false);
  expect(root.root.findAllByProps({ testID: 'meet-card' }).length).toBeGreaterThan(0);
  expect(label()).toBe('Home. Choose an island');
  await act(async () => explorer.touch([], 100));
  // Met again, then gone from every island: the follow ends on its own, and within a moment the label is the island in view's again.
  await act(async () => scene().onMeet('sea-otter', 'kelp-forest'));
  expect(label()).toBe('Kelp Forest. Choose an island');
  anyone();
  await act(async () => { explorer.step(1 / 60); });
  expect(explorer.following).toBe(false);
  expect(label()).toBe('Home. Choose an island');
});

test('?follow= is taken once, by the open it came with: back from a page opened over the explorer, a closed card stays closed and another animal met is not replaced', async () => {
  demoSightings();
  mockParams = { island: 'coral-reef', follow: 'reef-manta' };
  await open();
  expect(scene().featured).toEqual({ 'coral-reef': ['reef-manta'] });
  // (cleared from the route as it is taken)
  expect(router.setParams).toHaveBeenLastCalledWith({ follow: undefined });
  expect(mockParams).toEqual({ island: 'coral-reef', follow: undefined });
  const refocus = async () => {
    mockFocused = false; await act(async () => root.update(<ExploreScreen />));
    mockFocused = true; await act(async () => root.update(<ExploreScreen />));
  };
  const explorer = scene().explorer.camera.props.explorer;
  // The card closed, then a page opened over the explorer and closed again: no card, nobody called in.
  await pressLabel('Close');
  await refocus();
  expect(root.root.findAllByProps({ testID: 'meet-card' })).toHaveLength(0);
  expect(scene().featured).toBeUndefined();
  expect(explorer.awaiting).toBe(false);
  // Another animal met since, and its page opened over the explorer: back, the manta is not called in in its place.
  answerFor();
  await act(async () => scene().onMeet('whale-shark', 'coral-reef'));
  await refocus();
  expect(scene().featured).toBeUndefined();
  expect(explorer.awaiting).toBe(false);
  // A new open from Home's meet card asks again, and is taken.
  mockParams = { island: 'coral-reef', follow: 'reef-manta' };
  await refocus();
  expect(scene().featured).toEqual({ 'coral-reef': ['reef-manta'] });
  expect(explorer.awaiting).toBe(true);
});

test.each([[1512, 774], [390, 844], [320, 568], [844, 390], [712, 320]])('the ocean overview at %i × %i labels each destination and restores its guide', async (width, height) => {
  demoSightings();
  await open();
  const surface = root.root.find((n) => n.type === 'View' && n.props.collapsable === false && !!n.props.onLayout);
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width, height } } }));
  const explorer = scene().explorer.camera.props.explorer;
  await act(async () => { explorer.holdStill(true); });
  await pressLabel('Show the whole ocean');
  const tags = () => once(buttonsLabelled((l) => l.startsWith('Visit ')));
  expect(tags()).toHaveLength(5);
  const markers = root.root.findAll((n) => n.type === 'View' && n.props.accessibilityLabel?.startsWith('Visit ')).map(styleOf);
  expect(markers).toHaveLength(5);
  for (const style of markers) {
    expect(style.left).toBeGreaterThanOrEqual(0);
    expect(style.left + style.width).toBeLessThanOrEqual(width);
    expect(style.top).toBeGreaterThanOrEqual(20);
    expect(style.top + 58).toBeLessThanOrEqual(height - 30);
    if (style.top < 20 + 60) expect(style.left + style.width).toBeLessThanOrEqual(width - 170);
    if (style.top + 58 > height - 30 - 176) expect(style.left + style.width).toBeLessThanOrEqual(width - 60);
    for (const other of markers) {
      if (other === style || Math.abs(other.top - style.top) >= 62) continue;
      expect(style.left + style.width + 4 <= other.left || other.left + other.width + 4 <= style.left).toBe(true);
    }
  }
  expect(buttonsLabelled((l) => l.endsWith('Island guide'))).toHaveLength(0);
  await act(async () => tags().find(n => n.props.accessibilityLabel.startsWith('Visit Kelp Forest')).props.onPress());
  expect(tags()).toHaveLength(0);
  expect(explorer.island).toBe(scene().islands.findIndex((i) => i.key === 'kelp-forest'));
  expect(once(buttonsLabelled((l) => l.endsWith('Island guide')))).toHaveLength(1);
});

test('lighting changes keep the same explorer camera and sound requires an explicit tap', async () => {
  demoSightings();
  await open();
  const camera = scene().explorer.camera.props.explorer;
  expect(scene().explorer.light).toBe('day');
  await pressLabel('Ocean settings');
  expect(once(buttonsLabelled((l) => l === 'Ocean sounds'))[0].props.accessibilityState.checked).toBe(false);
  await pressLabel('Sunset');
  expect(scene().explorer.light).toBe('sunset');
  await pressLabel('Night');
  expect(scene().explorer.light).toBe('night');
  await pressLabel('Day');
  expect(scene().explorer.camera.props.explorer).toBe(camera);
  await pressLabel('Close ocean settings');
  expect(buttonsLabelled((l) => l === 'Night')).toHaveLength(0);
});

test('Zen Mode pauses both layers and the view together, then restores Explorer on exit', async () => {
  demoSightings();
  await open();
  const camera = scene().explorer.camera.props.explorer;
  await pressLabel('Ocean settings');
  await pressLabel('Start Zen Mode');
  expect(scene().explorer.zen.key).toBe('coral-reef');
  expect(buttonsLabelled(l => l === 'Zoom in')).toHaveLength(0);
  const players = createAudioPlayer.mock.results.map(r => r.value);
  expect(players).toHaveLength(2);
  for (const player of players) {
    expect(player.loop).toBe(true);
    expect(player.play).toHaveBeenCalledTimes(1);
  }
  await act(async () => { jest.advanceTimersByTime(6000); });
  await pressLabel('Show Zen controls');
  await pressLabel('Pause Zen Mode');
  expect(scene().paused).toBe(true);
  for (const player of players) expect(player.pause).toHaveBeenCalledTimes(1);
  await pressLabel('Resume Zen Mode');
  mockForeground = false;
  await act(async () => root.update(<ExploreScreen />));
  expect(scene().paused).toBe(true);
  for (const player of players) expect(player.pause).toHaveBeenCalledTimes(2);
  mockForeground = true;
  await act(async () => root.update(<ExploreScreen />));
  expect(scene().paused).toBe(false);
  expect(createAudioPlayer).toHaveBeenCalledTimes(2);
  for (const player of players) expect(player.play).toHaveBeenCalledTimes(3);
  await pressLabel('Zen sounds');
  expect(scene().paused).toBe(false);
  for (const player of players) expect(player.pause).toHaveBeenCalledTimes(3);
  await pressLabel('Exit Zen Mode');
  expect(scene().explorer.zen).toBeUndefined();
  expect(scene().explorer.camera.props.explorer).toBe(camera);
  expect(buttonsLabelled(l => l === 'Zoom in').length).toBeGreaterThan(0);
  for (const player of players) expect(player.remove).toHaveBeenCalledTimes(1);
});

test('sound stops on backgrounding, leaving Explorer and switching it off from the overview', async () => {
  createAudioPlayer.mockClear();
  demoSightings();
  await open();
  expect(createAudioPlayer).not.toHaveBeenCalled();
  await pressLabel('Ocean settings');
  await pressLabel('Ocean sounds');
  await pressLabel('Close ocean settings');
  const player = () => createAudioPlayer.mock.results.at(-1).value;
  expect(player().play).toHaveBeenCalledTimes(1);
  mockForeground = false; await act(async () => root.update(<ExploreScreen />));
  expect(player().remove).toHaveBeenCalledTimes(1);
  mockForeground = true; await act(async () => root.update(<ExploreScreen />));
  expect(createAudioPlayer).toHaveBeenCalledTimes(2);
  mockFocused = false; await act(async () => root.update(<ExploreScreen />));
  expect(player().remove).toHaveBeenCalledTimes(1);
  mockFocused = true; await act(async () => root.update(<ExploreScreen />));
  const surface = root.root.find((n) => n.type === 'View' && n.props.collapsable === false && !!n.props.onLayout);
  await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 844 } } }));
  await act(async () => { scene().explorer.camera.props.explorer.holdStill(true); });
  await pressLabel('Show the whole ocean');
  await pressLabel('5 islands. Choose an island');
  await pressLabel('Ocean settings');
  expect(player().remove).not.toHaveBeenCalled();
  await pressLabel('Ocean sounds');
  expect(player().remove).toHaveBeenCalledTimes(1);
});
