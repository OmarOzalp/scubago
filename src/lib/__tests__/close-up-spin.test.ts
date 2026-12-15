import { expect, test } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

/**
 * The user's turn of the close-up's animal (scene-camera.tsx's turnBy, pivotOffset and closeUpFrame). Run under tsx in a child process, as
 * close-up-frame.test.ts does: three.js can't be loaded under Jest.
 */
const run = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), ['--eval', `
import { Matrix4, Object3D, OrthographicCamera, Vector3 } from 'three';
import { CLOSE_UP_POSE, CLOSE_UP_TURN, closeUpFrame, fit, outlineOf, pivotOffset, turnBy } from '@/components/home/three/scene-camera';
// A long body whose model's origin is far from its middle (a ray's is up its tail): 1 wide, .3 tall, 3 long, from z -.5 to 2.5.
const box = [];
for (const x of [-.5, .5]) for (const y of [-.15, .15]) for (const z of [-.5, 2.5]) box.push(x, y, z);
const turn = { yaw: 0, tilt: 0 };
turnBy(turn, 100, 0); const first = turn.yaw;
for (let i = 0; i < 20; i++) turnBy(turn, 300, 0);
const far = turn.yaw; turnBy(turn, 0, 1e4); const up = turn.tilt; turnBy(turn, 0, -1e5); const down = turn.tilt;
const frame = closeUpFrame(outlineOf(box));
// The canvas as /inspect has it, three.js posing the animal as animated-marine.tsx does.
const W = 390, H = 650, camera = new OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, .1, 60);
fit({ camera, size: { width: W, height: H, top: 0, left: 0 }, invalidate() {} }, true, 1, frame);
camera.updateMatrixWorld(true);
const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), holder = new Object3D(), out = [0, 0, 0], p = new Vector3();
let reach = 0, drift = 0;
const mid = new Vector3(...frame.pivot);
const rest = new Object3D(); rest.position.set(0, CLOSE_UP_POSE.y, 0); rest.rotation.set(.04, CLOSE_UP_POSE.yaw, -.04); rest.scale.setScalar(CLOSE_UP_POSE.scale); rest.updateMatrixWorld(true);
const home = mid.clone().applyMatrix4(rest.matrixWorld);
for (let k = 0; k < 36; k++) for (const t of [-1, 0, 1]) {
  const by = { yaw: k * Math.PI / 18, tilt: t * CLOSE_UP_TURN.tilt };
  pivotOffset(frame.pivot, CLOSE_UP_POSE.scale, .04, CLOSE_UP_POSE.yaw, -.04, by, out);
  holder.position.set(out[0], CLOSE_UP_POSE.y + out[1], out[2]); holder.rotation.set(.04 + by.tilt, CLOSE_UP_POSE.yaw + by.yaw, -.04); holder.scale.setScalar(CLOSE_UP_POSE.scale); holder.updateMatrixWorld(true);
  drift = Math.max(drift, mid.clone().applyMatrix4(holder.matrixWorld).distanceTo(home));
  for (let i = 0; i < box.length; i += 3) { p.set(box[i], box[i + 1], box[i + 2]).applyMatrix4(holder.matrixWorld).applyMatrix4(view); reach = Math.max(reach, Math.abs(p.x), Math.abs(p.y)); }
}
console.log('RESULT ' + JSON.stringify({ first, far, up, down, limit: CLOSE_UP_TURN.tilt, per: CLOSE_UP_TURN.perPoint, pivot: frame.pivot, reach, drift }));
`], { cwd: process.cwd(), encoding: 'utf8', timeout: 120000 });
const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
if (!line) throw new Error(`the probe did not finish:\n${run.stderr}`);
const r = JSON.parse(line.slice(7));

test('a drag turns the close-up about the vertical without limit, and tilts it only so far', () => {
  expect(r.first).toBeCloseTo(100 * r.per, 9);
  expect(r.far).toBeGreaterThan(2 * Math.PI);
  expect([r.up, r.down]).toEqual([r.limit, -r.limit]);
});

test('turned and tilted every way, a long off-centre body keeps the middle of its body where it was, and stays within the view', () => {
  expect(r.pivot).toEqual([0, 0, 1]);
  expect(r.drift).toBeLessThan(1e-9);
  expect(r.reach).toBeLessThanOrEqual(1);
});
