/**
 * When the log can't be opened, the app says why and can try again, rather than crashing or showing
 * an empty log. On the web "busy" means a tab of the version before the IndexedDB log still holds
 * the old copy, which must come across first (old-web-log.web.ts).
 */
/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories and fresh module copies need require() */
import { describe, expect, it, jest } from '@jest/globals';

import { hasNodeSqlite } from '@/test-support/node-sqlite';

jest.mock('expo-sqlite', () => require('@/test-support/node-sqlite').expoSqliteMock());
jest.mock('@/lib/supabase', () => ({ getSupabase: () => null }));

type Store = typeof import('@/lib/store');

/** A fresh store whose engine fails with each of `failures` in turn ('busy': DatabaseBusyError), then opens normally. */
function storeFailingWith(failures: (Error | 'busy')[], copyFailure?: Error | 'busy'): Store {
  let store!: Store;
  jest.isolateModules(() => {
    jest.doMock('@/lib/old-web-log', () => {
      const { DatabaseBusyError } = require('@/lib/log-database');
      return {
        copyOldWebLog: async () => {
          if (copyFailure === 'busy') throw new DatabaseBusyError();
          if (copyFailure) throw copyFailure;
        },
      };
    });
    jest.doMock('@/lib/log-engine', () => {
      // The error class from this store's own module copy, so the store recognises it.
      const { DatabaseBusyError } = require('@/lib/log-database');
      const { expoSqliteMock } = require('@/test-support/node-sqlite');
      return {
        openLogDatabase: async () => {
          const failure = failures.shift();
          if (failure === 'busy') throw new DatabaseBusyError();
          if (failure) throw failure;
          return expoSqliteMock().openDatabaseAsync();
        },
      };
    });
    store = require('@/lib/store');
  });
  return store;
}

const describeSqlite = hasNodeSqlite ? describe : describe.skip;

describeSqlite('a log that can’t be opened', () => {
  it('is reported as busy, not as an empty log, and opens on "try again" once free', async () => {
    const { useAppStore } = storeFailingWith(['busy']);
    await expect(useAppStore.getState().init()).resolves.toBeUndefined();
    expect(useAppStore.getState().storageProblem).toBe('busy');
    expect(useAppStore.getState().ready).toBe(false);

    await useAppStore.getState().init();
    expect(useAppStore.getState().storageProblem).toBeNull();
    expect(useAppStore.getState().ready).toBe(true);
  });

  it('opens the new web log even when the old one can’t be copied (the copy is tried again next time)', async () => {
    const { useAppStore } = storeFailingWith([], new Error('disk went away'));
    await useAppStore.getState().init();
    expect(useAppStore.getState().storageProblem).toBeNull();
    expect(useAppStore.getState().ready).toBe(true);
  });

  it('is busy while a tab of the previous version still holds the old web log', async () => {
    const { useAppStore } = storeFailingWith([], 'busy');
    await useAppStore.getState().init();
    expect(useAppStore.getState().storageProblem).toBe('busy');
  });

  it('does not call a broken engine busy, however often it is tried', async () => {
    // expo-sqlite's web worker, once its storage failed, says "Invalid VFS state" on every later try.
    const { useAppStore } = storeFailingWith([new Error('The operation failed for an unknown transient reason'), new Error('Invalid VFS state')]);
    await useAppStore.getState().init();
    expect(useAppStore.getState().storageProblem).not.toBe('busy');
    await useAppStore.getState().init();
    expect(useAppStore.getState().storageProblem).toBe('Invalid VFS state');
  });
});
