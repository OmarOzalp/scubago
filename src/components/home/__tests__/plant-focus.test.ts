import { expect, jest, test } from '@jest/globals';
import { createMovers, clearMovers } from '../three/kelp-movers';

// The uniform needs only Vector4.set. The real Three materials run in verify-warm-up.mjs.
jest.mock('three', () => ({
  Vector4: class {
    constructor(x: number, y: number, z: number, w: number) { this.set(x, y, z, w); }
    set(x: number, y: number, z: number, w: number) { Object.assign(this, { x, y, z, w }); }
  },
}));

const pose = { x: 2, y: .2, z: 4, heading: Math.PI / 2, pitch: 0 };

test('foreground vegetation follows the selected body through a dive and a vertical breach', () => {
  const { focus, value } = createMovers();
  const { uPlantBody: body, uPlantSpine: spine } = focus.uniforms;
  expect(spine.value.w).toBe(0);
  focus.follow('shark', pose, -1, 1, 1.15, .45, 1);
  expect(body.value.y).toBeCloseTo(-.8);
  expect(spine.value.x).toBeGreaterThan(.8);
  expect(spine.value.z).toBeCloseTo(0);
  focus.follow('shark', { ...pose, pitch: -Math.PI / 2 }, 0, 1, 1.15, .45, 1);
  expect(spine.value.x).toBeCloseTo(0);
  expect(spine.value.y).toBeGreaterThan(.8);
  expect(value.every(v => v.w === 0)).toBe(true);
  focus.follow('shark', pose, -2, 0, 1.15, .45, 1);
  expect(spine.value.w).toBeLessThan(.01);
});

test('switching cards, closing them and leaving an island release the canopy', () => {
  const movers = createMovers(), focus = movers.focus;
  const spine = focus.uniforms.uPlantSpine.value;
  focus.follow('shark', pose, -1, 1, 1, .5, 1);
  expect(spine.w).toBeGreaterThan(.99);
  focus.follow('otter', pose, -1, 1, .5, .2, .02);
  expect(spine.w).toBeLessThan(.2);
  focus.release(.1);
  expect(spine.w).toBeGreaterThan(0);
  focus.release(2);
  expect(spine.w).toBe(0);
  focus.follow('otter', pose, -1, 1, .5, .2, 1);
  clearMovers(movers);
  expect(spine.w).toBe(0);
});
