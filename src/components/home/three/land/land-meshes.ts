import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, Mesh, Quaternion, Vector2, Vector3, type Camera, type Material, type Object3D, type Scene, type WebGLRenderer } from 'three';
import type { LandList, LandMesh, LandReader } from '@/lib/land-pack';
import { holdStill } from '../static-matrix';

/** The three.js side of the land's files (src/lib/land-pack.ts): their meshes as geometries, and what is planted on them as instanced meshes. */
export function landGeometry(mesh: LandMesh) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(mesh.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(mesh.normal, 3, true));
  geometry.setAttribute('color', new BufferAttribute(mesh.color, 4, true));
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

const templates = new Map<string, BufferGeometry>();
type Range = { start: number; count: number };
/** A plant's triangles: all of them, and the few big leaves that stand for them where it is small on the screen (its `far:` mesh, if it has one). */
type Ranges = { near: Range; far: Range };
/** A plant's geometry, made once and shared by every island that grows it, near and far in the same buffers. */
export function plantGeometry(plants: LandReader, name: string) {
  let geometry = templates.get(name);
  if (!geometry) {
    const near = plants.mesh(name), far = plants.meshes.includes(`far:${name}`) ? plants.mesh(`far:${name}`) : null;
    geometry = landGeometry(far ? joined(near, far) : near);
    const all = { start: 0, count: near.index.length };
    geometry.userData = { near: all, far: far ? { start: all.count, count: far.index.length } : all } satisfies Ranges;
    geometry.setDrawRange(all.start, all.count);
    templates.set(name, geometry);
  }
  return geometry;
}
function joined(a: LandMesh, b: LandMesh): LandMesh {
  const put = <T extends Float32Array | Int8Array | Uint8Array>(into: T, first: T, second: T) => { into.set(first); into.set(second, first.length); return into; };
  const corners = a.position.length / 3, index = new Uint16Array(a.index.length + b.index.length);
  index.set(a.index);
  for (let i = 0; i < b.index.length; i++) index[a.index.length + i] = b.index[i] + corners;
  return {
    position: put(new Float32Array(a.position.length + b.position.length), a.position, b.position), normal: put(new Int8Array(a.normal.length + b.normal.length), a.normal, b.normal),
    color: put(new Uint8Array(a.color.length + b.color.length), a.color, b.color), index,
  };
}
export const forgetPlants = () => templates.clear();

const UP = new Vector3(0, 1, 0);
/** Every one of a kind of plant in a list (x, y, z, size, turn, red, green, blue each) as one instanced mesh, drawn in one go. */
export function plantMesh(geometry: BufferGeometry, material: Material, { stride, values }: LandList) {
  const count = values.length / stride, mesh = new InstancedMesh(geometry, material, count);
  const matrix = new Matrix4(), at = new Vector3(), turn = new Quaternion(), size = new Vector3(), color = new Color();
  for (let i = 0; i < count; i++) {
    const o = i * stride;
    mesh.setMatrixAt(i, matrix.compose(at.set(values[o], values[o + 1], values[o + 2]), turn.setFromAxisAngle(UP, values[o + 4]), size.setScalar(values[o + 3])));
    mesh.setColorAt(i, color.setRGB(values[o + 5], values[o + 6], values[o + 7]));
  }
  mesh.computeBoundingSphere();
  mesh.onBeforeRender = nearOrFar;
  return quiet(mesh);
}
/** How big a unit of the island is on the screen (points) where the plants on it change from their far triangles to all of them. */
export const NEAR_POINTS = 70;
const size = new Vector2(), middle = new Vector3(), eye = new Vector3();
/** Before a kind of plant is drawn: with all its triangles, or with its few where the island is small on the screen. */
function nearOrFar(this: Object3D, renderer: WebGLRenderer, _scene: Scene, camera: Camera, geometry: BufferGeometry) {
  const { near, far } = geometry.userData as Ranges, mesh = this as InstancedMesh, projection = camera.projectionMatrix.elements;
  // (a perspective camera's w is its distance, an orthographic one's is 1)
  const away = projection[15] === 1 ? 1 : middle.copy(mesh.boundingSphere!.center).applyMatrix4(mesh.matrixWorld).distanceTo(eye.setFromMatrixPosition(camera.matrixWorld));
  const range = projection[5] * renderer.getSize(size).y / 2 / away < NEAR_POINTS ? far : near;
  geometry.setDrawRange(range.start, range.count);
}
/** A mesh that never moves in its group and is never tapped. */
export function quiet<M extends Mesh>(mesh: M, name = ''): M {
  if (name) mesh.name = name;
  mesh.raycast = () => {};
  holdStill(mesh);
  return mesh;
}
