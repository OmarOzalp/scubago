import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';

import { FirstRecord } from '@/components/log/first-record';
import { CATALOG_BY_ID } from '@/lib/catalog';

jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
let mockReduced = false;
jest.mock('react-native-reanimated', () => ({ __esModule: true, useReducedMotion: () => mockReduced, default: { View: require('react-native').View } }));
jest.mock('@/components/species-art', () => ({ SpeciesArt: ({ found }) => require('react').createElement('plate', { found }) }));
const mockThump = jest.fn();
jest.mock('@/lib/haptics', () => ({ thump: () => mockThump() }));

const manta = CATALOG_BY_ID.get('reef-manta');
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockThump.mockClear();
  mockReduced = false;
  jest.useFakeTimers();
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  jest.useRealTimers();
});
const render = async (props = {}) => act(async () => { root = create(<FirstRecord species={manta} index={1} of={1} guideCount={27} diveNumber={53} width={390} onNext={() => {}} {...props} />); });
const plates = () => root.root.findAll((n) => n.type === 'plate').map((n) => n.props.found);
const animated = () => root.root.findAll((n) => typeof n.type === 'string' && [n.props.style].flat(Infinity).some((s) => s?.animationName));

test('the plate goes from pencil to ink, and the thump comes once, as the stamp lands', async () => {
  await render();
  expect(plates()).toEqual([false, true]);
  await act(async () => jest.advanceTimersByTime(2000));
  expect(mockThump).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockThump).toHaveBeenCalledTimes(1);
});

test('the buttons are there from the start, and leaving early means no thump afterwards', async () => {
  const onNext = jest.fn();
  await render({ onNext });
  await act(async () => root.root.findAll((n) => n.props.title === 'Next' && typeof n.props.onPress === 'function')[0].props.onPress());
  expect(onNext).toHaveBeenCalled();
  await act(async () => root.unmount());
  root = null;
  jest.advanceTimersByTime(5000);
  expect(mockThump).not.toHaveBeenCalled();
});

test('under Reduce Motion it is inked and stamped already, and nothing on it moves', async () => {
  mockReduced = true;
  await render();
  expect(plates()).toEqual([true]);
  expect(animated()).toHaveLength(0);
});

test('an animal that does not live round the island has no "See it swim"', async () => {
  await render();
  expect(root.root.findAll((n) => n.props.title === 'See it swim')).toHaveLength(0);
});
