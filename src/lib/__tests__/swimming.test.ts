import { expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { islandResidents } from '@/lib/archipelago';
import { CATALOG, CATALOG_BY_ID } from '@/lib/catalog';
import { buildDemoLog } from '@/lib/demo-log';
import { deriveHome } from '@/lib/home';
import { isVivid } from '@/lib/marine-vividness';
import { variation } from '@/lib/steering';
import {
  sampleSwimPath, advanceSwimTime, ageLineup, castRole, castScore, comesNext, hasSchool, islandPresence, lineupSwimmers, marineModelFor, onIslandFor, pickSwimmers, reefBound,
  schoolSpeciesFor, noneSwim, sizeUp, speciesMarineModel, startLineup, swimmerPages, swimsInSchool, syncLineup, takeTurn, turnAfter, waitingOf, eligibleSwimmers, BODY_SHAPES, CAST, MAX_ANIMATED, TURNS,
  type Lineup, type Swimmer,
} from '@/lib/swimming';
import { TUNA_SCHOOL } from '@/lib/tuna-school';
import type { DexEntry, Species } from '@/lib/types';

test('paths remain outside the island and always give finite continuous positions', () => {
  for (let lane = 0; lane < 12; lane++) {
    for (let time = 0; time < 120; time += .4) {
      const p = sampleSwimPath(time, lane);
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(2.7);
      expect([p.x, p.y, p.z, p.heading, p.bank].every(Number.isFinite)).toBe(true);
      const next = sampleSwimPath(time + .001, lane);
      expect(Math.hypot(next.x - p.x, next.z - p.z)).toBeLessThan(.01);
    }
  }
});
test('heading follows travel direction rather than flipping at turns', () => {
  for (let time = 0; time < 100; time++) {
    const p = sampleSwimPath(time, 0);
    const next = sampleSwimPath(time + .001, 0);
    const heading = Math.atan2(next.x - p.x, next.z - p.z);
    expect(Math.cos(p.heading - heading)).toBeGreaterThan(.999);
  }
});
test('pause freezes phase and a long background frame cannot jump the animation', () => {
  expect(advanceSwimTime(12, 10, false)).toBe(12);
  expect(advanceSwimTime(12, 10, true)).toBeCloseTo(12.05);
  expect(advanceSwimTime(12, .016, true)).toBeCloseTo(12.016);
});
test('sharks and rays select their own rigs', () => {
  expect(marineModelFor('shark')).toBe('shark');
  expect(marineModelFor('ray')).toBe('manta');
  expect(marineModelFor('fish')).toBe('reef-fish');
  expect(marineModelFor('turtle')).toBeNull();
});


function entry(id: string, category: Species['category']): DexEntry {
  return { species: { id, commonName: id, scientificName: id, category, rarity: 'common', blurb: '' }, count: 1, firstSeenOn: '2026-01-01', firstSeenSiteId: 'x', lastSeenOn: '2026-01-01' };
}

test('only species with a rig swim, in collection order, with lanes 0..n-1', () => {
  const residents = [entry('turtle-a', 'turtle'), entry('shark-a', 'shark'), entry('ray-a', 'ray'), entry('octo', 'cephalopod'), entry('fish-a', 'fish')];
  expect(pickSwimmers(residents)).toEqual([
    { species: residents[1].species, model: 'shark', lane: 0 },
    { species: residents[2].species, model: 'manta', lane: 1 },
    { species: residents[4].species, model: 'reef-fish', lane: 2 },
  ]);
  expect(pickSwimmers([])).toEqual([]);
  expect(pickSwimmers([entry('t', 'turtle')])).toEqual([]);
});

test('large collections are bounded and page deterministically, wrapping around', () => {
  const residents = Array.from({ length: 19 }, (_, i) => entry(`fish-${i}`, 'fish'));
  expect(swimmerPages(residents)).toBe(3);
  expect(pickSwimmers(residents, 0)).toHaveLength(MAX_ANIMATED);
  expect(pickSwimmers(residents, 0).map((s) => s.species.id)[0]).toBe('fish-0');
  expect(pickSwimmers(residents, 1).map((s) => s.species.id)[0]).toBe(`fish-${MAX_ANIMATED}`);
  expect(pickSwimmers(residents, 2)).toHaveLength(19 - 2 * MAX_ANIMATED);
  expect(pickSwimmers(residents, 3)).toEqual(pickSwimmers(residents, 0));
  expect(pickSwimmers(residents, 1)).toEqual(pickSwimmers(residents, 1));
  expect(swimmerPages([])).toBe(1);
  expect(swimmerPages([entry('t', 'turtle')])).toBe(1);
});

/** A collection of real species (with models) of `size`, drawn by `seed` from the catalogue, deterministically. */
function seeded(seed: number, size: number): DexEntry[] {
  const withModel = CATALOG.filter((s) => marineModelFor(s));
  return withModel.map((species, i) => ({ species, k: variation(seed * 7 + 3, i) })).sort((a, b) => a.k - b.k).slice(0, size)
    .map(({ species }) => ({ species, count: 1, firstSeenOn: '2026-01-01', firstSeenSiteId: 'x', lastSeenOn: '2026-01-01' }));
}
const eligibleOf = (residents: DexEntry[]) => residents.filter((r) => !swimsInSchool(r.species.id) && marineModelFor(r.species));
const ids = (swimmers: readonly Swimmer[]) => swimmers.map((s) => s.species.id);
const roleIn = (s: Swimmer) => castRole(s.model, s.species.id);
/** The demo log's Home (its Coral Reef), 23 species that swim. */
const demoHome = () => islandResidents(deriveHome(buildDemoLog('2026-12-07').sightings, CATALOG_BY_ID).residents, 'coral-reef') as DexEntry[];

/**
 * A visit of `turns` turns, each taken as the scene does (sanctuary-scene.tsx): at turnAfter's times, the lineup aged between them.
 * Every turn's leaver and newcomer, when, and the lineup after it.
 */
function visit(residents: DexEntry[], turns: number, island = 0, keep: readonly string[] = []) {
  let lineup = startLineup(residents, MAX_ANIMATED, keep), time = 0;
  const steps: { turn: number; time: number; out: Swimmer; came: Swimmer; before: Lineup; after: Lineup }[] = [];
  for (let turn = 1; turn <= turns; turn++) {
    time += turnAfter(island, turn - 1);
    const next = takeTurn(lineup, residents, keep);
    if (next === lineup) break;
    steps.push({ turn, time, out: lineup.shown.find((s) => !next.shown.includes(s))!, came: next.shown[next.shown.length - 1], before: lineup, after: next });
    lineup = ageLineup(next, turnAfter(island, turn));
  }
  return { opening: startLineup(residents, MAX_ANIMATED, keep), steps, lineup };
}

test('a turn: one leaves and one comes on, in a lane no one else has; nobody else changes, nor their lanes; the leaver holds its lane while it swims off', () => {
  for (const seed of [1, 2, 3]) {
    const residents = seeded(seed, 20 + seed * 5);
    const { steps } = visit(residents, 40);
    expect(steps).toHaveLength(40);
    for (const { before, after, out, came } of steps) {
      expect(before.shown.filter((s) => !after.shown.includes(s))).toEqual([out]);
      expect(after.shown.filter((s) => !before.shown.includes(s))).toEqual([came]);
      expect(after.shown).toHaveLength(MAX_ANIMATED);
      expect(after.leaving.map((l) => l.swimmer)).toContain(out);
      expect(after.turns).toBe(before.turns + 1);
      // The newcomer's lane is no one else's on the island, nor the leaver's while it swims off.
      expect(lineupSwimmers(after).filter((s) => s.lane === came.lane)).toHaveLength(1);
      for (const s of after.shown) if (s !== came) expect(s.lane).toBe(before.shown.find((t) => t.species.id === s.species.id)!.lane);
      // Lanes stay few: those on the island and the one swimming off.
      expect(Math.max(...lineupSwimmers(after).map((s) => s.lane))).toBeLessThanOrEqual(MAX_ANIMATED);
    }
  }
});

test('fairness: every species comes on within E - 8 + 3 turns of a visit beginning, and back within 2 (E - 8) + 3 turns of leaving; in time too', () => {
  const late: string[] = [];
  let judged = 0;
  for (let seed = 0; seed < 60; seed++) {
    const residents = seeded(seed, 9 + Math.floor(variation(seed, 1) * 40)), island = seed % 5;
    const E = eligibleOf(residents).length, spare = E - MAX_ANIMATED;
    if (spare <= 0) continue;
    const { opening, steps } = visit(residents, Math.max(30, 3 * E), island);
    const firstOn = new Map(ids(opening.shown).map((id) => [id, 0])), firstTime = new Map(ids(opening.shown).map((id) => [id, 0]));
    const left = new Map<string, number>();
    let longest = 0;
    for (const { turn, time, out, came } of steps) {
      if (!firstOn.has(came.species.id)) { firstOn.set(came.species.id, turn); firstTime.set(came.species.id, time); }
      if (left.has(came.species.id)) longest = Math.max(longest, turn - left.get(came.species.id)!);
      left.set(out.species.id, turn);
      left.delete(came.species.id);
    }
    // (those still away at the end have waited too)
    const last = steps[steps.length - 1].turn;
    for (const turn of left.values()) longest = Math.max(longest, last - turn);
    judged++;
    if (firstOn.size !== E) late.push(`seed ${seed}: ${E - firstOn.size} of ${E} never on`);
    if (Math.max(...firstOn.values()) > spare + 3) late.push(`seed ${seed}: first on at turn ${Math.max(...firstOn.values())}, over ${spare + 3}`);
    if (longest > 2 * spare + 3) late.push(`seed ${seed}: away ${longest} turns, over ${2 * spare + 3}`);
    // In time: the first turn, then every turn at its longest.
    const bound = turnAfter(island, 0) + (spare + 3) * TURNS.every * (1 + TURNS.jitter);
    if (Math.max(...firstTime.values()) > bound) late.push(`seed ${seed}: first on at ${Math.max(...firstTime.values())} s, over ${bound} s`);
  }
  expect(judged).toBeGreaterThan(50);
  expect(late).toEqual([]);
});

test("the demo Home: a varied opening cast, and over 30 turns at least 6 models, at most one generic and two heroes or more nearly always; everyone within 14 minutes", () => {
  const residents = demoHome();
  const E = eligibleOf(residents).length;
  expect(E).toBe(23);
  const { opening, steps } = visit(residents, 30);
  const models = opening.shown.map((s) => s.model);
  expect(new Set(models).size).toBe(models.length);
  expect(new Set(models).size).toBeGreaterThanOrEqual(7);
  expect(opening.shown.filter((s) => roleIn(s) === 'generic').length).toBeLessThanOrEqual(1);
  expect(opening.shown.filter((s) => roleIn(s) === 'hero').length).toBeGreaterThanOrEqual(2);
  expect(new Set(models.filter(isVivid)).size).toBeGreaterThanOrEqual(2);
  // Different-looking animals, not one shape over and over: the reef manta or the dolphin pod (both logged here) among them, and no
  // more than two shark-shaped models (base fb227db's cast opened with four: the oceanic whitetip, grey reef, whale and whitetip reef).
  const shapes = models.map((model) => BODY_SHAPES[model]);
  expect(shapes.some((shape) => shape === 'ray' || shape === 'mammal')).toBe(true);
  expect(shapes.filter((shape) => shape === 'shark').length).toBeLessThanOrEqual(2);
  expect(steps).toHaveLength(30);
  const good = steps.filter(({ after }) => new Set(after.shown.map((s) => s.model)).size >= 6
    && after.shown.filter((s) => roleIn(s) === 'generic').length <= 1 && after.shown.filter((s) => roleIn(s) === 'hero').length >= 2);
  expect(good.length / steps.length).toBeGreaterThanOrEqual(.9);
  // Never two of the octopus model (the demo Home logs three octopuses drawn with it), nor any other model of a species' own, nor a
  // row of generic fish: over a long visit too (a second of a model only ever comes when a species is due, and here none needs to).
  const long = visit(residents, 200);
  expect(long.steps).toHaveLength(200);
  for (const { after } of long.steps) {
    expect(after.shown.filter((s) => s.model === 'day-octopus').length).toBeLessThanOrEqual(1);
    const own = after.shown.filter((s) => roleIn(s) !== 'generic').map((s) => s.model);
    expect(new Set(own).size).toBe(own.length);
    expect(after.shown.filter((s) => roleIn(s) === 'generic').length).toBeLessThanOrEqual(1);
  }
  // Every one of the 23 on within E - 8 + 3 turns, under 14 minutes.
  const seen = new Set(ids(opening.shown));
  const allOn = steps.find(({ came }) => { seen.add(came.species.id); return seen.size === E; })!;
  expect(allOn.turn).toBeLessThanOrEqual(E - MAX_ANIMATED + 3);
  expect(allOn.time).toBeLessThan(14 * 60);
});

test('the opening cast varies its body shapes before following the collection order: no third shark while a ray, a mammal or a fish waits', () => {
  const residents = ([['oceanic-whitetip', 'shark'], ['grey-reef-shark', 'shark'], ['whale-shark', 'shark'], ['tiger-shark', 'shark'], ['lemon-shark', 'shark'],
    ['galapagos-shark', 'shark'], ['reef-manta', 'ray'], ['bottlenose-dolphin', 'mammal'], ['hawksbill-turtle', 'turtle'], ['king-angelfish', 'fish'],
    ['mola-mola', 'fish'], ['napoleon-wrasse', 'fish'], ['giant-moray', 'fish']] as const).map(([id, category]) => entry(id, category));
  const shapes = startLineup(residents).shown.map((s) => BODY_SHAPES[s.model]);
  expect(shapes).toHaveLength(MAX_ANIMATED);
  expect(shapes.filter((shape) => shape === 'shark').length).toBeLessThanOrEqual(2);
  expect(shapes).toContain('ray');
  expect(shapes).toContain('mammal');
  expect(shapes).toContain('turtle');
  // The weights: a shape not on the island yet counts for it, a third of one against it (on islands otherwise alike: characters, no hero).
  const stage = (...models: Swimmer['model'][]) => sizeUp(models.map((model, lane) => ({ species: entry(model, 'shark').species, model, lane })));
  const lemon = entry('lemon-shark', 'shark');
  expect(castScore(lemon, 'lemon-shark', stage('mola-mola'), 0) - castScore(lemon, 'lemon-shark', stage('mola-mola', 'whitetip-reef-shark'), 0)).toBe(CAST.newShape);
  expect(castScore(lemon, 'lemon-shark', stage('whitetip-reef-shark'), 0) - castScore(lemon, 'lemon-shark', stage('whitetip-reef-shark', 'blacktip-reef-shark'), 0))
    .toBe(CAST.thirdShape);
});

test('the casting director favours vivid backs: they come on before plainer animals of the same role and shape, wherever they are in the collection', () => {
  // Seven plain fish characters, then three vivid ones last.
  const plain = ['mola-mola', 'great-barracuda', 'king-angelfish', 'napoleon-wrasse', 'goliath-grouper', 'lionfish', 'blue-tang'];
  const vivid = ['garibaldi', 'leafy-seadragon', 'clownfish'];
  for (const id of [...plain, ...vivid]) {
    expect(castRole(marineModelFor(entry(id, 'fish').species)!, id)).toBe('character');
    expect(BODY_SHAPES[marineModelFor(entry(id, 'fish').species)!]).toBe('fish');
    expect(isVivid(marineModelFor(entry(id, 'fish').species)!)).toBe(vivid.includes(id));
  }
  const residents = [...plain, ...vivid].map((id) => entry(id, 'fish'));
  const opening = ids(startLineup(residents).shown);
  for (const id of vivid) expect(opening).toContain(id);
  // Otherwise equal, a vivid back scores CAST.vivid more.
  const stage = sizeUp([{ species: entry('king-angelfish', 'fish').species, model: 'king-angelfish', lane: 0 }]);
  expect(castScore(entry('garibaldi', 'fish'), 'garibaldi', stage, 2) - castScore(entry('lionfish', 'fish'), 'lionfish', stage, 2)).toBe(CAST.vivid);
});

test('the composition holds wherever the collection allows it, over a long visit too (three turns for each species)', () => {
  const weak: string[] = [];
  let judged = 0;
  // (seeds 15, 347 and 369 once lost their heroes for stretches of a long visit: a hero made way for a non-hero)
  for (const seed of [...Array.from({ length: 60 }, (_, k) => 100 + k), 15, 347, 369]) {
    const residents = eligibleOf(seeded(seed, 9 + Math.floor(variation(seed, 1) * 40)));
    if (residents.length <= MAX_ANIMATED) continue;
    const swimmers = residents.map((r) => ({ species: r.species, model: marineModelFor(r.species)!, lane: 0 }));
    // Allowed: seven species neither generic nor beyond two of the reef's own, eight models (one of them a generic's), four heroes.
    const plain = swimmers.filter((s) => roleIn(s) !== 'generic');
    const placeable = plain.filter((s) => !reefBound(s.model)).length + Math.min(2, plain.filter((s) => reefBound(s.model)).length);
    const models = new Set(plain.map((s) => s.model)).size + (swimmers.some((s) => roleIn(s) === 'generic') ? 1 : 0);
    if (placeable < 7 || models < 8 || swimmers.filter((s) => roleIn(s) === 'hero').length < 4) continue;
    judged++;
    const { steps } = visit(residents, Math.max(30, 3 * residents.length), seed % 5);
    const good = steps.filter(({ after }) => new Set(after.shown.map((s) => s.model)).size >= 6
      && after.shown.filter((s) => roleIn(s) === 'generic').length <= 1 && after.shown.filter((s) => roleIn(s) === 'hero').length >= 2);
    if (good.length < .9 * steps.length) weak.push(`seed ${seed}: ${good.length} of ${steps.length} turns`);
  }
  expect(judged).toBeGreaterThan(30);
  expect(weak).toEqual([]);
});

test('a hero leaves only after 2 x every on the island, and only while another hero waits (or more than heroesMost are on)', () => {
  const wrong: string[] = [];
  let heroLeaves = 0;
  for (const [seed, residents] of [[-1, demoHome()], ...Array.from({ length: 40 }, (_, k) => [k, seeded(200 + k, 15 + k)] as const)] as const) {
    const eligible = eligibleOf(residents as DexEntry[]);
    const { steps } = visit(residents as DexEntry[], 40);
    for (const { turn, out, before } of steps) {
      if (roleIn(out) !== 'hero') continue;
      heroLeaves++;
      const since = Object.hasOwn(before.since, out.species.id) ? before.since[out.species.id] : 0;
      if (onIslandFor(since, turn) < TURNS.heroStay * TURNS.every) wrong.push(`seed ${seed} turn ${turn}: ${out.species.id} left early`);
      const busy = new Set(ids(lineupSwimmers(before)));
      const heroWaiting = eligible.some((r) => !busy.has(r.species.id) && castRole(marineModelFor(r.species)!, r.species.id) === 'hero');
      const crowded = before.shown.filter((s) => roleIn(s) === 'hero').length > CAST.heroesMost;
      // (or nobody else could have made way: every species on the island a hero)
      const allHeroes = before.shown.every((s) => roleIn(s) === 'hero');
      if (!(heroWaiting || crowded || allHeroes)) wrong.push(`seed ${seed} turn ${turn}: ${out.species.id} left with no hero waiting`);
      // On the demo Home, strictly while another hero waits.
      if (seed === -1 && !heroWaiting) wrong.push(`demo Home turn ${turn}: ${out.species.id} left with no hero waiting`);
    }
  }
  expect(heroLeaves).toBeGreaterThan(50);
  expect(wrong).toEqual([]);
  // The least time on the island counts the long first turn of a visit, and every later one at its shortest.
  expect(onIslandFor(0, 1)).toBeCloseTo(TURNS.every * TURNS.first);
  expect(onIslandFor(0, 1)).toBeLessThan(TURNS.heroStay * TURNS.every);
  expect(onIslandFor(0, 2)).toBeGreaterThanOrEqual(TURNS.heroStay * TURNS.every);
  expect(onIslandFor(4, 6)).toBeLessThan(TURNS.heroStay * TURNS.every);
  expect(onIslandFor(4, 7)).toBeGreaterThanOrEqual(TURNS.heroStay * TURNS.every);
});

test('determinism: the same collection gives the same opening cast, lanes and turns', () => {
  for (const residents of [demoHome(), seeded(7, 30), seeded(8, 12)]) {
    const a = visit(residents, 30), b = visit(residents.map((r) => ({ ...r })), 30);
    expect(a.opening.shown.map((s) => [s.species.id, s.lane])).toEqual(b.opening.shown.map((s) => [s.species.id, s.lane]));
    expect(a.steps.map(({ out, came }) => [out.species.id, came.species.id, came.lane])).toEqual(b.steps.map(({ out, came }) => [out.species.id, came.species.id, came.lane]));
  }
});

test('who comes on next is what the turn brings, worked out once for each lineup, collection and kept species', () => {
  const residents = demoHome();
  let lineup = startLineup(residents);
  for (let turn = 0; turn < 12; turn++) {
    const next = comesNext(lineup, residents), taken = takeTurn(lineup, residents);
    expect(next).toEqual(taken.shown[taken.shown.length - 1]);
    // Asked again (a render): the same answer, not worked out again.
    expect(comesNext(lineup, residents)).toBe(next);
    lineup = ageLineup(taken, TURNS.every);
  }
  // Another collection, or another species kept, is worked out afresh.
  const fewer = residents.filter((r) => r.species.id !== comesNext(lineup, residents)!.species.id);
  expect(comesNext(lineup, fewer)?.species.id).not.toBe(comesNext(lineup, residents)!.species.id);
  const kept = [lineup.shown[0].species.id];
  expect(comesNext(lineup, residents, kept)).toEqual(lineupSwimmers(takeTurn(lineup, residents, kept)).filter((s) => !s.leaving).at(-1));
  // Everyone fits: no one comes.
  const few = residents.slice(0, 5);
  expect(comesNext(startLineup(few), few)).toBeNull();
});

test('small collections: 0, 1, 3 and 8 species all swim, in collection order, with no turns; 9 take turns, one away at a time; an empty island stays empty', () => {
  for (const n of [0, 1, 3, 8]) {
    const residents = seeded(11, 60).filter((r) => !swimsInSchool(r.species.id)).slice(0, n);
    const lineup = startLineup(residents);
    expect(lineup.shown).toEqual(pickSwimmers(residents));
    expect(lineup.shown).toHaveLength(n);
    expect(takeTurn(lineup, residents)).toBe(lineup);
    expect(syncLineup(lineup, residents)).toBe(lineup);
  }
  expect(lineupSwimmers(startLineup([]))).toEqual([]);
  const nine = seeded(12, 60).filter((r) => !swimsInSchool(r.species.id)).slice(0, 9);
  const { opening, steps } = visit(nine, 18);
  expect(opening.shown).toHaveLength(MAX_ANIMATED);
  expect(steps).toHaveLength(18);
  // With one place short, the one away comes back at the next turn: every species away for one turn at a time.
  for (const [k, { came }] of steps.entries()) if (k > 0) expect(came.species.id).toBe(steps[k - 1].out.species.id);
  expect(new Set([...ids(opening.shown), ...steps.map(({ came }) => came.species.id)]).size).toBe(9);
});

test('turns keep a new discovery on the island, and follow the collection: everyone fits, a deletion, a new species', () => {
  const residents = seeded(21, 24);
  // A small collection fits: no turns.
  const few = startLineup(residents.slice(0, 5));
  expect(takeTurn(few, residents.slice(0, 5))).toBe(few);
  // The featured new species is on the island as the visit begins, and never the one to leave, though it came last.
  const featured = residents[residents.length - 1].species.id;
  let lineup = startLineup(residents, MAX_ANIMATED, [featured]);
  expect(ids(lineup.shown)).toContain(featured);
  for (let turn = 0; turn < 30; turn++) {
    const next = takeTurn(lineup, residents, [featured]);
    expect(ids(next.leaving.map((l) => l.swimmer))).not.toContain(featured);
    lineup = ageLineup(next, TURNS.leave);
    expect(ids(lineup.shown)).toContain(featured);
  }
  // Nothing changed: the same lineup.
  expect(syncLineup(lineup, residents)).toBe(lineup);
  // A species deleted is gone at once, and another takes its place; the others keep their lanes.
  const gone = lineup.shown[2].species.id, rest = residents.filter((r) => r.species.id !== gone);
  const synced = syncLineup(lineup, rest);
  expect(ids(synced.shown)).not.toContain(gone);
  expect(ids(lineupSwimmers(synced))).not.toContain(gone);
  expect(synced.shown).toHaveLength(MAX_ANIMATED);
  for (const s of lineup.shown) if (s.species.id !== gone) expect(synced.shown.find((t) => t.species.id === s.species.id)?.lane).toBe(s.lane);
  // A new discovery featured on a full island comes on, and one of the others leaves (never another featured one).
  const added = [...rest, entry('fish-new', 'fish')], withNew = syncLineup(synced, added, MAX_ANIMATED, ['fish-new', featured]);
  expect(ids(withNew.shown)).toContain('fish-new');
  expect(withNew.shown).toHaveLength(MAX_ANIMATED);
  expect(withNew.leaving).toHaveLength(synced.leaving.length + 1);
  const out = withNew.leaving[withNew.leaving.length - 1].swimmer;
  expect([featured, 'fish-new']).not.toContain(out.species.id);
  expect(lineupSwimmers(withNew).find((s) => s.species.id === out.species.id)?.leaving).toBe(true);
  // Its lane is held while it swims off, then free again.
  expect(ageLineup(withNew, TURNS.leave - 1).leaving.map((l) => l.swimmer)).toContain(out);
  expect(ageLineup(withNew, TURNS.leave).leaving.map((l) => l.swimmer)).not.toContain(out);
});

test('the island guide: on show and waiting are every species that swims at the island, each once; one called in comes on at once (the casting director picking who makes way), and stays while it is featured', () => {
  for (const seed of [3, 8, 21]) {
    const residents = seeded(seed, 14 + seed), eligible = eligibleSwimmers(residents);
    expect(eligible.map((r) => r.species.id)).toEqual(eligibleOf(residents).map((r) => r.species.id));
    let lineup = startLineup(residents);
    for (let turn = 0; turn < 6; turn++) {
      const waiting = waitingOf(lineup, eligible);
      // Between them, everyone; nobody twice.
      const all = [...ids(lineup.shown), ...waiting.map((r) => r.species.id)];
      expect(new Set(all).size).toBe(all.length);
      expect(new Set(all)).toEqual(new Set(eligible.map((r) => r.species.id)));
      // Those swimming off at the end of their turn are waiting again.
      for (const l of lineup.leaving) expect(waiting.map((r) => r.species.id)).toContain(l.swimmer.species.id);
      lineup = takeTurn(lineup, residents);
    }
    // Calling one in: it is the island's featured species, on show in the next lineup, someone else leaving to make way.
    const called = waitingOf(lineup, eligible).find((r) => !lineup.leaving.some((l) => l.swimmer.species.id === r.species.id))!.species.id;
    const synced = syncLineup(lineup, residents, MAX_ANIMATED, [called]);
    expect(ids(synced.shown)).toContain(called);
    expect(synced.shown).toHaveLength(MAX_ANIMATED);
    expect(synced.leaving).toHaveLength(lineup.leaving.length + 1);
    expect(waitingOf(synced, eligible).map((r) => r.species.id)).not.toContain(called);
    // While it is featured, no turn takes it off; once it is not, it takes its turn like anyone else.
    let kept = synced;
    for (let turn = 0; turn < 3 * eligible.length; turn++) {
      kept = ageLineup(takeTurn(kept, residents, [called]), TURNS.leave);
      expect(ids(kept.shown)).toContain(called);
    }
    let free = kept, gone = false;
    for (let turn = 0; turn < 3 * eligible.length && !gone; turn++) { free = ageLineup(takeTurn(free, residents), TURNS.leave); gone = !ids(free.shown).includes(called); }
    expect(gone).toBe(true);
  }
});

test('the timing: the first turn after a minute or more on show on every island, then one every 31.5 to 52.5 s; a leaver is gone before its lane is reused', () => {
  for (let island = 0; island < 40; island++) {
    expect(turnAfter(island, 0)).toBeGreaterThanOrEqual(60);
    expect(turnAfter(island, 0)).toBeLessThanOrEqual(TURNS.every * (TURNS.first + .5));
    for (let turns = 1; turns < 40; turns++) {
      expect(turnAfter(island, turns)).toBeGreaterThanOrEqual(31);
      expect(turnAfter(island, turns)).toBeLessThanOrEqual(53);
    }
  }
  expect(TURNS.every).toBe(42);
  // Home's island, the first: base fb227db's first turn came 22.9 s in.
  expect(turnAfter(0, 0)).toBeGreaterThan(60);
  // A departure is over (gone from the motion) before its lane is free again: DEPART_LIMIT + DEPART_SINK in marine-motion.ts.
  // (they are not exported, so read from the source: each on its own, whatever the line looks like)
  const source = readFileSync(join(__dirname, '../marine-motion.ts'), 'utf8');
  const constant = (name: string) => {
    const found = new RegExp(`\\b${name}\\s*=\\s*([\\d.]+)`).exec(source);
    if (!found) throw new Error(`${name} is no longer a number in marine-motion.ts: TURNS.leave must stay above the longest departure (DEPART_LIMIT + DEPART_SINK s); check it against the new code and update this test`);
    return Number(found[1]);
  };
  expect(TURNS.leave).toBeGreaterThan(constant('DEPART_LIMIT') + constant('DEPART_SINK'));
  // And before the next turn could reuse it.
  expect(TURNS.leave).toBeLessThan(TURNS.every * (1 - TURNS.jitter));
});

test('exact species receive distinct art before family fallbacks', () => {
  const residents = [entry('whale-shark', 'shark'), entry('tiger-shark', 'shark'), entry('great-white-shark', 'shark'), entry('other-shark', 'shark'), entry('reef-manta', 'ray'), entry('other-ray', 'ray')];
  expect(pickSwimmers(residents).map((s) => s.model)).toEqual(['whale-shark', 'tiger-shark', 'great-white-shark', 'shark', 'reef-manta', 'manta']);
  expect(marineModelFor(entry('unknown-turtle', 'turtle').species)).toBeNull();
});

test('logged tuna swim in the school, never also as single fish; a fish without a model of its own keeps the family’s', () => {
  const residents = [entry('a-fish-without-one', 'fish'), entry('yellowfin-tuna', 'fish'), entry('whale-shark', 'shark'), entry('dogtooth-tuna', 'fish'), entry('moorish-idol', 'fish')];
  expect(pickSwimmers(residents)).toEqual([
    { species: residents[0].species, model: 'reef-fish', lane: 0 },
    { species: residents[2].species, model: 'whale-shark', lane: 1 },
    { species: residents[4].species, model: 'moorish-idol', lane: 2 },
  ]);
  expect(swimsInSchool('yellowfin-tuna')).toBe(true);
  expect(swimsInSchool('dogtooth-tuna')).toBe(true);
  expect(swimsInSchool('ribbon-eel')).toBe(false);
  // Seen alone (the close-up), a tuna is its own model.
  expect(marineModelFor(residents[1].species)).toBe('yellowfin-tuna');
  expect(marineModelFor(residents[3].species)).toBe('dogtooth-tuna');
  expect(marineModelFor('fish')).toBe('reef-fish');
});

test('a collection of only tuna is shown by the school: not an empty ocean, no swimmers, and paging counts only animals of their own', () => {
  const tuna = [entry('yellowfin-tuna', 'fish')];
  expect(noneSwim(tuna)).toBe(false);
  expect(pickSwimmers(tuna)).toEqual([]);
  expect(swimmerPages(tuna)).toBe(1);
  expect(noneSwim([])).toBe(true);
  const crowd = [...Array.from({ length: MAX_ANIMATED }, (_, i) => entry(`fish-${i}`, 'fish')), entry('dogtooth-tuna', 'fish'), entry('yellowfin-tuna', 'fish')];
  expect(swimmerPages(crowd)).toBe(1);
  expect(pickSwimmers(crowd).map((s) => s.species.id)).toEqual(Array.from({ length: MAX_ANIMATED }, (_, i) => `fish-${i}`));
});

test('a tap on the school opens one tuna species: the logged one, preferring the species it is drawn after', () => {
  expect(schoolSpeciesFor([])).toBe('yellowfin-tuna');
  expect(schoolSpeciesFor([entry('clownfish', 'fish')])).toBe('yellowfin-tuna');
  expect(schoolSpeciesFor([entry('dogtooth-tuna', 'fish')])).toBe('dogtooth-tuna');
  expect(schoolSpeciesFor([entry('dogtooth-tuna', 'fish'), entry('yellowfin-tuna', 'fish')])).toBe('yellowfin-tuna');
});

test('the school swims only once a tuna is logged', () => {
  expect(hasSchool([])).toBe(false);
  expect(hasSchool([entry('clownfish', 'fish'), entry('whale-shark', 'shark')])).toBe(false);
  expect(hasSchool([entry('yellowfin-tuna', 'fish')])).toBe(true);
  expect(hasSchool([entry('clownfish', 'fish'), entry('dogtooth-tuna', 'fish')])).toBe(true);
});

test('with the school left out, tuna swim as single fish again', () => {
  const size = TUNA_SCHOOL.size;
  TUNA_SCHOOL.size = 0;
  try {
    expect(swimsInSchool('yellowfin-tuna')).toBe(false);
    expect(pickSwimmers([entry('yellowfin-tuna', 'fish')]).map((s) => s.model)).toEqual(['yellowfin-tuna']);
  } finally {
    TUNA_SCHOOL.size = size;
  }
});

test('hammerheads and dolphins swim as their own models, the great hammerhead and the spinner dolphin included', () => {
  expect(marineModelFor(entry('scalloped-hammerhead', 'shark').species)).toBe('scalloped-hammerhead');
  expect(marineModelFor(entry('bottlenose-dolphin', 'mammal').species)).toBe('bottlenose-dolphin');
  // The great hammerhead and the spinner dolphin have models of their own, no longer their relatives'.
  expect(marineModelFor(entry('great-hammerhead', 'shark').species)).toBe('great-hammerhead');
  expect(marineModelFor(entry('spinner-dolphin', 'mammal').species)).toBe('spinner-dolphin');
  expect(speciesMarineModel('great-hammerhead')).toBe('great-hammerhead');
  expect(speciesMarineModel('spinner-dolphin')).toBe('spinner-dolphin');
  expect(speciesMarineModel('scalloped-hammerhead')).toBe('scalloped-hammerhead');
  // A squid without a model (none in the catalogue now) stays off the island, so a collection of it alone leaves the ocean empty.
  expect(marineModelFor(entry('a-squid-without-one', 'cephalopod').species)).toBeNull();
  expect(noneSwim([entry('a-squid-without-one', 'cephalopod')])).toBe(true);
  expect(pickSwimmers([entry('a-squid-without-one', 'cephalopod'), entry('spinner-dolphin', 'mammal'), entry('great-hammerhead', 'shark')]).map((s) => s.model))
    .toEqual(['spinner-dolphin', 'great-hammerhead']);
});

test("the Open Ocean's whales, whitetip, leatherback and oceanic manta swim as their own models", () => {
  const ocean = [entry('humpback-whale', 'mammal'), entry('sperm-whale', 'mammal'), entry('oceanic-whitetip', 'shark'),
    entry('leatherback-turtle', 'turtle'), entry('oceanic-manta', 'ray')];
  for (const { species } of ocean) {
    expect(marineModelFor(species)).toBe(species.id);
    expect(speciesMarineModel(species.id)).toBe(species.id);
  }
  expect(noneSwim([entry('humpback-whale', 'mammal')])).toBe(false);
  expect(pickSwimmers(ocean).map((s) => s.model)).toEqual(['humpback-whale', 'sperm-whale', 'oceanic-whitetip', 'leatherback-turtle', 'oceanic-manta']);
  // The olive ridley has its own model (other turtles still have none); the reef manta is not the oceanic's.
  expect(marineModelFor(entry('olive-ridley-turtle', 'turtle').species)).toBe('olive-ridley-turtle');
  expect(speciesMarineModel('olive-ridley-turtle')).toBe('olive-ridley-turtle');
  expect(marineModelFor(entry('unknown-turtle', 'turtle').species)).toBeNull();
  expect(marineModelFor(entry('reef-manta', 'ray').species)).toBe('reef-manta');
});

test('the reef species swim as their own models, and so does every other octopus, cuttlefish and squid, and the nautilus', () => {
  expect(marineModelFor(entry('day-octopus', 'cephalopod').species)).toBe('day-octopus');
  expect(marineModelFor(entry('giant-cuttlefish', 'cephalopod').species)).toBe('giant-cuttlefish');
  expect(marineModelFor(entry('giant-moray', 'fish').species)).toBe('giant-moray');
  for (const id of ['giant-pacific-octopus', 'blue-ringed-octopus', 'mimic-octopus', 'coconut-octopus', 'broadclub-cuttlefish', 'flamboyant-cuttlefish', 'bigfin-reef-squid', 'bobtail-squid', 'chambered-nautilus']) {
    expect(marineModelFor(entry(id, 'cephalopod').species)).toBe(id);
    expect(speciesMarineModel(id)).toBe(id);
    expect(islandPresence(entry(id, 'cephalopod').species)).toBe('animal');
  }
  expect(marineModelFor(entry('green-moray', 'fish').species)).toBe('green-moray');
  expect(speciesMarineModel('green-moray')).toBe('green-moray');
  // The ribbon eel has its own; a fish without one (none in the catalogue now) keeps the fish family's; any other animal without one has none.
  expect(marineModelFor(entry('ribbon-eel', 'fish').species)).toBe('ribbon-eel');
  expect(marineModelFor(entry('a-fish-without-one', 'fish').species)).toBe('reef-fish');
  expect(marineModelFor(entry('a-squid-without-one', 'cephalopod').species)).toBeNull();
  expect(islandPresence(entry('a-squid-without-one', 'cephalopod').species)).toBeNull();
  // One species, one animal: each logged reef species takes one place among the island's animals.
  expect(pickSwimmers([entry('day-octopus', 'cephalopod'), entry('mimic-octopus', 'cephalopod'), entry('green-moray', 'fish')]).map((s) => [s.species.id, s.model]))
    .toEqual([['day-octopus', 'day-octopus'], ['mimic-octopus', 'mimic-octopus'], ['green-moray', 'green-moray']]);
});

test('the six newer species swim as their own models, and so do chevron barracuda; the mammals and jellies without one stay off the island', () => {
  expect(marineModelFor(entry('great-barracuda', 'fish').species)).toBe('great-barracuda');
  expect(marineModelFor(entry('sailfish', 'fish').species)).toBe('sailfish');
  expect(marineModelFor(entry('clownfish', 'fish').species)).toBe('clownfish');
  expect(marineModelFor(entry('california-sea-lion', 'mammal').species)).toBe('california-sea-lion');
  expect(marineModelFor(entry('spotted-eagle-ray', 'ray').species)).toBe('spotted-eagle-ray');
  expect(marineModelFor(entry('golden-jellyfish', 'other').species)).toBe('golden-jellyfish');
  expect(marineModelFor(entry('chevron-barracuda', 'fish').species)).toBe('chevron-barracuda');
  expect(speciesMarineModel('chevron-barracuda')).toBe('chevron-barracuda');
  // Other jellies are not golden: still no model of their own.
  expect(islandPresence(entry('moon-jellyfish', 'other').species)).toBeNull();
});

test("the Kelp Forest's seal, otter, garibaldi, seadragons and orca swim as their own models; their relatives borrow one", () => {
  for (const [id, category] of [['harbor-seal', 'mammal'], ['sea-otter', 'mammal'], ['garibaldi', 'fish'], ['leafy-seadragon', 'fish'], ['weedy-seadragon', 'fish'], ['orca', 'mammal']] as const) {
    expect(marineModelFor(entry(id, category).species)).toBe(id);
    expect(speciesMarineModel(id)).toBe(id);
  }
  // The wolf eel has its own too, no longer the giant moray's. A sea snake, the one reptile beside the iguana with one, swims as itself.
  expect(marineModelFor(entry('wolf-eel', 'fish').species)).toBe('wolf-eel');
  expect(marineModelFor(entry('banded-sea-krait', 'reptile').species)).toBe('banded-sea-krait');
  // The giant sea bass and the stonefish have models of their own.
  expect(marineModelFor(entry('giant-sea-bass', 'fish').species)).toBe('giant-sea-bass');
  expect(marineModelFor(entry('stonefish', 'fish').species)).toBe('stonefish');
});
