/**
 * The web log engine (SQLite in IndexedDB through wa-sqlite) answers db.ts's five calls the way
 * expo-sqlite does, and several tabs can share one log.
 */
import 'fake-indexeddb/auto';

import { describe, expect, it } from '@jest/globals';

import { createLogDatabase } from '@/lib/log-engine.web';
import { loadTestWasmModule, openTestWebLog } from '@/test-support/web-log-engine';

const table = 'CREATE TABLE IF NOT EXISTS t (id INTEGER PRIMARY KEY, s TEXT, u TEXT, b INTEGER, big INTEGER)';

describe('the web log engine', () => {
  it('binds like expo-sqlite: undefined is NULL, true is 1, and big integers stay whole', async () => {
    const d = await openTestWebLog();
    await d.execAsync(table);
    // A stray undefined (from untyped data) must still be NULL.
    const missing = undefined as unknown as null;
    await d.runAsync('INSERT INTO t (s, u, b, big) VALUES (?, ?, ?, ?)', 'a', missing, true, 1734400000123);
    await d.runAsync('INSERT INTO t (s, u, b, big) VALUES (?, ?, ?, ?)', ['c', missing, false, -1734400000123]);
    expect(await d.getFirstAsync('SELECT s, u, b, big FROM t WHERE s = ?', 'a')).toEqual({ s: 'a', u: null, b: 1, big: 1734400000123 });
    expect(await d.getFirstAsync('SELECT s, u, b, big FROM t WHERE s = ?', ['c'])).toEqual({ s: 'c', u: null, b: 0, big: -1734400000123 });
  });

  it('reports changes, an empty result as null, and rows as plain objects', async () => {
    const d = await openTestWebLog();
    await d.execAsync(`${table}; INSERT INTO t (s) VALUES ('x'); INSERT INTO t (s) VALUES ('x'); INSERT INTO t (s) VALUES ('y')`);
    expect(await d.runAsync(`UPDATE t SET u = 'seen' WHERE s = ?`, 'x')).toMatchObject({ changes: 2 });
    expect((await d.runAsync(`INSERT INTO t (s) VALUES ('z')`)).lastInsertRowId).toBe(4);
    expect(await d.getFirstAsync('SELECT s FROM t WHERE s = ?', 'nobody')).toBeNull();
    expect(await d.getAllAsync('SELECT s, u FROM t ORDER BY id')).toEqual([
      { s: 'x', u: 'seen' },
      { s: 'x', u: 'seen' },
      { s: 'y', u: null },
      { s: 'z', u: null },
    ]);
  });

  it('commits a transaction whose task reads and writes, and rolls back one that throws', async () => {
    const d = await openTestWebLog();
    await d.execAsync(table);
    await d.withTransactionAsync(async () => {
      await d.runAsync(`INSERT INTO t (s) VALUES ('one')`);
      expect(await d.getAllAsync('SELECT s FROM t')).toEqual([{ s: 'one' }]);
      await d.runAsync(`INSERT INTO t (s) VALUES ('two')`);
    });
    await expect(
      d.withTransactionAsync(async () => {
        await d.runAsync(`INSERT INTO t (s) VALUES ('doomed')`);
        throw new Error('changed my mind');
      }),
    ).rejects.toThrow('changed my mind');
    expect(await d.getAllAsync('SELECT s FROM t ORDER BY id')).toEqual([{ s: 'one' }, { s: 'two' }]);
  });

  it('lets two tabs share one log, even when both open it before it exists', async () => {
    const [a, b] = await Promise.all([openTestWebLog('shared'), openTestWebLog('shared')]);
    await Promise.all([a.execAsync(table), b.execAsync(table)]);
    const write = async (d: typeof a, who: string) => {
      for (let i = 0; i < 50; i++) await d.runAsync('INSERT INTO t (s) VALUES (?)', `${who}${i}`);
    };
    await Promise.all([write(a, 'a'), write(b, 'b')]);
    const later = await openTestWebLog('shared');
    for (const d of [a, b, later]) expect(await d.getFirstAsync('SELECT count(*) AS n FROM t')).toEqual({ n: 100 });
    expect(await later.getFirstAsync('PRAGMA integrity_check')).toEqual({ integrity_check: 'ok' });
  });

  it('says it wrote only after a change is committed', async () => {
    let writes = 0;
    const d = await createLogDatabase(await loadTestWasmModule(), 'on-write', { onWrite: () => writes++ });
    await d.execAsync(table);
    const afterSetup = writes;
    await d.getAllAsync('SELECT * FROM t');
    await d.runAsync(`UPDATE t SET s = 'none' WHERE id = 99`);
    expect(writes).toBe(afterSetup);
    await d.runAsync(`INSERT INTO t (s) VALUES ('one')`);
    expect(writes).toBe(afterSetup + 1);
    await d.withTransactionAsync(async () => {
      await d.runAsync(`INSERT INTO t (s) VALUES ('two')`);
      await d.runAsync(`INSERT INTO t (s) VALUES ('three')`);
      expect(writes).toBe(afterSetup + 1);
    });
    expect(writes).toBe(afterSetup + 2);
    await d
      .withTransactionAsync(async () => {
        await d.runAsync(`INSERT INTO t (s) VALUES ('doomed')`);
        throw new Error('no');
      })
      .catch(() => undefined);
    expect(writes).toBe(afterSetup + 2);
  });
  it('two tabs reading then writing in transactions at once never lose an update', async () => {
    const [a, b, c] = await Promise.all([openTestWebLog('tx-two-tabs'), openTestWebLog('tx-two-tabs'), openTestWebLog('tx-two-tabs')]);
    await a.execAsync('CREATE TABLE IF NOT EXISTS c (k TEXT PRIMARY KEY, n INTEGER NOT NULL)');
    await a.runAsync(`INSERT INTO c VALUES ('x', 0)`);
    const bump = async (d: typeof a) => {
      for (let i = 0; i < 25; i++) {
        await d.withTransactionAsync(async () => {
          const row = await d.getFirstAsync<{ n: number }>(`SELECT n FROM c WHERE k = 'x'`);
          await new Promise((r) => setTimeout(r, 1));
          await d.runAsync(`UPDATE c SET n = ? WHERE k = 'x'`, row!.n + 1);
        });
      }
    };
    const reads = async () => {
      for (let i = 0; i < 25; i++) await c.getAllAsync('SELECT * FROM c');
    };
    await Promise.all([bump(a), bump(b), reads()]);
    expect(await c.getFirstAsync('SELECT n FROM c')).toEqual({ n: 50 });
  }, 60_000);
});
