/**
 * The web build's log: SQLite (wa-sqlite) with its pages in IndexedDB. Every tab can open it at
 * once; the VFS takes turns through Web Locks, so tabs never write over each other. It answers the
 * five calls db.ts makes the way expo-sqlite does on a phone.
 *
 * One connection must never run two calls at once (wa-sqlite's async build can't): db.ts's
 * exclusive() queue runs its tasks one by one, and a task awaits each call.
 */
import * as SQLite from '@journeyapps/wa-sqlite';
import SQLiteESMFactory from '@journeyapps/wa-sqlite/dist/wa-sqlite-async.mjs';
import wasmUrl from '@journeyapps/wa-sqlite/dist/wa-sqlite-async.wasm';
import { IDBBatchAtomicVFS } from '@journeyapps/wa-sqlite/src/examples/IDBBatchAtomicVFS.js';

import type { LogDatabase, SQLParam, SQLParams } from '@/lib/log-database';
import { announceLogChanged } from '@/lib/log-tabs';

const INT32 = 2 ** 31;

/** As expo-sqlite binds: undefined as NULL (wa-sqlite would keep the old value), true as 1, whole numbers as integers. */
function bindable(v: SQLParam | undefined): SQLiteCompatibleType {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number' && Number.isSafeInteger(v) && (v >= INT32 || v < -INT32)) return BigInt(v);
  return v;
}

function paramsOf(params: SQLParams): SQLiteCompatibleType[] {
  const list = params.length === 1 && Array.isArray(params[0]) ? params[0] : (params as SQLParam[]);
  return list.map(bindable);
}

type Module = { _sqlite3_total_changes(db: number): number };

// The package's types predate IDBBatchAtomicVFS.create (which waits for IndexedDB before SQLite uses it).
const IDBVFS = IDBBatchAtomicVFS as unknown as { create(name: string, module: unknown): Promise<SQLiteVFS> };

/** A connection to the log in IndexedDB database `idbName`, on an already loaded wa-sqlite module. */
export async function createLogDatabase(module: unknown, idbName: string, { onWrite }: { onWrite?: () => void } = {}): Promise<LogDatabase> {
  const sqlite3 = SQLite.Factory(module);
  sqlite3.vfs_register(await IDBVFS.create(idbName, module), true);
  const db = await sqlite3.open_v2('scubago.db');
  const totalChanges = () => (module as Module)._sqlite3_total_changes(db);
  let inTransaction = false;
  let wrote = false;

  /** Runs every statement in `sql` (parameters go to the first), collecting rows as objects. */
  async function run(sql: string, params: SQLiteCompatibleType[] = [], rows?: Record<string, unknown>[]): Promise<void> {
    const before = totalChanges();
    let first = true;
    for await (const stmt of sqlite3.statements(db, sql)) {
      if (first && params.length) sqlite3.bind_collection(stmt, params);
      first = false;
      const columns = rows ? sqlite3.column_names(stmt) : [];
      while ((await sqlite3.step(stmt)) === SQLite.SQLITE_ROW) {
        if (!rows) continue;
        const values = sqlite3.row(stmt);
        rows.push(Object.fromEntries(columns.map((c, i) => [c, values[i]])));
      }
    }
    if (totalChanges() !== before) {
      if (inTransaction) wrote = true;
      else onWrite?.();
    }
  }

  const all = async <T>(sql: string, params: SQLParams): Promise<T[]> => {
    const rows: Record<string, unknown>[] = [];
    await run(sql, paramsOf(params), rows);
    return rows as T[];
  };

  return {
    execAsync: (sql) => run(sql),
    runAsync: async (sql: string, ...params: SQLParams) => {
      await run(sql, paramsOf(params));
      return { changes: sqlite3.changes(db), lastInsertRowId: Number(sqlite3.last_insert_id(db)) };
    },
    getAllAsync: (sql: string, ...params: SQLParams) => all(sql, params),
    getFirstAsync: async (sql: string, ...params: SQLParams) => (await all<any>(sql, params))[0] ?? null,
    withTransactionAsync: async (task) => {
      // IMMEDIATE takes the write lock up front, so two tabs never deadlock upgrading a read.
      await run('BEGIN IMMEDIATE');
      inTransaction = true;
      wrote = false;
      try {
        await task();
        await run('COMMIT');
      } catch (e) {
        await run('ROLLBACK').catch(() => undefined);
        throw e;
      } finally {
        inTransaction = false;
      }
      if (wrote) onWrite?.();
    },
  };
}

/** Opens the web log (IndexedDB database `scubago`), loading SQLite's wasm from the bundled asset. */
export async function openLogDatabase(): Promise<LogDatabase> {
  const module = await SQLiteESMFactory({ locateFile: () => wasmUrl });
  return createLogDatabase(module, 'scubago', { onWrite: announceLogChanged });
}
