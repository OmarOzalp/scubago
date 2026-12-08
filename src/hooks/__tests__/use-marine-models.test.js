import React, { act, useEffect } from 'react';
import { create } from 'react-test-renderer';
import { useMarineModels } from '@/components/home/three/use-marine-models';
import { getLoadedMarineModels, loadMarineModel } from '@/components/home/three/marine-loader';

// The loader's cache, as the real one keeps it: a model is there once its load has finished (for Home's card, once it is light too).
let mockLoaded = {}, mockLight = new Set();
jest.mock('@/components/home/three/marine-loader', () => ({
  loadMarineModel: jest.fn(),
  getLoadedMarineModels: jest.fn((requested, card) => {
    const ready = requested.filter((model) => mockLoaded[model] && (!card || mockLight.has(model)));
    if (requested.length > 0 && ready.length === 0) return null;
    return Object.fromEntries(ready.map((model) => [model, mockLoaded[model]]));
  }),
}));
// (tap-target.ts brings three.js, whose ESM entry is outside this Jest transform: the sizes alone, as it has them)
jest.mock('@/components/home/three/tap-target', () => ({
  MARINE_SIZE: { shark: 2.45, manta: 2.25, 'reef-fish': .85, 'whale-shark': 3, 'reef-manta': 2.2, 'green-turtle': 1.2, clownfish: .46, 'giant-moray': 1.65 },
}));
/** A load the test finishes (or fails) by hand. */
function pending() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
let current;
let root;
function Harness({ requested = ['shark'], card = false }) {
  const result = useMarineModels(requested, card);
  useEffect(() => { current = result; });
  return null;
}
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; mockLoaded = {}; mockLight = new Set(); });
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  jest.restoreAllMocks();
  loadMarineModel.mockReset();
  getLoadedMarineModels.mockClear();
});

test('revisiting a scene uses already loaded rigs on its first render, and asks for none again', async () => {
  mockLoaded = { shark: { name: 'shark' }, manta: { name: 'manta' } };
  await act(async () => { root = create(<Harness requested={['shark', 'manta']} />); });
  expect(current.models).toEqual({ shark: mockLoaded.shark, manta: mockLoaded.manta });
  expect(current.failed).toBe(false);
  expect(loadMarineModel).not.toHaveBeenCalled();
});

test('each animal’s model is there as soon as it is loaded: the scene doesn’t wait for the slowest', async () => {
  const loads = { shark: pending(), manta: pending() };
  loadMarineModel.mockImplementation((model) => loads[model].promise);
  await act(async () => { root = create(<Harness requested={['shark', 'manta']} />); });
  expect(current.models).toBeNull();
  await act(async () => { mockLoaded.manta = { name: 'manta' }; loads.manta.resolve(mockLoaded.manta); });
  expect(current.models).toEqual({ manta: mockLoaded.manta });
  const first = current.models;
  await act(async () => { mockLoaded.shark = { name: 'shark' }; loads.shark.resolve(mockLoaded.shark); });
  expect(current.models).toEqual({ manta: mockLoaded.manta, shark: mockLoaded.shark });
  // The same models, the same object (the scene compares it).
  const both = current.models;
  await act(async () => root.update(<Harness requested={['manta', 'shark']} />));
  expect(current.models).toBe(both);
  expect(first).not.toBe(both);
});

test('a failed load can be retried without leaving the screen', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  loadMarineModel.mockRejectedValueOnce(new Error('offline')).mockImplementationOnce(async (model) => { mockLoaded[model] = { name: model }; return mockLoaded[model]; });
  await act(async () => { root = create(<Harness />); });
  expect(current.failed).toBe(true);
  expect(current.models).toBeNull();
  await act(async () => current.retry());
  expect(current.failed).toBe(false);
  expect(current.models).toEqual({ shark: mockLoaded.shark });
});

test('a change of animals keeps those loaded and adds the newcomer once its model is in; a late load for animals gone does no harm', async () => {
  const whale = pending(), manta = pending();
  loadMarineModel.mockImplementation((model) => (model === 'whale-shark' ? whale.promise : manta.promise));
  mockLoaded = { shark: { name: 'shark' } };
  await act(async () => { root = create(<Harness requested={['shark', 'whale-shark']} />); });
  expect(current.models).toEqual({ shark: mockLoaded.shark });
  await act(async () => root.update(<Harness requested={['shark', 'reef-manta']} />));
  expect(current.models).toEqual({ shark: mockLoaded.shark });
  await act(async () => { mockLoaded['whale-shark'] = { name: 'whale' }; whale.resolve(mockLoaded['whale-shark']); });
  expect(current.models).toEqual({ shark: mockLoaded.shark });
  await act(async () => { mockLoaded['reef-manta'] = { name: 'manta' }; manta.resolve(mockLoaded['reef-manta']); });
  expect(current.models).toEqual({ shark: mockLoaded.shark, 'reef-manta': mockLoaded['reef-manta'] });
});

test('returning to a failed selection starts fresh without showing its previous failure', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  loadMarineModel.mockRejectedValueOnce(new Error('offline')).mockImplementation(() => new Promise(() => {}));
  await act(async () => { root = create(<Harness requested={['whale-shark']} />); });
  expect(current.failed).toBe(true);
  await act(async () => root.update(<Harness requested={['reef-manta']} />));
  await act(async () => root.update(<Harness requested={['whale-shark']} />));
  expect(current.models).toBeNull();
  expect(current.failed).toBe(false);
});

test('nothing asked for is nothing to wait for', async () => {
  await act(async () => { root = create(<Harness requested={[]} />); });
  expect(current.models).toEqual({});
  expect(current.failed).toBe(false);
});

test('a lineup’s models are all asked for at once, the biggest first', async () => {
  loadMarineModel.mockImplementation(() => new Promise(() => {}));
  mockLoaded = { manta: { name: 'manta' } };
  await act(async () => { root = create(<Harness requested={['clownfish', 'green-turtle', 'whale-shark', 'manta', 'giant-moray', 'shark']} />); });
  // (in the one effect, before any has loaded; one loaded already is not asked for again)
  expect(loadMarineModel.mock.calls.map(([model]) => model)).toEqual(['whale-shark', 'shark', 'giant-moray', 'green-turtle', 'clownfish']);
});

test('Home’s card has a model once its lighter triangles are worked out as well, and asks for it so; another scene has it as soon as it is parsed', async () => {
  const load = pending();
  loadMarineModel.mockImplementation(() => load.promise);
  // Parsed already (the explorer loaded it), not yet made light for the card: the card waits for it, and asks for it light.
  mockLoaded = { shark: { name: 'shark' } };
  await act(async () => { root = create(<Harness requested={['shark']} card />); });
  expect(current.models).toBeNull();
  expect(loadMarineModel.mock.calls).toEqual([['shark', true]]);
  await act(async () => { mockLight.add('shark'); load.resolve(mockLoaded.shark); });
  expect(current.models).toEqual({ shark: mockLoaded.shark });
  await act(async () => root.unmount());
  // The explorer or the close-up: there at once, as it is, and nothing asked for.
  loadMarineModel.mockClear();
  mockLoaded.manta = { name: 'manta' };
  await act(async () => { root = create(<Harness requested={['manta']} />); });
  expect(current.models).toEqual({ manta: mockLoaded.manta });
  expect(loadMarineModel).not.toHaveBeenCalled();
});
