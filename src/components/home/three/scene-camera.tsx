import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree, type RootState } from '@react-three/fiber';
import { Mesh, OrthographicCamera, Vector3, type Object3D } from 'three';
import { hullOf } from '@/lib/marine-bodies';
import { cardCamera, OCEAN_GROWTH, VIEW_SPAN } from '@/lib/steering';
import type { MarineModel } from '@/lib/swimming';
import { MARINE_SIZE } from './tap-target';

/**
 * How the close-up (/inspect) poses its animal (animated-marine.tsx's `inspect`, which these must match): `y` above the stage's middle,
 * `scale` times its model's size, turned `yaw` about the vertical (its head to the left and a little toward the viewer), and as it swims
 * turned from there by up to `turn` either way (wave 3's sway .22; swim-with-intent's showreel, SHOWREEL_YAW, .6: side on and a little past
 * it at one end) and tilted by up to `tilt` as it climbs and banks.
 */
export const CLOSE_UP_POSE = { y: .2, scale: 4.5, yaw: -1.05, turn: .6, tilt: .2 } as const;
/** Where /inspect's camera stands from the point it looks at: (0, 3.6, 9), as it always has (from (0, 3.8, 9) at the animal, (0, .2, 0)). */
const INSPECT_FROM = [0, 3.6, 9] as const;
/** The share of the canvas's width, and of its height, the close-up's animal fills at most, at the widest it turns (CLOSE_UP_POSE). */
export const INSPECT_FILL = .85;

/**
 * What the close-up's camera frames (closeUpFrame): `across` units of the world across the canvas and `tall` units up it (whichever fits
 * less sets the zoom), looking at `at`. And its animal's body at rest, in its own model's units (x across it, z along it): the `middle`
 * and `half` the width and length of its outline seen from above, for its shadow.
 */
export type CloseUpFrame = { across: number; tall: number; at: readonly [number, number, number]; middle: readonly [number, number]; half: readonly [number, number] };
/** The close-up's framing before its animal's size is known: 6 units across the shorter side, looking at where it swims, as /inspect always did. */
export const INSPECT_FRAME: CloseUpFrame = { across: 6, tall: 6, at: [0, CLOSE_UP_POSE.y, 0], middle: [0, 0], half: [.25, .5] };

/**
 * The outline of a body (`points`: x, y, z in its own model's units, flat) that framing it needs: the corners of its outline seen from
 * above (the convex hull of its x and z), each at its lowest and highest y. Turning about the vertical, as the close-up mostly turns it,
 * the hull is all of it; tilted a little, the prism round it holds it. A few dozen points stand for thousands. `reach`: how far its body
 * reaches over a swimming stroke, past where it lies at rest (its own units: marine-bodies.ts's hull, measured from the rig: to a side,
 * along, and below and above its middle; a turtle's flippers, a leatherback's above all, sweep a tenth wider than they lie, a shark's tail
 * beats lower): the outline is stretched out to it.
 */
export function outlineOf(points: ArrayLike<number>, reach?: { width: number; length: number; below: number; above: number }) {
  const n = Math.floor(points.length / 3), order: number[] = [];
  let low = Infinity, high = -Infinity, wide = 0, long = 0;
  for (let i = 0; i < n; i++) {
    order.push(i); low = Math.min(low, points[3 * i + 1]); high = Math.max(high, points[3 * i + 1]);
    wide = Math.max(wide, Math.abs(points[3 * i])); long = Math.max(long, Math.abs(points[3 * i + 2]));
  }
  const sx = reach && wide > 0 ? Math.max(1, reach.width / wide) : 1, sz = reach && long > 0 ? Math.max(1, reach.length / long) : 1;
  if (reach) { low = Math.min(low, -reach.below); high = Math.max(high, reach.above); }
  const x = (i: number) => points[3 * i] * sx, z = (i: number) => points[3 * i + 2] * sz;
  order.sort((a, b) => x(a) - x(b) || z(a) - z(b));
  // (Andrew's monotone chain: the lower then the upper hull)
  const cross = (o: number, a: number, b: number) => (x(a) - x(o)) * (z(b) - z(o)) - (z(a) - z(o)) * (x(b) - x(o));
  const hull: number[] = [];
  for (const pass of [order, [...order].reverse()]) {
    const start = hull.length;
    for (const i of pass) {
      while (hull.length >= start + 2 && cross(hull[hull.length - 2], hull[hull.length - 1], i) <= 0) hull.pop();
      hull.push(i);
    }
    hull.pop();
  }
  const out: number[] = [];
  for (const i of hull) out.push(x(i), low, z(i), x(i), high, z(i));
  return out;
}

/**
 * The close-up framed to its animal, from its body at rest (`points`, its own model's units: bodyPoints and outlineOf). Every pose it turns
 * through (CLOSE_UP_POSE: its yaw, `turn` either way of it, tilted up to `tilt`), as the camera shows it, fits within INSPECT_FILL of the
 * canvas's width and height, and the camera looks at the middle of all of them, so the body sits in the middle of the view rather than
 * wherever its model's origin puts it (a shark's is two fifths of the way back from its nose, a ray's far up its tail: wave 3's close-up,
 * looking at the origin, showed a shark right of the middle, and framed 5 units across it cut off a great white's or a humpback's tail at
 * the screen's edge). Pure: no three.js.
 */
export function closeUpFrame(points: ArrayLike<number>): CloseUpFrame {
  const { y, scale, yaw, turn, tilt } = CLOSE_UP_POSE, from = Math.hypot(INSPECT_FROM[1], INSPECT_FROM[2]);
  // The camera's up, in the world: on screen, a point goes up with its height over the stage, and down as it comes toward the camera.
  const upY = INSPECT_FROM[2] / from, upZ = -INSPECT_FROM[1] / from;
  let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const STEPS = 24, n = Math.floor(points.length / 3);
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, points[3 * i]); x1 = Math.max(x1, points[3 * i]); z0 = Math.min(z0, points[3 * i + 2]); z1 = Math.max(z1, points[3 * i + 2]);
  }
  for (let k = 0; k <= STEPS; k++) {
    const b = yaw - turn + 2 * turn * k / STEPS, cb = Math.cos(b), sb = Math.sin(b);
    for (const a of [-tilt, 0, tilt]) for (const c of [-tilt, 0, tilt]) {
      const ca = Math.cos(a), sa = Math.sin(a), cc = Math.cos(c), sc = Math.sin(c);
      for (let i = 0; i < n; i++) {
        const px = points[3 * i], py = points[3 * i + 1], pz = points[3 * i + 2];
        // Turned as three.js turns an object (Euler XYZ: about z, then y, then x), drawn `scale` times its size.
        const xr = px * cc - py * sc, yr = px * sc + py * cc;
        const xt = xr * cb + pz * sb, zt = -xr * sb + pz * cb;
        const wy = scale * (yr * ca - zt * sa), wz = scale * (yr * sa + zt * ca), side = scale * xt, up = wy * upY + wz * upZ;
        left = Math.min(left, side); right = Math.max(right, side); low = Math.min(low, up); high = Math.max(high, up);
      }
    }
  }
  if (!(right >= left)) return INSPECT_FRAME;
  const middle = (left + right) / 2, lift = (low + high) / 2;
  return {
    across: (right - left) / INSPECT_FILL, tall: (high - low) / INSPECT_FILL,
    at: [middle, y + lift * upY, lift * upZ],
    middle: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2],
  };
}

/**
 * Every vertex of a model's body at rest (its parsed scene as loaded: each skinned vertex where its skeleton puts it, in its own model's
 * units; x, y, z flat). Worked out once as /inspect opens (a millisecond or two on a laptop for the biggest model); leaves the model as it
 * was.
 */
export function bodyPoints(scene: Object3D) {
  scene.updateMatrixWorld(true);
  const out: number[] = [], at = new Vector3();
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const position = object.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      object.getVertexPosition(i, at).applyMatrix4(object.matrixWorld);
      out.push(at.x, at.y, at.z);
    }
  });
  return out;
}

/**
 * The close-up framed to `model`'s animal (`scene`, its parsed model): its body at rest (bodyPoints), its outline stretched to the reach of
 * its swimming stroke (marine-bodies.ts's hull, in its model's units: the hull is measured as drawn on the card, MARINE_SIZE times its
 * model), framed by closeUpFrame.
 */
export function frameCloseUp(model: MarineModel, scene: Object3D) {
  const hull = hullOf(model), size = MARINE_SIZE[model];
  const reach = { width: hull.width / size, length: hull.length / size, below: Math.max(hull.keel, hull.wing, hull.nose, hull.tail) / size, above: hull.crest / size };
  return closeUpFrame(outlineOf(bodyPoints(scene), reach));
}

/**
 * Fit the view: the swimming area at `scale` (1 at the first level) across the canvas's shorter side. The one place the card's camera is
 * posed: from (0, 12, 6 + f) looking at (0, -.15, f), f the card's focus (CARD_FOCUS_Z, steering.ts), so the island sits a little higher on
 * the card at the camera's one angle. /inspect keeps its own angle and frames its animal (`frame`: closeUpFrame), looking at it from
 * INSPECT_FROM.
 */
export function fit({ camera, size, invalidate }: Pick<RootState, 'camera' | 'size' | 'invalidate'>, inspect: boolean, scale: number, frame: CloseUpFrame = INSPECT_FRAME) {
  if (!(camera instanceof OrthographicCamera)) return;
  camera.zoom = inspect ? Math.max(1, Math.min(size.width / frame.across, size.height / frame.tall)) : Math.max(1, Math.min(size.width, size.height)) / (VIEW_SPAN * scale);
  if (inspect) {
    const [x, y, z] = frame.at;
    camera.position.set(x + INSPECT_FROM[0], y + INSPECT_FROM[1], z + INSPECT_FROM[2]);
    camera.lookAt(x, y, z);
  } else {
    const { position: [x, y, z], target } = cardCamera();
    camera.position.set(x, y, z);
    camera.lookAt(target[0], target[1], target[2]);
  }
  camera.updateProjectionMatrix();
  invalidate();
}

/**
 * Keep the whole swimming area in frame at phone, tablet and browser sizes. `scale` pulls the view
 * back as the ocean grows with the island's level (oceanScale in steering.ts); a change eases in at
 * the same pace as the animals' space widens, so nothing jumps. The close-up (`inspect`) frames its animal (`frame`: closeUpFrame).
 */
export function SceneCamera({ inspect = false, scale = 1, frame = INSPECT_FRAME }: { inspect?: boolean; scale?: number; frame?: CloseUpFrame }) {
  const get = useThree((state) => state.get);
  const width = useThree((state) => state.size.width), height = useThree((state) => state.size.height);
  const shown = useRef(scale), posed = useRef(false);
  // R3F owns the mutable Three camera; update it after React commits the viewport.
  useLayoutEffect(() => { fit(get(), inspect, shown.current, frame); }, [get, width, height, inspect, frame]);
  useFrame((state, delta) => {
    // (posed again at the first frame: the canvas's own onCreated looks at the island's middle after this component's layout effect)
    if (!posed.current) { posed.current = true; fit(state, inspect, shown.current, frame); }
    const gap = scale - shown.current;
    if (Math.abs(gap) < 1e-4) return;
    // A long or out-of-order frame never makes the view jump.
    const dt = Math.max(0, Math.min(delta, .1));
    shown.current = Math.abs(gap) < 2e-3 ? scale : shown.current + gap * (1 - Math.exp(-OCEAN_GROWTH.ease * dt));
    fit(state, inspect, shown.current, frame);
  });
  return null;
}
