import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { animalLook, closeUpUniforms } from '@/components/home/three/animal-shading';
import { animalMaterial, paintedSkin, standardizeVertexColors } from '@/components/home/three/marine-colors';
import { attachSwimRig } from '@/components/home/three/swim-rig-driver';
import type { SwimDrive, SwimRigModel } from '@/lib/marine-rigs';
import { restingPose, type Act } from '@/lib/acts';
import { ACTS } from '@/lib/special-moves';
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
  const act: Act | undefined = o.act ? (ACTS as Record<string, Act>)[o.act] : undefined, pose = restingPose();
  // An act's water: the surface half a body length over where it swims, and the bottom half a length under it.
  const long = Math.max(size.z, size.x), over = .5 * long, under = -.5 * long;
  if (act) for (const [y, colour] of [[over, '#dff3f5'], [under - .06 * long, '#d8c79a']] as const) {
    const line = new T.Mesh(new T.PlaneGeometry(9 * long, .012 * long), new T.MeshBasicMaterial({ color: colour, side: T.DoubleSide, transparent: true, opacity: .7 }));
    line.position.set(0, y, 0); line.rotation.y = Math.PI / 2; line.name = 'line'; scene.add(line);
  }
  const rows = Math.ceil(o.frames / o.columns), sheet = document.createElement('canvas'); sheet.width = W * o.columns; sheet.height = H * rows;
  const pen = sheet.getContext('2d')!; pen.font = '15px sans-serif'; pen.fillStyle = '#fff';
  const STEP = 1 / 60; let t = -o.lead;
  const every = o.every || (act ? act.duration / o.frames : .12);
  for (let i = 0; i < o.frames; i++) {
    for (const until = i * every; t < until - 1e-6; t += STEP) {
      act?.pose(Math.max(0, t), pose);
      rig.update(STEP, act ? { ...o.drive, ...pose, sail: pose.sail ?? undefined, gesture: pose, ground: 1 - pose.jet, effort: o.drive.effort * pose.speed + pose.kick, turn: 0, climb: 0 } as SwimDrive : o.drive);
    }
    if (act) {
      body.rotation.set((pose.pitch ?? 0) + pose.tip, pose.course, pose.roll, 'YXZ');
      const y = over * pose.up, low = y + (under - y) * pose.down;
      body.position.set(0, low + pose.rise * long, 0);
      body.position.z = pose.ahead * long;
    }
    renderer.render(scene, camera);
    const x = (i % o.columns) * W, y = Math.floor(i / o.columns) * H;
    pen.drawImage(renderer.domElement, x, y); pen.fillText(`${name}${act ? ` ${o.act}` : ''} ${(i * every).toFixed(2)} s`, x + 8, y + 18);
  }
  return sheet.toDataURL('image/jpeg', .85).split(',')[1];
}
(window as unknown as { strip: typeof strip }).strip = strip;
document.title = 'ready';
