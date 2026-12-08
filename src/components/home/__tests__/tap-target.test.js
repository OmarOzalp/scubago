import { beforeEach, expect, jest, test } from '@jest/globals';

// Three 0.186's ESM entry is outside this Expo Jest transform: a box that counts how often a body is measured stands in for it.
const mockMeasured = jest.fn();
jest.mock('three', () => {
  class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } }
  class Box3 {
    setFromObject(object) { mockMeasured(object); this.size = object.size; this.middle = object.middle; return this; }
    getCenter(target) { Object.assign(target, this.middle); return target; }
    getSize(target) { Object.assign(target, this.size); return target; }
  }
  return { Box3, Vector3 };
});
jest.mock('@/lib/reef-life', () => ({ REEF_SIZE: {} }));

const { MIN_TAP, tapTarget } = require('../three/tap-target');

/** A clone as measured: its box is `size` across, centred on `middle`. */
const clone = (size, middle = { x: 0, y: .1, z: -.05 }) => ({ size, middle });
beforeEach(() => mockMeasured.mockClear());

test('a slender body gets an oval at least MIN_TAP across on screen; a broad one needs none', () => {
  const slender = tapTarget(clone({ x: .2, y: .3, z: .5 }), 1.5, 1);
  expect(slender).toEqual({ x: 0, y: .1, z: -.05, halfWidth: MIN_TAP / 1.5, halfLength: MIN_TAP / 1.5 });
  expect(tapTarget(clone({ x: 4, y: .3, z: 6 }), 1.5, 1)).toBeNull();
});

test('without a source it measures the clone every time, as it always did', () => {
  const body = clone({ x: .2, y: .3, z: .5 });
  tapTarget(body, 1.5, 1); tapTarget(body, 1.5, 1);
  expect(mockMeasured).toHaveBeenCalledTimes(2);
});

test('with the model the clone came from as its source, the body is measured once for all its clones and every pullback', () => {
  const model = {};
  const first = tapTarget(clone({ x: .2, y: .3, z: .5 }), 1.5, 1, undefined, model);
  // another animal of the same model, its box (as measured later, placed in the world) not the same: the model's body stands
  const second = tapTarget(clone({ x: 9, y: 9, z: 9 }, { x: 3, y: -.4, z: -2 }), 1.5, 1, undefined, model);
  const pulledBack = tapTarget(clone({ x: 9, y: 9, z: 9 }, { x: 3, y: -.4, z: -2 }), 1.5, 3, undefined, model);
  expect(mockMeasured).toHaveBeenCalledTimes(1);
  expect(second).toEqual(first);
  // the oval grows with the camera's pullback (the explorer's zoom), from the same body
  expect(pulledBack).toEqual({ x: 0, y: .1, z: -.05, halfWidth: MIN_TAP * 3 / 1.5, halfLength: MIN_TAP * 3 / 1.5 });
  // another model is measured on its own
  tapTarget(clone({ x: .2, y: .3, z: .5 }), 1.5, 1, undefined, {});
  expect(mockMeasured).toHaveBeenCalledTimes(2);
});

test('a fixed shape keeps its place and grows to the same minimum', () => {
  const shape = { z: .22, halfWidth: .09, halfLength: .3 };
  expect(tapTarget(clone({ x: 1, y: 1, z: 1 }), 1.65, 1, shape, {})).toEqual({ x: 0, y: .1, z: .22, halfWidth: Math.max(.09, MIN_TAP / 1.65), halfLength: .3 });
});

// ── The tap assist (tap-anywhere.tsx): a tap no animal's own target took, landing near an animal, meets it ─────────────────────────

jest.mock('@react-three/fiber', () => ({ useThree: (select) => select({ camera: mockCamera }) }));
/** A camera showing world (x, y) at a fifth of the canvas's half-size a unit (orthographic; column-major matrices). */
const mockCamera = {
  matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
  projectionMatrix: { elements: [.2, 0, 0, 0, 0, .2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
};
const { createPoseBoard } = require('@/lib/explorer-view');
const { nearAnimal, TapAnywhere } = require('../three/tap-anywhere');
const React = require('react');
const { act } = React;
const { create } = require('react-test-renderer');

/** A board with these animals (id, middle x and y in the world, body length, in sight). */
const boardOf = (animals) => {
  const board = createPoseBoard();
  board.join({
    species: () => animals.map((a) => a.id),
    pose: (id, out) => { const a = animals.find((b) => b.id === id); if (!a) return false; Object.assign(out, { x: a.x, y: a.y, z: 0, heading: 0, length: a.length, seen: a.seen ?? true, arriving: false }); return true; },
  });
  return board;
};
const POINTS = { width: 400, height: 400 };
/** The tap at (px, py) points from the middle of the canvas (down is +y), as normalized device coordinates (up is +y). */
const at = (px, py) => ({ x: px / 200, y: -py / 200 });

test('a near miss within TAP_ASSIST (22 points) of an animal’s body on screen meets it; the nearest body wins; farther, out of sight or off screen, nothing', () => {
  // A clownfish at (1, 1): 40 points right of the middle and 40 up, its body .5 long reaching 10 points round it; an octopus 60 points to its right.
  const board = boardOf([{ id: 'clownfish', x: 1, y: 1, length: .5 }, { id: 'day-octopus', x: 2.5, y: 1, length: .6 }, { id: 'deep', x: -1, y: -1, length: 2, seen: false }, { id: 'away', x: 9, y: 0, length: 1 }]);
  expect(nearAnimal(at(40, -40 + 10 + 20), mockCamera, POINTS, board)).toBe('clownfish');
  expect(nearAnimal(at(40, -40 + 10 + 25), mockCamera, POINTS, board)).toBeNull();
  // Between the two, nearer the octopus's body.
  expect(nearAnimal(at(100 - 12 - 8, -40), mockCamera, POINTS, board)).toBe('day-octopus');
  // Deep on a dive (not in sight), or off the screen: never met.
  expect(nearAnimal(at(-40, 40), mockCamera, POINTS, board)).toBeNull();
  expect(nearAnimal(at(199, 0), mockCamera, POINTS, board)).toBeNull();
});

test('the catcher meets the animal a tap nearly hit, or does what a tap on the water does; a drag does neither', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const onTap = jest.fn(), onAnimal = jest.fn(), board = boardOf([{ id: 'clownfish', x: 1, y: 1, length: .5 }]);
  let root;
  await act(async () => { root = create(<TapAnywhere onTap={onTap} onAnimal={onAnimal} poses={board} points={() => POINTS} />); });
  const click = root.root.findByType('mesh').props.onClick, stop = jest.fn();
  click({ delta: 2, stopPropagation: stop, pointer: at(40, -40 + 20) });
  expect(onAnimal).toHaveBeenCalledWith('clownfish');
  expect(onTap).not.toHaveBeenCalled();
  click({ delta: 2, stopPropagation: stop, pointer: at(-150, 150) });
  expect(onTap).toHaveBeenCalledTimes(1);
  click({ delta: 30, stopPropagation: stop, pointer: at(40, -40) });
  expect(onAnimal).toHaveBeenCalledTimes(1);
  expect(onTap).toHaveBeenCalledTimes(1);
  // (the animals' own targets stop the taps they take: only what they leave reaches the catcher, far below them all)
  expect(root.root.findByType('mesh').props.position[1]).toBeLessThan(-5);
  await act(async () => root.unmount());
});
