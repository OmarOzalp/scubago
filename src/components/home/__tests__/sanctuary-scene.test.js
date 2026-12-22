import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { router } from 'expo-router';
import { lookAtCard, SanctuaryScene, SCENE_CAMERA } from '../sanctuary-scene';
import { useMarineModels } from '../three/use-marine-models';
import { QUICK_EMERGE_SECONDS } from '../three/marine-swimmers';
import { registerSeabedBake } from '@/lib/seabed-bake';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

jest.mock('../three/scene-canvas', () => ({ SceneCanvas: ({ children }) => <>{children}</> }));
// The shader warm-up (three/warm-up.tsx loads three.js, which jest can't): a host element that says what it was asked to warm.
jest.mock('../three/warm-up', () => ({ WarmUp: (props) => <warm {...props} /> }));
jest.mock('../three/use-marine-models', () => ({ useMarineModels: jest.fn() }));
jest.mock('@/hooks/use-scene-active', () => ({ useSceneActive: (paused) => !paused, useSceneVisible: () => true }));
jest.mock('../three/scene-camera', () => ({ SceneCamera: () => null }));
jest.mock('../three/scene-performance', () => ({ ScenePerformance: () => null, FrameReport: () => null }));
jest.mock('../three/sanctuary-environment', () => ({ WATER: {},
  SanctuaryEnvironment: ({ children, islands, ready }) => <environment data-ready={ready}>{children}{islands?.map((island) => <island key={island.key} data-habitat={island.habitat}>{island.content}{island.small}</island>)}</environment>,
}));
// In the app the scene is built in steps (staged-scene.test.js drives that); here, with no stager above them, all of it is there at once.
jest.mock('../three/staging', () => ({ ...jest.requireActual('../three/staging'), StagingProvider: ({ children }) => <>{children}</> }));
jest.mock('@react-three/fiber', () => ({
  useFrame: jest.fn(),
  useThree: (select) => select({ size: { width: 420, height: 390 }, invalidate: () => {}, camera: mockCamera }),
}));
/** A camera looking straight down on the water, 40 points a unit on a canvas 400 points across: world x across it, z down it (column-major). */
const mockCamera = {
  matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1] },
  projectionMatrix: { elements: [.2, 0, 0, 0, 0, .2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
};
jest.mock('../three/animated-marine', () => ({ AnimatedMarine: ({ model, onPress, lane, motion, emerge }) => <swimmer {...{ model, onPress, lane, motion, emerge }} /> }));
// What Home's card showed last (home-start.ts): nothing kept, unless a test keeps something.
let mockKept = null;
jest.mock('../home-start', () => ({ ...jest.requireActual('../home-start'), useHomeScene: () => mockKept, rememberHomeScene: jest.fn(), rememberHomePicture: jest.fn() }));
jest.mock('../three/visiting-marlin', () => ({ VisitingMarlin: () => null }));
jest.mock('../three/tuna-school-mesh', () => ({ TunaSchoolMesh: ({ onPress }) => <school onPress={onPress} /> }));
jest.mock('../three/marine-splashes', () => ({ MarineSplashes: () => null }));
jest.mock('../three/marine-shadows', () => ({ MarineShadows: () => null }));
jest.mock('../three/reef-rocks', () => ({ ReefRocks: ({ morays, octopuses }) => <rocks morays={morays} octopuses={octopuses} /> }));
jest.mock('../three/reef-anemone', () => ({ ReefAnemones: ({ count }) => <anemones data-count={count} /> }));
// tap-target loads three.js, which jest can't; the Home card's catch-all tap only needs its slop.
jest.mock('../three/tap-target', () => ({ TAP_SLOP: 8 }));
// So does the kelp's mover uniform; the swimmers only need its size and (unprovided) context.
jest.mock('../three/kelp-movers', () => ({ KELP_MOVERS: 12, KelpMoversContext: require('react').createContext(null) }));
jest.mock('../three/macro-life', () => ({ MacroLife: ({ species, onPress, onFocus }) => <macro data-species={species} onPress={onPress} onFocus={onFocus} /> }));
jest.mock('../island-scene', () => ({ IslandScene: () => <fallback /> }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
// No asset files under Jest: the seabed built ahead of time for Home's island at the first level is read from disk
// instead (the scenes here with animals swim over it for real: worked out under Jest's transform, it takes seconds).
jest.mock('../three/seabed-files', () => ({ SEABED_FILES: {} }));
for (const bake of ['reef-1', 'kelp-1']) registerSeabedBake(readFileSync(join(process.cwd(), `assets/baked/seabed/${bake}.bin`)));

let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; mockKept = null; });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });
const props = { habitat: 'island', level: 1, residents: [], onInspect: jest.fn() };

test('the island renders while animal assets are still loading', async () => {
  useMarineModels.mockReturnValue({ models: null, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} />); });
  expect(root.root.findAllByType('environment')).toHaveLength(1);
  expect(root.root.findAllByType('swimmer')).toHaveLength(0);
});
test('nothing is built until the collection is read and the level known, with a kept picture or without one, so it is built once, at that level', async () => {
  const built = () => root.root.findByType('environment').props['data-ready'];
  useMarineModels.mockReturnValue({ models: null, failed: false, retry: jest.fn() });
  // No picture kept (the first launch, a cold explorer): still reading, nothing to build; read, built.
  await act(async () => { root = create(<SanctuaryScene {...props} loading />); });
  expect(built()).toBe(false);
  await act(async () => root.update(<SanctuaryScene {...props} level={2} loading />));
  expect(built()).toBe(false);
  await act(async () => root.update(<SanctuaryScene {...props} level={1} />));
  expect(built()).toBe(true);
  await act(async () => root.unmount());
  // A picture kept: the same (the picture covers the wait).
  mockKept = { level: 1, habitat: 'island', models: [], picture: { uri: 'file:///documents/home-island-1.png', level: 1, habitat: 'island' } };
  await act(async () => { root = create(<SanctuaryScene {...props} loading />); });
  expect(built()).toBe(false);
  await act(async () => root.update(<SanctuaryScene {...props} />));
  expect(built()).toBe(true);
  await act(async () => root.unmount());
  // The explorer, opened cold.
  const explorer = { camera: null, tapScale: 1, zoom: () => 40, focus: jest.fn(), reach: { x: 20, z: 20 } };
  await act(async () => { root = create(<SanctuaryScene {...props} explorer={explorer} loading />); });
  expect(built()).toBe(false);
  await act(async () => root.update(<SanctuaryScene {...props} explorer={explorer} />));
  expect(built()).toBe(true);
  // (its animals keep every triangle: their models are not made lighter for it, as Home's card's are, card-lod.ts)
  expect(useMarineModels).toHaveBeenLastCalledWith([], false);
});
test('a new island’s ocean stays empty until the first discovery: no visitors, no school', async () => {
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} loading />); });
  expect(root.root.findAllByType('environment')).toHaveLength(1);
  expect(root.root.findAllByType('swimmer')).toHaveLength(0);
  await act(async () => root.update(<SanctuaryScene {...props} />));
  expect(useMarineModels).toHaveBeenLastCalledWith([], true);
  expect(root.root.findAllByType('swimmer')).toHaveLength(0);
  expect(root.root.findAllByType('school')).toHaveLength(0);
  expect(root.root.findByProps({ accessibilityRole: 'image' }).props.accessibilityLabel).toContain('ocean still empty');
});

const logged = (id, category) => ({ species: { id, commonName: id, scientificName: id, category, rarity: 'common', blurb: '' }, count: 1, firstSeenOn: '2026-01-01', firstSeenSiteId: 'x', lastSeenOn: '2026-01-01' });
test('a logged tuna is shown by the school alone, never also as an animal of its own, and other fish still swim', async () => {
  useMarineModels.mockReturnValue({ models: { 'ribbon-eel': {} }, failed: false, retry: jest.fn() });
  const residents = [logged('dogtooth-tuna', 'fish'), logged('ribbon-eel', 'fish')];
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} />); });
  expect(useMarineModels).toHaveBeenLastCalledWith(['ribbon-eel'], true);
  expect(root.root.findAllByType('swimmer').map((swimmer) => swimmer.props.model)).toEqual(['ribbon-eel']);
  expect(root.root.findAllByType('school')).toHaveLength(1);
  // One school, one species: the logged tuna.
  root.root.findByType('school').props.onPress();
  expect(router.push).toHaveBeenLastCalledWith('/species/dogtooth-tuna');
  root.root.findByType('swimmer').props.onPress();
  expect(router.push).toHaveBeenLastCalledWith('/species/ribbon-eel');
});
test('no tuna swim unless one is logged, and deleting the last one takes the school away', async () => {
  useMarineModels.mockReturnValue({ models: { 'ribbon-eel': {} }, failed: false, retry: jest.fn() });
  const eel = logged('ribbon-eel', 'fish');
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[eel]} />); });
  expect(root.root.findAllByType('school')).toHaveLength(0);
  expect(root.root.findByProps({ accessibilityRole: 'image' }).props.accessibilityLabel).not.toContain('tuna');
  await act(async () => root.update(<SanctuaryScene {...props} residents={[eel, logged('yellowfin-tuna', 'fish')]} />));
  expect(root.root.findAllByType('school')).toHaveLength(1);
  await act(async () => root.update(<SanctuaryScene {...props} residents={[eel]} />));
  expect(root.root.findAllByType('school')).toHaveLength(0);
  expect(root.root.findAllByType('swimmer').map((swimmer) => swimmer.props.model)).toEqual(['ribbon-eel']);
});
test('a collection of only tuna is the school: no visitors, no swimmers', async () => {
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[logged('yellowfin-tuna', 'fish')]} />); });
  expect(useMarineModels).toHaveBeenLastCalledWith([], true);
  expect(root.root.findAllByType('swimmer')).toHaveLength(0);
  expect(root.root.findAllByType('school')).toHaveLength(1);
});
test('a logged dolphin swims as a pod whose every member opens its one page; a great hammerhead stays alone', async () => {
  useMarineModels.mockReturnValue({ models: { 'bottlenose-dolphin': {}, 'great-hammerhead': {} }, failed: false, retry: jest.fn() });
  const residents = [logged('bottlenose-dolphin', 'mammal'), logged('great-hammerhead', 'shark')];
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} />); });
  // Each species is loaded, counted and labeled once, however many animals it shows as.
  expect(useMarineModels).toHaveBeenLastCalledWith(['bottlenose-dolphin', 'great-hammerhead'], true);
  expect(root.root.findByProps({ accessibilityRole: 'image' }).props.accessibilityLabel).toContain('home to 2 discovered species, 2 swimming');
  const swimmers = root.root.findAllByType('swimmer');
  const dolphins = swimmers.filter((swimmer) => swimmer.props.model === 'bottlenose-dolphin');
  expect(dolphins.length).toBeGreaterThanOrEqual(2);
  expect(dolphins.length).toBeLessThanOrEqual(3);
  expect(swimmers.filter((swimmer) => swimmer.props.model === 'great-hammerhead')).toHaveLength(1);
  for (const dolphin of dolphins) {
    dolphin.props.onPress();
    expect(router.push).toHaveBeenLastCalledWith('/species/bottlenose-dolphin');
  }
});
test('reef animals swim as one animal each, opening their own page, with rocks only for those that need them', async () => {
  useMarineModels.mockReturnValue({ models: { 'day-octopus': {}, 'broadclub-cuttlefish': {}, 'giant-moray': {}, 'green-moray': {} }, failed: false, retry: jest.fn() });
  const octopus = logged('day-octopus', 'cephalopod'), cuttlefish = logged('broadclub-cuttlefish', 'cephalopod');
  const morays = [logged('giant-moray', 'fish'), logged('green-moray', 'fish')];
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[octopus, cuttlefish, ...morays]} />); });
  // (the loader fetches each model once)
  expect(useMarineModels).toHaveBeenLastCalledWith(['day-octopus', 'broadclub-cuttlefish', 'giant-moray', 'green-moray'], true);
  const swimmers = root.root.findAllByType('swimmer');
  expect(swimmers.map((swimmer) => swimmer.props.model)).toEqual(['day-octopus', 'broadclub-cuttlefish', 'giant-moray', 'green-moray']);
  ['day-octopus', 'broadclub-cuttlefish', 'giant-moray', 'green-moray'].forEach((id, i) => {
    swimmers[i].props.onPress();
    expect(router.push).toHaveBeenLastCalledWith(`/species/${id}`);
  });
  // Two dens for each moray and a rock for the octopus; the cuttlefish needs none. No tuna, so no school.
  expect(root.root.findByType('rocks').props).toEqual({ morays: 2, octopuses: 1 });
  expect(root.root.findAllByType('school')).toHaveLength(0);
  // Deleting the morays and the octopus takes their rocks away.
  await act(async () => root.update(<SanctuaryScene {...props} residents={[cuttlefish]} />));
  expect(root.root.findAllByType('rocks')).toHaveLength(0);
  expect(root.root.findAllByType('swimmer').map((swimmer) => swimmer.props.model)).toEqual(['broadclub-cuttlefish']);
});
test('a logged clownfish swims as a pair in its anemone, both opening its page; the open-water newcomers swim in their groups', async () => {
  useMarineModels.mockReturnValue({ models: { clownfish: {}, 'spotted-eagle-ray': {}, 'great-barracuda': {} }, failed: false, retry: jest.fn() });
  const clownfish = logged('clownfish', 'fish'), ray = logged('spotted-eagle-ray', 'ray'), barracuda = logged('great-barracuda', 'fish');
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[clownfish, ray, barracuda]} />); });
  const swimmers = root.root.findAllByType('swimmer');
  // The ray's squadron and the lone barracuda first (the open water's), then the clownfish pair on the reef.
  expect(swimmers.filter((s) => s.props.model === 'clownfish')).toHaveLength(2);
  expect(swimmers.filter((s) => s.props.model === 'great-barracuda')).toHaveLength(1);
  expect(swimmers.filter((s) => s.props.model === 'spotted-eagle-ray').length).toBeGreaterThanOrEqual(3);
  for (const s of swimmers.filter((s) => s.props.model === 'clownfish')) {
    s.props.onPress();
    expect(router.push).toHaveBeenLastCalledWith('/species/clownfish');
  }
  // One anemone for the pair, and no rocks (no moray or octopus).
  expect(root.root.findByType('anemones').props).toEqual({ 'data-count': 1 });
  expect(root.root.findAllByType('rocks')).toHaveLength(0);
});

test('the reef’s small life lives only in the explorer: logged macro species, each opening its page', async () => {
  useMarineModels.mockReturnValue({ models: { manta: {} }, failed: false, retry: jest.fn() });
  const residents = [logged('pygmy-seahorse', 'macro'), logged('reef-manta-ray', 'ray'), logged('giant-clam', 'macro')];
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} />); });
  expect(root.root.findAllByType('macro')).toHaveLength(0);
  const explorer = { camera: null, tapScale: 1, zoom: () => 200, focus: jest.fn() };
  await act(async () => root.update(<SanctuaryScene {...props} residents={residents} explorer={explorer} />));
  expect(root.root.findByType('macro').props['data-species']).toEqual(['pygmy-seahorse', 'giant-clam']);
  expect(root.root.findByProps({ accessibilityRole: 'image' }).props.accessibilityLabel).toContain('2 small creatures on the reef to find up close');
  root.root.findByType('macro').props.onPress('giant-clam');
  expect(router.push).toHaveBeenLastCalledWith('/species/giant-clam');
  // From afar, a tap on a home looks closer through the explorer.
  root.root.findByType('macro').props.onFocus(1, 2, 240);
  expect(explorer.focus).toHaveBeenCalledWith(1, 2, 240);
  // Given a way to meet an animal (the explorer's), a tap on one up close meets it at its island, as a tap on a swimmer does; and the
  // creatures answer on the pose board, each at home on its perch (`fixed`: the explorer eases to one met, rather than following it).
  const { blankPose, createPoseBoard } = require('@/lib/explorer-view');
  const { macroHomes, MACRO } = require('@/lib/macro-life');
  const onMeet = jest.fn(), poses = createPoseBoard();
  await act(async () => root.update(<SanctuaryScene {...props} residents={residents} explorer={explorer} onMeet={onMeet} poses={poses} />));
  router.push.mockClear();
  root.root.findByType('macro').props.onPress('giant-clam');
  expect(onMeet).toHaveBeenLastCalledWith('giant-clam', 'island');
  expect(router.push).not.toHaveBeenCalled();
  expect(poses.all().map((a) => a.id)).toEqual(expect.arrayContaining(['pygmy-seahorse', 'giant-clam']));
  const out = blankPose(), [clam] = macroHomes(1, ['giant-clam']);
  expect(poses.poseOf('giant-clam', out)).toBe(out);
  expect(out).toMatchObject({ x: clam.x, z: clam.z, kind: 'fixed', seen: true, halfLength: MACRO.radius.clam, length: 2 * MACRO.radius.clam });
  // Nothing small logged, nothing on the reef.
  await act(async () => root.update(<SanctuaryScene {...props} residents={[logged('reef-manta-ray', 'ray')]} explorer={explorer} />));
  expect(root.root.findAllByType('macro')).toHaveLength(0);
});

test('on the Home card, a tap anywhere no animal takes opens the island full screen; a drag (or the page scrolling) does not', async () => {
  useMarineModels.mockReturnValue({ models: { 'ribbon-eel': {} }, failed: false, retry: jest.fn() });
  const onOpen = jest.fn(), residents = [logged('ribbon-eel', 'fish')];
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} onOpen={onOpen} />); });
  // An invisible catcher far below everything, so any animal's tap target is hit first.
  const catcher = root.root.findAll((node) => node.type === 'mesh' && typeof node.props.onClick === 'function');
  expect(catcher).toHaveLength(1);
  expect(catcher[0].props.visible).toBe(false);
  expect(catcher[0].props.position[1]).toBeLessThan(-5);
  const stopPropagation = jest.fn();
  catcher[0].props.onClick({ delta: 20, stopPropagation });
  expect(onOpen).not.toHaveBeenCalled();
  catcher[0].props.onClick({ delta: 3, stopPropagation });
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(stopPropagation).toHaveBeenCalledTimes(1);
  // An animal still opens its own page.
  root.root.findByType('swimmer').props.onPress();
  expect(router.push).toHaveBeenLastCalledWith('/species/ribbon-eel');
  // Nothing to open: no catcher (nor in the explorer itself, which is already full screen).
  await act(async () => root.update(<SanctuaryScene {...props} residents={residents} />));
  expect(root.root.findAll((node) => node.type === 'mesh' && typeof node.props.onClick === 'function')).toHaveLength(0);
  const explorer = { camera: null, tapScale: 1, zoom: () => 40, focus: jest.fn() };
  await act(async () => root.update(<SanctuaryScene {...props} residents={residents} onOpen={onOpen} explorer={explorer} />));
  expect(root.root.findAll((node) => node.type === 'mesh' && typeof node.props.onClick === 'function')).toHaveLength(0);
});

test('each animal joins as soon as its own model is loaded, fading into view where it is; the scene never waits for the slowest (no picture: a level the bundled one is not of)', async () => {
  const residents = [logged('great-white-shark', 'shark'), logged('reef-manta', 'ray')];
  useMarineModels.mockReturnValue({ models: null, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} level={2} residents={residents} />); });
  // The ocean is there, with no animal yet.
  expect(root.root.findAllByType('environment')).toHaveLength(1);
  expect(root.root.findAllByType('swimmer')).toHaveLength(0);
  useMarineModels.mockReturnValue({ models: { 'reef-manta': {} }, failed: false, retry: jest.fn() });
  await act(async () => root.update(<SanctuaryScene {...props} level={2} residents={residents} />));
  expect(root.root.findAllByType('swimmer').map((s) => s.props.model)).toEqual(['reef-manta']);
  useMarineModels.mockReturnValue({ models: { 'reef-manta': {}, 'great-white-shark': {} }, failed: false, retry: jest.fn() });
  await act(async () => root.update(<SanctuaryScene {...props} level={2} residents={residents} />));
  const swimmers = root.root.findAllByType('swimmer');
  expect(swimmers.map((s) => s.props.model).sort()).toEqual(['great-white-shark', 'reef-manta']);
  // The scene was on show: each comes into view at its place on the island, a quick fade up out of the blue (never popping in,
  // nor taking the long way in from beyond the view, as a newcomer at the end of another's turn does).
  for (const swimmer of swimmers) {
    expect(swimmer.props.motion.arrival(swimmer.props.lane)?.stage ?? 'arrived').toBe('arrived');
    expect(swimmer.props.emerge).toBe(QUICK_EMERGE_SECONDS);
  }
});

test('a first launch (nothing kept) opens on the bundled picture of Home’s island at the first level; at another level, or another island, on none', async () => {
  const { STARTER_PICTURE } = require('../home-start');
  const starter = () => root.root.findAll((node) => node.props.source === STARTER_PICTURE.source && typeof node.type === 'string');
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  // Still reading the collection: the level is not known, and a first launch's is the first.
  await act(async () => { root = create(<SanctuaryScene {...props} loading />); });
  expect(starter()).toHaveLength(1);
  expect(starter()[0].props.pointerEvents).toBe('none');
  await act(async () => root.update(<SanctuaryScene {...props} />));
  expect(starter()).toHaveLength(1);
  await act(async () => root.unmount());
  await act(async () => { root = create(<SanctuaryScene {...props} level={3} />); });
  expect(starter()).toHaveLength(0);
  await act(async () => root.unmount());
  await act(async () => { root = create(<SanctuaryScene {...props} habitat="kelp" />); });
  expect(starter()).toHaveLength(0);
});

const PICTURE = 'file:///documents/home-island-1.png';
const picture = () => root.root.findAll((node) => node.props.source?.uri === PICTURE && typeof node.type === 'string');
test('Home opens on its kept picture until the live scene has drawn itself with its animals, then cross-fades to it', async () => {
  jest.useFakeTimers();
  try {
    mockKept = { level: 1, habitat: 'island', models: ['ribbon-eel', 'garden-eel'], picture: { uri: PICTURE, level: 1, habitat: 'island' } };
    const residents = [logged('ribbon-eel', 'fish'), logged('garden-eel', 'fish')];
    // Still reading the collection (level unknown: the picture's is taken), models not in yet.
    useMarineModels.mockReturnValue({ models: null, failed: false, retry: jest.fn() });
    await act(async () => { root = create(<SanctuaryScene {...props} level={2} loading residents={[]} />); });
    expect(picture()).toHaveLength(1);
    expect(picture()[0].props.pointerEvents).toBe('none');
    // The collection read and the models in: an animal joining now is simply there (it is behind the picture).
    useMarineModels.mockReturnValue({ models: { 'ribbon-eel': {}, 'garden-eel': {} }, failed: false, retry: jest.fn() });
    await act(async () => root.update(<SanctuaryScene {...props} level={1} residents={residents} />));
    expect(picture()).toHaveLength(1);
    const watch = root.root.find((node) => typeof node.type === 'function' && node.type.name === 'FrameWatch');
    expect(watch.props.watching).toBe(true);
    for (const swimmer of root.root.findAllByType('swimmer')) {
      expect(swimmer.props.motion.arrival(swimmer.props.lane)?.stage ?? 'arrived').toBe('arrived');
      expect(swimmer.props.emerge).toBe(false);
    }
    // Its first frame with them drawn: the picture fades out, and is gone.
    await act(async () => watch.props.onDrawn());
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(picture()).toHaveLength(0);
  } finally {
    jest.useRealTimers();
  }
});
test('a kept picture of another level, another island or the explorer is not shown: the live scene at once', async () => {
  mockKept = { level: 2, habitat: 'island', models: [], picture: { uri: PICTURE, level: 2, habitat: 'island' } };
  // (the level is known: the collection is read)
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} level={1} />); });
  expect(picture()).toHaveLength(0);
  await act(async () => root.unmount());
  mockKept = { ...mockKept, picture: { uri: PICTURE, level: 1, habitat: 'island' } };
  await act(async () => { root = create(<SanctuaryScene {...props} habitat="kelp" />); });
  expect(picture()).toHaveLength(0);
  await act(async () => root.unmount());
  const explorer = { camera: null, tapScale: 1, zoom: () => 40, focus: jest.fn() };
  await act(async () => { root = create(<SanctuaryScene {...props} explorer={explorer} />); });
  expect(picture()).toHaveLength(0);
});
const VIEW = 'file:///documents/home-island-77.png', VIEW_KEY = '1|coral-reef,kelp-forest|3|coral-reef|0.46';
const viewPicture = () => root.root.findAll((node) => node.props.source?.uri === VIEW && typeof node.type === 'string');
const exploring = (extra = {}) => ({ camera: null, tapScale: 1, zoom: () => 40, focus: jest.fn(), reach: { x: 20, z: 20 }, pictureKey: VIEW_KEY, ...extra });
test('the explorer opens on the kept picture of its opening view, for that view alone, and lets it go the moment the view moves', async () => {
  jest.useFakeTimers();
  try {
    mockKept = { level: 3, habitat: 'island', models: [], views: [{ uri: VIEW, key: VIEW_KEY }] };
    useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
    let moved = false, hear;
    const explorer = exploring({ opening: () => !moved, watch: (listener) => { hear = listener; return () => {}; } });
    await act(async () => { root = create(<SanctuaryScene {...props} level={3} explorer={explorer} />); });
    expect(viewPicture()).toHaveLength(1);
    expect(viewPicture()[0].props.pointerEvents).toBe('none');
    // The screen's own touches change nothing (the view has not moved)...
    await act(async () => hear());
    expect(viewPicture()).toHaveLength(1);
    // ...a finger moving the view does: a picture of where it opened is no picture of where it is.
    moved = true;
    await act(async () => hear());
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(viewPicture()).toHaveLength(0);
  } finally {
    jest.useRealTimers();
  }
});
test('the explorer’s picture is of one view only: not another key, or no key given', async () => {
  mockKept = { level: 3, habitat: 'island', models: [], views: [{ uri: VIEW, key: VIEW_KEY }] };
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  for (const [explorer, extra] of [
    [exploring({ pictureKey: '1|coral-reef|3|coral-reef|0.46' }), {}],
    [exploring({ pictureKey: undefined }), {}],
  ]) {
    await act(async () => { root = create(<SanctuaryScene {...props} level={3} explorer={explorer} {...extra} />); });
    expect(viewPicture()).toHaveLength(0);
    await act(async () => root.unmount());
  }
  // Home's own picture is not the explorer's: the same island and level, a card's picture, is not shown over the explorer.
  mockKept = { level: 3, habitat: 'island', models: [], picture: { uri: VIEW, level: 3, habitat: 'island' } };
  await act(async () => { root = create(<SanctuaryScene {...props} level={3} explorer={exploring()} />); });
  expect(viewPicture()).toHaveLength(0);
});
test('the explorer’s picture covers the wait for the collection, as Home’s does: nothing is built until it is read', async () => {
  mockKept = { level: 3, habitat: 'island', models: [], views: [{ uri: VIEW, key: VIEW_KEY }] };
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} level={3} explorer={exploring()} loading />); });
  expect(viewPicture()).toHaveLength(1);
  expect(root.root.findByType('environment').props['data-ready']).toBe(false);
  await act(async () => root.update(<SanctuaryScene {...props} level={3} explorer={exploring()} />));
  expect(viewPicture()).toHaveLength(1);
  expect(root.root.findByType('environment').props['data-ready']).toBe(true);
});
test('the explorer waits for the screen to be measured to know which view it opens on, then shows that view’s picture', async () => {
  mockKept = { level: 3, habitat: 'island', models: [], views: [{ uri: VIEW, key: VIEW_KEY }] };
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} level={3} explorer={exploring({ pictureKey: null })} />); });
  expect(viewPicture()).toHaveLength(0);
  await act(async () => root.update(<SanctuaryScene {...props} level={3} explorer={exploring()} />));
  expect(viewPicture()).toHaveLength(1);
});
test('what Home’s own island shows is kept for the next launch (its level and its animals’ models), not another island’s', async () => {
  const { rememberHomeScene } = require('../home-start');
  rememberHomeScene.mockClear();
  useMarineModels.mockReturnValue({ models: { 'ribbon-eel': {} }, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[logged('ribbon-eel', 'fish')]} />); });
  expect(rememberHomeScene).toHaveBeenLastCalledWith(1, 'island', ['ribbon-eel']);
  rememberHomeScene.mockClear();
  await act(async () => root.update(<SanctuaryScene {...props} habitat="kelp" residents={[logged('ribbon-eel', 'fish')]} />));
  expect(rememberHomeScene).not.toHaveBeenCalled();
});
test('an island with more species than places swaps its first after a minute or more on show, then about every 42 s; the leaver swims off as the newcomer comes', async () => {
  const { turnAfter, TURNS } = jest.requireActual('@/lib/swimming');
  const residents = [['whale-shark', 'shark'], ['reef-manta', 'ray'], ['green-turtle', 'turtle'], ['great-barracuda', 'fish'], ['sailfish', 'fish'],
    ['mola-mola', 'fish'], ['garibaldi', 'fish'], ['lionfish', 'fish'], ['king-angelfish', 'fish']].map(([id, category]) => logged(id, category));
  useMarineModels.mockReturnValue({ models: Object.fromEntries(residents.map((r) => [r.species.id, {}])), failed: false, retry: jest.fn() });
  jest.useFakeTimers();
  try {
    await act(async () => { root = create(<SanctuaryScene {...props} level={2} residents={residents} />); });
    const models = () => new Set(root.root.findAllByType('swimmer').map((s) => s.props.model));
    const opening = models();
    expect(opening.size).toBe(8);
    const waiting = residents.find((r) => !opening.has(r.species.id)).species.id;
    // A minute on show and more: still the opening cast (Home's first turn came 22.9 s in before).
    const first = turnAfter(0, 0);
    expect(first).toBeGreaterThan(60);
    await act(async () => { jest.advanceTimersByTime(Math.floor(first - 1) * 1000); });
    expect(models()).toEqual(opening);
    // Then one swims off (still drawn while it goes) and the one waiting comes on.
    await act(async () => { jest.advanceTimersByTime(2000); });
    expect(models().has(waiting)).toBe(true);
    expect(models().size).toBe(9);
    // The leaver is gone once its time to swim off is up; the next turn comes about 42 s after the first.
    await act(async () => { jest.advanceTimersByTime(TURNS.leave * 1000); });
    expect(models().size).toBe(8);
    const second = models();
    await act(async () => { jest.advanceTimersByTime(Math.floor(turnAfter(0, 1) - 1 - TURNS.leave) * 1000); });
    expect(models()).toEqual(second);
    await act(async () => { jest.advanceTimersByTime(2000); });
    expect(models().size).toBe(9);
  } finally {
    jest.useRealTimers();
  }
});
test('a reef animal whose turn ends leaves its rock in place while it is away, for the next of its kind', async () => {
  const { turnAfter, TURNS } = jest.requireActual('@/lib/swimming');
  // An octopus and eight heroes: at the first turn no hero has been on the island long enough to go, so the octopus makes way.
  const residents = [['day-octopus', 'cephalopod'], ['whale-shark', 'shark'], ['reef-manta', 'ray'], ['green-turtle', 'turtle'], ['tiger-shark', 'shark'],
    ['sailfish', 'fish'], ['humpback-whale', 'mammal'], ['hawksbill-turtle', 'turtle'], ['great-white-shark', 'shark']].map(([id, category]) => logged(id, category));
  useMarineModels.mockReturnValue({ models: Object.fromEntries(residents.map((r) => [r.species.id, {}])), failed: false, retry: jest.fn() });
  jest.useFakeTimers();
  try {
    await act(async () => { root = create(<SanctuaryScene {...props} level={2} residents={residents} />); });
    const swimming = () => root.root.findAllByType('swimmer').map((s) => s.props.model);
    expect(swimming()).toContain('day-octopus');
    expect(swimming()).not.toContain('great-white-shark');
    expect(root.root.findByType('rocks').props).toEqual({ morays: 0, octopuses: 1 });
    // Its turn ends: it fades out where it is as the great white comes on...
    await act(async () => { jest.advanceTimersByTime((Math.ceil(turnAfter(0, 0)) + 1) * 1000); });
    expect(swimming()).toContain('great-white-shark');
    // ...and once its time to swim off is up, it has gone: its rock stays, for the next octopus.
    await act(async () => { jest.advanceTimersByTime(TURNS.leave * 1000); });
    expect(swimming()).not.toContain('day-octopus');
    expect(root.root.findByType('rocks').props).toEqual({ morays: 0, octopuses: 1 });
  } finally {
    jest.useRealTimers();
  }
});
test('the canvas is made with the card’s own pose, the one its camera keeps (motion-core’s cardCamera): no first frame of another', () => {
  const { cardCamera, CARD_FOCUS_Z } = jest.requireActual('@/lib/steering');
  expect(SCENE_CAMERA.position).toEqual([...cardCamera().position]);
  expect(SCENE_CAMERA.position[2]).toBe(6 + CARD_FOCUS_Z);
  const lookAt = jest.fn();
  lookAtCard({ camera: { lookAt } });
  expect(lookAt).toHaveBeenCalledWith(...cardCamera().target);
});
test('in the explorer each island’s animals keep to its own frame (explorerFrameZ), centred on the island as its camera is, and a newcomer swims in from out of what the screen shows', async () => {
  const { explorerFrameZ } = jest.requireActual('@/lib/explorer-view');
  const { worldFor } = jest.requireActual('@/lib/steering');
  useMarineModels.mockReturnValue({ models: { 'great-white-shark': {}, 'reef-manta': {} }, failed: false, retry: jest.fn() });
  const motionOf = (model) => root.root.findAllByType('swimmer').find((s) => s.props.model === model).props.motion;
  // Home's card: the level's own frame, centred where its camera shows the swimming.
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[logged('great-white-shark', 'shark')]} />); });
  expect(motionOf('great-white-shark').ocean.world.z).toBeCloseTo(worldFor(1).z, 9);
  expect(motionOf('great-white-shark').ocean.world.cz).toBeGreaterThan(0);
  await act(async () => root.unmount());
  // The explorer, looking at a small patch of water by the island (world units).
  const shows = jest.fn(() => ({ x: 0, z: 0, halfX: 2.5, halfZ: 2.5 }));
  const explorer = exploring({ pictureKey: undefined, shows });
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[logged('great-white-shark', 'shark')]} explorer={explorer} />); });
  const motion = motionOf('great-white-shark');
  expect(motion.ocean.world).toEqual({ x: worldFor(1).x, z: explorerFrameZ(1), cz: 0 });
  // Another species logged: it swims in from out of what the screen shows, judged where it is (at its height the patch reaches a little nearer).
  shows.mockClear();
  await act(async () => root.update(<SanctuaryScene {...props} residents={[logged('great-white-shark', 'shark'), logged('reef-manta', 'ray')]} explorer={explorer} />));
  expect(shows).toHaveBeenCalled();
  const lane = root.root.findAllByType('swimmer').find((s) => s.props.model === 'reef-manta').props.lane;
  expect(motion.arrival(lane).stage).toBe('entering');
  const start = motion.get(lane);
  expect(Math.abs(start.x) > 2.5 || Math.abs(start.z) > 2.5).toBe(true);
});
test('the explorer’s zoom toward life finds the island’s animals: over its dry land, one on screen or the reef’s edge; over the water, nothing', async () => {
  useMarineModels.mockReturnValue({ models: { 'great-white-shark': {} }, failed: false, retry: jest.fn() });
  let finder = null;
  const stop = jest.fn();
  const explorer = exploring({ pictureKey: undefined, lookForLife: (f) => { finder = f; return stop; } });
  await act(async () => { root = create(<SanctuaryScene {...props} residents={[logged('great-white-shark', 'shark')]} explorer={explorer} />); });
  expect(finder).not.toBeNull();
  // (a view wide enough that the zoom may head anywhere on it: EXPLORER.lifeReach of its shorter half, zoomed by 1.6, is 12 units)
  const wide = { x: 0, z: 0, halfX: 24, halfZ: 30 }, away = { x: 30, z: 30, halfX: 20, halfZ: 20 };
  // Over the water: nothing. Over the land with the shark on screen: the shark, where it is seen; with nothing on screen: the reef's edge.
  expect(finder(9, 0, wide, 1.6)).toBeNull();
  const { motion, lane } = root.root.findByType('swimmer').props, shark = motion.get(lane), dive = motion.dive;
  try {
    // Drawn (whatever the dive its seed has it in now): the shark.
    motion.dive = (l) => ({ ...dive.call(motion, l), opacity: 1 });
    const found = finder(0, 0, wide, 1.6);
    expect(found.x).toBeCloseTo(shark.x, 9);
    expect(Math.abs(found.z - shark.z)).toBeLessThan(1);
    // Deep in a dive, not drawn: nothing on screen to head for, so the reef's edge.
    motion.dive = (l) => ({ ...dive.call(motion, l), opacity: 0 });
    expect(Math.hypot(finder(0, 0, wide, 1.6).x, finder(0, 0, wide, 1.6).z)).toBeGreaterThan(2);
  } finally {
    motion.dive = dive;
  }
  // (a view of the water far off, the shark not on it)
  const edge = finder(0, 0, away, 1.6);
  expect(Math.hypot(edge.x, edge.z)).toBeGreaterThan(2);
  await act(async () => root.unmount());
  root = null;
  expect(stop).toHaveBeenCalled();
});

// ── Meeting the animals in the water ──────────────────────────────────────────────────────────────────────────────────────────────

/** Eleven species with models of their own: more than an island shows at once (MAX_ANIMATED), so some wait their turn. */
const CROWD = [['whale-shark', 'shark'], ['tiger-shark', 'shark'], ['great-white-shark', 'shark'], ['reef-manta', 'ray'], ['green-turtle', 'turtle'], ['bottlenose-dolphin', 'mammal'],
  ['mola-mola', 'fish'], ['great-barracuda', 'fish'], ['sailfish', 'fish'], ['spotted-eagle-ray', 'ray'], ['golden-jellyfish', 'jellyfish']];
const crowd = () => CROWD.map(([id, category]) => logged(id, category));
const allModels = () => Object.fromEntries(CROWD.map(([id]) => [id, {}]));

test('given a way to meet an animal, a tap on it (or on the school) meets it at its island; without one, its page as ever', async () => {
  useMarineModels.mockReturnValue({ models: { 'reef-fish': {}, 'whale-shark': {} }, failed: false, retry: jest.fn() });
  const onMeet = jest.fn(), residents = [logged('whale-shark', 'shark'), logged('yellowfin-tuna', 'fish')];
  router.push.mockClear();
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} onMeet={onMeet} />); });
  root.root.findByType('swimmer').props.onPress();
  expect(onMeet).toHaveBeenLastCalledWith('whale-shark', 'island');
  root.root.findByType('school').props.onPress();
  expect(onMeet).toHaveBeenLastCalledWith('yellowfin-tuna', 'island');
  expect(router.push).not.toHaveBeenCalled();
  await act(async () => root.update(<SanctuaryScene {...props} residents={residents} />));
  root.root.findByType('swimmer').props.onPress();
  expect(router.push).toHaveBeenLastCalledWith('/species/whale-shark');
});

test('each island’s swimming answers on the pose board for its species (the school’s tuna too), and stops when it goes', async () => {
  useMarineModels.mockReturnValue({ models: { 'whale-shark': {}, 'reef-manta': {} }, failed: false, retry: jest.fn() });
  const { createPoseBoard, blankPose } = require('@/lib/explorer-view');
  const poses = createPoseBoard(), residents = [logged('whale-shark', 'shark'), logged('reef-manta', 'ray'), logged('yellowfin-tuna', 'fish')];
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} poses={poses} />); });
  expect(poses.all().map((a) => a.id).sort()).toEqual(['reef-manta', 'whale-shark', 'yellowfin-tuna']);
  const out = blankPose(), { motion, lane } = root.root.findAllByType('swimmer').find((s) => s.props.model === 'whale-shark').props;
  expect(poses.poseOf('whale-shark', out)).toBe(out);
  expect(out.x).toBeCloseTo(motion.get(lane).x, 9);
  expect(out.y).toBeCloseTo(motion.get(lane).y + motion.dive(lane).y, 9);
  expect(out.heading).toBe(motion.get(lane).heading);
  // (its body's length, for the explorer's zoom on it)
  expect(out.length).toBeGreaterThan(2);
  expect(poses.poseOf('orca', out)).toBeNull();
  await act(async () => root.unmount());
  root = null;
  expect(poses.all()).toEqual([]);
});

test('Explorer routes a species tap to its own swimming lane only while mounted', async () => {
  const { createPoseBoard } = require('@/lib/explorer-view');
  const poses = createPoseBoard(), residents = [logged('whale-shark', 'shark')];
  const explorer = { camera: null, tapScale: 1, zoom: () => 40, focus: jest.fn() };
  useMarineModels.mockReturnValue({ models: { 'whale-shark': {} }, failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} poses={poses} explorer={explorer} />); });
  const { motion, lane } = root.root.findByType('swimmer').props;
  expect(motion.inspect(lane).move).toBeFalsy();
  expect(poses.encounter('orca')).toBeNull();
  // (its own move: a whale shark feeds upright)
  expect(poses.encounter('whale-shark')).toBe('vertical-feeding');
  expect(motion.inspect(lane).move.id).toBe('vertical-feeding');
  const respond = jest.spyOn(motion, 'encounter');
  await act(async () => root.update(<SanctuaryScene {...props} residents={residents} poses={poses} explorer={explorer} paused />));
  expect(poses.encounter('whale-shark')).toBeNull();
  expect(respond).not.toHaveBeenCalled();
  await act(async () => root.unmount());
  root = null;
  expect(poses.encounter('whale-shark')).toBeNull();
  expect(respond).not.toHaveBeenCalled();
});

test('an island keeps a featured species on show (an animal met, or called in from those waiting), once its model is there; the lineup is told; island 0’s moments are as before', async () => {
  const { startLineup } = require('@/lib/swimming');
  const residents = crowd(), waiting = CROWD.map(([id]) => id).filter((id) => !startLineup(residents).shown.some((s) => s.species.id === id));
  expect(waiting.length).toBeGreaterThan(0);
  const called = waiting[0], heard = jest.fn();
  // Its model not there yet: it is asked for, and comes on once it is.
  useMarineModels.mockReturnValue({ models: Object.fromEntries(Object.entries(allModels()).filter(([id]) => id !== called)), failed: false, retry: jest.fn() });
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} featured={{ island: [called] }} onLineups={heard} />); });
  expect(useMarineModels.mock.lastCall[0]).toContain(called);
  expect(root.root.findAllByType('swimmer').map((s) => s.props.model)).not.toContain(called);
  useMarineModels.mockReturnValue({ models: allModels(), failed: false, retry: jest.fn() });
  await act(async () => root.update(<SanctuaryScene {...props} residents={[...residents]} featured={{ island: [called] }} onLineups={heard} />));
  expect(root.root.findAllByType('swimmer').map((s) => s.props.model)).toContain(called);
  const lineup = heard.mock.lastCall[0].get('island');
  expect(lineup.shown.map((s) => s.species.id)).toContain(called);
  expect(lineup.leaving).toHaveLength(1);
});

test('in the explorer, given a way to meet an animal, a tap no animal took is caught there too (the tap assist), opening nothing of its own', async () => {
  useMarineModels.mockReturnValue({ models: { 'ribbon-eel': {} }, failed: false, retry: jest.fn() });
  const onOpen = jest.fn(), onMeet = jest.fn(), residents = [logged('ribbon-eel', 'fish')];
  const explorer = { camera: null, tapScale: 1, zoom: () => 40, focus: jest.fn() };
  await act(async () => { root = create(<SanctuaryScene {...props} residents={residents} onOpen={onOpen} onMeet={onMeet} explorer={explorer} />); });
  const catcher = root.root.findAll((node) => node.type === 'mesh' && typeof node.props.onClick === 'function');
  expect(catcher).toHaveLength(1);
  catcher[0].props.onClick({ delta: 2, stopPropagation: jest.fn() });
  expect(onOpen).not.toHaveBeenCalled();
  expect(onMeet).not.toHaveBeenCalled();
});

test('on Home’s card as it ships (HOME_TAP page: no onMeet), a tap on the water right beside an animal opens the island, as it always has; with onMeet (HOME_TAP card) it meets the animal', async () => {
  useMarineModels.mockReturnValue({ models: {}, failed: false, retry: jest.fn() });
  const { createPoseBoard } = require('@/lib/explorer-view');
  // A clownfish 40 points right of the canvas's middle and 40 up, swimming down it, 20 points long and 8 wide (the board answering for it).
  const poses = createPoseBoard();
  poses.join({
    species: () => ['clownfish'],
    pose: (id, out) => {
      if (id !== 'clownfish') return false;
      Object.assign(out, { x: 1, y: 0, z: -1, heading: 0, length: .5, halfLength: .25, halfWidth: .1, seen: true, arriving: false, kind: 'swimmer' });
      return true;
    },
  });
  const onOpen = jest.fn(), onMeet = jest.fn(), stopPropagation = jest.fn();
  // (a tap 12 points past its tail: well within the assist's reach, outside its own target)
  const nearMiss = { delta: 2, stopPropagation, pointer: { x: 40 / 200, y: -(-40 + 10 + 12) / 200 } };
  const catcher = () => root.root.findAll((node) => node.type === 'mesh' && typeof node.props.onClick === 'function')[0];
  const lay = () => root.root.findAll((node) => typeof node.props.onLayout === 'function')[0].props.onLayout({ nativeEvent: { layout: { width: 400, height: 400 } } });
  await act(async () => { root = create(<SanctuaryScene {...props} poses={poses} onOpen={onOpen} />); });
  await act(async () => lay());
  catcher().props.onClick(nearMiss);
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(router.push).not.toHaveBeenCalledWith('/species/clownfish');
  // Switched to meet the animals on the card: the same tap meets the clownfish, and opens nothing.
  await act(async () => root.update(<SanctuaryScene {...props} poses={poses} onOpen={onOpen} onMeet={onMeet} />));
  catcher().props.onClick(nearMiss);
  expect(onMeet).toHaveBeenCalledWith('clownfish', 'island');
  expect(onOpen).toHaveBeenCalledTimes(1);
  // Farther off, still the island.
  catcher().props.onClick({ delta: 2, stopPropagation, pointer: { x: -.75, y: .75 } });
  expect(onOpen).toHaveBeenCalledTimes(2);
  expect(onMeet).toHaveBeenCalledTimes(1);
});
