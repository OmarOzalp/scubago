import { describe, expect, jest, test } from '@jest/globals';
import type { Object3D } from 'three';
import { ANIMAL_LOOK, animalGrade, animalLook, CLOSE_UP, gradeOf, NO_GRADE, PROP_LOOK } from '../three/animal-shading';
import { CLOSE_UP_KEY, standardizeVertexColors } from '../three/marine-colors';

// Three 0.186's ESM entry is outside this Expo Jest transform: a BufferAttribute that keeps its array, item size and normalized flag stands in for it.
jest.mock('three', () => {
  class BufferAttribute {
    constructor(array: ArrayLike<number>, itemSize: number, normalized = false) { Object.assign(this, { array, itemSize, normalized }); }
    getX(i: number) { return this.read(i, 0); }
    getY(i: number) { return this.read(i, 1); }
    getZ(i: number) { return this.read(i, 2); }
    read(i: number, k: number) { const a = (this as unknown as { array: ArrayLike<number>; itemSize: number; normalized: boolean }); const v = a.array[i * a.itemSize + k]; return a.normalized ? v / 65535 : v; }
  }
  return { BufferAttribute };
});
const { BufferAttribute } = jest.requireMock('three') as { BufferAttribute: new (array: ArrayLike<number>, itemSize: number, normalized?: boolean) => unknown };

type Attribute = { array: ArrayLike<number>; itemSize: number; normalized: boolean };
/** A mesh with `count` vertices and, if given, a color attribute; the root walks its meshes. */
const mesh = (count: number, color?: Attribute, geometry = { attributes: { position: { count }, ...(color ? { color } : {}) } as Record<string, unknown>, setAttribute(name: string, attribute: unknown) { this.attributes[name] = attribute; } }) => ({ isMesh: true, geometry });
const rootOf = (...meshes: ReturnType<typeof mesh>[]) => ({ traverse: (visit: (o: unknown) => void) => { visit({}); meshes.forEach(visit); } }) as unknown as Object3D;
const colors = (m: ReturnType<typeof mesh>) => m.geometry.attributes.color as Attribute;

test('a mesh with no vertex colors gets white and opaque ones, as a 16-bit normalized attribute', () => {
  const eye = mesh(3);
  standardizeVertexColors(rootOf(eye));
  const color = colors(eye);
  expect(color.itemSize).toBe(4);
  expect(color.normalized).toBe(true);
  expect(color.array).toBeInstanceOf(Uint16Array);
  expect(Array.from(color.array)).toEqual(Array(12).fill(65535));
});

test('red, green and blue stay exactly as they are and an alpha of 1 is added', () => {
  const body = mesh(2, { array: new Uint16Array([1, 2, 3, 400, 500, 600]), itemSize: 3, normalized: true });
  standardizeVertexColors(rootOf(body));
  expect(colors(body).itemSize).toBe(4);
  expect(Array.from(colors(body).array)).toEqual([1, 2, 3, 65535, 400, 500, 600, 65535]);
});

test('colors inside an interleaved buffer (how a parsed model has them) are copied out raw, stride and offset respected, and stay 16-bit', () => {
  const data = { array: new Uint16Array([9, 9, 1, 2, 3, 9, 9, 4, 5, 6, 8]), stride: 5 };
  const body = mesh(2, { array: data.array, itemSize: 3, normalized: true, isInterleavedBufferAttribute: true, offset: 2, data } as unknown as Attribute);
  standardizeVertexColors(rootOf(body));
  expect(colors(body).array).toBeInstanceOf(Uint16Array);
  expect(colors(body).normalized).toBe(true);
  expect(Array.from(colors(body).array)).toEqual([1, 2, 3, 65535, 4, 5, 6, 65535]);
});

test('colors that are already red, green, blue and alpha (the jellyfish) are left alone', () => {
  const jelly = { array: new Uint16Array([9, 8, 7, 6]), itemSize: 4, normalized: true };
  const m = mesh(1, jelly);
  standardizeVertexColors(rootOf(m));
  expect(colors(m)).toBe(jelly);
});

test('float colors are read as floats and stay floats', () => {
  const m = mesh(2, new BufferAttribute(new Float32Array([.25, .5, .75, 1, 0, .125]), 3, false) as Attribute);
  standardizeVertexColors(rootOf(m));
  expect(colors(m).array).toBeInstanceOf(Float32Array);
  expect(colors(m).normalized).toBe(false);
  expect(Array.from(colors(m).array)).toEqual([.25, .5, .75, 1, 1, 0, .125, 1]);
});

test('a geometry shared by several meshes is converted once, and things that are not meshes are skipped', () => {
  const shared = mesh(1);
  const again = { isMesh: true, geometry: shared.geometry };
  const spy = jest.spyOn(shared.geometry, 'setAttribute');
  standardizeVertexColors(rootOf(shared, again as unknown as ReturnType<typeof mesh>));
  expect(spy).toHaveBeenCalledTimes(1);
});

// The grade each model takes in the water (animal-shading.ts): a grade only, never a recolour, and the one its look says it has.
describe('a model\'s grade in the water', () => {
  const GREYS = ['shark', 'grey-reef-shark', 'blacktip-reef-shark', 'humpback-whale', 'orca', 'bottlenose-dolphin'] as const;
  const SLATES = ['oceanic-whitetip', 'great-white-shark', 'tiger-shark', 'scalloped-hammerhead', 'bull-shark'] as const;
  const DARKS = ['manta', 'reef-manta', 'oceanic-manta', 'sperm-whale'] as const;
  const COLOURFUL = ['garibaldi', 'clownfish', 'king-angelfish', 'reef-fish', 'lionfish', 'green-turtle', 'hawksbill-turtle'] as const;
  const PLAIN = ['day-octopus', 'mola-mola', 'giant-moray'] as const;

  test('grey and slate sharks, the whales and the dolphins take contrast, light and a little of their own colour, and less of the water\'s', () => {
    for (const model of [...GREYS, ...SLATES, ...DARKS]) {
      const [saturation, contrast, brightness, water] = animalGrade(model);
      // (over a third more would turn a brown-grey shark orange, and more contrast than this blackens a back)
      expect(saturation).toBeGreaterThanOrEqual(1.15);
      expect(saturation).toBeLessThanOrEqual(1.33);
      expect(contrast).toBeGreaterThanOrEqual(1.4);
      expect(contrast).toBeLessThanOrEqual(1.6);
      expect(brightness).toBeGreaterThanOrEqual(1.05);
      expect(brightness).toBeLessThanOrEqual(1.5);
      expect(water).toBeGreaterThanOrEqual(.5);
      expect(water).toBeLessThan(1);
    }
    // The slate-backed sharks, no paler than the deep water, take the most light; the paler grey ones less.
    for (const slate of SLATES) for (const grey of GREYS) expect(animalGrade(slate)[2]).toBeGreaterThan(animalGrade(grey)[2]);
  });

  test('the colourful fish and turtles take a little more of their own colour and less of the water\'s, no more light', () => {
    for (const model of COLOURFUL) {
      const [saturation, contrast, brightness, water] = animalGrade(model);
      expect(saturation).toBeGreaterThanOrEqual(1.1);
      expect(saturation).toBeLessThanOrEqual(1.25);
      expect(contrast).toBe(1);
      expect(brightness).toBe(1);
      expect(water).toBeGreaterThanOrEqual(.5);
      expect(water).toBeLessThan(1);
    }
  });

  test('the whale shark, its back as dark as the deep water, takes the most light, and enough contrast that its spots stay the brightest of it', () => {
    const [saturation, contrast, brightness, water] = animalGrade('whale-shark');
    expect(saturation).toBeLessThanOrEqual(1.33);
    expect(contrast).toBeGreaterThanOrEqual(1.5);
    expect(contrast).toBeLessThanOrEqual(1.7);
    for (const model of [...GREYS, ...SLATES, ...DARKS]) expect(brightness).toBeGreaterThan(animalGrade(model)[2]);
    // At 2.7 its whole back went a pale grey.
    expect(brightness).toBeLessThanOrEqual(2.4);
    expect(water).toBeLessThan(1);
  });

  test('a model with nothing of its own, a prop and no model are drawn as painted', () => {
    expect([...NO_GRADE]).toEqual([1, 1, 1, 1]);
    for (const model of PLAIN) expect(animalGrade(model)).toBe(NO_GRADE);
    expect(animalGrade()).toBe(NO_GRADE);
    expect(gradeOf(PROP_LOOK)).toBe(NO_GRADE);
    expect(gradeOf(ANIMAL_LOOK)).toBe(NO_GRADE);
    expect(gradeOf(undefined)).toBe(NO_GRADE);
  });

  test('the look a model\'s material carries says whose grade it is', () => {
    for (const model of [...GREYS, ...SLATES, ...DARKS, 'whale-shark', ...COLOURFUL, ...PLAIN] as const) {
      expect(gradeOf(animalLook(model))).toBe(animalGrade(model));
      // (made once: every material of the model carries the very same look)
      expect(animalLook(model)).toBe(animalLook(model));
    }
  });
});

// The close-up's stage (/inspect: animal-shading.ts, CLOSE_UP): sunlit water fading to deep blue, with the animal lit by the water's key light.
describe('the close-up\'s stage', () => {
  /** CIE L* of an sRGB hex colour. */
  const lightness = (hex: string) => {
    const lin = (c: number) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const y = .2126 * r + .7152 * g + .0722 * b;
    return y > .008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  };

  test('its own program, one for every animal: marine-animal-v2 (v1 was lit by the sun alone)', () => {
    expect(CLOSE_UP_KEY).toBe('marine-animal-v2');
  });

  test('the water round the animal is pale enough for a grey shark, a dark manta or an orange clownfish to stand 15 L* clear of it; sunlit above, deep blue below', () => {
    const water = lightness(CLOSE_UP.water);
    // (a grey shark's body is about L* 40 to 60, a clownfish's orange about 60: its p50 well under the water's less 15)
    expect(water).toBeGreaterThanOrEqual(80);
    expect(lightness(CLOSE_UP.sunlit)).toBeGreaterThan(water);
    expect(lightness(CLOSE_UP.deep)).toBeLessThan(water - 25);
    // (the sand is lit: paler than the deep blue it fades into)
    expect(lightness(CLOSE_UP.sand)).toBeGreaterThan(lightness(CLOSE_UP.deep) + 25);
    // (the rim a pale tint, at part of the water's strength; slow caustics, gentler than the ocean's .42)
    expect(lightness(CLOSE_UP.rimTint)).toBeGreaterThan(90);
    expect(CLOSE_UP.rim).toBeGreaterThan(0);
    expect(CLOSE_UP.rim).toBeLessThanOrEqual(1);
    expect(CLOSE_UP.caustics[0]).toBeLessThan(.42);
    expect(CLOSE_UP.caustics[2]).toBeLessThan(.55);
  });
});
