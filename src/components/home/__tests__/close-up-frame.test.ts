import { expect, test } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The close-up's framing (/inspect: scene-camera.tsx's frameCloseUp and fit), for real: every animal's model, driven by its own swim rig
 * (the three family models by their swim clips), every vertex as the camera shows it. Run under tsx in a child process, as
 * card-lod.test.ts runs the models: three.js and the models can't be loaded under Jest.
 */
function probe(source: string) {
  const run = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), ['--eval', source], { cwd: process.cwd(), encoding: 'utf8', timeout: 240000 });
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  if (!line) throw new Error(`the probe did not finish:\n${run.stderr}`);
  return JSON.parse(line.slice(7));
}

type Extent = { x0: number; x1: number; y0: number; y1: number };
type Found = { models: Record<string, { canvases: Record<string, Extent>; rest: Extent }>; pose: { y: number; scale: number; yaw: number; turn: number }; showreel?: number };

/**
 * For each animal: its frame (frameCloseUp, from its model as loaded), and its body's reach on the screen (-1 to 1 each way, the canvas's
 * edges) on a phone (390 x 650 points: 844 less the caption), a tablet and a desktop, over the close-up's turns (CLOSE_UP_POSE: its yaw, .6
 * either way: side on and past it, and toward the viewer), tilted .15 either way (a climb, a bank) and through its strokes, a hard turn each
 * way with a climb or a dive, and a burst; and on the phone at rest (its yaw, untilted, at a plain stroke).
 */
const { models: found, pose, showreel }: Found = probe(`
import { readFileSync } from 'node:fs';
import { AnimationMixer, Matrix4, Object3D, OrthographicCamera, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CLOSE_UP_POSE, fit, frameCloseUp } from '@/components/home/three/scene-camera';
import { attachSwimRig } from '@/components/home/three/swim-rig-driver';
import { MARINE_ART } from '@/lib/marine-art';
import * as rigs from '@/lib/marine-rigs';
const CANVASES = [[390, 650], [768, 700], [1280, 600]];
const DRIVES = [{ effort: 1, turn: 0, curvature: 0, climb: 0 }, { effort: 1.6, turn: .25, curvature: .8, climb: .5 }, { effort: 1.6, turn: -.25, curvature: -.8, climb: -.5 }];
const YAWS = [-.6, -.52, -.35, -.2, 0, .2, .4, .6].map((t) => CLOSE_UP_POSE.yaw + t);
const TILTS = [[0, 0], [.15, .15], [-.15, -.15], [.15, -.15], [-.15, .15]];
(async () => {
  const out = {};
  for (const model of Object.keys(MARINE_ART)) {
    const bytes = readFileSync('assets/models/marine/' + model + '.glb');
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const frame = frameCloseUp(model, gltf.scene);
    const body = clone(gltf.scene), skins = [];
    body.traverse((o) => { if (o instanceof SkinnedMesh) skins.push(o); });
    let rig;
    try { rig = attachSwimRig(body, model, 0); if (!rig.complete) rig = undefined; } catch { rig = undefined; }
    const clip = gltf.animations.find((a) => a.name === 'Swim'), mixer = rig ? undefined : new AnimationMixer(body);
    if (mixer) mixer.clipAction(clip).play();
    // Its vertices, in its own model's units, at each moment sampled.
    const poses = [], at = new Vector3();
    for (const drive of DRIVES) for (let s = 0; s < 6; s++) {
      if (rig) for (let k = 0; k < 10; k++) rig.update(1 / 30, drive); else mixer.setTime(clip.duration * s / 6);
      body.updateMatrixWorld(true);
      const points = [];
      for (const skin of skins) for (let i = 0; i < skin.geometry.attributes.position.count; i++) { skin.getVertexPosition(i, at).applyMatrix4(skin.matrixWorld); points.push(at.x, at.y, at.z); }
      poses.push(points);
    }
    const reach = (W, H, yaws, tilts, only) => {
      const camera = new OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, .1, 60);
      camera.position.set(0, 3.8, 9);
      fit({ camera, size: { width: W, height: H, top: 0, left: 0 }, invalidate: () => {} }, true, 1, frame);
      camera.updateMatrixWorld(true);
      const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), holder = new Object3D(), m = new Matrix4();
      const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      for (const yaw of yaws) for (const [a, c] of tilts) {
        // (as animated-marine.tsx's close-up poses it: a touch nose-up and rolled, more as it climbs and banks)
        holder.position.set(0, CLOSE_UP_POSE.y, 0); holder.rotation.set(.04 + a, yaw, -.04 + c); holder.scale.setScalar(CLOSE_UP_POSE.scale);
        holder.updateMatrixWorld(true);
        const q = m.multiplyMatrices(view, holder.matrixWorld).elements;
        for (const points of only ?? poses) for (let i = 0; i < points.length; i += 3) {
          const x = q[0] * points[i] + q[4] * points[i + 1] + q[8] * points[i + 2] + q[12], y = q[1] * points[i] + q[5] * points[i + 1] + q[9] * points[i + 2] + q[13];
          e.x0 = Math.min(e.x0, x); e.x1 = Math.max(e.x1, x); e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y);
        }
      }
      return e;
    };
    const canvases = {};
    for (const [W, H] of CANVASES) canvases[W + 'x' + H] = reach(W, H, YAWS, TILTS);
    out[model] = { canvases, rest: reach(390, 650, [CLOSE_UP_POSE.yaw], [[0, 0]], poses.slice(0, 6)) };
  }
  console.log('RESULT ' + JSON.stringify({ models: out, pose: CLOSE_UP_POSE, showreel: rigs.SHOWREEL_YAW }));
})();
`);

test('every animal stays whole on the screen as it turns, strokes, climbs and banks in the close-up, on a phone, a tablet and a desktop', () => {
  const past: string[] = [];
  for (const [model, { canvases }] of Object.entries(found)) {
    for (const [canvas, e] of Object.entries(canvases)) {
      if (Math.max(-e.x0, e.x1, -e.y0, e.y1) > 1) past.push(`${model} on ${canvas}: x ${e.x0.toFixed(2)} to ${e.x1.toFixed(2)}, y ${e.y0.toFixed(2)} to ${e.y1.toFixed(2)}`);
    }
  }
  expect(past).toEqual([]);
  expect(Object.keys(found).length).toBeGreaterThanOrEqual(57);
});

test('at rest the close-up shows its animal in the middle of a phone, large: a great white across most of its width', () => {
  for (const [model, { rest }] of Object.entries(found)) {
    // In the middle (wave 3's close-up looked at the model's origin: a shark sat a tenth of the width right of the middle).
    expect([model, Math.abs(rest.x0 + rest.x1) / 2 < .1]).toEqual([model, true]);
    // Large: whatever its shape, more than half the width, as it lies side on and a little toward the viewer.
    expect([model, (rest.x1 - rest.x0) / 2 > .55]).toEqual([model, true]);
  }
  const shark = found['great-white-shark'].rest;
  expect((shark.x1 - shark.x0) / 2).toBeGreaterThanOrEqual(.75);
});

test("the close-up's framing turns its animal as animated-marine.tsx does, and through at least the showreel's turns", () => {
  // (scene-camera.tsx's CLOSE_UP_POSE stands for what the close-up does to its animal: its place, scale and yaw are animated-marine.tsx's)
  const source = readFileSync(join(process.cwd(), 'src/components/home/three/animated-marine.tsx'), 'utf8');
  expect(source).toContain(`scale={inspect ? ${pose.scale} :`);
  expect(source).toContain(`${pose.yaw}`);
  expect(source).toContain(`position={inspect ? [0, ${String(pose.y).replace(/^0/, '')}, 0]`);
  // A rig's showreel turning its close-up further than the framing allows for would carry it off the screen.
  expect(showreel ?? 0).toBeLessThanOrEqual(pose.turn);
});
