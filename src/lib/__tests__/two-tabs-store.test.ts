/** Two browser tabs on one web log: what one logs shows in the other, and an account change elsewhere reloads a tab. */
/* eslint-disable @typescript-eslint/no-require-imports -- each tab is its own module copy */
import 'fake-indexeddb/auto';

import { describe, expect, it, jest } from '@jest/globals';

import { SITES } from '@/data/sites';
import { localIsoDate } from '@/lib/sighting-edit';


type Store = typeof import('@/lib/store');

type Online = { session: string | null; sync: Promise<unknown> };

/**
 * A tab: its own store, page and channel, on the shared IndexedDB log `idbName` (not started yet).
 * `online`: a backend, a stored session to restore, and a sync that finishes when `sync` does.
 */
function loadTab(idbName: string, online?: Online) {
  let store!: Store;
  const reloadPage = jest.fn();
  jest.isolateModules(() => {
    jest.doMock('@/lib/supabase', () => ({ getSupabase: () => (online ? {} : null) }));
    if (online) {
      jest.doMock('@/lib/auth', () => ({
        ...jest.requireActual<object>('@/lib/auth'),
        getSessionUserId: async () => online.session,
        ensureProfile: async () => 'alice',
        signOut: async () => undefined,
      }));
      jest.doMock('@/lib/sync-service', () => ({ syncNow: () => online.sync.then(() => ({ failed: 0 })) }));
    }
    jest.doMock('@/lib/log-tabs', () => ({ ...jest.requireActual<object>('@/lib/log-tabs.web'), reloadPage }));
    jest.doMock('@/lib/log-engine', () => {
      // Both loaded here, inside this tab's module copy: loaded later, they would be every tab's.
      const { announceLogChanged } = require('@/lib/log-tabs');
      const { openTestWebLog } = require('@/test-support/web-log-engine');
      return { openLogDatabase: () => openTestWebLog(idbName, { onWrite: announceLogChanged }) };
    });
    store = require('@/lib/store');
  });
  return { app: store.useAppStore.getState, reloadPage };
}

async function openTab(idbName: string, online?: Online) {
  const tab = loadTab(idbName, online);
  await tab.app().init();
  return tab;
}

async function eventually(check: () => boolean, ms = 1000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('not within time');
    await new Promise((r) => setTimeout(r, 20));
  }
}

describe('two tabs', () => {
  it('two tabs opening a brand-new log at the same moment both open it', async () => {
    const problems: string[] = [];
    for (let k = 0; k < 20; k++) {
      const a = loadTab(`two-tabs-first-open-${k}`);
      const b = loadTab(`two-tabs-first-open-${k}`);
      await Promise.all([a.app().init(), new Promise((r) => setTimeout(r, k)).then(() => b.app().init())]);
      for (const tab of [a, b]) if (!tab.app().ready) problems.push(`${k} ms apart: ${tab.app().storageProblem}`);
    }
    expect(problems).toEqual([]);
  }, 60_000);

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

  it('a tab still on its first sync hears a sign-out in another tab', async () => {
    let finishSync!: () => void;
    const sync = new Promise<void>((r) => (finishSync = r));
    const b = loadTab('two-tabs-first-sync', { session: 'uid-a', sync });
    const starting = b.app().init();
    await eventually(() => b.app().user?.id === 'uid-a');
    const a = await openTab('two-tabs-first-sync', { session: null, sync: Promise.resolve() });
    await a.app().signOutUser();
    try {
      await eventually(() => b.reloadPage.mock.calls.length > 0);
    } finally {
      finishSync();
      await starting;
    }
  });
});
