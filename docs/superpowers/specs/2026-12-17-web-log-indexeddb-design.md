# The web log in IndexedDB: ScubaGo in as many tabs as you like

## Why

On scuba-go.com the log lives in the browser's Origin Private File System (OPFS), opened through expo-sqlite. Only one tab can hold that file, so a second tab is turned away ("ScubaGo is open in another tab"). That is what happens when a link from WhatsApp opens a new tab. Safari's Private Browsing gives no OPFS at all, so there the log can't open.

The owner wants ScubaGo to open in any number of tabs, and for it to work well without crashing. Few people have logged much on the web so far, so moving everyone's log across is acceptable, but nothing may be lost.

## Goals

- Any number of tabs, all working, all showing the same log.
- Works in Safari Private Browsing (the log lasts until the private tab closes).
- Every log already saved on the web (signed in or not) is copied across the first time the new version opens. The old copy is never deleted.
- Nothing crashes. Any failure lands on the existing "Your log couldn't be opened" screen with Try again, never an empty log.

## Non-goals

- The iPhone and Android apps: unchanged (expo-sqlite, as now).
- Faster sync and offline sync: unchanged.
- Keeping a half-typed form in sync across tabs.

## Approaches considered

1. **Tabs hand the log over** (one tab at a time, the tab you're using takes it). Rejected by the owner in favor of real multi-tab.
2. **Keep SQLite, store it in IndexedDB with wa-sqlite** (chosen). `@journeyapps/wa-sqlite` (MIT, maintained, used in production by PowerSync) ships `IDBBatchAtomicVFS`: SQLite pages in IndexedDB, multiple connections across tabs, coordinated by Web Locks, and it runs on the page itself (no worker). All of ScubaGo's SQL, migrations and tests stay. Cost: ~0.8 MB more to download (gzipped wasm).
3. **Drop SQLite on the web, write the log straight to IndexedDB.** Rewrites 33 database functions as a second implementation. Rejected: two code paths to keep in step.

## Design

**An engine per platform.** db.ts uses five calls: `execAsync`, `runAsync` (returning `changes`), `getAllAsync`, `getFirstAsync` and `withTransactionAsync`, with expo-sqlite's argument styles (variadic or array parameters). db.ts opens the database through `openLogDatabase()`:
- `log-engine.ts` (iPhone and Android): `SQLite.openDatabaseAsync('scubago.db')`, as today.
- `log-engine.web.ts`: wa-sqlite's asyncify build with `IDBBatchAtomicVFS`, behind a small object with those five calls and the same results. Transactions use `BEGIN IMMEDIATE`, so two tabs never deadlock on upgrading a read to a write. The wasm file is a bundled asset handed to the module through `locateFile`.

**Migrations unchanged.** `openAndMigrate` takes the opened database instead of opening it. `PRAGMA journal_mode = WAL` stays: in IndexedDB SQLite leaves the mode as it is.

**Copying the old web log (web only, once).** After the new database is migrated, and before anything reads it:
1. If its `meta` table says the copy is done, skip.
2. Take the Web Lock `scubago.copy`, so only one tab copies. Then check the flag again.
3. If OPFS has no `expo-sqlite` folder (a new visitor, or Private Browsing), mark the copy done and skip.
4. Otherwise wait, up to 8 seconds, for the old version's lock `scubago.db`. A tab still running the old version holds it, and holds the file. If the wait runs out, show the busy screen, reworded: "ScubaGo was updated. Close your other ScubaGo tabs so this one can bring your log across, then try again."
5. Open the old database with expo-sqlite (loaded only here), run the same `openAndMigrate` on it, then copy every table row for row (`INSERT OR REPLACE`). The copy and the "done" mark go in one transaction in the new database. A failure rolls everything back and shows "couldn't be opened"; Try again reloads and starts over.
6. Never delete or change anything in OPFS beyond what the old app's own migrations would do.

**The single-tab lock goes.** `db-lock.ts` and `db-lock.web.ts`, and the "open in another tab" case in `db.ts`, are removed. The busy screen is used only for step 4.

**Tabs stay in step** (web only), over a BroadcastChannel `scubago.log`:
- After a write that changed something, the engine posts `changed`, once per burst. Other tabs run the store's existing `reload()`, debounced. A half-typed form isn't touched.
- Sign-in, sign-out and account switches post `account`. Other tabs reload the page, so no tab keeps showing or syncing an account that has signed out elsewhere.
- Sync runs in one tab at a time (`navigator.locks.request('scubago.sync', { ifAvailable: true })`). A tab that finds it taken skips that round. The other tab's writes reach it as `changed`.

**The error screen on the web.** The Private Browsing wording from the hotfix goes, because Private Browsing works now. A web failure reads: "This browser didn't let ScubaGo open your log here. Reload the page, or try another browser." Try again still reloads.

## Constraints

- Expo SDK 58: check the v58 docs before relying on Metro asset or `import.meta` behavior.
- The wasm loads through Metro's `wasm` asset extension, which is already configured for expo-sqlite.
- Browsers without Web Locks or BroadcastChannel (only very old ones): the copy lock and sync lock fall back to running without the lock, and tabs simply don't refresh each other.

## Risks and how each is checked

| Risk | Check |
|-|-|
| The web engine behaves differently from expo-sqlite | Run db.ts's existing tests against the web engine too (Node with `fake-indexeddb`; Node 24 has Web Locks). |
| Two tabs writing at once corrupt or lose data | Test: two connections to the same IndexedDB database writing in parallel, and both see every row. |
| The copy loses or duplicates rows | Test: an old database at an older schema version is copied, and its rows match. A second run changes nothing. A failure part-way leaves the new database empty. |
| Metro can't bundle the engine (`import.meta.url`) | Bundle the web build early (spike), and fix it before building the rest. |
| Safari (iPhone) quirks | Run the web build in desktop Safari, including a Private window and two tabs. Then the owner checks on an iPhone. |
| Page weight | Measure the production bundle before and after. |

## Left to the builder

File names, the debounce time, and how tests share the Node IndexedDB stand-in.
