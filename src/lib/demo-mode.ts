/**
 * Demo mode: a first-time visitor explores the demo log (src/lib/demo-log.ts) instead of their own
 * empty one. The store swaps its rows for the demo log's, in memory only (store.ts, `demo`). This
 * file keeps what has to outlive a reload: that the demo is on, so a refresh on the web stays in it,
 * and which of the app's own notes existed before it, so leaving takes away every note made during
 * the demo (Home's island name, which discoveries played, which badges were seen, the one-time tip
 * over the island) and the diver finds their app as they left it.
 *
 * Nothing here touches the log database or the server.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEMO_DIVER_ID } from '@/lib/demo-log';

/** Set while the demo is on: when it opened, and the app's notes that were there before it. */
export const DEMO_MODE_KEY = 'scubago:demo-log:v1';

/** The app's own notes (its keys start so); anything else in storage, such as the sign-in session, is never touched. */
const APP_NOTE = /^scubago[.:]/;

/** Thrown by any change to the log while the demo is on: the demo log is for looking at. */
export class DemoLogError extends Error {
  constructor() {
    super('This is the demo log, so it can’t be changed. Start your own log to log dives.');
    this.name = 'DemoLogError';
  }
}

export async function rememberDemoOn(): Promise<void> {
  try {
    const before = (await AsyncStorage.getAllKeys()).filter((key) => APP_NOTE.test(key));
    await AsyncStorage.setItem(DEMO_MODE_KEY, JSON.stringify({ at: new Date().toISOString(), before }));
  } catch {
    // Storage unavailable (a private window): the demo still opens, and a reload closes it.
  }
}

export async function wasDemoOn(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(DEMO_MODE_KEY)) !== null;
  } catch {
    return false;
  }
}

/** The app's notes from before the demo, or null when that isn't known. */
function notesBefore(raw: string | null): Set<string> | null {
  try {
    const before = raw ? JSON.parse(raw)?.before : null;
    return Array.isArray(before) ? new Set(before.filter((k): k is string => typeof k === 'string')) : null;
  } catch {
    return null;
  }
}

/**
 * Forgets the demo: the flag, every note kept under the demo diver's id, and every other note of the
 * app's that the demo made (one that was there before it stays, as it was).
 */
export async function forgetDemo(): Promise<void> {
  try {
    const before = notesBefore(await AsyncStorage.getItem(DEMO_MODE_KEY));
    const keys = await AsyncStorage.getAllKeys();
    const demoKeys = keys.filter((key) => key === DEMO_MODE_KEY || key.includes(DEMO_DIVER_ID) || (before !== null && APP_NOTE.test(key) && !before.has(key)));
    if (demoKeys.length) await AsyncStorage.multiRemove(demoKeys);
  } catch {
    // Storage unavailable (a private window): there is nothing kept to forget.
  }
}
