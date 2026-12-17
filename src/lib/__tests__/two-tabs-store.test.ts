/** Two browser tabs on one web log: what one logs shows in the other, and an account change elsewhere reloads a tab. */
/* eslint-disable @typescript-eslint/no-require-imports -- each tab is its own module copy */
import 'fake-indexeddb/auto';

import { describe, expect, it, jest } from '@jest/globals';

import { SITES } from '@/data/sites';
import { localIsoDate } from '@/lib/sighting-edit';

jest.mock('@/lib/supabase', () => ({ getSupabase: () => null }));

type Store = typeof import('@/lib/store');

/** A tab: its own store, page and channel, on the shared IndexedDB log `idbName`. */
async function openTab(idbName: string) {
  let store!: Store;
  const reloadPage = jest.fn();
  jest.isolateModules(() => {
    jest.doMock('@/lib/log-tabs', () => ({ ...jest.requireActual<object>('@/lib/log-tabs.web'), reloadPage }));
    jest.doMock('@/lib/log-engine', () => {
      // Both loaded here, inside this tab's module copy: loaded later, they would be every tab's.
      const { announceLogChanged } = require('@/lib/log-tabs');
      const { openTestWebLog } = require('@/test-support/web-log-engine');
      return { openLogDatabase: () => openTestWebLog(idbName, { onWrite: announceLogChanged }) };
    });
    store = require('@/lib/store');
  });
  await store.useAppStore.getState().init();
  return { app: store.useAppStore.getState, reloadPage };
}

async function eventually(check: () => boolean, ms = 1000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('not within time');
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe('two tabs', () => {
  it('a dive logged in one tab shows in the other within a second', async () => {
    const a = await openTab('two-tabs-dive');
    const b = await openTab('two-tabs-dive');
    const { dive } = await a.app().logDive({ dive: { number: 1, siteId: SITES[0].id, divedOn: localIsoDate(new Date()) }, sightings: [] });
    await eventually(() => b.app().dives.some((d) => d.id === dive.id));
  });

  it('signing out in one tab reloads another signed into that account; the same account restored elsewhere does not', async () => {
    const a = await openTab('two-tabs-account');
    await a.app().onSignedIn({ id: 'uid-a', username: 'alice' });
    // A second tab opens and restores the same session, as init does from the shared stored session.
    const b = await openTab('two-tabs-account');
    await b.app().onSignedIn({ id: 'uid-a', username: 'alice' });
    await new Promise((r) => setTimeout(r, 100));
    expect(a.reloadPage).not.toHaveBeenCalled();
    expect(b.reloadPage).not.toHaveBeenCalled();

    await a.app().signOutUser();
    await eventually(() => b.reloadPage.mock.calls.length > 0);
    expect(a.reloadPage).not.toHaveBeenCalled();
  });
});
