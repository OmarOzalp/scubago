// Going to a section (src/lib/sections.ts's goToSection) from wherever the button is: a tab, a page over the tabs, a dialog, or a
// page opened straight from a link. It must land on the section, close what is stacked over the tabs first, never stack a
// second copy of the tabs, and do nothing on the section already on screen. With no tabs under it (a page opened from a link),
// the section opens over the page, so that Back comes back to it; a dialog or the not-found page opened that way is replaced.
// A dialog with unsaved work (useDiscardGuard) asks once: Cancel leaves everything as it was, Discard closes back to the section.
// These run the app's real buttons (the badge page's "See your stamps", the demo banner and its "Start your own log" in a dialog,
// the error card's "Back to my home", the saved screen's "See your island") in expo-router's own navigators, with the app's real
// tabs layout.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';

import TabLayout from '@/app/(tabs)/_layout';
import BadgeRoute from '@/app/rewards/[badge]';
import { DemoBanner } from '@/components/demo/demo-banner';
import { LeaveDemoFirst } from '@/components/demo/leave-demo-first';
import { ScreenError } from '@/components/error-screen';
import { SavedReward } from '@/components/log/saved-reward';
import { SITES } from '@/data/sites';
import { CATALOG_BY_ID } from '@/lib/catalog';
import { evaluateRewards } from '@/lib/rewards';
import { useGoToSection } from '@/lib/sections';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { renderRouter } from '@/test-support/render-router';

jest.mock('@/global.css', () => ({}));
jest.mock('@/components/icon', () => ({ Icon: () => null }));
// The pictures are drawn from code; each only needs a box here.
jest.mock('@/components/home/island-art', () => ({ IslandArt: () => null }));
jest.mock('@/components/species-art', () => ({ SpeciesArt: () => null }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  useReducedMotion: () => true,
  useSharedValue: (v) => ({ get: () => v, set: () => {} }),
  useAnimatedProps: () => ({}),
  withDelay: (_, v) => v,
  withTiming: (v) => v,
  default: { View: ({ children }) => children ?? null, createAnimatedComponent: (C) => C },
}));
jest.mock('@/components/when-ready', () => ({ WhenReady: ({ children }) => children }));
let mockRewards;
jest.mock('@/hooks/use-rewards', () => ({ useRewards: () => mockRewards }));
jest.mock('@/hooks/use-new-badges', () => ({ useNewBadges: () => ({ fresh: [], markSeen: () => {} }) }));
// The guard's question, answered as the test says: true is Discard, false is Cancel.
let mockAnswer = false;
const mockAsked = [];
jest.mock('@/lib/confirm', () => ({
  confirmAction: async ({ title }) => {
    mockAsked.push(title);
    return mockAnswer;
  },
}));
let mockState;
jest.mock('@/lib/store', () => {
  const useAppStore = (select) => select(mockState);
  useAppStore.getState = () => mockState;
  return { useAppStore, useMyUserId: () => 'me', useMySightings: () => [] };
});

const sites = new Map(SITES.map((s) => [s.id, s]));
const rewards = { ...evaluateRewards({ sightings: [], dives: [], sites, catalog: CATALOG_BY_ID }), ready: true };

/** A screen with buttons that go to sections, as a screen's own buttons do (useGoToSection). */
function Probe({ name }) {
  const goToSection = useGoToSection();
  return (
    <View>
      <Text>{name}</Text>
      <Pressable accessibilityLabel="to Sites" onPress={() => goToSection('/map')} />
      <Pressable accessibilityLabel="to the places dived" onPress={() => goToSection({ pathname: '/map', params: { show: 'dived' } })} />
      <Pressable accessibilityLabel="to Home" onPress={() => goToSection('/')} />
    </View>
  );
}
const probe = (name) =>
  function ProbeScreen() {
    return <Probe name={name} />;
  };
/** A dialog with unsaved work in it (a Log or an edit), with buttons that go to sections: it asks before it closes. */
function Asking() {
  useDiscardGuard(true);
  return <Probe name="asking" />;
}

const routes = {
  _layout: () => (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="log/new" options={{ presentation: 'modal' }} />
      <Stack.Screen name="dive/edit" options={{ presentation: 'modal' }} />
      <Stack.Screen name="dive/sign" options={{ presentation: 'modal' }} />
    </Stack>
  ),
  '(tabs)/_layout': TabLayout,
  '(tabs)/index': probe('index'),
  '(tabs)/map': probe('map'),
  '(tabs)/logbook': probe('logbook'),
  '(tabs)/field-guide': probe('field-guide'),
  '(tabs)/explore': () => <Text>explore</Text>,
  'species/[id]': probe('species'),
  you: probe('you'),
  'rewards/[badge]': BadgeRoute,
  // A page with the demo banner on it (DemoFrame puts it over every screen).
  'site/[id]': () => (
    <View>
      <DemoBanner />
      <Text>site</Text>
    </View>
  ),
  // A dialog that would change the log, while the demo is on.
  'dive/edit': () => <LeaveDemoFirst purpose="change" />,
  // A page that failed while drawing: its error card.
  'sighting/[id]': () => <ScreenError error={new Error('boom')} retry={async () => undefined} />,
  // The Log flow's saved screen, after a log with no animals.
  'log/new': () => <SavedReward result={{ count: 0, siteName: 'Blue Corner', animals: [], newSpecies: [], dexNumber: 0 }} newBadges={[]} onBadgesSeen={() => {}} />,
  // A dialog with unsaved work.
  'dive/sign': Asking,
  '+not-found': probe('not found'),
};

let app;
let consoleError;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockRewards = rewards;
  mockState = { ready: true, user: null, demo: true, leaveDemo: jest.fn(async () => undefined) };
  mockAnswer = false;
  mockAsked.length = 0;
  // (the error card reports the failure it shows)
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(async () => {
  if (app) await app.unmount();
  app = null;
  consoleError.mockRestore();
});

const start = async (url) => {
  app = await renderRouter(routes, { initialUrl: url });
};
const open = async (href) => {
  await act(async () => {
    router.push(href);
  });
};
const path = () => app.getPathname();
/** The root stack's screens, bottom to top (under expo-router's own __root): one (tabs), with nothing left over them. */
const stack = () => app.getRootState().routes[0].state.routes.map((r) => r.name);
/** The focused tab, and the tabs visited (render-router's describe of the tabs). */
const where = () => app.describe();

/** Press the button on top with this label (a Pressable's accessibilityLabel, or a Button's or a row's title). */
async function press(label) {
  const nodes = app.renderer.root.findAll((n) => typeof n.type !== 'string' && (n.props.accessibilityLabel === label || n.props.title === label) && typeof n.props.onPress === 'function');
  const node = nodes.at(-1);
  if (!node) throw new Error(`no "${label}" at ${path()}`);
  await act(async () => {
    await node.props.onPress({ preventDefault() {}, nativeEvent: {} });
  });
  // (the demo's way out leaves the demo first, then goes)
  await act(async () => {});
}

describe('a button that goes to a section', () => {
  test('on a tab, switches tab', async () => {
    await start('/');
    await press('to Sites');
    expect(path()).toBe('/map');
    expect(stack()).toEqual(['(tabs)']);
  });

  test('on the section already on screen, does nothing; asked for a view of it (params), shows that view', async () => {
    await start('/map');
    const before = app.getRootState();
    await press('to Sites');
    expect(app.getRootState()).toBe(before);
    await press('to the places dived');
    expect(path()).toBe('/map');
    expect(app.getParams()).toEqual({ show: 'dived' });
    expect(stack()).toEqual(['(tabs)']);
  });

  test('on a page over the tabs, closes the page and switches tab', async () => {
    await start('/logbook');
    await open('/species/x');
    await press('to Sites');
    expect(path()).toBe('/map');
    expect(stack()).toEqual(['(tabs)']);
    expect(where()).toBe('__root*[(tabs)*[logbook,map*]]');
  });

  test('on a page over a page over the tabs, closes both', async () => {
    await start('/');
    await open('/species/x');
    await open('/you');
    await press('to the places dived');
    expect(path()).toBe('/map');
    expect(app.getParams()).toEqual({ show: 'dived' });
    expect(stack()).toEqual(['(tabs)']);
  });

  test('on a page opened straight from a link, closes what was opened over it and opens the section over the page', async () => {
    await start('/species/x');
    await open('/you');
    await press('to Sites');
    expect(path()).toBe('/map');
    // (no tabs under the page: one copy of them over it, so Back comes back to the page)
    expect(stack()).toEqual(['species/[id]', '(tabs)']);
  });
});

describe('the app’s own buttons that go to a section', () => {
  // router.navigate from a page stacked a second copy of the tabs over it.
  test('a place badge’s "See your stamps" shows Sites with the places dived, closing the badge page (one copy of the tabs)', async () => {
    await start('/field-guide');
    await open('/rewards/region-red-sea');
    expect(path()).toBe('/rewards/region-red-sea');
    await press('See your stamps');
    expect(path()).toBe('/map');
    expect(app.getParams()).toEqual({ show: 'dived' });
    expect(stack()).toEqual(['(tabs)']);
    expect(where()).toBe('__root*[(tabs)*[field-guide,map*{show=dived}]]');
  });

  // router.navigate('/') from a page stacked a second copy of the tabs over it.
  test('the demo banner’s "Start your own log", on a page, leaves the demo and goes Home, closing the page', async () => {
    await start('/map');
    await open('/site/blue-corner');
    await press('Start your own log');
    expect(mockState.leaveDemo).toHaveBeenCalledTimes(1);
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
  });

  // The same from a dialog: Home was stacked over the dialog, and the dialog stayed under it.
  test('"Start your own log" in a dialog over a page (an edit, while the demo is on) leaves the demo and goes Home, closing both', async () => {
    await start('/logbook');
    await open('/species/x');
    await open('/dive/edit');
    await press('Start your own log');
    expect(mockState.leaveDemo).toHaveBeenCalledTimes(1);
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
  });

  // router.replace('/') swapped the page for a second copy of the tabs, over the first.
  test('the error card’s "Back to my home", on a page that failed, closes it back to Home', async () => {
    await start('/field-guide');
    await open('/sighting/s1');
    await press('Back to my home');
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
  });

  test('the saved screen’s "See your island" goes Home, closing the Log dialog and the page it was opened over', async () => {
    await start('/map');
    await open('/species/x');
    await open('/log/new');
    await press('See your island');
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
  });

  // (round 1 opened Home over the saved screen, whose job was done: Back, or Android's, came back to "Dive saved")
  test('"See your island" on a saved screen opened straight from a link (a reload) goes Home in its place', async () => {
    await start('/log/new');
    await press('See your island');
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
    await press('to Sites');
    expect(path()).toBe('/map');
  });
});

describe('a way to a section from a dialog or page opened straight from a link', () => {
  test('the not-found page is replaced by the section, and the sections go on from there', async () => {
    await start('/no-such-page');
    expect(stack()).toEqual(['+not-found']);
    await press('to Home');
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
    await press('to Sites');
    expect(path()).toBe('/map');
    expect(stack()).toEqual(['(tabs)']);
  });
});

// (round 1 closed, then switched: two actions. The guard held up the close and the switch then stacked the tabs over the open
// dialog; a Discard closed those tabs instead of the dialog and left the diver on it)
describe('a way to a section from a dialog with unsaved work', () => {
  test('over a tab: it asks once; Cancel leaves the dialog open as it was; asked again, Discard closes it on the section', async () => {
    await start('/map');
    await open('/dive/sign');
    const before = app.getRootState();
    await press('to Home');
    expect(mockAsked).toEqual(['Discard this entry?']);
    expect(path()).toBe('/dive/sign');
    expect(app.getRootState()).toBe(before);
    mockAnswer = true;
    await press('to Home');
    expect(mockAsked).toHaveLength(2);
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
    await press('to Sites');
    expect(path()).toBe('/map');
    expect(mockAsked).toHaveLength(2);
  });

  test('over a page over a tab: Discard closes both, on the section asked for with its view', async () => {
    mockAnswer = true;
    await start('/logbook');
    await open('/species/x');
    await open('/dive/sign');
    await press('to the places dived');
    expect(mockAsked).toHaveLength(1);
    expect(path()).toBe('/map');
    expect(app.getParams()).toEqual({ show: 'dived' });
    expect(stack()).toEqual(['(tabs)']);
    await press('to Home');
    expect(path()).toBe('/');
    expect(mockAsked).toHaveLength(1);
  });

  test('over a page opened from a link: Cancel leaves both; Discard opens the section over the page', async () => {
    await start('/species/x');
    await open('/dive/sign');
    await press('to Sites');
    expect(mockAsked).toHaveLength(1);
    expect(stack()).toEqual(['species/[id]', 'dive/sign']);
    mockAnswer = true;
    await press('to Sites');
    expect(path()).toBe('/map');
    expect(stack()).toEqual(['species/[id]', '(tabs)']);
    await press('to Home');
    expect(path()).toBe('/');
    expect(stack()).toEqual(['species/[id]', '(tabs)']);
  });

  test('opened from a link itself: it asks; Cancel keeps it; Discard puts the section in its place', async () => {
    await start('/dive/sign');
    await press('to Home');
    expect(mockAsked).toHaveLength(1);
    expect(stack()).toEqual(['dive/sign']);
    mockAnswer = true;
    await press('to Home');
    expect(path()).toBe('/');
    expect(stack()).toEqual(['(tabs)']);
    await press('to Sites');
    expect(path()).toBe('/map');
  });
});
