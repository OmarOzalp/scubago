import { expect, test } from '@jest/globals';
import { ISLAND_PLACES } from '../archipelago';
import { cardEntryView, cardZoom, createExplorer, EXPLORER, EXPLORER_PICTURE_VERSION, explorerViewKey, islandsByView, islandView, overview, type ExplorerFrame } from '../explorer-view';
import { CARD_FOCUS_Z, oceanScale, VIEW_SPAN, WORLD } from '../steering';

// What the explorer's scene builds first (staging.tsx), and the key of the picture kept of its opening view (instant-picture.tsx).
const PHONE: ExplorerFrame = { width: 390, height: 844, level: 1 };
const FIVE = Object.values(ISLAND_PLACES) as [number, number][];
const FIVE_FRAME: ExplorerFrame = { ...PHONE, islands: FIVE };
const IDS = Object.keys(ISLAND_PLACES);
const k = EXPLORER.depthStretch;
const halfView = (frame: ExplorerFrame, zoom: number) => ({ x: frame.width / (2 * zoom), z: frame.height * k / (2 * zoom) });

test('opened on an island, the islands in or near the view are the one it opens on and the neighbours its screen shows, nearest first', () => {
  for (const frame of [FIVE_FRAME, { ...FIVE_FRAME, level: 6 }]) {
    for (let i = 0; i < FIVE.length; i++) {
      const view = islandView(frame, FIVE[i][0], FIVE[i][1]), { order, near } = islandsByView(frame, view);
      // The island opened on is the nearest, and every island is listed once.
      expect(order[0]).toBe(i);
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(near).toBeGreaterThanOrEqual(1);
      // Those counted are the nearest ones, and each of them reaches into the water the screen shows (with a margin), none of the others does.
      const half = halfView(frame, view.zoom), s = oceanScale(frame.level);
      order.forEach((island, rank) => {
        const [x, z] = FIVE[island];
        const reaches = Math.abs(x - view.x) < half.x * 1.25 + WORLD.x * s && Math.abs(z - view.z) < half.z * 1.25 + WORLD.z * s;
        expect(reaches).toBe(rank < near);
      });
    }
  }
  // On a tall phone at the first level the Coral Reef (Home's) shows its two neighbours and not the far two.
  const home = islandsByView(FIVE_FRAME, islandView(FIVE_FRAME, 0, 0));
  expect(home.near).toBe(3);
  expect(home.order.slice(0, 3).sort()).toEqual([0, IDS.indexOf('mangroves'), IDS.indexOf('volcanic-pinnacle')].sort());
});

test('all the way out over the archipelago every island is in view; and moving the view toward an island brings it in', () => {
  expect(islandsByView(FIVE_FRAME, overview(FIVE_FRAME)).near).toBe(5);
  // Opened on Home's island, the far one (the Shipwreck, 24.8 units south) is not near; with the view moved toward it, it is.
  const here = islandView(FIVE_FRAME, 0, 0), far = IDS.indexOf('shipwreck'), before = islandsByView(FIVE_FRAME, here);
  expect(before.order.indexOf(far)).toBeGreaterThanOrEqual(before.near);
  const after = islandsByView(FIVE_FRAME, { ...here, z: 15 });
  expect(after.order.indexOf(far)).toBeLessThan(after.near);
});

test('a screen not measured yet lists only the island under the middle as near, and a lone island is the only one', () => {
  const unmeasured: ExplorerFrame = { width: 1, height: 1, level: 1, islands: FIVE };
  const view = islandView(unmeasured, FIVE[2][0], FIVE[2][1]), { order, near } = islandsByView(unmeasured, view);
  expect(order[0]).toBe(2);
  expect(near).toBe(1);
  expect(islandsByView(PHONE, overview(PHONE))).toEqual({ order: [0], near: 1 });
});

test('the key of the explorer’s opening view changes with the islands, the level, the island it opens on and the shape of the screen, and not with its size', () => {
  const base = { islands: IDS, level: 3, opens: 'coral-reef', width: 390, height: 844 };
  const key = explorerViewKey(base);
  expect(key.startsWith(`${EXPLORER_PICTURE_VERSION}|`)).toBe(true);
  expect(explorerViewKey({ ...base })).toBe(key);
  expect(explorerViewKey({ ...base, islands: IDS.slice(0, 3) })).not.toBe(key);
  expect(explorerViewKey({ ...base, islands: [...IDS].reverse() })).not.toBe(key);
  expect(explorerViewKey({ ...base, level: 4 })).not.toBe(key);
  expect(explorerViewKey({ ...base, opens: 'shipwreck' })).not.toBe(key);
  expect(explorerViewKey({ ...base, width: 844, height: 390 })).not.toBe(key);
  // The same shape of screen at another size (a picture stretched by a hundredth at most), and the same phone a point or two off.
  expect(explorerViewKey({ ...base, width: 780, height: 1688 })).toBe(key);
  expect(explorerViewKey({ ...base, width: 391, height: 843 })).toBe(key);
  // Another shape of screen is another picture (a bigger phone of the same shape is the same one).
  expect(explorerViewKey({ ...base, width: 360, height: 640 })).not.toBe(key);
  expect(explorerViewKey({ ...base, width: 430, height: 932 })).toBe(key);
  // An unmeasured screen still makes a key rather than a NaN.
  expect(explorerViewKey({ ...base, width: 0, height: 0 })).not.toContain('NaN');
});

test('at rest, the explorer looks at the island as Home’s card does: its middle as far above the middle of the picture, within 4 points', () => {
  // Home's card: as wide as the phone, 420:390 (sanctuary-scene.tsx), its camera fitting VIEW_SPAN x the level's scale across its shorter side
  // and looking at CARD_FOCUS_Z (scene-camera.tsx fit, cardCamera); a point on the water (y -.15) shows (z - focus) x zoom / k below the middle.
  for (const phone of [{ width: 390, height: 844 }, { width: 430, height: 932 }, { width: 360, height: 800 }]) {
    for (let level = 1; level <= 6; level++) {
      const card = { width: phone.width, height: phone.width * 390 / 420 }, cardZoom = Math.min(card.width, card.height) / (VIEW_SPAN * oceanScale(level));
      const onCard = (0 - CARD_FOCUS_Z) * cardZoom / k;
      // The explorer, opened on Home's island (it opens on the island the card showed), alone or with others found.
      for (const islands of [[ISLAND_PLACES['coral-reef']], FIVE]) {
        const frame = { ...phone, level, islands }, view = islandView(frame, 0, 0), inExplorer = (0 - view.z) * view.zoom / k;
        expect(Math.abs(inExplorer - onCard)).toBeLessThan(4);
        // (before, the explorer looked at the island's middle: the island jumped down by the card's offset, 7 to 10 points)
        expect(Math.abs(onCard)).toBeGreaterThan(6);
      }
    }
  }
});

test('opened from Home’s card, the island in its first frame is where it was on the card on the window, within 4 points; it holds there through the fade, then eases to its own view', () => {
  // Home's card on a phone: as wide as the screen, 420:390, below the screen's title; the explorer under the same demo banner (or none), the
  // window less the banner. (390 x 844 with the banner: the card at 153..515, measured on the web export; the explorer 390 x 763 below 81.)
  for (const phone of [{ width: 390, height: 844, banner: 81, cardTop: 153 }, { width: 390, height: 844, banner: 0, cardTop: 72 }, { width: 430, height: 932, banner: 0, cardTop: 110 }]) {
    for (const level of [1, 3, 6]) {
      for (const islands of [[ISLAND_PLACES['coral-reef']], FIVE]) {
        const card = { width: phone.width, height: phone.width * 390 / 420 }, zoom = cardZoom(card.width, card.height, level);
        expect(zoom).toBeCloseTo(Math.min(card.width, card.height) / (VIEW_SPAN * oceanScale(level)), 12);
        // Where the island's middle is on the window in Home's last frame: the card's camera looks CARD_FOCUS_Z toward the viewer of it.
        const onHome = phone.cardTop + card.height / 2 - CARD_FOCUS_Z * zoom / k;
        const frame = { width: phone.width, height: phone.height - phone.banner, level, islands };
        const explorer = createExplorer(frame, 0);
        explorer.resize(frame);
        explorer.reopen(0, { x: phone.width / 2, y: phone.cardTop + card.height / 2 - phone.banner, zoom });
        // Its first frame: the island's middle on the window (the explorer's screen starts below the banner), and as big as on the card.
        const first = explorer.view, [x, z] = islands[0];
        const onExplorer = phone.banner + frame.height / 2 + (z - first.z) * first.zoom / k;
        expect(Math.abs(onExplorer - onHome)).toBeLessThan(4);
        expect(Math.abs((x - first.x) * first.zoom)).toBeLessThan(4);
        expect(first.zoom).toBeCloseTo(zoom, 9);
        // (without it the island's middle would have jumped down the screen by a hundred points and more)
        const rest = islandView(frame, x, z);
        expect(Math.abs(phone.banner + frame.height / 2 + (z - rest.z) * rest.zoom / k - onHome)).toBeGreaterThan(90);
        // It holds through the fade from Home, then eases to its own view of the island; it is the view it opens on all the while.
        expect(explorer.moving).toBe(true);
        for (let i = 0; i < Math.floor(EXPLORER.enterHold * 60) - 1; i++) explorer.step(1 / 60);
        expect(explorer.view).toEqual(first);
        for (let i = 0; i < 120; i++) explorer.step(1 / 60);
        expect(explorer.view.x).toBeCloseTo(rest.x, 2);
        expect(explorer.view.z).toBeCloseTo(rest.z, 2);
        expect(explorer.view.zoom).toBeCloseTo(rest.zoom, 2);
        expect(explorer.opening).toBe(true);
      }
    }
  }
});

test('the card’s place is the island’s on screen: cardEntryView puts its middle where the card’s camera had it', () => {
  const frame = { width: 1280, height: 720, level: 2, islands: FIVE };
  const card = { x: 400, y: 330, zoom: 44 }, [x, z] = ISLAND_PLACES.mangroves, view = cardEntryView(frame, x, z, card);
  // (the island's middle, and a point 2 units across and 3 down from it, where the card had them: its middle less CARD_FOCUS_Z up the screen)
  for (const [dx, dz] of [[0, 0], [2, 3]]) {
    expect(frame.width / 2 + (x + dx - view.x) * view.zoom).toBeCloseTo(card.x + dx * card.zoom, 9);
    expect(frame.height / 2 + (z + dz - view.z) * view.zoom / k).toBeCloseTo(card.y + (dz - CARD_FOCUS_Z) * card.zoom / k, 9);
  }
});

test('opened from the card held still (reduced motion), not measured yet, or on the whole ocean, it goes straight to its own view; a finger in the fade takes over', () => {
  const frame = { ...PHONE, islands: FIVE }, card = { x: 195, y: 260, zoom: 30 };
  const still = createExplorer(frame, 0);
  still.resize(frame); still.holdStill(true);
  still.reopen(0, card);
  expect(still.view).toEqual(islandView(frame, 0, 0));
  expect(still.moving).toBe(false);
  const unmeasured = createExplorer(frame, 0);
  unmeasured.reopen(0, card);
  expect(unmeasured.moving).toBe(false);
  const ocean = createExplorer(frame);
  ocean.resize(frame); ocean.reopen(undefined, card);
  expect(ocean.view).toEqual(overview(frame));
  // Reduced motion turned on in the fade: straight to its own view, still the opening one.
  const turned = createExplorer(frame, 0);
  turned.resize(frame); turned.reopen(0, card);
  turned.holdStill(true);
  expect(turned.view).toEqual(islandView(frame, 0, 0));
  expect(turned.opening).toBe(true);
  // The screen measured again as the tab is shown (the same size): it stays where the card had the island, and eases on from there.
  const shown = createExplorer(frame, 0);
  shown.resize(frame); shown.reopen(0, card);
  const entering = shown.view;
  shown.resize({ ...frame });
  expect(shown.view).toEqual(entering);
  expect(shown.moving).toBe(true);
  // A finger landing in the fade stops it where it is, and the view is the finger's.
  const touched = createExplorer(frame, 0);
  touched.resize(frame); touched.reopen(0, card);
  const at = touched.view;
  touched.touch([{ id: 1, x: 10, y: 10 }], 0);
  expect(touched.moving).toBe(false);
  for (let i = 0; i < 60; i++) touched.step(1 / 60);
  expect(touched.view.z).toBeCloseTo(at.z, 9);
  expect(touched.opening).toBe(false);
});

test('the view is "opening" until a finger, a button or the wheel has moved it, though the screen being measured does not count', () => {
  const explorer = createExplorer({ width: 1, height: 1, level: 1, islands: FIVE }, 1);
  expect(explorer.opening).toBe(true);
  explorer.resize({ ...PHONE, islands: FIVE });
  expect(explorer.opening).toBe(true);
  explorer.open(2);
  expect(explorer.opening).toBe(true);
  const wheel = createExplorer(PHONE); wheel.resize(PHONE); wheel.zoomAt(1.2, 0, 0);
  expect(wheel.opening).toBe(false);
  const button = createExplorer(PHONE); button.resize(PHONE); button.zoomBy(EXPLORER.step);
  expect(button.opening).toBe(false);
  const finger = createExplorer(PHONE); finger.resize(PHONE); finger.touch([{ id: 1, x: 0, y: 0 }], 0);
  expect(finger.opening).toBe(false);
});
