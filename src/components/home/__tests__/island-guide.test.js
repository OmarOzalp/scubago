import { beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { guideFor, guideLine, IslandGuide, IslandGuideChip } from '../island-guide';
import { foundIslands, islandOf, islandResidents, residentsOf } from '@/lib/archipelago';
import { CATALOG_BY_ID } from '@/lib/catalog';
import { isMacroSpecies } from '@/lib/macro-life';
import { buildDemoLog } from '@/lib/demo-log';
import { deriveHome } from '@/lib/home';
import { createMarineMotion } from '@/lib/marine-motion';
import { eligibleSwimmers, marineModelFor, MAX_ANIMATED, startLineup, swimsInSchool, syncLineup, takeTurn, TURNS } from '@/lib/swimming';

jest.mock('@/global.css', () => ({}));

/** The demo diver's Home island (more species than it shows at once, a tuna among them, and small creatures on the reef), and every species they have logged. */
const demo = (island = 'coral-reef') => {
  const home = deriveHome(buildDemoLog('2026-12-07').sightings, CATALOG_BY_ID);
  return { residents: islandResidents(home.residents, island), found: new Set(home.residents.map((r) => r.species.id)), all: home.residents };
};
/** The demo diver's with one more, a species with a picture only: every one they have logged is drawn in the water now, but the catalogue may name another first. */
const withUndrawn = () => {
  const { residents, found } = demo(), feather = { ...residents[0], species: { ...residents[0].species, id: 'feather-star', commonName: 'Feather Star', category: 'other' } };
  return { residents: [...residents, feather], found: new Set([...found, 'feather-star']) };
};
const ids = (entries) => entries.map((r) => r.species.id);

beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; });

test('the guide’s counts are the lineup’s and the island’s: on show, waiting their turn, on the reef, and still to find, one island’s species both', () => {
  const { residents, found } = demo(), eligible = eligibleSwimmers(residents);
  expect(eligible.length).toBeGreaterThan(MAX_ANIMATED);
  // The demo's small creatures live at Home's island (Black Sand Bay's: it has no island of its own).
  const reef = residents.filter((r) => isMacroSpecies(r.species.id));
  expect(reef.length).toBeGreaterThan(0);
  let lineup = startLineup(residents);
  for (let turn = 0; turn < 5; turn++) {
    const guide = guideFor('coral-reef', residents, lineup, found);
    // On show: the lineup's, and the tuna the school shows; waiting: every other species that swims, those swimming off among them; on the
    // reef, the small creatures.
    const school = residents.filter((r) => swimsInSchool(r.species.id));
    expect(ids(guide.onShow)).toEqual([...lineup.shown.map((s) => s.species.id), ...ids(school)]);
    expect(new Set([...ids(guide.onShow), ...ids(guide.waiting)])).toEqual(new Set([...ids(eligible), ...ids(school)]));
    expect(ids(guide.onReef)).toEqual(ids(reef));
    expect(guide.here).toBe(eligible.length + school.length + reef.length + guide.illustrated.length);
    // Every animal drawn at the island is in the guide, once (illustrated species have a separate row).
    const drawn = residents.filter((r) => marineModelFor(r.species) || swimsInSchool(r.species.id) || isMacroSpecies(r.species.id));
    expect(ids([...guide.onShow, ...guide.waiting, ...guide.onReef]).sort()).toEqual(ids(drawn).sort());
    // Still to find: of the species that live at the island (the areas islandOf brings to it: at Home's, the Coral Reef, the Open Ocean and
    // Black Sand Bay), those the catalog has and nobody has logged, area by area, each the same as its set in the field guide still lists.
    expect(guide.areas.map((a) => a.id)).toEqual(['coral-reef', 'open-ocean', 'black-sand-bay']);
    for (const area of guide.areas) expect(area.toFind).toBe(residentsOf(area.id).filter((id) => CATALOG_BY_ID.has(id) && !found.has(id)).length);
    const lives = [...CATALOG_BY_ID.keys()].filter((id) => islandOf(id) === 'coral-reef');
    expect(guide.toFind).toBe(lives.filter((id) => !found.has(id)).length);
    expect(guide.toFind).toBe(guide.areas.reduce((sum, a) => sum + a.toFind, 0));
    lineup = takeTurn(lineup, residents);
  }
  // Another island: its own area alone (the Kelp Forest has an island of its own), and no small creatures.
  const kelp = demo('kelp-forest');
  expect(foundIslands(kelp.all)).toContain('kelp-forest');
  const forest = guideFor('kelp-forest', kelp.residents, undefined, kelp.found);
  expect(forest.areas.map((a) => a.id)).toEqual(['kelp-forest']);
  expect(forest.toFind).toBe(residentsOf('kelp-forest').filter((id) => !kelp.found.has(id)).length);
  expect(forest.onReef).toEqual([]);
  // Nothing left to find at an island: no areas.
  const everyone = new Set([...CATALOG_BY_ID.keys()]);
  expect(guideFor('coral-reef', residents, undefined, everyone)).toMatchObject({ toFind: 0, areas: [] });
  // Before the scene has said who is on: the cast a visit opens with.
  expect(guideFor('coral-reef', residents, undefined, found)).toEqual(guideFor('coral-reef', residents, startLineup(residents), found));
  // The chip's line, and with nothing left to find.
  expect(guideLine({ here: 9, toFind: 4 })).toBe('9 logged · 4 to find');
  expect(guideLine({ here: 9, toFind: 0 })).toBe('9 logged · all found');
});

test('the guide is pictures and names, one button for every animal on the island: follow one on show, call one in, go to one on the reef, open an area’s set', async () => {
  const { residents, found } = withUndrawn(), guide = guideFor('coral-reef', residents, startLineup(residents), found);
  const onFollow = jest.fn(), onCallIn = jest.fn(), onFind = jest.fn(), onSpecies = jest.fn();
  let root;
  await act(async () => { root = create(<IslandGuide data={guide} onFollow={onFollow} onCallIn={onCallIn} onFind={onFind} onSpecies={onSpecies} />); });
  const buttons = root.root.findAll((node) => node.type === 'View' && (node.props.accessibilityRole === 'button' || node.props.accessibilityRole === 'link'));
  const labels = buttons.map((b) => b.props.accessibilityLabel);
  // A screen reader reaches every animal that lives here, once: the small creatures on the reef too.
  for (const entry of [...guide.onShow, ...guide.waiting, ...guide.onReef]) expect(labels.filter((l) => l.startsWith(`${entry.species.commonName},`))).toHaveLength(1);
  expect(buttons).toHaveLength(guide.here + guide.areas.length);
  for (const button of buttons) expect(StyleSheet.flatten(button.props.style).minHeight ?? 0).toBeGreaterThanOrEqual(44);
  const press = (label) => root.root.find((node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function').props.onPress();
  await act(async () => press(`${guide.onShow[0].species.commonName}, swimming now. Follow it`));
  expect(onFollow).toHaveBeenCalledWith(guide.onShow[0].species.id);
  await act(async () => press(`${guide.waiting[0].species.commonName}, waiting its turn. Call it in`));
  expect(onCallIn).toHaveBeenCalledWith(guide.waiting[0].species.id);
  await act(async () => press(`${guide.onReef[0].species.commonName}, on the reef. Zoom in on it`));
  expect(onFollow).toHaveBeenLastCalledWith(guide.onReef[0].species.id);
  await act(async () => press(`${guide.illustrated[0].species.commonName}. Open species page`));
  expect(onSpecies).toHaveBeenCalledWith(guide.illustrated[0].species.id);
  // Each area still to find opens its own set, whose “still to find” is the count it says.
  for (const area of guide.areas) {
    await act(async () => press(`${area.toFind} still to find in the ${area.name}. Open them in the field guide`));
    expect(onFind).toHaveBeenLastCalledWith(area.id);
  }
  // No sentences: short row labels, and each area's name and count, besides the animals' names.
  const words = root.root.findAll((node) => node.type === 'Text').map((node) => [node.props.children].flat().join(''));
  const names = new Set([...guide.onShow, ...guide.waiting, ...guide.onReef, ...guide.illustrated].map((r) => r.species.commonName));
  expect(words.filter((text) => !names.has(text))).toEqual(['Swimming now', 'Waiting their turn', 'On the reef', 'In the field guide', 'Still to find', ...guide.areas.flatMap((a) => [a.name, String(a.toFind)])]);
  // The chip: one line, a button that says what it opens.
  const onPress = jest.fn();
  await act(async () => { root = create(<IslandGuideChip data={guide} open={false} onPress={onPress} />); });
  const chip = root.root.find((node) => node.props.accessibilityRole === 'button' && node.type === 'View');
  expect(chip.props.accessibilityLabel).toBe(`${guide.here} animals logged, ${guide.toFind} still to find. Island guide`);
  expect(chip.props.accessibilityState).toEqual({ expanded: false });
  expect(root.root.findAll((node) => node.type === 'Text').map((node) => node.props.children)).toEqual([guideLine(guide)]);
});

test('a species called in comes on at once and swims into view within one transition (DEPART_LIMIT + 7 s at most), staying while it is featured', () => {
  const { residents } = demo(), eligible = eligibleSwimmers(residents);
  const lineup = startLineup(residents), waiting = eligible.filter((r) => !lineup.shown.some((s) => s.species.id === r.species.id));
  for (const entry of waiting.slice(0, 4)) {
    const id = entry.species.id, synced = syncLineup(lineup, residents, MAX_ANIMATED, [id]);
    const comes = synced.shown.find((s) => s.species.id === id);
    expect(comes).toBeDefined();
    // The swimming as the scene has it: those on show, then the newcomer joining as a turn's does (from the open sea, beyond the view).
    const members = lineup.shown.map((s) => ({ model: s.model, lane: s.lane, speciesId: s.species.id }));
    const motion = createMarineMotion(members, 1, { seed: .37 });
    for (let i = 0; i < 60; i++) motion.step(1 / 60, true);
    const out = synced.leaving[synced.leaving.length - 1].swimmer;
    motion.depart(out.lane, { aspect: 420 / 390 });
    expect(motion.add({ model: comes.model, lane: comes.lane, speciesId: id }, { aspect: 420 / 390 })).toBe(true);
    let t = 0;
    while (motion.arrival(comes.lane) && motion.arrival(comes.lane).stage !== 'arrived' && t < 60) { motion.step(1 / 60, true); t += 1 / 60; }
    // (marine-motion.ts DEPART_LIMIT: a leaver is gone by 24 s; the newcomer is on show by then, and 7 s more at the most)
    expect(t).toBeLessThanOrEqual(24 + 7);
    expect(motion.dive(comes.lane).opacity).toBeGreaterThan(.5);
    // While featured, it is kept on the island at every turn.
    let kept = synced;
    for (let turn = 0; turn < 10; turn++) {
      kept = takeTurn(kept, residents, [id]);
      expect(kept.shown.some((s) => s.species.id === id)).toBe(true);
      kept = { ...kept, leaving: kept.leaving.map((l) => ({ ...l, left: l.left - TURNS.leave })).filter((l) => l.left > 0) };
    }
  }
});

test('Home and Explorer count every discovery, including animals with only a field guide illustration', () => {
  const { residents, found } = withUndrawn();
  const guide = guideFor('coral-reef', residents, undefined, found);
  expect(guide.here).toBe(residents.length);
  expect(guide.illustrated.length).toBeGreaterThan(0);
  expect([...guide.onShow, ...guide.waiting, ...guide.onReef, ...guide.illustrated].map(r => r.species.id).sort())
    .toEqual(residents.map(r => r.species.id).sort());
});
