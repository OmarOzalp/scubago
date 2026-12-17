/**
 * Demo mode in the store (src/lib/demo-mode.ts, store.ts `demo`): the demo log is shown from memory,
 * never written to the database, never synced, and leaving it brings back the diver's own log exactly
 * as it was. On the app's real SQLite code, against a fake Supabase that records every request.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories and per-phone module copies need require() */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AppState } from 'react-native';

import { SITES } from '@/data/sites';
import { localIsoDate } from '@/lib/sighting-edit';
import { FakeServer } from '@/test-support/fake-supabase';
import { hasNodeSqlite, rawDbIt } from '@/test-support/node-sqlite';

jest.mock('expo-sqlite', () => require('@/test-support/node-sqlite').expoSqliteMock());
jest.mock('@/lib/supabase', () => ({
  getSupabase: () => (globalThis as { __fakeSupabase?: unknown }).__fakeSupabase ?? null,
}));

type Store = typeof import('@/lib/store');
type Db = typeof import('@/lib/db');
type Storage = typeof import('@react-native-async-storage/async-storage').default;

const today = localIsoDate(new Date());
const site = SITES[0].id;

/**
 * The app on a device whose diver is signed out, with a server behind it (so sync is switched on
 * and would run for anyone signed in). `before` runs ahead of launch, with the device's storage.
 */
async function launch({ before }: { before?: (storage: Storage) => Promise<void> } = {}) {
  const server = new FakeServer();
  const device = server.device('laptop', null);
  (globalThis as { __fakeSupabase?: unknown }).__fakeSupabase = device.client;
  let store!: Store;
  let db!: Db;
  let storage!: Storage;
  jest.isolateModules(() => {
    const asyncStorage = require('@react-native-async-storage/async-storage');
    storage = asyncStorage.default ?? asyncStorage;
    store = require('@/lib/store');
    db = require('@/lib/db');
  });
  await storage.clear();
  await before?.(storage);
  const app = store.useAppStore.getState;
  await app().init();
  return { server, device, store, db, storage, app };
}

/** Every attempt to change the log the app's screens can make. */
function everyChange(app: () => ReturnType<Store['useAppStore']['getState']>) {
  const dive = app().dives[0];
  const sighting = app().sightings[0];
  return {
    logDive: () => app().logDive({ dive: { number: 99, siteId: site, divedOn: today }, sightings: [{ speciesId: 'reef-manta' }] }),
    addSighting: () => app().addSighting({ speciesId: 'reef-manta', siteId: site, sightedOn: today }),
    addSightings: () => app().addSightings([{ speciesId: 'reef-manta', siteId: site, sightedOn: today, diveId: dive?.id }]),
    updateSighting: () => app().updateSighting(sighting.id, { speciesId: 'green-turtle', siteId: sighting.siteId, sightedOn: sighting.sightedOn }),
    deleteSighting: () => app().deleteSighting(sighting.id),
    deleteSpeciesLog: () => app().deleteSpeciesLog(sighting.speciesId),
    updateDive: () => app().updateDive(dive.id, { number: dive.number, siteId: dive.siteId, divedOn: dive.divedOn, notes: 'changed' }),
    signDive: () => app().signDive(dive.id, { name: 'Someone', at: new Date().toISOString() }),
    deleteDive: () => app().deleteDive(dive.id),
    setDivesBefore: () => app().setDivesBefore(10),
    addSite: () => app().addSite({ name: 'Somewhere', lat: 1, lng: 2, region: 'Sea', country: 'Land', blurb: '' }),
    deleteAccount: () => app().deleteAccount(),
  };
}

const describeSqlite = hasNodeSqlite ? describe : describe.skip;

describeSqlite('the demo log', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('opens from an empty log: the demo diver’s dives and animals, held in memory, the database untouched', async () => {
    const { app, db, store } = await launch();
    expect(app().demo).toBe(false);
    await app().enterDemo();
    expect(app().demo).toBe(true);
    const { DEMO_DIVER_ID } = require('@/lib/demo-log') as typeof import('@/lib/demo-log');
    expect(app().dives.length).toBeGreaterThanOrEqual(12);
    expect(app().sightings.length).toBeGreaterThan(40);
    expect([...app().dives, ...app().sightings].every((r) => r.userId === DEMO_DIVER_ID)).toBe(true);
    expect(app().divesBefore[DEMO_DIVER_ID]).toBeGreaterThan(0);
    // Nothing of it is in the database.
    const saved = await db.loadAll();
    expect(saved.dives).toEqual([]);
    expect(saved.sightings).toEqual([]);
    // Screens see it as "mine" through useMyUserId; nothing is waiting to sync.
    expect(store.pendingChanges(app().sightings, app().deletions, app().user?.id, app().dives, app().diveDeletions).count).toBe(0);
  });

  it('refuses every change while it is on, saving nothing and changing nothing on show', async () => {
    const { app, db } = await launch();
    await app().enterDemo();
    const before = { dives: app().dives, sightings: app().sightings, divesBefore: app().divesBefore };
    for (const [name, change] of Object.entries(everyChange(app))) {
      await expect(change()).rejects.toThrow(/demo log/);
      expect({ name, dives: app().dives, sightings: app().sightings, divesBefore: app().divesBefore }).toEqual({ name, ...before });
    }
    const saved = await db.loadAll();
    expect([saved.dives, saved.sightings, saved.userSites, saved.deletions, saved.diveDeletions]).toEqual([[], [], [], [], []]);
  });

  it('never reaches the server: no request while it is on, whatever happens', async () => {
    const { app, server } = await launch();
    await app().enterDemo();
    for (const change of Object.values(everyChange(app))) await change().catch(() => undefined);
    await app().requestSync();
    // Back in the app (as after a phone call, or a tab brought forward) and every retry timer run out.
    (AppState as unknown as { emit?: (e: string, s: string) => void }).emit?.('change', 'active');
    await jest.runAllTimersAsync();
    expect(server.calls).toEqual([]);
    expect(server.tables.sightings).toEqual([]);
    expect(server.tables.dives).toEqual([]);
  });

  it('signing in leaves it first: the account syncs its own log, and no demo row reaches the server', async () => {
    const { app, server, device, db } = await launch();
    server.tables.profiles.push({ user_id: 'uid-a', username: 'alice' });
    await app().enterDemo();
    device.userId = 'uid-a';
    await app().onSignedIn({ id: 'uid-a', username: 'alice' });
    expect(app().demo).toBe(false);
    await app().logDive({ dive: { number: 1, siteId: site, divedOn: today }, sightings: [{ speciesId: 'reef-manta' }] });
    await app().requestSync();
    const ids = [...server.tables.sightings, ...server.tables.dives].map((r) => String(r.id));
    expect(ids).toHaveLength(2);
    expect(ids.some((id) => id.startsWith('demo-log-'))).toBe(false);
    expect(server.calls.flatMap((c) => c.ids).some((id) => id.startsWith('demo-log-'))).toBe(false);
    const saved = await db.loadAll();
    expect([...saved.dives, ...saved.sightings].some((r) => r.id.startsWith('demo-log-'))).toBe(false);
  });

  it('“Start your own log” brings back the empty log, with nothing of the demo kept', async () => {
    const { app, storage } = await launch();
    // A note of the diver's own from before the demo, and a session the sign-in service keeps.
    await storage.setItem('scubago.privacyChoice', '{"visibility":"private"}');
    await storage.setItem('sb-test-auth-token', '{}');
    await app().enterDemo();
    // What screens keep under the demo diver while it is on (Home's name, discoveries, badges seen).
    const { DEMO_DIVER_ID } = require('@/lib/demo-log') as typeof import('@/lib/demo-log');
    await storage.setItem(`scubago:home:v1:${DEMO_DIVER_ID}`, '{"name":"Demo Atoll"}');
    await storage.setItem(`scubago:badges-seen:v1:${DEMO_DIVER_ID}`, '{"v":1,"ids":[]}');
    // A note made during the demo that isn't the demo diver's: the island's one-time tip, shown on the demo island.
    await storage.setItem('scubago.homeTipSeen.v1', '1');
    await app().leaveDemo();
    expect(app().demo).toBe(false);
    expect(app().dives).toEqual([]);
    expect(app().sightings).toEqual([]);
    expect(app().divesBefore).toEqual({});
    const keys = await storage.getAllKeys();
    expect(keys.filter((k) => k.includes(DEMO_DIVER_ID) || k.includes('demo-log'))).toEqual([]);
    // The tip is the diver's to see on their own island; what was there before the demo stays as it was.
    expect(keys).not.toContain('scubago.homeTipSeen.v1');
    expect(await storage.getItem('scubago.privacyChoice')).toBe('{"visibility":"private"}');
    expect(keys).toContain('sb-test-auth-token');
    // And the log works as a log again.
    await app().logDive({ dive: { number: 1, siteId: site, divedOn: today }, sightings: [] });
    expect(app().dives).toHaveLength(1);
  });

  it('stays on through a reload of the page, and goes once left', async () => {
    const { DEMO_MODE_KEY } = require('@/lib/demo-mode') as typeof import('@/lib/demo-mode');
    const reloaded = await launch({ before: (storage) => storage.setItem(DEMO_MODE_KEY, '2026-12-01T00:00:00.000Z') });
    expect(reloaded.app().demo).toBe(true);
    expect(reloaded.app().dives.length).toBeGreaterThan(0);
    await reloaded.app().leaveDemo();
    expect(await reloaded.storage.getItem(DEMO_MODE_KEY)).toBeNull();
  });

  describe('a diver with a log of their own', () => {
    it('is never put into it, and their log is left exactly as it was', async () => {
      const { app, db } = await launch();
      await app().logDive({ dive: { number: 1, siteId: site, divedOn: today }, sightings: [{ speciesId: 'reef-manta' }] });
      const before = await db.loadAll();
      await expect(app().enterDemo()).rejects.toThrow(/dives in your log/);
      expect(app().demo).toBe(false);
      expect(await db.loadAll()).toEqual(before);
      expect(app().dives.map((d) => d.id)).toEqual(before.dives.map((d) => d.id));
    });

    rawDbIt('is not put back into it by a reload either, and the leftover flag goes', async () => {
      const { DEMO_MODE_KEY } = require('@/lib/demo-mode') as typeof import('@/lib/demo-mode');
      const { app, storage } = await launch({
        before: async (storage) => {
          await storage.setItem(DEMO_MODE_KEY, 'x');
          // A log of their own already on the device (written by a first launch).
          const { sqliteHooks } = require('@/test-support/node-sqlite') as typeof import('@/test-support/node-sqlite');
          sqliteHooks.onOpen = (raw) => {
            raw.exec(`CREATE TABLE sightings (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, username TEXT NOT NULL, species_id TEXT NOT NULL, site_id TEXT NOT NULL,
              sighted_on TEXT NOT NULL, notes TEXT, photo_uri TEXT, is_demo INTEGER NOT NULL DEFAULT 0, synced INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`);
            raw.prepare(`INSERT INTO sightings (id, user_id, username, species_id, site_id, sighted_on, created_at) VALUES ('s-own', 'local', 'you', 'reef-manta', ?, ?, ?)`)
              .run(site, today, new Date().toISOString());
          };
        },
      });
      const { sqliteHooks } = require('@/test-support/node-sqlite') as typeof import('@/test-support/node-sqlite');
      sqliteHooks.onOpen = null;
      expect(app().demo).toBe(false);
      expect(app().sightings.map((s) => s.id)).toEqual(['s-own']);
      await Promise.resolve();
      expect(await storage.getItem(DEMO_MODE_KEY)).toBeNull();
    });

    it('signed in, is never put into it', async () => {
      const { app, device, server } = await launch();
      server.tables.profiles.push({ user_id: 'uid-b', username: 'bob' });
      device.userId = 'uid-b';
      await app().onSignedIn({ id: 'uid-b', username: 'bob' });
      await expect(app().enterDemo()).rejects.toThrow(/Sign out/);
      expect(app().demo).toBe(false);
    });
  });
});
