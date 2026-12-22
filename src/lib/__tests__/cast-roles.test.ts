/**
 * The casting director's roles and colours (docs/island-cast.md): who is a generic family animal, a hero or a character, and whose
 * back is vivid. The lists in swimming.ts and marine-vividness.ts are judgement calls; these tests pin them to the data they come from.
 */
import { expect, jest, test } from '@jest/globals';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CATALOG } from '@/lib/catalog';
import { GROUP_SIZES } from '@/lib/marine-groups';
import { MOVEMENT } from '@/lib/marine-motion';
import { OCEAN } from '@/lib/ocean';
import { BACK_COLOUR, colourStrength, hueOf, isVivid, VIVID_STRENGTH, WATER_HUES } from '@/lib/marine-vividness';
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
    'nurse-shark': 'hero', 'zebra-shark': 'hero', 'tasselled-wobbegong': 'character', 'blue-shark': 'hero', 'common-minke-whale': 'hero', 'short-finned-pilot-whale': 'hero', 'west-indian-manatee': 'character', 'common-dolphin': 'hero', 'basking-shark': 'hero', 'spinner-dolphin': 'hero', 'great-hammerhead': 'hero', 'shortfin-mako': 'hero', 'silvertip-shark': 'hero', 'olive-ridley-turtle': 'hero', 'weedy-seadragon': 'character', 'giant-sea-bass': 'character', 'bat-ray': 'character', 'silky-shark': 'hero', 'angelshark': 'character', 'queen-angelfish': 'character', 'emperor-angelfish': 'character', 'moorish-idol': 'character', 'french-angelfish': 'character', 'blue-tang': 'character', 'bluespotted-ribbontail-ray': 'character', 'yellow-boxfish': 'character', 'clown-triggerfish': 'character', 'porcupinefish': 'character', 'stoplight-parrotfish': 'character', 'oriental-sweetlips': 'character', 'star-puffer': 'character', 'queen-triggerfish': 'character', 'masked-butterflyfish': 'character', 'sea-goldie': 'character', 'yellowhead-jawfish': 'character', 'mandarinfish': 'character', 'stonefish': 'character', 'leaf-scorpionfish': 'character', 'giant-frogfish': 'character', 'crocodilefish': 'character', 'flying-gurnard': 'character', 'munks-devil-ray': 'character', 'marbled-ray': 'character', 'giant-guitarfish': 'character', 'marbled-electric-ray': 'character', 'lingcod': 'character', 'pygmy-sweeper': 'hero', 'longnose-hawkfish': 'character', 'trumpetfish': 'character', 'titan-triggerfish': 'character', 'picasso-triggerfish': 'character', 'raccoon-butterflyfish': 'hero', 'bluestreak-cleaner-wrasse': 'character',
    'yellowfin-tuna': 'character', 'dogtooth-tuna': 'character', 'ribbon-eel': 'character', 'garden-eel': 'character', 'common-seahorse': 'character',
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
  // (none is left: every shark, ray and fish in the catalogue has its own model or a close relative's; one added without comes back here)
  expect(family.map((s) => s.id)).toEqual([]);
  for (const species of family) expect([species.id, castRole(marineModelFor(species)!, species.id)]).toEqual([species.id, 'generic']);
  // The family shark and manta are big, and a schooling species drawn with the family reef fish (the chevron barracuda is the example) is still generic.
  expect(BIG_MODELS.has('shark')).toBe(true);
  expect(Object.hasOwn(GROUP_SIZES, 'chevron-barracuda')).toBe(true);
  expect(castRole('reef-fish', 'chevron-barracuda')).toBe('generic');
  // The pygmy sweeper and raccoon butterflyfish swim in groups and have models of their own: heroes.
  expect(castRole('pygmy-sweeper', 'pygmy-sweeper')).toBe('hero');
  expect(castRole('raccoon-butterflyfish', 'raccoon-butterflyfish')).toBe('hero');
});

test('the five turtles are heroes, and a species in a group is a hero on a borrowed model', () => {
  expect([...TURTLE_MODELS].sort()).toEqual(['green-turtle', 'hawksbill-turtle', 'leatherback-turtle', 'loggerhead-turtle', 'olive-ridley-turtle']);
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

test("body shapes: each model's is its species' family, as drawn (the sawfish and the giant guitarfish, rays, are drawn with a shark's body)", () => {
  expect(Object.keys(BODY_SHAPES).sort()).toEqual([...MARINE_MODELS].sort());
  const byFamily: Record<string, BodyShape> = { shark: 'shark', ray: 'ray', turtle: 'turtle', mammal: 'mammal', cephalopod: 'cephalopod', fish: 'fish', other: 'jellyfish', reptile: 'iguana' };
  const drawnAs: Partial<Record<MarineModel, BodyShape>> = { sawfish: 'shark', 'giant-guitarfish': 'shark' };
  for (const species of CATALOG) {
    const own = speciesMarineModel(species.id);
    if (own) expect([own, BODY_SHAPES[own]]).toEqual([own, drawnAs[own] ?? byFamily[species.category]]);
  }
  expect([BODY_SHAPES.shark, BODY_SHAPES.manta, BODY_SHAPES['reef-fish']]).toEqual(['shark', 'ray', 'fish']);
  // A borrowed model's shape is the lender's: the bowmouth guitarfish lies on the sand drawn as the southern stingray.
  expect(BODY_SHAPES[marineModelFor({ id: 'bowmouth-guitarfish', category: 'ray' })!]).toBe('ray');
});

test('the reef-bound are the reef-life kinds', () => {
  expect(MARINE_MODELS.filter(reefBound).sort()).toEqual(['clownfish', 'common-seahorse', 'day-octopus', 'garden-eel', 'giant-cuttlefish', 'giant-moray']);
  expect(MARINE_MODELS.filter((model) => MOVEMENT[model].habitat && MOVEMENT[model].habitat !== 'open-water').sort())
    .toEqual(MARINE_MODELS.filter(reefBound).sort());
});

/**
 * A model's back colour as marine-vividness.ts measures it: the mean vertex colour (COLOR_0, linear) of the vertices whose normal
 * points up (y over .6), in sRGB.
 */
function measureBack(file: string): [number, number, number] | null {
  const glb = readFileSync(file);
  const length = glb.readUInt32LE(12), json = JSON.parse(glb.subarray(20, 20 + length).toString()), bin = 20 + length + 8;
  const read = (index: number, i: number, k: number) => {
    const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView];
    const size = ({ 5126: 4, 5123: 2, 5122: 2, 5121: 1, 5120: 1 } as Record<number, number>)[accessor.componentType];
    const width = ({ VEC4: 4, VEC3: 3, VEC2: 2, SCALAR: 1 } as Record<string, number>)[accessor.type];
    const at = bin + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0) + i * (view.byteStride || width * size) + k * size;
    switch (accessor.componentType) {
      case 5126: return glb.readFloatLE(at);
      case 5123: return glb.readUInt16LE(at) / (accessor.normalized ? 65535 : 1);
      case 5122: return accessor.normalized ? Math.max(-1, glb.readInt16LE(at) / 32767) : glb.readInt16LE(at);
      case 5121: return glb[at] / (accessor.normalized ? 255 : 1);
      default: return accessor.normalized ? Math.max(-1, glb.readInt8(at) / 127) : glb.readInt8(at);
    }
  };
  const sum = [0, 0, 0];
  let n = 0;
  for (const mesh of json.meshes) for (const { attributes } of mesh.primitives) {
    if (attributes.COLOR_0 === undefined || attributes.NORMAL === undefined) continue;
    for (let i = 0; i < json.accessors[attributes.COLOR_0].count; i++) {
      if (read(attributes.NORMAL, i, 1) < .6) continue;
      for (let k = 0; k < 3; k++) sum[k] += read(attributes.COLOR_0, i, k);
      n++;
    }
  }
  const sRGB = (c: number) => (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
  return n ? sum.map((c) => sRGB(c / n)) as [number, number, number] : null;
}

test('back colours: every species model is measured, as its art is now; the family models carry none', () => {
  expect(Object.keys(BACK_COLOUR).sort()).toEqual(MARINE_MODELS.filter((model) => !FAMILY.includes(model)).sort());
  for (const model of MARINE_MODELS) {
    const measured = measureBack(join(MODELS_DIR, `${model}.glb`));
    if (FAMILY.includes(model)) { expect([model, measured]).toEqual([model, null]); continue; }
    // (checked in to the nearest 1/255)
    const hex = BACK_COLOUR[model]!, kept = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    for (let k = 0; k < 3; k++) expect([model, Math.abs(kept[k] - measured![k]) <= .5 / 255 + 1e-9]).toEqual([model, true]);
  }
});

test("vivid backs: strong colour, not of the water's hues; the orange, gold and warm brown animals, not the dark or blue ones", () => {
  for (const model of FAMILY) expect(isVivid(model)).toBe(false);
  expect(VIVID_STRENGTH).toBe(.27);
  expect(colourStrength('#808080')).toBe(0);
  expect(colourStrength('#ff0000')).toBe(1);
  expect([hueOf('#ff0000'), hueOf('#00ff00'), hueOf('#0000ff'), hueOf('#45D3CA')].map(Math.round)).toEqual([0, 120, 240, 176]);
  expect(MARINE_MODELS.filter(isVivid).sort()).toEqual([
    'clownfish', 'common-seahorse', 'day-octopus', 'french-angelfish', 'garibaldi', 'giant-cuttlefish', 'giant-frogfish', 'golden-jellyfish', 'hawksbill-turtle', 'leaf-scorpionfish', 'leafy-seadragon', 'lemon-shark',
    'loggerhead-turtle', 'masked-butterflyfish', 'moorish-idol', 'pygmy-sweeper', 'raccoon-butterflyfish', 'sea-goldie', 'weedy-seadragon', 'yellow-boxfish',
  ]);
  // Saturated but dark, or of the water's own blue, they would not pop out: the zebra shark's brown, the thresher's navy.
  for (const model of ['zebra-shark', 'thresher-shark', 'california-sea-lion', 'cownose-ray'] as const) expect(isVivid(model)).toBe(false);
  expect(colourStrength(BACK_COLOUR['zebra-shark']!)).toBeLessThan(VIVID_STRENGTH);
  const thresher = hueOf(BACK_COLOUR['thresher-shark']!);
  expect(thresher).toBeGreaterThan(WATER_HUES[0]);
  expect(thresher).toBeLessThan(WATER_HUES[1]);
  // The water's hues hold every palette's (ocean.ts): from the green-teal shallows to the open ocean's deep blue.
  const waters = Object.values(OCEAN.palettes).flatMap((water) => [water.shallow, water.mid, water.deep]).map(hueOf);
  expect(waters.length).toBeGreaterThan(10);
  for (const hue of waters) {
    expect(hue).toBeGreaterThan(WATER_HUES[0]);
    expect(hue).toBeLessThan(WATER_HUES[1]);
  }
});
