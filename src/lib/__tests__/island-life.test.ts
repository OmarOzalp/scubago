import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from '@jest/globals';

// (three.js's ESM entry is outside the Expo Jest transform: built in a process of its own, as ambient-life.test.ts does)
const probe = `
import { act, createElement } from 'react';
import { create } from 'react-test-renderer';
import { FLIGHT, FLOCKS, Seabirds } from '@/components/home/three/seabirds';
import { NIGHT_LIGHTS, NightLights } from '@/components/home/three/night-lights';
import { OceanContext } from '@/components/home/three/ocean-context';
import { createOceanUniforms } from '@/components/home/three/ocean-mesh';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const result = {};
for (const shape of Object.keys(FLOCKS)) {
  const ocean = createOceanUniforms();
  let root;
  act(() => { root = create(createElement(OceanContext.Provider, { value: ocean }, createElement(Seabirds, { shape }), createElement(NightLights, { shape }))); });
  const [birds, lights] = root.root.findAllByType('primitive').map((n) => n.props.object);
  const flight = birds.geometry.getAttribute('aFlight'), ring = birds.geometry.getAttribute('aRing'), n = birds.geometry.instanceCount;
  const each = Array.from({ length: n }, (_, i) => ({ shadow: flight.getW(i), high: ring.getW(i), wide: ring.getZ(i) }));
  result[shape] = {
    birds: { n, triangles: birds.geometry.index.count / 3, shadowsFirst: each.every((b, i) => b.shadow === (i < n / 2 ? 1 : 0)), paired: each.slice(0, n / 2).every((b, i) => b.high === each[i + n / 2].high && b.wide === each[i + n / 2].wide),
      high: each.every((b) => b.high >= FLIGHT.height[0] && b.high <= FLIGHT.height[1]), finite: Array.from(ring.array).concat(Array.from(flight.array), Array.from(birds.geometry.getAttribute('position').array)).every(Number.isFinite) },
    lights: { corners: lights.geometry.getAttribute('position').count, wanted: NIGHT_LIGHTS[shape].glows.length * 6 + (NIGHT_LIGHTS[shape].beam ? 6 : 0), beam: !!NIGHT_LIGHTS[shape].beam,
      finite: ['position', 'aCorner', 'aLook', 'aColor'].every((name) => Array.from(lights.geometry.getAttribute(name).array).every(Number.isFinite)) },
    both: [birds, lights].map((mesh) => ({ clock: mesh.material.uniforms.uOceanTime === ocean.uOceanTime, light: mesh.material.uniforms.uOceanLight === ocean.uOceanLight, picture: mesh.userData.hideInPicture, taps: mesh.raycast() === undefined, writes: mesh.material.depthWrite })),
  };
  let freed = 0;
  for (const mesh of [birds, lights]) { mesh.geometry.addEventListener('dispose', () => freed++); mesh.material.addEventListener('dispose', () => freed++); }
  act(() => root.unmount());
  result[shape].freed = freed;
}
console.log('RESULT ' + JSON.stringify(result));
`;

test('every island has its seabirds, each with its shadow, and its lights for the night: one draw each, on the island\'s own water clock, never tapped, left out of the kept picture', () => {
  const run = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), ['--eval', probe], { cwd: process.cwd(), encoding: 'utf8', timeout: 120000 });
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  if (!line) throw new Error(`the birds and lights could not be built:\n${run.stderr}`);
  const result = JSON.parse(line.slice(7)) as Record<string, { birds: Record<string, unknown> & { n: number; triangles: number }; lights: Record<string, unknown> & { corners: number; wanted: number; beam: boolean }; both: Record<string, unknown>[]; freed: number }>;
  expect(Object.keys(result).sort()).toEqual(['kelp', 'mangrove', 'reef', 'volcanic', 'wreck']);
  for (const [shape, { birds, lights, both, freed }] of Object.entries(result)) {
    expect(birds).toMatchObject({ shadowsFirst: true, paired: true, high: true, finite: true });
    expect(birds.n).toBeGreaterThanOrEqual(8);
    expect(birds.n).toBeLessThanOrEqual(14);
    expect(birds.triangles).toBeLessThanOrEqual(20);
    expect(lights).toMatchObject({ finite: true, corners: lights.wanted, beam: shape === 'wreck' });
    for (const mesh of both) expect(mesh).toEqual({ clock: true, light: true, picture: true, taps: true, writes: false });
    expect(freed).toBe(4);
  }
}, 130000);
