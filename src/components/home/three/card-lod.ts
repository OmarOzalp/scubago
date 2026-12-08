import { BufferAttribute, type BufferGeometry, type Mesh, type Object3D } from 'three';

type Simplifier = typeof import('three/examples/jsm/libs/meshopt_simplifier.module.js').MeshoptSimplifier;

/**
 * Home's card draws its animals small: a shark there is 40-100 pixels long, yet its model has some 4,000 triangles, a dozen or more
 * to each pixel it covers. A browser drawing in software (SwiftShader, where a weak or blocklisted GPU leaves it) pays for every
 * triangle whatever its size: setting it up, clipping it and rasterizing it for each of the canvas's four samples. Drawing every animal
 * through its deep passes (docs/marine-navigation.md) put about twice the triangles on the card, and that, not their skinning or their
 * shading, is where the frame's extra time went (docs/island-performance.md, "Cost of the full cast").
 *
 * So on the card each animal is drawn with a lighter set of its own triangles (CARD_LOD.share of them): the same vertices, skin,
 * colours and normals, only fewer of the triangles between them, chosen by meshoptimizer's simplifier (three.js ships it) to keep the
 * body's shape and its shading and markings (its normals and vertex colours count in the error), its open edges (fins, a manta's
 * wing tips) fixed where they are. At the card's size the two cannot be told apart (the before/after sheets in the docs); the close-up
 * and the explorer, which zoom in, keep every triangle. A body never changes from one to the other while it is drawn: it is made light
 * as it mounts on the card if its model's lighter triangles are ready, or drawn in full for as long as it is on.
 *
 * When: a model asked for by the card (marine-loader.ts `loadMarineModel(model, true)`) counts as loaded for it only once its lighter
 * triangles are worked out (`prepareCardLod`), each mesh in a task of its own after the model is parsed: 1-6 ms a model on a desktop,
 * up to tens of ms for the first (the simplifier warming up), several times that on a phone's processor, and never in a frame or a
 * render. Mounting an animal (`lightenForCard`) only reads what was worked out. The explorer and the close-up never ask for it.
 *
 * Web only, and fetched only when the card first asks: the simplifier is WebAssembly (with its JavaScript, about 47 KB), loaded as a
 * chunk of its own (a dynamic import) rather than with the app. A browser with no WebAssembly (Safari in Lockdown Mode, for one), or
 * one that cannot fetch or compile it in time (`SIMPLIFIER_WAIT_MS`), draws every animal in full. The phone app draws every animal in
 * full too (card-lod.native.ts: Hermes has no WebAssembly); whether its GPU would gain from fewer triangles is not measured
 * (docs/island-performance.md, "Open").
 */
export const CARD_LOD = {
  /** The share of a model's triangles the card draws. */
  share: .4,
  /** The most the simplifier may move the surface, as a share of the model's size (about a pixel on the card): its stop if reached first. */
  error: .02,
  /** How much a change of normal (each of x, y, z) and of vertex colour (each of r, g, b) counts against a collapse, beside position. */
  normal: .5, color: 1,
} as const;

/**
 * How long a model's preparation waits for the simplifier (ms) before letting the card draw it in full: it is asked for as Home's models
 * are (at launch), so it is normally there long before a model is parsed. Should it come later, the animals mounted after it are light.
 */
export const SIMPLIFIER_WAIT_MS = 1000;

let simplifier: Promise<Simplifier | null> | undefined;
/** The simplifier, ready (fetched and compiled once, as the card first asks), or null where it cannot be had. */
function loadSimplifier(): Promise<Simplifier | null> {
  simplifier ??= import('three/examples/jsm/libs/meshopt_simplifier.module.js')
    // (no WebAssembly: the module answers `supported: false` and has no `ready`)
    .then(({ MeshoptSimplifier }) => (MeshoptSimplifier.supported ? MeshoptSimplifier.ready.then(() => MeshoptSimplifier) : null))
    .catch(() => null);
  return simplifier;
}

/** Each parsed model's lighter index, by its geometry (null: none, so the card draws it in full). */
const lighter = new WeakMap<BufferGeometry, Uint16Array | Uint32Array | null>();

/** A geometry's lighter index, or null: none to be had (too few triangles, groups or a draw range of its own, or the simplifier failed). */
function simplify(meshopt: Simplifier, geometry: BufferGeometry): Uint16Array | Uint32Array | null {
  const index = geometry.index, position = geometry.attributes.position, normal = geometry.attributes.normal, color = geometry.attributes.color;
  if (!index || !position || index.count < 3 * 64) return null;
  // (a geometry drawn in parts, or only in part, indexes into the full index: left as it is)
  if (geometry.groups.length > 0 || geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity) return null;
  try {
    const count = position.count, positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { positions[i * 3] = position.getX(i); positions[i * 3 + 1] = position.getY(i); positions[i * 3 + 2] = position.getZ(i); }
    const stride = (normal ? 3 : 0) + (color ? 3 : 0), attributes = new Float32Array(Math.max(1, count * stride)), weights: number[] = [];
    if (normal) weights.push(CARD_LOD.normal, CARD_LOD.normal, CARD_LOD.normal);
    if (color) weights.push(CARD_LOD.color, CARD_LOD.color, CARD_LOD.color);
    for (let i = 0, at = 0; i < count; i++) {
      if (normal) { attributes[at++] = normal.getX(i); attributes[at++] = normal.getY(i); attributes[at++] = normal.getZ(i); }
      if (color) { attributes[at++] = color.getX(i); attributes[at++] = color.getY(i); attributes[at++] = color.getZ(i); }
    }
    const source = new Uint32Array(index.count);
    for (let i = 0; i < index.count; i++) source[i] = index.getX(i);
    const target = Math.floor(index.count * CARD_LOD.share / 3) * 3;
    const [simplified] = stride
      ? meshopt.simplifyWithAttributes(source, positions, 3, attributes, stride, weights, null, target, CARD_LOD.error, ['LockBorder'])
      : meshopt.simplify(source, positions, 3, target, CARD_LOD.error, ['LockBorder']);
    if (simplified.length < 3 || simplified.length >= index.count) return null;
    return count <= 65536 ? Uint16Array.from(simplified) : simplified;
  } catch {
    // (an assertion or the WebAssembly's memory failing on some model: that animal is drawn in full, the scene goes on)
    return null;
  }
}

const meshesOf = (root: Object3D) => {
  const meshes: Mesh[] = [];
  root.traverse((object) => { if ((object as Mesh).isMesh) meshes.push(object as Mesh); });
  return meshes;
};

/** A task of its own for the next piece of work (each mesh's simplification), so none of it lands in the task that parsed the model. */
const nextTask = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

const preparing = new WeakMap<Object3D, Promise<void>>();
const settled = new WeakSet<Object3D>();

/**
 * Work out a parsed model's lighter triangles for the card (`source`, its scene), a mesh a task: once, however often asked. Resolves when
 * they are (or when there are none to be had, or the simplifier is not there within SIMPLIFIER_WAIT_MS); never rejects.
 */
export function prepareCardLod(source: Object3D): Promise<void> {
  let done = preparing.get(source);
  if (done) return done;
  const work = loadSimplifier().then(async (meshopt) => {
    if (!meshopt) return;
    for (const mesh of meshesOf(source)) {
      if (lighter.has(mesh.geometry)) continue;
      await nextTask();
      lighter.set(mesh.geometry, simplify(meshopt, mesh.geometry));
    }
  });
  done = new Promise<void>((resolve) => {
    const late = setTimeout(resolve, SIMPLIFIER_WAIT_MS);
    const end = () => { clearTimeout(late); resolve(); };
    work.then(end, end);
  }).then(() => { settled.add(source); });
  preparing.set(source, done);
  return done;
}

/** Whether a parsed model is ready for the card: its lighter triangles worked out, or none to be had (`prepareCardLod` has resolved). */
export const cardLodSettled = (source: Object3D) => settled.has(source);

/**
 * A model loaded for the card (`parsed`, its parse): resolves with it once `prepareCardLod` has. The simplifier is asked for at once, so it
 * is fetched while the model is.
 */
export function forCard<T extends { scene: Object3D }>(parsed: Promise<T>): Promise<T> {
  void loadSimplifier();
  return parsed.then((gltf) => prepareCardLod(gltf.scene).then(() => gltf));
}

/**
 * Draw `instance`, an animal cloned from the parsed model `source` (mesh for mesh, in the same order) whose geometries are its own
 * (prepareUnderwater's copies), with the card's lighter triangles, where they were worked out (`prepareCardLod`): each mesh gets an index of
 * its own over the shared, lighter array (one shared by several would lose its GPU buffer to the first animal disposed). Nothing is worked
 * out here: a mesh with no lighter index ready is drawn in full. Returns whether any mesh was made lighter.
 */
export function lightenForCard(instance: Object3D, source: Object3D): boolean {
  const meshes = meshesOf(instance), sources = meshesOf(source);
  if (meshes.length !== sources.length) return false;
  let lightened = false;
  meshes.forEach((mesh, i) => {
    const index = lighter.get(sources[i].geometry);
    if (!index || mesh.geometry === sources[i].geometry) return;
    mesh.geometry.setIndex(new BufferAttribute(index, 1));
    lightened = true;
  });
  return lightened;
}
