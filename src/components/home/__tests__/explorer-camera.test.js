import React, { act } from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { create } from 'react-test-renderer';
import { createExplorer } from '@/lib/explorer-view';
import { ExplorerCamera } from '../three/explorer-camera';

// Three 0.186's ESM entry is outside this Expo Jest transform: a camera the explorer can move stands in for it.
jest.mock('three', () => ({
  OrthographicCamera: class { constructor() { this.position = { set() {} }; } lookAt() {} updateProjectionMatrix() {} },
}));
const mockInvalidate = jest.fn();
let mockFrame;
jest.mock('@react-three/fiber', () => ({
  useThree: (select) => select({ width: 390, size: { width: 390 }, invalidate: (...args) => mockInvalidate(...args) }),
  useFrame: (callback) => { mockFrame = callback; },
}));
const { OrthographicCamera } = require('three');

const PHONE = { width: 390, height: 844, level: 1 };
let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; mockInvalidate.mockClear(); });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; });
const frame = (explorer) => mockFrame({ camera: new OrthographicCamera() }, 1 / 60);
const opened = () => { const explorer = createExplorer(PHONE); explorer.resize(PHONE); return explorer; };

test('while nothing touches it the camera asks for no more frames: the scene paces itself (30 a second)', async () => {
  const explorer = opened();
  await act(async () => { root = create(<ExplorerCamera explorer={explorer} />); });
  frame();
  expect(mockInvalidate).not.toHaveBeenCalled();
});

test('a finger down draws at every refresh, resting or not, until it lifts', async () => {
  const explorer = opened();
  await act(async () => { root = create(<ExplorerCamera explorer={explorer} />); });
  explorer.touch([{ id: 1, x: 0, y: 0 }], 0);
  mockInvalidate.mockClear();
  frame(); frame();
  expect(mockInvalidate).toHaveBeenCalledTimes(2);
  explorer.touch([], 40);
  mockInvalidate.mockClear();
  frame();
  expect(mockInvalidate).not.toHaveBeenCalled();
});

test('an eased move (a zoom button) draws at every refresh until it settles', async () => {
  const explorer = opened();
  await act(async () => { root = create(<ExplorerCamera explorer={explorer} />); });
  explorer.zoomBy(1.5);
  mockInvalidate.mockClear();
  frame();
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 400 && explorer.moving; i++) explorer.step(1 / 60);
  mockInvalidate.mockClear();
  frame();
  expect(mockInvalidate).not.toHaveBeenCalled();
});

// Following an animal met in the water (explorer-view.ts `follow`) is not rest: the whole screen pans with it, so it draws at the touch rate.
const { FrameRateContext } = require('../three/frame-pacer');
const { GovernorContext } = require('../three/governor');
const { JS_LEVELS } = require('@/lib/quality-governor');
const { drawPaceOf } = require('../three/island-focus');
const lapping = () => { const target = { x: 2, z: 1, heading: 0, length: 2, seen: true, arriving: false }; return target; };
/** The camera in a paced canvas (30 a second at rest), on the governor's JS rung `rung`. */
const paced = (explorer, rung) => (
  <FrameRateContext.Provider value={30}>
    <GovernorContext.Provider value={{ jsCurrent: () => JS_LEVELS[rung] }}><ExplorerCamera explorer={explorer} /></GovernorContext.Provider>
  </FrameRateContext.Provider>
);

test('following an animal draws at the touch rate: every refresh with headroom, the swimming stepping with it; following is not moving, so the warm-up carries on', async () => {
  const explorer = opened(), target = lapping();
  await act(async () => { root = create(paced(explorer, 0)); });
  explorer.follow(() => target);
  mockInvalidate.mockClear();
  frame(); frame(); frame();
  expect(mockInvalidate).toHaveBeenCalledTimes(3);
  // (the swimming steps at the rate drawn: island-focus.ts)
  expect(drawPaceOf(undefined).quick).toBe(true);
  // Not a move: the scene's `busy` (touching or moving) stays false, and the idle warm-up's next program is not held up.
  expect(explorer.moving || explorer.touching).toBe(false);
  // Stopped (the card closed): back to resting at 30 a second, once the view is at rest (a view the follow took past where a finger may
  // first eases back inside the limits, at every refresh as any eased move does).
  explorer.unfollow();
  for (let i = 0; i < 600 && explorer.moving; i++) frame();
  expect(explorer.moving).toBe(false);
  mockInvalidate.mockClear();
  frame();
  expect(mockInvalidate).not.toHaveBeenCalled();
  expect(drawPaceOf(undefined).quick).toBe(false);
});

test('on the steady-30 rung of the JS ladder, following draws on the paced 30 frames only, as a finger does', async () => {
  const explorer = opened(), target = lapping();
  await act(async () => { root = create(paced(explorer, 3)); });
  explorer.follow(() => target);
  mockInvalidate.mockClear();
  frame(); frame();
  expect(mockInvalidate).not.toHaveBeenCalled();
  expect(drawPaceOf(undefined).quick).toBe(false);
  // (one rung up, with the touch rate at 60 still, it draws at every refresh)
  await act(async () => root.update(paced(explorer, 2)));
  mockInvalidate.mockClear();
  frame();
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

test('the camera tells the explorer the canvas’s pixels per point, for the followed view to be set on whole pixels', async () => {
  const explorer = opened(), told = jest.spyOn(explorer, 'setPixels');
  const { CanvasDprContext } = require('../three/scene-performance');
  await act(async () => { root = create(<CanvasDprContext.Provider value={2.5}><ExplorerCamera explorer={explorer} /></CanvasDprContext.Provider>); });
  frame();
  expect(told).toHaveBeenLastCalledWith(2.5);
});
