import { expect, jest, test } from '@jest/globals';

import { OrthographicCamera } from 'three';

import { fit, type CloseUpFrame } from '@/components/home/three/scene-camera';
import { CARD_FOCUS_Z, cardCamera, VIEW_SPAN, viewBounds, viewHeight } from '@/lib/steering';

// The Home card's camera looks a little toward the viewer of the island's middle (CARD_FOCUS_Z), so the ring of deep water sits in the
// card's clear middle: only where it looks moves, never the angle the seabed, the slant and the explorer are built for.

// (three.js can't be loaded under Jest: SceneCamera's fit() is given a camera that records what it is told)
type FakeCamera = { position: { x: number; y: number; z: number; set(x: number, y: number, z: number): void }; zoom: number; looked: number[] };
jest.mock('three', () => ({
  OrthographicCamera: class {
    position = { x: 0, y: 12, z: 6, set(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; } };
    zoom = 1;
    looked: number[] = [];
    lookAt(x: number, y: number, z: number) { this.looked = [x, y, z]; }
    updateProjectionMatrix() {}
  },
}));
jest.mock('@react-three/fiber', () => ({ useFrame: () => {}, useThree: () => {} }));

const pose = (inspect: boolean, width = 420, height = 390, scale = 1, start: [number, number, number] = [0, 12, 6], frame?: CloseUpFrame) => {
  const camera = new OrthographicCamera() as unknown as FakeCamera;
  camera.position.set(...start);
  let drawn = 0;
  fit({ camera, size: { width, height, top: 0, left: 0 }, invalidate: () => { drawn++; } } as never, inspect, scale, frame);
  return { camera, drawn };
};

/** The screen height of a point (a share of the half-height shown) as a camera at `from` looking at `at` shows it, fitting `span` units across the card's height. */
function project(from: readonly number[], at: readonly number[], span: number, [x, y, z]: number[]) {
  const d = [at[0] - from[0], at[1] - from[1], at[2] - from[2]], n = Math.hypot(d[0], d[1], d[2]), forward = d.map((v) => v / n);
  // The camera's up: world up with the forward part taken out (the camera never rolls).
  const up = [-forward[1] * forward[0], 1 - forward[1] * forward[1], -forward[1] * forward[2]], u = Math.hypot(up[0], up[1], up[2]);
  return ((x - at[0]) * up[0] + (y - at[1]) * up[1] + (z - at[2]) * up[2]) / u / (span / 2);
}

test('the card looks at (0, -.15, f) from (0, 12, 6 + f): the same angle as ever, only moved toward the viewer', () => {
  expect(CARD_FOCUS_Z).toBeGreaterThanOrEqual(.3);
  expect(CARD_FOCUS_Z).toBeLessThanOrEqual(.7);
  const { position, target } = cardCamera();
  expect(position).toEqual([0, 12, 6 + CARD_FOCUS_Z]);
  expect(target).toEqual([0, -.15, CARD_FOCUS_Z]);
  // Its view direction is the one from (0, 12, 6) to (0, -.15, 0).
  const along = position.map((p, i) => target[i] - p), was = [0, -12.15, -6];
  expect(along).toEqual(was);
  // SceneCamera's fit() poses the card so, whatever the canvas made it with, and fits the ocean across the card's shorter side.
  const { camera, drawn } = pose(false);
  expect([camera.position.x, camera.position.y, camera.position.z]).toEqual([0, 12, 6 + CARD_FOCUS_Z]);
  expect(camera.looked).toEqual([0, -.15, CARD_FOCUS_Z]);
  expect(camera.zoom).toBeCloseTo(390 / VIEW_SPAN, 9);
  expect(drawn).toBe(1);
  expect(pose(false, 390, 844, 1.2).camera.zoom).toBeCloseTo(390 / (VIEW_SPAN * 1.2), 9);
});

test('/inspect keeps its own angle, and frames its animal', () => {
  // Before its animal's size is known: 6 units across the shorter side, looking at where it swims from (0, 3.8, 9), as it always did.
  const { camera } = pose(true, 400, 400, 1, [0, 3.8, 9]);
  expect(camera.position.x).toBe(0); expect(camera.position.y).toBeCloseTo(3.8, 9); expect(camera.position.z).toBe(9);
  expect(camera.looked).toEqual([0, .2, 0]);
  expect(camera.zoom).toBeCloseTo(400 / 6, 9);
  // Framed to its animal (closeUpFrame: close-up-frame.test.ts): looking at the middle of its body from the same angle, its widest across the
  // canvas's width or its tallest up its height, whichever fits less.
  const frame: CloseUpFrame = { across: 5, tall: 4, at: [.4, .5, -.1], middle: [0, -.1], half: [.25, .5], pivot: [0, 0, -.1] };
  const framed = pose(true, 390, 650, 1, [0, 3.8, 9], frame).camera;
  expect(framed.looked).toEqual([.4, .5, -.1]);
  expect(framed.position.x).toBeCloseTo(.4, 9); expect(framed.position.y).toBeCloseTo(4.1, 9); expect(framed.position.z).toBeCloseTo(8.9, 9);
  expect(framed.zoom).toBeCloseTo(390 / 5, 9);
  expect(pose(true, 1280, 600, 1, [0, 3.8, 9], frame).camera.zoom).toBeCloseTo(600 / 4, 9);
});

test('viewHeight and viewBounds say where the card shows a point', () => {
  const { position, target } = cardCamera();
  for (const scale of [1, 1.2]) {
    for (const point of [[0, -.9, -4], [2, -1, 4.5], [-3, -.4, 0], [1, 0, 5.6]]) {
      expect(viewHeight(point[1], point[2], scale)).toBeCloseTo(project(position, target, VIEW_SPAN * scale, point), 3);
    }
    // What the camera shows at the swimming level: its top and bottom edges.
    const view = viewBounds(-.92, scale, 420 / 390);
    expect(project(position, target, VIEW_SPAN * scale, [0, -.92, view.top])).toBeCloseTo(1, 3);
    expect(project(position, target, VIEW_SPAN * scale, [0, -.92, view.bottom])).toBeCloseTo(-1, 3);
    expect(view.x).toBeCloseTo(VIEW_SPAN * scale / 2 * 420 / 390, 9);
  }
});

test('with focus 0 they are what they were before the card looked elsewhere', () => {
  // (as they were: the camera at (0, 12, 6) looking at (0, -.15, 0))
  const before = (y: number, z: number, scale: number) => (.4428 * (y + .15) - .8966 * z) / (VIEW_SPAN / 2 * scale);
  const boundsBefore = (y: number, scale: number, aspect: number) => {
    const half = VIEW_SPAN / 2 * scale, halfHeight = half * Math.max(1, 1 / aspect), lift = .4428 * (y + .15);
    return { x: half * Math.max(1, aspect), top: (lift - halfHeight) / .8966, bottom: (lift + halfHeight) / .8966 };
  };
  for (const scale of [1, 1.07, 1.2]) {
    for (const [y, z] of [[-.92, -4.2], [-1.1, 3.9], [0, 0], [-.5, 5.5]]) expect(viewHeight(y, z, scale, 0)).toBe(before(y, z, scale));
    for (const aspect of [420 / 390, 390 / 844, 1]) expect(viewBounds(-.95, scale, aspect, 0)).toEqual(boundsBefore(-.95, scale, aspect));
  }
  // And the card's own focus moves the view by exactly that much along z.
  expect(viewHeight(-.92, 4 + CARD_FOCUS_Z)).toBeCloseTo(viewHeight(-.92, 4, 1, 0), 12);
  const shifted = viewBounds(-.92, 1, 1), plain = viewBounds(-.92, 1, 1, 0);
  expect(shifted.top - plain.top).toBeCloseTo(CARD_FOCUS_Z, 12);
  expect(shifted.bottom - plain.bottom).toBeCloseTo(CARD_FOCUS_Z, 12);
});
