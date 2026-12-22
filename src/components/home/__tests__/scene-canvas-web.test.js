import React, { act } from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { create } from 'react-test-renderer';
import { LEAD_MS } from '../three/frame-pacer';
// (the web canvas, by its full name: jest-expo would pick scene-canvas.native.tsx)
import { SceneCanvas, TOUCH_WEB_DPR, webDpr } from '../three/scene-canvas.tsx';
import { CARD_TOUCH_WEB_DPR } from '../three/card-dpr';
import { GOVERNOR_LEVELS } from '@/lib/quality-governor';

const mockInvalidate = jest.fn();
let mockFrame;
jest.mock('@react-three/fiber', () => ({
  Canvas: (props) => <canvas {...props} />,
  useThree: (select) => select({ invalidate: (...args) => mockInvalidate(...args), gl: {}, scene: {} }),
  useFrame: (callback) => { mockFrame = callback; },
  addAfterEffect: () => () => {},
}));
let root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; jest.useFakeTimers(); mockInvalidate.mockClear(); mockFrame = undefined; });
afterEach(async () => { if (root) await act(async () => root.unmount()); root = null; jest.useRealTimers(); });
const canvas = () => root.root.findByType('canvas');

test('an ambient scene in a browser draws 60 times a second, on demand: a frame asked for at every refresh of a 60 Hz screen while it animates', async () => {
  // (the test set-up's own requestAnimationFrame calls back at once, as no screen does)
  const refresh = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => setTimeout(() => callback(jest.now()), 1000 / 60));
  try {
    await act(async () => { root = create(<SceneCanvas frameloop="always" />); });
    expect(canvas().props.frameloop).toBe('demand');
    expect(canvas().props.fps).toBeUndefined();
    mockInvalidate.mockClear();
    await act(async () => jest.advanceTimersByTime(1000));
    expect(mockInvalidate.mock.calls.length).toBeGreaterThanOrEqual(58);
    expect(mockInvalidate.mock.calls.length).toBeLessThanOrEqual(63);
  } finally { refresh.mockRestore(); }
});

test('one asked for 30 draws 30 times a second: a frame asked for every 1/30 s', async () => {
  await act(async () => { root = create(<SceneCanvas frameloop="always" fps={30} />); });
  expect(canvas().props.frameloop).toBe('demand');
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  mockInvalidate.mockClear();
  mockFrame();
  await act(async () => jest.advanceTimersByTime(1000 / 30 - LEAD_MS - 1));
  expect(mockInvalidate).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

test('a scene that is paused or hidden (frameloop demand) schedules nothing', async () => {
  await act(async () => { root = create(<SceneCanvas frameloop="demand" />); });
  expect(canvas().props.frameloop).toBe('demand');
  mockInvalidate.mockClear();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockInvalidate).not.toHaveBeenCalled();
});

test('with no frameloop given the canvas is an always-on loop paced like any other', async () => {
  await act(async () => { root = create(<SceneCanvas />); });
  expect(canvas().props.frameloop).toBe('demand');
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

test('a browser draws at the screen’s own sharpness, up to 2 pixels a point, and the governor steps it down to 1.25; a pinned ratio draws as the fixed 1.25 did', () => {
  const was = process.env.EXPO_PUBLIC_WEB_DPR;
  try {
    delete process.env.EXPO_PUBLIC_WEB_DPR;
    const rungs = GOVERNOR_LEVELS.map((level) => level.dpr);
    // A phone browser at 2 (390 x 844 @2): 2 pixels a point at rest, then each rung's, down to 1.25.
    expect(rungs.map((level) => webDpr(undefined, level, 2))).toEqual([2, 1.75, 1.75, 1.5, 1.25]);
    // A sharper screen is drawn no sharper than 2; a plain one at its own 1 at every rung (never fewer pixels than points).
    expect(webDpr(undefined, 2, 3)).toBe(2);
    expect(rungs.map((level) => webDpr(undefined, level, 1))).toEqual([1, 1, 1, 1, 1]);
    expect(webDpr(undefined, 2, .8)).toBe(1);
    // EXPO_PUBLIC_WEB_DPR=1.25 (the harness's, for A/B runs): the pixels the web drew before, its 1.25 scaled by the rung's share of 2.
    process.env.EXPO_PUBLIC_WEB_DPR = '1.25';
    expect(rungs.map((level) => webDpr(undefined, level, 2))).toEqual(rungs.map((level) => 1.25 * level / 2));
    expect(webDpr(undefined, 2, 3)).toBe(1.25);
    // On a touch screen (a phone or tablet browser) no sharper than 1.5 until a phone browser's /perf run says 2 is affordable: 1.44 times the
    // old 1.25's pixels at rest, not 2.56; the governor's lower rungs as before.
    expect(TOUCH_WEB_DPR).toBe(1.5);
    process.env.EXPO_PUBLIC_WEB_DPR = '';
    expect(rungs.map((level) => webDpr(undefined, level, 2, true))).toEqual([1.5, 1.5, 1.5, 1.5, 1.25]);
    expect(webDpr(undefined, 2, 1, true)).toBe(1);
    // (pinned, a touch screen draws as pinned, as everything else does)
    process.env.EXPO_PUBLIC_WEB_DPR = '1.25';
    expect(webDpr(undefined, 2, 2, true)).toBe(1.25);
    // A ratio given by the screen (/inspect's 1.25) is kept as it was, pinned or not.
    delete process.env.EXPO_PUBLIC_WEB_DPR;
    expect(webDpr(1.25, 2, 2)).toBe(1.25);
    expect(webDpr(1.25, 1.25, 2)).toBe(1.25 * 1.25 / 2);
  } finally {
    if (was === undefined) delete process.env.EXPO_PUBLIC_WEB_DPR; else process.env.EXPO_PUBLIC_WEB_DPR = was;
  }
});

test('the canvas is given that ratio: on a phone browser at 2, its drawing buffer is 2 pixels a point', async () => {
  const device = window.devicePixelRatio;
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    await act(async () => { root = create(<SceneCanvas />); });
    expect(canvas().props.dpr).toBe(2);
    await act(async () => root.update(<SceneCanvas dpr={1.25} />));
    expect(canvas().props.dpr).toBe(1.25);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: device, configurable: true });
  }
});

test('on a touch screen (a coarse pointer: a phone browser at 2) the canvas is given 1.5 pixels a point', async () => {
  const device = window.devicePixelRatio, media = window.matchMedia;
  try {
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    window.matchMedia = (query) => ({ matches: query === '(pointer: coarse)', media: query });
    await act(async () => { root = create(<SceneCanvas />); });
    expect(canvas().props.dpr).toBe(1.5);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: device, configurable: true });
    window.matchMedia = media;
  }
});

test('Home’s card on a touch screen draws no sharper than the 1.25 the web drew at before, stepping down with the governor as that did; the explorer keeps 1.5, a computer screen 2', async () => {
  const device = window.devicePixelRatio, media = window.matchMedia, was = process.env.EXPO_PUBLIC_WEB_DPR;
  try {
    delete process.env.EXPO_PUBLIC_WEB_DPR;
    const rungs = GOVERNOR_LEVELS.map((level) => level.dpr);
    expect(CARD_TOUCH_WEB_DPR).toBe(1.25);
    // A phone browser at 2: the card at 1.25 at rest, and on each of the governor's rungs what wave 1's fixed 1.25 drew at (1.25 times its share of
    // a phone's 2), so a phone browser that cannot keep up sheds pixels on Home too; the explorer as before.
    expect(rungs).toEqual([2, 1.75, 1.75, 1.5, 1.25]);
    expect(rungs.map((level) => webDpr(undefined, level, 2, true, CARD_TOUCH_WEB_DPR))).toEqual([1.25, 1.09375, 1.09375, .9375, .78125]);
    expect(rungs.map((level) => webDpr(undefined, level, 2, true, CARD_TOUCH_WEB_DPR))).toEqual(rungs.map((level) => 1.25 * level / 2));
    expect(rungs.map((level) => webDpr(undefined, level, 2, true))).toEqual([1.5, 1.5, 1.5, 1.5, 1.25]);
    // A touch screen at 1 pixel a point: its own sharpness at rest, shed the same way.
    expect(rungs.map((level) => webDpr(undefined, level, 1, true, CARD_TOUCH_WEB_DPR))).toEqual([1, .875, .875, .75, .625]);
    // A computer's screen (a fine pointer) is not capped, whichever canvas; a pinned ratio stays pinned.
    expect(webDpr(undefined, 2, 2, false, CARD_TOUCH_WEB_DPR)).toBe(2);
    process.env.EXPO_PUBLIC_WEB_DPR = '1.25';
    expect(webDpr(undefined, 2, 2, true, CARD_TOUCH_WEB_DPR)).toBe(1.25);
    delete process.env.EXPO_PUBLIC_WEB_DPR;
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    window.matchMedia = (query) => ({ matches: query === '(pointer: coarse)', media: query });
    await act(async () => { root = create(<SceneCanvas touchDpr={CARD_TOUCH_WEB_DPR} />); });
    expect(canvas().props.dpr).toBe(1.25);
    expect(canvas().props.touchDpr).toBeUndefined();
    await act(async () => root.update(<SceneCanvas />));
    expect(canvas().props.dpr).toBe(TOUCH_WEB_DPR);
  } finally {
    Object.defineProperty(window, 'devicePixelRatio', { value: device, configurable: true });
    window.matchMedia = media;
    if (was === undefined) delete process.env.EXPO_PUBLIC_WEB_DPR; else process.env.EXPO_PUBLIC_WEB_DPR = was;
  }
});
