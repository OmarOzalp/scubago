import { BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Material } from 'three';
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
/** A plant's geometry, made once and shared by every island that grows it. */
export function plantGeometry(plants: LandReader, name: string) {
  let geometry = templates.get(name);
  if (!geometry) templates.set(name, geometry = landGeometry(plants.mesh(name)));
  return geometry;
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
  return quiet(mesh);
}
/** A mesh that never moves in its group and is never tapped. */
export function quiet<M extends Mesh>(mesh: M, name = ''): M {
  if (name) mesh.name = name;
  mesh.raycast = () => {};
  holdStill(mesh);
  return mesh;
}
