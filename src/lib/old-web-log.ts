import type { LogDatabase } from '@/lib/log-database';

/** iPhone and Android kept their log where it always was: nothing to copy (see old-web-log.web.ts). */
export async function copyOldWebLog(_target: LogDatabase, _migrate: (d: LogDatabase) => Promise<void>): Promise<void> {}
