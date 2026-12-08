import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/**
 * False while React hydrates the web build's pre-rendered HTML (and in that pre-render itself), true
 * from the next render on, and always true on a phone. Anything that can only be known in the
 * browser (the window's size, the clock, what this session measured) waits for it, so the first
 * render matches the HTML it takes over and React has no reason to throw it away (error #418).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
