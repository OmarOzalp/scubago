import { expect, test } from '@jest/globals';
import { MARINE_SHADOW, marineShadow, SHADOW_SLANT } from '../marine-shadow';
import { OCEAN } from '../ocean';

test('an animal on the bottom of the shallows casts its darkest, tightest shadow', () => {
  const { opacity, scale } = marineShadow(0, .4, 1);
  expect(opacity).toBeCloseTo(MARINE_SHADOW.opacity, 6);
  expect(scale).toBe(1);
  // Lying on it (its lowest point a hair under the drawn bottom) is the same.
  expect(marineShadow(-.05, .4, 1)).toEqual({ opacity, scale });
});

test('the higher it swims, the paler and wider its shadow, until it is gone', () => {
  let last = marineShadow(0, .4, 1);
  for (let height = .1; height <= MARINE_SHADOW.reach + .001; height += .1) {
    const shadow = marineShadow(height, .4, 1);
    expect(shadow.opacity).toBeLessThan(last.opacity + 1e-9);
    expect(shadow.scale).toBeGreaterThanOrEqual(last.scale);
    last = shadow;
  }
  expect(marineShadow(MARINE_SHADOW.reach, .4, 1).opacity).toBe(0);
  expect(marineShadow(MARINE_SHADOW.reach, .4, 1).scale).toBeCloseTo(1 + MARINE_SHADOW.spread, 6);
});

test('none over deep water, nor for an animal out of sight on a dive', () => {
  expect(marineShadow(0, MARINE_SHADOW.deep[1], 1).opacity).toBe(0);
  expect(marineShadow(0, 3, 1).opacity).toBe(0);
  expect(marineShadow(0, (MARINE_SHADOW.deep[0] + MARINE_SHADOW.deep[1]) / 2, 1).opacity).toBeGreaterThan(0);
  expect(marineShadow(0, .4, 0).opacity).toBe(0);
  expect(marineShadow(0, .4, .5).opacity).toBeCloseTo(MARINE_SHADOW.opacity / 2, 6);
});

test('shadows fall away from the sun', () => {
  const [x, y, z] = OCEAN.sun;
  // A point `h` above the ground lands where the sun's ray through it meets the ground: away from the sun.
  expect(Math.sign(SHADOW_SLANT.x)).toBe(-Math.sign(x));
  expect(Math.sign(SHADOW_SLANT.z)).toBe(-Math.sign(z));
  expect(SHADOW_SLANT.x * y).toBeCloseTo(-x, 6);
});
