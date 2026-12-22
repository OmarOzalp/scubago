import { BufferGeometry, Float32BufferAttribute, Material, Matrix3, Object3D, Vector2, Vector3, Vector4, type Color, type Mesh, type Texture } from 'three';
import { OCEAN, waveSlope } from '@/lib/ocean';
import { animalRimGLSL, gradeOf, lookUniform, NO_GRADE, shadeAnimal, type AnimalLook } from './animal-shading';
import { plainSkin, skinColors } from './marine-colors';
import { createOceanUniforms, hazeGLSL, OCEAN_SHADER_CHUNKS, oceanSlopeTerms, surfaceOver, type OceanUniforms } from './ocean-mesh';

/**
 * Vertex GLSL, after `#include <project_vertex>` with the vertex's world position in
 * `oceanWorld`: its depth below the moving surface, a slight refraction shift for deeper
 * vertices (full quality only; lite measures from the calm surface level), and the top and
 * bottom haze. Shared with the tuna school (school-material.ts) and the kelp. `slope` is the
 * waves' slope for the shift (GLSL vec2): read at each vertex's own place, or one for a whole
 * animal (worked out on the CPU once a draw: prepareUnderwater), so the waves move it as one
 * rather than bending a long body along its length.
 */
export const underwaterVertexGLSL = (lite: boolean, slope = 'oceanSlope(oceanWorld.xz)') => `${lite ? `
              vOceanDepth = max(0.0, uOceanSurface - oceanWorld.y);` : `
              // Depth below the moving surface; the waves bend the view of deeper animals a little more.
              vOceanDepth = max(0.0, uOceanSurface + oceanWave(oceanWorld.xz).y - oceanWorld.y);
              vec2 oceanShift = ${slope} * (uOceanDistortion * vOceanDepth);
              mvPosition.xyz += (viewMatrix * vec4(oceanShift.x, 0.0, oceanShift.y, 0.0)).xyz;
              gl_Position = projectionMatrix * mvPosition;`}
              // The same haze as the water at the top and bottom of the view.
              vOceanHaze = ${hazeGLSL('abs(gl_Position.y / gl_Position.w)')};`;

/**
 * How much of the surface layer's veil an animal under it takes back out of itself (full quality: underwaterUnveilGLSL), and so how
 * much less of the lite tier's own veil it takes (OCEAN.underwater.unveil). About .6: enough that its markings read through the blue,
 * little enough that it is seen in the water rather than laid on top of it.
 */
export const UNVEIL = OCEAN.underwater.unveil;
/** How much of the view's top and bottom haze an animal takes (the water takes all of it): it stays in sight round the whole island. */
export const HAZE_SHARE = OCEAN.underwater.hazeShare;
/** The lite tier's surface tint over an animal, as a share of the surface's opacity (props keep the whole of it, LITE_VEIL_PROP). */
export const LITE_VEIL = .4, LITE_VEIL_PROP = .85;
/** A tuning number as a GLSL float literal, as the shaders write them ('.6' as '.60'). */
export const glsl = (value: number) => value.toFixed(2).replace(/^0\./, '.');

/**
 * Fragment GLSL, before `#include <opaque_fragment>`: deeper water softens the color (less
 * saturation, more of the water's own tone), plus the surface's tint in lite quality, where the
 * ocean has no separate surface layer drawn on top (`veil`, GLSL: how much of the surface's opacity it
 * takes; LITE_VEIL_PROP for the kelp and seagrass, as before). `water` (GLSL) is how much of the water's
 * own tone it takes (an animal's model's: its grade, AnimalGrade; all of it if not given). Shared with the tuna school.
 */
export const underwaterTintGLSL = (lite: boolean, veil = glsl(LITE_VEIL_PROP), water?: string) => `
              // Deeper water softens the animal: less saturation and more of the water's own color.
              vec3 oceanTone = oceanWaterColor(vOceanDepth);
              float oceanMurk = 1.0 - exp(-max(0.0, vOceanDepth - uOceanUnderwater.x) / uOceanUnderwater.y);
              outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.2126, .7152, .0722))), uOceanUnderwater.w * oceanMurk);
              outgoingLight = mix(outgoingLight, oceanTone, uOceanUnderwater.z * oceanMurk${water ? ` * ${water}` : ''});${lite ? `
              // The surface layer's own tint (the full ocean draws it over the animals as a separate pass),
              // below the surface only: a dolphin's fin breaking it stays clear, as in full quality.
              outgoingLight = mix(outgoingLight, oceanWaterColor(1.8), uOceanOpacity.y * ${veil} * smoothstep(0.0, .03, vOceanDepth));` : ''}`;

/**
 * Fragment GLSL, after `#include <colorspace_fragment>` (full quality only): the unveil. The surface layer (ocean-mesh.ts) is blended over
 * everything under it afterwards, veiling an animal in about its opacity of the water's colour; laid out stronger here by UNVEIL of that
 * veil, `(c - v S) / (1 - v)`, the animal comes through it with most of its own colour. Only under the surface: a dolphin's leap, a whale's
 * back as it breathes or a fin breaking the surface are not under the surface layer (it is depth tested), so they take none and keep their
 * true colour with no halo. Less of it in the haze, where the surface fades out, and none for a prop (`look` 0). `opacity` and `color` are
 * GLSL: the surface's opacity over the animal and its colour there as display values, worked out on the CPU (an animal's own patch of
 * surface, `diveVeil`: surfaceOver in ocean-mesh.ts; the tuna school's, the open water's: uOceanDeepDisplay).
 * Needs `vOceanDepth` and `vOceanHaze`. Shared with the tuna school, for any animal under the surface layer.
 */
export const underwaterUnveilGLSL = (look: string, opacity: string, color: string) => `
              // Unveiled under the surface: what the surface layer drawn over it will take away, laid on beforehand.
              float oceanUnveil = ${glsl(UNVEIL)} * (1.0 - vOceanHaze) * ${look} * smoothstep(0.0, .03, vOceanDepth) * ${opacity};
              gl_FragColor.rgb = max(vec3(0.0), (gl_FragColor.rgb - oceanUnveil * ${color}) / (1.0 - oceanUnveil));`;

/**
 * Fragment GLSL, before the water's tint (full quality only): the caustics' moving light on what faces up, near the surface
 * (fading with depth below it, OCEAN.caustics), lighting the surface's own color. Needs `vOceanXZ` (world x and z), `normal`
 * and `animalUp` (animal-shading.ts) in scope. Shared with the tuna school.
 */
export const underwaterCausticsGLSL = /* glsl */ `
              if (uOceanCaustics.x > 0.0) {
                float caustic = oceanCaustics(vOceanXZ, uOceanTime) * exp(-vOceanDepth / uOceanCaustics.w) * smoothstep(-.2, .7, dot(normal, animalUp));
                outgoingLight += diffuseColor.rgb * (uOceanCaustics.x * 1.1 * caustic);
              }`;

/**
 * Fragment GLSL, after the water's tint: the animals' rim (animal-shading.ts) in a pale tint of the island's shallow water, less of
 * it the murkier the water it is seen through. Shared with the tuna school.
 */
export const underwaterRimGLSL = animalRimGLSL('mix(uOceanShallow, vec3(1.0), .55)', '1.0 - .5 * oceanMurk');

/**
 * The reef's animals and rocks (reef-life.ts) draw a little differently. `bias` (world units) puts
 * them that much farther back in depth than they are, so an open-water animal passing over the reef
 * is never hidden by an animal or rock on the bottom (as it never is by the seabed itself), while the
 * reef's own animals and rocks still hide one another as they should. An animal can be partly out
 * of sight in a den (setHide: shares of its length from the tail and from the head), have dark bands run over it (setCloud) and take on a
 * color state (setTone: brightness, saturation and contrast about its own average). `seabed` (0 to 1)
 * tints a rock toward the water above it as the seabed's props are, rather than like an animal.
 */
export type ReefLook = { bias: number; seabed?: number; sway?: boolean };
/**
 * The anemones' tentacles swaying in the swell (reef-anemone.tsx), in the vertex shader on the island's water clock: each vertex by
 * how much it sways (`aSway`: 0 at a tentacle's root, 1 at its tip) and its tentacle's phase (`aPhase`), a slow swell setting the whole
 * crown leaning one way and back and each tentacle waving a little on its own. Only in the anemones' own program (`ReefLook.sway`:
 * ANEMONE_SWAY, its own cache key), so no animal, coral head or wreck carries a line of it.
 */
export const ANEMONE_SWAY = .022;
const ANEMONE_SWAY_GLSL = /* glsl */ `
              // The anemone's tentacles in the swell (ANEMONE_SWAY).
              float anemoneSwell = sin(uOceanTime * .45);
              transformed.x += aSway * ${ANEMONE_SWAY} * (.8 * anemoneSwell + .6 * sin(uOceanTime * 1.3 + aPhase));
              transformed.z += aSway * ${ANEMONE_SWAY} * (.4 * anemoneSwell + .6 * cos(uOceanTime * 1.1 + aPhase * 1.7));`;
/**
 * How far back (world units) the reef's animals and rocks on the bottom are drawn: enough to pass
 * behind any open-water animal over them, even one on its way down into a dive.
 */
export const FLOOR_BIAS = 1;

/**
 * Animals share the island's water: below the moving surface they take on its
 * color and lose a little saturation with depth, waves refract them slightly (the
 * whole animal together, never bending its body), and they fade head-first when
 * they dive out of sight. Bind-pose length
 * coordinates travel with the skin, keeping the fade attached to the animal.
 *
 * `lite` (software-rendered GPUs) measures depth from the calm surface level with
 * no wave math per vertex, and lays the surface's tint over the animal here,
 * because the lite ocean has no separate surface layer drawn on top.
 *
 * With the parsed model a clone came from as `source`, where along its body each vertex is (and its average shade) is measured once
 * for every clone of it (`measured`): under an interpreter that is most of the cost of an animal joining a scene.
 */
/**
 * Each parsed model's measures (see prepareUnderwater's `source`): its average shade (over its vertices, and over its back by area), and where
 * along its body each vertex of each mesh is.
 */
const measured = new WeakMap<object, { luma: number; colors: number; back: number; backArea: number; along: Float32Array[] }>();

export function prepareUnderwater(instance: Object3D, ocean: OceanUniforms = createOceanUniforms(), lite = false, reef?: ReefLook, source?: object) {
  const depth = { value: 0 };
  const surfacing = { value: 0 };
  // Reef animals only: in-den cut (from the tail, from the head), color state (brightness, saturation, contrast, its average), depth bias, seabed tint.
  const hide = { value: new Vector4(0, 0, 0, 0) }, tone = { value: new Vector4(1, 1, 1, .2) };
  const bias = { value: reef?.bias ?? 0 }, seabed = { value: reef?.seabed ?? 0 };
  // One program for every animal, reef or open water: the reef's extra work is skipped (not merely neutral) when this is 0, so an
  // open-water animal comes out exactly as it did with a program of its own. (The anemones' sway is a program of its own.)
  const reefOn = { value: reef ? 1 : 0 }, sway = !!reef?.sway;
  let luma = 0, colors = 0, back = 0, backArea = 0;
  const materials = new Map<Material, Material>();
  const geometries: BufferGeometry[] = [];
  const meshes: Mesh[] = [];
  const point = new Vector3(), edge = new Vector3(), normal = new Vector3(), normalMatrix = new Matrix3();
  let tail = Infinity, head = -Infinity;
  instance.updateMatrixWorld(true);
  const known = source ? measured.get(source) : undefined;
  instance.traverse((object) => {
    // Checked by flag, not instanceof, so meshes built by another copy of three.js qualify too
    // (the Node verification scripts load one for the asset loader and one for this module).
    if (!(object as Mesh).isMesh) return;
    const mesh = object as Mesh;
    meshes.push(mesh);
    if (known) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      tail = Math.min(tail, point.z); head = Math.max(head, point.z);
    }
    // A reef animal's color states work about the model's average shade (its skin's and vertex colors times its material's color); any other animal's
    // grade about the average shade of its back, by area (what the camera above it sees), so that the contrast that parts its markings
    // never dims the body under them (a whale shark's many small spots, or a whitetip's white tips and belly, would pull a vertex average up).
    const tint = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Material & { color?: Color; map?: Texture | null }, color = skinColors(mesh.geometry, tint?.map);
    const [r, g, b] = tint?.color ? [.2126 * tint.color.r, .7152 * tint.color.g, .0722 * tint.color.b] : [.2126, .7152, .0722];
    if (!color) return;
    for (let i = 0; i < color.length; i += 3) { luma += r * color[i] + g * color[i + 1] + b * color[i + 2]; colors++; }
    const normals = mesh.geometry.attributes.normal, index = mesh.geometry.index;
    if (!normals) return;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const corner = (t: number) => (index ? index.getX(t) : t), count = index ? index.count : positions.count;
    for (let t = 0; t + 2 < count; t += 3) {
      const i = corner(t), j = corner(t + 1), k = corner(t + 2);
      const up = (normal.fromBufferAttribute(normals, i).applyMatrix3(normalMatrix).normalize().y + normal.fromBufferAttribute(normals, j).applyMatrix3(normalMatrix).normalize().y
        + normal.fromBufferAttribute(normals, k).applyMatrix3(normalMatrix).normalize().y) / 3;
      if (up < .5) continue;
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      edge.fromBufferAttribute(positions, j).applyMatrix4(mesh.matrixWorld).sub(point);
      normal.fromBufferAttribute(positions, k).applyMatrix4(mesh.matrixWorld).sub(point);
      const area = edge.cross(normal).length();
      const shade = (n: number) => r * color[n * 3] + g * color[n * 3 + 1] + b * color[n * 3 + 2];
      back += area * (shade(i) + shade(j) + shade(k)) / 3; backArea += area;
    }
  });
  if (known) ({ luma, colors, back, backArea } = known);
  if (colors) tone.value.w = reef || !backArea ? luma / colors : back / backArea;
  // The model's grade (an animal's material carries its look, and so its grade: animal-shading.ts), the color state's starting point.
  let grade = NO_GRADE;
  for (const mesh of meshes) for (const material of [mesh.material].flat()) if (grade === NO_GRADE) grade = gradeOf((material.userData as { animalLook?: AnimalLook }).animalLook);
  const setTone = (brightness: number, saturation: number, contrast: number) => { tone.value.x = brightness * grade[2]; tone.value.y = saturation * grade[0]; tone.value.z = contrast * grade[1]; };
  setTone(1, 1, 1);
  // (and how much of the water's own colour it takes with depth)
  const water = { value: grade[3] };
  // Full quality: the waves' slope at the animal's middle, worked out once a draw on the CPU (as the shader did at every vertex, the same number each time).
  const slope = { value: new Vector2() }, waves = lite ? null : oceanSlopeTerms(ocean);
  // Full quality: the surface layer over the animal's middle (its colour, display values, and opacity), for its unveil, worked out with the slope.
  const veil = { value: surfaceOver(ocean, 0, 0, new Vector4()) };
  const middle = (mesh: Mesh) => point.setFromMatrixPosition(mesh.matrixWorld);
  const first = meshes.length ? middle(meshes[0]).clone() : point.clone();
  const apart = meshes.some((mesh) => middle(mesh).distanceToSquared(first) > 1e-12);
  const alongs: Float32Array[] = [];
  meshes.forEach((object, m) => {
    const geometry = object.geometry.clone();
    geometries.push(geometry);
    const positions = geometry.attributes.position;
    let along = known?.along[m];
    if (!along) {
      along = new Float32Array(positions.count);
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
        along[i] = (point.z - tail) / Math.max(head - tail, .0001);
      }
    }
    alongs.push(along);
    geometry.setAttribute('diveAlong', new Float32BufferAttribute(along, 1));
    object.geometry = geometry;
    const own = (source: Material) => {
      if (!materials.has(source)) {
        const material = source.clone();
        // (what has no painted skin takes a plain one, so every animal and prop shares one program)
        if ('map' in material) material.map ??= plainSkin();
        material.transparent = true;
        material.forceSinglePass = true;
        // The animals' own light (animal-shading.ts): an animal's look comes with its material (animalMaterial); a rock's is none.
        const look = lookUniform(material.userData);
        material.onBeforeCompile = (shader) => {
          // The water's uniforms are shared objects, so every animal follows the same waves and palette.
          Object.assign(shader.uniforms, ocean, { diveDepth: depth, surfacing, diveReef: reefOn, diveHide: hide, diveTone: tone, diveWater: water, diveBias: bias, diveSeabed: seabed, diveSlope: slope, diveVeil: veil });
          shadeAnimal(shader, look, false, true);
          shader.vertexShader = `${sway ? '#define ANEMONE_SWAY\nattribute float aSway;\nattribute float aPhase;\n' : ''}attribute float diveAlong;\nuniform float diveDepth;\nuniform float surfacing;\nuniform vec2 diveSlope;\nuniform float uOceanSurface;\nuniform float uOceanDistortion;\nuniform vec2 uOceanEdge;
varying float submersion;\nvarying float vOceanDepth;\nvarying float vOceanHaze;\n${OCEAN_SHADER_CHUNKS.waves}\n${shader.vertexShader}`
            .replace('#include <begin_vertex>', `#include <begin_vertex>${sway ? ANEMONE_SWAY_GLSL : ''}
              // The fade waits until the dive is under way, so the animal first sinks into the blue.
              float diveFade = clamp((diveDepth - .2) / .8, 0.0, 1.0);
              submersion = smoothstep(0.0, .45, diveFade * 1.45 - (1.0 - diveAlong));
              float emergence = smoothstep(0.0, .45, (1.0 - diveFade) * 1.45 - (1.0 - diveAlong));
              submersion = mix(submersion, 1.0 - emergence, surfacing);`)
            .replace('#include <project_vertex>', `#include <project_vertex>
              vec4 oceanWorld = modelMatrix * vec4(transformed, 1.0);${underwaterVertexGLSL(lite, 'diveSlope')}
              // Reef: drawn farther back than it is (see ReefLook), and where along its body each fragment is.
              if (diveReef > .5) gl_Position.z -= projectionMatrix[2][2] * diveBias * gl_Position.w;
              vDiveAlong = diveAlong;${lite ? '' : `
              vOceanXZ = oceanWorld.xz;`}`);
          shader.vertexShader = `uniform float diveReef;\nuniform float diveBias;\nvarying float vDiveAlong;\n${lite ? '' : 'varying vec2 vOceanXZ;\n'}${shader.vertexShader}`;
          shader.fragmentShader = `uniform float diveReef;\nuniform vec4 diveHide;\nuniform vec4 diveTone;\nuniform float diveWater;\nuniform float diveSeabed;\nuniform vec3 uOceanSeabed;\nvarying float vDiveAlong;\n${shader.fragmentShader}`
            .replace('#include <color_fragment>', `#include <color_fragment>
              if (diveReef > .5) {
                // The part of it inside a den is out of sight.
                if (vDiveAlong < diveHide.x || vDiveAlong > 1.0 - diveHide.y) discard;
                // Dark bands running over a cuttlefish or an octopus, its skin pale between them.
                diffuseColor.rgb *= 1.0 + diveHide.w * (.18 - .8 * smoothstep(.62, .3, abs(fract(vDiveAlong * 1.5 - diveHide.z) - .5) * 2.0));
              }
              // Its model's grade (animal-shading.ts), with a reef animal's color state: saturation, then contrast about its average shade, then brightness.
              float toneLuma = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
              diffuseColor.rgb = max(vec3(0.0), (mix(vec3(toneLuma), diffuseColor.rgb, diveTone.y) - diveTone.w) * diveTone.z + diveTone.w) * diveTone.x;`);
          shader.fragmentShader = `uniform vec4 uOceanUnderwater;\nuniform vec3 uOceanCard;\nuniform vec2 uOceanOpacity;\nvarying float submersion;\nvarying float vOceanDepth;\nvarying float vOceanHaze;\n${OCEAN_SHADER_CHUNKS.color}\n${lite ? '' : `uniform float uOceanTime;\nuniform vec4 diveVeil;\nvarying vec2 vOceanXZ;\n${OCEAN_SHADER_CHUNKS.caustics}\n`}${shader.fragmentShader}`
            .replace('#include <opaque_fragment>', `${lite ? '' : underwaterCausticsGLSL}${underwaterTintGLSL(lite, `mix(${glsl(LITE_VEIL_PROP)}, ${glsl(LITE_VEIL)}, animalLook.x)`, 'diveWater')}
              // A reef rock takes on the water above it like the seabed's props.
              if (diveReef > .5) outgoingLight = mix(outgoingLight, oceanWaterColor(vOceanDepth), diveSeabed * (1.0 - exp(-max(0.0, vOceanDepth - .15) / uOceanSeabed.x)));${underwaterRimGLSL}
              outgoingLight = mix(outgoingLight, oceanTone, submersion * .8);
              // (an animal takes only some of the haze; a prop, on the bottom with the seabed, all of it)
              outgoingLight = mix(outgoingLight, uOceanCard, vOceanHaze * mix(1.0, ${glsl(HAZE_SHARE)}, animalLook.x));
              diffuseColor.a *= 1.0 - submersion;
              if (diffuseColor.a < .005) discard;
              #include <opaque_fragment>`)
            // (the surface over this animal: diveVeil, worked out before each draw)
            .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>${lite ? '' : underwaterUnveilGLSL('animalLook.x', 'diveVeil.a', 'diveVeil.rgb')}`);
        };
        material.customProgramCacheKey = () => `marine-ocean-water-v7${lite ? '-lite' : ''}${sway ? '-anemone' : ''}`;
        materials.set(source, material);
      }
      return materials.get(source)!;
    };
    object.material = Array.isArray(object.material) ? object.material.map(own) : own(object.material);
    object.renderOrder = 1;
    if (waves) {
      // Read just before each draw of it, at this mesh's own middle, where the shader read it: every mesh of an animal's model has the
      // same middle, so the materials its meshes share always hold the slope of the one being drawn (three.js uploads a material's
      // uniforms only when the material changes). Parts placed apart that share a material (a reef creature's) read it at their whole's middle instead.
      const before = object.onBeforeRender, plain = before === Object3D.prototype.onBeforeRender, at = apart ? instance : object;
      object.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
        const m = at.matrixWorld.elements;
        waveSlope(waves, m[12], m[14], ocean.uOceanTime.value, slope.value);
        surfaceOver(ocean, m[12], m[14], veil.value);
        if (!plain) before.call(this, renderer, scene, camera, geometry, material, group);
      };
    }
  });
  if (source && !known) measured.set(source, { luma, colors, back, backArea, along: alongs });
  return {
    depth, surfacing, setDepth: (value: number, rising = false) => { depth.value = value; surfacing.value = rising ? 1 : 0; },
    /** Reef animals: how much of it is inside a den, from the tail and from the head (shares of its length). */
    setHide: (rear: number, front: number) => { hide.value.x = rear; hide.value.y = front; },
    /** Reef animals: the dark bands running over it from tail to head (a cuttlefish's passing cloud): how many have gone by, and how strong they are (0 to 1). */
    setCloud: (gone: number, strength: number) => { hide.value.z = gone; hide.value.w = strength; },
    /** Reef animals: its color state (1, 1, 1 is its own coloring), on top of its model's grade. */
    setTone,
    dispose: () => {
    materials.forEach((material) => material.dispose());
    geometries.forEach((geometry) => geometry.dispose());
  } };
}
