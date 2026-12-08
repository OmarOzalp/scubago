import { beforeEach, expect, jest, test } from '@jest/globals';
import React, { act } from 'react';
import { create } from 'react-test-renderer';
import { TunaSchoolMesh } from '../three/tuna-school-mesh';

// Three 0.186's ESM entry is outside this Expo Jest transform: stand-ins that count what the school's mesh would upload.
jest.mock('three', () => {
  class Settable { set() { return this; } setFromEuler() { return this; } compose() { return this; } }
  class InstancedBufferAttribute {
    constructor() { this.writes = 0; this.uploads = 0; }
    setUsage() { return this; }
    setXYZW() { this.writes++; }
    set needsUpdate(value) { if (value) this.uploads++; }
  }
  class InstancedMesh {
    constructor() {
      this.matrices = 0;
      this.instanceMatrix = new InstancedBufferAttribute();
    }
    setMatrixAt() { this.matrices++; }
    dispose() {}
  }
  return { DynamicDrawUsage: 35048, Euler: Settable, Matrix4: Settable, Quaternion: Settable, Vector3: Settable, InstancedBufferAttribute, InstancedMesh };
});
jest.mock('../three/tuna-geometry', () => ({ createTunaGeometry: () => ({ setAttribute() {}, dispose() {} }) }));
jest.mock('../three/school-material', () => ({ createSchoolMaterial: () => ({ dispose() {} }) }));
jest.mock('../three/ocean-mesh', () => ({ createOceanUniforms: () => ({}) }));
// (the tap target's mesh counts how often it is laid out for a camera)
jest.mock('../three/school-hit-area', () => ({ createSchoolHitArea: () => { const mesh = { laid: 0 }; return { mesh, update() { mesh.laid++; }, dispose() {} }; } }));
jest.mock('../three/tap-target', () => ({ TAP_SLOP: 8 }));
let frames;
jest.mock('@react-three/fiber', () => ({ useFrame: (callback) => { global.__frames.push(callback); } }));

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  frames = [];
  global.__frames = frames;
});

const SIZE = 28;
const school = () => {
  const array = () => new Float32Array(SIZE);
  return { size: SIZE, sizes: new Float32Array(SIZE).fill(1), hitArea: { x: 0, y: 0, z: 0, halfWidth: 1, halfLength: 1 },
    pose: { x: array(), y: array(), z: array(), heading: array(), pitch: array(), roll: array(), phase: array(), amp: array(), bend: array() } };
};

test('while its island is out of view the school recomposes and uploads nothing; the frame it is back brings it up to date', async () => {
  const inView = { current: true };
  let root;
  await act(async () => { root = create(<TunaSchoolMesh school={school()} inView={inView} />); });
  const mesh = root.root.findByType('primitive').props.object;
  const draw = () => frames.forEach((frame) => frame({ camera: {} }));
  draw();
  expect(mesh.matrices).toBe(SIZE);
  expect(mesh.instanceMatrix.uploads).toBe(1);
  inView.current = false;
  for (let i = 0; i < 30; i++) draw();
  expect(mesh.matrices).toBe(SIZE);
  expect(mesh.instanceMatrix.uploads).toBe(1);
  inView.current = true;
  draw();
  expect(mesh.matrices).toBe(2 * SIZE);
  expect(mesh.instanceMatrix.uploads).toBe(2);
  await act(async () => root.unmount());
});

test('the school’s tap target is not laid out for a camera while its island is out of view', async () => {
  const inView = { current: false };
  let root;
  await act(async () => { root = create(<TunaSchoolMesh school={school()} inView={inView} onPress={() => {}} />); });
  const [mesh, hit] = root.root.findAllByType('primitive').map((node) => node.props.object);
  const draw = () => frames.forEach((frame) => frame({ camera: {} }));
  draw(); draw();
  expect([mesh.matrices, hit.laid]).toEqual([0, 0]);
  inView.current = true;
  draw();
  expect([mesh.matrices, hit.laid]).toEqual([SIZE, 1]);
  await act(async () => root.unmount());
});

test('with no view to follow (Home’s card, the tests) it updates every frame, as before', async () => {
  let root;
  await act(async () => { root = create(<TunaSchoolMesh school={school()} />); });
  const mesh = root.root.findByType('primitive').props.object;
  for (let i = 0; i < 3; i++) frames.forEach((frame) => frame({ camera: {} }));
  expect(mesh.instanceMatrix.uploads).toBe(3);
  await act(async () => root.unmount());
});
