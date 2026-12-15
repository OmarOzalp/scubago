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
type Found = { models: Record<string, { canvases: Record<string, Extent>; spun: Record<string, Extent>; rest: Extent }>; pose: { y: number; scale: number; yaw: number; turn: number }; showreel?: number };

/**
 * For each animal: its frame (frameCloseUp, from its model as loaded), and its body's reach on the screen (-1 to 1 each way, the canvas's
 * edges) on a phone (390 x 650 points: 844 less the caption), a tablet and a desktop, over the close-up's turns (CLOSE_UP_POSE: its yaw, .6
 * either way: side on and past it, and toward the viewer), tilted .15 either way (a climb, a bank) and through its strokes (DRIVES: hard
 * turns with a climb or a dive, its body bent as far as a rig bends it, a burst, a glance); and on the phone at rest (its yaw, untilted, at
 * a plain stroke).
 */
const { models: found, pose, showreel }: Found = probe(`
import { readFileSync } from 'node:fs';
import { AnimationMixer, Matrix4, Object3D, OrthographicCamera, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CLOSE_UP_POSE, CLOSE_UP_TURN, fit, frameCloseUp, pivotOffset } from '@/components/home/three/scene-camera';
import { attachSwimRig } from '@/components/home/three/swim-rig-driver';
import { MARINE_ART } from '@/lib/marine-art';
import * as rigs from '@/lib/marine-rigs';
const CANVASES = [[390, 650], [768, 700], [1280, 600]];
// (a cruise first, then hard turns, a turn bent as far as a rig bends a body each way, a burst, and a glance each way with the head alone:
// swim-with-intent's showreel kicks and glances, and turns a moray or a cuttlefish that hard; a rig that knows nothing of a kick or a
// glance reads the rest of the drive)
const DRIVES = [{ effort: 1, turn: 0, curvature: 0, climb: 0 }, { effort: 1.6, turn: .25, curvature: .8, climb: .5 }, { effort: 1.6, turn: -.25, curvature: -.8, climb: -.5 },
  { effort: 1, turn: .3, curvature: 1.5, climb: 0 }, { effort: 1, turn: -.3, curvature: -1.5, climb: 0 }, { effort: 1.6, turn: 0, curvature: 0, climb: 0, thrust: 1.6 },
  { effort: 1, turn: 0, curvature: 0, climb: 0, look: .6 }, { effort: 1, turn: 0, curvature: 0, climb: 0, look: -.6 }];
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
    const reach = (W, H, yaws, tilts, only, user = [[0, 0]]) => {
      const camera = new OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, .1, 60);
      camera.position.set(0, 3.8, 9);
      fit({ camera, size: { width: W, height: H, top: 0, left: 0 }, invalidate: () => {} }, true, 1, frame);
      camera.updateMatrixWorld(true);
      const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), holder = new Object3D(), m = new Matrix4();
      const e = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      const spot = [0, 0, 0];
      for (const yaw of yaws) for (const [a, c] of tilts) for (const [turn, tilt] of user) {
        // (as animated-marine.tsx's close-up poses it: a touch nose-up and rolled, more as it climbs and banks; then turned by the user about the middle of its body)
        pivotOffset(frame.pivot, CLOSE_UP_POSE.scale, .04 + a, yaw, -.04 + c, { yaw: turn, tilt }, spot);
        holder.position.set(spot[0], CLOSE_UP_POSE.y + spot[1], spot[2]); holder.rotation.set(.04 + a + tilt, yaw + turn, -.04 + c); holder.scale.setScalar(CLOSE_UP_POSE.scale);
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
    // (the user's turn: all the way round in 30 degree steps, tilted either way as far as it goes, over the cruise, at the showreel's two ends and its middle)
    const user = []; for (let k = 0; k < 12; k++) for (const t of [-1, 0, 1]) user.push([k * Math.PI / 6, t * CLOSE_UP_TURN.tilt]);
    const spun = {};
    for (const [W, H] of [CANVASES[0], CANVASES[2]]) spun[W + 'x' + H] = reach(W, H, [-.6, 0, .6].map((t) => CLOSE_UP_POSE.yaw + t), TILTS.slice(0, 2), poses.slice(0, 6).filter((_, i) => i % 2 === 0), user);
    out[model] = { canvases, spun, rest: reach(390, 650, [CLOSE_UP_POSE.yaw], [[0, 0]], poses.slice(0, 6)) };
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

test('every animal stays whole on the screen however the user turns it, all the way round and tilted either way, on a phone and a desktop', () => {
  const past: string[] = [];
  for (const [model, { spun }] of Object.entries(found)) {
    for (const [canvas, e] of Object.entries(spun)) {
      if (Math.max(-e.x0, e.x1, -e.y0, e.y1) > 1) past.push(`${model} on ${canvas}: x ${e.x0.toFixed(2)} to ${e.x1.toFixed(2)}, y ${e.y0.toFixed(2)} to ${e.y1.toFixed(2)}`);
    }
  }
  expect(past).toEqual([]);
});

test('at rest the close-up shows its animal in the middle of a phone, large: a great white across most of its width', () => {
  for (const [model, { rest }] of Object.entries(found)) {
    // In the middle (wave 3's close-up looked at the model's origin: a shark sat a tenth of the width right of the middle).
    expect([model, Math.abs(rest.x0 + rest.x1) / 2 < .1]).toEqual([model, true]);
    // Large: whatever its shape, half the width or more, as it lies side on and a little toward the viewer (the frame holds it turned any way
    // the user likes: a manta, wider than long, is the smallest).
    expect([model, (rest.x1 - rest.x0) / 2 > .5]).toEqual([model, true]);
  }
  const shark = found['great-white-shark'].rest;
  expect((shark.x1 - shark.x0) / 2).toBeGreaterThanOrEqual(.72);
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

test("the stage's one draw finds the sand where the camera sees the floor, and its water runs from the sunlit palette to the deep", () => {
  // close-up-stage.tsx: the water and the sand are one pass over the whole view, each pixel finding the floor's plane through an affine map
  // of the view (floorOfView) rather than a disc drawn in the world; the backdrop's colours are worked out once per vertex, on the screen.
  const stage = probe(`
import { Color, OrthographicCamera, Vector3 } from 'three';
import { fit } from '@/components/home/three/scene-camera';
import { backdropColour, CLOSE_UP_FLOOR, floorOfView } from '@/components/home/three/close-up-stage';
import { CLOSE_UP } from '@/components/home/three/animal-shading';
const camera = new OrthographicCamera(-195, 195, 325, -325, .1, 60);
camera.position.set(0, 3.8, 9);
fit({ camera, size: { width: 390, height: 650 }, invalidate() {} }, true, 1, { across: 5.3, tall: 4, at: [.45, .55, -.14], middle: [0, -.1], half: [.25, .5] });
camera.updateMatrixWorld(true);
const x = new Vector3(), z = new Vector3();
floorOfView(camera, x, z);
let worst = 0;
for (const [fx, fz] of [[0, 0], [1, -.5], [-1.5, 1], [2, 2], [-2.4, -1.8]]) {
  const p = new Vector3(fx, CLOSE_UP_FLOOR.y, fz).project(camera);
  worst = Math.max(worst, Math.hypot(x.x * p.x + x.y * p.y + x.z - fx, z.x * p.x + z.y * p.y + z.z - fz));
}
// (its components are the screen's already: read as they are, not through three's colour management)
const hex = (vx, vy) => { const c = backdropColour(vx, vy, new Color()); return '#' + [c.r, c.g, c.b].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); };
const luma = (vx, vy) => { const c = backdropColour(vx, vy, new Color()); return .2126 * c.r + .7152 * c.g + .0722 * c.b; };
console.log('RESULT ' + JSON.stringify({ worst, foot: hex(0, -1), topLeft: hex(-1, 1), palette: [CLOSE_UP.deep, CLOSE_UP.sunlit].map((c) => c.toLowerCase()),
  rising: [luma(0, -1), luma(0, -.5), luma(0, 0), luma(0, .5), luma(0, 1)], left: luma(-1, .9) - luma(1, .9) }));
`);
  expect(stage.worst).toBeLessThan(1e-6);
  // Deep blue at the foot of the view, sunlit at the top (brightest toward the key light, to the left), lighter all the way up.
  expect([stage.foot, stage.topLeft]).toEqual(stage.palette);
  for (let i = 1; i < stage.rising.length; i++) expect(stage.rising[i]).toBeGreaterThan(stage.rising[i - 1]);
  expect(stage.left).toBeGreaterThan(0);
});
