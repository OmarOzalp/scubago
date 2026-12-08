/**
 * The casting director's roles and colours (docs/island-cast.md): who is a generic family animal, a hero or a character, and whose
 * back is vivid. The lists in swimming.ts and marine-vividness.ts are judgement calls; these tests pin them to the data they come from.
 */
import { expect, jest, test } from '@jest/globals';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { CATALOG } from '@/lib/catalog';
import { GROUP_SIZES } from '@/lib/marine-groups';
import { MOVEMENT } from '@/lib/marine-motion';
import { BACK_SATURATION, isVivid, VIVID_SATURATION } from '@/lib/marine-vividness';
import { BIG_MODELS, BODY_SHAPES, castRole, MARINE_MODELS, marineModelFor, reefBound, speciesMarineModel, TURTLE_MODELS, type BodyShape, type MarineModel } from '@/lib/swimming';

// tap-target.ts measures bodies with three.js, whose ESM entry is outside the Expo Jest transform: only its sizes are wanted here.
jest.mock('three', () => ({ Box3: class {}, Vector3: class {} }));
const { MARINE_SIZE } = require('@/components/home/three/tap-target') as { MARINE_SIZE: Record<MarineModel, number> };

const MODELS_DIR = join(__dirname, '../../../assets/models/marine');
const FAMILY: readonly MarineModel[] = ['shark', 'manta', 'reef-fish'];

test('every model is drawn and steered, once in the list', () => {
  expect(new Set(MARINE_MODELS).size).toBe(MARINE_MODELS.length);
  for (const model of MARINE_MODELS) {
    expect(MARINE_SIZE[model]).toBeGreaterThan(0);
    expect(MOVEMENT[model]).toBeDefined();
    expect(existsSync(join(MODELS_DIR, `${model}.glb`))).toBe(true);
  }
  expect(Object.keys(MOVEMENT).sort()).toEqual([...MARINE_MODELS].sort());
});

test('the big animals are those drawn 2 units long or more, or steered with a half-length of 1 or more', () => {
  const big = MARINE_MODELS.filter((model) => MARINE_SIZE[model] >= 2 || MOVEMENT[model].halfLength >= 1);
  expect([...BIG_MODELS].sort()).toEqual(big.sort());
});

test('the role table: every model has exactly one role, generic first, then hero, then character', () => {
  // Each model as the species it is named for (the family models as any species of their family).
  const table: Record<MarineModel, ReturnType<typeof castRole>> = {
    shark: 'generic', manta: 'generic', 'reef-fish': 'generic',
    'whale-shark': 'hero', 'tiger-shark': 'hero', 'great-white-shark': 'hero', 'scalloped-hammerhead': 'hero', 'reef-manta': 'hero',
    'mola-mola': 'character', 'green-turtle': 'hero', 'bottlenose-dolphin': 'hero',
    'day-octopus': 'character', 'giant-cuttlefish': 'character', 'giant-moray': 'character',
    'great-barracuda': 'character', sailfish: 'hero', 'california-sea-lion': 'hero', 'spotted-eagle-ray': 'hero', 'golden-jellyfish': 'hero', clownfish: 'character',
    'humpback-whale': 'hero', 'sperm-whale': 'hero', 'oceanic-whitetip': 'hero', 'leatherback-turtle': 'hero', 'oceanic-manta': 'hero',
    'harbor-seal': 'character', 'sea-otter': 'hero', garibaldi: 'character', 'leafy-seadragon': 'character', orca: 'hero',
    'marine-iguana': 'character', 'galapagos-shark': 'hero', 'thresher-shark': 'hero', 'giant-trevally': 'hero', 'king-angelfish': 'character',
    dugong: 'character', sawfish: 'hero', 'lemon-shark': 'hero', 'southern-stingray': 'character', tarpon: 'hero',
    'grey-reef-shark': 'hero', 'blacktip-reef-shark': 'character', 'whitetip-reef-shark': 'character', 'hawksbill-turtle': 'hero',
    'napoleon-wrasse': 'character', 'bumphead-parrotfish': 'hero',
    'sand-tiger-shark': 'hero', 'loggerhead-turtle': 'hero', 'goliath-grouper': 'character', lionfish: 'character', batfish: 'character',
    'bull-shark': 'hero', 'bull-ray': 'character', 'cownose-ray': 'hero',
    'nurse-shark': 'hero', 'zebra-shark': 'hero', 'tasselled-wobbegong': 'character',
  };
  expect(Object.keys(table).sort()).toEqual([...MARINE_MODELS].sort());
  for (const model of MARINE_MODELS) {
    const role = castRole(model, model);
    expect([role, model]).toEqual([table[model], model]);
    // Exactly one: the precedence is whole (a family model is generic even where the hero's rules hold for it).
    const generic = FAMILY.includes(model);
    const hero = !generic && (MARINE_SIZE[model] >= 2 || MOVEMENT[model].halfLength >= 1 || TURTLE_MODELS.has(model) || Object.hasOwn(GROUP_SIZES, model));
    expect(role).toBe(generic ? 'generic' : hero ? 'hero' : 'character');
  }
});

test('every catalogue species drawn with a family model is generic, whatever its size or group', () => {
  const family = CATALOG.filter((s) => FAMILY.includes(marineModelFor(s) as MarineModel));
  expect(family.length).toBeGreaterThan(30);
  for (const species of family) expect([species.id, castRole(marineModelFor(species)!, species.id)]).toEqual([species.id, 'generic']);
  // The family shark and manta are big, and the pygmy sweeper and raccoon butterflyfish swim in groups: still generic.
  expect(BIG_MODELS.has('shark')).toBe(true);
  expect(Object.hasOwn(GROUP_SIZES, 'pygmy-sweeper')).toBe(true);
  expect(castRole('reef-fish', 'pygmy-sweeper')).toBe('generic');
  expect(castRole('reef-fish', 'raccoon-butterflyfish')).toBe('generic');
});

test('the four turtles are heroes (the olive ridley with them), and a species in a group is a hero on a borrowed model', () => {
  expect([...TURTLE_MODELS].sort()).toEqual(['green-turtle', 'hawksbill-turtle', 'leatherback-turtle', 'loggerhead-turtle']);
  for (const id of ['green-turtle', 'hawksbill-turtle', 'loggerhead-turtle', 'leatherback-turtle', 'olive-ridley-turtle']) {
    expect(castRole(marineModelFor({ id, category: 'turtle' })!, id)).toBe('hero');
  }
  // The chevron barracuda schools (the great barracuda hunts alone); the circular batfish schools round wrecks.
  expect(castRole('great-barracuda', 'chevron-barracuda')).toBe('hero');
  expect(castRole('great-barracuda', 'great-barracuda')).toBe('character');
  expect(castRole('batfish', 'circular-batfish')).toBe('hero');
  // Every catalogue species with a model has a role, and its own model's role unless it swims in a group.
  for (const species of CATALOG) {
    const model = marineModelFor(species);
    if (!model) continue;
    const own = speciesMarineModel(species.id);
    if (own && !Object.hasOwn(GROUP_SIZES, species.id)) expect(castRole(model, species.id)).toBe(castRole(own, own));
  }
});

test("body shapes: each model's is its species' family, as drawn (the sawfish, a ray, swims with a shark's body)", () => {
  expect(Object.keys(BODY_SHAPES).sort()).toEqual([...MARINE_MODELS].sort());
  const byFamily: Record<string, BodyShape> = { shark: 'shark', ray: 'ray', turtle: 'turtle', mammal: 'mammal', cephalopod: 'cephalopod', fish: 'fish', other: 'jellyfish', reptile: 'iguana' };
  const drawnAs: Partial<Record<MarineModel, BodyShape>> = { sawfish: 'shark' };
  for (const species of CATALOG) {
    const own = speciesMarineModel(species.id);
    if (own) expect([own, BODY_SHAPES[own]]).toEqual([own, drawnAs[own] ?? byFamily[species.category]]);
  }
  expect([BODY_SHAPES.shark, BODY_SHAPES.manta, BODY_SHAPES['reef-fish']]).toEqual(['shark', 'ray', 'fish']);
  // A borrowed model's shape is the lender's: the angelshark lies on the sand drawn as the southern stingray.
  expect(BODY_SHAPES[marineModelFor({ id: 'angelshark', category: 'shark' })!]).toBe('ray');
});

test('the reef-bound are the reef-life kinds', () => {
  expect(MARINE_MODELS.filter(reefBound).sort()).toEqual(['clownfish', 'day-octopus', 'giant-cuttlefish', 'giant-moray']);
  expect(MARINE_MODELS.filter((model) => MOVEMENT[model].habitat && MOVEMENT[model].habitat !== 'open-water').sort())
    .toEqual(MARINE_MODELS.filter(reefBound).sort());
});

test('back colours: every measured id is a model with its art, every species model is measured, and the vivid ones are the warm, gold and blue', () => {
  for (const id of Object.keys(BACK_SATURATION)) {
    expect(MARINE_MODELS).toContain(id);
    expect(existsSync(join(MODELS_DIR, `${id}.glb`))).toBe(true);
  }
  for (const model of MARINE_MODELS) if (!FAMILY.includes(model)) expect([model, BACK_SATURATION[model] !== undefined]).toEqual([model, true]);
  for (const model of FAMILY) expect(isVivid(model)).toBe(false);
  expect(VIVID_SATURATION).toBe(.35);
  expect(MARINE_MODELS.filter(isVivid).sort()).toEqual([
    'california-sea-lion', 'clownfish', 'cownose-ray', 'day-octopus', 'garibaldi', 'giant-cuttlefish', 'golden-jellyfish', 'green-turtle',
    'hawksbill-turtle', 'leafy-seadragon', 'lemon-shark', 'loggerhead-turtle', 'sailfish', 'sand-tiger-shark', 'tasselled-wobbegong',
    'thresher-shark', 'zebra-shark',
  ]);
});
