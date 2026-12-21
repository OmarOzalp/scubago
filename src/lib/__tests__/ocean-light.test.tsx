import { beforeEach, expect, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { act, useEffect } from 'react';
import { create } from 'react-test-renderer';
import { OCEAN_LIGHT_KEY, resetLightChoiceForTests, setLightChoice, useLightChoice, type LightChoice } from '@/lib/ocean-light';

// Two readers stand for the explorer and Home's card: a choice made in one is the other's at once.
const seen: Record<string, LightChoice> = {};
function Reader({ name }: { name: string }) {
  const choice = useLightChoice();
  useEffect(() => { seen[name] = choice; });
  return null;
}
const render = async () => { await act(async () => { create(<><Reader name="explorer" /><Reader name="home" /></>); }); await act(async () => { await Promise.resolve(); }); };

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  await AsyncStorage.clear();
  resetLightChoiceForTests();
});

test('day until chosen; a choice reaches every scene and is remembered', async () => {
  await render();
  expect(seen).toEqual({ explorer: 'day', home: 'day' });
  await act(async () => setLightChoice('night'));
  expect(seen).toEqual({ explorer: 'night', home: 'night' });
  expect(await AsyncStorage.getItem(OCEAN_LIGHT_KEY)).toBe('night');
});

test('a remembered choice is read back; anything else stored is ignored', async () => {
  await AsyncStorage.setItem(OCEAN_LIGHT_KEY, 'sunset');
  await render();
  expect(seen.home).toBe('sunset');
  resetLightChoiceForTests();
  await AsyncStorage.setItem(OCEAN_LIGHT_KEY, 'midnight');
  await render();
  expect(seen.home).toBe('day');
});
