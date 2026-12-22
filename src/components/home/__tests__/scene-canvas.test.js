import React, { act } from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { create } from 'react-test-renderer';
import { PixelRatio, View } from 'react-native';
import { nextFrameDelay, SceneCanvas } from '../three/scene-canvas.native';
import { LEAD_MS, SLACK_MS } from '../three/frame-pacer';
import { useSceneQuality } from '../three/scene-quality';
import { FrameReport } from '../three/scene-performance';
import { forgetRest, useGovernor } from '../three/governor';
import { perfReport } from '@/lib/perf-report';

let mockDevice = false;
jest.mock('expo-device', () => ({ get isDevice() { return mockDevice; } }));
const mockInvalidate = jest.fn();
let mockFrame;
// (each mounted component's frame callback, its latest, with its priority; and the after effects: for running whole frames)
const mockSlots = [], mockAfter = new Set();
let mockGl = {};
const mockFiber = {
  useFrame(callback, priority = 0) {
    mockFrame = callback;
    const { useEffect, useRef } = require('react');
    const slot = useRef({ priority });
    slot.current.callback = callback;
    useEffect(() => {
      const mine = slot.current;
      mockSlots.push(mine);
      return () => { mockSlots.splice(mockSlots.indexOf(mine), 1); };
    }, []);
  },
};
jest.mock('@react-three/fiber/native', () => ({
  Canvas: (props) => <canvas {...props} />,
  useThree: (select) => select({ invalidate: (...args) => mockInvalidate(...args) }),
  useFrame: (...args) => mockFiber.useFrame(...args),
}));
// (the frame pacer, shared with the web canvas, reads the same renderer through the package's own entry)
jest.mock('@react-three/fiber', () => ({
  useThree: (select) => select({ invalidate: (...args) => mockInvalidate(...args), gl: mockGl, scene: {} }),
  useFrame: (...args) => mockFiber.useFrame(...args),
  addAfterEffect: (callback) => { mockAfter.add(callback); return () => mockAfter.delete(callback); },
}));
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  mockInvalidate.mockClear();
  mockFrame = undefined;
  mockAfter.clear(); mockGl = {};
  mockDevice = false;
  forgetRest();
  delete process.env.EXPO_PUBLIC_GL_BACKPRESSURE;
  jest.spyOn(PixelRatio, 'get').mockReturnValue(3);
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  delete process.env.EXPO_PUBLIC_GL_BACKPRESSURE;
  jest.restoreAllMocks();
  jest.useRealTimers();
});
const layout = () => act(async () => root.root.findByType(View).props.onLayout({ nativeEvent: { layout: { width: 360, height: 330 } } }));
/** One simulator frame whose GL work takes `cost` ms before the worker catches up. */
const frame = (cost) => {
  const gl = { render: jest.fn(), getContext: () => ({ flushEXP: () => jest.advanceTimersByTime(cost) }) };
  mockFrame({ gl, scene: {}, camera: {} });
  return gl;
};

test('simulator draws at one physical pixel per displayed point while keeping the full visible size', async () => {
  await act(async () => { root = create(<SceneCanvas frameloop="always" />); });
  expect(root.root.findAllByType('canvas')).toHaveLength(0);
  await layout();
  const canvas = root.root.findByType('canvas');
  expect(canvas.props.style.width * PixelRatio.get()).toBe(360);
  expect(canvas.props.style.height * PixelRatio.get()).toBe(330);
  expect(canvas.props.style.width * canvas.props.style.transform[0].scale).toBe(360);
  // Fiber's native Canvas applies `{ flex: 1, ...style }`: flex must not stretch the reduced height back out.
  expect({ flex: 1, ...canvas.props.style }.flex).toBe(0);
  expect(canvas.props.frameloop).toBe('demand');
});

test('simulator requests the next frame only after the GL worker has drawn the last one', async () => {
  await act(async () => { root = create(<SceneCanvas frameloop="always" />); });
  await layout();
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  mockInvalidate.mockClear();
  // A quick frame keeps the 20fps ceiling; a slow one leaves the JS thread idle for most of its length.
  const gl = frame(30);
  expect(gl.render).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(nextFrameDelay(30) - 1));
  expect(mockInvalidate).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  frame(100);
  await act(async () => jest.advanceTimersByTime(79));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  await act(async () => jest.advanceTimersByTime(1));
  expect(mockInvalidate).toHaveBeenCalledTimes(2);
  // Paused scenes still draw frames on demand but schedule no more.
  await act(async () => root.update(<SceneCanvas frameloop="demand" />));
  mockInvalidate.mockClear();
  frame(30);
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockInvalidate).not.toHaveBeenCalled();
});

test('frame pacing never exceeds 20fps and stays idle for most of a slow frame', () => {
  expect(nextFrameDelay(10)).toBe(40);
  expect(nextFrameDelay(30)).toBe(24);
  expect(nextFrameDelay(100)).toBe(80);
});

test('the simulator renders the scene at lite quality', async () => {
  const Probe = () => <probe quality={useSceneQuality()} />;
  await act(async () => { root = create(<SceneCanvas frameloop="always"><Probe /></SceneCanvas>); });
  await layout();
  expect(root.root.findByType('probe').props.quality).toBe('lite');
});

test('on a phone an ambient scene draws 60 times a second: on demand, a frame asked for at each refresh while it animates', async () => {
  mockDevice = true;
  await act(async () => { root = create(<SceneCanvas frameloop="always" />); });
  await layout();
  expect(root.root.findByType('canvas').props.frameloop).toBe('demand');
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  mockInvalidate.mockClear();
  // (the test's clock refreshes every millisecond, faster than any screen: no frame is asked for sooner than SLACK_MS before it is due)
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockInvalidate.mock.calls.length).toBeGreaterThanOrEqual(60);
  expect(mockInvalidate.mock.calls.length).toBeLessThanOrEqual(1000 / (1000 / 60 - SLACK_MS));
});

test('on a phone a scene asked for 30 is asked for a frame every 1/30 s while it animates', async () => {
  mockDevice = true;
  await act(async () => { root = create(<SceneCanvas frameloop="always" fps={30} />); });
  await layout();
  expect(root.root.findByType('canvas').props.frameloop).toBe('demand');
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  mockInvalidate.mockClear();
  mockFrame();
  await act(async () => jest.advanceTimersByTime(1000 / 30 - LEAD_MS));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
  // It is not the simulator's pace (which waits for the GL worker): no 20 fps ceiling, nothing flushed.
  mockInvalidate.mockClear();
  mockFrame();
  await act(async () => jest.advanceTimersByTime(1000 / 30 - LEAD_MS));
  expect(mockInvalidate).toHaveBeenCalledTimes(1);
});

test('on a phone a paused scene schedules nothing, and one that is paused again stops', async () => {
  mockDevice = true;
  await act(async () => { root = create(<SceneCanvas frameloop="demand" />); });
  await layout();
  expect(root.root.findByType('canvas').props.frameloop).toBe('demand');
  mockInvalidate.mockClear();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockInvalidate).not.toHaveBeenCalled();
  for (const fps of [60, 30]) {
    await act(async () => root.update(<SceneCanvas frameloop="always" fps={fps} />));
    expect(root.root.findByType('canvas').props.fps).toBeUndefined();
    mockFrame();
    await act(async () => root.update(<SceneCanvas frameloop="demand" />));
    mockInvalidate.mockClear();
    await act(async () => jest.advanceTimersByTime(1000));
    expect(mockInvalidate).not.toHaveBeenCalled();
  }
});

/**
 * A phone whose GL thread takes `cost` ms over each frame the JavaScript hands it (Expo GL runs them on its own thread, in order): the
 * JavaScript's clock alone sees every frame on time, while they queue up behind. flushEXP returns once the GL thread has run what is queued.
 */
function slowGl(cost) {
  const finishes = [];
  let busy = 0, flushes = 0, most = 0;
  const queued = () => finishes.filter((at) => at > performance.now()).length;
  const context = { flushEXP: () => { flushes++; jest.advanceTimersByTime(Math.max(0, busy - performance.now())); } };
  return {
    gl: { getContext: () => context, getPixelRatio: () => 1, info: { render: { calls: 30, triangles: 80000 }, memory: { geometries: 40, textures: 6 }, programs: ['lambert', 'basic', 'points'].map((cacheKey) => ({ cacheKey, usedTimes: 1 })) } },
    /** Three.js issues the frame's draw calls: the GL thread does them once it has done those before. */
    submit() { busy = Math.max(busy, performance.now()) + cost; finishes.push(busy); most = Math.max(most, queued()); },
    queued, most: () => most, flushes: () => flushes,
  };
}

/**
 * The phone draws paced frames for `seconds`: each frame runs the canvas's frame callbacks in their order (the latest of each component), its
 * JavaScript takes `jsMs`, three.js submits it, the after effects report it; the next starts when the pacer asks for it (plus the lead it asks
 * early by). Returns how many frames it drew.
 */
async function drawFor(fake, seconds, jsMs = 0) {
  const end = performance.now() + seconds * 1000;
  let frames = 0;
  await act(async () => {
    while (performance.now() < end) {
      mockInvalidate.mockClear();
      frames++;
      // (in priority order, and in the order they were mounted within one)
      for (const slot of [...mockSlots].sort((a, b) => a.priority - b.priority)) slot.callback({ gl: fake.gl, scene: {}, camera: {} }, 1 / 30);
      jest.advanceTimersByTime(jsMs);
      fake.submit();
      for (const after of mockAfter) after();
      let waited = 0;
      while (!mockInvalidate.mock.calls.length && waited < 1000) { jest.advanceTimersByTime(1); waited++; }
      jest.advanceTimersByTime(LEAD_MS);
    }
  });
  return frames;
}

const backpressured = async (cost, fps = 30) => {
  mockDevice = true;
  const fake = slowGl(cost);
  mockGl = fake.gl;
  perfReport.reset();
  let governor;
  const Probe = () => { governor = useGovernor(); return null; };
  await act(async () => { root = create(<SceneCanvas frameloop="always" fps={fps}><FrameReport name="phone" /><Probe /></SceneCanvas>); });
  await layout();
  return { fake, governor: () => governor };
};

test('with back-pressure on, a phone whose GL thread falls behind never has more than 3 frames queued, and its wait is reported', async () => {
  const { fake } = await backpressured(60);
  await drawFor(fake, 3);
  expect(fake.flushes()).toBeGreaterThan(0);
  expect(fake.most()).toBeLessThanOrEqual(3);
  const summary = perfReport.summary('phone');
  expect(summary.glWait.samples).toBeGreaterThan(0);
  expect(summary.glWait.p95).toBeGreaterThan(20);
});

test('with back-pressure on, the governor steps the resolution within two windows when the GL thread is what keeps the frames waiting', async () => {
  const { fake, governor } = await backpressured(60);
  // (two judging windows of two seconds' frames, and a frame or so)
  await drawFor(fake, 4.3);
  expect(governor().level()).toBeGreaterThanOrEqual(1);
  expect(governor().jsLevel()).toBe(0);
  const [change] = governor().changes();
  expect(change.ladder).toBe('gpu');
  expect(change.glMs).toBeGreaterThan(change.jsMs);
  expect(fake.most()).toBeLessThanOrEqual(3);
  // The report follows it: the rungs it is on, and the change with what decided it.
  expect(perfReport.sceneInfo('phone').rungs).toBe(`60 a second · GPU ${governor().level()}/4 ${governor().current().name} · JS 0/3 as designed`);
  expect(perfReport.notes('phone').at(-1).text).toMatch(/^governor GPU full to .+ \(\d+% late · JS [\d.]+ · GL wait [\d.]+ ms\)$/);
  // The canvas draws at the new resolution (its pixels a point: 2 as designed).
  expect(root.root.findByType('canvas').props.style.width * PixelRatio.get()).toBeCloseTo(360 * governor().current().dpr);
});

test('with back-pressure on, a phone whose GL thread keeps up draws as many frames as without it: a wait comes out of its frame’s slack', async () => {
  // JS 15 ms and GL 25 ms a frame at 30 fps: the GL thread keeps up when it overlaps the JavaScript; a frame that waits does not overlap it.
  process.env.EXPO_PUBLIC_GL_BACKPRESSURE = '0';
  const plain = await backpressured(25);
  const without = await drawFor(plain.fake, 3, 15);
  await act(async () => root.unmount());
  delete process.env.EXPO_PUBLIC_GL_BACKPRESSURE;
  const { fake, governor } = await backpressured(25);
  const frames = await drawFor(fake, 3, 15);
  expect(fake.flushes()).toBeGreaterThan(20);
  expect(frames).toBeGreaterThanOrEqual(without - 1);
  // Nothing late for its wait: the governor stays as designed, and the JavaScript time it is told is the JavaScript's own.
  expect([governor().describe(), governor().judged()]).toEqual(['full', 'ok']);
  expect(perfReport.summary('phone').jsMean).toBeCloseTo(15, 0);
});

test('a phone whose GL thread cannot draw 60 a second is given a steady 30 within a few seconds, every pixel kept, and the next canvas starts there', async () => {
  const { fake, governor } = await backpressured(26, 60);
  await drawFor(fake, 6);
  expect(governor().restRate()).toBe(30);
  expect([governor().level(), governor().jsLevel()]).toEqual([0, 0]);
  expect(perfReport.sceneInfo('phone').fps).toBe(30);
  expect(perfReport.notes('phone').at(-1).text).toMatch(/^governor at rest 60 a second to 30 a second /);
  await act(async () => root.unmount());
  const next = await backpressured(26, 60);
  expect(next.governor().restRate()).toBe(30);
});

test('with back-pressure off a phone never waits for the GL thread: frames queue and the JavaScript clock looks on time', async () => {
  process.env.EXPO_PUBLIC_GL_BACKPRESSURE = '0';
  const { fake, governor } = await backpressured(60);
  expect(mockSlots.some((slot) => slot.priority === -1001)).toBe(false);
  await drawFor(fake, 4.3);
  expect(fake.flushes()).toBe(0);
  expect(fake.queued()).toBeGreaterThan(3);
  expect(governor().level()).toBe(0);
  expect(perfReport.summary('phone').glWait).toBeNull();
});

test('back-pressure is never on in the simulator, which waits for its GL worker every frame anyway', async () => {
  await act(async () => { root = create(<SceneCanvas frameloop="always" />); });
  await layout();
  expect(mockSlots.some((slot) => slot.priority === -1001)).toBe(false);
});
