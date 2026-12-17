# ScubaGo in many tabs: the tab you're using takes the log

## Why

On scuba-go.com the log can only be open in one tab. A link from WhatsApp or anywhere else opens a new tab, and today that tab is turned away ("ScubaGo is open in another tab") until the old one is closed. The owner wants ScubaGo to open in as many tabs as people like.

## What a diver sees

- Opening ScubaGo in a new tab just works. The new tab takes the log.
- The tab that had it steps aside and shows **ScubaGo is open in another tab** ("You opened ScubaGo in another tab, so this one stepped aside to keep your log safe."), with a **Use here** button.
- **Use here** takes the log back the same way, and the other tab steps aside.
- If the other tab can't let go within a few seconds (for example a tab iPhone Safari has frozen in the background), the new tab shows today's message: close the other tab, then Try again.

## Approaches

1. **The tab you're using takes the log** (chosen): the storage stays as it is, so no saved log has to move. The browser still allows only one tab to hold the file at a time; tabs hand it over instead of refusing.
2. **Storage that many tabs can share** (IndexedDB instead of the Origin Private File System): every tab works at once, and Private Browsing works too. But it rewrites how the website stores the log and means moving every web user's saved log. Too much risk for now.
3. **Keep one tab only**: what the site does today.

## How it works

- Two Web Locks:
  - `scubago.db` says which tab is meant to have the log. A fresh page load takes it with `steal: true`.
  - `scubago.db.file` is held from just before the database opens until the page unloads.
- When a tab's `scubago.db` lock is stolen, that tab notes in `sessionStorage` that it stepped aside, then reloads. Reloading is the only way to make expo-sqlite's worker let go of the file: it has no close or terminate for its file handles.
- After that reload the tab sees the note, does not touch the database, and shows the "stepped aside" screen. **Use here** clears the note and reloads, which takes the log back.
- The new tab waits for `scubago.db.file` before opening the database. It must not try earlier: a failed open breaks expo-sqlite's worker for the rest of the page ("Invalid VFS state"). If the wait runs past about 5 seconds, it shows today's busy screen.
- Browsers without Web Locks open the database as they do today.
- The iPhone and Android apps are unchanged (`db-lock.ts` always says yes).

## Trade-offs

- A dive half-typed and not yet saved in the tab that steps aside is lost when that tab reloads. Saved dives are never touched. Drafts live only in memory today; keeping them is out of scope.
- Whether iPhone Safari lets a frozen background tab give up the file is unknown until it's tried on a real iPhone. If it doesn't, the WhatsApp-link case on iPhone still ends on the busy screen, no worse than today.

## Checks

- Unit tests with a stand-in for Web Locks: a new tab steals and waits for the file; the old tab steps aside; the wait times out to the busy screen; Use here; browsers without locks.
- Two Chrome tabs on a local dev server: B takes over, A shows the stepped-aside screen, Use here hands it back. Nothing is lost either way.
