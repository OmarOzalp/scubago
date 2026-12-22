/**
 * Exercise the actual shipped GLBs and Three.js animation system without a GPU. Run with `npm run verify:marine`
 * (tsx resolves the app's path aliases). Also checks that every body stays inside the hull the swimming keeps
 * above the seabed (src/lib/marine-bodies.ts).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AnimationMixer, Box3, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createSwimRig, KICK_MOST, RIG_EULER_ORDER } from '../src/lib/marine-rigs.ts';
import { hullOf } from '../src/lib/marine-bodies.ts';
import { MOVEMENT } from '../src/lib/marine-motion.ts';
import { MARINE_SIZE } from '../src/components/home/three/tap-target.ts';

const SPECIES = ['whale-shark', 'tiger-shark', 'great-white-shark', 'scalloped-hammerhead', 'reef-manta', 'mola-mola', 'green-turtle', 'bottlenose-dolphin',
  'day-octopus', 'giant-cuttlefish', 'giant-moray',
  'giant-pacific-octopus', 'blue-ringed-octopus', 'mimic-octopus', 'coconut-octopus', 'broadclub-cuttlefish', 'flamboyant-cuttlefish', 'bigfin-reef-squid', 'bobtail-squid', 'chambered-nautilus',
  'great-barracuda', 'sailfish', 'california-sea-lion', 'spotted-eagle-ray', 'golden-jellyfish', 'clownfish',
  'humpback-whale', 'sperm-whale', 'oceanic-whitetip', 'leatherback-turtle', 'oceanic-manta',
  'harbor-seal', 'sea-otter', 'garibaldi', 'leafy-seadragon', 'orca',
  'marine-iguana', 'galapagos-shark', 'thresher-shark', 'giant-trevally', 'king-angelfish',
  'dugong', 'sawfish', 'lemon-shark', 'southern-stingray', 'tarpon',
  'grey-reef-shark', 'blacktip-reef-shark', 'whitetip-reef-shark', 'hawksbill-turtle', 'napoleon-wrasse', 'bumphead-parrotfish',
  'sand-tiger-shark', 'loggerhead-turtle', 'goliath-grouper', 'lionfish',
  'bull-shark', 'bull-ray', 'cownose-ray',
  'nurse-shark', 'zebra-shark', 'tasselled-wobbegong', 'blue-shark', 'common-minke-whale', 'short-finned-pilot-whale', 'west-indian-manatee', 'common-dolphin', 'basking-shark', 'spinner-dolphin', 'great-hammerhead', 'shortfin-mako', 'silvertip-shark', 'olive-ridley-turtle', 'weedy-seadragon', 'giant-sea-bass', 'bat-ray', 'silky-shark', 'angelshark', 'queen-angelfish', 'emperor-angelfish', 'moorish-idol', 'french-angelfish', 'blue-tang', 'bluespotted-ribbontail-ray', 'yellow-boxfish', 'clown-triggerfish', 'porcupinefish', 'stoplight-parrotfish', 'oriental-sweetlips', 'star-puffer', 'queen-triggerfish', 'masked-butterflyfish', 'sea-goldie', 'yellowhead-jawfish', 'mandarinfish', 'stonefish', 'leaf-scorpionfish', 'giant-frogfish', 'crocodilefish', 'flying-gurnard', 'munks-devil-ray', 'marbled-ray', 'giant-guitarfish', 'marbled-electric-ray', 'lingcod', 'pygmy-sweeper', 'longnose-hawkfish', 'trumpetfish', 'titan-triggerfish', 'picasso-triggerfish', 'raccoon-butterflyfish', 'bluestreak-cleaner-wrasse',
  'yellowfin-tuna', 'dogtooth-tuna', 'ribbon-eel', 'garden-eel', 'common-seahorse',
  'epaulette-shark', 'brownbanded-bamboo-shark', 'bowmouth-guitarfish', 'giant-grouper', 'potato-cod', 'chevron-barracuda', 'circular-batfish', 'green-moray', 'wolf-eel', 'banded-sea-krait'];
/**
 * Budgets per model: 5,000 triangles and 220 KB unless a species has its own (the newest six, which are drawn in more
 * detail: add a species here with its own limits and a reason).
 */
const BUDGETS = {
  'nurse-shark': { triangles: 8000, bytes: 340000 }, 'zebra-shark': { triangles: 8000, bytes: 340000 }, 'tasselled-wobbegong': { triangles: 8000, bytes: 340000 }, 'blue-shark': { triangles: 8000, bytes: 340000 }, 'common-minke-whale': { triangles: 8000, bytes: 340000 }, 'short-finned-pilot-whale': { triangles: 8000, bytes: 340000 }, 'west-indian-manatee': { triangles: 8000, bytes: 340000 }, 'common-dolphin': { triangles: 8000, bytes: 340000 }, 'basking-shark': { triangles: 8000, bytes: 340000 }, 'spinner-dolphin': { triangles: 8000, bytes: 340000 }, 'great-hammerhead': { triangles: 8000, bytes: 340000 }, 'shortfin-mako': { triangles: 8000, bytes: 340000 }, 'silvertip-shark': { triangles: 8000, bytes: 340000 }, 'olive-ridley-turtle': { triangles: 8000, bytes: 340000 }, 'weedy-seadragon': { triangles: 8000, bytes: 340000 }, 'giant-sea-bass': { triangles: 8000, bytes: 340000 }, 'bat-ray': { triangles: 8000, bytes: 340000 }, 'silky-shark': { triangles: 8000, bytes: 340000 }, 'angelshark': { triangles: 8000, bytes: 340000 }, 'queen-angelfish': { triangles: 8000, bytes: 340000 }, 'emperor-angelfish': { triangles: 8000, bytes: 340000 }, 'moorish-idol': { triangles: 8000, bytes: 340000 }, 'french-angelfish': { triangles: 8000, bytes: 340000 }, 'blue-tang': { triangles: 8000, bytes: 340000 }, 'bluespotted-ribbontail-ray': { triangles: 8000, bytes: 340000 }, 'yellow-boxfish': { triangles: 8000, bytes: 340000 }, 'clown-triggerfish': { triangles: 8000, bytes: 340000 }, 'porcupinefish': { triangles: 8000, bytes: 340000 }, 'stoplight-parrotfish': { triangles: 8000, bytes: 340000 }, 'oriental-sweetlips': { triangles: 8000, bytes: 340000 }, 'star-puffer': { triangles: 8000, bytes: 340000 }, 'queen-triggerfish': { triangles: 8000, bytes: 340000 }, 'masked-butterflyfish': { triangles: 8000, bytes: 340000 }, 'sea-goldie': { triangles: 8000, bytes: 340000 }, 'yellowhead-jawfish': { triangles: 8000, bytes: 340000 }, 'mandarinfish': { triangles: 8000, bytes: 340000 }, 'stonefish': { triangles: 8000, bytes: 340000 }, 'leaf-scorpionfish': { triangles: 8000, bytes: 340000 }, 'giant-frogfish': { triangles: 8000, bytes: 340000 }, 'crocodilefish': { triangles: 8000, bytes: 340000 }, 'flying-gurnard': { triangles: 8000, bytes: 340000 }, 'munks-devil-ray': { triangles: 8000, bytes: 340000 }, 'marbled-ray': { triangles: 8000, bytes: 340000 }, 'giant-guitarfish': { triangles: 8000, bytes: 340000 }, 'marbled-electric-ray': { triangles: 8000, bytes: 340000 }, 'lingcod': { triangles: 8000, bytes: 340000 }, 'pygmy-sweeper': { triangles: 8000, bytes: 340000 }, 'longnose-hawkfish': { triangles: 8000, bytes: 340000 }, 'trumpetfish': { triangles: 8000, bytes: 340000 }, 'titan-triggerfish': { triangles: 8000, bytes: 340000 }, 'picasso-triggerfish': { triangles: 8000, bytes: 340000 }, 'raccoon-butterflyfish': { triangles: 8000, bytes: 340000 }, 'bluestreak-cleaner-wrasse': { triangles: 8000, bytes: 340000 },
  'bull-shark': { triangles: 8000, bytes: 340000 }, 'bull-ray': { triangles: 8000, bytes: 340000 }, 'cownose-ray': { triangles: 8000, bytes: 340000 },
};
const budgetOf = (name) => BUDGETS[name] ?? { triangles: 5000, bytes: 220000 };
const OCTOPUS = [{ effort: 1, turn: 0, curvature: 0, climb: 0, ground: 1 }, { effort: 1.5, turn: 0, curvature: 0, climb: 0, jet: 1, ground: 0 }, 'arms bundle for a jet'];
/**
 * Animals with a pose of their own to check beyond swimming and turning: the reef's (resting,
 * jetting), the barracuda hanging still, the sailfish's sail, the clownfish rowing in place.
 */
const POSES = {
  'day-octopus': OCTOPUS,
  'giant-cuttlefish': [{ effort: .25, turn: 0, curvature: 0, climb: 0 }, { effort: 1.5, turn: 0, curvature: 0, climb: 0, jet: 1 }, 'fin skirt folds for a jet'],
  'giant-pacific-octopus': OCTOPUS, 'blue-ringed-octopus': OCTOPUS, 'mimic-octopus': OCTOPUS, 'coconut-octopus': OCTOPUS,
  'broadclub-cuttlefish': [{ effort: .25, turn: 0, curvature: 0, climb: 0 }, { effort: 1.5, turn: 0, curvature: 0, climb: 0, jet: 1 }, 'fin skirt folds for a jet'],
  'flamboyant-cuttlefish': [{ effort: 1, turn: 0, curvature: 0, climb: 0, ground: 1 }, { effort: .25, turn: 0, curvature: 0, climb: 0, rest: 1, ground: 1 }, 'legs stop as it rests'],
  'giant-moray': [{ effort: 1, turn: 0, curvature: 0, climb: 0 }, { effort: .25, turn: 0, curvature: 0, climb: 0, rest: 1 }, 'body settles in its den'],
  'green-moray': [{ effort: 1, turn: 0, curvature: 0, climb: 0 }, { effort: .25, turn: 0, curvature: 0, climb: 0, rest: 1 }, 'body settles in its den'],
  'wolf-eel': [{ effort: 1, turn: 0, curvature: 0, climb: 0 }, { effort: .25, turn: 0, curvature: 0, climb: 0, rest: 1 }, 'body settles in its den'],
  'great-barracuda': [{ effort: 1.5, turn: 0, curvature: 0, climb: 0 }, { effort: .25, turn: 0, curvature: 0, climb: 0 }, 'tail stills as it hangs in the water'],
  sailfish: [{ effort: 1, turn: 0, curvature: 0, climb: 0, sail: 1 }, { effort: 1, turn: 0, curvature: 0, climb: 0, sail: 0 }, 'sail folds into its groove'],
  clownfish: [{ effort: .25, turn: 0, curvature: 0, climb: 0 }, { effort: 1.5, turn: 0, curvature: 0, climb: 0 }, 'darting wags the body'],
};
/**
 * The procedural rig's poses each body must stay inside its hull over: its cruise, and gentle turns and climbs with its head leading into
 * the turn it is setting itself to make (or a reef animal's own pose); a fish's burst, kicking hard at the top of the dash it makes
 * (its pause's, marine-motion.ts: as fast as it dashes, thrust 2 at most) or of a surge; any fish's hardest kick (the rig's own cap,
 * KICK_MOST: the motion speeds every swimmer up, not only those that dash); a manta feeding with its cephalic lobes unfurled.
 */
const BURST = { effort: 2.6, turn: 0, curvature: 0, climb: 0, thrust: 2 };
const KICK = { effort: 1.3, turn: 0, curvature: 0, climb: 0, thrust: KICK_MOST };
const FEED = { effort: .6, turn: 0, curvature: 0, climb: 0, feed: 1 };
const burstOf = (name) => {
  const { pause, surge } = MOVEMENT[name];
  if (pause) return { ...BURST, effort: pause.burst, thrust: Math.min(BURST.thrust, pause.burst - pause.slow) };
  return surge > 0 ? { ...BURST, effort: 1 + surge, thrust: surge } : null;
};
function drivesOf(name, spec) {
  const drives = POSES[name] ? [POSES[name][0], POSES[name][1]]
    : [{ effort: 1, turn: 0, curvature: 0, climb: 0 }, { effort: 1, turn: .2, curvature: .4, climb: .2, intent: .8 }, { effort: 1, turn: -.2, curvature: -.4, climb: -.2, intent: -.8 }];
  if (spec.kind === 'shark' && burstOf(name)) drives.push(burstOf(name));
  if (spec.kind === 'shark') drives.push(KICK);
  if (spec.kind === 'manta' && spec.cephalic > 0) drives.push(FEED);
  return drives;
}
// (`--only=orca,manta`: those alone)
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
for (const name of ['shark', 'manta', 'reef-fish', ...SPECIES].filter((one) => !only || only.includes(one))) {
  const bytes = readFileSync(new URL(`../assets/models/marine/${name}.glb`, import.meta.url));
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const clip = gltf.animations.find((animation) => animation.name === 'Swim');
  let triangles = 0, meshes = 0;
  gltf.scene.traverse((object) => {
    if (object.isMesh) {
      meshes++;
      triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
      if (SPECIES.includes(name)) {
        assert(object.geometry.attributes.color || object.material.userData.skin, `${name}: missing identifying painted markings`);
        assert(!object.material.map, `${name}: unexpected texture dependency`);
        const skin = object.material.userData.skin;
        if (skin) {
          assert(object.geometry.attributes.uv, `${name}: its corners have no places on its painted skin`);
          assert(skin.width <= 512 && skin.height <= 512 && skin.colors <= 256, `${name}: its painted skin is too big (${skin.width} by ${skin.height})`);
        }
      }
    }
  });
  console.log(`${name}: ${triangles} triangles, ${bytes.byteLength} bytes`);
  if (SPECIES.includes(name)) assert.equal(meshes, 1, `${name}: too many skinned draw calls`);
  assert(triangles < budgetOf(name).triangles, `${name}: exceeds lightweight swimming budget`);
  assert(bytes.byteLength < budgetOf(name).bytes, `${name}: exceeds download budget`);
  assert(clip && clip.duration > 0, `${name}: missing swim clip`);
  const a = clone(gltf.scene), b = clone(gltf.scene);
  let skin;
  a.traverse((object) => { if (object instanceof SkinnedMesh && (!skin || object.geometry.attributes.position.count > skin.geometry.attributes.position.count)) skin = object; });
  assert(skin, `${name}: missing skinned body`);
  const mixer = new AnimationMixer(a);
  mixer.clipAction(clip).play();
  function sample(time) {
    mixer.setTime(time); a.updateMatrixWorld(true);
    const vertices = [];
    for (let i = 0; i < skin.geometry.attributes.position.count; i += 13) {
      vertices.push(...skin.getVertexPosition(i, new Vector3()).applyMatrix4(skin.matrixWorld).toArray());
    }
    assert(vertices.every(Number.isFinite), `${name}: non-finite animated vertices`);
    const size = new Box3().setFromObject(a, true).getSize(new Vector3());
    assert(size.length() > .5 && size.length() < 2.3, `${name}: broken scale`);
    return vertices;
  }
  // How far the posed body reaches (world units: the model scaled as drawn): the lowest and highest point, out to a side and along its length.
  const reach = { low: 0, high: 0, side: 0, along: 0 };
  function measure() {
    a.updateMatrixWorld(true);
    const scale = MARINE_SIZE[name], at = new Vector3();
    for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
      skin.getVertexPosition(i, at).applyMatrix4(skin.matrixWorld);
      reach.low = Math.min(reach.low, at.y * scale); reach.high = Math.max(reach.high, at.y * scale);
      reach.side = Math.max(reach.side, Math.abs(at.x) * scale); reach.along = Math.max(reach.along, Math.abs(at.z) * scale);
      if (process.env.HULLS === 'table') posed.push(at.x * scale, at.y * scale, at.z * scale);
    }
  }
  // HULLS=table: the row marine-bodies.ts wants, from the same poses (rounded up). How low its middle hangs, its fins (the outer half of its span), its nose and its tail
  // (the ends of its length), how high its back stands, and half its span and length.
  const posed = [];
  function row() {
    const low = { keel: -9, wing: -9, nose: -9, tail: -9 }, up = (v) => Math.ceil(v * 100 - .2) / 100;
    for (let i = 0; i < posed.length; i += 3) {
      const [x, y, z] = [posed[i], posed[i + 1], posed[i + 2]], part = Math.abs(x) > .5 * reach.side ? 'wing' : z > .5 * reach.along ? 'nose' : z < -.5 * reach.along ? 'tail' : 'keel';
      low[part] = Math.max(low[part], -y);
    }
    console.log(`ROW ${name} [${[low.keel, low.wing, low.nose, low.tail, reach.high, reach.side, reach.along].map((v) => (v === -9 ? 0 : up(v))).join(', ')}]`);
  }
  // The hull's table is measured over a swimming stroke and rounded up: nothing of the body may reach past it (a family model's clip: the clip's own).
  const inside = (what) => {
    if (process.env.HULLS) console.log(`${name} reach: low ${(-reach.low).toFixed(3)} high ${reach.high.toFixed(3)} side ${reach.side.toFixed(3)} along ${reach.along.toFixed(3)}`);
    const hull = hullOf(name), tolerance = .005;
    assert(-reach.low <= Math.max(hull.keel, hull.wing, hull.nose, hull.tail) + tolerance, `${name}: ${what} hangs ${(-reach.low).toFixed(3)} below its middle, past its hull (marine-bodies.ts)`);
    assert(reach.high <= hull.crest + tolerance, `${name}: ${what} rises ${reach.high.toFixed(3)} above its middle, past its hull (marine-bodies.ts)`);
    assert(reach.side <= hull.width + tolerance, `${name}: ${what} spans ${reach.side.toFixed(3)} to a side, past its hull (marine-bodies.ts)`);
    assert(reach.along <= hull.length + tolerance, `${name}: ${what} reaches ${reach.along.toFixed(3)} along, past its hull (marine-bodies.ts)`);
  };
  if (!SPECIES.includes(name)) {
    for (let k = 0; k < 8; k++) { mixer.setTime(clip.duration * k / 8); measure(); }
    inside('the swim clip');
  }
  const first = sample(0), moving = sample(clip.duration * .31);
  const deformation = Math.max(...first.map((value, i) => Math.abs(value - moving[i])));
  assert(deformation > .005, `${name}: skeleton moves but body does not deform`);
  const restored = sample(clip.duration);
  const seam = Math.max(...first.map((value, i) => Math.abs(value - restored[i])));
  assert(seam < .002, `${name}: swim loop has a visible seam`);
  assert.notEqual(a.getObjectByName(skin.skeleton.bones[0].name), b.getObjectByName(skin.skeleton.bones[0].name), `${name}: swimmers share a skeleton`);
  mixer.stopAllAction(); mixer.uncacheRoot(a);
  if (SPECIES.includes(name)) {
    // The app drives these skeletons procedurally: every rig bone must exist and move the skin.
    const rig = createSwimRig(name);
    const bones = rig.bones.map((bone) => a.getObjectByName(bone));
    assert(bones.every(Boolean), `${name}: missing procedural rig bones ${rig.bones.filter((_, i) => !bones[i]).join(', ')}`);
    const apply = (phase, drive) => {
      rig.sample(phase, drive);
      bones.forEach((bone, i) => bone.rotation.set(rig.rotation[i * 3], rig.rotation[i * 3 + 1], rig.rotation[i * 3 + 2], RIG_EULER_ORDER));
      // Mantles breathe and squeeze: the few scaled bones.
      for (const i of rig.scaled) bones[i].scale.set(rig.scale[i * 3], rig.scale[i * 3 + 1], rig.scale[i * 3 + 2]);
    };
    const pose = (phase, drive) => { apply(phase, drive); return sample(0); };
    // The stroke at cruise, and in gentle turns and climbs (or a reef animal's own pose): inside its hull.
    reach.low = reach.high = reach.side = reach.along = 0;
    posed.length = 0;
    for (const drive of drivesOf(name, rig.spec)) {
      for (let k = 0; k < 16; k++) { apply(k / 16 * Math.PI * 2, drive); measure(); }
    }
    if (process.env.HULLS === 'table') row();
    inside('the swimming stroke');
    if (rig.spec.kind === 'shark' && burstOf(name)) {
      // A burst kicks the stroke harder than cruising does: the tail (the rear of the body) sweeps farther from side to side.
      const sweep = (drive) => {
        const poses = Array.from({ length: 8 }, (_, k) => pose(k / 8 * Math.PI * 2, drive));
        let back = Infinity, widest = 0;
        for (let i = 2; i < poses[0].length; i += 3) back = Math.min(back, poses[0][i]);
        for (let i = 0; i < poses[0].length; i += 3) {
          if (poses[0][i + 2] > .4 * back) continue;
          const xs = poses.map((at) => at[i]);
          widest = Math.max(widest, Math.max(...xs) - Math.min(...xs));
        }
        return widest;
      };
      assert(sweep(burstOf(name)) > sweep({ effort: 1, turn: 0, curvature: 0, climb: 0 }) + .002, `${name}: a burst does not kick the stroke`);
    }
    if (rig.spec.kind === 'manta' && rig.spec.cephalic > 0) {
      // Feeding (or slow, or turning), the cephalic lobes unfurl from their rolled horns.
      const rolled = pose(1, { effort: 1, turn: 0, curvature: 0, climb: 0 }), open = pose(1, FEED);
      assert(Math.max(...rolled.map((value, i) => Math.abs(value - open[i]))) > .005, `${name}: feeding does not unfurl the cephalic lobes`);
    }
    const rest = pose(0), stroke = pose(Math.PI / 2), turning = pose(0, { effort: 1, turn: .4, curvature: .8, climb: 0 });
    assert(Math.max(...rest.map((value, i) => Math.abs(value - stroke[i]))) > .01, `${name}: procedural stroke does not deform the body`);
    assert(Math.max(...rest.map((value, i) => Math.abs(value - turning[i]))) > .005, `${name}: turning does not change the pose`);
    if (POSES[name]) {
      const [from, to, what] = POSES[name], a1 = pose(1, from), b1 = pose(1, to);
      assert(Math.max(...a1.map((value, i) => Math.abs(value - b1[i]))) > .02, `${name}: ${what} does not show`);
      if (name === 'giant-moray' || name === 'green-moray' || name === 'wolf-eel') {
        // Resting, the mouth opens and closes as it breathes: the jaw moves the skin.
        const closed = pose(-Math.PI / 2, to), open = pose(Math.PI / 2, to);
        assert(Math.max(...closed.map((value, i) => Math.abs(value - open[i]))) > .004, `${name}: breathing does not open the mouth`);
      }
      if (name === 'clownfish') {
        // Hovering, it rows with its pectoral fins: they sweep back and forth while the tail barely moves.
        const back = pose(-Math.PI / 2, from), forth = pose(Math.PI / 2, from);
        assert(Math.max(...back.map((value, i) => Math.abs(value - forth[i]))) > .01, `${name}: hovering, its pectorals do not row`);
      }
    }
  }
  console.log(`${name}: valid rig, independent skeleton, deforming swim cycle, continuous loop (${bytes.byteLength} bytes)`);
}
