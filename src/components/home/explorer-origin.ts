import { router, type Href } from 'expo-router';

/**
 * Where the explorer was opened from, so that closing it goes back there: the `from` param of its route. Home opens it with none (a tab of the same
 * navigator: closing goes back to Home); the Islands screen (Home's progress line) opens it with `from=islands` (it goes to the one explorer, leaving the Islands screen
 * behind, and closing puts it back); another tab would open it with its own path (`from=/logbook`) and closing goes to that tab.
 */
export const ORIGIN = { islands: 'islands' } as const;

/** The tabs a close may go back to (their paths, as `from`). */
const TABS = ['/map', '/logbook', '/field-guide'] as const;

let remembered: string | undefined;
/** The explorer's route says where it was opened from (its `from` param, as of the open it is on show for). */
export const rememberOrigin = (from?: string) => { remembered = from; };

/**
 * Where Home's card showed the island as it was tapped to open the explorer (its middle on the window, points, and its camera's zoom), for the
 * explorer to open with the island just there (explore.tsx, createExplorer's reopen): taken once, by the open it was for, and only soon after.
 */
let card: { x: number; y: number; zoom: number; at: number } | null = null;
export const rememberCardEntry = (entry: { x: number; y: number; zoom: number } | null) => { card = entry && { ...entry, at: Date.now() }; };
export function takeCardEntry() {
  const entry = card;
  card = null;
  return entry && Date.now() - entry.at < 2000 ? { x: entry.x, y: entry.y, zoom: entry.zoom } : null;
}

/** Close the explorer: back to where it was opened from; with nothing to go back to (a link opened it), Home. */
export function closeExplorer(from = remembered) {
  if (from === ORIGIN.islands) {
    // (the tab leaves the explorer first, then the Islands screen it was opened over is put back, on top of Home)
    router.back();
    router.push('/rewards/islands');
  } else if ((TABS as readonly string[]).includes(from ?? '')) router.navigate(from as Href);
  else if (router.canGoBack()) router.back();
  else router.replace('/');
}
