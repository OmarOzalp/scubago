/**
 * Check the actual asset coordinates and ownership used by the head-first dive effect and the
 * shared ocean uniforms. Run with `npm run verify:underwater` (tsx resolves the app's path aliases).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Box3, CircleGeometry, Color, DoubleSide, Group, Matrix3, Mesh, OrthographicCamera, Raycaster, ShaderLib, Vector2, Vector3, Vector4 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildDepthField, buildLiteOceanMap, createLiteOceanMesh, createOceanUniforms, createSeabedMesh, oceanDepthAt, setOceanDepthMap, surfaceOver } from '../src/components/home/three/ocean-mesh.ts';
import { DEPTH } from '../src/lib/seabed-depth.ts';
import { animalMaterial, CLOSE_UP_KEY, paintedSkin, standardizeVertexColors } from '../src/components/home/three/marine-colors.ts';
import { FLOOR_BIAS, prepareUnderwater } from '../src/components/home/three/underwater-material.ts';
import { createSchoolHitArea, SCHOOL_HIT_DEPTH } from '../src/components/home/three/school-hit-area.ts';
import { createSchoolMaterial } from '../src/components/home/three/school-material.ts';
import { createTunaGeometry } from '../src/components/home/three/tuna-geometry.ts';
import { marlinGeometry } from '../src/components/home/three/visiting-marlin.tsx';
import { createAmbientMaterial, createAmbientUniforms } from '../src/components/home/three/ambient-fish.tsx';
import { createMovers, clearMovers } from '../src/components/home/three/kelp-movers.ts';
import { MARINE_SIZE, MIN_TAP, TAP_SHAPES, tapTarget } from '../src/components/home/three/tap-target.ts';
import { disposeSkeletons } from '../src/components/home/three/skeleton-dispose.ts';
import { oceanScale, VIEW_SPAN } from '../src/lib/steering.ts';
import { createMarineMotion } from '../src/lib/marine-motion.ts';
import { DIVE_CYCLE, DIVE_DEPTH, PASS, sampleDive, SWIM_LEVEL } from '../src/lib/ocean-depth.ts';
import { buildKelpGeometry, KELP_DETAIL } from '../src/components/home/three/kelp-geometry.ts';
import { KELP, kelpPlants } from '../src/lib/kelp.ts';
import { buildSeagrassGeometry } from '../src/components/home/three/seagrass-geometry.ts';
import { SEAGRASS, seagrassTufts } from '../src/lib/seagrass.ts';
import { OCEAN, waveSlope, waveSlopeTerms } from '../src/lib/ocean.ts';

const ocean = createOceanUniforms('island');

// The marlin shares the school's head-first coordinate system. Fish receive
// the island's live escape direction and regroup when its swimmers go away.
{
  const body = marlinGeometry();
  body.computeBoundingBox();
  assert.equal(body.boundingBox.max.z, .5);
  assert.equal(body.boundingBox.min.z, -.5);
  for (const attribute of Object.values(body.attributes)) {
    assert.equal(attribute.count, body.attributes.position.count);
    assert(attribute.array.every(Number.isFinite));
  }
  for (const index of body.index.array) assert(index < body.attributes.position.count);
  body.dispose();
  for (const lite of [true, false]) {
    const movers = createMovers();
    const material = createAmbientMaterial(ocean, lite, createAmbientUniforms(movers));
    const shader = { ...ShaderLib.lambert, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uBait.value, movers.bait);
    movers.flight.set(1, .8, 0, 0);
    assert.equal(shader.uniforms.uFlight.value.y, .8);
    clearMovers(movers);
    assert.equal(shader.uniforms.uFlight.value.length(), 0);
    material.dispose();
  }
}
// tsx loads the app's internal TS dependencies via require. Reuse that same
// module instance so the loader and the shader share the look-to-grade WeakMap.
const { ANIMAL_KEY, animalGrade, animalLook, CLOSE_UP, closeUpUniforms, gradeOf, NO_GRADE, PROP_LOOK } =
  createRequire(import.meta.url)('../src/components/home/three/animal-shading.ts');

const MODELS = ['shark', 'manta', 'reef-fish', 'whale-shark', 'tiger-shark', 'great-white-shark', 'scalloped-hammerhead', 'reef-manta', 'mola-mola', 'green-turtle', 'bottlenose-dolphin',
  'giant-pacific-octopus', 'blue-ringed-octopus', 'mimic-octopus', 'coconut-octopus', 'broadclub-cuttlefish', 'flamboyant-cuttlefish', 'bigfin-reef-squid', 'bobtail-squid', 'chambered-nautilus',
  'day-octopus', 'giant-cuttlefish', 'giant-moray', 'great-barracuda', 'sailfish', 'california-sea-lion', 'spotted-eagle-ray', 'golden-jellyfish', 'clownfish',
  'humpback-whale', 'sperm-whale', 'oceanic-whitetip', 'leatherback-turtle', 'oceanic-manta',
  'harbor-seal', 'sea-otter', 'garibaldi', 'leafy-seadragon', 'orca',
  'marine-iguana', 'galapagos-shark', 'thresher-shark', 'giant-trevally', 'king-angelfish',
  'dugong', 'sawfish', 'lemon-shark', 'southern-stingray', 'tarpon', 'bull-shark', 'bull-ray', 'cownose-ray', 'blue-shark', 'common-minke-whale', 'short-finned-pilot-whale', 'west-indian-manatee', 'common-dolphin', 'basking-shark', 'spinner-dolphin', 'great-hammerhead', 'shortfin-mako', 'silvertip-shark', 'olive-ridley-turtle', 'weedy-seadragon', 'giant-sea-bass', 'bat-ray', 'silky-shark', 'angelshark', 'queen-angelfish', 'emperor-angelfish', 'moorish-idol', 'french-angelfish', 'blue-tang', 'bluespotted-ribbontail-ray', 'yellow-boxfish', 'clown-triggerfish', 'porcupinefish', 'stoplight-parrotfish', 'oriental-sweetlips', 'star-puffer', 'queen-triggerfish', 'masked-butterflyfish', 'sea-goldie', 'yellowhead-jawfish', 'mandarinfish', 'stonefish', 'leaf-scorpionfish', 'giant-frogfish', 'crocodilefish', 'flying-gurnard', 'munks-devil-ray', 'marbled-ray', 'giant-guitarfish', 'marbled-electric-ray', 'lingcod', 'pygmy-sweeper', 'longnose-hawkfish', 'trumpetfish', 'titan-triggerfish', 'picasso-triggerfish', 'raccoon-butterflyfish', 'bluestreak-cleaner-wrasse',
  'yellowfin-tuna', 'dogtooth-tuna', 'ribbon-eel', 'garden-eel', 'common-seahorse',
  'epaulette-shark', 'brownbanded-bamboo-shark', 'bowmouth-guitarfish', 'giant-grouper', 'potato-cod', 'chevron-barracuda', 'circular-batfish', 'green-moray', 'wolf-eel', 'banded-sea-krait'];
const REEF = ['giant-pacific-octopus', 'blue-ringed-octopus', 'mimic-octopus', 'coconut-octopus', 'broadclub-cuttlefish', 'flamboyant-cuttlefish',
  'day-octopus', 'giant-cuttlefish', 'giant-moray', 'clownfish', 'garden-eel', 'common-seahorse', 'green-moray', 'wolf-eel'];
const loadModel = async (name) => {
  const bytes = readFileSync(new URL(`../assets/models/marine/${name}.glb`, import.meta.url));
  return new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
};
/**
 * A model as the app's loader makes it (marine-loader.ts): its vertex colors given an alpha, and its glTF materials made the animals' own,
 * carrying its species' look (and so its grade) and its painted skin. Checked by flag, not instanceof: the loader's three.js may be another copy than this module's.
 */
const loadAnimal = async (name) => {
  const gltf = await loadModel(name), made = new Map();
  standardizeVertexColors(gltf.scene);
  const skins = new Map();
  for (const material of gltf.parser.associations.keys()) if (material.userData?.skin) skins.set(material, paintedSkin(new Uint8Array(await gltf.parser.getDependency('bufferView', material.userData.skin.bufferView)), material.userData.skin));
  gltf.scene.traverse((object) => {
    if (!object.isMesh) return;
    const convert = (material) => {
      if (!material.isMeshStandardMaterial) return material;
      if (!made.has(material)) made.set(material, animalMaterial(material, animalLook(name), skins.get(material)));
      return made.get(material);
    };
    object.material = Array.isArray(object.material) ? object.material.map(convert) : convert(object.material);
  });
  return gltf;
};
/**
 * What a model's average shade is measured as, worked out here on its own: over its vertices (its skin's color there times the vertex's and
 * its material's, by luma), and over the triangles of its back (facing up, by area): the camera above an open-water animal sees its back.
 */
function shadesOf(root) {
  let vertices = 0, count = 0, back = 0, area = 0;
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!object.isMesh) return;
    const { position, normal, color, uv } = object.geometry.attributes, index = object.geometry.index;
    const { color: tint, map } = [object.material].flat()[0], weights = [.2126 * tint.r, .7152 * tint.g, .0722 * tint.b], skin = map?.image;
    // (the skin is read where each vertex is, a texel, as the screen shows it, turned into light)
    const texel = (i, k) => { if (!skin?.data || !uv) return 1;
      const x = Math.min(skin.width - 1, Math.floor(uv.getX(i) * skin.width)), y = Math.min(skin.height - 1, Math.floor(uv.getY(i) * skin.height)), c = skin.data[(y * skin.width + x) * 4 + k] / 255;
      return Math.fround(c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); };
    const shade = (i) => weights[0] * Math.fround(color.getX(i) * texel(i, 0)) + weights[1] * Math.fround(color.getY(i) * texel(i, 1)) + weights[2] * Math.fround(color.getZ(i) * texel(i, 2));
    for (let i = 0; i < color.count; i++) { vertices += shade(i); count++; }
    const turn = new Matrix3().getNormalMatrix(object.matrixWorld), corner = (t) => (index ? index.getX(t) : t), corners = index ? index.count : position.count;
    for (let t = 0; t + 2 < corners; t += 3) {
      const ids = [corner(t), corner(t + 1), corner(t + 2)];
      if (ids.reduce((sum, i) => sum + new Vector3().fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().y, 0) / 3 < .5) continue;
      const [a, b, c] = ids.map((i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld));
      const size = b.sub(a).cross(c.sub(a)).length();
      back += size * ids.reduce((sum, i) => sum + shade(i), 0) / 3; area += size;
    }
  });
  return { vertices: vertices / count, back: back / area };
}

for (const name of MODELS) {
  const source = await loadAnimal(name);
  // Measured once for the parsed model (`source`) and then kept: a clone given the kept measures has exactly what one measured itself has.
  {
    const own = clone(source.scene), firstKept = clone(source.scene), secondKept = clone(source.scene);
    prepareUnderwater(own, ocean); prepareUnderwater(firstKept, ocean, false, undefined, source.scene); prepareUnderwater(secondKept, ocean, false, undefined, source.scene);
    const alongs = (root) => { const out = []; root.traverse((object) => { if (object instanceof Mesh) out.push([...object.geometry.attributes.diveAlong.array]); }); return out; };
    assert.deepEqual(alongs(firstKept), alongs(own), `${name}: measured for the model is not what a clone measures`);
    assert.deepEqual(alongs(secondKept), alongs(own), `${name}: the kept measures are not what a clone measures`);
  }
  const a = clone(source.scene), b = clone(source.scene), shades = shadesOf(clone(source.scene));
  const first = prepareUnderwater(a, ocean), second = prepareUnderwater(b, ocean);
  first.setDepth(.5, true);
  assert.equal(first.surfacing.value, 1);
  assert.equal(second.surfacing.value, 0);
  assert.equal(second.depth.value, 0, `${name}: dive state leaks between animals`);
  let min = Infinity, max = -Infinity, tail = Infinity, head = -Infinity;
  a.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const original = source.scene.getObjectByName(object.name);
    assert.notEqual(object.geometry, original.geometry, `${name}: changed cached geometry`);
    assert.equal(original.geometry.attributes.diveAlong, undefined);
    assert.notEqual(object.material, original.material, `${name}: changed cached material`);
    const along = object.geometry.attributes.diveAlong;
    for (let i = 0; i < along.count; i++) {
      const value = along.getX(i);
      assert(Number.isFinite(value) && value >= 0 && value <= 1);
      const z = new Vector3().fromBufferAttribute(object.geometry.attributes.position, i).applyMatrix4(object.matrixWorld).z;
      if (value < min) { min = value; tail = z; }
      if (value > max) { max = value; head = z; }
    }
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const shader = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
    material.onBeforeCompile(shader, null);
    assert(shader.vertexShader.includes('submersion = smoothstep'));
    assert(shader.fragmentShader.includes('diffuseColor.a *= 1.0 - submersion'));
    assert.equal(shader.uniforms.diveDepth, first.depth);
    assert.equal(shader.uniforms.surfacing, first.surfacing);
    assert(shader.vertexShader.includes('1.0 - emergence'));
    // Every animal reads the same water clock and palette, and tints with its depth below the waves.
    assert.equal(shader.uniforms.uOceanTime, ocean.uOceanTime);
    // The animals' own light (animal-shading.ts) and, at full quality, the caustics: shared uniforms, after the lights, before the tint.
    assert(shader.fragmentShader.includes('dotNL = mix( saturate( dotNL ), smoothstep(') && shader.fragmentShader.includes('vec3 animalUp = normalize'), `${name}: no wrapped, counter-shaded light`);
    assert(shader.fragmentShader.includes('float animalRim = 1.0 - saturate('), `${name}: no rim`);
    assert(shader.fragmentShader.indexOf('oceanCaustics(vOceanXZ, uOceanTime)') < shader.fragmentShader.indexOf('vec3 oceanTone = oceanWaterColor(vOceanDepth)'), `${name}: caustics must light the animal before the water tints it`);
    assert(shader.fragmentShader.indexOf('vec3 oceanTone = oceanWaterColor(vOceanDepth)') < shader.fragmentShader.indexOf('float animalRim = 1.0 - saturate('), `${name}: the rim comes after the tint`);
    // The water's key light (animal-shading.ts): the rim and the sheen keyed off the camera's axis, the back's own darkening dropped.
    assert(shader.fragmentShader.includes('#define ANIMAL_WATER') && shader.fragmentShader.includes('float animalSunward = dot( normal, animalKey )')
      && shader.fragmentShader.includes('vec3 animalHalf = normalize( animalKey + geometryViewDir )') && !shader.fragmentShader.includes('reflectedLight.directDiffuse *= 1.0 - .12'), `${name}: not keyed by the water's key light`);
    // (the key light in view space, worked out once a frame on the CPU: the ocean's shared uniform, not a matrix product at every pixel)
    assert(shader.fragmentShader.includes('uniform vec3 uOceanKey;') && shader.fragmentShader.includes('#define ANIMAL_KEY uOceanKey') && !shader.fragmentShader.includes('viewMatrix * vec4( -0.50'), `${name}: the key light is worked out per pixel`);
    assert.equal(shader.uniforms.uOceanKey, ocean.uOceanKey, `${name}: not the ocean's key light`);
    // The unveil (underwaterUnveilGLSL): after the output's color conversion, and only under the surface (none for a leap, a breath or a fin).
    const unveil = shader.fragmentShader.indexOf('float oceanUnveil = ');
    assert(unveil > shader.fragmentShader.indexOf('#include <colorspace_fragment>') && shader.fragmentShader.indexOf('#include <colorspace_fragment>') > 0, `${name}: the unveil must come after the color conversion`);
    const unveilLine = shader.fragmentShader.slice(unveil, shader.fragmentShader.indexOf(';', unveil));
    assert(unveilLine.includes('smoothstep(0.0, .03, vOceanDepth)') && unveilLine.includes('(1.0 - vOceanHaze)') && unveilLine.includes('animalLook.x'), `${name}: the unveil must wait on the depth below the surface (${unveilLine})`);
    assert(shader.fragmentShader.includes('gl_FragColor.rgb = max(vec3(0.0), (gl_FragColor.rgb - oceanUnveil * diveVeil.rgb) / (1.0 - oceanUnveil))') && unveilLine.includes('* diveVeil.a'), `${name}: no unveil`);
    // Animals take only a share of the haze (a prop, all of it).
    assert(shader.fragmentShader.includes('outgoingLight = mix(outgoingLight, uOceanCard, vOceanHaze * mix(1.0, .60, animalLook.x))'), `${name}: animals must take .6 of the haze`);
    // Its grade, for every animal (not only the reef's): its model's, at its own average shade.
    assert(/\}\s*\/\/ Its model's grade[^\n]*\n\s*float toneLuma[^\n]*\n\s*diffuseColor\.rgb = max\(vec3\(0\.0\), \(mix\(vec3\(toneLuma\), diffuseColor\.rgb, diveTone\.y\) - diveTone\.w\) \* diveTone\.z \+ diveTone\.w\) \* diveTone\.x;/.test(shader.fragmentShader), `${name}: the grade must apply to every animal`);
    // (the loader's material carries the model's look, and so its grade: saturation, contrast, brightness and its share of the water's tint)
    assert.deepEqual([shader.uniforms.diveTone.value.y, shader.uniforms.diveTone.value.z, shader.uniforms.diveTone.value.x, shader.uniforms.diveWater.value], [...animalGrade(name)], `${name}: not its model's grade`);
    assert(shader.fragmentShader.includes('outgoingLight = mix(outgoingLight, oceanTone, uOceanUnderwater.z * oceanMurk * diveWater);'), `${name}: the water's tint must take its model's share`);
    assert(shader.uniforms.diveTone.value.w > .005 && shader.uniforms.diveTone.value.w < .95, `${name}: average shade ${shader.uniforms.diveTone.value.w}`);
    // An open-water animal's contrast works about its back's shade by area (what the camera sees), not its vertices' (which its pale belly and spots pull up).
    assert(Math.abs(shader.uniforms.diveTone.value.w - shades.back) < 1e-9, `${name}: average shade ${shader.uniforms.diveTone.value.w}, its back's ${shades.back}`);
    // Refraction: the waves' slope worked out once a draw on the CPU, at its middle, where the shader read it at every vertex (never per vertex now).
    assert(shader.vertexShader.includes('vec2 oceanShift = diveSlope * (uOceanDistortion * vOceanDepth);') && !/oceanSlope\(/.test(shader.vertexShader.replace('vec2 oceanSlope(vec2 p)', '')), `${name}: the waves' slope must not be read per vertex`);
    assert.notEqual(object.onBeforeRender, Object.getPrototypeOf(object).onBeforeRender, `${name}: no slope worked out before a draw`);
    const placed = object.matrixWorld.clone();
    object.matrixWorld.makeTranslation(1.7, -.5, -2.3);
    ocean.uOceanTime.value = 37.25;
    object.onBeforeRender(null, null, null, object.geometry, material, null);
    const expected = waveSlope(waveSlopeTerms(), 1.7, -2.3, 37.25, { x: 0, y: 0 });
    assert(Math.abs(shader.uniforms.diveSlope.value.x - expected.x) < 1e-12 && Math.abs(shader.uniforms.diveSlope.value.y - expected.y) < 1e-12, `${name}: the slope before a draw is not the waves' at its middle`);
    // The surface over it for its unveil, worked out with the slope: with no depth map (open water), the island's deep water and the surface's deep opacity.
    const veil = shader.uniforms.diveVeil.value, deep = ocean.uOceanDeep.value.clone().convertLinearToSRGB();
    assert(Math.abs(veil.x - deep.r) + Math.abs(veil.y - deep.g) + Math.abs(veil.z - deep.b) < 1e-6 && Math.abs(veil.w - ocean.uOceanOpacity.value.y) < 1e-9, `${name}: the surface over it is not the open water's (${veil.toArray()})`);
    ocean.uOceanTime.value = 0;
    object.matrixWorld.copy(placed);
    assert(shader.vertexShader.includes('vOceanXZ = oceanWorld.xz;'));
    assert.equal(shader.uniforms.uOceanCaustics, ocean.uOceanCaustics, `${name}: caustics must follow the scene's switch`);
    assert.equal(shader.uniforms.uOceanDeep, ocean.uOceanDeep);
    assert(shader.vertexShader.includes('vOceanDepth = max(0.0, uOceanSurface + oceanWave('));
    assert(shader.fragmentShader.includes('oceanWaterColor(vOceanDepth)'));
  });
  // Lite (software-rendered GPUs): depth from the calm surface level, no per-vertex waves, surface tint laid on here.
  const c = clone(source.scene), lite = prepareUnderwater(c, ocean, true);
  c.traverse((object) => {
    if (!object.isMesh) return;
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const shader = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
    material.onBeforeCompile(shader, null);
    assert(shader.vertexShader.includes('vOceanDepth = max(0.0, uOceanSurface - oceanWorld.y)'));
    assert(!shader.vertexShader.includes('uOceanSurface + oceanWave('), `${name}: lite animals still evaluate waves per vertex`);
    // Lite has no surface layer to unveil from: it lays less of its own veil on an animal instead (a prop keeps all of it).
    assert(shader.fragmentShader.includes('uOceanOpacity.y * mix(.85, .40, animalLook.x)') && !shader.fragmentShader.includes('oceanUnveil'), `${name}: lite's veil`);
    assert(shader.fragmentShader.includes('vOceanHaze * mix(1.0, .60, animalLook.x)'), `${name}: lite animals must take .6 of the haze`);
    assert.equal(object.onBeforeRender, Object.getPrototypeOf(object).onBeforeRender, `${name}: lite animals have no refraction to work out`);
    assert(shader.fragmentShader.includes('diffuseColor.a *= 1.0 - submersion'));
    // Lite animals have the animals' light but no caustics (the lite ocean has none either).
    assert(shader.fragmentShader.includes('float animalRim = 1.0 - saturate(') && !shader.fragmentShader.includes('oceanCaustics('), `${name}: lite animals must not draw caustics`);
    // A separate program key, so three.js never reuses the full-quality program for lite animals.
    assert.equal(material.customProgramCacheKey(), 'marine-ocean-water-v7-lite');
  });
  lite.dispose();
  // The animals the island's look leans on most have a grade of their own, and the open-water ones' backs are not what their vertices average.
  if (['oceanic-whitetip', 'whale-shark', 'manta', 'reef-manta', 'garibaldi'].includes(name)) assert.notDeepEqual([...animalGrade(name)], [...NO_GRADE], `${name}: no grade`);
  if (['oceanic-whitetip', 'whale-shark'].includes(name)) assert(shades.vertices - shades.back > .1, `${name}: back ${shades.back.toFixed(3)}, vertices ${shades.vertices.toFixed(3)}`);
  assert.deepEqual([...gradeOf(animalLook(name))], [...animalGrade(name)], `${name}: its look does not say whose grade it is`);
  assert.equal(min, 0); assert.equal(max, 1);
  assert(head > tail, `${name}: fade direction is reversed`);
  first.dispose(); second.dispose();
  console.log(`${name}: head-to-tail coordinates, independent materials and dive uniforms verified`);
}

// The reef's animals (reef-life.ts) draw with their own program: set back in depth so open-water animals
// passing over the reef are never hidden by them, partly out of sight in a den, with color states, each
// its own (one moray in its den never hides another's body), full quality and lite alike.
{
  const camera = new OrthographicCamera(-200, 200, 180, -180, .1, 60);
  camera.position.set(0, 12, 6); camera.lookAt(0, -.15, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  for (const name of REEF) {
    const source = await loadAnimal(name), vertexShade = shadesOf(clone(source.scene)).vertices;
    for (const lite of [false, true]) {
      const a = clone(source.scene), b = clone(source.scene);
      const first = prepareUnderwater(a, ocean, lite, { bias: FLOOR_BIAS }), second = prepareUnderwater(b, ocean, lite, { bias: FLOOR_BIAS });
      first.setHide(.5, .1);
      first.setTone(.7, .8, 1.2);
      a.traverse((object) => {
        if (!object.isMesh) return;
        const material = Array.isArray(object.material) ? object.material[0] : object.material;
        const shader = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
        material.onBeforeCompile(shader, null);
        assert(shader.vertexShader.includes('gl_Position.z -= projectionMatrix[2][2] * diveBias * gl_Position.w'), `${name}: not set back in depth`);
        assert(shader.fragmentShader.includes('if (vDiveAlong < diveHide.x || vDiveAlong > 1.0 - diveHide.y) discard;'), `${name}: no den cut`);
        assert(shader.fragmentShader.includes('* diveTone.z + diveTone.w) * diveTone.x'), `${name}: no color state`);
        assert.deepEqual([shader.uniforms.diveHide.value.x, shader.uniforms.diveHide.value.y], [.5, .1]);
        // (its color state on top of its model's grade, its share of the water's tint as its grade's)
        const grade = animalGrade(name);
        assert.equal(shader.uniforms.diveWater.value, grade[3], `${name}: not its grade's share of the water`);
        assert(Math.abs(shader.uniforms.diveTone.value.x - .7 * grade[2]) < 1e-12 && Math.abs(shader.uniforms.diveTone.value.y - .8 * grade[0]) < 1e-12 && Math.abs(shader.uniforms.diveTone.value.z - 1.2 * grade[1]) < 1e-12, `${name}: color state not on its grade`);
        assert.equal(shader.uniforms.diveBias.value, FLOOR_BIAS);
        // Its contrast works about its own average shade: over all its vertices, so its color states are what they always were.
        assert(shader.uniforms.diveTone.value.w > .02 && shader.uniforms.diveTone.value.w < .8, `${name}: average shade ${shader.uniforms.diveTone.value.w}`);
        assert(Math.abs(shader.uniforms.diveTone.value.w - vertexShade) < 1e-9, `${name}: average shade ${shader.uniforms.diveTone.value.w}, its vertices' ${vertexShade}`);
        assert.equal(shader.uniforms.diveReef.value, 1, `${name}: the reef's extra work is off for a reef animal`);
        assert(shader.vertexShader.includes('if (diveReef > .5) gl_Position.z'), `${name}: the set-back must wait on the reef flag`);
        // One program for every animal, reef or open water (the reef's work is behind the flag).
        assert.equal(material.customProgramCacheKey(), lite ? 'marine-ocean-water-v7-lite' : 'marine-ocean-water-v7');
      });
      b.traverse((object) => {
        if (!object.isMesh) return;
        const material = Array.isArray(object.material) ? object.material[0] : object.material;
        const shader = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
        material.onBeforeCompile(shader, null);
        assert.deepEqual([shader.uniforms.diveHide.value.x, shader.uniforms.diveHide.value.y], [0, 0], `${name}: den cut leaks between animals`);
        assert.equal(shader.uniforms.diveTone.value.x, animalGrade(name)[2], `${name}: color state leaks between animals`);
      });
      first.dispose(); second.dispose();
    }
    // The open water's animals share the reef's program, with the reef's work switched off (so they come out as they always did).
    const plain = clone(source.scene);
    prepareUnderwater(plain, ocean);
    plain.traverse((object) => {
      if (!object.isMesh) return;
      const material = Array.isArray(object.material) ? object.material[0] : object.material;
      const shader = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
      material.onBeforeCompile(shader, null);
      assert.equal(shader.uniforms.diveReef.value, 0, `${name}: an open-water animal must have the reef's work switched off`);
      assert(/if \(diveReef > \.5\) \{\s*\/\/ The part of it inside a den[^\n]*\n[^\n]*discard;\s*\/\/ Dark bands[^\n]*\n[^\n]*diveHide\.w[^\n]*;\s*\}/.test(shader.fragmentShader), `${name}: the den cut and the dark bands must wait on the reef flag`);
      assert(shader.fragmentShader.includes('if (diveReef > .5) outgoingLight = mix(outgoingLight, oceanWaterColor(vOceanDepth), diveSeabed'));
      // The waves refract the whole animal together: their slope is read at its middle (on the CPU, once a draw), never per vertex (which bent long bodies).
      assert(shader.vertexShader.includes('vec2 oceanShift = diveSlope *') && !shader.vertexShader.includes('oceanSlope(oceanWorld.xz)') && !shader.vertexShader.includes('oceanSlope((modelMatrix'));
      assert.equal(material.customProgramCacheKey(), 'marine-ocean-water-v7');
    });
  }
  // Set back far enough: an octopus on the shelf is drawn behind a whale shark at the bottom of its swimming
  // depth passing over the same spot on screen, yet still in front of the shelf's sand beneath it.
  const clipZ = (x, y, z, bias = 0) => {
    const p = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
    return p.z - camera.projectionMatrix.elements[10] * bias;
  };
  const octopus = clipZ(0, -.6, 2.2, FLOOR_BIAS);
  // Where the line of sight through the octopus meets the whale shark's depth (y -1.2): the same place on screen.
  const view = new Vector3(0, -12.15, -6).normalize(), t = (-1.2 - -.6) / view.y;
  const shark = clipZ(0, -1.2, 2.2 + view.z * t);
  assert(octopus > shark, 'a reef animal on the bottom must draw behind an open-water animal over it');
  assert(octopus < clipZ(0, -.6, 2.2, 0) + 1, 'bias stays within the view');
  console.log(`reef animals: own program (set back ${FLOOR_BIAS} unit, den cut, color states), per-animal uniforms, open water untouched`);
}
// The surface over an animal for its unveil (surfaceOver), from the depth map as the shaders read it: over the Coral Reef's lagoon, the
// shallows' clearer, brighter water; out past the drop-off, the deep's; the same at a texel's centre as the texel says.
{
  const waters = createOceanUniforms('island'), field = buildDepthField(1);
  setOceanDepthMap(waters, field);
  const { data } = field.texture.image, i = 70, j = 64, x = field.area.x0 + (i + .5) / field.columns * field.area.width, z = field.area.z0 + (j + .5) / field.rows * field.area.depth;
  assert(Math.abs(oceanDepthAt(waters, x, z) - (data[(j * field.columns + i) * 4] / 255) ** 2 * DEPTH.maxDepth) < 1e-9, 'the depth under an animal is not the map\'s');
  const lagoon = surfaceOver(waters, 0, 2.1, new Vector4()), open = surfaceOver(waters, 0, 7.5, new Vector4());
  assert(oceanDepthAt(waters, 0, 2.1) < .8 && oceanDepthAt(waters, 0, 7.5) > 2.5, `lagoon ${oceanDepthAt(waters, 0, 2.1)}, open ${oceanDepthAt(waters, 0, 7.5)}`);
  assert(lagoon.w < open.w && lagoon.x + lagoon.y + lagoon.z > open.x + open.y + open.z, 'the surface over the lagoon must be clearer and brighter than out deep');
  for (const v of [...lagoon.toArray(), ...open.toArray()]) assert(Number.isFinite(v) && v >= 0 && v <= 1);
  console.log(`the surface over an animal: lagoon ${lagoon.toArray().map((v) => v.toFixed(2))}, open water ${open.toArray().map((v) => v.toFixed(2))}`);
}

// The animals' key light in view space (uOceanKey), worked out on the CPU: the scene camera's from the start, then, once a frame, that of
// whatever camera draws the ocean's first layer (the seabed, or the lite backdrop: drawn before any animal), as the shaders worked it out per pixel.
{
  const keyFor = (camera) => { const v = new Vector4(...ANIMAL_KEY, 0).applyMatrix4(camera.matrixWorldInverse); return new Vector3(v.x, v.y, v.z).normalize(); };
  const near = (a, b, tolerance, what) => assert(a.distanceTo(b) < tolerance, `${what}: key light ${a.toArray().map((v) => v.toFixed(4))}, expected ${b.toArray().map((v) => v.toFixed(4))}`);
  const look = (x, y, z, tx, ty, tz) => { const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 60); camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld(); return camera; };
  const waters = createOceanUniforms('island'), field = buildDepthField(1);
  setOceanDepthMap(waters, field);
  near(waters.uOceanKey.value, keyFor(look(0, 12, 6, 0, -.15, 0)), 1e-9, 'the scene camera\'s');
  for (const layer of [createSeabedMesh(waters, field), createLiteOceanMesh(waters, field)]) {
    // The explorer's camera, moved over another island (it only ever moves): the same key light; a camera turned another way: its own.
    for (const camera of [look(7.5, 12, 4, 7.5, -.15, -2), look(0, 9, 11, 1, 0, -1)]) {
      layer.onBeforeRender(null, null, camera, layer.geometry, layer.material, null);
      near(waters.uOceanKey.value, keyFor(camera), 1e-9, layer.name);
    }
    layer.geometry.dispose();
  }
  buildLiteOceanMap(field).dispose();
  console.log(`the key light in view space: worked out once a frame, ${waters.uOceanKey.value.toArray().map((v) => v.toFixed(3))} for the last camera`);
}

// The reef's rocks share the program and are tinted like the seabed's props, with none of the animals' light.
{
  const rock = new Mesh(new CircleGeometry(1, 8));
  const look = prepareUnderwater(rock, ocean, false, { bias: FLOOR_BIAS, seabed: .45 });
  const shader = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
  rock.material.onBeforeCompile(shader, null);
  assert.equal(shader.uniforms.diveSeabed.value, .45);
  assert.deepEqual(shader.uniforms.animalLook.value.toArray(), [...PROP_LOOK], 'a rock must keep plain diffuse');
  assert.deepEqual([shader.uniforms.diveTone.value.y, shader.uniforms.diveTone.value.z, shader.uniforms.diveTone.value.x, shader.uniforms.diveWater.value], [...NO_GRADE], 'a rock has no grade');
  assert(shader.fragmentShader.includes('diveSeabed * (1.0 - exp(-max(0.0, vOceanDepth - .15) / uOceanSeabed.x))'));
  look.dispose();
}

// An animal's material (as the loader makes it, marine-loader.ts) carries its species' look, in the close-up and through the water's copy.
{
  const dolphin = animalMaterial({ color: new Color('#ffffff'), side: DoubleSide, transparent: false, opacity: 1, alphaTest: 0, depthWrite: true, depthTest: true }, animalLook('bottlenose-dolphin'));
  const closeUp = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
  dolphin.onBeforeCompile(closeUp, null);
  assert.deepEqual(closeUp.uniforms.animalLook.value.toArray(), [...animalLook('bottlenose-dolphin')]);
  // The close-up's own program (marine-animal-v2, /inspect's stage: animal-shading.ts, shadeCloseUp): keyed by the key light as in the water
  // (the sheen at it, the back keeping all its light, the rim in the stage's pale tint at CLOSE_UP.rim of its strength), with the stage's slow
  // caustics on what faces up, worked out from where each pixel is in the world, on the stage's clock; none of the water's tint, grade or unveil.
  assert.equal(dolphin.customProgramCacheKey(), CLOSE_UP_KEY);
  assert.equal(CLOSE_UP_KEY, 'marine-animal-v2');
  const stage = closeUpUniforms(), fs = closeUp.fragmentShader;
  assert(fs.includes('#define ANIMAL_STAGE') && fs.includes('uniform vec3 uStageKey;') && fs.includes('#define ANIMAL_KEY uStageKey') && fs.includes('vec3 animalKey = ANIMAL_KEY;'), 'the close-up is not keyed by the stage\'s key light');
  assert(fs.includes('vec3 animalHalf = normalize( animalKey + geometryViewDir )') && !fs.includes('reflectedLight.directDiffuse *= 1.0 - .12'), 'the close-up\'s sheen is not the key light\'s, or its back is darkened');
  assert.equal((fs.match(/float animalRim = 1\.0 - saturate\(/g) ?? []).length, 1, 'the close-up has one rim');
  assert(fs.includes(`animalRim *= animalRim * animalLook.w * (${CLOSE_UP.rim.toFixed(2)})`) && fs.includes('outgoingLight = mix( outgoingLight, uStageRim,'), 'the close-up\'s rim is not the stage\'s');
  assert(fs.indexOf('float stageCaustic = stageCaustics( vStageWorld.xz, uStageTime )') > 0 && fs.indexOf('float stageCaustic') < fs.indexOf('float animalRim'), 'the stage\'s caustics must light the close-up before its rim');
  assert(closeUp.vertexShader.includes('vStageWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;'), 'the close-up\'s caustics need where each pixel is in the world');
  assert(!fs.includes('#define ANIMAL_WATER') && !fs.includes('oceanUnveil') && !fs.includes('diveTone') && !fs.includes('uOceanKey') && !fs.includes('oceanCaustics('), 'the close-up must not take the water\'s look');
  assert(closeUp.uniforms.uStageKey === stage.uStageKey && closeUp.uniforms.uStageTime === stage.uStageTime && closeUp.uniforms.uStageCaustics === stage.uStageCaustics && closeUp.uniforms.uStageRim === stage.uStageRim, 'the close-up\'s uniforms are not the stage\'s shared ones');
  // (its key light starts as /inspect's camera first looks: in view space, up and to the left, toward the viewer's far side)
  const inspectCamera = new OrthographicCamera(); inspectCamera.position.set(0, 3.8, 9); inspectCamera.lookAt(0, .2, 0); inspectCamera.updateMatrixWorld();
  assert(stage.uStageKey.value.distanceTo(new Vector3(...ANIMAL_KEY).transformDirection(inspectCamera.matrixWorldInverse)) < 1e-9, 'the close-up\'s first key light is not as /inspect\'s camera first looks');
  console.log(`close-up: ${CLOSE_UP_KEY}, keyed by the stage's key light, its rim at ${CLOSE_UP.rim} of the water's, the stage's caustics; none of the water's look`);
  assert(animalLook('bottlenose-dolphin')[1] > animalLook('day-octopus')[1], 'a dolphin is glossier than an octopus');
  const body = new Mesh(new CircleGeometry(1, 8), dolphin);
  prepareUnderwater(body, ocean);
  const water = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
  body.material.onBeforeCompile(water, null);
  assert.deepEqual(water.uniforms.animalLook.value.toArray(), [...animalLook('bottlenose-dolphin')], 'the water\'s copy keeps the species\' look');
  assert.equal((water.fragmentShader.match(/float animalRim = 1\.0 - saturate\(/g) ?? []).length, 1, 'one rim, after the water\'s tint');
  console.log('animal look: species sheen kept from the close-up into the water, one rim, props untouched');
}

// The tuna school: one instanced material that swims in the vertex shader and shares the water's depth
// tint, refraction and haze; a runtime mesh within budget whose body normals point outward.
for (const lite of [false, true]) {
  const geometry = createTunaGeometry(lite), positions = geometry.attributes.position, normals = geometry.attributes.normal;
  const triangles = geometry.index.count / 3;
  assert(triangles <= (lite ? 90 : 180), `tuna${lite ? ' (lite)' : ''}: ${triangles} triangles`);
  for (let i = 0; i < positions.count; i++) {
    const p = new Vector3().fromBufferAttribute(positions, i), n = new Vector3().fromBufferAttribute(normals, i);
    assert(Math.abs(n.length() - 1) < 1e-4, 'tuna normals are unit length');
    assert(Math.abs(p.x) <= .15 && Math.abs(p.y) <= .22 && p.z >= -.51 && p.z <= .5, 'tuna fits its model space');
  }
  const material = createSchoolMaterial(ocean, lite);
  const shader = { uniforms: {}, vertexShader: ShaderLib.phong.vertexShader, fragmentShader: ShaderLib.phong.fragmentShader };
  material.onBeforeCompile(shader, null);
  assert(shader.vertexShader.includes('attribute vec4 swim'));
  assert(shader.vertexShader.includes('swim.y * swimAlong * swimAlong * sin(swim.x - swimAlong * 2.6)'));
  assert(shader.vertexShader.includes('modelMatrix * instanceMatrix * vec4(transformed, 1.0)'));
  assert.equal(shader.uniforms.uOceanTime, ocean.uOceanTime);
  assert(shader.fragmentShader.includes('oceanWaterColor(vOceanDepth)'));
  assert(shader.fragmentShader.includes('outgoingLight = mix(outgoingLight, uOceanCard, vOceanHaze * .60)'), 'the tuna must take .6 of the haze');
  // Keyed by the water's key light: the rim, and the Phong glint that flashes along a flank as a fish banks.
  assert(shader.fragmentShader.includes('float animalSunward = dot( normal, animalKey )') && shader.fragmentShader.includes('BRDF_BlinnPhong( ANIMAL_KEY,'), 'the tuna\'s glint is not the key light\'s');
  assert.equal(shader.uniforms.uOceanKey, ocean.uOceanKey, 'the tuna\'s key light is not the ocean\'s');
  // A glint bright and sharp enough to flash as a fish banks, over a back blue enough to read against the deep water.
  assert.equal(material.shininess, 40);
  assert.equal(material.specular.getHexString(), '3c4c5c');
  const colors = geometry.attributes.color, up = [];
  for (let i = 0; i < colors.count; i++) if (normals.getY(i) > .8 && Math.abs(positions.getZ(i)) < .3) up.push([colors.getX(i), colors.getY(i), colors.getZ(i)]);
  const back = up.reduce((sum, c) => sum.map((v, k) => v + c[k] / up.length), [0, 0, 0]);
  assert(back[2] > back[0] * 2.5 && .2126 * back[0] + .7152 * back[1] + .0722 * back[2] > .05, `tuna${lite ? ' (lite)' : ''}: back ${back.map((v) => v.toFixed(3))} not a readable blue`);
  if (lite) {
    assert(shader.vertexShader.includes('vOceanDepth = max(0.0, uOceanSurface - oceanWorld.y)'));
    assert(!shader.vertexShader.includes('uOceanSurface + oceanWave('), 'lite tuna still evaluate waves per vertex');
    assert(shader.fragmentShader.includes('uOceanOpacity.y * .40') && !shader.fragmentShader.includes('oceanUnveil'));
  } else {
    assert(shader.vertexShader.includes('uOceanSurface + oceanWave('));
    const unveil = shader.fragmentShader.indexOf('float oceanUnveil = ');
    assert(unveil > shader.fragmentShader.indexOf('#include <colorspace_fragment>') && shader.fragmentShader.slice(unveil, shader.fragmentShader.indexOf(';', unveil)).includes('smoothstep(0.0, .03, vOceanDepth)'), 'the tuna\'s unveil must come after the color conversion, under the surface only');
    assert(shader.fragmentShader.includes('(gl_FragColor.rgb - oceanUnveil * uOceanDeepDisplay)'));
  }
  assert.equal(material.customProgramCacheKey(), lite ? 'marine-school-v3-lite' : 'marine-school-v3');
  assert(!material.transparent, 'the school is opaque: one draw call, no sorting');
  material.dispose(); geometry.dispose();
  console.log(`tuna school${lite ? ' (lite)' : ''}: ${triangles} triangles, swim deformation, instanced water depth and shared uniforms verified`);
}

// The tuna school's tap target: one invisible oval over the school as the scene camera sees it (a
// phone-sized canvas, framed like SceneCamera), under every fish of a school that is together, not
// beside it, and behind every animal: one over the school is always nearer, and takes the tap.
{
  const width = 390, height = 362, raycaster = new Raycaster();
  const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, .1, 60);
  camera.position.set(0, 12, 6);
  camera.zoom = Math.min(width, height) / VIEW_SPAN;
  camera.lookAt(0, -.15, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const screen = (x, y, z) => { const p = new Vector3(x, y, z).project(camera); return new Vector2(p.x, p.y); };
  const hitsTarget = (point, objects) => { raycaster.setFromCamera(point, camera); return raycaster.intersectObjects(objects, true); };
  const motion = createMarineMotion([], 1, { school: true, seed: .5 });
  for (let i = 0; i < 1800; i++) motion.step(1 / 60, true);
  const school = motion.school, area = school.hitArea, pose = school.pose, hit = createSchoolHitArea();
  hit.update(area, camera);
  assert.equal(hit.mesh.visible, false, 'the tap target is never drawn');
  assert.equal(hit.mesh.geometry.index.count / 3, 24);
  // Far below the school, yet exactly under its middle on screen.
  assert(screen(area.x, area.y, area.z).distanceTo(screen(hit.mesh.position.x, hit.mesh.position.y, hit.mesh.position.z)) < 1e-4);
  let under = 0;
  for (let i = 0; i < school.size; i++) if (hitsTarget(screen(pose.x[i], pose.y[i], pose.z[i]), [hit.mesh]).length) under++;
  assert.equal(under, school.size, `${under} of ${school.size} fish under the tap target`);
  const across = area.across + .5, beside = screen(area.x + Math.cos(area.heading) * across, area.y, area.z - Math.sin(area.heading) * across);
  assert.equal(hitsTarget(beside, [hit.mesh]).length, 0, 'the tap target reaches beside the school');
  // Its size on screen, in points: the smallest is comfortable under a finger.
  const points = (a, b) => a.distanceTo(b) / 2 * width;
  const along = points(screen(area.x - Math.sin(area.heading) * area.along, area.y, area.z - Math.cos(area.heading) * area.along), screen(area.x + Math.sin(area.heading) * area.along, area.y, area.z + Math.cos(area.heading) * area.along));
  const wide = points(screen(area.x - Math.cos(area.heading) * area.across, area.y, area.z + Math.sin(area.heading) * area.across), screen(area.x + Math.cos(area.heading) * area.across, area.y, area.z - Math.sin(area.heading) * area.across));
  assert(Math.min(along, wide) >= 44, `tap target ${along.toFixed(0)} x ${wide.toFixed(0)} pt`);
  // A great white over the school: its body is hit first, the school's target only behind it.
  const great = new Group().add(clone((await loadModel('great-white-shark')).scene));
  great.position.set(area.x, -.94, area.z); great.rotation.set(0, area.heading + .6, 0, 'YXZ'); great.scale.setScalar(2.5);
  great.updateMatrixWorld(true);
  const [first, ...rest] = hitsTarget(screen(area.x, -.94, area.z), [great, hit.mesh]);
  assert(first && first.object !== hit.mesh && rest.some((h) => h.object === hit.mesh), 'the shark over the school must take the tap first');
  // And so for every animal, at the bottom of its dive, pitched and rolled any way (the sunfish
  // swims on its side), and larger than any is drawn.
  let lowest = Infinity;
  // (the deepest a dive goes: a sounder's sound-out, which comes on every second cycle, so two whole cycles of one)
  const bottom = Math.min(...Array.from({ length: 2 * DIVE_CYCLE * 10 + 1 }, (_, k) => sampleDive(k / 10, 0, 1, true).y));
  assert(bottom === SWIM_LEVEL - DIVE_DEPTH, `the deepest a sound-out goes is y ${bottom}, not a whole dive (${SWIM_LEVEL - DIVE_DEPTH})`);
  const deepest = bottom - .3;
  for (const name of MODELS) {
    const animal = new Group().add(clone((await loadModel(name)).scene));
    for (const pitch of [-.22, .22]) {
      for (let roll = -1.2; roll <= 1.21; roll += .3) {
        animal.position.set(0, deepest, 0); animal.rotation.set(pitch, 0, roll, 'YXZ'); animal.scale.setScalar(3);
        animal.updateMatrixWorld(true);
        lowest = Math.min(lowest, new Box3().setFromObject(animal, true).min.y);
      }
    }
  }
  assert(lowest > SCHOOL_HIT_DEPTH + 1, `an animal reaches y ${lowest.toFixed(2)}, too near the school's tap target at ${SCHOOL_HIT_DEPTH}`);
  hit.dispose();
  console.log(`tuna school tap target: ${along.toFixed(0)} x ${wide.toFixed(0)} pt over ${under}/${school.size} fish, missed beside the school, behind every animal (lowest reaches y ${lowest.toFixed(2)}, target at ${SCHOOL_HIT_DEPTH})`);
}

// Slender animals' tap targets (tap-target.ts): an invisible oval over the body, at least 28 pt across
// on a phone at the first level's zoom and at the last level's (the camera pulls back as the ocean
// grows), reaching beside the body but not far past the target, and moving with the animal: a dolphin
// pitched nose up, out of the water in a leap, is tapped on its body just the same, and so is one at the
// bottom of a deep pass (still drawn, darker below the others: ocean-depth.ts).
{
  const width = 390, height = 362, raycaster = new Raycaster();
  for (const level of [1, 6]) {
    const scale = oceanScale(level);
    const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, .1, 60);
    camera.position.set(0, 12, 6);
    camera.zoom = Math.min(width, height) / (VIEW_SPAN * scale);
    camera.lookAt(0, -.15, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const screen = (p) => { const v = p.clone().project(camera); return new Vector2(v.x, v.y); };
    const hits = (p, mesh) => { raycaster.setFromCamera(screen(p), camera); return raycaster.intersectObject(mesh).length > 0; };
    for (const name of ['bottlenose-dolphin', 'reef-fish', 'great-barracuda', 'golden-jellyfish']) {
      const size = MARINE_SIZE[name], instance = clone((await loadModel(name)).scene), target = tapTarget(instance, size, scale);
      assert(target, `${name}: slender, so it gets a tap target`);
      for (const [pitch, y] of [[0, -.8], [-1, .2], [.1, SWIM_LEVEL - PASS.depth * DIVE_DEPTH]]) {
        const group = new Group().add(instance);
        const mesh = new Mesh(new CircleGeometry(1, 16));
        mesh.visible = false;
        mesh.position.set(target.x, target.y, target.z); mesh.rotation.set(-Math.PI / 2, 0, 0); mesh.scale.set(target.halfWidth, target.halfLength, 1);
        group.add(mesh);
        group.position.set(1.4, y, .9); group.rotation.set(pitch, .7, 0, 'YXZ'); group.scale.setScalar(size);
        group.updateMatrixWorld(true);
        const middle = group.localToWorld(new Vector3(target.x, target.y, target.z));
        const side = (d) => group.localToWorld(new Vector3(target.x + d / size, target.y, target.z));
        assert(hits(middle, mesh), `${name}: a tap on the middle of its body misses (level ${level}, pitch ${pitch})`);
        assert(hits(side(MIN_TAP * scale - .04), mesh), `${name}: a tap just beside its body misses (level ${level}, pitch ${pitch})`);
        assert(!hits(side(MIN_TAP * scale + .3), mesh), `${name}: its tap target reaches too far (level ${level})`);
        if (pitch === 0) {
          const across = screen(side(-target.halfWidth * size)).distanceTo(screen(side(target.halfWidth * size))) / 2 * width;
          assert(across >= 28 - .5, `${name}: tap target ${across.toFixed(1)} pt across at level ${level}`);
          console.log(`${name} at level ${level}: tap target ${across.toFixed(0)} pt across, on the body, following it (pitched and in the air too)`);
        }
        group.remove(instance);
        mesh.geometry.dispose();
      }
    }
    // Large animals are tapped on their bodies alone.
    for (const name of ['whale-shark', 'reef-manta', 'great-white-shark']) assert.equal(tapTarget(clone((await loadModel(name)).scene), MARINE_SIZE[name], scale), null, `${name}: needs no tap target`);
    // Reef animals always have a simple shape (never every arm): at least 28 pt across, over the mantle and inner
    // arms, over the cuttlefish, and along the moray's front (the part out of its den).
    for (const name of REEF) {
      const size = MARINE_SIZE[name], target = tapTarget(clone((await loadModel(name)).scene), size, scale, TAP_SHAPES[name]);
      assert(target, `${name}: needs its tap shape`);
      const across = 2 * Math.min(target.halfWidth, target.halfLength) * size / (10.8 * scale) * Math.min(width, height);
      assert(across >= 28 - .5, `${name}: tap target ${across.toFixed(1)} pt across at level ${level}`);
      if (name === 'giant-moray') assert(target.z - target.halfLength < .05 && target.z + target.halfLength > .45, 'giant-moray: tap target misses its front');
      console.log(`${name} at level ${level}: tap shape ${across.toFixed(0)} pt across`);
    }
  }
}

// A model's tap target is measured once, on a clone at rest (tapTarget's `source`, animated-marine.tsx), however many animals are cloned from
// it and whatever the camera's pullback: the oval for a clone already on show (scaled and turned with its animal, where measuring it again would
// take its box in the world) and for another pullback is the one a freshly cloned animal gets.
{
  for (const name of ['bottlenose-dolphin', 'reef-fish', 'great-barracuda', 'golden-jellyfish', 'whale-shark', ...REEF]) {
    const source = await loadModel(name), size = MARINE_SIZE[name], shape = TAP_SHAPES[name];
    const prepared = () => { const copy = clone(source.scene); prepareUnderwater(copy, ocean, false, undefined); return copy; };
    for (const scale of [1, oceanScale(6), 2.5]) {
      const fresh = tapTarget(prepared(), size, scale, shape);
      assert.deepEqual(tapTarget(prepared(), size, scale, shape, source.scene), fresh, `${name}: the tap target of a model measured once differs from a fresh clone's (pullback ${scale})`);
      const placed = prepared(), group = new Group().add(placed);
      group.position.set(3.1, -.4, -2.2); group.rotation.set(.2, 1.1, 0, 'YXZ'); group.scale.setScalar(size); group.updateMatrixWorld(true);
      assert.deepEqual(tapTarget(placed, size, scale, shape, source.scene), fresh, `${name}: its tap target changed once the animal was on show (pullback ${scale})`);
    }
  }
  console.log('tap targets: measured once for each model, the same for a clone on show and at every pullback');
}

// A clone's bone textures (one for each skinned mesh's skeleton) are the clone's own and are freed with it (skeleton-dispose.ts).
{
  for (const name of ['bottlenose-dolphin', 'giant-moray', 'reef-fish', 'day-octopus']) {
    const source = await loadModel(name), copy = clone(source.scene), skeletons = [];
    copy.traverse((object) => { if (object.isSkinnedMesh) { object.skeleton.computeBoneTexture(); skeletons.push(object.skeleton); } });
    assert(skeletons.length > 0 && skeletons.every((skeleton) => skeleton.boneTexture), `${name}: a bone texture for each skeleton`);
    source.scene.traverse((object) => { if (object.isSkinnedMesh) assert(!skeletons.includes(object.skeleton), `${name}: the clone shares a skeleton with its model`); });
    disposeSkeletons(copy);
    assert(skeletons.every((skeleton) => skeleton.boneTexture === null), `${name}: a bone texture left behind`);
  }
  console.log('bone textures: freed with their clone, the model\'s own skeletons untouched');
}

// The Mangroves & Seagrass island's seagrass (seagrass-geometry.ts): within its triangle budget, every
// vertex finite, every blade standing on the seabed and wholly under the surface.
for (const level of [1, 6]) {
  for (const quality of ['full', 'lite']) {
    const tufts = seagrassTufts(level, SEAGRASS.tufts[quality]), geometry = buildSeagrassGeometry(tufts, SEAGRASS.blades[quality]);
    const position = geometry.getAttribute('position'), triangles = position.count / 3, budget = quality === 'full' ? 16000 : 4500;
    assert(triangles < budget, `seagrass (${quality}, level ${level}): ${triangles} triangles, over ${budget}`);
    let highest = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      assert(Number.isFinite(position.getX(i)) && Number.isFinite(y) && Number.isFinite(position.getZ(i)), `seagrass (${quality}): vertex ${i} is not finite`);
      highest = Math.max(highest, y);
    }
    assert(highest < OCEAN.surfaceLevel - SEAGRASS.clearance * .9, `seagrass (${quality}): a blade reaches ${highest.toFixed(3)}, above the water`);
    assert(tufts.length > SEAGRASS.tufts[quality] * .6, `seagrass (${quality}): only ${tufts.length} tufts`);
    if (level === 1) console.log(`seagrass (${quality}): ${tufts.length} tufts, ${triangles} triangles, tips under ${highest.toFixed(2)} (surface ${OCEAN.surfaceLevel})`);
    geometry.dispose();
  }
}

// The Kelp Forest's kelp (kelp-geometry.ts): within its triangle budget, every vertex finite and its
// sway attributes in range, the holdfasts on the seabed and the canopy floating at the surface.
for (const [quality, budget] of [['full', 21000], ['lite', 6500]]) {
  for (const level of [1, 4, 6]) {
    const plants = kelpPlants(level, KELP.plants[quality]);
    const geometry = buildKelpGeometry(plants, KELP_DETAIL[quality]);
    const position = geometry.getAttribute('position'), kelp = geometry.getAttribute('aKelp');
    const triangles = position.count / 3;
    assert(triangles < budget, `kelp (${quality}, level ${level}): ${triangles} triangles, over ${budget}`);
    let canopy = 0, lowest = Infinity, highest = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      assert(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `kelp (${quality}): vertex ${i} is not finite`);
      const [rise, runner, , flutter] = [kelp.getX(i), kelp.getY(i), kelp.getZ(i), kelp.getW(i)];
      assert(rise >= 0 && rise <= 1 && runner >= 0 && runner <= 1 && flutter >= 0 && flutter <= 1, `kelp (${quality}): vertex ${i} sways out of range`);
      lowest = Math.min(lowest, y); highest = Math.max(highest, y);
      if (runner > 0) {
        canopy++;
        assert(Math.abs(y - OCEAN.surfaceLevel) < .06, `kelp (${quality}): canopy vertex ${i} at ${y.toFixed(3)}, off the surface`);
      }
    }
    assert(canopy > 0, `kelp (${quality}): no canopy`);
    assert(lowest >= Math.min(...plants.map((p) => p.floor)) - .02, `kelp (${quality}): reaches below the seabed`);
    geometry.dispose();
    if (level === 1) console.log(`kelp (${quality}): ${plants.length} plants, ${triangles} triangles, ${lowest.toFixed(2)} to ${highest.toFixed(2)} (surface ${OCEAN.surfaceLevel})`);
  }
}
