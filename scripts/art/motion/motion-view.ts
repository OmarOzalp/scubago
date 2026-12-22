import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { animalLook, closeUpUniforms } from '@/components/home/three/animal-shading';
import { animalMaterial, paintedSkin, standardizeVertexColors } from '@/components/home/three/marine-colors';
import { attachSwimRig } from '@/components/home/three/swim-rig-driver';
import type { SwimDrive, SwimRigModel } from '@/lib/marine-rigs';
import { ACTS, type Act, type ActPose } from '@/lib/special-moves';
import type { MarineModel } from '@/lib/swimming';

/** A strip of an animal's motion, frame by frame: its stroke, or one of its special moves (scripts/art/motion-strip.mjs drives it). */
export type StripOptions = {
  /** Pictures, and the seconds from one to the next; seconds of swimming before the first. */ frames: number; every: number; lead: number;
  /** How far above its side it is seen from, and how far round toward its head (degrees). */ rise: number; turn: number;
  width: number; columns: number; drive: SwimDrive; act?: string; zoom: number;
};
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);

async function strip(name: string, o: StripOptions) {
  const W = o.width, H = Math.round(W * .66);
  renderer.setSize(W, H, false);
  const gltf = await new GLTFLoader().loadAsync(`/models/${name}.glb`);
  standardizeVertexColors(gltf.scene);
  const meshes: T.Mesh[] = [];
  gltf.scene.traverse((m) => { if ((m as T.Mesh).isMesh) meshes.push(m as T.Mesh); });
  for (const m of meshes) {
    const plain = m.material as T.MeshStandardMaterial, info = plain.userData.skin;
    const skin = info ? paintedSkin(new Uint8Array(await gltf.parser.getDependency('bufferView', info.bufferView)), info) : undefined;
    m.material = animalMaterial(plain, animalLook(name as MarineModel), skin); m.frustumCulled = false;
  }
  const size = new T.Box3().setFromObject(gltf.scene).getSize(new T.Vector3());
  const rig = attachSwimRig(gltf.scene, name as SwimRigModel), body = new T.Group(), scene = new T.Scene();
  body.add(gltf.scene); scene.add(body, new T.HemisphereLight('#FFFDF4', '#6f8f9c', 1.75));
  scene.background = new T.Color('#3f93a8');
  const sun = new T.DirectionalLight('#FFF6E6', 1.75); scene.add(sun, sun.target);
  const up = T.MathUtils.degToRad(o.rise), round = T.MathUtils.degToRad(o.turn), reach = Math.max(size.x, size.y, size.z) * .62 / o.zoom, camera = new T.OrthographicCamera(-reach, reach, reach * H / W, -reach * H / W, .01, 60);
  camera.position.set(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round)).multiplyScalar(20); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  sun.position.copy(new T.Vector3(-.55, .75, .75).transformDirection(camera.matrixWorld));
  closeUpUniforms().uStageKey.value.set(-.5, .6, .62).normalize();
  const act: Act | undefined = o.act ? (ACTS as Record<string, Act>)[o.act] : undefined, pose = { lift: 0, pitch: null, roll: 0, speed: 1, arch: 0, pec: 0, lobtail: 0, whip: 0, feed: 0 } as ActPose;
  const rows = Math.ceil(o.frames / o.columns), sheet = document.createElement('canvas'); sheet.width = W * o.columns; sheet.height = H * rows;
  const pen = sheet.getContext('2d')!; pen.font = '15px sans-serif'; pen.fillStyle = '#fff';
  const STEP = 1 / 60; let t = -o.lead;
  for (let i = 0; i < o.frames; i++) {
    for (const until = i * o.every; t < until - 1e-6; t += STEP) {
      act?.pose(Math.max(0, t), pose);
      rig.update(STEP, act ? { ...o.drive, ...pose, effort: o.drive.effort * pose.speed } as SwimDrive : o.drive);
    }
    body.rotation.set(act ? pose.pitch ?? 0 : 0, act ? (pose as { yaw?: number }).yaw ?? 0 : 0, act ? pose.roll : 0, 'YXZ'); body.position.y = act ? pose.lift / 2 : 0;
    renderer.render(scene, camera);
    const x = (i % o.columns) * W, y = Math.floor(i / o.columns) * H;
    pen.drawImage(renderer.domElement, x, y); pen.fillText(`${name}${act ? ` ${o.act}` : ''} ${(i * o.every).toFixed(2)} s`, x + 8, y + 18);
  }
  return sheet.toDataURL('image/jpeg', .85).split(',')[1];
}
(window as unknown as { strip: typeof strip }).strip = strip;
document.title = 'ready';
