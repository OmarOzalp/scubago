/**
 * What db.ts needs from a SQLite connection: expo-sqlite's five async calls. On iPhone and Android
 * that is expo-sqlite itself (log-engine.ts); on the web, SQLite in IndexedDB (log-engine.web.ts).
 */
export type SQLParam = string | number | boolean | null | undefined | Uint8Array;

/** Parameters as expo-sqlite takes them: one by one, or as a single array. */
export type SQLParams = SQLParam[] | [SQLParam[]];

export interface LogDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: SQLParams): Promise<{ changes: number; lastInsertRowId: number }>;
  getAllAsync<T = any>(sql: string, ...params: SQLParams): Promise<T[]>;
  getFirstAsync<T = any>(sql: string, ...params: SQLParams): Promise<T | null>;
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
