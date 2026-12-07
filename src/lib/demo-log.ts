/**
 * The demo log: a sample diver's year of diving, for a first-time visitor to look around the app
 * with ("Explore a demo log" on Home's empty state, src/lib/demo-mode.ts).
 *
 * Not to be confused with src/lib/demo.ts, which makes example *community* sightings (`isDemo`
 * rows from other made-up divers) so a build without a server still has a map to show. The demo log
 * is one diver's own log: pages and the sightings on them, owned by DEMO_DIVER_ID. It is never
 * written to the database and never synced: the store holds it in memory while the demo is on.
 *
 * Every dive is at a real dive site from the catalogue, and every animal is one that site lists as
 * notable (src/data/sites.ts), so the islands, badges and sets it raises are the ones a diver who
 * made those trips could have. The dates count back from `today`, so the log always reads as the
 * past year; for a given day it is always the same log.
 */
import { shiftIsoDate } from '@/lib/sighting-edit';
import type { Dive, DiveFields, DiveSignature, Sighting } from '@/lib/types';

/** Who owns the demo log's rows. Never a real account id (those are UUIDs) nor the device's 'local'. */
export const DEMO_DIVER_ID = 'demo-log-diver';
/** The demo diver's name, wherever a name is shown. */
export const DEMO_DIVER_NAME = 'Demo diver';
const DEMO_USERNAME = 'demo-diver';
/** Every row id in the demo log starts with this. */
export const DEMO_ID_PREFIX = 'demo-log-';

/** Dives the demo diver logged before ScubaGo: their pages start at No. 37, and No. 50 is a milestone. */
export const DEMO_DIVES_BEFORE = 36;

type Plan = {
  /** Days before today. */
  daysAgo: number;
  siteId: string;
  species: string[];
  fields?: Partial<DiveFields>;
};

/** A signature drawn in the 300 x 100 box: a loose "Demo" scrawl. */
const DEMO_SIGNATURE_PATH =
  'M20,70L28,30L44,32L52,48L46,66L22,72M70,40L66,66L84,68M66,52L80,52M68,40L86,40M100,70L104,38L116,58L128,38L132,70M150,48L146,64L158,72L170,64L172,48L160,40L150,48';

const TRIPS: Plan[] = [
  // The Red Sea, about eleven months ago: reef, wreck and the blue.
  { daysAgo: 332, siteId: 'shark-yolanda', species: ['grey-reef-shark', 'napoleon-wrasse', 'emperor-angelfish', 'moorish-idol', 'sea-goldie', 'masked-butterflyfish', 'bluestreak-cleaner-wrasse'],
    fields: { timeIn: '08:40', bottomTimeMin: 52, maxDepthM: 24, waterTempC: 26, visibilityM: 25, current: 'moderate', entry: 'boat', kinds: ['reef', 'drift'], rating: 5 } },
  { daysAgo: 331, siteId: 'ss-thistlegorm', species: ['circular-batfish', 'great-barracuda', 'lionfish', 'crocodilefish', 'giant-moray'],
    fields: { timeIn: '07:15', bottomTimeMin: 45, maxDepthM: 29, waterTempC: 25, visibilityM: 18, current: 'strong', entry: 'boat', kinds: ['wreck'], gas: 'nitrox', o2Percent: 32, rating: 5 } },
  { daysAgo: 329, siteId: 'blue-hole-dahab', species: ['trumpetfish', 'green-turtle', 'sea-goldie', 'lionfish'],
    fields: { timeIn: '10:05', bottomTimeMin: 48, maxDepthM: 26, waterTempC: 25, visibilityM: 30, entry: 'shore', kinds: ['wall'], rating: 4 } },
  { daysAgo: 327, siteId: 'elphinstone', species: ['oceanic-whitetip', 'longnose-hawkfish', 'napoleon-wrasse'],
    fields: { timeIn: '06:50', bottomTimeMin: 50, maxDepthM: 28, waterTempC: 27, visibilityM: 30, current: 'moderate', entry: 'boat', kinds: ['reef', 'wall'], rating: 5 } },
  // Indonesia, about seven months ago: Komodo, Bali and the muck of Lembeh.
  { daysAgo: 214, siteId: 'manta-alley', species: ['reef-manta', 'marbled-ray', 'whitetip-reef-shark'],
    fields: { timeIn: '09:20', bottomTimeMin: 55, maxDepthM: 18, waterTempC: 24, visibilityM: 12, current: 'moderate', entry: 'liveaboard', kinds: ['reef'], rating: 5 } },
  { daysAgo: 213, siteId: 'batu-bolong', species: ['blue-tang', 'giant-trevally', 'green-turtle'],
    fields: { timeIn: '11:30', bottomTimeMin: 50, maxDepthM: 22, waterTempC: 27, visibilityM: 20, current: 'strong', entry: 'liveaboard', kinds: ['reef', 'drift'], rating: 4 } },
  { daysAgo: 208, siteId: 'hairball', species: ['mimic-octopus', 'coconut-octopus', 'flamboyant-cuttlefish', 'harlequin-shrimp', 'hairy-squat-lobster'],
    fields: { timeIn: '14:10', bottomTimeMin: 68, maxDepthM: 16, waterTempC: 28, visibilityM: 8, entry: 'boat', kinds: ['muck'], rating: 5 } },
  { daysAgo: 207, siteId: 'nudi-falls', species: ['anna-chromodoris', 'pikachu-nudibranch', 'spanish-dancer', 'ornate-ghost-pipefish'],
    fields: { timeIn: '18:20', bottomTimeMin: 60, maxDepthM: 14, waterTempC: 28, visibilityM: 10, entry: 'boat', kinds: ['muck', 'night'], rating: 4 } },
  { daysAgo: 204, siteId: 'liberty-wreck', species: ['bumphead-parrotfish', 'garden-eel', 'pygmy-seahorse', 'pygmy-sweeper'],
    fields: { timeIn: '07:00', bottomTimeMin: 58, maxDepthM: 21, waterTempC: 28, visibilityM: 15, entry: 'shore', kinds: ['wreck'], rating: 4 } },
  // California, about four months ago: the kelp.
  { daysAgo: 121, siteId: 'point-lobos', species: ['sea-otter', 'harbor-seal', 'lingcod', 'wolf-eel'],
    fields: { timeIn: '09:45', bottomTimeMin: 42, maxDepthM: 15, waterTempC: 12, visibilityM: 9, entry: 'shore', kinds: ['reef'], suit: 'dry', rating: 4 } },
  { daysAgo: 119, siteId: 'casino-point', species: ['garibaldi', 'giant-sea-bass', 'bat-ray'],
    fields: { timeIn: '10:30', bottomTimeMin: 46, maxDepthM: 18, waterTempC: 17, visibilityM: 14, entry: 'shore', kinds: ['reef'], suit: 'wet7', rating: 5 } },
  // The Galápagos, about two months ago: the volcanic islands and the open ocean.
  { daysAgo: 62, siteId: 'wolf-island', species: ['scalloped-hammerhead', 'galapagos-shark', 'california-sea-lion', 'marine-iguana'],
    fields: { timeIn: '07:30', bottomTimeMin: 44, maxDepthM: 25, waterTempC: 22, visibilityM: 15, current: 'strong', entry: 'liveaboard', kinds: ['drift'], rating: 5 } },
  { daysAgo: 61, siteId: 'darwins-arch', species: ['whale-shark', 'silky-shark', 'spotted-eagle-ray', 'bottlenose-dolphin', 'yellowfin-tuna'],
    fields: { timeIn: '08:10', bottomTimeMin: 46, maxDepthM: 24, waterTempC: 23, visibilityM: 18, current: 'strong', entry: 'liveaboard', kinds: ['drift'], rating: 5 } },
  { daysAgo: 60, siteId: 'wolf-island', species: ['marbled-ray', 'green-turtle'],
    fields: { timeIn: '11:00', bottomTimeMin: 40, maxDepthM: 22, waterTempC: 22, visibilityM: 15, current: 'moderate', entry: 'liveaboard', kinds: ['reef'], rating: 4 } },
  // The Bahamas, two weeks ago: sharks over the sand flats.
  { daysAgo: 15, siteId: 'tiger-beach', species: ['tiger-shark', 'lemon-shark', 'nurse-shark', 'southern-stingray'],
    fields: { timeIn: '09:00', bottomTimeMin: 55, maxDepthM: 8, waterTempC: 26, visibilityM: 25, entry: 'boat', kinds: ['reef'], rating: 5 } },
  { daysAgo: 13, siteId: 'bimini', species: ['great-hammerhead', 'bull-shark'],
    fields: { timeIn: '15:30', bottomTimeMin: 50, maxDepthM: 10, waterTempC: 26, visibilityM: 20, entry: 'boat', kinds: ['reef'], rating: 5 } },
];

const pad2 = (n: number) => String(n).padStart(2, '0');

export interface DemoLog {
  dives: Dive[];
  sightings: Sighting[];
  divesBefore: number;
}

/**
 * The demo diver's log as of `today` (yyyy-mm-dd, the viewer's local date). Pure and deterministic:
 * the same day gives the same log.
 */
export function buildDemoLog(today: string): DemoLog {
  const dives: Dive[] = [];
  const sightings: Sighting[] = [];
  TRIPS.forEach((plan, index) => {
    const n = index + 1;
    const divedOn = shiftIsoDate(today, -plan.daysAgo);
    const createdAt = `${divedOn}T${plan.fields?.timeIn ?? '09:00'}:00.000Z`;
    const id = `${DEMO_ID_PREFIX}dive-${pad2(n)}`;
    // The first dive of the year carries a buddy's signature and the shop's stamp.
    const signature: DiveSignature | undefined = n === 1
      ? { name: 'Demo buddy', svg: DEMO_SIGNATURE_PATH, at: createdAt, role: 'buddy' }
      : undefined;
    dives.push({
      number: DEMO_DIVES_BEFORE + n,
      siteId: plan.siteId,
      divedOn,
      gas: 'air',
      tankL: 12,
      tankMaterial: 'aluminium',
      pressureStartBar: 200,
      pressureEndBar: 60 + ((n * 7) % 30),
      weightKg: 6,
      suit: 'wet5',
      ...plan.fields,
      ...(n === 1 ? { buddyName: 'Demo buddy', centreName: 'Demo Dive Centre', signature } : {}),
      notes: n === 1 ? 'A sample page from the demo log.' : undefined,
      id,
      userId: DEMO_DIVER_ID,
      synced: false,
      createdAt,
    });
    plan.species.forEach((speciesId, i) => {
      sightings.push({
        id: `${DEMO_ID_PREFIX}s-${pad2(n)}-${pad2(i + 1)}`,
        userId: DEMO_DIVER_ID,
        username: DEMO_USERNAME,
        speciesId,
        siteId: plan.siteId,
        sightedOn: divedOn,
        diveId: id,
        // isDemo marks *community* example rows (demo.ts), which collections leave out: these are the demo diver's own.
        isDemo: false,
        synced: false,
        createdAt: new Date(Date.parse(createdAt) + (i + 1) * 60_000).toISOString(),
      });
    });
  });
  return { dives, sightings, divesBefore: DEMO_DIVES_BEFORE };
}

/** Whether a row (a dive or a sighting) belongs to the demo log. */
export const isDemoLogRow = (row: { id: string; userId: string }) => row.userId === DEMO_DIVER_ID || row.id.startsWith(DEMO_ID_PREFIX);
