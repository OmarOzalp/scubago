# The web log in IndexedDB: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the web, keep ScubaGo's SQLite log in IndexedDB through wa-sqlite, so any number of tabs (and Private Browsing) work, and copy every existing web log across once.

**Architecture:** db.ts opens its database through a per-platform engine. Native uses expo-sqlite as today. Web uses wa-sqlite's asyncify build with `IDBBatchAtomicVFS` behind the five calls db.ts uses. A web-only step copies the old OPFS log once. Tabs tell each other about changes over a BroadcastChannel and take turns syncing through a Web Lock.

**Tech Stack:** Expo SDK 58 / Metro web, `@journeyapps/wa-sqlite` 2.0.11 (MIT), `fake-indexeddb` (tests), Node 24 (built-in Web Locks and BroadcastChannel), Jest with jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-17-web-log-indexeddb-design.md`

## Global Constraints

- iPhone and Android behavior unchanged: `log-engine.ts`, `old-web-log.ts` and `log-tabs.ts` are no-ops or thin pass-throughs to today's code.
- The old OPFS log is never deleted or edited, beyond what the old app's own migrations would do.
- Any failure ends on the existing StorageProblem screen, never an empty log.
- Pin `@journeyapps/wa-sqlite` to exactly `2.0.11`.
- Copy wording, verbatim:
  - Busy title: `ScubaGo has been updated`.
  - Busy message: `Close your other ScubaGo tabs so this one can bring your log across, then try again.`
  - Web failure message: `This browser didn’t let ScubaGo open your log here. Reload the page, or try another browser.` In development, the error detail is added in brackets, as now.
- Locks and channel names: `scubago.copy`, `scubago.db` (the old version's lock), `scubago.sync`, and the BroadcastChannel `scubago.log`.
- The old-lock wait is 8000 ms. The change debounce is 150 ms.
- Spike findings (binding):
  - In Node, load the wasm through `wasmBinary` (the build is web-only).
  - In the browser, `import wasmUrl from '…/wa-sqlite-async.wasm'` plus `locateFile: () => wasmUrl`.
  - One wa-sqlite connection must never run two calls at once. db.ts's `exclusive()` queue guarantees that between tasks, and calls inside a transaction run in order.

## Review Focus

1. An old-version tab still open during the switch, holding `scubago.db`: the new tab shows the busy screen after 8 s, not a broken or empty log. Test in Task 3.
2. Integers beyond 32 bits (ms timestamps, large counters) round-trip through the web engine as the same JS numbers. Test in Task 1.
3. A `withTransactionAsync` task that calls `runAsync` and `getAllAsync` inside it neither deadlocks nor commits early. Test in Task 1.
4. A copy that fails part-way leaves the new database with no copied rows and no "copied" mark, and the next run copies everything. Test in Task 3.
5. A tab restoring the same account on startup announces it, and no other tab reloads (no reload loop). Test in Task 4.

---

### Task 1: Web engine with expo-sqlite's five calls

**Files:**
- Create: `src/lib/log-database.ts` (the `LogDatabase` type, `SQLParam`, and `DatabaseBusyError`, moved out of db.ts)
- Create: `src/lib/log-engine.web.ts`
- Create: `src/test-support/web-log-engine.ts`
- Modify: `package.json` (pin the dependency; add `@journeyapps` to the jest `transformIgnorePatterns` allow-list)
- Test: `src/lib/__tests__/log-engine-web.test.ts`

**Interfaces:**
- Produces:
  - `interface LogDatabase { execAsync(sql): Promise<void>; runAsync(sql, ...params): Promise<{ changes: number; lastInsertRowId: number }>; getAllAsync<T>(sql, ...params): Promise<T[]>; getFirstAsync<T>(sql, ...params): Promise<T | null>; withTransactionAsync(task: () => Promise<void>): Promise<void> }`. Params are variadic or a single array, as in expo-sqlite.
  - `createLogDatabase(module: unknown, idbName: string, options?: { onWrite?: () => void }): Promise<LogDatabase>` in `log-engine.web.ts`.
  - `openLogDatabase(): Promise<LogDatabase>` in `log-engine.web.ts`: browser loading, idbName `scubago`, `onWrite` from Task 4 (a no-op until then).
  - `loadTestWasmModule(): Promise<unknown>` and `openTestWebLog(idbName?: string): Promise<LogDatabase>` in `web-log-engine.ts`. The compiled `WebAssembly.Module` is cached across calls through Emscripten's `instantiateWasm`. Each call gets its own instance, one per "tab".

- [ ] **Step 1: Write the failing tests** in `log-engine-web.test.ts` (importing `fake-indexeddb/auto`):
  - `binds like expo-sqlite`: `runAsync('INSERT … VALUES (?, ?, ?, ?)', 'a', undefined, true, 1734400000123)` stores `null`, `1` and `1734400000123`. `getFirstAsync` reads back `{ s: 'a', u: null, b: 1, big: 1734400000123 }`. Array-form params behave the same.
  - `reports changes`: an `UPDATE` matching 2 rows returns `{ changes: 2 }`. `getFirstAsync` with no row returns `null`. `getAllAsync` returns plain objects keyed by column.
  - `transactions commit and roll back`: a task that inserts, reads with `getAllAsync` and inserts again commits both rows. A task that inserts and then throws leaves no row, and rethrows.
  - `two tabs share one log`: two `openTestWebLog('shared')`, opened before any table exists, both run `CREATE TABLE IF NOT EXISTS`, then each makes 50 sequential `BEGIN IMMEDIATE` writes at the same time. Both, and a third tab opened afterwards, count 100. `PRAGMA integrity_check` returns `ok`.
  - `onWrite fires after a committed change, not on reads or rolled-back work`.
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/log-engine-web.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.**
  - Statements run through `sqlite3.statements`, `bind_collection` and `step`/`row`/`column_names`.
  - Bind `undefined` as `null`. Bind safe integers outside int32 as `BigInt`.
  - `withTransactionAsync` runs `BEGIN IMMEDIATE`, then the task, then `COMMIT`. On error it runs `ROLLBACK` and rethrows.
  - `onWrite` fires when `total_changes()` rose, after commit or after a non-transaction write.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5: Commit:** "Web log engine: SQLite in IndexedDB with expo-sqlite's five calls".

### Task 2: db.ts opens through the engine; the existing suites also run on the web engine

**Files:**
- Create: `src/lib/log-engine.ts` (native: `openLogDatabase = () => SQLite.openDatabaseAsync('scubago.db')`)
- Create: `src/test-support/web-log-engine-setup.ts`
- Modify: `src/lib/db.ts`:
  - `getDb()` opens with `openLogDatabase()`.
  - `openAndMigrate(d)` becomes `migrate(d: LogDatabase): Promise<void>`.
  - Types change from `SQLite.SQLiteDatabase` to `LogDatabase`.
  - Re-export `DatabaseBusyError`. Drop `claimDatabase` and `FILE_IN_USE`.
- Delete: `src/lib/db-lock.ts`, `src/lib/db-lock.web.ts`
- Modify: `package.json` jest config into two `projects` with the same preset, mapper and transforms:
  - `app`: everything, as now.
  - `web-log`: `testMatch` covering `sighting-store`, `dive-store`, `offline-sync`, `shared-device`, `large-log-sync`, `privacy-sync`, `dive-sync`, `badges-seen` and `demo-mode`, with `setupFilesAfterEnv: web-log-engine-setup.ts`.
- Modify: `src/test-support/node-sqlite.ts`: export `rawDbIt`, which is `it` normally and `it.skip` in the web-log project.
- Modify: the tests that touch `sqliteHooks.onOpen` or `.last` use `rawDbIt`: `dive-store` around lines 164 and 193, `offline-sync` around 429–493, `demo-mode` around 197.
- Modify: `src/lib/__tests__/storage-problem.test.ts`: drop the db-lock cases. Keep "Invalid VFS state is not busy".

**Interfaces:**
- Consumes: `LogDatabase` and `openTestWebLog` from Task 1.
- Produces: `migrate(d: LogDatabase): Promise<void>`, exported from db.ts for Task 3.

- [ ] **Step 1: Failing test first.** Add the `web-log` project and its setup:
  - The setup imports `fake-indexeddb/auto`, sets `globalThis.__SCUBAGO_WEB_LOG__ = true`, and calls `jest.mock('@/lib/log-engine', () => ({ openLogDatabase: () => require('@/test-support/web-log-engine').openTestWebLog() }))`.
  - Each open gets a fresh, unique IndexedDB name.
  - Run `npx jest --selectProjects web-log`. Expected: FAIL, `@/lib/log-engine` does not exist.
- [ ] **Step 2: Implement.** Create `log-engine.ts` and change `db.ts` and the tests as listed.
- [ ] **Step 3:** Run `npx jest --selectProjects web-log` and `npx jest --selectProjects app`. Expected: both PASS, with only the `rawDbIt` cases skipped in web-log. Then `npx tsc --noEmit`: 0 errors.
- [ ] **Step 4: Commit:** "db.ts opens through a per-platform engine; the log suites also run on the web engine".

### Task 3: Copy the old web log once

**Files:**
- Create: `src/lib/old-web-log.ts`: `copyOldWebLog` resolves immediately.
- Create: `src/lib/old-web-log.web.ts`
- Modify: `src/lib/db.ts`: `getDb()` runs `await copyOldWebLog(opened, migrate)` after `migrate(opened)` and before it keeps `db`.
- Test: `src/lib/__tests__/old-web-log.test.ts`

**Interfaces:**
- Produces: `copyOldWebLog(target: LogDatabase, migrate: (d: LogDatabase) => Promise<void>, deps?: CopyDeps): Promise<void>`.
  - `CopyDeps = { locks?: LockManager; hasOldStore: () => Promise<boolean>; openOld: () => Promise<LogDatabase>; waitMs: number }`.
  - The default deps: `navigator.locks`; OPFS `getDirectoryHandle('expo-sqlite')` exists and holds at least one file; ``import('expo-sqlite').then(s => s.openDatabaseAsync('scubago.db'))``; and `8000`.
- The mark is a `meta` row with key `old_web_log_copied`.

- [ ] **Step 1: Write the failing tests.** The old database is the node-sqlite mock, laid down at schema `user_version` 2 with two sightings and one user site.
  - `copies every row once`: the target's sightings and sites equal the old ones after migration. A second call changes nothing (row counts and `changes` stay the same).
  - `skips when there is no old log`: `hasOldStore` returns false. The mark is set and `openOld` is never called.
  - `never copies twice at once`: two calls at once give one `openOld` call.
  - `a failure part-way copies nothing`: `openOld` yields a database whose second table read throws. The target has 0 copied rows and no mark, and the error propagates. A rerun with a healthy old database copies everything.
  - `waits for an old-version tab, then gives up as busy`: hold `scubago.db` through `navigator.locks` and use `waitMs: 50`. It rejects with `DatabaseBusyError`, and nothing is marked.
  - `a file still in use reads as busy`: `openOld` throws `NoModificationAllowedError`, and it rejects with `DatabaseBusyError`.
- [ ] **Step 2:** Run `npx jest src/lib/__tests__/old-web-log.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement**, following the spec's six copy steps:
  - Columns are the intersection of the old and new `PRAGMA table_info`, for tables present in both.
  - Use `INSERT OR REPLACE`.
  - All tables and the mark go in one `withTransactionAsync`.
  - The old lock is held during the copy through `locks.request('scubago.db', { signal: AbortSignal.timeout(waitMs) }, …)`.
- [ ] **Step 4:** Run the same command, then both jest projects. Expected: PASS.
- [ ] **Step 5: Commit:** "Web: copy the old browser-file log into IndexedDB once, never touching the original".

### Task 4: Tabs stay in step

**Files:**
- Create: `src/lib/log-tabs.ts`: no-ops, and `oneTabAtATime` simply runs the task.
- Create: `src/lib/log-tabs.web.ts`
- Modify: `src/lib/log-engine.web.ts`: `openLogDatabase` passes `onWrite: announceLogChanged`.
- Modify: `src/lib/store.ts`:
  - After `init` succeeds: `onLogChanged(() => void reload())` and `onAccountChanged((id) => { if (id !== (get().user?.id ?? null)) reloadPage(); })`.
  - After `set({ user })` in `onSignedIn`, `signOutUser` and `deleteAccount`: `announceAccountChanged(get().user?.id ?? null)`.
  - Wrap the sync scheduler's task in `oneTabAtATime('scubago.sync', …, { busy: { ok: false } })`, so a turned-away tab retries later without showing a problem.
- Test: `src/lib/__tests__/log-tabs.test.ts`, `src/lib/__tests__/two-tabs-store.test.ts`

**Interfaces:**
- Produces, from `log-tabs(.web).ts`:
  - `announceLogChanged(): void`, debounced 150 ms.
  - `onLogChanged(cb: () => void): () => void`.
  - `announceAccountChanged(userId: string | null): void`.
  - `onAccountChanged(cb: (userId: string | null) => void): () => void`.
  - `oneTabAtATime<T>(name: string, task: () => Promise<T>, opts: { busy: T }): Promise<T>`, using `ifAvailable`. It runs `task` when there are no Web Locks.
  - `reloadPage(): void`, which is `window.location.reload()` on the web and a no-op natively.

- [ ] **Step 1: Write the failing tests.**
  - `log-tabs.test.ts`, with two isolated copies of `log-tabs.web`:
    - A's change reaches B once per burst, and never A itself.
    - An account message carries the id.
    - `oneTabAtATime`: while A runs, B gets `busy`, and after A finishes B runs.
  - `two-tabs-store.test.ts`, with two isolated stores on `openTestWebLog('two-tabs')` and `@/lib/log-tabs` mocked to the real web file:
    - A logs a dive and B's `dives` contains it within 1 s.
    - A signs out, and B (signed in) calls `reloadPage`.
    - B restoring the same user as A announces, and A does not call `reloadPage`.
- [ ] **Step 2:** Run both test files. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run both test files, then both jest projects. Expected: PASS.
- [ ] **Step 5: Commit:** "Web tabs stay in step: changes reload other tabs, account changes reload them, one tab syncs at a time".

### Task 5: The error screen's wording

**Files:**
- Modify: `src/components/storage-problem.tsx`: the busy title and message, and the web failure message, from Global Constraints.
- Modify: `src/components/__tests__/storage-problem-screen.test.js`: assert the new copy, not "Private Browsing".

- [ ] **Step 1:** Update the test's expected strings. Run it. Expected: FAIL.
- [ ] **Step 2:** Change the copy. Run it. Expected: PASS.
- [ ] **Step 3: Commit:** "Storage screen: update wording for the copy, plainer web failure".

### Task 6: Prove it in browsers, then review

- [ ] Full checks: `npx tsc --noEmit`, `npx eslint` on the changed files, and `npx jest` (both projects). All must pass.
- [ ] **Chrome**, local dev server on port 8093:
  1. Run `origin/main`'s web build on port 8093 and log one dive. That is an OPFS log on the same origin.
  2. Switch to this branch on the same port. The dive is there (it was copied).
  3. Open a second tab. Both work.
  4. Log a dive in one tab. The other tab shows it.
  5. Reload both. Nothing is lost.
- [ ] **Desktop Safari** (with the owner's permission): repeat step 3 and step 4, then try a Private window.
- [ ] **Page weight:** compare the `expo export --platform web` bundle and asset sizes against main.
- [ ] Fresh whole-branch review (most capable model), then a PR.
