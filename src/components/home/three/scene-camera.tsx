import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree, type RootState } from '@react-three/fiber';
import { Mesh, OrthographicCamera, Vector3, type Object3D } from 'three';
import { hullOf } from '@/lib/marine-bodies';
import { SWIM_RIGS, type SwimDrive, type SwimRigModel } from '@/lib/marine-rigs';
import { cardCamera, OCEAN_GROWTH, TAU, VIEW_SPAN } from '@/lib/steering';
import type { MarineModel } from '@/lib/swimming';
import { attachSwimRig } from './swim-rig-driver';
import { MARINE_SIZE } from './tap-target';

/**
 * How the close-up (/inspect) poses its animal (animated-marine.tsx's `inspect`, which these must match): `y` above the stage's middle,
 * `scale` times its model's size, turned `yaw` about the vertical (its head to the left and a little toward the viewer), and as it swims
 * turned from there by up to `turn` either way (wave 3's sway .22; swim-with-intent's showreel, SHOWREEL_YAW, .6: side on and a little past
 * it at one end) and tilted by up to `tilt` as it climbs and banks.
 */
export const CLOSE_UP_POSE = { y: .2, scale: 4.5, yaw: -1.05, turn: .6, tilt: .2 } as const;
/**
 * How the user turns the close-up's animal (a drag on it: inspect.tsx; `yaw` about the vertical, all the way round and past, `tilt` nose
 * up or down about the screen's horizontal): radians per point dragged, and the most it tilts either way. Added to the showreel's own turn
 * and tilt, about the middle of its body (pivotOffset).
 */
export type Turn = { yaw: number; tilt: number };
export const CLOSE_UP_TURN = { perPoint: .01, tiltPerPoint: .006, tilt: Math.PI / 4, step: Math.PI / 4 };
/** Turn `turn` by a drag of (`dx`, `dy`) points (right and down turn it so: the near side follows the finger), tilt held to its limit. */
export function turnBy(turn: Turn, dx: number, dy: number) {
  turn.yaw += dx * CLOSE_UP_TURN.perPoint;
  turn.tilt = Math.max(-CLOSE_UP_TURN.tilt, Math.min(CLOSE_UP_TURN.tilt, turn.tilt + dy * CLOSE_UP_TURN.tiltPerPoint));
}
/** A point turned as three.js turns an object (Euler XYZ: about z by `c`, then y by `b`, then x by `a`), into `out`. */
function turned(x: number, y: number, z: number, a: number, b: number, c: number, out: number[]) {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  const xr = x * cc - y * sc, yr = x * sc + y * cc, xt = xr * cb + z * sb, zt = -xr * sb + z * cb;
  out[0] = xt; out[1] = yr * ca - zt * sa; out[2] = yr * sa + zt * ca;
}
const spun = [0, 0, 0], held = [0, 0, 0];
/**
 * Where the animal stands, over where it would (its place, scaled `scale`), once the user has turned it (`by`) from the pose the showreel
 * gives it (`a`, `b`, `c`: its tilt, yaw and roll): the turn is about the middle of its body (`pivot`, its own model's units: a ray's
 * origin is far up its tail, a shark's two fifths back from its nose), which stays where the showreel's pose puts it. Into `out`.
 */
export function pivotOffset(pivot: readonly [number, number, number], scale: number, a: number, b: number, c: number, by: Turn, out: number[]) {
  turned(pivot[0], pivot[1], pivot[2], a, b, c, held); turned(pivot[0], pivot[1], pivot[2], a + by.tilt, b + by.yaw, c, spun);
  for (let i = 0; i < 3; i++) out[i] = scale * (held[i] - spun[i]);
}
/** Where /inspect's camera stands from the point it looks at: (0, 3.6, 9), as it always has (from (0, 3.8, 9) at the animal, (0, .2, 0)). */
const INSPECT_FROM = [0, 3.6, 9] as const;
/**
 * The share of the canvas's width, and of its height, the close-up's animal fills at most, at the widest it turns (CLOSE_UP_POSE) and
 * strokes (CLOSE_UP_STROKES): the rest is room for what its framing does not sample (a stroke's bend still travelling down the body, a
 * reef animal's jet).
 */
export const INSPECT_FILL = .9;
/**
 * How far from the middle of the view the close-up lets its body at rest sit, a share of the view's half-width: the camera looks at the
 * middle of everything its animal swims through (closeUpFrame), unless that leaves the body at rest farther off than this (a turtle's
 * flippers reach far ahead of it), when it looks back toward the body and frames a little wider.
 */
export const INSPECT_CENTRED = .08;
/**
 * The strokes the close-up's framing holds an animal with a swim rig of its own through (strokePoints), as well as its body at rest: its
 * cruise (first: the body at rest is its cruise); a hard turn each way at its top effort with a climb or a dive, bent as far as any rig
 * bends a body (a curvature of 1.5, the rigs' limit: swim-with-intent's showreel asks more of a moray or a cuttlefish); a burst; and a
 * glance either way with its head alone (a rig that knows nothing of a kick or a glance, as wave 3's, reads the rest of the drive). Each is
 * posed at `phases` points through its stroke, steadily (the rig's `sample`). A supple body curls far past its hull (marine-bodies.ts
 * measures that over the island's gentle turns): in a hard turn a sea otter's tail reaches .4 of its model's units to the side, its hull's
 * width .25.
 */
export const CLOSE_UP_STROKES = {
  drives: [
    { effort: 1, turn: 0, curvature: 0, climb: 0 },
    { effort: 1.6, turn: .25, curvature: 1.5, climb: .5 }, { effort: 1.6, turn: -.25, curvature: -1.5, climb: -.5 },
    { effort: 1.6, turn: 0, curvature: 0, climb: 0, thrust: 1.6 },
    { effort: 1, turn: 0, curvature: 0, climb: 0, look: .6 }, { effort: 1, turn: 0, curvature: 0, climb: 0, look: -.6 },
  ] as readonly SwimDrive[],
  phases: 8,
  /** The slices along the body in which the vertices that can mark its outline are found (strokePoints). */
  slices: 32,
};

/**
 * What the close-up's camera frames (closeUpFrame): `across` units of the world across the canvas and `tall` units up it (whichever fits
 * less sets the zoom), looking at `at`. And its animal's body at rest, in its own model's units (x across it, z along it): the `middle`
 * and `half` the width and length of its outline seen from above, for its shadow.
 */
export type CloseUpFrame = { across: number; tall: number; at: readonly [number, number, number]; middle: readonly [number, number]; half: readonly [number, number];
  /** The middle of its body at rest in all three (its own model's units), which the user's turn is about (pivotOffset). */
  pivot: readonly [number, number, number];
};
/** The close-up's framing before its animal's size is known: 6 units across the shorter side, looking at where it swims, as /inspect always did. */
export const INSPECT_FRAME: CloseUpFrame = { across: 6, tall: 6, at: [0, CLOSE_UP_POSE.y, 0], middle: [0, 0], half: [.25, .5], pivot: [0, 0, 0] };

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
 * The close-up framed to its animal, from its body at rest (`points`, its own model's units: bodyPoints and outlineOf) and, for an animal
 * with a swim rig of its own, its body over the close-up's strokes (`strokes`: strokePoints, through outlineOf; `cruise` the first of them).
 * Every pose it turns through (CLOSE_UP_POSE: its yaw, `turn` either way of it, tilted up to `tilt`, and then turned by the user, all the way
 * round the middle of its body and tilted up to CLOSE_UP_TURN.tilt either way), as the camera shows it, fits within
 * INSPECT_FILL of the canvas's width and height, and the camera looks at the middle of them all, so the animal sits in the middle of the
 * view rather than wherever its model's origin puts it (a shark's is two fifths of the way back from its nose, a ray's far up its tail:
 * wave 3's close-up, looking at the origin, showed a shark right of the middle, and framed 5 units across it cut off a great white's or a
 * humpback's tail at the screen's edge). Where that would leave its body at rest (at its yaw, cruising) more than INSPECT_CENTRED of the
 * view's half-width off the middle, the camera looks back toward it just far enough, framing a little wider. Pure: no three.js.
 */
export function closeUpFrame(points: ArrayLike<number>, strokes?: { all: ArrayLike<number>; cruise: ArrayLike<number> }): CloseUpFrame {
  const { y, scale, yaw, turn, tilt } = CLOSE_UP_POSE, from = Math.hypot(INSPECT_FROM[1], INSPECT_FROM[2]);
  // The camera's up, in the world: on screen, a point goes up with its height over the stage, and down as it comes toward the camera.
  const upY = INSPECT_FROM[2] / from, upZ = -INSPECT_FROM[1] / from;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const STEPS = 6, SPINS = 24, n = Math.floor(points.length / 3);
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, points[3 * i]); x1 = Math.max(x1, points[3 * i]); y0 = Math.min(y0, points[3 * i + 1]); y1 = Math.max(y1, points[3 * i + 1]);
    z0 = Math.min(z0, points[3 * i + 2]); z1 = Math.max(z1, points[3 * i + 2]);
  }
  const pivot = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] as const, where = [0, 0, 0], place = [0, 0, 0];
  // How far `set` reaches across the view (side) and up it (up), over every turn and tilt, and the user's (all the way round the middle of
  // its body, tilted either way) (or, `still`, at its yaw alone), taken into `e`.
  const sweep = (set: ArrayLike<number>, e: { left: number; right: number; low: number; high: number }, still = false) => {
    const count = Math.floor(set.length / 3), tilts = still ? [0] : [-tilt, 0, tilt], user = still ? [0] : [-CLOSE_UP_TURN.tilt, 0, CLOSE_UP_TURN.tilt];
    for (let k = 0; k <= (still ? 0 : STEPS); k++) for (let j = 0; j < (still ? 1 : SPINS); j++) {
      const b = still ? yaw : yaw - turn + 2 * turn * k / STEPS, by = { yaw: 2 * Math.PI * j / SPINS * (still ? 0 : 1), tilt: 0 };
      for (const a of tilts) for (const t of user) for (const c of tilts) {
        by.tilt = t; pivotOffset(pivot, scale, a, b, c, by, place);
        for (let i = 0; i < count; i++) {
          // (drawn `scale` times its size)
          turned(set[3 * i], set[3 * i + 1], set[3 * i + 2], a + t, b + by.yaw, c, where);
          const side = scale * where[0] + place[0], wy = scale * where[1] + place[1], wz = scale * where[2] + place[2], up = wy * upY + wz * upZ;
          e.left = Math.min(e.left, side); e.right = Math.max(e.right, side); e.low = Math.min(e.low, up); e.high = Math.max(e.high, up);
        }
      }
    }
    return e;
  };
  const all = sweep(points, { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity });
  if (!(all.right >= all.left)) return INSPECT_FRAME;
  const rest = sweep(points, { left: Infinity, right: -Infinity, low: Infinity, high: -Infinity }, true);
  if (strokes) { sweep(strokes.all, all); sweep(strokes.cruise, rest, true); }
  // The middle of everything, moved toward the body at rest by `shift`: as far as keeps the body within INSPECT_CENTRED of the view's
  // half-width (which grows by as much as the middle moves) of it.
  const wide = (all.right - all.left) / 2, off = (rest.left + rest.right) / 2 - (all.left + all.right) / 2, k = INSPECT_CENTRED / INSPECT_FILL;
  const shift = Math.sign(off) * Math.max(0, (Math.abs(off) - k * wide) / (1 + k)), middle = (all.left + all.right) / 2 + shift, lift = (all.low + all.high) / 2;
  return {
    across: 2 * (wide + Math.abs(shift)) / INSPECT_FILL, tall: (all.high - all.low) / INSPECT_FILL,
    at: [middle, y + lift * upY, lift * upZ],
    middle: [(x0 + x1) / 2, (z0 + z1) / 2], half: [(x1 - x0) / 2, (z1 - z0) / 2], pivot,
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
 * Where an animal's body reaches over each of the close-up's strokes (CLOSE_UP_STROKES, in its order), posed by its own swim rig, in its own
 * model's units (x, y, z flat): only the vertices that can mark its outline (in each slice along its length the farthest to each side, the
 * highest and the lowest, and its nose and its tail: a few hundred of thousands), at each point of the stroke. `rest`: `scene`'s
 * bodyPoints. Leaves the model's bones as they were. None for a model without a rig of its own (the three family models play their
 * clips, which their hulls are measured over), or one its rig cannot pose. Two or three milliseconds on a laptop, once.
 */
export function strokePoints(model: MarineModel, scene: Object3D, rest: ArrayLike<number>): number[][] {
  if (!Object.hasOwn(SWIM_RIGS, model)) return [];
  const { drives, phases, slices } = CLOSE_UP_STROKES;
  let z0 = Infinity, z1 = -Infinity;
  for (let i = 2; i < rest.length; i += 3) { z0 = Math.min(z0, rest[i]); z1 = Math.max(z1, rest[i]); }
  // Mesh by mesh, in bodyPoints's order: in each slice, the vertex farthest to each side, the highest and the lowest (`best`: how far, by
  // `mark`: which), and the mesh's nose and tail.
  const marks: { mesh: Mesh; indices: number[] }[] = [];
  let offset = 0;
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const count = object.geometry.attributes.position.count, best = new Float64Array(4 * slices + 2).fill(-Infinity), mark = new Int32Array(4 * slices + 2).fill(-1);
    const keep = (slot: number, score: number, i: number) => { if (score > best[slot]) { best[slot] = score; mark[slot] = i; } };
    for (let i = 0; i < count; i++) {
      const x = rest[3 * (offset + i)], y = rest[3 * (offset + i) + 1], z = rest[3 * (offset + i) + 2];
      const slice = Math.min(slices - 1, Math.max(0, Math.floor((z - z0) / Math.max(z1 - z0, 1e-9) * slices)));
      keep(4 * slice, -x, i); keep(4 * slice + 1, x, i); keep(4 * slice + 2, -y, i); keep(4 * slice + 3, y, i);
      keep(4 * slices, -z, i); keep(4 * slices + 1, z, i);
    }
    marks.push({ mesh: object, indices: [...new Set(mark)].filter((i) => i >= 0) });
    offset += count;
  });
  // Its bones as they were (the rig poses them), to put back after.
  const kept: { object: Object3D; position: Vector3; quaternion: Object3D['quaternion']; scale: Vector3; order: Object3D['rotation']['order'] }[] = [];
  scene.traverse((object) => { kept.push({ object, position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone(), order: object.rotation.order }); });
  const out: number[][] = [], vertex = new Vector3();
  try {
    const rig = attachSwimRig(scene, model as SwimRigModel, 0);
    if (rig.complete) for (const drive of drives) {
      const points: number[] = [];
      for (let k = 0; k < phases; k++) {
        rig.sample(TAU * k / phases, drive);
        scene.updateMatrixWorld(true);
        for (const { mesh, indices } of marks) for (const i of indices) {
          mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
          points.push(vertex.x, vertex.y, vertex.z);
        }
      }
      out.push(points);
    }
  } catch {
    // (a rig that cannot pose this model: framed as a family model is, from its hull)
    out.length = 0;
  } finally {
    for (const { object, position, quaternion, scale, order } of kept) {
      object.position.copy(position); object.rotation.order = order; object.quaternion.copy(quaternion); object.scale.copy(scale);
    }
    scene.updateMatrixWorld(true);
  }
  return out;
}

/**
 * The close-up framed to `model`'s animal (`scene`, its parsed model), by closeUpFrame: its body at rest (bodyPoints) and, with a swim rig
 * of its own, its body over the close-up's strokes as the rig poses it (strokePoints); without one (a family model playing its clip), its
 * outline at rest stretched to the reach of its stroke (marine-bodies.ts's hull, in its model's units: the hull is measured as drawn on
 * the card, MARINE_SIZE times its model).
 */
export function frameCloseUp(model: MarineModel, scene: Object3D) {
  const rest = bodyPoints(scene), strokes = strokePoints(model, scene, rest);
  if (strokes.length) return closeUpFrame(outlineOf(rest), { all: outlineOf(strokes.flat()), cruise: outlineOf(strokes[0]) });
  const hull = hullOf(model), size = MARINE_SIZE[model];
  const reach = { width: hull.width / size, length: hull.length / size, below: Math.max(hull.keel, hull.wing, hull.nose, hull.tail) / size, above: hull.crest / size };
  return closeUpFrame(outlineOf(rest, reach));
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
