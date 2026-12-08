import { expect, test } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

/**
 * Home's card's lighter triangles (three/card-lod.ts), the web's, for real: Jest resolves `./card-lod` to the phone's (card-lod.native.ts, which
 * draws every animal in full), so the web module, meshoptimizer's simplifier and the models are run under tsx in a child process, as
 * ambient-life.test.ts runs the fish.
 */
function probe(source: string) {
  const run = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), ['--eval', source], { cwd: process.cwd(), encoding: 'utf8', timeout: 120000 });
  const line = run.stdout.split('\n').find((l) => l.startsWith('RESULT '));
  if (!line) throw new Error(`the probe did not finish:\n${run.stderr}`);
  return JSON.parse(line.slice(7));
}

const HEAD = `
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CARD_LOD, cardLodSettled, forCard, lightenForCard, prepareCardLod } from '@/components/home/three/card-lod.ts';
import { drawsLight, swimmerOf } from '@/components/home/three/animated-marine';
import { EXPLORER_MARKS, HOME_MARKS } from '@/components/home/three/scene-marks';
const parse = (model) => { const b = readFileSync('assets/models/marine/' + model + '.glb'); return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };
const meshes = (root) => { const out = []; root.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
const counts = (root) => meshes(root).map((m) => m.geometry.index.count);
const swimmer = (model, gltf, options) => swimmerOf(model, gltf.scene, { ocean: null, lite: false, inspect: false, light: true, ...options }).instance;
`;

test('each model is made light once, ahead of its animals, and only Home\'s card draws it so: the explorer and the close-up keep every triangle', () => {
  const found = probe(`${HEAD}
(async () => {
  const models = {};
  for (const model of ['orca', 'great-white-shark', 'reef-manta', 'reef-fish']) {
    const gltf = await parse(model);
    const sources = meshes(gltf.scene).map((m) => ({ array: m.geometry.index.array, count: m.geometry.index.count, copy: Array.from(m.geometry.index.array) }));
    // Mounted before its model is made light (it never is in a render): drawn in full.
    const early = counts(swimmer(model, gltf));
    const settledBefore = cardLodSettled(gltf.scene);
    const once = prepareCardLod(gltf.scene);
    const again = prepareCardLod(gltf.scene) === once;
    await once;
    const card = swimmer(model, gltf), explorer = swimmer(model, gltf, { light: false }), closeUp = swimmer(model, gltf, { inspect: true });
    const full = sources.map((s) => s.count), light = counts(card);
    // Every lighter index is whole triangles over the model's own vertices.
    const valid = meshes(card).every((m) => {
      const index = m.geometry.index.array, vertices = m.geometry.attributes.position.count;
      return index.length % 3 === 0 && index.every((i) => i < vertices);
    });
    // The parsed model's own index is left as it was (each animal's geometry is its own copy).
    const untouched = meshes(gltf.scene).every((m, i) => m.geometry.index.array === sources[i].array && m.geometry.index.count === sources[i].count
      && m.geometry.index.array.every((v, j) => v === sources[i].copy[j]));
    // Its own lighter geometry is made again for another animal: never shared, so one let go takes no other's buffer with it.
    const own = meshes(swimmer(model, gltf)).every((m, i) => m.geometry !== meshes(card)[i].geometry);
    models[model] = {
      settledBefore, settled: cardLodSettled(gltf.scene), again, early: early.join() === full.join(), valid, untouched, own,
      lightened: light.filter((n, i) => n < full[i]).length, share: light.reduce((a, b) => a + b, 0) / full.reduce((a, b) => a + b, 0),
      most: Math.max(...light.map((n, i) => (n < full[i] ? n / full[i] : 0))),
      explorer: counts(explorer).join() === full.join(), closeUp: counts(closeUp).join() === full.join(),
    };
  }
  // A model loaded for the card is there once it is light.
  const later = await parse('green-turtle');
  const loaded = await forCard(Promise.resolve(later));
  console.log('RESULT ' + JSON.stringify({
    models, share: CARD_LOD.share, card: drawsLight(HOME_MARKS), explorer: drawsLight(EXPLORER_MARKS),
    forCard: loaded === later && cardLodSettled(later.scene) && counts(swimmer('green-turtle', later))[0] < counts(later.scene)[0],
  }));
})();
`);
  expect(found.share).toBe(.4);
  expect(found.card).toBe(true);
  expect(found.explorer).toBe(false);
  expect(found.forCard).toBe(true);
  for (const [model, row] of Object.entries(found.models) as [string, Record<string, unknown>][]) {
    expect({ model, ...row, share: (row.share as number) <= .5, most: (row.most as number) <= .5, lightened: (row.lightened as number) > 0 }).toEqual({
      model, settledBefore: false, settled: true, again: true, early: true, valid: true, untouched: true, own: true,
      lightened: true, share: true, most: true, explorer: true, closeUp: true,
    });
  }
}, 130000);

test('a mesh the simplifier cannot take, or that draws in parts, is drawn in full, and the scene goes on', () => {
  const found = probe(`${HEAD}
import { Group, Mesh } from 'three';
(async () => {
  // Drawn in parts (groups) or only in part (a draw range): its index is left alone.
  const orca = await parse('orca'), parts = new Group(), range = new Group();
  const grouped = meshes(orca.scene)[0].geometry.clone(), ranged = grouped.clone();
  grouped.addGroup(0, grouped.index.count, 0);
  ranged.setDrawRange(0, ranged.index.count - 3);
  parts.add(new Mesh(grouped, meshes(orca.scene)[0].material));
  range.add(new Mesh(ranged, meshes(orca.scene)[0].material));
  await prepareCardLod(parts);
  await prepareCardLod(range);
  const copy = (root) => { const c = root.clone(true); for (const m of meshes(c)) m.geometry = m.geometry.clone(); return c; };
  const partsLight = lightenForCard(copy(parts), parts), rangeLight = lightenForCard(copy(range), range);
  // The simplifier failing on a model (an assertion, its memory): settled all the same, that animal drawn in full. (card-lod.ts imports it
  // dynamically, so it is reached the same way here: under tsx a static import is another copy of the module)
  const { MeshoptSimplifier } = await import('three/examples/jsm/libs/meshopt_simplifier.module.js');
  const simplify = MeshoptSimplifier.simplifyWithAttributes;
  MeshoptSimplifier.simplifyWithAttributes = () => { throw new Error('out of memory'); };
  const failing = await parse('clownfish');
  let threw = false;
  try { await prepareCardLod(failing.scene); } catch { threw = true; }
  MeshoptSimplifier.simplifyWithAttributes = simplify;
  const full = counts(failing.scene), drawn = counts(swimmer('clownfish', failing));
  console.log('RESULT ' + JSON.stringify({ partsLight, rangeLight, threw, settled: cardLodSettled(failing.scene), full: drawn.join() === full.join() }));
})();
`);
  expect(found).toEqual({ partsLight: false, rangeLight: false, threw: false, settled: true, full: true });
}, 130000);

test('AnimatedMarine itself: light on Home\'s card, every triangle in the explorer and in the close-up', () => {
  const found = probe(`${HEAD}
import { act, createElement } from 'react';
import { create } from 'react-test-renderer';
import { OrthographicCamera } from 'three';
import { context } from '@react-three/fiber';
import { AnimatedMarine } from '@/components/home/three/animated-marine';
import { SceneMarksContext } from '@/components/home/three/scene-marks';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// (react-three-fiber's store, as far as an animal reads it: its camera, and frame callbacks it never runs here)
const state = { camera: new OrthographicCamera(), invalidate: () => {}, internal: { subscribe: () => () => {} } };
const store = Object.assign((select = (s) => s) => select(state), { getState: () => state, setState: () => {}, subscribe: () => () => {} });
(async () => {
  const gltf = await parse('orca');
  await prepareCardLod(gltf.scene);
  const drawn = (marks, inspect) => {
    let root;
    act(() => { root = create(createElement(context.Provider, { value: store }, createElement(SceneMarksContext.Provider, { value: marks },
      createElement(AnimatedMarine, { model: 'orca', gltf, lane: 0, active: false, inspect })))); });
    const n = counts(root.root.findByType('primitive').props.object)[0];
    act(() => root.unmount());
    return n;
  };
  console.log('RESULT ' + JSON.stringify({ full: counts(gltf.scene)[0], card: drawn(HOME_MARKS, false), explorer: drawn(EXPLORER_MARKS, false), closeUp: drawn(HOME_MARKS, true) }));
})();
`);
  expect(found.card).toBeLessThanOrEqual(found.full * .5);
  expect(found.card % 3).toBe(0);
  expect({ explorer: found.explorer, closeUp: found.closeUp }).toEqual({ explorer: found.full, closeUp: found.full });
}, 130000);
