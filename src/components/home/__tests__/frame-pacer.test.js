import React, { act } from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { create } from 'react-test-renderer';
import { AMBIENT_FPS, FramePacer, LEAD_MS } from '../three/frame-pacer';

const mockInvalidate = jest.fn();
// The last frame callback asked for (the pacer's, in the tests of it alone), and every one by its priority, in the order the frame runs them.
let mockFrame, mockPriority;
const mockFrames = new Map();
jest.mock('@react-three/fiber', () => ({
  useThree: (select) => select({ invalidate: (...args) => mockInvalidate(...args), size: { width: 390 } }),
  useFrame: (callback, priority) => { mockFrame = callback; mockPriority = priority; mockFrames.set(priority ?? 0, callback); },
}));
// Three 0.186's ESM entry is outside this Expo Jest transform: a camera the explorer can move stands in for it (explorer-camera.test.js).
jest.mock('three', () => ({
  OrthographicCamera: class { constructor() { this.position = { set() {} }; } lookAt() {} updateProjectionMatrix() {} },
}));
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  mockInvalidate.mockClear();
  mockFrame = undefined;
  mockFrames.clear();
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  jest.useRealTimers();
});
const mount = async (fps = AMBIENT_FPS) => { await act(async () => { root = create(<FramePacer fps={fps} />); }); };
const due = 1000 / AMBIENT_FPS - LEAD_MS;

test('an ambient scene draws 30 times a second', () => {
  expect(AMBIENT_FPS).toBe(30);
});

test('it asks for the first frame at once, and for each next one a little before it is due, counted from the start of the frame', async () => {
  await mount();
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  mockInvalidate.mockClear();
  mockFrame();
  await act(async () => jest.advanceTimersByTime(due - 1));
  expect(mockInvalidate).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  // One frame, one request: nothing more is asked for until that frame has drawn.
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  mockFrame();
  await act(async () => jest.advanceTimersByTime(due));
  expect(mockInvalidate).toHaveBeenCalledTimes(2);
});

test('a frame drawn for another reason puts the next paced one back: drawing at every refresh (fingers down) is never doubled', async () => {
  await mount();
  mockInvalidate.mockClear();
  // sixty frames, one every 16.7 ms, as while a finger drags the explorer
  for (let i = 0; i < 60; i++) { mockFrame(); await act(async () => jest.advanceTimersByTime(16.7)); }
  expect(mockInvalidate).not.toHaveBeenCalled();
  // the finger lifts: back to 30 a second
  await act(async () => jest.advanceTimersByTime(due));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

test('it goes first in the frame without taking over the drawing, and stops with the scene', async () => {
  await mount();
  expect(mockPriority).toBeLessThan(0);
  mockInvalidate.mockClear();
  mockFrame();
  await act(async () => root.unmount());
  root = null;
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockInvalidate).not.toHaveBeenCalled();
});

test('following an animal for 20 s: the explorer’s camera asks for every refresh, the pacer never adds a frame of its own, and the scene is back at 30 a second once the follow stops', async () => {
  const { createExplorer } = require('@/lib/explorer-view');
  const { ExplorerCamera } = require('../three/explorer-camera');
  const { OrthographicCamera } = require('three');
  const PHONE = { width: 390, height: 844, level: 1 }, explorer = createExplorer(PHONE);
  explorer.resize(PHONE);
  await act(async () => { root = create(<><FramePacer fps={AMBIENT_FPS} /><ExplorerCamera explorer={explorer} /></>); });
  // A frame as the canvas runs it: its callbacks by priority (the pacer's first), the camera stepping the view.
  const camera = new OrthographicCamera();
  const draw = () => [...mockFrames.entries()].sort((a, b) => a[0] - b[0]).forEach(([, callback]) => callback({ camera }, 1 / 60));
  // An animal lapping the island (1.2 units out, .4 a second), its heading along the way round.
  let t = 0;
  const target = { x: 1.2, z: 0, heading: 0, length: 2, seen: true, arriving: false };
  const swim = () => { const a = t * .4 / 1.2; target.x = 1.2 * Math.cos(a); target.z = 1.2 * Math.sin(a); target.heading = Math.atan2(-Math.sin(a), Math.cos(a)); };
  explorer.follow(() => target);
  mockInvalidate.mockClear();
  const frames = 60 * 20;
  // (a refresh every 16 ms: whole milliseconds, so the fake clock carries no fractions over into the pacer's own delay below)
  for (let i = 0; i < frames; i++) { t += 1 / 60; swim(); draw(); await act(async () => jest.advanceTimersByTime(16)); }
  expect(explorer.following).toBe(true);
  // One ask a refresh, the camera's: never a second one from the pacer.
  expect(mockInvalidate).toHaveBeenCalledTimes(frames);
  // The card closes: once the view is at rest (it may ease back inside the limits first), the camera asks for nothing and the pacer's 30 a second resume.
  explorer.unfollow();
  for (let i = 0; i < 600 && explorer.moving; i++) { draw(); await act(async () => jest.advanceTimersByTime(16)); }
  expect(explorer.moving).toBe(false);
  draw();
  mockInvalidate.mockClear();
  await act(async () => jest.advanceTimersByTime(due - 1));
  expect(mockInvalidate).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

test('the delay follows the rate it is given', async () => {
  await mount(20);
  mockInvalidate.mockClear();
  mockFrame();
  await act(async () => jest.advanceTimersByTime(1000 / 20 - LEAD_MS - 1));
  expect(mockInvalidate).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});
