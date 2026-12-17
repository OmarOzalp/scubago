import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { createAudioPlayer } from 'expo-audio';
import { localLight } from '@/lib/ocean-light';
import { useOceanLight } from '../ocean-settings';
import OceanSound from '../ocean-sound';

jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ play: jest.fn(), remove: jest.fn() })),
}));
jest.mock('@/assets/audio/island.mp3', () => 1);
jest.mock('@/assets/audio/kelp.mp3', () => 2);
jest.mock('@/assets/audio/volcanic.mp3', () => 3);
jest.mock('@/assets/audio/mangrove.mp3', () => 4);
jest.mock('@/assets/audio/wreck.mp3', () => 5);
jest.mock('@/assets/audio/zen-shore.mp3', () => 6);
jest.mock('@/assets/audio/zen-deep.mp3', () => 7);

let root;
beforeEach(() => { createAudioPlayer.mockClear(); global.IS_REACT_ACT_ENVIRONMENT = true; jest.useFakeTimers(); });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; jest.useRealTimers(); });

function Light({ visible }) {
  return <scene data-light={useOceanLight('local', visible)} />;
}

test('local light follows the device clock, stops polling when hidden and catches up immediately on return', async () => {
  expect([0, 5, 6, 16, 17, 19, 20, 23].map(localLight)).toEqual(['night', 'night', 'day', 'day', 'sunset', 'sunset', 'night', 'night']);
  jest.setSystemTime(new Date(2026, 5, 1, 16, 59, 10));
  await act(async () => { root = create(<Light visible />); });
  const light = () => root.root.findByType('scene').props['data-light'];
  expect(light()).toBe('day');
  await act(async () => jest.advanceTimersByTime(60000));
  expect(light()).toBe('sunset');
  await act(async () => root.update(<Light visible={false} />));
  await act(async () => jest.advanceTimersByTime(4 * 3600000));
  expect(light()).toBe('sunset');
  await act(async () => root.update(<Light visible />));
  expect(light()).toBe('night');
});

test('only one looping player lives at a time and it is released on leaving the island', async () => {
  await act(async () => { root = create(<OceanSound habitat="island" />); });
  const first = createAudioPlayer.mock.results[0].value;
  expect(first.loop).toBe(true);
  expect(first.volume).toBeLessThan(.5);
  expect(first.play).toHaveBeenCalledTimes(1);
  await act(async () => root.update(<OceanSound habitat="kelp" />));
  expect(first.remove).toHaveBeenCalledTimes(1);
  expect(createAudioPlayer.mock.calls).toEqual([[1], [2]]);
  const second = createAudioPlayer.mock.results[1].value;
  expect(second.play).toHaveBeenCalledTimes(1);
  await act(async () => root.update(null));
  expect(second.remove).toHaveBeenCalledTimes(1);
});


test.each([['island', 1, 6], ['kelp', 2, 7], ['volcanic', 3, 7], ['mangrove', 4, 6], ['wreck', 5, 7]])(
  'Zen keeps the %s soundtrack and adds its matching water layer',
  async (habitat, track, layer) => {
    await act(async () => { root = create(<OceanSound habitat={habitat} zen />); });
    expect(createAudioPlayer.mock.calls).toEqual([[track], [layer]]);
    for (const { value } of createAudioPlayer.mock.results) expect(value.loop).toBe(true);
  }
);
