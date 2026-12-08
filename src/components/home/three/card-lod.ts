import { BufferAttribute, type BufferGeometry, type Mesh, type Object3D } from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/**
 * Home's card draws its animals small: a shark there is 40-100 pixels long, yet its model has some 4,000 triangles, a dozen or more
 * to each pixel it covers. A GPU draws those as cheaply as a few hundred, but a browser drawing in software (SwiftShader, where a
 * weak or blocklisted GPU leaves it) pays for every triangle whatever its size: setting it up, clipping it and rasterizing it for
 * each of the canvas's four samples. Drawing every animal through its deep passes (docs/marine-navigation.md) put about twice the
 * triangles on the card, and that, not their skinning or their shading, is where the frame's extra time went (docs/island-performance.md,
 * "Cost of the full cast").
 *
 * So on the card each animal is drawn with a lighter set of its own triangles (CARD_LOD.share of them): the same vertices, skin,
 * colours and normals, only fewer of the triangles between them, chosen by meshoptimizer's simplifier (three.js ships it) to keep the
 * body's shape and its shading and markings (its normals and vertex colours count in the error), its open edges (fins, a manta's
 * wing tips) fixed where they are. At the card's size the two cannot be told apart (the before/after sheets in the docs); the close-up
 * and the explorer, which zoom in, keep every triangle. A body never changes from one to the other while it is drawn: it is made light
 * as it mounts on the card, or not at all.
 *
 * Web only: the simplifier is WebAssembly, which Hermes does not have (card-lod.native.ts draws every animal in full, as a phone's GPU
 * can well afford). Worked out once for each parsed model, in a few milliseconds, ahead of its turn where it can be (measureMarine).
 */
export const CARD_LOD = {
  /** The share of a model's triangles the card draws. */
  share: .4,
  /** The most the simplifier may move the surface, as a share of the model's size (about a pixel on the card): its stop if reached first. */
  error: .02,
  /** How much a change of normal (each of x, y, z) and of vertex colour (each of r, g, b) counts against a collapse, beside position. */
  normal: .5, color: 1,
} as const;

// (a browser with no WebAssembly, e.g. Safari in Lockdown Mode, or one whose page may not compile it: every animal is drawn in full)
let ready = false;
if (MeshoptSimplifier.supported) MeshoptSimplifier.ready.then(() => { ready = true; }, () => {});

/** Each parsed model's lighter index, by its geometry (null: none, e.g. a mesh with no index). */
const lighter = new WeakMap<BufferGeometry, Uint16Array | Uint32Array | null>();

function simplify(geometry: BufferGeometry): Uint16Array | Uint32Array | null {
  const index = geometry.index, position = geometry.attributes.position, normal = geometry.attributes.normal, color = geometry.attributes.color;
  if (!index || !position || index.count < 3 * 64) return null;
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
    ? MeshoptSimplifier.simplifyWithAttributes(source, positions, 3, attributes, stride, weights, null, target, CARD_LOD.error, ['LockBorder'])
    : MeshoptSimplifier.simplify(source, positions, 3, target, CARD_LOD.error, ['LockBorder']);
  if (simplified.length < 3 || simplified.length >= index.count) return null;
  return count <= 65536 ? Uint16Array.from(simplified) : simplified;
}

/** A parsed model's mesh's lighter index (worked out the first time it is asked for), or null: none, or the simplifier not ready yet. */
export function cardIndexOf(geometry: BufferGeometry): Uint16Array | Uint32Array | null {
  if (!ready) return null;
  let index = lighter.get(geometry);
  if (index === undefined) {
    index = simplify(geometry);
    lighter.set(geometry, index);
  }
  return index;
}

const meshesOf = (root: Object3D) => {
  const meshes: Mesh[] = [];
  root.traverse((object) => { if ((object as Mesh).isMesh) meshes.push(object as Mesh); });
  return meshes;
};

/** Work out a parsed model's lighter indices ahead (a no-op once done, and until the simplifier is ready). */
export function prepareCardLod(source: Object3D): void {
  for (const mesh of meshesOf(source)) cardIndexOf(mesh.geometry);
}

/**
 * Draw `instance`, an animal cloned from the parsed model `source` (mesh for mesh, in the same order) whose geometries are its own
 * (prepareUnderwater's copies), with the card's lighter triangles: each mesh gets an index of its own over the shared, lighter array (one
 * shared by several would lose its GPU buffer to the first animal disposed). Returns whether any mesh was made lighter.
 */
export function lightenForCard(instance: Object3D, source: Object3D): boolean {
  const meshes = meshesOf(instance), sources = meshesOf(source);
  if (meshes.length !== sources.length) return false;
  let lightened = false;
  meshes.forEach((mesh, i) => {
    const index = cardIndexOf(sources[i].geometry);
    if (!index || mesh.geometry === sources[i].geometry) return;
    mesh.geometry.setIndex(new BufferAttribute(index, 1));
    lightened = true;
  });
  return lightened;
}
