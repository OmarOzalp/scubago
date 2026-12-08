import { CARD_FOCUS_Z, oceanScale, VIEW_SPAN, VIEW_ZOOM, WORLD, worldFor } from './steering';

/**
 * The island explorer's camera (src/app/explore.tsx): the island camera's angle (cardCamera in
 * steering.ts, from 12 units up and 6 toward the viewer, looking 0.15 below the water's level), moved
 * over the water and zoomed in and out. A view is the point on the water in the middle of the screen
 * (x, z) and the zoom, in screen points per world unit. Over an island it looks where Home's card does
 * (CARD_FOCUS_Z toward the viewer from the island's middle: islandView).
 */
export type ExplorerView = { x: number; z: number; zoom: number };
/**
 * The screen the explorer fills (points), the island's level, and where the islands lie (their
 * middles, world units; Home's alone at the origin unless given): the ocean around them all is the
 * area to explore, one archipelago in one sea (ISLAND_PLACES in archipelago.ts).
 */
export type ExplorerFrame = { width: number; height: number; level: number; islands?: readonly (readonly [number, number])[] };
/** A finger on the screen: its own id, and where it is (points from the middle of the screen). */
export type Finger = { id: number; x: number; y: number };

export const EXPLORER = {
  /**
   * The camera looks down at an angle, so a drag up the screen covers this much more water than the
   * same drag sideways (the water's depth is foreshortened by the view).
   */
  depthStretch: Math.hypot(12.15, 6) / 12.15,
  /**
   * How far the explorer's water reaches from the island's middle (units, each way): far enough that
   * zoomed all the way out, a tall phone at the island's last level sees water to every edge (the farther
   * out the view, VIEW_ZOOM, the farther). The Home card's water stops at OCEAN.waterExtent, which its
   * view never reaches past.
   */
  reach: Math.ceil(18 * VIEW_ZOOM),
  /**
   * On a screen too wide (or tall) for that, all the way out over several islands, the water reaches
   * as far as the view does then, and this much more (×) for a pinch to stretch on past it; but never
   * farther than `farthest` (units), which keeps the water's mesh within its 65,536 corners.
   */
  spare: 1.1, farthest: 48,
  /** How close the water's own edge may come to the screen's (units). */
  edge: .3,
  /** All the way out, this much water shows around the swimming area (units), so every animal is in full view. */
  frame: .6,
  /** How far past the swimming area the view may roam (units, up to the water's edge). */
  margin: 2,
  /**
   * Between two islands, the view is over neither (the label names the archipelago) while it is
   * nearer one than the other by less than this share of the distance between them.
   */
  between: .3,
  /**
   * Zoomed all the way in, the screen's shorter side spans this much water (units): close enough to
   * find the reef's small life (macro-life.ts), a nudibranch a sixth of a phone's width.
   */
  closest: 1.1,
  /** How much each zoom button press zooms (×), and a double tap. */
  step: 1.6, doubleTap: 2,
  /**
   * Zooming toward life (lifeNear): over an island's dry land with no animal on screen, a zoom heads for the reef's edge instead, this far
   * off the shore (units): the crest and the deep water the animals swim in, not the palms.
   */
  ring: 1.6,
  /**
   * And how far it may carry the view from the spot, each way (a share of the zoomed view's shorter half, its half-width on a phone): the
   * spot, over the island's land, stays on screen, so the island stays in view after a second press too (that one, over the water by then,
   * zooms in about the middle). Two presses from the Coral Reef's opening view on a phone end with its land on screen and its name on the
   * label every time (zoom-life2.ts, 40 tries at levels 1 and 5; at .6 fewer end with two animals wholly on screen: 23 and 28 of 40 against 30
   * and 27; with no limit the view left the island 14 times and the label 22).
   */
  lifeReach: .8,
  /**
   * A tap is one finger, down no longer than `tapTime` (ms) and moving no farther than `tapSlop`
   * (points); a double tap is two taps at most `tapGap` ms apart and `tapNear` points from each
   * other. Fingers that pinch, drag or linger are never a tap, however quick.
   */
  tapTime: 300, tapSlop: 10, tapGap: 300, tapNear: 40,
  /**
   * How far past the zoom limits a pinch stretches (×, at most; out past the min, no farther than
   * the water still fills the screen). The zoom gives more slowly the farther past, and springs back
   * to the limit when the fingers lift.
   */
  stretch: 1.25,
  /** How quickly an eased move (a button, a double tap) settles, and a fling's glide slows (1/s). */
  ease: 6, friction: 4.5,
  /**
   * Opened from Home's card, how long (s) the explorer holds the island where the card showed it (cardEntryView) before easing to its own
   * view of it: the tab's fade from Home (300 ms), so the island stays put as one picture gives way to the other.
   */
  enterHold: .3,
  /** A finger lifting slower than this (points per second) just stops; faster ones glide on, up to the top speed. */
  flick: 250, topSpeed: 2500,
  /** The release speed is measured over the finger's last this many milliseconds, and only if it was still moving then. */
  sample: 100,
  /**
   * Fingers closer together than this (their average distance from their middle, points) only drag:
   * real fingers are never much closer, and at that size a tiny wobble is a big change in their
   * spread, which would snap the zoom.
   */
  pinchFloor: 12,
};

/**
 * What keeps each island's water its own in the explorer (explorerFrameZ): an animal is held to at most `hold` times its frame from its
 * island's middle (FRAME_HOLD in marine-motion.ts, the last resort past its clear view), the islands lie `apart` units from their neighbours
 * up and down the archipelago (ISLAND_PLACES), and `sea` units of open sea are left between two neighbours' farthest water.
 */
export const EXPLORER_WATERS = { hold: 1.13, apart: 12.4, sea: 1 };

/**
 * How far up and down from its island's middle the explorer's animals keep to (units: createMarineMotion's `frameZ`, the frame's
 * half-height; its width is the level's): the level's own frame, which their clear view then fills edge to edge (the explorer has no haze to
 * squeeze it), but never so tall that two neighbours' animals could share water. Held out to 1.13 of it at most, two neighbours' animals
 * leave a unit of open sea between them up to (12.4 - 1) / 2.26 = 5.04 (EXPLORER_WATERS): the first two levels' own frames (4.73, 4.87),
 * and from the third the frame stops growing up and down there. A level's own frame from the fourth on would bring the held water onto
 * the bank's shallow saddle between two islands, where big bodies clipped the bottom (verify-swim's explorer mode; explorer-frame.test.ts).
 */
export function explorerFrameZ(level: number) {
  const { hold, apart, sea } = EXPLORER_WATERS;
  return Math.min(worldFor(level).z, (apart - sea) / (2 * hold));
}

/**
 * The camera's slant (explorer-camera.tsx: it looks down from 12 units above and 6 toward the viewer): a point `h` units higher is seen
 * where one at the water's level is, `h` times this farther toward the viewer.
 */
const SLANT = 6 / 12.15;

/** Where a point `y` high at depth `z` is seen: the depth of the point at the water's level (y -.15) that shows in the same place on screen. */
export const seenAt = (z: number, y: number) => z - SLANT * (y + .15);

/** What the screen shows of the water now (world units): its middle at the water's level (x, z) and half its width (`halfX`) and depth (`halfZ`). */
export type ShownWater = { x: number; z: number; halfX: number; halfZ: number };

/** What a view shows of the water (written into `out`, which is returned: it is asked every step while an animal swims off). */
export function shownWater(frame: ExplorerFrame, view: ExplorerView, out: ShownWater = { x: 0, z: 0, halfX: 0, halfZ: 0 }): ShownWater {
  out.x = view.x; out.z = view.z;
  out.halfX = Math.max(1, frame.width) / (2 * view.zoom);
  out.halfZ = Math.max(1, frame.height) * EXPLORER.depthStretch / (2 * view.zoom);
  return out;
}

/**
 * The same seen by an island's animals (createMarineMotion's `view`, ShownView in marine-motion.ts): in the island's own frame (its
 * middle at (`placeX`, `placeZ`)), at world height `y`, where a body really is (one higher up shows nearer the top of the screen, so the
 * water shown at its height reaches that much farther toward the viewer). Written into `out`.
 */
export function islandShown(water: ShownWater, placeX: number, placeZ: number, y: number, out: { x: number; top: number; bottom: number; cx: number }) {
  const middle = water.z - placeZ + SLANT * (y + .15);
  out.cx = water.x - placeX; out.x = water.halfX;
  out.top = middle - water.halfZ; out.bottom = middle + water.halfZ;
  return out;
}

/**
 * Where a zoom in by `factor` heads instead of a spot on the water (the middle of the screen for the + button, the spot double-tapped): the
 * point to bring to the middle of the screen, world units, at the water's level (where a point is seen on screen); or null to zoom about the spot
 * itself. The scene answers it (sanctuary-scene.tsx, with lifeNear).
 */
export type LifeNear = (x: number, z: number, shown: ShownWater, factor: number) => { x: number; z: number } | null;

/** Whether all of a body reaching `r` round (x, z) is inside a box about (cx, cz) reaching `hx` and `hz` each way. */
const wholly = (a: { x: number; z: number; r: number }, cx: number, cz: number, hx: number, hz: number) => Math.abs(a.x - cx) + a.r <= hx && Math.abs(a.z - cz) + a.r <= hz;

/** An animal as the explorer's zoom toward life sees it: where it is seen (world x, and z at the water's level), how far its body reaches, and its island (an index in the islands'). */
export type SeenAnimal = { x: number; z: number; r: number; island?: number };

/**
 * Life near a spot (x, z) that is over an island's dry land, for a zoom in by `factor` to head for rather than the palms: the point to bring to
 * the middle of the screen. Of that island's own animals wholly on screen (`animals`: where each drawn now is seen, at the water's level, how far
 * its body reaches, and its island when told; another island's never lead it away), the one whose view once zoomed has the most of them wholly in
 * it, the nearest the spot of those that have as many; or, with none on screen, the reef's edge nearest the spot (out from the island's middle
 * through it, to EXPLORER.ring off the shore). Either way no farther from the spot, each way, than EXPLORER.lifeReach of the zoomed view's
 * shorter half, so the island stays on screen (the life it heads for nearer the edge of the view, rather than the island, when it is far), nor
 * from the island's middle than keeps the view over it (its name on the label: nearestIsland).
 * Null over the water: a zoom there goes where it is asked. `islands`: each island's middle and its dry land (the distance to its shore, below 0
 * on land, world units).
 */
export function lifeNear(x: number, z: number, shown: ShownWater, islands: readonly { x: number; z: number; land: (x: number, z: number) => number }[],
  animals: readonly SeenAnimal[], factor = EXPLORER.step): { x: number; z: number } | null {
  // (over the reef and its lagoon, where the small life is, a zoom goes where it is asked)
  const at = islands.findIndex((i) => i.land(x, z) < 0);
  if (at < 0) return null;
  const island = islands[at], hx = shown.halfX / factor, hz = shown.halfZ / factor;
  // (the point a zoom heading for (px, pz) brings to the middle: as far toward it as keeps the spot on screen, the same way each way, by the
  // zoomed view's shorter half: on a tall phone a move up the screen as long as its height allows would take the view out between two islands)
  const reach = EXPLORER.lifeReach * Math.min(hx, hz);
  // (and never so far from the island's middle that the view is no longer over it, nearer it than any other by EXPLORER.between of the way:
  // nearestIsland, the label; a press after a press over the land again adds up)
  const nearest = Math.min(...islands.map((i) => (i === island ? Infinity : Math.hypot(i.x - island.x, i.z - island.z))));
  const keep = nearest * (1 - EXPLORER.between) / 2;
  const toward = (px: number, pz: number) => {
    const gx = x + clamp(px - x, -reach, reach) - island.x, gz = z + clamp(pz - z, -reach, reach) - island.z, away = Math.hypot(gx, gz);
    const fit = away > keep ? keep / away : 1;
    return { x: island.x + gx * fit, z: island.z + gz * fit };
  };
  let pick: { x: number; z: number } | null = null, most = 0, best = Infinity;
  for (const p of animals) {
    if ((p.island ?? at) !== at || !wholly(p, shown.x, shown.z, shown.halfX, shown.halfZ)) continue;
    const goal = toward(p.x, p.z);
    let kept = 0;
    for (const a of animals) if (wholly(a, goal.x, goal.z, hx, hz)) kept++;
    const d = Math.hypot(p.x - x, p.z - z);
    if (kept > most || (kept === most && d < best)) { most = kept; best = d; pick = goal; }
  }
  if (pick) return pick;
  // (from the very middle of the island: toward the viewer, the near side)
  const length = Math.hypot(x - island.x, z - island.z), ux = length > 1e-6 ? (x - island.x) / length : 0, uz = length > 1e-6 ? (z - island.z) / length : 1;
  for (let t = 0; t < 12; t += .05) {
    const px = x + ux * t, pz = z + uz * t;
    if (island.land(px, pz) >= EXPLORER.ring) return toward(px, pz);
  }
  return null;
}

/** A box on the water (world units, from x0 to x1 and z0 to z1). */
type Box = { x0: number; x1: number; z0: number; z1: number };
const HOME: readonly (readonly [number, number])[] = [[0, 0]];
const islandsOf = (frame: ExplorerFrame) => (frame.islands?.length ? frame.islands : HOME);
/** The box reaching `hx` and `hz` each way from every point. */
function around(points: readonly (readonly [number, number])[], hx: number, hz: number): Box {
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
  return { x0: Math.min(...xs) - hx, x1: Math.max(...xs) + hx, z0: Math.min(...zs) - hz, z1: Math.max(...zs) + hz };
}
/** The swimming areas around every island at this level, with `extra` water around them. */
function area(frame: ExplorerFrame, extra: number) {
  const s = oceanScale(frame.level);
  return around(islandsOf(frame), WORLD.x * s + extra, WORLD.z * s + extra);
}
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Now, in milliseconds (when the fingers moved, for the release speed). */
const clock = () => (typeof performance === 'undefined' ? Date.now() : performance.now());
/**
 * The zoom (points per unit) showing every island's swimming area, with `EXPLORER.frame` of water around it. Up and down it allows
 * CARD_FOCUS_Z more each side: the view looks that far toward the viewer of an island's middle (islandView), as its animals are seen
 * shifted (those up near the surface farther up the screen, those deep farther down), so the far side keeps its water too. (Only a screen
 * whose height sets the zoom, a computer's or a tablet's on its side, is zoomed out by it: a phone's width sets its zoom.)
 */
function wholeZoom(frame: ExplorerFrame) {
  const a = area(frame, EXPLORER.frame);
  return Math.min(Math.max(1, frame.width) / (a.x1 - a.x0), Math.max(1, frame.height) * EXPLORER.depthStretch / (a.z1 - a.z0 + 2 * CARD_FOCUS_Z));
}
/** How far the explorer's water reaches from every island's middle (units, across and in depth). */
export type WaterReach = { x: number; z: number };
/**
 * `EXPLORER.reach` each way, as far as a phone ever sees: but on a wider screen (a tablet on its side,
 * a computer's), all the way out over the islands the view sees farther across than that, so there the
 * water reaches as far as it does (in whole units, so a window resized bit by bit seldom rebuilds it).
 */
export function waterReach(frame: ExplorerFrame): WaterReach {
  const zoom = wholeZoom(frame) / EXPLORER.spare, islands = islandsOf(frame);
  const axis = (half: number, middles: number[]) =>
    clamp(Math.ceil(half - (Math.max(...middles) - Math.min(...middles)) / 2 + EXPLORER.edge), EXPLORER.reach, EXPLORER.farthest);
  return {
    x: axis(Math.max(1, frame.width) / (2 * zoom), islands.map((p) => p[0])),
    z: axis(Math.max(1, frame.height) * EXPLORER.depthStretch / (2 * zoom), islands.map((p) => p[1])),
  };
}
/** How far the view's edges may go from every island's middle: the water's reach, less the edge it keeps from the screen's. */
const water = (frame: ExplorerFrame) => { const reach = waterReach(frame); return { x: reach.x - EXPLORER.edge, z: reach.z - EXPLORER.edge }; };
/** The explorer's water: `waterReach` each way from every island's middle (less the edge it keeps from the screen's). */
const waterBox = (frame: ExplorerFrame) => { const w = water(frame); return around(islandsOf(frame), w.x, w.z); };

/**
 * How far out and in the explorer zooms (points per unit). All the way out is where it opens: the
 * whole swimming area in view, every animal on screen, and water to every edge. All the way in, a
 * close look at the animals and the reef.
 */
export function zoomRange(frame: ExplorerFrame) {
  const w = Math.max(1, frame.width), h = Math.max(1, frame.height), k = EXPLORER.depthStretch, sea = waterBox(frame);
  const whole = wholeZoom(frame);
  const cover = Math.max(w / (sea.x1 - sea.x0), h * k / (sea.z1 - sea.z0));
  const min = Math.max(whole, cover);
  return { min, max: Math.max(min * 2, Math.min(w, h) / EXPLORER.closest), cover };
}

// Past a limit by `over` (log units), the zoom gives this much: as much at first, then less and less, never `most`; and back.
const give = (over: number, most: number) => most * over / (over + most);
const take = (given: number, most: number) => most * given / Math.max(1e-12, most - given);
/** How far a pinch may stretch past each end of the zoom range (log units). */
function stretchRoom(frame: ExplorerFrame) {
  const range = zoomRange(frame);
  return { range, over: Math.log(EXPLORER.stretch), under: Math.log(range.min / Math.max(range.min / EXPLORER.stretch, range.cover)) };
}

/**
 * The zoom shown for fingers that ask for `zoom` (points per unit, their spread with no limits): the
 * same inside the zoom range; past either end, stretching on with more and more resistance (to the
 * `stretch` at most), to spring back once they lift.
 */
export function stretchZoom(frame: ExplorerFrame, zoom: number) {
  const { range, over, under } = stretchRoom(frame);
  if (zoom > range.max) return range.max * Math.exp(give(Math.log(zoom / range.max), over));
  if (zoom < range.min) return range.min / Math.exp(give(Math.log(range.min / zoom), under));
  return zoom;
}

/** The zoom fingers ask for to see `zoom` (stretchZoom backwards): for a touch landing as the view springs back. */
function askedFor(frame: ExplorerFrame, zoom: number) {
  const { range, over, under } = stretchRoom(frame);
  if (zoom > range.max) return range.max * Math.exp(take(Math.log(zoom / range.max), over));
  if (zoom < range.min) return range.min / Math.exp(take(Math.log(range.min / zoom), under));
  return zoom;
}

/**
 * Where the middle of the view may go at this zoom: within `x` and `z` of (`cx`, `cz`). Over each
 * island it may move as far as the view's edges stay near the island's swimming area, inside the
 * water (with Home's island alone, about its middle, (0, 0)), and anywhere between the islands, so
 * the view can sail from one to the next and settle over any of them.
 */
export function panLimit(frame: ExplorerFrame, zoom: number) {
  const s = oceanScale(frame.level), islands = islandsOf(frame);
  const halfX = frame.width / (2 * zoom), halfZ = frame.height * EXPLORER.depthStretch / (2 * zoom);
  // About one island's middle: half a view inside its swimming area (and the water); none, if the view is wider.
  const sea = water(frame), roam = (area: number, half: number, water: number) => Math.max(0, Math.min(area, water) - half);
  const axis = (middles: number[], reach: number) => {
    const lo = Math.min(...middles) - reach, hi = Math.max(...middles) + reach;
    return { c: (lo + hi) / 2, r: (hi - lo) / 2 };
  };
  // (up and down about where the card's camera looks at each island, CARD_FOCUS_Z toward the viewer: see islandView)
  const x = axis(islands.map((p) => p[0]), roam(WORLD.x * s + EXPLORER.margin, halfX, sea.x));
  const z = axis(islands.map((p) => p[1] + CARD_FOCUS_Z), roam(WORLD.z * s + EXPLORER.margin, halfZ, sea.z));
  return { x: x.r, z: z.r, cx: x.c, cz: z.c };
}

/** The nearest view inside the explorer's limits. */
export function clampView(frame: ExplorerFrame, view: ExplorerView): ExplorerView {
  const range = zoomRange(frame), zoom = clamp(view.zoom, range.min, range.max), limit = panLimit(frame, zoom);
  return { x: clamp(view.x, limit.cx - limit.x, limit.cx + limit.x), z: clamp(view.z, limit.cz - limit.z, limit.cz + limit.z), zoom };
}

/** The whole ocean, zoomed all the way out over every island: where the explorer opens (unless at an island), and goes back to. Looked at as the card looks at its island (see islandView). */
export const overview = (frame: ExplorerFrame): ExplorerView => {
  const a = area(frame, 0);
  return clampView(frame, { x: (a.x0 + a.x1) / 2, z: (a.z0 + a.z1) / 2 + CARD_FOCUS_Z, zoom: 0 });
};

/**
 * Where Home's card showed the island the explorer is opened on: the card's middle (points from the top left of the explorer's screen, as
 * Home's card was on the window when it was tapped: explorer-origin.ts) and the card camera's zoom (cardZoom). The card's camera looks CARD_FOCUS_Z
 * toward the viewer of the island's middle, as the explorer's opening view does.
 */
export type CardEntry = { x: number; y: number; zoom: number };

/** The zoom (points per unit) of Home's card `width` x `height` points at a level: its camera fits VIEW_SPAN x the level's scale across its shorter side (scene-camera.tsx fit). */
export const cardZoom = (width: number, height: number, level: number) => Math.max(1, Math.min(width, height)) / (VIEW_SPAN * oceanScale(level));

/**
 * The view that shows the island in the middle at (x, z) on the explorer's screen just as Home's card showed it (`card`): at the card's zoom,
 * the island's middle where the card's was (so the explorer fades in from Home with the island staying put; it then eases to islandView).
 */
export function cardEntryView(frame: ExplorerFrame, x: number, z: number, card: CardEntry): ExplorerView {
  const k = EXPLORER.depthStretch;
  return { x: x - (card.x - Math.max(1, frame.width) / 2) / card.zoom, z: z + CARD_FOCUS_Z - (card.y - Math.max(1, frame.height) / 2) * k / card.zoom, zoom: card.zoom };
}

/**
 * One island (its middle, x and z) as the explorer would open on it alone: its whole swimming area on screen, looked at where Home's card
 * looks at it (CARD_FOCUS_Z toward the viewer, steering.ts), so the island is where it was on the card as the explorer fades in from it, at
 * the same height above the middle of the picture (the animals swim a little below the beach and are seen shifted toward the viewer: this
 * centres the water they are seen in too).
 */
export function islandView(frame: ExplorerFrame, x: number, z: number): ExplorerView {
  return clampView(frame, { x, z: z + CARD_FOCUS_Z, zoom: zoomRange({ ...frame, islands: [[x, z]] }).min });
}

/**
 * Which island the view is over (its index in the frame's): the one nearest the middle of the view,
 * or -1 out in the open sea between two, about as near one as the other (`EXPLORER.between` of the
 * way across).
 */
export function nearestIsland(frame: ExplorerFrame, view: Pick<ExplorerView, 'x' | 'z'>) {
  const islands = islandsOf(frame), away = islands.map(([x, z]) => Math.hypot(x - view.x, z - view.z));
  const order = away.map((_, i) => i).sort((a, b) => away[a] - away[b]);
  if (order.length < 2) return 0;
  const [first, second] = order, apart = Math.hypot(islands[first][0] - islands[second][0], islands[first][1] - islands[second][1]);
  return away[second] - away[first] < apart * EXPLORER.between ? -1 : first;
}

/**
 * The islands (their indexes in the frame's) nearest the view first, and how many of them are in or near it: those whose swimming
 * areas reach into the water the screen shows, with `margin` (a share of the screen's size) to spare all round, so an island the
 * view is about to reach is counted too. What the scene builds first (staging.tsx). On a screen not measured yet, only the island under the middle.
 */
export function islandsByView(frame: ExplorerFrame, view: ExplorerView, margin = .25): { order: number[]; near: number } {
  const islands = islandsOf(frame), s = oceanScale(frame.level);
  const halfX = frame.width / (2 * view.zoom) * (1 + margin), halfZ = frame.height * EXPLORER.depthStretch / (2 * view.zoom) * (1 + margin);
  const reaches = islands.map(([x, z]) => Math.abs(x - view.x) < halfX + WORLD.x * s && Math.abs(z - view.z) < halfZ + WORLD.z * s);
  const away = islands.map(([x, z]) => Math.hypot(x - view.x, z - view.z));
  const order = islands.map((_, i) => i).sort((a, b) => Number(reaches[b]) - Number(reaches[a]) || away[a] - away[b] || a - b);
  const measured = frame.width > 1 && frame.height > 1;
  return { order, near: measured ? reaches.filter(Boolean).length : Math.min(1, order.length) };
}

/**
 * What a kept picture of the explorer's opening view is of: the islands in the ocean (their ids, in their order), the level, the island
 * it opens on and the screen's shape (its width ÷ height to 1/50, so that a picture is stretched by a hundredth at most). Another of any,
 * and the picture is not of the view that opens; `version` goes up when the scene is drawn differently.
 */
export const EXPLORER_PICTURE_VERSION = 2;
export function explorerViewKey({ islands, level, opens, width, height }: { islands: readonly string[]; level: number; opens: string; width: number; height: number }) {
  return `${EXPLORER_PICTURE_VERSION}|${islands.join(',')}|${level}|${opens}|${Math.round((Math.max(1, width) / Math.max(1, height)) * 50) / 50}`;
}

/** Drag the water by (dx, dy) screen points: the spot under the finger stays under it. */
export function panBy(frame: ExplorerFrame, view: ExplorerView, dx: number, dy: number): ExplorerView {
  return clampView(frame, { x: view.x - dx / view.zoom, z: view.z - dy * EXPLORER.depthStretch / view.zoom, zoom: view.zoom });
}

/** Zoom by `factor` about a point (fx, fy screen points from the middle of the view): the spot under it stays put. */
export function zoomAbout(frame: ExplorerFrame, view: ExplorerView, factor: number, fx: number, fy: number): ExplorerView {
  const range = zoomRange(frame), zoom = clamp(view.zoom * factor, range.min, range.max), shift = 1 / view.zoom - 1 / zoom;
  return clampView(frame, { x: view.x + fx * shift, z: view.z + fy * EXPLORER.depthStretch * shift, zoom });
}

/**
 * The fingers moved: their middle from `was` to `now` (screen points from the middle of the view),
 * to be seen at `zoom` (from their spread, stretched past the limits by stretchZoom). The view that
 * keeps the water that was under their middle under it at the new zoom, found in one go and only
 * then kept inside the limits for that zoom (moving first and zooming after, the limits of the old
 * zoom would stop a move the new zoom allows, and the water would slip).
 */
export function followFingers(frame: ExplorerFrame, view: ExplorerView, was: { x: number; y: number }, now: { x: number; y: number }, zoom = view.zoom): ExplorerView {
  const k = EXPLORER.depthStretch, limit = panLimit(frame, zoom);
  const spot = { x: view.x + was.x / view.zoom, z: view.z + was.y * k / view.zoom };
  return { x: clamp(spot.x - now.x / zoom, limit.cx - limit.x, limit.cx + limit.x), z: clamp(spot.z - now.y * k / zoom, limit.cz - limit.z, limit.cz + limit.z), zoom };
}

/** The fingers' middle and how far apart they are (their average distance from it). */
function hand(fingers: readonly Finger[]) {
  const x = fingers.reduce((sum, f) => sum + f.x, 0) / fingers.length, y = fingers.reduce((sum, f) => sum + f.y, 0) / fingers.length;
  return { x, y, spread: fingers.reduce((sum, f) => sum + Math.hypot(f.x - x, f.y - y), 0) / fingers.length };
}

/** A tap: where (points from the middle of the screen) and when (ms). */
type Tap = { t: number; x: number; y: number };

/**
 * The explorer's camera state, driven by the fingers and buttons and read by the camera every frame
 * (explorer-camera.tsx). The fingers move the view directly (`touch`, every time any finger moves,
 * lands or lifts): their middle drags the water and their spread zooms about it, so the water under
 * them stays under them, with one finger or five. Moves wait for the view to be read (by the next
 * frame), so fingers moved one at a time count as one move: on the web each finger's move comes as
 * an event of its own, and moved one at a time they could meet a limit halfway that moving them
 * together would not. When a finger lands or lifts the view doesn't move: it carries on from where
 * the fingers are then. Between the zoom limits the zoom is whatever the fingers make it; pinched
 * past one it stretches (stretchZoom) and springs back once they lift. Let go of a single finger
 * moving fast and the view glides on and slows. A double tap (two quick one-finger taps, told
 * apart from quick pinches here) zooms closer in on that spot. A button or a double tap eases to
 * its goal. `subscribe` hears the zoom when a move ends (and as the mouse wheel turns), so tap
 * targets follow it without re-drawing the island mid-gesture; `watch` hears every move, so a
 * scene that draws only on demand (reduced motion) redraws; `near` hears which island the view is
 * over as it moves between them. Held still (reduced motion), buttons, double taps and spring backs
 * jump to their goal and nothing glides. `start`: open on that island (its index in the frame's)
 * rather than on the whole ocean.
 */
export function createExplorer(initial: ExplorerFrame, start?: number) {
  let frame = initial, sized = false, still = false, opensAt = start;
  const opening = () => {
    const island = opensAt === undefined ? undefined : islandsOf(frame)[opensAt];
    return island ? islandView(frame, island[0], island[1]) : overview(frame);
  };
  let view = opening(), goal: ExplorerView | null = null;
  // Whether the view is still where it opened (nothing has moved it yet), and how long (s) it is still held where Home's card showed the island
  // before easing to where it opens (reopen's `card`).
  let untouched = true, holding = 0;
  let vx = 0, vz = 0, reported = view.zoom;
  // The fingers down now, whether this touch has had two at once, and where its middle was lately (for the release speed).
  let fingers: Finger[] = [], pinched = false, trail: { t: number; x: number; y: number }[] = [];
  // Where the same fingers have moved since the view was last read, and the zoom their spread asks for (with no limits).
  let pending: Finger[] | null = null, asked = view.zoom;
  // This touch as a tap (one finger that has barely moved: where and when it landed), and the last tap (where, and when it lifted).
  let tap: Tap | null = null, lastTap: Tap | null = null;
  const listeners = new Set<(zoom: number) => void>(), watchers = new Set<() => void>(), islands = new Set<(island: number) => void>();
  // Where life is near a spot, if the scene says (lookForLife): what a zoom button or a double tap over dry land zooms about.
  let life: LifeNear | null = null;
  const shown: ShownWater = { x: 0, z: 0, halfX: 0, halfZ: 0 };
  /**
   * The point to zoom in by `factor` about (screen points from the middle of `from`) for a spot there: the spot itself, or, over an island's
   * dry land, the one that brings the life near it (lookForLife) to the middle of the screen: a point on screen at `a` comes to the middle
   * zoomed in by `factor` about `a` x factor / (factor - 1). Not zooming out, and never while a finger is down: it is the fingers' zoom then.
   */
  const aim = (from: ExplorerView, factor: number, fx: number, fy: number): readonly [number, number] => {
    if (!life || fingers.length > 0 || factor <= 1) return [fx, fy];
    const k = EXPLORER.depthStretch, spot = life(from.x + fx / from.zoom, from.z + fy * k / from.zoom, shownWater(frame, from, shown), factor);
    if (!spot) return [fx, fy];
    const toward = factor / (factor - 1);
    return [(spot.x - from.x) * from.zoom * toward, (spot.z - from.z) * from.zoom / k * toward];
  };
  // The island the view is over (nearest its middle), told to `near` listeners when it changes.
  let over = nearestIsland(frame, view);
  const place = () => {
    const now = nearestIsland(frame, goal ?? view);
    if (now === over) return;
    over = now;
    islands.forEach((listener) => listener(over));
  };
  const report = (force = false) => {
    if (!force && Math.abs(Math.log(view.zoom / reported)) < .1) return;
    reported = view.zoom;
    listeners.forEach((listener) => listener(view.zoom));
  };
  const moved = () => { place(); watchers.forEach((watcher) => watcher()); };
  const stop = () => { goal = null; vx = 0; vz = 0; holding = 0; };
  // Follow the fingers' moves since the view was last read, all at once.
  const settle = () => {
    if (!pending) return;
    const next = pending, before = new Map(fingers.map((f) => [f.id, f]));
    pending = null;
    const was = hand(next.map((f) => before.get(f.id)!)), now = hand(next);
    const pinching = next.length > 1 && was.spread >= EXPLORER.pinchFloor && now.spread >= EXPLORER.pinchFloor;
    if (pinching) asked *= now.spread / was.spread;
    view = followFingers(frame, view, was, now, pinching ? stretchZoom(frame, asked) : view.zoom);
    fingers = next;
  };
  // Ease to a view (or, held still, go straight there).
  const head = (next: ExplorerView) => {
    settle();
    untouched = false;
    vx = 0; vz = 0; holding = 0;
    if (still) { view = next; goal = null; report(true); } else goal = next;
    moved();
  };
  // A double tap: closer in on that spot (over dry land, on the life near it), or all the way out again once as close as it goes.
  const toward = (fx: number, fy: number) => {
    settle();
    const from = goal ?? view;
    if (from.zoom >= zoomRange(frame).max * .98) head(overview(frame));
    else { const [ax, ay] = aim(from, EXPLORER.doubleTap, fx, fy); head(zoomAbout(frame, from, EXPLORER.doubleTap, ax, ay)); }
  };
  // The last finger lifts at `time` (`lifted`: rather than the touch being taken away). A single finger still
  // moving fast glides on; pinched past a zoom limit, the view springs back to it; a second quick tap zooms in.
  const release = (time: number, lifted: boolean) => {
    const recent = trail.filter((p) => time - p.t <= EXPLORER.sample), end = trail[trail.length - 1];
    if (lifted && !still && !pinched && recent.length >= 2) {
      const first = recent[0], last = recent[recent.length - 1];
      // Over at least a frame's worth of time (touch events can arrive bunched together), and only if it hadn't stopped.
      const dt = Math.max(last.t - first.t, 50) / 1000, sx = (last.x - first.x) / dt, sy = (last.y - first.y) / dt, speed = Math.hypot(sx, sy);
      if (time - last.t < 80 && speed > EXPLORER.flick) {
        const cap = Math.min(1, EXPLORER.topSpeed / speed);
        vx = -sx * cap / view.zoom; vz = -sy * cap * EXPLORER.depthStretch / view.zoom;
      }
    }
    const tapped = lifted && tap && time - tap.t <= EXPLORER.tapTime ? tap : null, range = zoomRange(frame);
    fingers = []; trail = []; pinched = false; tap = null;
    // About the fingers' middle as they lifted, so what was between them stays put.
    if (view.zoom > range.max || view.zoom < range.min) head(zoomAbout(frame, view, 1, end?.x ?? 0, end?.y ?? 0));
    else { report(true); moved(); }
    if (!tapped) lastTap = null;
    else if (lastTap && tapped.t - lastTap.t <= EXPLORER.tapGap && Math.hypot(tapped.x - lastTap.x, tapped.y - lastTap.y) <= EXPLORER.tapNear) {
      toward(lastTap.x, lastTap.y);
      lastTap = null;
    } else lastTap = { t: time, x: tapped.x, y: tapped.y };
  };
  return {
    get view() { settle(); return view; },
    get frame() { return frame; },
    /** Whether the view is still moving on its own (an eased move or a glide), so the camera keeps drawing. */
    get moving() { return !!goal || vx !== 0 || vz !== 0; },
    /** Whether a finger is down, so the camera draws at every refresh while the view follows it. */
    get touching() { return fingers.length > 0; },
    /** Whether the view is still where it opened: nothing (a finger, a button, the wheel) has moved it yet. */
    get opening() { return untouched; },
    /**
     * The screen's size (and the island's level) changed. The first real size starts at the overview (or the island it opens on). The same
     * screen measured again (a tab shown again lays it out afresh) changes nothing: not the view coming in from Home's card, which lies outside
     * the limits until it eases in.
     */
    resize(next: ExplorerFrame) {
      settle();
      if (sized && next.width === frame.width && next.height === frame.height && next.level === frame.level && next.islands === frame.islands) return;
      frame = next;
      view = sized ? clampView(frame, view) : opening();
      if (goal) goal = clampView(frame, goal);
      sized = true;
      report(true);
      moved();
    },
    /** Hold the view still (reduced motion): moves jump to their goal and nothing glides. */
    holdStill(value: boolean) {
      still = value;
      if (still && goal) { const opened = untouched; head(goal); untouched = opened; }
      if (still) { vx = 0; vz = 0; }
    },
    /**
     * The fingers down now (none once the last lifts), at `time` (ms, now unless given). With the same
     * fingers as last time, the view follows them; when one lands or lifts, it carries on from there
     * without a jump. `cancelled`: the touch was taken away (by the system), so nothing glides.
     */
    touch(next: readonly Finger[], time = clock(), cancelled = false) {
      const ids = new Set(fingers.map((f) => f.id));
      if (fingers.length > 0 && next.length === fingers.length && next.every((f) => ids.has(f.id))) {
        // The same fingers moved: followed when the view is next read.
        pending = next.map((f) => ({ ...f }));
        if (tap && Math.hypot(next[0].x - tap.x, next[0].y - tap.y) > EXPLORER.tapSlop) tap = null;
        const now = hand(next);
        trail.push({ t: time, x: now.x, y: now.y });
        if (trail.length > 12) trail.shift();
        moved();
        return;
      }
      settle();
      untouched = false;
      if (next.length === 0) { if (fingers.length > 0) release(time, !cancelled); return; }
      // A new touch stops any glide or eased move (a spring back too) where it is.
      if (fingers.length === 0) {
        stop(); pinched = false; asked = askedFor(frame, view.zoom);
        tap = next.length === 1 ? { t: time, x: next[0].x, y: next[0].y } : null;
      } else tap = null;
      // A finger landed or lifted: the view carries on from here.
      if (next.length > 1) pinched = true;
      const now = hand(next);
      trail = [{ t: time, x: now.x, y: now.y }];
      fingers = next.map((f) => ({ ...f }));
    },
    /** Zoom by `factor` about a point at once (the mouse wheel; screen points from the middle). */
    zoomAt(factor: number, fx: number, fy: number) { settle(); stop(); untouched = false; view = zoomAbout(frame, view, factor, fx, fy); report(); moved(); },
    /**
     * Ease the zoom by `factor` about a point (screen points from the middle); the zoom buttons give none: about the middle of the screen, or,
     * with it over an island's dry land, the life near it (lookForLife).
     */
    zoomBy(factor: number, fx?: number, fy?: number) {
      settle();
      const from = goal ?? view, [ax, ay] = fx === undefined && fy === undefined ? aim(from, factor, 0, 0) : [fx ?? 0, fy ?? 0];
      head(zoomAbout(frame, from, factor, ax, ay));
    },
    /** Where life is near a spot, for the zoom buttons and double taps over dry land (the scene's: lifeNear); returns the way to stop. */
    lookForLife(finder: LifeNear) {
      life = finder;
      return () => { if (life === finder) life = null; };
    },
    /** As a double tap there: closer in on that spot, or all the way out again once as close as it goes. */
    zoomToward(fx: number, fy: number) { toward(fx, fy); },
    /** Ease out to the whole ocean. */
    showAll() { head(overview(frame)); },
    /** Ease over to an island (its index in the frame's), its whole swimming area on screen. */
    visit(island: number) {
      const [x, z] = islandsOf(frame)[island] ?? islandsOf(frame)[0];
      head(islandView(frame, x, z));
    },
    /**
     * Open on an island (its index in the frame's) after all, straight there: as `start`, for when the
     * islands are known only once the explorer is already open. Nothing happens once the view has moved.
     */
    open(island: number) {
      if (!untouched || !islandsOf(frame)[island]) return;
      opensAt = island;
      view = opening(); goal = null;
      report(true);
      moved();
    },
    /**
     * Open again on an island (its index in the frame's, or the whole ocean without one), wherever the view has been taken since: as when the
     * explorer is opened for the first time, straight there, nothing moving and no finger down (a kept explorer is opened again like this).
     * From Home's card (`card`, where it showed that island), it starts with the island just where the card had it and, once the fade from Home
     * is over (EXPLORER.enterHold), eases there; it is still "opening" all the while. Held still (reduced motion), or not measured yet, straight there.
     */
    reopen(island?: number, card?: CardEntry | null) {
      opensAt = island !== undefined && islandsOf(frame)[island] ? island : undefined;
      untouched = true;
      goal = null; vx = 0; vz = 0; holding = 0; fingers = []; trail = []; pending = null; pinched = false; tap = null; lastTap = null;
      view = opening(); asked = view.zoom;
      const at = opensAt === undefined ? undefined : islandsOf(frame)[opensAt];
      if (card && at && sized && !still && card.zoom > 0) {
        goal = view;
        view = cardEntryView(frame, at[0], at[1], card);
        holding = EXPLORER.enterHold;
        asked = view.zoom;
      }
      report(true);
      moved();
    },
    /** The island the view is over now (its index in the frame's; -1 in the open sea between two). */
    get island() { return over; },
    /** Ease over to a point on the water (x, z) and in to at least `zoom` (a reef creature's home tapped from afar). */
    focus(x: number, z: number, zoom: number) { settle(); head(clampView(frame, { x, z, zoom: Math.max(zoom, (goal ?? view).zoom) })); },
    /** Advance an eased move or a glide by `dt` seconds; the view to draw. */
    step(dt: number) {
      settle();
      const t = Math.max(0, Math.min(dt, .1));
      // (opened from Home's card: held where the card showed the island while the fade from Home plays)
      if (holding > 0) { holding -= t; if (holding > 0) return view; }
      if (goal) {
        const k = 1 - Math.exp(-EXPLORER.ease * t);
        const zoom = Math.exp(Math.log(view.zoom) + (Math.log(goal.zoom) - Math.log(view.zoom)) * k);
        view = { x: view.x + (goal.x - view.x) * k, z: view.z + (goal.z - view.z) * k, zoom };
        if (Math.abs(Math.log(goal.zoom / view.zoom)) < .002 && Math.hypot(goal.x - view.x, goal.z - view.z) < .002) {
          view = goal; goal = null;
          report(true);
        }
      } else if (vx !== 0 || vz !== 0) {
        const before = view;
        view = clampView(frame, { x: view.x + vx * t, z: view.z + vz * t, zoom: view.zoom });
        // A glide stops at the edge of the area rather than pressing against it.
        if (view.x !== before.x + vx * t) vx = 0;
        if (view.z !== before.z + vz * t) vz = 0;
        const slow = Math.exp(-EXPLORER.friction * t);
        vx *= slow; vz *= slow;
        if (Math.hypot(vx, vz) * view.zoom < 4) { vx = 0; vz = 0; }
        place();
      }
      return view;
    },
    /** Hear the zoom as it changes; returns the way to stop listening. */
    subscribe(listener: (zoom: number) => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    /** Hear every move the fingers and buttons make; returns the way to stop listening. */
    watch(watcher: () => void) {
      watchers.add(watcher);
      return () => { watchers.delete(watcher); };
    },
    /** Hear which island the view is over (its index; -1 between two), as that changes; returns the way to stop listening. */
    near(listener: (island: number) => void) {
      islands.add(listener);
      return () => { islands.delete(listener); };
    },
  };
}
export type Explorer = ReturnType<typeof createExplorer>;
