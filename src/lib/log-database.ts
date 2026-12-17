/**
 * What db.ts needs from a SQLite connection: expo-sqlite's five async calls. On iPhone and Android
 * that is expo-sqlite itself (log-engine.ts); on the web, SQLite in IndexedDB (log-engine.web.ts).
 */
/** expo-sqlite's bindable values (the web engine also turns a stray undefined into NULL, as expo-sqlite does). */
export type SQLParam = string | number | boolean | null | Uint8Array;

/** Parameters as expo-sqlite takes them: one by one, or as a single array. */
export type SQLParams = SQLParam[] | [SQLParam[]];

export type RunResult = { changes: number; lastInsertRowId: number };

/** expo-sqlite's overloads, so its SQLiteDatabase is one of these as it is. */
export interface LogDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SQLParam[]): Promise<RunResult>;
  runAsync(sql: string, ...params: SQLParam[]): Promise<RunResult>;
  getAllAsync<T = any>(sql: string, params: SQLParam[]): Promise<T[]>;
  getAllAsync<T = any>(sql: string, ...params: SQLParam[]): Promise<T[]>;
  getFirstAsync<T = any>(sql: string, params: SQLParam[]): Promise<T | null>;
  getFirstAsync<T = any>(sql: string, ...params: SQLParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/**
 * The web log can't be opened yet: a tab still running the version before the IndexedDB log holds
 * the old copy, which this tab must bring across first (old-web-log.web.ts).
 */
export class DatabaseBusyError extends Error {
  constructor() {
    super('Another ScubaGo tab still has the old copy of the log open.');
    this.name = 'DatabaseBusyError';
  }
}
