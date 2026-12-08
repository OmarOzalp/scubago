# ScubaGo 🤿

A map of the world's dive sites and the marine life seen at them. Log what you saw,
grow your species collection, and find out where to go to see a whale shark.

Built with Expo (React Native + TypeScript). Design spec:
[docs/superpowers/specs/2026-08-24-scubago-design.md](docs/superpowers/specs/2026-08-24-scubago-design.md).

## Run it

This is Expo SDK 58 (React Native 0.88, React 19.3), so it needs the SDK 58 version of Expo Go and
Node 22.13 or newer. On iOS you must be signed in to the same Expo account in the terminal
(`npx expo login`, which now opens the browser) and in the Expo Go app.

```bash
npm install
npx expo start        # then scan the QR code with Expo Go
npx expo run:ios      # or a local native build (needs Xcode)
```

To put the app on real iPhones (EAS builds, TestFlight) and check the Supabase project, see
**[docs/ios-distribution.md](docs/ios-distribution.md)**. The plan for dive sites, external
sightings, verification and offline logging is in **[docs/roadmap/](docs/roadmap/README.md)**.

Without a backend the app runs fully local: dive sites and species are bundled, and your sightings
live in SQLite on the device. So the map isn't empty, it also shows example community sightings,
each labeled "Example". Builds connected to Supabase never show them.

### Backend (optional)

Without a `.env` file the app runs fully local, exactly as above — no auth, no sync.
To turn on the real backend:

```bash
cp .env.example .env
# fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
# from your Supabase dashboard → Project Settings → API Keys (the publishable key, sb_publishable_…)

npx supabase link --project-ref <ref>
npx supabase db push          # apply supabase/migrations/ (never `db reset --linked`: it wipes the database)

SUPABASE_URL=... SUPABASE_SECRET_KEY=... npm run seed:supabase
                               # seeds the species + dive-site catalog. The secret key bypasses row-level
                               # security: never in the app. Or put those two lines in .env.seed.local
                               # (gitignored, never read by Expo), run npm run seed:supabase, then delete it.

npm run check:env              # nothing secret in anything the app compiles in (EAS runs it on every build)
npm run check:supabase         # the live project, checked from outside with the publishable key
npm run check:buddy            # "Ask a buddy" end to end, with two test accounts (after migration 0006)
```

Then run `supabase/checks/audit.sql`, `supabase/checks/rls-isolation.sql`,
`supabase/checks/verification-check.sql`, `supabase/checks/unlisted-check.sql`,
`supabase/checks/privacy-check.sql` and `supabase/checks/dive-log-check.sql` in the SQL editor (see
[docs/ios-distribution.md](docs/ios-distribution.md#6-supabase-after-a-reset)).

Auth is email + password. Every link Supabase emails (a new account's confirmation, a password
reset) comes back to the app's own address: on the web the page's own origin plus `/auth`
(so https://scuba-go.com and each Vercel preview get their own links), in a build `scubago://auth`.
Supabase only sends people to addresses it allows. In the dashboard:

- **Authentication → URL Configuration → Site URL**: `https://scuba-go.com` (the fallback for
  any email that names no address).
- **Authentication → URL Configuration → Redirect URLs**: `https://scuba-go.com/**`,
  `https://www.scuba-go.com/**` (if that name serves the site), the Vercel previews
  (`https://*-<your-vercel-team-slug>.vercel.app/**`), and `scubago://**` and `exp://**` for the apps.
- **Authentication → Providers → Email → "Confirm email"**: either way works. Off, "Create account"
  signs the diver straight in. On, the app says "Check your email", can send the link again, and the
  link signs them in wherever it is opened. For a public site, turn it on only with a custom SMTP
  sender (**Authentication → Emails → SMTP Settings**): Supabase's built-in sender delivers only to
  members of your Supabase team, a few emails an hour, so strangers would never get their link (or
  their password reset).

Do this in the dashboard, not with `npx supabase config push` — `supabase/config.toml`
is the unmodified local-dev CLI default (`site_url = "http://127.0.0.1:3000"`, a
`[auth.rate_limit] email_sent = 2`, etc.), and pushing it would overwrite the live
project's settings with those dev defaults.

## What's in the slice

- **Reef Journal look** — warm paper and navy ink with reef colours (lagoon, coral, sun), a
  "night dive" dark scheme, Fraunces / Figtree / Courier Prime type, Phosphor duotone icons and a
  watercolour field-guide drawing for every species; calm motion that stops under Reduce Motion
  ([docs/design.md](docs/design.md)).
- **Five tabs** — Home, Explore, a raised coral **Log dive** button, Logbook and Field guide: one
  tab bar drawn by the app on iOS, Android and the web.
- **Home tab** — a stylized 3D sanctuary, the diver's archipelago
  ([docs/archipelago.md](docs/archipelago.md)): every species lives in one of seven areas
  (Coral Reef, Open Ocean, Kelp Forest, Mangroves & Seagrass, Volcanic Pinnacle, Black Sand
  Bay, Shipwreck), each found with its first logged species. Its island, the Coral Reef, sits
  in caustic-lit water, seen from an oblique orthographic camera; the Kelp Forest's rocky island,
  ringed with swaying giant kelp, the Volcanic Pinnacle's steaming lava cone in clear cobalt
  water, and the Mangroves & Seagrass's low cay of mangroves on prop roots, ringed with seagrass
  meadows, rise with their first species, and the area pills switch between them
  ([docs/kelp-forest.md](docs/kelp-forest.md), [docs/volcanic-pinnacle.md](docs/volcanic-pinnacle.md),
  [docs/mangroves.md](docs/mangroves.md)). Full screen, every island lies in
  one ocean to sail between ([docs/island-explorer.md](docs/island-explorer.md#one-ocean)). Discovered
  sharks, rays, fish, the ocean sunfish and the green sea turtle swim around it as
  rigged, animated models, passing one another in lanes and keeping their own
  species' distance from the island; octopuses, cuttlefish and morays live on the reef
  itself (walking the shelf by a rock, hovering over the reef edge, resting in a den).
  Tiger, whale and great white sharks, the reef manta, the ocean sunfish, the green sea
  turtle, the day octopus, the giant cuttlefish and the giant moray have their own models
  and species-specific motion; other species use CC0 Quaternius family
  representatives. Unique
  species unlock six growth stages; home name and habitat are saved on this device per
  account. Only your own discoveries swim there: a new island's ocean is empty until you
  log your first sighting. Animation pauses
  when the tab is unfocused, the app is backgrounded, reduced motion is on, or you tap
  Pause. If 3D rendering is unavailable the illustrated SVG island takes over.
- **First launch** — one short intro card ("Log what you see", and that it works without a signal), once per install; the first-run Home asks for one dive and teaches the rest.
- **Explore tab** — ~65 famous dive sites worldwide; search "where can I see a…" to
  highlight sites where a species has been spotted; tap a pin for the site card;
  "Add a site" (or long-press the map) to add a missing one; a List view for screen readers.
- **Logbook tab** — your dive log as a book you swipe through: it opens at the newest page (one
  dive per page, as on paper), swipe right for older pages and the cover, and **Contents** lists
  every page. The cover holds your lifetime totals, **Badges & collections** and the account
  button; signed out, a card there says how much of the log lives only on this phone and offers
  to back it up.
- **Field guide tab** — all 120 curated species by group, with rarity tiers (common →
  legendary): painted in watercolour once you've seen them, a pencil sketch until then.
- **Log flow** — site → species → the page for a whole dive at once: tick every species you saw
  (what's often seen at that site comes first, and none is fine), then the dive number, date,
  time in, bottom time and depth, with conditions, gas and gear, buddy, dive centre and a rating
  under "More details"; save once. Search
  forgives accents, spelling variants, other names and typos (`src/lib/text-search.ts`). Animals
  outside the catalogue can be logged as "Something else" in your own words (migration 0007);
  they don't count towards the collection. A summary follows every save: the entry's stamp ("No. 49"),
  a bookplate on milestone dives, or for a new species a field-guide card that turns over and is
  stamped "First record".
- **Dive log** — every dive is a numbered page you can turn through: the measurements, notes, the
  animals seen, a buddy's signature (signed on your phone, or from theirs with a code) and a
  dive-centre stamp drawn from the name you wrote, marked "not verified". Earlier sightings become
  pages, one per site and day. Pages sync and restore like sightings (migration 0009,
  [docs/dive-log.md](docs/dive-log.md)).
- **Discovery moments** — a new species swims into your island with a small "New" tag, and a
  level-up gets a banner as the island grows (islets rise from the water)
  ([docs/discovery-moments.md](docs/discovery-moments.md)).
- **Sighting pages** — tap a sighting for its details, verification status and provenance;
  your own can be edited (through the same log flow) or deleted, offline too.
- **Privacy** — "Who can see this" on the log screen: each sighting is shared with everyone or kept
  to yourself, and a shared one can keep its notes and photo private (migration 0008). Private
  notes and photos never go to the public row or photo bucket; private sightings say "Only you" in
  the logbook ([docs/sighting-sync.md](docs/sighting-sync.md#who-can-see-it)).
- **Ask a buddy** — send a buddy a code; signed in, they see the sighting and confirm it, and it
  reads **Buddy verified**. The server checks everything (migration 0006,
  [docs/buddy-verification.md](docs/buddy-verification.md)).
- **Offline-first writes** — sightings, edits and deletions save to SQLite immediately and wait
  in an outbox that syncs with retries once a backend is configured
  ([docs/sighting-sync.md](docs/sighting-sync.md)).
- **Accounts** — email + password, with "Sign in" and "Create account" kept apart so a typo
  can't start a new account; new passwords are typed twice. "Forgot your password?" emails a
  link that opens the app to choose a new one (redirect URLs: see
  [docs/ios-distribution.md](docs/ios-distribution.md#6-supabase-after-a-reset)). Account →
  Delete account removes the account, its sightings and photos, private ones included (migration 0004).
- **Accessibility** — screen-reader labels, roles and headings, announced errors, text that
  scales, 4.5:1 contrast and 44pt targets; conventions in
  [docs/accessibility.md](docs/accessibility.md).
- **Cloud sync** — your sightings push to Supabase and restore on a fresh install;
  photos upload to Supabase Storage; writes stay offline-first and drain the outbox
  once you're back online.
- **Community sightings** — other divers' public sightings pull into the map and site cards
  alongside your own.

## Project layout

```
src/app/            expo-router screens ((tabs)/index = Home, (tabs)/map = Explore,
                    (tabs)/logbook = Logbook, (tabs)/field-guide = Field guide,
                    log/new, site/[id], species/[id], add-site)
src/components/     shared UI (species art, map w/ web fallback, …); journal/ holds the
                    Reef Journal pieces (tab bar, paper, stamp, wash, ledger, …)
src/lib/            domain logic: db (SQLite), store (zustand), dex, demo data, sync
src/data/           curated seed data: species, sites, fetched photo map
scripts/            fetch-species-photos.ts (iNaturalist photos under CC0 / CC BY)
supabase/           SQL migrations for the optional Supabase backend (RLS, PostGIS)
```

## Tests

```bash
npm test        # jest: dex derivation, demo generation, sync outbox, seed integrity
npx tsc --noEmit
```

## Species photos

Reference photos are hot-linked from iNaturalist, only under licences that allow any use
with credit (CC0 or CC BY, else CC BY-SA): the taxon's own curated photo where one is,
else a well-liked research-grade observation of a live, wild animal. Each species' credit,
licence and photo page are stored in `src/data/species-photos.json` and shown in the app;
a few are chosen by hand (`OVERRIDES` in the script). Regenerate after adding species:

```bash
npx tsx scripts/fetch-species-photos.ts
```

## Next steps

The staged plan is in [docs/roadmap/](docs/roadmap/README.md):
- a bigger, properly sourced dive-site database;
- reports from dive operators and marine organizations, labeled by where they came from;
- community sightings verified by a photo (a buddy's confirmation is in: "Ask a buddy");
- importing dives from dive computers and other logbooks (the dive log itself is in:
  [docs/dive-log.md](docs/dive-log.md)).

From the original spec, still open: seasonality and downloadable offline map regions. Password
reset works; for it to reach people outside your Supabase team, set up a custom SMTP provider.

### My Home development

The 3D scene uses `expo-gl` + `@react-three/fiber` + `three`, with the SVG island as
fallback; rebuild an existing native dev client with `npx expo run:ios` or
`npx expo run:android` after installing dependencies (expo-gl and expo-asset are
native modules). Models live in `assets/models/marine` (see its LICENSE.md). Regenerate
the family representatives from the Blender sources with `scripts/art/prepare-marine.py`
and the species models with `npm run build:species` (no Blender needed); the species
swim procedurally from `src/lib/marine-rigs.ts`, and `npm run verify:marine` checks every
rig. Up to eight animals swim at once; beyond the eight species models (great hammerheads swim as
the scalloped hammerhead and spinner dolphins as the bottlenose), only shark, ray and
fish categories have family rigs today. How the animals find their way around each other and
the island is described, with a tuning guide, in `docs/marine-navigation.md` (set
`EXPO_PUBLIC_MARINE_DEBUG=1` for an overlay of clearances and steering, or
`EXPO_PUBLIC_ISLAND_SHOWCASE=1` to preview all eight species models together).
Dolphins swim in pods of two or three, and now and then one leaps clear of the water; a
scalloped hammerhead sometimes has company, and a few schooling fish come as small shoals. Each
still counts, and opens, as one species. The ocean widens and the camera pulls back as the island
levels up. All of this is in `docs/marine-navigation.md` too (set `EXPO_PUBLIC_DOLPHIN_LEAPS=1` to
see leaps without waiting). A school of tuna swims with them and reacts to the sharks; a great
white occasionally charges through it. The school stands for the tuna in your collection (a logged tuna is never
drawn as a second, generic fish), and tapping it opens the tuna's species page. The school, the
hunt, the tap target and how to tune them are in `docs/tuna-school.md`.
The surrounding ocean is described, with a tuning guide, in `docs/ocean.md`. On the iOS
simulator and Android emulators the scene renders at a lighter "lite" quality with paced frames,
because their GL runs in software (see `docs/island-performance.md`).
For local browser preview, run `npm run web`. Metro includes SQLite WASM support.
To keep ScubaGo on your phone for free without a dev server, deploy the web build
(`npm run build:web`) to Netlify and add it to your home screen. See
`docs/ios-distribution.md`, section 8. The app uses only expo-sqlite's async API,
so the host needs no cross-origin isolation headers.
