import { expect, test } from '@jest/globals';
import { ISLAND_PLACES } from '../archipelago';
import {
  blankPose, clampView, createExplorer, createPoseBoard, EXPLORER, explorerFrameZ, FOLLOW, islandShown, islandView, lifeNear, nearestIsland, nearestTapped, overview, panBy, panLimit, seenAt, shownWater, stretchZoom,
  TAP_ASSIST, tapBody, waterLimit, waterReach, zoomAbout, zoomRange, type ExplorerFrame, type ExplorerView, type Finger, type FollowTarget,
} from '../explorer-view';
import { CARD_FOCUS_Z, oceanScale, WORLD } from '../steering';
import { createMarineMotion } from '../marine-motion';

const PHONE: ExplorerFrame = { width: 390, height: 844, level: 1 };
const TABLET: ExplorerFrame = { width: 1180, height: 820, level: 6 };
const k = EXPLORER.depthStretch;
const WATER = EXPLORER.reach - EXPLORER.edge;
/** Half the water the screen shows across and in depth at this zoom (units). */
const halfView = (frame: ExplorerFrame, zoom: number) => ({ x: frame.width / (2 * zoom), z: frame.height * k / (2 * zoom) });
/** The spot on the water under a screen point (points from the middle). */
const under = (view: ExplorerView, x: number, y: number) => ({ x: view.x + x / view.zoom, z: view.z + y * k / view.zoom });
const middle = (fingers: readonly Finger[]) => ({ x: fingers.reduce((s, f) => s + f.x, 0) / fingers.length, y: fingers.reduce((s, f) => s + f.y, 0) / fingers.length });
const spread = (fingers: readonly Finger[]) => { const m = middle(fingers); return fingers.reduce((s, f) => s + Math.hypot(f.x - m.x, f.y - m.y), 0) / fingers.length; };
const settle = (explorer: ReturnType<typeof createExplorer>, frames = 120) => { for (let i = 0; i < frames; i++) explorer.step(1 / 60); };
const opened = (frame: ExplorerFrame) => { const explorer = createExplorer(frame); explorer.resize(frame); return explorer; };

test('Zen stays at one island through a long drift and pauses in place without catch-up', () => {
  const frame: ExplorerFrame = { ...PHONE, islands: [[0, 0], [-1.6, -24.8]] };
  const explorer = opened(frame);
  const zen = explorer.startZen(1);
  const start = { ...explorer.view };
  let maxDistance = 0, maxSpeed = 0;
  for (let i = 0; i < 18000; i++) {
    const before = explorer.view;
    const view = explorer.step(1 / 30);
    maxDistance = Math.max(maxDistance, Math.hypot(view.x + 1.6, view.z + 24.8));
    maxSpeed = Math.max(maxSpeed, 30 * Math.hypot(view.x - before.x, view.z - before.z));
  }
  expect(maxDistance).toBeLessThan(3);
  expect(maxSpeed).toBeLessThanOrEqual(.621);
  expect(explorer.view).not.toEqual(start);
  zen.pause(true);
  const frozen = { ...explorer.view };
  settle(explorer);
  expect(explorer.view).toEqual(frozen);
  zen.pause(false);
  expect(Math.abs(explorer.step(600).x - frozen.x)).toBeLessThan(.063);
  explorer.holdStill(true);
  const still = { ...explorer.view };
  settle(explorer);
  expect(explorer.view).toEqual(still);
  explorer.endZen();
  explorer.visit(0);
  expect(explorer.view).toEqual(islandView(frame, 0, 0));
});

test('the camera eases closer during a crossing, lingers, then returns to a wider view', () => {
  const explorer = opened(PHONE);
  const zen = explorer.startZen(0);
  const motion = createMarineMotion([
    { model: 'humpback-whale', lane: 0 }, { model: 'bottlenose-dolphin', lane: 2 },
  ], 4, { seed: .37, cadence: 30, frameZ: explorerFrameZ(4), focus: 0, moves: { only: [] }, leap: 0 });
  const disconnect = zen.connect(motion);
  settle(explorer, 1200);
  const idle = explorer.view.zoom;
  for (let i = 0; i < 22 * 30; i++) motion.step(1 / 30, true);
  expect(motion.pair()?.kind).toBe('crossing');
  settle(explorer, 360);
  const closer = explorer.view.zoom;
  expect(closer).toBeGreaterThan(idle * 1.2);
  disconnect();
  expect(motion.pair()).toBeNull();
  settle(explorer, 120);
  expect(explorer.view.zoom).toBeGreaterThan(closer);
  settle(explorer, 1200);
  expect(explorer.view.zoom).toBeLessThan(closer * .9);
});

/** A small deterministic random number generator, so a failing case can be replayed. */
const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('the depth stretch matches the island camera, from (0, 12, 6) looking at (0, -.15, 0)', () => {
  const forward = { y: -12.15, z: -6 }, length = Math.hypot(forward.y, forward.z);
  expect(k).toBeCloseTo(length / 12.15, 6);
});

test('it opens all the way out: the whole ocean and every animal in view, its water filling the screen to every edge', () => {
  const frames: ExplorerFrame[] = [PHONE, { ...PHONE, level: 6 }, { width: 430, height: 932, level: 6 }, { width: 360, height: 800, level: 6 }, TABLET, { width: 1440, height: 900, level: 1 }, { width: 1280, height: 800, level: 1 }, { width: 1180, height: 820, level: 3 }, { width: 844, height: 390, level: 1 }];
  for (const frame of frames) {
    const { min, max } = zoomRange(frame), half = halfView(frame, min), s = oceanScale(frame.level);
    // (looked at where Home's card looks at the island: CARD_FOCUS_Z toward the viewer)
    expect(overview(frame)).toEqual({ x: 0, z: CARD_FOCUS_Z, zoom: min });
    // The swimming area, and a little water around it, all on screen.
    expect(half.x).toBeGreaterThanOrEqual(WORLD.x * s + EXPLORER.frame - 1e-9);
    expect(half.z).toBeGreaterThanOrEqual(WORLD.z * s + EXPLORER.frame - 1e-9);
    // Its animals as they are seen, looked at CARD_FOCUS_Z toward the viewer: from one at the surface at the frame's top (seen farther up) to
    // one deep at its bottom (seen farther down), with half a unit to spare each way (a body's half-length at the frame's edge).
    const view = overview(frame), fz = explorerFrameZ(frame.level), top = seenAt(-fz, 0), bottom = seenAt(fz, -1.5);
    expect(top - (view.z - half.z)).toBeGreaterThanOrEqual(.5);
    expect(view.z + half.z - bottom).toBeGreaterThanOrEqual(.5);
    // Water to every edge of the screen: no haze, no background showing.
    expect(half.x).toBeLessThanOrEqual(WATER + 1e-9);
    expect(half.z).toBeLessThanOrEqual(WATER + 1e-9);
    // And a long way in, to see the smaller things.
    expect(max).toBeGreaterThanOrEqual(min * 2);
    expect(Math.min(frame.width, frame.height) / max).toBeLessThanOrEqual(EXPLORER.closest + 1e-9);
  }
  // A phone zooms in about seven times.
  expect(zoomRange(PHONE).max / zoomRange(PHONE).min).toBeGreaterThan(6.5);
});

test('panning keeps the spot under the finger under it, and stops a little past the swimming area, inside the water', () => {
  const start = { x: 0, z: 0, zoom: zoomRange(PHONE).min * 3 };
  const moved = panBy(PHONE, start, 40, -30);
  expect(moved.x).toBeCloseTo(-40 / start.zoom, 9);
  expect(moved.z).toBeCloseTo(30 * k / start.zoom, 9);
  const far = panBy(PHONE, start, -1e5, 1e5), limit = panLimit(PHONE, start.zoom), half = halfView(PHONE, start.zoom);
  expect(far.x).toBeCloseTo(limit.x, 9);
  // (up and down, about where the card looks at the island)
  expect(limit.cz).toBeCloseTo(CARD_FOCUS_Z, 12);
  expect(far.z).toBeCloseTo(limit.cz - limit.z, 9);
  expect(far.x + half.x).toBeCloseTo(WORLD.x + EXPLORER.margin, 9);
  // All the way out, everything is in view; zoomed in a little, a phone moves up and down as well as across.
  expect(panLimit(PHONE, zoomRange(PHONE).min).z).toBe(0);
  expect(panLimit(PHONE, zoomRange(PHONE).min * 2.5).z).toBeGreaterThan(.5);
});

test('zooming about a point keeps the spot under it, within the zoom limits', () => {
  const view = { x: .4, z: -.3, zoom: zoomRange(PHONE).min * 3 }, fx = 60, fy = -110;
  const zoomed = zoomAbout(PHONE, view, 1.5, fx, fy);
  expect(zoomed.zoom).toBeCloseTo(view.zoom * 1.5, 9);
  expect(under(zoomed, fx, fy).x).toBeCloseTo(under(view, fx, fy).x, 9);
  expect(under(zoomed, fx, fy).z).toBeCloseTo(under(view, fx, fy).z, 9);
  expect(zoomAbout(PHONE, view, 100, 0, 0).zoom).toBeCloseTo(zoomRange(PHONE).max, 9);
  expect(zoomAbout(PHONE, view, .001, 0, 0).zoom).toBeCloseTo(zoomRange(PHONE).min, 9);
  const range = zoomRange(TABLET), clamped = clampView(TABLET, { x: 50, z: -50, zoom: range.max * 3 });
  expect(clamped).toEqual({ x: panLimit(TABLET, range.max).x, z: panLimit(TABLET, range.max).cz - panLimit(TABLET, range.max).z, zoom: range.max });
});

test('one finger drags the water: the spot under it stays under it, move by move', () => {
  const explorer = opened(PHONE);
  explorer.zoomAt(3, 0, 0);
  let finger = { id: 1, x: 20, y: 30 }, t = 0;
  explorer.touch([finger], t);
  const spot = under(explorer.view, finger.x, finger.y);
  for (let i = 1; i <= 20; i++) {
    finger = { id: 1, x: 20 - i * 3, y: 30 + i * 2 };
    explorer.touch([finger], t += 16);
    expect(under(explorer.view, finger.x, finger.y).x).toBeCloseTo(spot.x, 9);
    expect(under(explorer.view, finger.x, finger.y).z).toBeCloseTo(spot.z, 9);
  }
});

test('two fingers pinch: the zoom follows their spread, and the spot between them stays between them as they move', () => {
  // Zoomed in a little and drifting sideways, so the limits never stop the pair and it stays short of all the way in (the random test below covers the limits).
  const explorer = opened(PHONE);
  explorer.zoomAt(2, 0, 0);
  let t = 0, a = { id: 1, x: -20, y: 0 }, b = { id: 2, x: 20, y: 10 };
  explorer.touch([a], t);
  explorer.touch([a, b], t += 5);
  const spot = under(explorer.view, (a.x + b.x) / 2, (a.y + b.y) / 2), zoom0 = explorer.view.zoom;
  // Spread apart while the pair drifts to the right: in, about the moving middle.
  for (let i = 1; i <= 15; i++) {
    a = { id: 1, x: -20 - i * 3 + i * 2, y: 0 }; b = { id: 2, x: 20 + i * 3 + i * 2, y: 10 };
    explorer.touch([a, b], t += 16);
    const m = middle([a, b]);
    expect(under(explorer.view, m.x, m.y).x).toBeCloseTo(spot.x, 9);
    expect(under(explorer.view, m.x, m.y).z).toBeCloseTo(spot.z, 9);
  }
  expect(explorer.view.zoom / zoom0).toBeCloseTo(spread([a, b]) / 20.6155, 3);
  // Back together: out again, the same smooth way.
  for (let i = 1; i <= 10; i++) { a = { id: 1, x: a.x + 5, y: a.y }; b = { id: 2, x: b.x - 5, y: b.y }; explorer.touch([a, b], t += 16); }
  expect(explorer.view.zoom / zoom0).toBeCloseTo(spread([a, b]) / 20.6155, 3);
  explorer.touch([], t += 16);
});

test('fingers moved one at a time (as the web sends them) count as one move: a limit met halfway holds nothing back', () => {
  // Zoomed in a little near the far edge, where the limit draws in as the view zooms out (a case found driving the web build with multi-touch).
  const place = () => {
    const explorer = opened(PHONE);
    explorer.zoomAt(89.16 / explorer.view.zoom, 0, 0);
    explorer.touch([{ id: 9, x: 100, y: 100 }], 0);
    // (dragged as far up the water as the edge's limit is from the island: farther as the swimming area widens, VIEW_ZOOM, and as the
    // limits are about where the card looks, CARD_FOCUS_Z toward the viewer)
    explorer.touch([{ id: 9, x: -64, y: 65.5 - (WORLD.z - 4.3 + CARD_FOCUS_Z) * 89.16 / k }], 16);
    explorer.touch([], 1000);
    explorer.touch([{ id: 1, x: 109, y: 7.5 }, { id: 2, x: 73.9, y: 65.8 }], 1100);
    return explorer;
  };
  const a = { id: 1, x: 114.7, y: 3.6 }, b = { id: 2, x: 81.8, y: 60.4 }, was = { x: (109 + 73.9) / 2, y: (7.5 + 65.8) / 2 };
  const together = place(), apart = place(), halfway = place(), start = together.view;
  expect(start.z).toBeLessThan(panLimit(PHONE, start.zoom).cz + panLimit(PHONE, start.zoom).z);
  together.touch([a, b], 1116);
  // The second finger's move first, then the first's, as two events.
  apart.touch([{ id: 1, x: 109, y: 7.5 }, b], 1116);
  apart.touch([a, b], 1116);
  expect(apart.view).toEqual(together.view);
  // Followed only as the fingers both moved: the water between them stayed there, the zoom with their spread.
  const m = middle([a, b]);
  expect(under(together.view, m.x, m.y).x).toBeCloseTo(under(start, was.x, was.y).x, 9);
  expect(under(together.view, m.x, m.y).z).toBeCloseTo(under(start, was.x, was.y).z, 9);
  expect(together.view.zoom).toBeCloseTo(start.zoom * spread([a, b]) / spread([{ id: 1, x: 109, y: 7.5 }, { id: 2, x: 73.9, y: 65.8 }]), 9);
  // Followed a finger at a time, the first half pinches in, meets the drawn-in limit, and the water slips.
  halfway.touch([{ id: 1, x: 109, y: 7.5 }, b], 1116);
  expect(halfway.view.z).toBeCloseTo(panLimit(PHONE, halfway.view.zoom).cz + panLimit(PHONE, halfway.view.zoom).z, 9);
  halfway.touch([a, b], 1116);
  expect(Math.abs(halfway.view.z - together.view.z) * together.view.zoom / k).toBeGreaterThan(5);
});

test('a finger landing or lifting never moves the view, however far from the others; nothing glides after a pinch', () => {
  const explorer = opened(PHONE);
  explorer.zoomAt(2.5, 0, 0);
  let t = 0;
  explorer.touch([{ id: 1, x: 0, y: 0 }], t);
  explorer.touch([{ id: 1, x: -15, y: 0 }], t += 16);
  const before = explorer.view;
  explorer.touch([{ id: 1, x: -15, y: 0 }, { id: 2, x: 150, y: 220 }], t += 16);
  expect(explorer.view).toEqual(before);
  explorer.touch([{ id: 1, x: -15, y: 0 }, { id: 2, x: 150, y: 220 }, { id: 3, x: -120, y: -200 }], t += 16);
  expect(explorer.view).toEqual(before);
  explorer.touch([{ id: 3, x: -120, y: -200 }], t += 16);
  expect(explorer.view).toEqual(before);
  // The finger left behind drags on from where it is.
  explorer.touch([{ id: 3, x: -100, y: -200 }], t += 16);
  expect(explorer.view.x).toBeCloseTo(before.x - 20 / before.zoom, 9);
  // It lifts moving fast, but this touch pinched: no glide.
  explorer.touch([{ id: 3, x: -40, y: -200 }], t += 16);
  explorer.touch([], t += 4);
  expect(explorer.moving).toBe(false);
});

test('fingers pinched almost together only drag: the zoom never snaps as their spread nears nothing', () => {
  const explorer = opened(PHONE);
  explorer.zoomAt(4, 0, 0);
  const zoom = explorer.view.zoom;
  let t = 0;
  explorer.touch([{ id: 1, x: -30, y: 0 }, { id: 2, x: 30, y: 0 }], t);
  explorer.touch([{ id: 1, x: -12, y: 0 }, { id: 2, x: 12, y: 0 }], t += 16);
  expect(explorer.view.zoom).toBeCloseTo(zoom * 12 / 30, 9);
  const settled = explorer.view.zoom;
  // Closer than real fingers come: a wobble of a point or two doesn't zoom at all.
  explorer.touch([{ id: 1, x: -2, y: 0 }, { id: 2, x: 2, y: 0 }], t += 16);
  explorer.touch([{ id: 1, x: -.5, y: 1 }, { id: 2, x: .5, y: -1 }], t += 16);
  explorer.touch([{ id: 1, x: -4, y: 0 }, { id: 2, x: 4, y: 0 }], t += 16);
  expect(explorer.view.zoom).toBe(settled);
  explorer.touch([], t += 16);
});

test('let go of a fast drag and the view glides on and slows, capped in speed; slow, or stopped before lifting, it stays', () => {
  const explorer = opened(PHONE);
  explorer.zoomAt(4, 0, 0);
  const drag = (speed: number, pause = 0) => {
    let t = 1000 * Math.random(), x = 0;
    explorer.touch([{ id: 7, x, y: 0 }], t);
    for (let i = 0; i < 8; i++) explorer.touch([{ id: 7, x: x -= speed * .016, y: 0 }], t += 16);
    explorer.touch([], t + 4 + pause);
  };
  drag(EXPLORER.flick * .6);
  expect(explorer.moving).toBe(false);
  drag(900, 150);
  expect(explorer.moving).toBe(false);
  drag(900);
  expect(explorer.moving).toBe(true);
  const x0 = explorer.view.x;
  explorer.step(1 / 60);
  const x1 = explorer.view.x;
  settle(explorer, 240);
  expect(x1).toBeGreaterThan(x0);
  expect(explorer.moving).toBe(false);
  // However hard the flick (or however bunched the touch events), no faster than the top speed.
  drag(50000);
  const a = explorer.view.x;
  explorer.step(1 / 60);
  expect((explorer.view.x - a) * explorer.view.zoom * 60).toBeLessThanOrEqual(EXPLORER.topSpeed + 1e-6);
  // A touch taken away by the system doesn't glide either.
  let t = 0;
  explorer.touch([{ id: 9, x: 0, y: 0 }], t);
  for (let i = 0; i < 8; i++) explorer.touch([{ id: 9, x: i * 20, y: 0 }], t += 16);
  explorer.touch([], t + 4, true);
  expect(explorer.moving).toBe(false);
});

test('random touches, hundreds of them: the water under the fingers stays under them, nothing ever jumps, and every touch ends inside the limits', () => {
  for (let session = 0; session < 400; session++) {
    const rand = random(session + 1), frame = [PHONE, TABLET, { width: 430, height: 932, level: 3 }][session % 3];
    const explorer = opened(frame), range = zoomRange(frame);
    if (rand() < .5) explorer.zoomAt(1 + rand() * 4, 0, 0);
    // The zoom the fingers' spread asks for, with no limits.
    let fingers: Finger[] = [], next = 1, t = 0, asked = explorer.view.zoom;
    for (let step = 0; step < 80; step++) {
      const roll = rand();
      let moved: Finger[];
      if (fingers.length === 0 || (roll < .08 && fingers.length < 4)) {
        moved = [...fingers, { id: next++, x: (rand() - .5) * frame.width * .8, y: (rand() - .5) * frame.height * .8 }];
      } else if (roll < .14) {
        const lift = Math.floor(rand() * fingers.length);
        moved = fingers.filter((_, i) => i !== lift);
      } else {
        // Every finger moves a little: together (a drag), apart or together (a pinch), or round (a twist).
        const dx = (rand() - .5) * 24, dy = (rand() - .5) * 24, grow = 1 + (rand() - .5) * .12, turn = (rand() - .5) * .1, m = middle(fingers);
        moved = fingers.map((f) => {
          const rx = f.x - m.x, ry = f.y - m.y;
          return { id: f.id, x: m.x + dx + (rx * Math.cos(turn) - ry * Math.sin(turn)) * grow, y: m.y + dy + (rx * Math.sin(turn) + ry * Math.cos(turn)) * grow };
        });
      }
      const before = explorer.view;
      if (fingers.length === 0) asked = before.zoom;
      explorer.touch(moved, t += 16);
      const after = explorer.view, same = moved.length === fingers.length && moved.every((f) => fingers.some((g) => g.id === f.id));
      // Mid-touch, never far past the limits: a pinch stretches a little past the zoom range, the view within the water for that zoom.
      const limit = panLimit(frame, after.zoom);
      expect(Math.abs(after.x - limit.cx)).toBeLessThanOrEqual(limit.x + 1e-9);
      expect(Math.abs(after.z - limit.cz)).toBeLessThanOrEqual(limit.z + 1e-9);
      expect(after.zoom).toBeLessThan(range.max * EXPLORER.stretch);
      expect(after.zoom).toBeGreaterThan(range.min / EXPLORER.stretch);
      if (moved.length === 0) {
        // The last finger lifted: anywhere past the limits springs back inside them.
        settle(explorer);
        expect(clampView(frame, explorer.view)).toEqual(explorer.view);
      } else if (!same) {
        // A finger landed or lifted: the view stays exactly where it was.
        expect(after).toEqual(before);
      } else {
        const was = middle(fingers), now = middle(moved);
        const factor = moved.length > 1 && spread(fingers) >= EXPLORER.pinchFloor && spread(moved) >= EXPLORER.pinchFloor ? spread(moved) / spread(fingers) : 1;
        asked *= factor;
        // The zoom is the fingers' own (stretched only past the limits)...
        expect(after.zoom).toBeCloseTo(factor === 1 ? before.zoom : stretchZoom(frame, asked), 6);
        // ...and unless the edge of the water stopped it, the spot that was under the fingers is under them still.
        const target = under(before, was.x, was.y), landed = under(after, now.x, now.y);
        const atEdge = Math.abs(Math.abs(after.x - limit.cx) - limit.x) < 1e-9 || Math.abs(Math.abs(after.z - limit.cz) - limit.z) < 1e-9;
        if (!atEdge) {
          expect(landed.x).toBeCloseTo(target.x, 6);
          expect(landed.z).toBeCloseTo(target.z, 6);
        }
        // Never a jump: the zoom changes no more than the fingers' spread did (past a limit, less).
        expect(Math.abs(Math.log(after.zoom / before.zoom))).toBeLessThanOrEqual(Math.abs(Math.log(factor)) + 1e-9);
      }
      fingers = moved;
    }
    explorer.touch([], t += 16);
    settle(explorer);
    expect(clampView(frame, explorer.view)).toEqual(explorer.view);
  }
});

test('quick pinches are never a double tap, however quick; two quick one-finger taps are', () => {
  const explorer = opened(PHONE), range = zoomRange(PHONE);
  explorer.zoomAt(4, 0, 0);
  let t = 0;
  const pinch = (from: number, to: number) => {
    for (let i = 0; i <= 3; i++) { const d = from + (to - from) * i / 3; explorer.touch([{ id: 1, x: -d, y: 40 }, { id: 2, x: d, y: 40 }], t += 16); }
    explorer.touch([], t += 16);
  };
  const tap = (x: number, y: number, hold = 60, drift = 0) => { explorer.touch([{ id: 5, x, y }], t); explorer.touch([{ id: 5, x: x + drift, y }], t += hold); explorer.touch([], t += 1); };
  // Two quick pinches in a row to zoom out (each a tenth of a second, a tenth apart): out, and out again.
  const start = explorer.view.zoom;
  pinch(70, 50); t += 100; pinch(70, 50);
  settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(start * (50 / 70) ** 2, 6);
  // Two quick taps with one finger: twice as close, about that spot.
  const zoom = explorer.view.zoom, spot = under(explorer.view, 40, -60);
  tap(40, -60); t += 120; tap(42, -58);
  settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(Math.min(zoom * EXPLORER.doubleTap, range.max), 6);
  expect(under(explorer.view, 40, -60).x).toBeCloseTo(spot.x, 6);
  // Not a double tap: a finger that drags, or lingers; taps too far apart in time or place; a tap then a pinch.
  const was = explorer.view.zoom;
  tap(0, 0, 60, 15); t += 100; tap(0, 0);
  t += 1000; tap(0, 0, 400); t += 100; tap(0, 0);
  t += 1000; tap(0, 0); t += 500; tap(0, 0);
  t += 1000; tap(0, 0); t += 100; tap(80, 0);
  t += 1000; tap(0, 0); t += 100; pinch(60, 61);
  settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(was * 61 / 60, 6);
});

test('pinched past either zoom limit, the zoom stretches with more and more resistance, and springs back once the fingers lift', () => {
  const explorer = opened(PHONE), range = zoomRange(PHONE);
  explorer.zoomAt(100, 0, 0);
  expect(explorer.view.zoom).toBeCloseTo(range.max, 9);
  // All the way in, the fingers spread to twice as far apart: past the limit, each step gives less than the last.
  let t = 0, d = 40, last = explorer.view.zoom, gave = Infinity;
  explorer.touch([{ id: 1, x: -d, y: 20 }, { id: 2, x: d, y: 20 }], t);
  const spot = under(explorer.view, 0, 20);
  for (let i = 0; i < 20; i++) {
    d *= 2 ** (1 / 20);
    explorer.touch([{ id: 1, x: -d, y: 20 }, { id: 2, x: d, y: 20 }], t += 16);
    const zoom = explorer.view.zoom, step = Math.log(zoom / last);
    expect(step).toBeGreaterThan(0);
    expect(step).toBeLessThan(gave);
    expect(zoom).toBeCloseTo(stretchZoom(PHONE, range.max * d / 40), 9);
    gave = step; last = zoom;
  }
  expect(explorer.view.zoom).toBeGreaterThan(range.max * 1.1);
  expect(explorer.view.zoom).toBeLessThan(range.max * EXPLORER.stretch);
  // Stretched about the fingers: what was between them is there still.
  expect(under(explorer.view, 0, 20).x).toBeCloseTo(spot.x, 6);
  // They lift: back to the limit, easing, about the same spot.
  explorer.touch([], t += 16);
  expect(explorer.moving).toBe(true);
  settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(range.max, 6);
  expect(under(explorer.view, 0, 20).x).toBeCloseTo(spot.x, 6);
  // All the way out, pinched in: stretched out a little (never so far the water stops filling the screen), and back.
  explorer.showAll(); settle(explorer);
  explorer.touch([{ id: 3, x: -100, y: 0 }, { id: 4, x: 100, y: 0 }], t += 16);
  explorer.touch([{ id: 3, x: -50, y: 0 }, { id: 4, x: 50, y: 0 }], t += 16);
  expect(explorer.view.zoom).toBeLessThan(range.min);
  expect(explorer.view.zoom).toBeGreaterThanOrEqual(Math.max(range.min / EXPLORER.stretch, range.cover));
  explorer.touch([], t += 16);
  settle(explorer);
  expect(explorer.view).toEqual(overview(PHONE));
  // A finger landing as it springs back stops it there, and the next move carries on from there without a jump.
  explorer.zoomAt(100, 0, 0);
  explorer.touch([{ id: 5, x: -40, y: 0 }, { id: 6, x: 40, y: 0 }], t += 16);
  explorer.touch([{ id: 5, x: -70, y: 0 }, { id: 6, x: 70, y: 0 }], t += 16);
  explorer.touch([], t += 16);
  explorer.step(1 / 60);
  const caught = explorer.view.zoom;
  expect(caught).toBeGreaterThan(range.max);
  explorer.touch([{ id: 7, x: -60, y: 0 }, { id: 8, x: 60, y: 0 }], t += 16);
  explorer.touch([{ id: 7, x: -60.3, y: 0 }, { id: 8, x: 60.3, y: 0 }], t += 16);
  expect(Math.abs(Math.log(explorer.view.zoom / caught))).toBeLessThan(Math.log(60.3 / 60) + 1e-9);
  expect(explorer.view.zoom).toBeGreaterThan(caught);
  explorer.touch([], t += 16);
  // Held still (reduced motion), it is back at the limit as they lift.
  settle(explorer);
  explorer.holdStill(true);
  explorer.touch([{ id: 9, x: -40, y: 0 }, { id: 10, x: 40, y: 0 }], t += 16);
  explorer.touch([{ id: 9, x: -80, y: 0 }, { id: 10, x: 80, y: 0 }], t += 16);
  explorer.touch([], t += 16);
  expect(explorer.view.zoom).toBeCloseTo(range.max, 9);
});

test('a pinch only tells the tap targets its zoom once it ends, not move by move', () => {
  const explorer = opened(PHONE), heard: number[] = [];
  explorer.subscribe((zoom) => heard.push(zoom));
  let t = 0, a = { id: 1, x: -10, y: 0 }, b = { id: 2, x: 10, y: 0 };
  explorer.touch([a, b], t);
  for (let i = 1; i <= 20; i++) { a = { id: 1, x: -10 - i * 8, y: 0 }; b = { id: 2, x: 10 + i * 8, y: 0 }; explorer.touch([a, b], t += 16); }
  expect(heard).toEqual([]);
  explorer.touch([], t += 16);
  expect(heard).toEqual([explorer.view.zoom]);
});

test('buttons and double taps ease in and out, the wheel zooms at once, and showing the whole ocean goes back to where it opened', () => {
  const explorer = createExplorer({ width: 1, height: 1, level: 1 }), heard: number[] = [];
  explorer.subscribe((zoom) => heard.push(zoom));
  explorer.resize(PHONE);
  expect(explorer.view).toEqual(overview(PHONE));
  explorer.zoomBy(EXPLORER.step);
  const first = explorer.step(1 / 60).zoom;
  expect(first).toBeGreaterThan(overview(PHONE).zoom);
  expect(first).toBeLessThan(overview(PHONE).zoom * EXPLORER.step);
  // Heard once, when it settles.
  const before = heard.length;
  settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(overview(PHONE).zoom * EXPLORER.step, 6);
  expect(heard.length).toBe(before + 1);
  // Zoom out from all the way out: it stays all the way out.
  explorer.showAll(); settle(explorer);
  explorer.zoomBy(1 / EXPLORER.step); settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(zoomRange(PHONE).min, 6);
  for (let i = 0; i < 8 && explorer.view.zoom < zoomRange(PHONE).max - 1e-6; i++) { explorer.zoomToward(0, 0); settle(explorer); }
  expect(explorer.view.zoom).toBeCloseTo(zoomRange(PHONE).max, 6);
  explorer.zoomToward(0, 0); settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(overview(PHONE).zoom, 6);
  explorer.zoomAt(1.5, 0, 0);
  expect(explorer.view.zoom).toBeCloseTo(overview(PHONE).zoom * 1.5, 6);
  explorer.showAll(); settle(explorer);
  expect(explorer.view).toEqual(overview(PHONE));
});

test('every move is heard (so a scene drawn on demand redraws), and held still the view jumps rather than sweeps', () => {
  const explorer = createExplorer({ width: 1, height: 1, level: 1 });
  let moves = 0;
  const unwatch = explorer.watch(() => { moves++; });
  explorer.resize(PHONE);
  explorer.touch([{ id: 1, x: 0, y: 0 }], 0);
  explorer.touch([{ id: 1, x: 10, y: 0 }], 16);
  explorer.zoomAt(1.2, 0, 0);
  explorer.zoomBy(EXPLORER.step);
  expect(moves).toBe(4);
  expect(explorer.moving).toBe(true);
  settle(explorer);
  expect(explorer.moving).toBe(false);
  explorer.zoomBy(EXPLORER.step);
  explorer.holdStill(true);
  expect(explorer.moving).toBe(false);
  const zoom = explorer.view.zoom;
  explorer.zoomBy(1 / EXPLORER.step);
  expect(explorer.view.zoom).toBeCloseTo(zoom / EXPLORER.step, 9);
  let t = 100;
  explorer.touch([{ id: 2, x: 0, y: 0 }], t);
  for (let i = 0; i < 8; i++) explorer.touch([{ id: 2, x: i * 20, y: 0 }], t += 16);
  explorer.touch([], t + 4);
  expect(explorer.moving).toBe(false);
  explorer.showAll();
  expect(explorer.view).toEqual(overview(PHONE));
  const heard = moves;
  unwatch();
  explorer.zoomAt(1.1, 0, 0);
  expect(moves).toBe(heard);
});

test('focusing on a spot eases over to it and in, never back out, within the limits', () => {
  const explorer = opened(PHONE), range = zoomRange(PHONE);
  explorer.focus(1.2, -.8, range.min * 4);
  settle(explorer, 180);
  expect(explorer.view).toEqual(clampView(PHONE, { x: 1.2, z: -.8, zoom: range.min * 4 }));
  expect(explorer.view.x).toBeCloseTo(1.2, 6);
  // Already closer than asked: it keeps the zoom; somewhere past the limits: as near as they allow.
  explorer.focus(0, 0, range.min * 2);
  settle(explorer, 180);
  expect(explorer.view.zoom).toBeCloseTo(range.min * 4, 6);
  explorer.focus(50, 0, range.min * 4);
  settle(explorer, 180);
  expect(explorer.view.x).toBeCloseTo(panLimit(PHONE, range.min * 4).x, 6);
});

// The archipelago in one ocean: the Coral Reef in the middle, the Kelp Forest to the north.
const ARCHIPELAGO = [ISLAND_PLACES['coral-reef'], ISLAND_PLACES['kelp-forest']];
const KELP = ISLAND_PLACES['kelp-forest'];

test('every island found is in one ocean: all the way out shows them all, and the view sails from one to the other and settles over each', () => {
  for (const base of [PHONE, { ...PHONE, level: 6 }, TABLET, { width: 1440, height: 900, level: 1 }]) {
    const frame = { ...base, islands: ARCHIPELAGO }, all = overview(frame), half = halfView(frame, all.zoom), s = oceanScale(frame.level);
    // Both islands' swimming areas on screen at once, and the water still to every edge.
    for (const [x, z] of ARCHIPELAGO) {
      expect(Math.abs(x - all.x) + WORLD.x * s).toBeLessThanOrEqual(half.x + 1e-6);
      expect(Math.abs(z - all.z) + WORLD.z * s).toBeLessThanOrEqual(half.z + 1e-6);
    }
    expect(zoomRange(frame).min).toBeLessThanOrEqual(zoomRange(base).min + 1e-9);
    // Over each island, as the explorer opens on one alone: its middle in the middle of the screen, looked at as Home's card looks at it.
    for (const [x, z] of ARCHIPELAGO) {
      const there = islandView(frame, x, z);
      expect(there.x).toBeCloseTo(x, 9);
      expect(there.z).toBeCloseTo(z + CARD_FOCUS_Z, 9);
      expect(there.zoom).toBeCloseTo(zoomRange({ ...base, islands: [[x, z]] }).min, 9);
    }
    // A long drag down the screen carries the view from the reef all the way over the Kelp Forest (and no farther than an island alone would let it).
    const home = islandView(frame, 0, 0), dragged = panBy(frame, home, 0, 1e5), alone = panLimit({ ...base, islands: [KELP] }, home.zoom);
    expect(dragged.z).toBeCloseTo(alone.cz - alone.z, 9);
  }
  // With Home's island alone, the explorer is exactly as before.
  expect(panLimit({ ...PHONE, islands: [[0, 0]] }, 40)).toEqual(panLimit(PHONE, 40));
  expect(overview({ ...TABLET, islands: [[0, 0]] })).toEqual(overview(TABLET));
});

test('the water reaches as far as a phone ever sees, and farther across a wide screen, so all the way out shows every island there too', () => {
  const all = Object.values(ISLAND_PLACES), s = oceanScale(6);
  // Phones, with every island or one alone, and a tablet on its side with one: never more than ever; an upright tablet with every island, hardly more.
  for (const frame of [PHONE, { ...PHONE, level: 6, islands: all }, { width: 430, height: 932, level: 6, islands: all }, TABLET]) {
    expect(waterReach(frame)).toEqual({ x: EXPLORER.reach, z: EXPLORER.reach });
  }
  expect(waterReach({ width: 820, height: 1180, level: 6, islands: all }).x).toBeLessThanOrEqual(EXPLORER.reach + 2);
  for (const base of [TABLET, { width: 1440, height: 900, level: 6 }, { width: 1920, height: 1080, level: 6 }]) {
    const frame = { ...base, islands: all }, reach = waterReach(frame), view = overview(frame), half = halfView(frame, view.zoom);
    expect(reach.x).toBeGreaterThan(EXPLORER.reach);
    expect(reach.x).toBeLessThanOrEqual(EXPLORER.farthest);
    expect(reach.z).toBe(EXPLORER.reach);
    for (const [x, z] of all) {
      expect(Math.abs(x - view.x) + WORLD.x * s).toBeLessThanOrEqual(half.x + 1e-6);
      expect(Math.abs(z - view.z) + WORLD.z * s).toBeLessThanOrEqual(half.z + 1e-6);
    }
    // The water still past every edge of the screen, with room for a pinch to stretch out a little (none
    // to spare once it reaches as far as it ever does).
    const xs = all.map((p) => p[0]), zs = all.map((p) => p[1]), spare = reach.x < EXPLORER.farthest ? EXPLORER.spare : 1;
    expect(view.x - half.x * spare).toBeGreaterThanOrEqual(Math.min(...xs) - reach.x + EXPLORER.edge - 1e-6);
    expect(view.x + half.x * spare).toBeLessThanOrEqual(Math.max(...xs) + reach.x - EXPLORER.edge + 1e-6);
    expect(view.z - half.z).toBeGreaterThanOrEqual(Math.min(...zs) - reach.z + EXPLORER.edge - 1e-6);
    expect(view.z + half.z).toBeLessThanOrEqual(Math.max(...zs) + reach.z - EXPLORER.edge + 1e-6);
  }
});

test('the label knows which island the view is over, and the open sea between them', () => {
  const frame = { ...PHONE, islands: ARCHIPELAGO };
  expect(nearestIsland(frame, { x: 0, z: 0 })).toBe(0);
  expect(nearestIsland(frame, { x: KELP[0], z: KELP[1] })).toBe(1);
  expect(nearestIsland(frame, { x: KELP[0] / 2, z: KELP[1] / 2 })).toBe(-1);
  expect(nearestIsland(frame, { x: .2, z: KELP[1] * .2 })).toBe(0);
  expect(nearestIsland(PHONE, { x: 50, z: 50 })).toBe(0);
});

test('the explorer opens on the island asked for, sails to another at a button, and tells the label as the view moves', () => {
  const frame = { ...PHONE, islands: ARCHIPELAGO }, explorer = createExplorer(frame, 1);
  explorer.resize(frame);
  expect(explorer.view).toEqual(islandView(frame, KELP[0], KELP[1]));
  expect(explorer.island).toBe(1);
  const heard: number[] = [];
  explorer.near((island) => heard.push(island));
  explorer.visit(0);
  // The label names where it is going as soon as it sets off.
  expect(heard).toEqual([0]);
  settle(explorer);
  expect(explorer.view).toEqual(islandView(frame, 0, 0));
  // Dragged out into the open sea between them, the label names neither; on over the Kelp Forest, that.
  let t = 0;
  const drag = (to: number) => {
    explorer.touch([{ id: 1, x: 0, y: 0 }], t += 16);
    for (let y = 0; y <= to; y += 20) explorer.touch([{ id: 1, x: 0, y }], t += 16);
    explorer.step(1 / 60);
    explorer.touch([], t += 400);
  };
  drag(explorer.view.zoom * -KELP[1] / 2 / k);
  expect(explorer.island).toBe(-1);
  drag(explorer.view.zoom * -KELP[1] / 2 / k);
  expect(explorer.island).toBe(1);
  expect(heard).toEqual([0, -1, 1]);
});

test('islands known only once it is open (the collection still loading): it opens on the one asked for then, unless the view has moved', () => {
  const alone = { ...PHONE, islands: [ISLAND_PLACES['coral-reef']] }, both = { ...PHONE, islands: ARCHIPELAGO };
  const explorer = createExplorer(alone);
  explorer.resize(alone);
  explorer.resize(both);
  explorer.open(1);
  expect(explorer.view).toEqual(islandView(both, KELP[0], KELP[1]));
  // Moved by hand, it stays where it was put.
  const later = createExplorer(alone);
  later.resize(alone);
  later.zoomBy(EXPLORER.step);
  settle(later);
  const put = later.view;
  later.resize(both);
  later.open(1);
  expect(later.view).toEqual(clampView(both, put));
});

test('a finger on the screen is touching, from the first one down until the last lifts or the system takes the touch away', () => {
  const explorer = opened(PHONE);
  expect(explorer.touching).toBe(false);
  explorer.touch([{ id: 1, x: 0, y: 0 }], 0);
  expect(explorer.touching).toBe(true);
  explorer.touch([{ id: 1, x: 0, y: 0 }, { id: 2, x: 40, y: 0 }], 16);
  explorer.touch([{ id: 2, x: 40, y: 0 }], 32);
  expect(explorer.touching).toBe(true);
  explorer.touch([], 48);
  expect(explorer.touching).toBe(false);
  explorer.touch([{ id: 3, x: 0, y: 0 }], 64);
  explorer.touch([], 70, true);
  expect(explorer.touching).toBe(false);
});

test('what the screen shows, as an island\'s animals are told it, is what the camera draws: at every height, from any island', () => {
  // The camera (explorer-camera.tsx) from (x, 12, z + 6) looking at (x, -.15, z): a point's place on screen (points from the middle, y down),
  // from its offset from the point looked at along the screen's right and up.
  const L = Math.hypot(12.15, 6), up = { y: 6 / L, z: -12.15 / L };
  const onScreen = (view: ExplorerView, x: number, y: number, z: number) => ({ x: (x - view.x) * view.zoom, y: -((y + .15) * up.y + (z - view.z) * up.z) * view.zoom });
  const rand = random(7);
  for (const frame of [{ ...PHONE, islands: Object.values(ISLAND_PLACES) }, { ...TABLET, islands: Object.values(ISLAND_PLACES) }]) {
    const range = zoomRange(frame), water = { x: 0, z: 0, halfX: 0, halfZ: 0 }, out = { x: 0, top: 0, bottom: 0, cx: 0 };
    for (let n = 0; n < 400; n++) {
      const view = clampView(frame, { x: (rand() - .5) * 10, z: (rand() - .5) * 60, zoom: range.min * (1 + rand() * 5) });
      expect(shownWater(frame, view, water)).toBe(water);
      const [px, pz] = frame.islands[n % frame.islands.length], y = -1.5 + rand() * 2.5;
      const shown = islandShown(water, px, pz, y, out);
      expect(shown).toBe(out);
      // A point in the island's own frame inside what it is told is on screen, and one outside it is off, whichever edge.
      for (let i = 0; i < 8; i++) {
        const lx = shown.cx + (rand() * 2 - 1) * shown.x * 1.3, lz = shown.top + (shown.bottom - shown.top) * (rand() * 1.6 - .3);
        const told = Math.abs(lx - shown.cx) <= shown.x && lz >= shown.top && lz <= shown.bottom;
        const drawn = onScreen(view, px + lx, y, pz + lz), seen = Math.abs(drawn.x) <= frame.width / 2 + 1e-6 && Math.abs(drawn.y) <= frame.height / 2 + 1e-6;
        expect(seen).toBe(told);
      }
      // Its edges are the screen's edges.
      expect(Math.abs(onScreen(view, px + shown.cx + shown.x, y, pz + shown.top).x)).toBeCloseTo(frame.width / 2, 6);
      expect(onScreen(view, px + shown.cx, y, pz + shown.top).y).toBeCloseTo(-frame.height / 2, 6);
      expect(onScreen(view, px + shown.cx, y, pz + shown.bottom).y).toBeCloseTo(frame.height / 2, 6);
    }
  }
});

test('over an island’s dry land a zoom heads for life: its own animal on screen whose zoomed view holds the most of them, else the reef’s edge, never so far the island leaves the screen; over the water, where it is asked', () => {
  // A round island of radius 2 at the origin, and a big screen's view of it (zoomed in by 2: a box reaching 10 each way, the life it heads
  // for at most EXPLORER.lifeReach of that from the spot).
  const islands = [{ x: 0, z: 0, land: (x: number, z: number) => Math.hypot(x, z) - 2 }];
  const shown = { x: 0, z: 0, halfX: 20, halfZ: 20 }, factor = 2, reach = EXPLORER.lifeReach * 10;
  expect(reach).toBeGreaterThan(5.5);
  // Over the water: nothing to change.
  expect(lifeNear(3, 0, shown, islands, [{ x: 4, z: 0, r: .5 }], factor)).toBeNull();
  // Over the land, with no animal wholly on screen (one off it, one half off its edge): the reef's edge, out from the middle through the spot.
  const edge = lifeNear(.5, 0, shown, islands, [{ x: 30, z: 0, r: .5 }, { x: 19.8, z: 0, r: .5 }], factor)!;
  expect(edge.z).toBeCloseTo(0, 9);
  expect(islands[0].land(edge.x, edge.z)).toBeGreaterThanOrEqual(EXPLORER.ring);
  expect(islands[0].land(edge.x, edge.z)).toBeLessThan(EXPLORER.ring + .06);
  // From the very middle: toward the viewer.
  expect(lifeNear(0, 0, shown, islands, [], factor)!.z).toBeGreaterThan(2);
  // Animals on screen: the one whose view, zoomed in with it in the middle, has the most of them wholly in it, not the nearest alone (a lone
  // octopus by the shore, nearer the spot than the pod but too far from it to share its view); of those that have as many, the nearest the spot.
  const octopus = { x: 5, z: 0, r: .3 }, pod = [{ x: -5.5, z: 0, r: .5 }, { x: -5.5, z: 1.5, r: .5 }, { x: -5.6, z: -1.5, r: .5 }];
  expect(lifeNear(0, 0, shown, islands, [octopus, ...pod], factor)).toEqual({ x: pod[0].x, z: pod[0].z });
  expect(lifeNear(0, 0, shown, islands, [octopus, pod[1], pod[2]], factor)).toEqual({ x: pod[1].x, z: pod[1].z });
  expect(lifeNear(0, 0, shown, islands, [octopus, { x: -5.5, z: -9, r: .5 }], factor)).toEqual({ x: octopus.x, z: octopus.z });
  // Another island's animals never lead it away, however many share a view: its own octopus still.
  const neighbours = pod.map((a) => ({ ...a, island: 1 }));
  expect(lifeNear(0, 0, shown, [...islands, { x: 0, z: -40, land: () => 1 }], [{ ...octopus, island: 0 }, ...neighbours], factor)).toEqual({ x: octopus.x, z: octopus.z });
  // Nor so far toward a neighbour 12.4 away that the view is no longer over its island (the label would name neither): within 12.4 x .35.
  const toward = lifeNear(0, 0, shown, [...islands, { x: 0, z: -12.4, land: () => 1 }], [{ x: 0, z: -6, r: .5, island: 0 }], factor)!;
  expect(toward.x).toBeCloseTo(0, 9);
  expect(toward.z).toBeCloseTo(-12.4 * (1 - EXPLORER.between) / 2, 9);
  expect(nearestIsland({ width: 390, height: 844, level: 1, islands: [[0, 0], [0, -12.4]] }, toward)).toBe(0);
  // Life far across the screen: only so far toward it that the spot stays well on screen (the next press finishes the move about the middle).
  const far = lifeNear(0, 0, shown, islands, [{ x: 18, z: -18, r: .5 }], factor)!;
  expect(far.x).toBeCloseTo(reach, 9);
  expect(far.z).toBeCloseTo(-reach, 9);
  // ...and the reef's edge too, on a phone's tall screen zoomed in (its shorter half sets how far: the view stays over the island).
  const phone = { x: 0, z: 0, halfX: 6, halfZ: 13 }, near = EXPLORER.lifeReach * 6 / EXPLORER.step;
  const ring = lifeNear(0, .5, phone, islands, [], EXPLORER.step)!;
  expect(ring.x).toBeCloseTo(0, 9);
  expect(ring.z - .5).toBeCloseTo(Math.min(near, 2 + EXPLORER.ring - .5), 1);
  expect(Math.abs(ring.z - .5)).toBeLessThanOrEqual(near + 1e-9);
});

test('the + button and a double tap over dry land zoom in toward the life the scene finds, bringing it to the middle; never zooming out, nor while a finger is down', () => {
  const spot = { x: 1.5, z: 2 }, asked: [number, number, number][] = [];
  const life = (x: number, z: number, _shown: unknown, factor: number) => { asked.push([x, z, factor]); return Math.hypot(x, z - CARD_FOCUS_Z) < .5 ? spot : null; };
  const onScreen = (view: ExplorerView) => ({ x: (spot.x - view.x) * view.zoom, y: (spot.z - view.z) * view.zoom / k });
  // (zoomed in a little first, so the pan limits never move the view: the life comes exactly to the middle)
  const explorer = opened(PHONE), stop = explorer.lookForLife(life);
  explorer.zoomAt(2.5, 0, 0);
  const start = explorer.view;
  // The + button, the middle of the screen over the island: in toward the life found there, which comes to the middle.
  explorer.zoomBy(EXPLORER.step);
  settle(explorer);
  expect(asked[0][0]).toBeCloseTo(start.x, 9);
  expect(asked[0][1]).toBeCloseTo(start.z, 9);
  expect(asked[0][2]).toBe(EXPLORER.step);
  expect(explorer.view.zoom).toBeCloseTo(start.zoom * EXPLORER.step, 6);
  expect(onScreen(explorer.view).x).toBeCloseTo(0, 6);
  expect(onScreen(explorer.view).y).toBeCloseTo(0, 6);
  // The middle now over the water (nothing found): about the middle.
  const middle = explorer.view;
  explorer.zoomBy(EXPLORER.step);
  settle(explorer);
  expect(explorer.view.x).toBeCloseTo(middle.x, 6);
  expect(explorer.view.z).toBeCloseTo(middle.z, 6);
  // A finger down elsewhere: the button zooms about the middle, and the scene is not asked; nor zooming out.
  explorer.showAll(); settle(explorer);
  const count = asked.length;
  explorer.touch([{ id: 1, x: 100, y: 200 }], 0);
  explorer.zoomBy(EXPLORER.step);
  expect(asked.length).toBe(count);
  explorer.touch([], 10, true);
  settle(explorer);
  expect(explorer.view.x).toBeCloseTo(overview(PHONE).x, 6);
  explorer.zoomBy(1 / EXPLORER.step);
  expect(asked.length).toBe(count);
  // A double tap over the land: in toward the life, at the double tap's zoom.
  explorer.showAll(); settle(explorer);
  explorer.zoomAt(2.5, 0, 0);
  let t = 1000;
  const tap = (x: number, y: number) => { explorer.touch([{ id: 5, x, y }], t); explorer.touch([{ id: 5, x, y }], t += 40); explorer.touch([], t += 1); };
  tap(0, 0); t += 120; tap(1, 1);
  expect(asked[asked.length - 1][2]).toBe(EXPLORER.doubleTap);
  settle(explorer);
  expect(explorer.view.zoom).toBeCloseTo(start.zoom * EXPLORER.doubleTap, 6);
  expect(onScreen(explorer.view).x).toBeCloseTo(0, 6);
  expect(onScreen(explorer.view).y).toBeCloseTo(0, 6);
  // Stopped: back to the middle, as before.
  stop();
  explorer.showAll(); settle(explorer);
  const n = asked.length;
  explorer.zoomBy(EXPLORER.step); settle(explorer);
  expect(asked.length).toBe(n);
  expect(explorer.view.x).toBeCloseTo(overview(PHONE).x, 6);
});

test('the explorer\'s animals keep to the level\'s own frame height, as far as that keeps neighbours\' waters apart (explorer-frame.test.ts)', () => {
  for (let level = 1; level <= 6; level++) {
    expect(explorerFrameZ(level)).toBeLessThanOrEqual(WORLD.z * oceanScale(level) + 1e-12);
    expect(explorerFrameZ(level)).toBeGreaterThan(WORLD.z * oceanScale(1) - 1e-12);
  }
  expect(explorerFrameZ(1)).toBe(WORLD.z * oceanScale(1));
  expect(explorerFrameZ(6)).toBeLessThan(WORLD.z * oceanScale(6));
});

// ── Following an animal met in the water ──────────────────────────────────────────────────────────────────────────────────────────

/** An animal lapping its island: `radius` units out, `speed` units a second round, `length` long. */
const lapping = (radius = 3, speed = .4, length = 2) => {
  const target: FollowTarget = { x: 0, z: 0, heading: 0, length, seen: true, arriving: false };
  const move = (t: number) => {
    const angle = t * speed / radius;
    target.x = radius * Math.cos(angle); target.z = radius * Math.sin(angle);
    // (its nose along the way round: d/dt of (cos, sin) is (-sin, cos), and a heading is atan2(dx, dz))
    target.heading = Math.atan2(-Math.sin(angle), Math.cos(angle));
  };
  move(0);
  return { target, move };
};
/** How far (points) an animal is on screen from its place: FOLLOW.lead of the screen's shorter side behind the middle, along its heading. */
const offPlace = (view: ExplorerView, frame: ExplorerFrame, target: FollowTarget) => {
  const dx = (target.x - view.x) * view.zoom, dy = (target.z - view.z) * view.zoom / k;
  const sx = Math.sin(target.heading), sy = Math.cos(target.heading) / k, n = Math.hypot(sx, sy), lead = FOLLOW.lead * Math.min(frame.width, frame.height);
  return Math.hypot(dx + sx / n * lead, dy + sy / n * lead);
};

test('a second tap preserves a developing encounter until a drag takes control', () => {
  const explorer = opened(PHONE), animal = lapping();
  animal.target.wide = true;
  explorer.follow(() => animal.target);
  const finger = { id: 1, x: 0, y: 0 };
  explorer.touch([finger], 0);
  explorer.touch([], 50);
  expect(explorer.following).toBe(true);
  explorer.touch([finger], 150);
  explorer.touch([{ ...finger, x: 50 }], 200);
  expect(explorer.following).toBe(false);
});

test('the follow shot leaves water around a whole animal and centres the action above the card after rotation', () => {
  const explorer = opened(PHONE), animal = lapping(2, .4, 2);
  explorer.followInsets(96, 196);
  explorer.follow(() => animal.target);
  settle(explorer, 360);
  expect(explorer.view.zoom * 2).toBeCloseTo(390 * FOLLOW.fill, 1);
  animal.target.wide = true;
  settle(explorer, 360);
  expect(explorer.view.zoom * 2).toBeCloseTo(390 * FOLLOW.actionFill, 1);
  explorer.resize({ ...PHONE, width: 844, height: 390 });
  explorer.followInsets(82, 108);
  settle(explorer, 360);
  expect(explorer.view.zoom * 2).toBeCloseTo(200 * FOLLOW.actionHeight, 1);
  const y = 195 + (animal.target.z - explorer.view.z) * explorer.view.zoom / k;
  expect(y).toBeCloseTo(182, 0);
  animal.target.actionSpan = 4.4;
  settle(explorer, 360);
  expect(explorer.view.zoom * 4.4).toBeCloseTo(200 * .86, 1);
  expect(explorer.fitsAction(4.4)).toBe(true);
  expect(explorer.fitsAction(5)).toBe(false);
  explorer.followInsets(160, 220);
  expect(explorer.fitsAction(5)).toBe(false);
  explorer.followInsets(82, 108);
  animal.target.wide = false;
  settle(explorer, 360);
  expect(explorer.view.zoom * 2).toBeCloseTo(200 * FOLLOW.height, 1);
});

test('following an animal round its island: within 15% of the screen of its place (the middle, less the lead) within 1.5 s, and kept there, zoomed so it is FOLLOW.fill of the width long', () => {
  for (const [frame, pixels] of [[PHONE, 1.25], [PHONE, 3], [TABLET, 2], [{ width: 430, height: 932, level: 3 }, 1.25]] as const) {
    for (const [radius, speed, length] of [[3, .4, 2], [2.4, .25, .85], [3.4, .6, 3]]) {
      const explorer = opened(frame), animal = lapping(radius, speed, length);
      explorer.setPixels(pixels);
      explorer.follow(() => animal.target);
      expect(explorer.following).toBe(true);
      const want = Math.min(Math.max(Math.min(FOLLOW.fill * frame.width, FOLLOW.height * frame.height) / length, zoomRange(frame).min), zoomRange(frame).max);
      let worst = 0;
      for (let i = 1; i <= 60 * 20; i++) {
        animal.move(i / 60);
        const view = explorer.step(1 / 60);
        // From 1.5 s on, never farther from its place than 15% of the screen's shorter side.
        if (i >= 90) worst = Math.max(worst, offPlace(view, frame, animal.target) / Math.min(frame.width, frame.height));
      }
      expect(worst).toBeLessThan(.15);
      expect(explorer.view.zoom).toBeCloseTo(want, 9);
      // Following is not moving: the scene's warm-up is not held up by it, and nothing glides.
      expect(explorer.moving).toBe(false);
      expect(explorer.touching).toBe(false);
    }
  }
});

test('the followed view is set on whole pixels: once its zoom has settled the coast moves only by whole pixels, and what is drawn is never more than half a pixel off a smooth path', () => {
  const frame = PHONE, pixels = 1.25, explorer = opened(frame), animal = lapping(3, .4, 2);
  explorer.setPixels(pixels);
  explorer.follow(() => animal.target);
  const drawn: ExplorerView[] = [];
  for (let i = 1; i <= 60 * 20; i++) { animal.move(i / 60); drawn.push(explorer.step(1 / 60)); }
  const settled = drawn.slice(60 * 6);
  const across = (v: ExplorerView) => v.zoom * pixels;
  for (let i = 1; i < settled.length; i++) {
    const a = settled[i - 1], b = settled[i];
    expect(b.zoom).toBe(a.zoom);
    // (the shift of anything that does not move, in pixels of the canvas, across and up the screen)
    const sx = (b.x - a.x) * across(b), sy = (b.z - a.z) * across(b) / k;
    expect(Math.abs(sx - Math.round(sx))).toBeLessThan(1e-6);
    expect(Math.abs(sy - Math.round(sy))).toBeLessThan(1e-6);
  }
  // Against the path smoothed over 9 frames, what is drawn is half a pixel off at most (p95).
  const off: number[] = [];
  for (let i = 4; i < settled.length - 4; i++) {
    let mx = 0, mz = 0;
    for (let j = -4; j <= 4; j++) { mx += settled[i + j].x / 9; mz += settled[i + j].z / 9; }
    off.push(Math.max(Math.abs(settled[i].x - mx) * across(settled[i]), Math.abs(settled[i].z - mz) * across(settled[i]) / k));
  }
  off.sort((a, b) => a - b);
  expect(off[Math.floor(off.length * .95)]).toBeLessThanOrEqual(.5);
});

test('a finger, a pinch, a button or the wheel stops the follow at once; a gone animal ends it; while it sounds out the view holds', () => {
  const stopsIt: ((e: ReturnType<typeof opened>) => void)[] = [
    (e) => e.touch([{ id: 1, x: 10, y: 10 }], 1000),
    (e) => e.touch([{ id: 1, x: -40, y: 0 }, { id: 2, x: 40, y: 0 }], 1000),
    (e) => e.zoomBy(EXPLORER.step),
    (e) => e.showAll(),
    (e) => e.visit(0),
    (e) => e.zoomAt(1.1, 0, 0),
    (e) => e.focus(0, 0, 100),
    (e) => e.unfollow(),
  ];
  for (const stop of stopsIt) {
    const explorer = opened(PHONE), animal = lapping();
    explorer.follow(() => animal.target);
    for (let i = 1; i <= 30; i++) { animal.move(i / 60); explorer.step(1 / 60); }
    stop(explorer);
    expect(explorer.following).toBe(false);
    const was = explorer.view;
    animal.move(2);
    explorer.step(1 / 60);
    // (an eased move, a button's, goes on to its own goal; anything else stays: never after the animal)
    if (explorer.moving) continue;
    expect(explorer.view).toEqual(was);
  }
  // Sounding out: the view holds still where it is, and picks it up again as it comes back.
  const explorer = opened(PHONE), animal = lapping();
  explorer.follow(() => animal.target);
  for (let i = 1; i <= 120; i++) { animal.move(i / 60); explorer.step(1 / 60); }
  animal.target.seen = false;
  const held = explorer.view;
  for (let i = 121; i <= 300; i++) { animal.move(i / 60); expect(explorer.step(1 / 60)).toEqual(held); }
  animal.target.seen = true;
  for (let i = 301; i <= 480; i++) { animal.move(i / 60); explorer.step(1 / 60); }
  expect(explorer.view).not.toEqual(held);
  expect(offPlace(explorer.view, PHONE, animal.target) / PHONE.width).toBeLessThan(.15);
  // Gone (off the island): the follow ends where the view is.
  let gone = false;
  explorer.follow(() => (gone ? null : animal.target));
  explorer.step(1 / 60);
  gone = true;
  explorer.step(1 / 60);
  expect(explorer.following).toBe(false);
});

test('followed to the edge of its water, past where a finger may take the view: a finger carries it on from there without a jump, and once it lifts the view eases back inside', () => {
  const explorer = opened(PHONE), animal = lapping(3.2, .4, 2);
  // (at the bottom of the island's water, toward the viewer: a tall phone's view at this zoom may not go so far down)
  const target: FollowTarget = { ...animal.target, x: 0, z: 3.4, heading: Math.PI / 2 };
  explorer.follow(() => target);
  for (let i = 0; i < 600; i++) explorer.step(1 / 60);
  const zoom = explorer.view.zoom, limit = panLimit(PHONE, zoom);
  expect(Math.abs(explorer.view.z - limit.cz)).toBeGreaterThan(limit.z + .1);
  // A finger lands and drags back toward the island: the water under it stays under it, from where the view is (no jump to the limit; a drag
  // farther out is held where it is).
  let t = 5000, before = explorer.view;
  explorer.touch([{ id: 1, x: 0, y: 0 }], t);
  for (let i = 1; i <= 10; i++) {
    explorer.touch([{ id: 1, x: 0, y: i * 3 }], t += 16);
    const after = explorer.view;
    expect(after.z - before.z).toBeCloseTo(-3 * k / zoom, 9);
    before = after;
  }
  // It lifts: the view eases back inside the limits, never jumping.
  explorer.touch([], t += 200);
  expect(explorer.moving).toBe(true);
  let last = explorer.view;
  for (let i = 0; i < 180; i++) {
    const next = explorer.step(1 / 60);
    expect(Math.abs(next.z - last.z) * zoom / k).toBeLessThan(30);
    last = next;
  }
  expect(clampView(PHONE, explorer.view)).toEqual(explorer.view);
  // The wheel, too, eases it back rather than jumping.
  explorer.follow(() => target);
  for (let i = 0; i < 600; i++) explorer.step(1 / 60);
  explorer.zoomAt(1.05, 0, 0);
  expect(explorer.moving).toBe(true);
});

test('a follow that ends on its own past where a finger may take the view (the card closed, or the animal gone) eases back inside the limits, never jumping', () => {
  const end = (how: 'unfollow' | 'gone') => {
    const explorer = opened(PHONE), animal = lapping(3.2, .4, 2);
    const target: FollowTarget = { ...animal.target, x: 0, z: 3.4, heading: Math.PI / 2 };
    let there = true;
    explorer.follow(() => (there ? target : null));
    for (let i = 0; i < 600; i++) explorer.step(1 / 60);
    const zoom = explorer.view.zoom, limit = panLimit(PHONE, zoom);
    expect(Math.abs(explorer.view.z - limit.cz)).toBeGreaterThan(limit.z + .1);
    expect(explorer.opening).toBe(false);
    if (how === 'unfollow') explorer.unfollow(); else there = false;
    let last = explorer.step(1 / 60);
    expect(explorer.following).toBe(false);
    expect(explorer.moving).toBe(true);
    for (let i = 0; i < 300; i++) {
      const next = explorer.step(1 / 60);
      expect(Math.abs(next.z - last.z) * zoom / k).toBeLessThan(30);
      last = next;
    }
    expect(explorer.moving).toBe(false);
    expect(clampView(PHONE, explorer.view)).toEqual(explorer.view);
  };
  end('unfollow');
  end('gone');
  // Inside the limits already: the card closing leaves the view where it is (nothing moves).
  const explorer = opened(PHONE), resting: FollowTarget = { x: -.4, z: 0, heading: Math.PI / 2, length: 1.2, seen: true, arriving: false };
  explorer.follow(() => resting);
  for (let i = 0; i < 600; i++) explorer.step(1 / 60);
  expect(clampView(PHONE, explorer.view)).toEqual(explorer.view);
  const was = explorer.view;
  explorer.unfollow();
  expect(explorer.moving).toBe(false);
  expect(explorer.step(1 / 60)).toEqual(was);
  // Held still (reduced motion): straight back inside.
  const still = opened(PHONE), target: FollowTarget = { ...lapping(3.2, .4, 2).target, x: 0, z: 3.4, heading: Math.PI / 2 };
  still.follow(() => target);
  for (let i = 0; i < 600; i++) still.step(1 / 60);
  still.holdStill(true);
  still.follow(() => target);
  expect(clampView(PHONE, still.view)).not.toEqual(still.view);
  still.unfollow();
  expect(clampView(PHONE, still.view)).toEqual(still.view);
});

test('held still (reduced motion) the view jumps to the animal once, zoomed for it, with no spring and no lead; held still mid-follow, it jumps and stops', () => {
  const explorer = opened(PHONE), animal = lapping(2, .4, 2);
  // (the animal in the very middle: a follow may take the view past where a finger may, within the water, waterLimit)
  const jumped = () => ({ x: animal.target.x, z: animal.target.z, zoom: FOLLOW.fill * PHONE.width / 2 });
  expect(Math.abs(animal.target.z - waterLimit(PHONE, FOLLOW.fill * PHONE.width / 2).cz)).toBeLessThan(waterLimit(PHONE, FOLLOW.fill * PHONE.width / 2).z);
  explorer.holdStill(true);
  explorer.follow(() => animal.target);
  expect(explorer.following).toBe(false);
  expect(explorer.view).toEqual(jumped());
  const was = explorer.view;
  animal.move(5);
  explorer.step(1 / 60);
  expect(explorer.view).toEqual(was);
  explorer.holdStill(false);
  explorer.follow(() => animal.target);
  for (let i = 1; i <= 20; i++) explorer.step(1 / 60);
  explorer.holdStill(true);
  expect(explorer.following).toBe(false);
  expect(explorer.view).toEqual(jumped());
});

test('whoever listens hears whether the view is on an animal (followed, or awaited), as that changes: begun, stopped by a finger, the wheel or a button, the animal gone, a wait given up, the card closed', () => {
  const explorer = opened(PHONE), animal = lapping(2), heard: boolean[] = [];
  const leave = explorer.tracked((on) => heard.push(on));
  let there = true;
  explorer.follow(() => (there ? animal.target : null));
  explorer.touch([{ id: 1, x: 0, y: 0 }], 0);
  explorer.touch([], 50);
  explorer.follow(() => animal.target);
  explorer.zoomAt(1.1, 0, 0);
  explorer.follow(() => animal.target);
  explorer.zoomBy(EXPLORER.step);
  explorer.follow(() => (there ? animal.target : null));
  there = false;
  explorer.step(1 / 60);
  expect(heard).toEqual([true, false, true, false, true, false, true, false]);
  explorer.follow(() => null, true);
  for (let i = 0; i < 60 * (FOLLOW.wait + 1); i++) explorer.step(1 / 60);
  explorer.follow(() => animal.target);
  explorer.unfollow();
  // (a fixed creature is eased to, never followed: nothing to hear)
  explorer.follow(() => ({ ...animal.target, fixed: true }));
  expect(heard).toEqual([true, false, true, false, true, false, true, false, true, false, true, false]);
  leave();
  explorer.follow(() => animal.target);
  expect(heard).toHaveLength(12);
});

test('one of the reef’s small creatures (fixed: it stays at home) is not followed: the view eases to it once, zoomed in on it, and comes to rest; held still, it jumps', () => {
  const explorer = opened(PHONE), range = zoomRange(PHONE);
  const creature: FollowTarget = { x: .6, z: .9, heading: 0, length: .4, seen: true, arriving: false, fixed: true };
  explorer.follow(() => creature);
  expect(explorer.following).toBe(false);
  expect(explorer.moving).toBe(true);
  for (let i = 0; i < 600; i++) explorer.step(1 / 60);
  expect(explorer.moving).toBe(false);
  // Macro close-ups retain their original framing.
  const goal = clampView(PHONE, { x: creature.x, z: creature.z, zoom: Math.min(range.max, .45 * PHONE.width / creature.length) });
  expect(explorer.view.x).toBeCloseTo(goal.x, 3);
  expect(explorer.view.z).toBeCloseTo(goal.z, 3);
  expect(explorer.view.zoom).toBeCloseTo(goal.zoom, 2);
  // Held still (reduced motion): there at once.
  const near = opened(PHONE);
  near.holdStill(true);
  near.follow(() => creature);
  expect(near.following).toBe(false);
  expect(near.view).toEqual(goal);
});

test('an animal called in is waited for: the view stays until it is in sight in the view (or has arrived), then follows; one that never comes is given up', () => {
  const explorer = opened(PHONE), animal = lapping(3);
  let there = false;
  animal.target.arriving = true;
  // (out beyond the view on its way in)
  animal.target.x = 30;
  explorer.follow(() => (there ? animal.target : null), true);
  expect(explorer.following).toBe(false);
  expect(explorer.awaiting).toBe(true);
  const was = explorer.view;
  for (let i = 0; i < 60; i++) explorer.step(1 / 60);
  there = true;
  for (let i = 0; i < 60; i++) explorer.step(1 / 60);
  expect(explorer.view).toEqual(was);
  expect(explorer.awaiting).toBe(true);
  // In the view now (all the way out, the island's water is all in it): followed.
  animal.move(1);
  explorer.step(1 / 60);
  expect(explorer.following).toBe(true);
  for (let i = 2; i <= 200; i++) { animal.move(i / 60); explorer.step(1 / 60); }
  expect(explorer.view).not.toEqual(was);
  // Waiting for one does not stop an eased move under way (the explorer opening from Home's card, a button's zoom), nor mark the view moved.
  const easing = opened(PHONE);
  easing.zoomBy(EXPLORER.step);
  easing.follow(() => null, true);
  expect(easing.moving).toBe(true);
  for (let i = 0; i < 240; i++) easing.step(1 / 60);
  expect(easing.view.zoom).toBeCloseTo(zoomRange(PHONE).min * EXPLORER.step, 6);
  expect(easing.awaiting).toBe(true);
  const fresh = opened(PHONE);
  fresh.follow(() => null, true);
  expect(fresh.opening).toBe(true);
  // Never coming: given up after FOLLOW.wait, the view where it was.
  const again = opened(PHONE);
  again.follow(() => null, true);
  for (let i = 0; i < 60 * (FOLLOW.wait + 1); i++) again.step(1 / 60);
  expect(again.awaiting).toBe(false);
  expect(again.following).toBe(false);
});

test('the pose board answers for every island\'s animals, and a tap that no animal took meets the one whose body is nearest within TAP_ASSIST points', () => {
  const board = createPoseBoard();
  const reef = { pose: (id: string, out: ReturnType<typeof blankPose>) => { if (id !== 'reef-manta') return false; out.x = 1; out.z = 2; out.seen = true; return true; }, species: () => ['reef-manta'] };
  const kelp = { pose: (id: string, out: ReturnType<typeof blankPose>) => { if (id !== 'sea-otter') return false; out.x = -1.6; out.z = -24; out.seen = true; return true; }, species: () => ['sea-otter'] };
  const leave = board.join(reef);
  board.join(kelp);
  const out = blankPose();
  expect(board.poseOf('reef-manta', out)).toBe(out);
  expect(out.x).toBe(1);
  expect(board.poseOf('sea-otter', out)?.z).toBe(-24);
  expect(board.poseOf('orca', out)).toBeNull();
  expect(board.all().map((a) => a.id)).toEqual(['reef-manta', 'sea-otter']);
  leave();
  expect(board.poseOf('reef-manta', out)).toBeNull();
  // The tap assist: the nearest body, measured from its edge, within reach; nothing farther.
  const animals = [{ id: 'clownfish', x: 100, y: 100, r: 6 }, { id: 'day-octopus', x: 140, y: 100, r: 14 }, { id: 'whale-shark', x: 300, y: 300, r: 90 }];
  expect(TAP_ASSIST).toBe(22);
  expect(nearestTapped(animals, 100, 125)).toBe('clownfish');
  expect(nearestTapped(animals, 121, 100)).toBe('day-octopus');
  expect(nearestTapped(animals, 100, 100 + 6 + 22.5)).toBeNull();
  expect(nearestTapped(animals, 300, 300 - 90 - 20)).toBe('whale-shark');
  expect(nearestTapped(animals, 20, 400)).toBeNull();
  expect(nearestTapped([], 0, 0)).toBeNull();
  // A long body is a capsule along its length, as wide as it is (tapBody), not a circle as wide as it is long: a whale shark 112 points long
  // and 48 wide, swimming across the screen, reaches 22 points past its flank, not 54.
  const shark = tapBody('whale-shark', 0, 0, 56, 0, 0, 24);
  expect(shark).toEqual({ id: 'whale-shark', x: 0, y: 0, r: 24, ux: 32, uy: 0 });
  expect(nearestTapped([shark], 0, 24 + 21)).toBe('whale-shark');
  expect(nearestTapped([shark], 30, 24 + 21)).toBe('whale-shark');
  expect(nearestTapped([shark], 0, 24 + 23)).toBeNull();
  expect(nearestTapped([shark], 0, 56)).toBeNull();
  // Ahead of its nose, as far as beside its flank.
  expect(nearestTapped([shark], 56 + 21, 0)).toBe('whale-shark');
  expect(nearestTapped([shark], 56 + 23, 0)).toBeNull();
  // Wider than it is long (a manta, across its wings): the capsule lies across it.
  expect(tapBody('reef-manta', 10, 10, 0, -20, 40, 0)).toEqual({ id: 'reef-manta', x: 10, y: 10, r: 20, ux: 20, uy: 0 });
  // Round (or a point): a circle.
  expect(tapBody('clownfish', 0, 0, 6, 0, 0, 6)).toEqual({ id: 'clownfish', x: 0, y: 0, r: 6, ux: 0, uy: 0 });
  expect(nearestTapped([tapBody('dot', 0, 0, 0, 0, 0, 0)], 0, 22)).toBe('dot');
});
