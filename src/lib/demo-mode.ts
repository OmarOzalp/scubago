/**
 * Demo mode: a first-time visitor explores the demo log (src/lib/demo-log.ts) instead of their own
 * empty one. The store swaps its rows for the demo log's, in memory only (store.ts, `demo`). This
 * file keeps what has to outlive a reload: that the demo is on, so a refresh on the web stays in it,
 * and the few per-diver notes screens keep under the demo diver's id (Home's island name, which
 * discoveries have played, which badges were seen), so leaving the demo takes them all away.
 *
 * Nothing here touches the log database or the server.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEMO_DIVER_ID } from '@/lib/demo-log';

/** Set while the demo is on (the value is the date it was opened, for diagnostics only). */
export const DEMO_MODE_KEY = 'scubago:demo-log:v1';

/** Thrown by any change to the log while the demo is on: the demo log is for looking at. */
export class DemoLogError extends Error {
  constructor() {
    super('This is the demo log, so it can’t be changed. Start your own log to log dives.');
    this.name = 'DemoLogError';
  }
}

export async function rememberDemoOn(): Promise<void> {
  await AsyncStorage.setItem(DEMO_MODE_KEY, new Date().toISOString()).catch(() => undefined);
}

export async function wasDemoOn(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(DEMO_MODE_KEY)) !== null;
  } catch {
    return false;
  }
}

/** Forgets the demo: the flag, and every note kept under the demo diver's id. */
export async function forgetDemo(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const demoKeys = keys.filter((key) => key === DEMO_MODE_KEY || key.includes(DEMO_DIVER_ID));
    if (demoKeys.length) await AsyncStorage.multiRemove(demoKeys);
  } catch {
    // Storage unavailable (a private window): there is nothing kept to forget.
  }
}
