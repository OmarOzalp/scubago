import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** Local time is an optional approximation, independent of location and network access. */
export const OCEAN_LIGHTS = ['day', 'sunset', 'night'] as const;
export type OceanLight = typeof OCEAN_LIGHTS[number];
export type LightChoice = OceanLight | 'local';
export const localLight = (hour: number): OceanLight =>
  hour < 6 || hour >= 20 ? 'night' : hour >= 17 ? 'sunset' : 'day';

/** The light chosen in Ocean settings, remembered and shared by every scene (Explorer and Home's card), as ocean-pause.ts is. */
export const OCEAN_LIGHT_KEY = 'scubago.oceanLight.v1';
const CHOICES: readonly string[] = [...OCEAN_LIGHTS, 'local'];
let choice: LightChoice = 'day';
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function subscribe(listener: () => void) {
  if (!loaded) {
    loaded = true;
    AsyncStorage.getItem(OCEAN_LIGHT_KEY)
      .then((value) => { if (value && CHOICES.includes(value) && value !== choice) { choice = value as LightChoice; emit(); } })
      .catch(() => undefined); // no storage: day
  }
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Sets and remembers the light. */
export function setLightChoice(value: LightChoice) {
  loaded = true;
  choice = value;
  emit();
  AsyncStorage.setItem(OCEAN_LIGHT_KEY, value).catch(() => undefined);
}

export function useLightChoice(): LightChoice {
  return useSyncExternalStore(subscribe, () => choice, () => 'day');
}

/** For tests: forget the in-memory choice so the next reader loads from storage again. */
export function resetLightChoiceForTests() {
  choice = 'day';
  loaded = false;
  listeners.clear();
}
