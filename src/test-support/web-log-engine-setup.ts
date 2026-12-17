/**
 * The "web-log" test project: db.ts's suites run again with the web build's engine (SQLite in
 * IndexedDB) in place of expo-sqlite. Every open is a fresh, empty log, as with node-sqlite.ts.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories load lazily */
import 'fake-indexeddb/auto';

import { jest } from '@jest/globals';

(globalThis as { __SCUBAGO_WEB_LOG__?: boolean }).__SCUBAGO_WEB_LOG__ = true;

jest.mock('@/lib/log-engine', () => ({
  openLogDatabase: () => require('@/test-support/web-log-engine').openTestWebLog(),
}));
