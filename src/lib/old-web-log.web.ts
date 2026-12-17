/**
 * Before the web log lived in IndexedDB, expo-sqlite kept it in a browser file (OPFS, folder
 * `expo-sqlite`), which only one tab could open. This copies that log into the new one, once, all
 * or nothing. The old file is never deleted or changed beyond its own migrations.
 */
import { DatabaseBusyError, type LogDatabase } from '@/lib/log-database';

export type CopyDeps = {
  locks?: LockManager;
  /** Whether the old version ever kept a log in this browser. */
  hasOldStore: () => Promise<boolean>;
  openOld: () => Promise<LogDatabase>;
  /** How long to wait for a tab still running the old version to let go of the file. */
  waitMs: number;
};

const COPIED = 'old_web_log_copied';

const webDeps: CopyDeps = {
  hasOldStore: async () => {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = (await root.getDirectoryHandle('expo-sqlite')) as unknown as { keys(): AsyncIterable<string> };
      for await (const _ of dir.keys()) return true;
      return false;
    } catch {
      return false; // No folder, or no OPFS here (Private Browsing): nothing was ever kept.
    }
  },
  openOld: async () => (await import('expo-sqlite')).openDatabaseAsync('scubago.db'),
  waitMs: 8000,
};

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;

async function isCopied(d: LogDatabase): Promise<boolean> {
  return (await d.getFirstAsync('SELECT 1 AS yes FROM meta WHERE key = ?', COPIED)) !== null;
}

async function markCopied(d: LogDatabase): Promise<void> {
  await d.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', COPIED, new Date().toISOString());
}

/** Every row of every table both logs have, in the columns both have. Read in full before anything is written. */
async function readOld(old: LogDatabase, target: LogDatabase) {
  const tables = await old.getAllAsync<{ name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`);
  const out: { table: string; columns: string[]; rows: Record<string, unknown>[] }[] = [];
  for (const { name } of tables) {
    const wanted = new Set((await target.getAllAsync<{ name: string }>(`PRAGMA table_info(${quote(name)})`)).map((c) => c.name));
    const columns = (await old.getAllAsync<{ name: string }>(`PRAGMA table_info(${quote(name)})`)).map((c) => c.name).filter((c) => wanted.has(c));
    if (!columns.length) continue;
    const rows = await old.getAllAsync<Record<string, unknown>>(`SELECT ${columns.map(quote).join(', ')} FROM ${quote(name)}`);
    out.push({ table: name, columns, rows });
  }
  return out;
}

/** Copies the old web log into `target` (already migrated) unless that was done; `migrate` brings the old one up to date first. */
export async function copyOldWebLog(target: LogDatabase, migrate: (d: LogDatabase) => Promise<void>, deps: CopyDeps = webDeps): Promise<void> {
  if (await isCopied(target)) return;
  const locks = deps.locks ?? navigator.locks;
  // One tab copies; another waits here, then finds it done.
  await locks.request('scubago.copy', async () => {
    if (await isCopied(target)) return;
    if (!(await deps.hasOldStore())) return markCopied(target);

    let granted = false;
    try {
      // A tab still running the old version holds this lock, and with it the file.
      await locks.request('scubago.db', { signal: AbortSignal.timeout(deps.waitMs) }, async () => {
        granted = true;
        const old = await deps.openOld();
        await migrate(old);
        const tables = await readOld(old, target);
        await target.withTransactionAsync(async () => {
          for (const { table, columns, rows } of tables) {
            const sql = `INSERT OR REPLACE INTO ${quote(table)} (${columns.map(quote).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
            for (const row of rows) await target.runAsync(sql, columns.map((c) => row[c] as never));
          }
          await markCopied(target);
        });
      });
    } catch (e) {
      const name = (e as { name?: unknown } | null)?.name;
      if ((!granted && (name === 'TimeoutError' || name === 'AbortError')) || name === 'NoModificationAllowedError') throw new DatabaseBusyError();
      throw e;
    }
  });
}
