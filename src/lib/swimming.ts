import { GROUP_SIZES } from '@/lib/marine-groups';
import { isVivid } from '@/lib/marine-vividness';
import { isReefModel } from '@/lib/reef-life';
import { variation } from '@/lib/steering';
import { TUNA_SCHOOL } from '@/lib/tuna-school';
import type { Category, DexEntry, Species } from '@/lib/types';

export type SpeciesMarineModel = 'whale-shark' | 'tiger-shark' | 'great-white-shark' | 'scalloped-hammerhead' | 'reef-manta' | 'mola-mola' | 'green-turtle' | 'bottlenose-dolphin'
  | 'day-octopus' | 'giant-cuttlefish' | 'giant-moray'
  | 'giant-pacific-octopus' | 'blue-ringed-octopus' | 'mimic-octopus' | 'coconut-octopus' | 'broadclub-cuttlefish' | 'flamboyant-cuttlefish' | 'bigfin-reef-squid' | 'bobtail-squid' | 'chambered-nautilus'
  | 'great-barracuda' | 'sailfish' | 'california-sea-lion' | 'spotted-eagle-ray' | 'golden-jellyfish' | 'clownfish'
  | 'humpback-whale' | 'sperm-whale' | 'oceanic-whitetip' | 'leatherback-turtle' | 'oceanic-manta'
  | 'harbor-seal' | 'sea-otter' | 'garibaldi' | 'leafy-seadragon' | 'orca'
  | 'marine-iguana' | 'galapagos-shark' | 'thresher-shark' | 'giant-trevally' | 'king-angelfish'
  | 'dugong' | 'sawfish' | 'lemon-shark' | 'southern-stingray' | 'tarpon'
  | 'grey-reef-shark' | 'blacktip-reef-shark' | 'whitetip-reef-shark' | 'hawksbill-turtle' | 'napoleon-wrasse' | 'bumphead-parrotfish'
  | 'sand-tiger-shark' | 'loggerhead-turtle' | 'goliath-grouper' | 'lionfish'
  | 'bull-shark' | 'bull-ray' | 'cownose-ray'
  | 'nurse-shark' | 'zebra-shark' | 'tasselled-wobbegong'
  | 'blue-shark' | 'common-minke-whale' | 'short-finned-pilot-whale' | 'west-indian-manatee' | 'common-dolphin' | 'basking-shark' | 'spinner-dolphin' | 'great-hammerhead' | 'shortfin-mako' | 'silvertip-shark' | 'olive-ridley-turtle' | 'weedy-seadragon' | 'giant-sea-bass' | 'bat-ray' | 'silky-shark' | 'angelshark' | 'queen-angelfish' | 'emperor-angelfish' | 'moorish-idol' | 'french-angelfish' | 'blue-tang' | 'bluespotted-ribbontail-ray' | 'yellow-boxfish' | 'clown-triggerfish' | 'porcupinefish' | 'stoplight-parrotfish' | 'oriental-sweetlips' | 'star-puffer' | 'queen-triggerfish' | 'masked-butterflyfish' | 'sea-goldie' | 'yellowhead-jawfish' | 'mandarinfish' | 'stonefish' | 'leaf-scorpionfish' | 'giant-frogfish' | 'crocodilefish' | 'flying-gurnard' | 'munks-devil-ray' | 'marbled-ray' | 'giant-guitarfish' | 'marbled-electric-ray' | 'lingcod' | 'pygmy-sweeper' | 'longnose-hawkfish' | 'trumpetfish' | 'titan-triggerfish' | 'picasso-triggerfish' | 'raccoon-butterflyfish' | 'bluestreak-cleaner-wrasse'
  | 'yellowfin-tuna' | 'dogtooth-tuna' | 'ribbon-eel' | 'garden-eel' | 'common-seahorse'
  | 'epaulette-shark' | 'brownbanded-bamboo-shark' | 'bowmouth-guitarfish' | 'giant-grouper' | 'potato-cod' | 'chevron-barracuda' | 'circular-batfish' | 'green-moray' | 'wolf-eel' | 'banded-sea-krait';
export type MarineModel = 'shark' | 'manta' | 'reef-fish' | SpeciesMarineModel;
const SPECIES_MODELS: readonly string[] = ['whale-shark', 'tiger-shark', 'great-white-shark', 'scalloped-hammerhead', 'reef-manta', 'mola-mola', 'green-turtle', 'bottlenose-dolphin',
  'day-octopus', 'giant-cuttlefish', 'giant-moray',
  'giant-pacific-octopus', 'blue-ringed-octopus', 'mimic-octopus', 'coconut-octopus', 'broadclub-cuttlefish', 'flamboyant-cuttlefish', 'bigfin-reef-squid', 'bobtail-squid', 'chambered-nautilus',
  'great-barracuda', 'sailfish', 'california-sea-lion', 'spotted-eagle-ray', 'golden-jellyfish', 'clownfish',
  'humpback-whale', 'sperm-whale', 'oceanic-whitetip', 'leatherback-turtle', 'oceanic-manta',
  'harbor-seal', 'sea-otter', 'garibaldi', 'leafy-seadragon', 'orca',
  'marine-iguana', 'galapagos-shark', 'thresher-shark', 'giant-trevally', 'king-angelfish',
  'dugong', 'sawfish', 'lemon-shark', 'southern-stingray', 'tarpon',
  'grey-reef-shark', 'blacktip-reef-shark', 'whitetip-reef-shark', 'hawksbill-turtle', 'napoleon-wrasse', 'bumphead-parrotfish',
  'sand-tiger-shark', 'loggerhead-turtle', 'goliath-grouper', 'lionfish',
  'bull-shark', 'bull-ray', 'cownose-ray',
  'nurse-shark', 'zebra-shark', 'tasselled-wobbegong',
  'blue-shark', 'common-minke-whale', 'short-finned-pilot-whale', 'west-indian-manatee', 'common-dolphin', 'basking-shark', 'spinner-dolphin', 'great-hammerhead', 'shortfin-mako', 'silvertip-shark', 'olive-ridley-turtle', 'weedy-seadragon', 'giant-sea-bass', 'bat-ray', 'silky-shark', 'angelshark', 'queen-angelfish', 'emperor-angelfish', 'moorish-idol', 'french-angelfish', 'blue-tang', 'bluespotted-ribbontail-ray', 'yellow-boxfish', 'clown-triggerfish', 'porcupinefish', 'stoplight-parrotfish', 'oriental-sweetlips', 'star-puffer', 'queen-triggerfish', 'masked-butterflyfish', 'sea-goldie', 'yellowhead-jawfish', 'mandarinfish', 'stonefish', 'leaf-scorpionfish', 'giant-frogfish', 'crocodilefish', 'flying-gurnard', 'munks-devil-ray', 'marbled-ray', 'giant-guitarfish', 'marbled-electric-ray', 'lingcod', 'pygmy-sweeper', 'longnose-hawkfish', 'trumpetfish', 'titan-triggerfish', 'picasso-triggerfish', 'raccoon-butterflyfish', 'bluestreak-cleaner-wrasse',
  'yellowfin-tuna', 'dogtooth-tuna', 'ribbon-eel', 'garden-eel', 'common-seahorse',
  'epaulette-shark', 'brownbanded-bamboo-shark', 'bowmouth-guitarfish', 'giant-grouper', 'potato-cod', 'chevron-barracuda', 'circular-batfish', 'green-moray', 'wolf-eel', 'banded-sea-krait'] satisfies SpeciesMarineModel[];
/**
 * Species drawn with a close relative's model: the nearest body plan in the set, like a family
 * representative (so not offered as their own 3D model), and far closer than the generic one.
 */
const RELATIVES: Readonly<Record<string, SpeciesMarineModel>> = {
  // (none now: every species that borrowed a relative's has its own)
};
const SPECIES_MODEL_SET: ReadonlySet<string> = new Set(SPECIES_MODELS);
export function speciesMarineModel(id: string): SpeciesMarineModel | null {
  return SPECIES_MODEL_SET.has(id) ? id as SpeciesMarineModel : null;
}
/** Exact art takes precedence, then a close relative's; other supported species use a family representative. */
export function marineModelFor(species: Pick<Species, 'id' | 'category'> | Category): MarineModel | null {
  if (typeof species !== 'string') {
    const specific = speciesMarineModel(species.id) ?? (Object.hasOwn(RELATIVES, species.id) ? RELATIVES[species.id] : null);
    if (specific) return specific;
  }
  const category = typeof species === 'string' ? species : species.category;
  if (category === 'shark') return 'shark';
  if (category === 'ray') return 'manta';
  if (category === 'fish') return 'reef-fish';
  return null;
}
/** Every model an animal on an island can be drawn with: the three family models, then each species' own. */
export const MARINE_MODELS: readonly MarineModel[] = ['shark', 'manta', 'reef-fish', ...SPECIES_MODELS as SpeciesMarineModel[]];

/**
 * The casting director's roles (docs/island-cast.md), which decide who is on an island when it has more species than places.
 * - 'generic': drawn with a family model (the shark, the manta or the reef fish every fish without art of its own shares), whatever its size or group.
 * - 'hero': not generic, and big (BIG_MODELS), or a species that swims in a group (GROUP_SIZES: a pod, a squadron, a herd), or a turtle.
 * - 'character': everyone else: the octopus, the moray, the clownfish, the seadragon, the angelfish, the sunfish.
 */
export type CastRole = 'generic' | 'hero' | 'character';
/**
 * The big animals: drawn 2 units long or more (MARINE_SIZE, tap-target.ts) or steered with a half-length of 1 or more (MOVEMENT,
 * marine-motion.ts). Listed here so the lineup needs neither three.js nor the swimming; cast-roles.test.ts checks it against both.
 */
export const BIG_MODELS: ReadonlySet<MarineModel> = new Set<MarineModel>([
  'shark', 'manta', 'whale-shark', 'tiger-shark', 'great-white-shark', 'scalloped-hammerhead', 'reef-manta', 'sailfish',
  'humpback-whale', 'sperm-whale', 'oceanic-whitetip', 'oceanic-manta', 'orca', 'galapagos-shark', 'thresher-shark', 'silky-shark', 'silvertip-shark', 'shortfin-mako', 'great-hammerhead', 'basking-shark', 'short-finned-pilot-whale', 'common-minke-whale', 'blue-shark',
  'sawfish', 'lemon-shark', 'sand-tiger-shark', 'bull-shark', 'nurse-shark', 'zebra-shark', 'bowmouth-guitarfish',
]);
/** The five sea turtles with models of their own: heroes, whatever their size. */
export const TURTLE_MODELS: ReadonlySet<MarineModel> = new Set<MarineModel>(['green-turtle', 'hawksbill-turtle', 'loggerhead-turtle', 'leatherback-turtle', 'olive-ridley-turtle']);
const FAMILY_MODELS: ReadonlySet<MarineModel> = new Set<MarineModel>(['shark', 'manta', 'reef-fish']);
/** A species' role on the island, drawn with `model`: generic first, then hero, then character. */
export function castRole(model: MarineModel, speciesId: string): CastRole {
  if (FAMILY_MODELS.has(model)) return 'generic';
  if (BIG_MODELS.has(model) || TURTLE_MODELS.has(model) || Object.hasOwn(GROUP_SIZES, speciesId)) return 'hero';
  return 'character';
}
/** Whether a model lives on the reef itself (reef-life.ts: the octopus, the cuttlefish, the moray, the clownfish, the garden eels, the seahorse), at its rock, den, anemone or patch of sand. */
export function reefBound(model: MarineModel) {
  return isReefModel(model);
}
/**
 * The body shapes the casting director keeps varied (castScore): three or four sharks at once read as one animal over and over,
 * however different their species. The golden jellyfish, the marine iguana and the sea krait are each unlike anything else.
 */
export type BodyShape = 'shark' | 'ray' | 'turtle' | 'mammal' | 'cephalopod' | 'fish' | 'jellyfish' | 'iguana' | 'snake';
/**
 * Each model's body shape, as drawn (so not always its species' family: the sawfish and the guitarfish, rays, swim with a
 * shark's).
 */
export const BODY_SHAPES: Readonly<Record<MarineModel, BodyShape>> = {
  shark: 'shark', manta: 'ray', 'reef-fish': 'fish',
  'whale-shark': 'shark', 'tiger-shark': 'shark', 'great-white-shark': 'shark', 'scalloped-hammerhead': 'shark', 'reef-manta': 'ray',
  'mola-mola': 'fish', 'green-turtle': 'turtle', 'bottlenose-dolphin': 'mammal',
  'day-octopus': 'cephalopod', 'giant-cuttlefish': 'cephalopod', 'giant-moray': 'fish',
  'giant-pacific-octopus': 'cephalopod', 'blue-ringed-octopus': 'cephalopod', 'mimic-octopus': 'cephalopod', 'coconut-octopus': 'cephalopod', 'broadclub-cuttlefish': 'cephalopod', 'flamboyant-cuttlefish': 'cephalopod', 'bigfin-reef-squid': 'cephalopod', 'bobtail-squid': 'cephalopod', 'chambered-nautilus': 'cephalopod',
  'great-barracuda': 'fish', sailfish: 'fish', 'california-sea-lion': 'mammal', 'spotted-eagle-ray': 'ray', 'golden-jellyfish': 'jellyfish', clownfish: 'fish',
  'humpback-whale': 'mammal', 'sperm-whale': 'mammal', 'oceanic-whitetip': 'shark', 'leatherback-turtle': 'turtle', 'oceanic-manta': 'ray',
  'harbor-seal': 'mammal', 'sea-otter': 'mammal', garibaldi: 'fish', 'leafy-seadragon': 'fish', orca: 'mammal',
  'marine-iguana': 'iguana', 'galapagos-shark': 'shark', 'thresher-shark': 'shark', 'giant-trevally': 'fish', 'king-angelfish': 'fish',
  dugong: 'mammal', sawfish: 'shark', 'lemon-shark': 'shark', 'southern-stingray': 'ray', tarpon: 'fish',
  'grey-reef-shark': 'shark', 'blacktip-reef-shark': 'shark', 'whitetip-reef-shark': 'shark', 'hawksbill-turtle': 'turtle',
  'napoleon-wrasse': 'fish', 'bumphead-parrotfish': 'fish',
  'sand-tiger-shark': 'shark', 'loggerhead-turtle': 'turtle', 'goliath-grouper': 'fish', lionfish: 'fish',
  'bull-shark': 'shark', 'bull-ray': 'ray', 'cownose-ray': 'ray',
  'nurse-shark': 'shark', 'zebra-shark': 'shark', 'tasselled-wobbegong': 'shark', 'blue-shark': 'shark', 'common-minke-whale': 'mammal', 'short-finned-pilot-whale': 'mammal', 'west-indian-manatee': 'mammal', 'common-dolphin': 'mammal', 'basking-shark': 'shark', 'spinner-dolphin': 'mammal', 'great-hammerhead': 'shark', 'shortfin-mako': 'shark', 'silvertip-shark': 'shark', 'olive-ridley-turtle': 'turtle', 'weedy-seadragon': 'fish', 'giant-sea-bass': 'fish', 'bat-ray': 'ray', 'silky-shark': 'shark', 'angelshark': 'shark', 'queen-angelfish': 'fish', 'emperor-angelfish': 'fish', 'moorish-idol': 'fish', 'french-angelfish': 'fish', 'blue-tang': 'fish', 'bluespotted-ribbontail-ray': 'ray', 'yellow-boxfish': 'fish', 'clown-triggerfish': 'fish', 'porcupinefish': 'fish', 'stoplight-parrotfish': 'fish', 'oriental-sweetlips': 'fish', 'star-puffer': 'fish', 'queen-triggerfish': 'fish', 'masked-butterflyfish': 'fish', 'sea-goldie': 'fish', 'yellowhead-jawfish': 'fish', 'mandarinfish': 'fish', 'stonefish': 'fish', 'leaf-scorpionfish': 'fish', 'giant-frogfish': 'fish', 'crocodilefish': 'fish', 'flying-gurnard': 'fish', 'munks-devil-ray': 'ray', 'marbled-ray': 'ray', 'giant-guitarfish': 'shark', 'marbled-electric-ray': 'ray', 'lingcod': 'fish', 'pygmy-sweeper': 'fish', 'longnose-hawkfish': 'fish', 'trumpetfish': 'fish', 'titan-triggerfish': 'fish', 'picasso-triggerfish': 'fish', 'raccoon-butterflyfish': 'fish', 'bluestreak-cleaner-wrasse': 'fish',
  'yellowfin-tuna': 'fish', 'dogtooth-tuna': 'fish', 'ribbon-eel': 'fish', 'garden-eel': 'fish', 'common-seahorse': 'fish',
  'epaulette-shark': 'shark', 'brownbanded-bamboo-shark': 'shark', 'bowmouth-guitarfish': 'shark', 'giant-grouper': 'fish', 'potato-cod': 'fish', 'chevron-barracuda': 'fish', 'circular-batfish': 'fish', 'green-moray': 'fish', 'wolf-eel': 'fish', 'banded-sea-krait': 'snake',
};

/**
 * The tuna the island's school stands for (src/lib/tuna-school.ts), the species it is drawn after
 * first. The school owns their visualization on the island: a logged one is shown by the school, never also as an
 * animal of its own. (Their own models are for the close-up, /inspect, and for a scene without the school.)
 */
export const SCHOOL_SPECIES = ['yellowfin-tuna', 'dogtooth-tuna'] as const;
/** Whether the school shows this species. With the school left out (TUNA_SCHOOL.size 0), tuna swim as fish again. */
export function swimsInSchool(id: string) {
  return TUNA_SCHOOL.size > 0 && (SCHOOL_SPECIES as readonly string[]).includes(id);
}
/** Whether the island has the tuna school: only once a tuna it stands for is logged. */
export function hasSchool(residents: DexEntry[]) {
  return residents.some((r) => swimsInSchool(r.species.id));
}
/** The species a tap on the school opens: a logged tuna it stands for, else the one it is drawn after. */
export function schoolSpeciesFor(residents: DexEntry[]): string {
  return SCHOOL_SPECIES.find((id) => residents.some((r) => r.species.id === id)) ?? SCHOOL_SPECIES[0];
}

/** Bound skeleton animation work on phones; the rest of the collection stays reachable below the scene. */
export const MAX_ANIMATED = 8;
export type Swimmer = { species: Species; model: MarineModel; lane: number };

/** Logged species the island shows: as their own animal, or in the tuna school. */
function shown(residents: DexEntry[]) {
  return residents.filter((r) => swimsInSchool(r.species.id) || marineModelFor(r.species) !== null);
}
/** Logged species that swim as their own animal: every species with a model, except those the school shows. */
function swimming(residents: DexEntry[]) {
  return residents.filter((r) => !swimsInSchool(r.species.id) && marineModelFor(r.species) !== null);
}
export function swimmerPages(residents: DexEntry[], limit = MAX_ANIMATED) {
  return Math.max(1, Math.ceil(swimming(residents).length / limit));
}
/** None of the diver's discoveries is drawn for the island (or there are none yet): its ocean is empty. */
export function noneSwim(residents: DexEntry[]) {
  return shown(residents).length === 0;
}
/**
 * Deterministic: the same collection and page always yield the same animals in the same lanes.
 * `featured` species (a new discovery arriving) are guaranteed a place: those not on this page take
 * the last places on it, so the island never animates more than `limit` animals.
 */
export function pickSwimmers(residents: DexEntry[], page = 0, limit = MAX_ANIMATED, featured: readonly string[] = []): Swimmer[] {
  const eligible = swimming(residents);
  const start = (page % swimmerPages(residents, limit)) * limit;
  let chosen = eligible.slice(start, start + limit);
  const extra = eligible.filter((r) => featured.includes(r.species.id) && !chosen.includes(r)).slice(0, limit);
  if (extra.length > 0) {
    const keep = chosen.filter((r) => featured.includes(r.species.id));
    const others = chosen.filter((r) => !featured.includes(r.species.id)).slice(0, Math.max(0, limit - keep.length - extra.length));
    chosen = chosen.filter((r) => others.includes(r) || keep.includes(r)).concat(extra);
  }
  return chosen.map((r, lane) => ({ species: r.species, model: marineModelFor(r.species)!, lane }));
}

/**
 * Taking turns (docs/island-cast.md). An island shows at most `MAX_ANIMATED` of its species at once; with more, a casting director
 * swaps them one at a time. The first swap comes after a minute or more of the scene on show (`first` × `every`, each island at its
 * own time), then one about every `every` seconds (each turn longer or shorter by up to `jitter` of that): one species swims off
 * out of the view and another swims in from the open sea (see takeTurn for who). A leaving species stays in the lineup for `leave`
 * seconds, its lane held, while it swims off (the motion takes it off once out of sight, after DEPART_LIMIT + DEPART_SINK at most:
 * marine-motion.ts); then its lane is free again. A hero stays at least `heroStay` × `every` seconds.
 */
export const TURNS = { every: 42, jitter: .25, first: 1.45, leave: 30, heroStay: 2 };
/**
 * How long (s, of the scene on show) until island `index`'s next turn, `turns` taken so far: the first between `first` and `first` + .5
 * times `every` (61–82 s), the others `every` give or take `jitter` (31.5–52.5 s), each island at its own times.
 */
export function turnAfter(index: number, turns: number) {
  return TURNS.every * (turns === 0 ? TURNS.first + .5 * variation(index + 11, 0) : 1 - TURNS.jitter + 2 * TURNS.jitter * variation(index + 3, turns));
}
/**
 * The least time (s) a species that came on at turn `since` has been on the island when turn `turn` is taken: every turn at its
 * shortest (turnAfter), the first of a visit included.
 */
export function onIslandFor(since: number, turn: number) {
  const shortest = TURNS.every * (1 - TURNS.jitter);
  return since === 0 && turn > 0 ? TURNS.every * TURNS.first + (turn - 1) * shortest : (turn - since) * shortest;
}
/**
 * The casting director's weights (castScore): a model not on the island yet, against a second of one there (or a second generic);
 * a body shape not on the island yet (`newShape`, BODY_SHAPES), against a third of one there (`thirdShape`: a third shark); a hero
 * while fewer than `heroes` are on; a vivid back; and each turn waited since last on the island. And its rules, kept unless
 * a species is due (takeTurn): never two of one species model (two identical octopuses), one generic at a time, at most `heroesMost`
 * heroes (so heroes take turns too) and `reefBound` of the reef's own animals (they have places of their own, reef-life.ts); never one
 * drawn just like the animal swimming off, nor a generic for a generic (swaps no one would notice); and none back within `rest` turns
 * of leaving.
 */
export const CAST = { fresh: 3, repeat: 4, newShape: 1, thirdShape: 2, hero: 2, heroes: 2, heroesMost: 4, vivid: 3, waited: .8, reefBound: 2, rest: 3 };

/** One of the island's species on show: `leaving` while it swims off at the end of its turn. */
export type Turn = Swimmer & { leaving?: boolean };
/** Who is on an island and in what order they came, who is leaving, and how long each has been on or waited. */
export type Lineup = {
  /** On the island, the first to come first. */
  shown: Swimmer[];
  /** Leaving at the end of their turn, and how long (s) until their lane is free. */
  leaving: { swimmer: Swimmer; left: number }[];
  /** The turn each species on the island came on (0: there as the visit began; one that came between turns counts from the next). */
  since: Readonly<Record<string, number>>;
  /** The turn each species that has left the island this visit last left it (one never on yet has waited since the visit began, turn 0). */
  lastOn: Readonly<Record<string, number>>;
  /** Turns taken so far. */
  turns: number;
};

/** The first lane (0 up) no swimmer in `taken` has. */
function freeLane(taken: readonly Swimmer[]) {
  let lane = 0;
  while (taken.some((s) => s.lane === lane)) lane++;
  return lane;
}
/** The swimmer for a species joining the island in a free lane. */
function joining(entry: DexEntry, taken: readonly Swimmer[]): Swimmer {
  return { species: entry.species, model: marineModelFor(entry.species)!, lane: freeLane(taken) };
}
const roleOf = (s: { species: Pick<Species, 'id'>; model: MarineModel }) => castRole(s.model, s.species.id);
const entryRole = (entry: DexEntry) => castRole(marineModelFor(entry.species)!, entry.species.id);
/** A value in a record of turns, or `otherwise`. */
const turnIn = (record: Readonly<Record<string, number>>, id: string, otherwise: number) => (Object.hasOwn(record, id) ? record[id] : otherwise);
/** A record with one entry set. */
const withTurn = (record: Readonly<Record<string, number>>, id: string, value: number) => ({ ...record, [id]: value });

/** What the casting director weighs about who is on the island (`stage`), with `gone` (if any) swimming off. */
export function sizeUp(stage: readonly Swimmer[], gone: Swimmer | null = null) {
  let generics = 0, heroes = 0, reef = 0;
  const shapes = new Map<BodyShape, number>();
  for (const s of stage) {
    const role = roleOf(s);
    if (role === 'generic') generics++;
    else if (role === 'hero') heroes++;
    if (reefBound(s.model)) reef++;
    shapes.set(BODY_SHAPES[s.model], (shapes.get(BODY_SHAPES[s.model]) ?? 0) + 1);
  }
  return { models: new Set(stage.map((s) => s.model)), shapes, generics, heroes, reef, gone: gone && { model: gone.model, role: roleOf(gone) } };
}
export type Stage = ReturnType<typeof sizeUp>;

/**
 * How much the island (`stage`) wants `entry` (drawn with `model`) to come on, the species having waited `waited` turns (CAST): a
 * model not there yet, not a second of one there nor a second generic, a body shape not there yet and not a third of one, a hero
 * while few are on, a vivid back, and fairness. -Infinity against the rules (CAST: a second of a species model, a second generic, one
 * hero too many, a third of the reef's own, a swap no one would notice, back too soon), with `rest` the turns one must be away before
 * it comes back (`soft`: each rule broken only weighs it down heavily, for when one must come).
 */
export function castScore(entry: DexEntry, model: MarineModel, stage: Stage, waited: number, soft = false, rest = 0) {
  const role = castRole(model, entry.species.id);
  const twin = stage.models.has(model);
  let score = (twin ? 0 : CAST.fresh) - (twin || (role === 'generic' && stage.generics > 0) ? CAST.repeat : 0);
  const alike = stage.shapes.get(BODY_SHAPES[model]) ?? 0;
  if (alike === 0) score += CAST.newShape;
  else if (alike >= 2) score -= CAST.thirdShape;
  if (role === 'hero' && stage.heroes < CAST.heroes) score += CAST.hero;
  if (isVivid(model)) score += CAST.vivid;
  const unnoticed = stage.gone !== null && (model === stage.gone.model || (role === 'generic' && stage.gone.role === 'generic'));
  // (a second of a family model is a second generic, already counted)
  const broken = Number(twin && role !== 'generic') + Number(role === 'generic' && stage.generics > 0) + Number(role === 'hero' && stage.heroes >= CAST.heroesMost)
    + Number(reefBound(model) && stage.reef >= CAST.reefBound) + Number(unnoticed) + Number(waited < rest);
  if (broken > 0 && !soft) return -Infinity;
  return score + CAST.waited * waited - 100 * broken;
}

/** Logged species that swim as an animal of their own at an island (`residents`: its own), every one of them, on show or not: what its lineup takes turns from. */
export function eligibleSwimmers(residents: DexEntry[]) {
  return swimming(residents);
}
/**
 * The island guide's "waiting" (island-guide.tsx): the species that swim (`eligible`, eligibleSwimmers) not on show now, in collection order,
 * those swimming off at the end of their turn among them (their turn is over; called in, one comes straight back: syncLineup). With the lineup's
 * `shown`, every species that swims at the island, each once.
 */
export function waitingOf(lineup: Lineup, eligible: readonly DexEntry[]): DexEntry[] {
  const on = new Set(lineup.shown.map((s) => s.species.id));
  return eligible.filter((r) => !on.has(r.species.id));
}

/** The species that swim (`eligible`) neither on the island nor leaving it: those waiting to come on. */
function waitingIn(lineup: Lineup, eligible: DexEntry[]) {
  const busy = new Set([...lineup.shown, ...lineup.leaving.map((l) => l.swimmer)].map((s) => s.species.id));
  return eligible.filter((r) => !busy.has(r.species.id));
}
/**
 * The turn by which a waiting species of an island with `spare` more species than places must be on: within `spare` + 3 turns of
 * a visit's start, and back within 2 × `spare` + 3 turns of leaving.
 */
function deadline(lineup: Lineup, id: string, spare: number) {
  return Object.hasOwn(lineup.lastOn, id) ? lineup.lastOn[id] + 2 * spare + 3 : spare + 3;
}
/**
 * Who may come on at turn `turn` and still let every waiting species be on by its deadline, one a turn: anyone, unless some must
 * come soon; then only the earliest due, as many as are due before the first who would otherwise be late (earliest deadline first).
 */
function callable(lineup: Lineup, waiting: DexEntry[], turn: number, spare: number) {
  const due = waiting.map((entry, order) => ({ entry, order, deadline: deadline(lineup, entry.species.id, spare) }))
    .sort((a, b) => a.deadline - b.deadline || a.order - b.order);
  const late = due.findIndex((d, j) => d.deadline < turn + j + 1);
  return late < 0 ? waiting : due.slice(0, late + 1).map((d) => d.entry);
}
/**
 * The best of `entries` to come on (castScore) at turn `turn` (ties: the first in the collection), and its score; those that have
 * been on must have been away `rest` turns. Null if none may (all against the rules, unless `soft`).
 */
function best(lineup: Lineup, entries: DexEntry[], stage: Stage, turn: number, soft: boolean, rest = 0) {
  let top: { entry: DexEntry; score: number } | null = null;
  for (const entry of entries) {
    const id = entry.species.id, back = Object.hasOwn(lineup.lastOn, id);
    const score = castScore(entry, marineModelFor(entry.species)!, stage, turn - (back ? lineup.lastOn[id] : 0), soft, back ? rest : 0);
    if (score > (top?.score ?? -Infinity)) top = { entry, score };
  }
  return top;
}

/**
 * Who may leave at turn `turn`, in the order they would (empty: nobody may). Never one of `keep` (a new discovery being shown). A hero
 * only once on the island `heroStay` × `every` seconds, and only while another hero may come on now (`heroWaiting`) or more than
 * `heroesMost` are on (after one was due), unless nobody else could make way. First the most over-represented: a second of a model,
 * then a generic, then a third of the reef's own, then a third of a body shape (a third shark); then anyone. In each, the longest on
 * the island first, and of those that came together (the cast a visit opened with) the plainest: a generic, then a character, then a
 * hero, a vivid back last.
 */
function leavers(lineup: Lineup, turn: number, keep: readonly string[], heroWaiting: boolean): Swimmer[] {
  const free = lineup.shown.filter((s) => !keep.includes(s.species.id));
  const since = (s: Swimmer) => turnIn(lineup.since, s.species.id, 0);
  const settled = (s: Swimmer) => onIslandFor(since(s), turn) >= TURNS.heroStay * TURNS.every;
  const heroes = lineup.shown.filter((s) => roleOf(s) === 'hero').length;
  let may = free.filter((s) => roleOf(s) !== 'hero' || ((heroWaiting || heroes > CAST.heroesMost) && settled(s)));
  if (!may.length) may = free.filter(settled);
  if (!may.length) may = free;
  const show = (s: Swimmer) => ({ generic: 0, character: 1, hero: 2 })[roleOf(s)] + (isVivid(s.model) ? 3 : 0);
  may = may.map((s, order) => ({ s, order })).sort((a, b) => since(a.s) - since(b.s) || show(a.s) - show(b.s) || a.order - b.order).map(({ s }) => s);
  const counts = new Map<MarineModel, number>();
  for (const s of lineup.shown) counts.set(s.model, (counts.get(s.model) ?? 0) + 1);
  const reef = lineup.shown.filter((s) => reefBound(s.model)).length;
  const shapes = new Map<BodyShape, number>();
  for (const s of lineup.shown) shapes.set(BODY_SHAPES[s.model], (shapes.get(BODY_SHAPES[s.model]) ?? 0) + 1);
  const classes = [
    may.filter((s) => counts.get(s.model)! > 1),
    may.filter((s) => roleOf(s) === 'generic'),
    reef > CAST.reefBound ? may.filter((s) => reefBound(s.model)) : [],
    may.filter((s) => shapes.get(BODY_SHAPES[s.model])! > 2),
    may,
  ];
  return [...new Set(classes.flat())];
}

/**
 * An island's lineup as a visit begins. With room for all, every species that swims, in collection order (as pickSwimmers). With
 * more, the casting director's opening cast: a featured new species first, then one at a time the best for the island (castScore:
 * as many different models as it can, at most one generic, a few heroes, the vivid ones; ties in collection order), on the island
 * in collection order (a featured one not otherwise cast in the last places, as pickSwimmers).
 */
export function startLineup(residents: DexEntry[], limit = MAX_ANIMATED, featured: readonly string[] = []): Lineup {
  const eligible = swimming(residents);
  const lineup: Lineup = { shown: [], leaving: [], since: {}, lastOn: {}, turns: 0 };
  if (eligible.length <= limit) return { ...lineup, shown: pickSwimmers(residents, 0, limit, featured) };
  const cast = eligible.filter((r) => featured.includes(r.species.id)).slice(0, limit);
  while (cast.length < limit) {
    const others = eligible.filter((r) => !cast.includes(r));
    const stage = sizeUp(cast.map((r, lane) => ({ species: r.species, model: marineModelFor(r.species)!, lane })));
    const pick = best(lineup, others, stage, 0, false) ?? best(lineup, others, stage, 0, true);
    if (!pick) break;
    cast.push(pick.entry);
  }
  const inOrder = eligible.filter((r) => cast.includes(r) && !featured.includes(r.species.id));
  const shown = [...inOrder, ...eligible.filter((r) => cast.includes(r) && featured.includes(r.species.id))];
  return { ...lineup, shown: shown.map((r, lane) => ({ species: r.species, model: marineModelFor(r.species)!, lane })) };
}

/**
 * The lineup after the collection (or the featured new species) changed: a species no longer logged is gone at once; a featured one
 * not on the island comes on, one leaving to make way if the island is full (who, as at a turn); free places fill as at a turn (the
 * best for the island among those waiting). Who stays keeps their lane. Unchanged (the same object) if nothing changed.
 */
export function syncLineup(lineup: Lineup, residents: DexEntry[], limit = MAX_ANIMATED, featured: readonly string[] = []): Lineup {
  const eligible = swimming(residents), byId = new Map(eligible.map((r) => [r.species.id, r]));
  const current = (s: Swimmer): Swimmer | null => {
    const entry = byId.get(s.species.id);
    return entry ? (entry.species === s.species ? s : { ...s, species: entry.species }) : null;
  };
  const shown = lineup.shown.map(current).filter((s): s is Swimmer => s !== null);
  const leaving = lineup.leaving.flatMap((l) => { const s = current(l.swimmer); return s ? [s === l.swimmer ? l : { ...l, swimmer: s }] : []; });
  let next: Lineup = { ...lineup, shown, leaving };
  // (one coming on between turns counts its time from the next: see onIslandFor)
  const turn = lineup.turns, joined = turn + 1, taken = () => [...next.shown, ...next.leaving.map((l) => l.swimmer)];
  for (const id of featured) {
    const entry = byId.get(id);
    if (!entry || next.shown.some((s) => s.species.id === id)) continue;
    // (a featured species leaving comes straight back: its lane is still its own)
    const back = next.leaving.find((l) => l.swimmer.species.id === id);
    const heroWaiting = waitingIn(next, eligible).some((r) => entryRole(r) === 'hero');
    const out = next.shown.length >= limit ? leavers(next, turn, featured, heroWaiting)[0] ?? null : null;
    if (next.shown.length >= limit && !out) continue;
    next = {
      ...next,
      shown: [...next.shown.filter((s) => s !== out), back?.swimmer ?? joining(entry, taken())],
      leaving: [...next.leaving.filter((l) => l !== back), ...(out ? [{ swimmer: out, left: TURNS.leave }] : [])],
      since: withTurn(next.since, id, joined),
      lastOn: out ? withTurn(next.lastOn, out.species.id, turn) : next.lastOn,
    };
  }
  while (next.shown.length < Math.min(limit, eligible.length)) {
    const waiting = waitingIn(next, eligible), stage = sizeUp(next.shown);
    const up = (best(next, waiting, stage, turn, false) ?? best(next, waiting, stage, turn, true))?.entry;
    if (!up) break;
    next = { ...next, shown: [...next.shown, joining(up, taken())], since: withTurn(next.since, up.species.id, joined) };
  }
  const same = next.shown.length === lineup.shown.length && next.shown.every((s, i) => s === lineup.shown[i])
    && next.leaving.length === lineup.leaving.length && next.leaving.every((l, i) => l === lineup.leaving[i]);
  return same ? lineup : next;
}

/**
 * One turn of the casting director (docs/island-cast.md): one leaves and one comes on, in a free lane. Who may leave, and in what
 * order: see leavers (never one of `keep`, a new discovery being shown; a hero only after its stay, and while another hero may come
 * on). Who comes on: the best for the island among those waiting (castScore; for a hero, the best of the heroes), with the first who
 * may leave for whom one may by the rules (CAST); unless some must come now for every species to keep its deadline (on within
 * `spare` + 3 turns of a visit's start, back within 2 × `spare` + 3 of leaving, `spare` the species beyond `limit`): then the best of
 * those due. Unchanged (the same object) when there is nobody to bring on (everyone fits) or nobody may leave.
 */
export function takeTurn(lineup: Lineup, residents: DexEntry[], keep: readonly string[] = [], limit = MAX_ANIMATED): Lineup {
  const eligible = swimming(residents), waiting = waitingIn(lineup, eligible);
  if (!waiting.length) return lineup;
  const turn = lineup.turns + 1, spare = Math.max(1, eligible.length - limit);
  const entries = callable(lineup, waiting, turn, spare);
  const order = leavers(lineup, turn, keep, entries.some((r) => entryRole(r) === 'hero'));
  // The first who may leave for whom someone may come on by the rules (CAST); with no such pair, the pair that breaks the fewest.
  // (a hero makes way only for another hero, when one may come on, unless more than heroesMost are on: see leavers)
  const heroes = entries.filter((r) => entryRole(r) === 'hero');
  const crowded = lineup.shown.filter((s) => roleOf(s) === 'hero').length > CAST.heroesMost;
  const pairFor = (out: Swimmer, soft: boolean) => {
    const pool = roleOf(out) === 'hero' && heroes.length && !crowded ? heroes : entries;
    const up = best(lineup, pool, sizeUp(lineup.shown.filter((s) => s !== out), out), turn, soft, Math.min(CAST.rest, spare));
    return up && { out, up: up.entry, score: up.score };
  };
  type Pair = NonNullable<ReturnType<typeof pairFor>>;
  const pair = order.reduce<Pair | null>((found, out) => found ?? pairFor(out, false), null)
    ?? order.reduce<Pair | null>((top, out) => { const p = pairFor(out, true); return p && p.score > (top?.score ?? -Infinity) ? p : top; }, null);
  if (!pair) return lineup;
  const { out, up } = pair, staying = lineup.shown.filter((s) => s !== out);
  const leaving = [...lineup.leaving, { swimmer: out, left: TURNS.leave }];
  return {
    shown: [...staying, joining(up, [...staying, ...leaving.map((l) => l.swimmer)])],
    leaving,
    since: withTurn(lineup.since, up.species.id, turn),
    lastOn: withTurn(lineup.lastOn, out.species.id, turn),
    turns: turn,
  };
}

/** What comesNext worked out for a lineup (a lineup is never changed, only replaced), and for which collection and `keep`. */
const NEXT = new WeakMap<Lineup, { residents: DexEntry[]; keep: readonly string[]; next: Swimmer | null }>();
/**
 * The species that comes on at the lineup's next turn (takeTurn), or null if none would: worked out once for each lineup, collection
 * and `keep`, so a scene can ask on every render (the casting director weighs every waiting species against each who may leave).
 */
export function comesNext(lineup: Lineup, residents: DexEntry[], keep: readonly string[] = []): Swimmer | null {
  const known = NEXT.get(lineup);
  const same = known && known.residents === residents && known.keep.length === keep.length && known.keep.every((id, i) => id === keep[i]);
  if (same) return known.next;
  const turn = takeTurn(lineup, residents, keep), next = turn === lineup ? null : turn.shown[turn.shown.length - 1];
  NEXT.set(lineup, { residents, keep, next });
  return next;
}

/** `seconds` of the scene on show: leaving species whose time is up free their lanes. Unchanged (the same object) if none. */
export function ageLineup(lineup: Lineup, seconds: number): Lineup {
  if (!lineup.leaving.length) return lineup;
  const leaving = lineup.leaving.map((l) => ({ ...l, left: l.left - seconds })).filter((l) => l.left > 0);
  return { ...lineup, leaving };
}

/** The island's species to put in the scene: those on it, then those leaving. */
export function lineupSwimmers(lineup: Lineup): Turn[] {
  return [...lineup.shown, ...lineup.leaving.map((l) => ({ ...l.swimmer, leaving: true }))];
}

/** How a species shows up on the island: as its own animal, in the tuna school, or not at all. */
export function islandPresence(species: Pick<Species, 'id' | 'category'>): 'animal' | 'school' | null {
  if (swimsInSchool(species.id)) return 'school';
  return marineModelFor(species) ? 'animal' : null;
}

/** World coordinates: island at origin, Y up, animal nose points along local +Z. */
export function sampleSwimPath(time: number, lane: number) {
  const speed = .095 + (lane % 4) * .007;
  const direction = lane % 3 === 2 ? -1 : 1;
  const angle = time * speed * direction + lane * 2.399963;
  const rx = 3.65 + (lane % 3) * .38;
  const rz = 3.05 + (lane % 2) * .34;
  const x = Math.cos(angle) * rx;
  const z = Math.sin(angle) * rz;
  const dx = -Math.sin(angle) * rx * direction;
  const dz = Math.cos(angle) * rz * direction;
  return {
    x, z, y: -.02 + Math.sin(time * .37 + lane) * .06,
    heading: Math.atan2(dx, dz),
    bank: direction * (.06 + Math.sin(angle * 2) * .035),
  };
}

/** Drop background time instead of teleporting or catching up on resume. */
export function advanceSwimTime(time: number, delta: number, active: boolean) {
  return time + (active ? Math.max(0, Math.min(delta, .05)) : 0);
}
