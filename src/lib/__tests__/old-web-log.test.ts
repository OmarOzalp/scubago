/**
 * The web log moved from expo-sqlite's browser file (OPFS) to IndexedDB. Whatever a diver logged in
 * the old one is copied across once, all or nothing, and the old file is never deleted.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- the old log is node-sqlite's expo-sqlite stand-in */
import 'fake-indexeddb/auto';

import { describe, expect, it, jest } from '@jest/globals';

import { migrate } from '@/lib/db';
import { DatabaseBusyError, type LogDatabase } from '@/lib/log-database';
import { copyOldWebLog } from '@/lib/old-web-log.web';
import { hasNodeSqlite, sqliteHooks } from '@/test-support/node-sqlite';
import { openTestWebLog } from '@/test-support/web-log-engine';

jest.mock('expo-sqlite', () => require('@/test-support/node-sqlite').expoSqliteMock());

const OLD_LOG = `
  CREATE TABLE sightings (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, username TEXT NOT NULL,
    species_id TEXT NOT NULL, site_id TEXT NOT NULL, sighted_on TEXT NOT NULL, notes TEXT, photo_uri TEXT,
    is_demo INTEGER NOT NULL DEFAULT 0, synced INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
  CREATE TABLE user_sites (id TEXT PRIMARY KEY, name TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL,
    region TEXT NOT NULL, country TEXT NOT NULL, blurb TEXT NOT NULL, synced INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL);
  INSERT INTO sightings VALUES
    ('s1', 'local', 'me', 'reef-manta', 'blue-corner', '2026-01-01', 'big one', NULL, 0, 0, '2026-01-01T00:00:00.000Z'),
    ('s2', 'local', 'me', 'whale-shark', 'blue-corner', '2026-01-02', NULL, NULL, 0, 0, '2026-01-02T00:00:00.000Z');
  INSERT INTO user_sites VALUES ('site-mine', 'Mine', 1.5, 2.5, 'R', 'C', '', 0, '2026-01-01T00:00:00.000Z');
  PRAGMA user_version = 2;
`;

/** The log the version before IndexedDB kept, as expo-sqlite opens it. */
async function openOldLog(): Promise<LogDatabase> {
  sqliteHooks.onOpen = (raw) => raw.exec(OLD_LOG);
  try {
    return await require('expo-sqlite').openDatabaseAsync('scubago.db');
  } finally {
    sqliteHooks.onOpen = null;
  }
}

async function newLog(): Promise<LogDatabase> {
  const d = await openTestWebLog();
  await migrate(d);
  return d;
}

const deps = (over: Partial<Parameters<typeof copyOldWebLog>[2]> = {}) => ({
  hasOldStore: async () => true,
  openOld: jest.fn(openOldLog),
  waitMs: 1000,
  ...over,
});

const contents = async (d: LogDatabase) => ({
  sightings: await d.getAllAsync('SELECT id, species_id, notes, user_id FROM sightings ORDER BY id'),
  sites: await d.getAllAsync('SELECT id, name, lat, lng FROM user_sites ORDER BY id'),
});
const marked = async (d: LogDatabase) => (await d.getFirstAsync(`SELECT 1 AS yes FROM meta WHERE key = 'old_web_log_copied'`)) !== null;

const describeSqlite = hasNodeSqlite ? describe : describe.skip;

describeSqlite('copying the old web log into IndexedDB', () => {
  it('copies every row once', async () => {
    const target = await newLog();
    const d = deps();
    await copyOldWebLog(target, migrate, d);
    const copied = await contents(target);
    expect(copied.sightings).toEqual([
      { id: 's1', species_id: 'reef-manta', notes: 'big one', user_id: 'local' },
      { id: 's2', species_id: 'whale-shark', notes: null, user_id: 'local' },
    ]);
    expect(copied.sites).toEqual([{ id: 'site-mine', name: 'Mine', lat: 1.5, lng: 2.5 }]);
    expect(await marked(target)).toBe(true);

    await target.runAsync(`UPDATE sightings SET notes = 'edited since' WHERE id = 's1'`);
    await copyOldWebLog(target, migrate, d);
    expect(d.openOld).toHaveBeenCalledTimes(1);
    expect((await contents(target)).sightings[0]).toMatchObject({ notes: 'edited since' });
  });

  it('skips when there is no old log', async () => {
    const target = await newLog();
    const d = deps({ hasOldStore: async () => false });
    await copyOldWebLog(target, migrate, d);
    expect(d.openOld).not.toHaveBeenCalled();
    expect(await marked(target)).toBe(true);
  });

  it('never copies twice at once, when two tabs open the new log together', async () => {
    const [a, b] = await Promise.all([openTestWebLog('copy-two-tabs'), openTestWebLog('copy-two-tabs')]);
    await migrate(a);
    await migrate(b);
    const d = deps();
    await Promise.all([copyOldWebLog(a, migrate, d), copyOldWebLog(b, migrate, d)]);
    expect(d.openOld).toHaveBeenCalledTimes(1);
    expect((await contents(a)).sightings).toHaveLength(2);
    expect((await contents(b)).sightings).toHaveLength(2);
  });

  it('a failure part-way copies nothing, and the next try copies everything', async () => {
    const target = await newLog();
    const broken = async () => {
      const old = await openOldLog();
      let reads = 0;
      const getAllAsync = old.getAllAsync.bind(old);
      return Object.assign(Object.create(old), {
        getAllAsync: (sql: string, ...params: never[]) => {
          if (/^SELECT .* FROM "/.test(sql) && ++reads === 2) return Promise.reject(new Error('disk went away'));
          return getAllAsync(sql, ...params);
        },
      }) as LogDatabase;
    };
    await expect(copyOldWebLog(target, migrate, deps({ openOld: jest.fn(broken) }))).rejects.toThrow('disk went away');
    expect(await contents(target)).toEqual({ sightings: [], sites: [] });
    expect(await marked(target)).toBe(false);

    await copyOldWebLog(target, migrate, deps());
    expect((await contents(target)).sightings).toHaveLength(2);
    expect(await marked(target)).toBe(true);
  });

  it('waits for an old-version tab, then gives up as busy', async () => {
    const target = await newLog();
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    const holding = navigator.locks.request('scubago.db', () => held);
    try {
      await expect(copyOldWebLog(target, migrate, deps({ waitMs: 50 }))).rejects.toBeInstanceOf(DatabaseBusyError);
      expect(await marked(target)).toBe(false);
    } finally {
      release();
      await holding;
    }
    // Once that tab is closed, the copy goes ahead.
    await copyOldWebLog(target, migrate, deps());
    expect(await marked(target)).toBe(true);
  });

  it('a file still in use reads as busy', async () => {
    const target = await newLog();
    const inUse = Object.assign(new Error('The object can not be modified in this way.'), { name: 'NoModificationAllowedError' });
    await expect(copyOldWebLog(target, migrate, deps({ openOld: jest.fn(() => Promise.reject(inUse)) }))).rejects.toBeInstanceOf(DatabaseBusyError);
    expect(await marked(target)).toBe(false);
  });
});
