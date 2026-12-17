import * as SQLite from 'expo-sqlite';

import type { LogDatabase } from '@/lib/log-database';

/** iPhone and Android: the log is expo-sqlite's file, as it always was. The web has its own engine (log-engine.web.ts). */
export function openLogDatabase(): Promise<LogDatabase> {
  return SQLite.openDatabaseAsync('scubago.db');
}
