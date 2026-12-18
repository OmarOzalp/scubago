import { useContext, useEffect, useMemo } from 'react';
import {
  BufferAttribute, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshLambertMaterial, Object3D, Sphere, Vector3, Vector4,
  type Camera, type OrthographicCamera,
} from 'three';
import type { Habitat } from '@/lib/home';
import { AMBIENT, ambientShoal, ambientView, STARTLE } from '@/lib/ambient-life';
import { createMovers, MOVERS, type Movers } from './kelp-movers';
import { OceanContext } from './ocean-context';
import { createOceanUniforms, OCEAN_SHADER_CHUNKS, surfaceOver, type OceanUniforms } from './ocean-mesh';
import { useSceneQuality } from './scene-quality';
import { costOff } from './cost-switches';
import { holdStill } from './static-matrix';
import { glsl, HAZE_SHARE, LITE_VEIL, underwaterTintGLSL, underwaterUnveilGLSL, underwaterVertexGLSL } from './underwater-material';

/**
 * A small fish, 10 triangles about its middle, a unit long: its snout at z = +.5, its forked tail at z = -.5, its back up (+y). A
 * diamond of a body (4 faces ahead of its widest, 4 behind), deep and plump enough to read as a speck of colour from above, and two
 * tail lobes. Indexed: 9 vertices a fish.
 */
export function createFishGeometry() {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([
    0, 0, .5, // snout
    0, .2, .04, .13, 0, .04, 0, -.17, .04, -.13, 0, .04, // its widest: back, right, belly, left
    0, 0, -.26, // the root of the tail
    0, .19, -.5, 0, 0, -.38, 0, -.19, -.5, // the tail's tips and fork
  ], 3));
  geometry.setIndex(new BufferAttribute(new Uint16Array([
    0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1,
    5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4,
    5, 6, 7, 5, 7, 8,
  ]), 1));
  return geometry;
}

/** The fish's uniforms: how many are drawn and how big (shown, Home's size, how far to the close-up size), the island's movers, and the surface over each cloud. */
type AmbientUniforms = ReturnType<typeof createAmbientUniforms>;
export const createAmbientUniforms = (movers: Movers = createMovers()) => ({
  uAmbientView: { value: new Vector4(AMBIENT.home.fish, AMBIENT.home.size, 0, 0) },
  uAmbientMovers: movers,
  uBait: { value: movers.bait }, uFlight: { value: movers.flight },
  uAmbientVeil: { value: Array.from({ length: AMBIENT.clouds }, () => new Vector4(0, 0, 0, 0)) },
});

/** The vertex GLSL that places a fish (after `#include <begin_vertex>`): the twin of ambientFishAt and startleAt (src/lib/ambient-life.ts). */
const FISH_GLSL = /* glsl */ `
  // Ranked out at this zoom: nothing (a point); the next to come in grows in.
  float fishGrow = clamp(uAmbientView.x - aFish.w, 0.0, 1.0);
  if (fishGrow <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // Milling round its cloud's middle, with surges, a little up and down.
  float fishPulse = .32 * sin(1.1 * uOceanTime + aCloud.x * 2.4);
  float fishTheta = aSwim.z + aSwim.w * (uOceanTime + fishPulse) + .12 * sin(.9 * uOceanTime + 2.0 * aSwim.z);
  float fishR = aSwim.x * (1.0 + .18 * sin(1.7 * uOceanTime + 3.0 * aSwim.z));
  vec3 fishAt = aFish.xyz + vec3(cos(fishTheta) * fishR, aSwim.y + .03 * sin(1.3 * uOceanTime + aSwim.z), sin(fishTheta) * fishR);
  // Banked into its turn (its back toward the cloud's middle), so a fish seen from above shows its flank as it goes round, and flashes.
  vec3 fishAhead = vec3(-sin(fishTheta), 0.0, cos(fishTheta)) * sign(aSwim.w);
  vec3 fishUp = vec3(0.0, ${glsl(Math.cos(AMBIENT.bank))}, 0.0) - vec3(cos(fishTheta), 0.0, sin(fishTheta)) * ${glsl(Math.sin(AMBIENT.bank))};
  // The shoal surges ahead, forks around the hunter and reforms over its
  // original feeding ground. Each fish keeps a side throughout the pass.
  if (uFlight.x + uFlight.y > .0 && distance(aFish.xz, uBait.xy) < .01) {
    float flank = mod(aFish.w, 2.0) < .5 ? -1.0 : 1.0;
    vec2 side = vec2(uBait.w, -uBait.z) * flank;
    float spread = uFlight.y * (.32 + .35 * fract(aSwim.z));
    vec2 escape = uBait.zw * uFlight.x * (.43 + .25 * fract(aSwim.z * 2.1)) + side * spread;
    fishAt.xz += escape;
    fishAt.y -= spread * (.12 + .28 * fract(aSwim.z * 3.0));
    fishAhead = normalize(fishAhead + vec3(escape.x, .08 * uFlight.y, escape.y) * 3.2);
    fishUp = normalize(mix(fishUp, vec3(.0, 1., .0), max(uFlight.x, uFlight.y)));
  }
  fishAt += ambientStartle(fishAt, aCloud.y);
  vec3 fishSide = cross(fishUp, fishAhead);
  // Its tail beats.
  vec3 fishBody = transformed;
  fishBody.x += .22 * sin(uOceanTime * (9.0 + 4.0 * fract(aSwim.z)) + aSwim.z) * max(0.0, -fishBody.z);
  float fishSize = mix(uAmbientView.y, aLook.w, uAmbientView.z) * fishGrow;
  transformed = fishAt + (fishSide * fishBody.x + fishUp * fishBody.y + fishAhead * fishBody.z) * fishSize;
  vFishTint = aLook.rgb;
  vFishVeil = uAmbientVeil[int(aCloud.x)];`;

const STARTLE_GLSL = /* glsl */ `
uniform vec4 uBait, uFlight;
uniform vec4 uAmbientMovers[AMBIENT_MOVERS * 2];
vec3 ambientStartle(vec3 p, float floorY) {
  vec3 push = vec3(0.0);
  for (int i = 0; i < AMBIENT_MOVERS; i++) {
    vec4 body = uAmbientMovers[i * 2], spine = uAmbientMovers[i * 2 + 1];
    // (an empty slot, or one of the reef's own animals, which the fish are used to: spine.w 0)
    if (body.w <= 0.0 || spine.w <= 0.0) continue;
    vec2 rel = p.xz - body.xz;
    vec2 away = rel - spine.xy * clamp(dot(rel, spine.xy), -spine.z, spine.z);
    float aside = length(away), gap = length(vec3(away.x, p.y - body.y, away.y));
    float reach = body.w + ${glsl(STARTLE.margin)};
    float amount = spine.w * (reach + ${glsl(STARTLE.clear)}) * (1.0 - smoothstep(0.0, 2.0 * reach, gap));
    vec2 outward = aside > 1e-4 ? away / aside : vec2(-spine.y, spine.x);
    push += vec3(outward.x, -${glsl(STARTLE.down)}, outward.y) * amount;
  }
  push.y = max(push.y, min(0.0, floorY + ${glsl(AMBIENT.above)} - p.y));
  return push;
}`;

/**
 * The fish's material: Lambert, flat shaded (so a turning fish glints), placed and swimming in the vertex shader on the island's water
 * clock (so they still when it does), in the island's water like the animals (the same depth tint, refraction, lite surface tint, share of
 * the haze and, at full quality, unveil, from the surface over each cloud, more of it than an animal takes: AMBIENT.unveil; so they keep
 * their colour over the deep). Opaque: one draw.
 */
export function createAmbientMaterial(ocean: OceanUniforms, lite = false, uniforms: AmbientUniforms = createAmbientUniforms()) {
  const material = new MeshLambertMaterial({ color: '#ffffff', flatShading: true, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ocean, uniforms);
    shader.vertexShader = `#define AMBIENT_MOVERS ${MOVERS}\nattribute vec4 aFish;\nattribute vec4 aSwim;\nattribute vec4 aLook;\nattribute vec2 aCloud;
uniform vec4 uAmbientView;\nuniform vec4 uAmbientVeil[${AMBIENT.clouds}];\nuniform float uOceanSurface;\nuniform float uOceanDistortion;\nuniform vec2 uOceanEdge;
varying vec3 vFishTint;\nvarying vec4 vFishVeil;\nvarying float vOceanDepth;\nvarying float vOceanHaze;\n${OCEAN_SHADER_CHUNKS.waves}\n${STARTLE_GLSL}\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>${FISH_GLSL}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 oceanWorld = modelMatrix * vec4(transformed, 1.0);${underwaterVertexGLSL(lite)}`);
    shader.fragmentShader = `uniform vec4 uOceanUnderwater;\nuniform vec3 uOceanCard;\nuniform vec2 uOceanOpacity;\nvarying vec3 vFishTint;\nvarying vec4 vFishVeil;\nvarying float vOceanDepth;\nvarying float vOceanHaze;\n${OCEAN_SHADER_CHUNKS.color}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', '#include <color_fragment>\n        diffuseColor.rgb *= vFishTint;')
      .replace('#include <opaque_fragment>', `${underwaterTintGLSL(lite, glsl(LITE_VEIL))}
        outgoingLight = mix(outgoingLight, uOceanCard, vOceanHaze * ${glsl(HAZE_SHARE)});
        #include <opaque_fragment>`)
      // (the surface over each fish's cloud, worked out on the CPU: vFishVeil)
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>${lite ? '' : underwaterUnveilGLSL(glsl(AMBIENT.unveil), 'vFishVeil.a', 'vFishVeil.rgb')}`);
  };
  material.customProgramCacheKey = () => (lite ? 'ambient-fish-v2-lite' : 'ambient-fish-v2');
  return material;
}

/**
 * An island's ambient fish (src/lib/ambient-life.ts): `count` of them (ambientPopulation; never mounted with none), in clouds round its
 * coral heads, its wreck, its kelp, its walls or its mangroves, in one instanced draw. How many are drawn, and how big, follows the
 * camera's zoom as each frame draws them (Home's few in tight clouds, the rest coming in as the explorer zooms close); they scatter for
 * the animals swimming by (`movers`, the island's). Scenery only: never tapped, left out of the picture kept for the next launch,
 * and culled with the island's water out of view.
 */
export function AmbientFish({ habitat, level, count, movers }: { habitat: Habitat; level: number; count: number; movers: Movers }) {
  const ocean = useContext(OceanContext);
  const lite = useSceneQuality() === 'lite';
  const view = useMemo(() => {
    const water = ocean ?? createOceanUniforms();
    const shoal = ambientShoal(habitat, level, count), n = shoal.fish.length;
    const geometry = createFishGeometry();
    const fish = new Float32Array(n * 4), swim = new Float32Array(n * 4), look = new Float32Array(n * 4), cloud = new Float32Array(n * 2), color = new Color();
    shoal.fish.forEach((f, i) => {
      const c = shoal.clouds[f.cloud];
      fish.set([c.x, c.y, c.z, f.rank], i * 4);
      swim.set([f.radius, f.rise, f.phase, f.turn], i * 4);
      color.set(f.color);
      look.set([color.r, color.g, color.b, f.size], i * 4);
      cloud[i * 2] = f.cloud; cloud[i * 2 + 1] = c.floor;
    });
    geometry.setAttribute('aFish', new InstancedBufferAttribute(fish, 4));
    geometry.setAttribute('aSwim', new InstancedBufferAttribute(swim, 4));
    geometry.setAttribute('aLook', new InstancedBufferAttribute(look, 4));
    geometry.setAttribute('aCloud', new InstancedBufferAttribute(cloud, 2));
    geometry.instanceCount = n;
    // Their bounds: every cloud, with room for the mill and a scatter.
    const middle = new Vector3();
    shoal.clouds.forEach((c) => middle.add(new Vector3(c.x, c.y, c.z)));
    middle.divideScalar(Math.max(1, shoal.clouds.length));
    const reach = shoal.clouds.reduce((most, c) => Math.max(most, middle.distanceTo(new Vector3(c.x, c.y, c.z)) + c.inner), 0);
    geometry.boundingSphere = new Sphere(middle, reach + 1.6);
    const uniforms = createAmbientUniforms(movers);
    const material = createAmbientMaterial(water, lite, uniforms);
    const mesh = new Mesh(geometry, material);
    mesh.name = 'ambient-fish';
    mesh.renderOrder = 1;
    mesh.raycast = () => {};
    // Left out of the picture kept for the next launch, as the animals are (scene-snapshot.ts).
    mesh.userData.hideInPicture = true;
    // (left out by a measuring switch: cost-switches.ts)
    mesh.visible = !costOff('fish');
    holdStill(mesh);
    // Before each draw: how many at this zoom (points a unit), and (full quality, when the depth under the water is new) the surface over each cloud.
    let veiled: unknown = undefined;
    const seen = { shown: 0, near: 0 };
    mesh.onBeforeRender = (_renderer, _scene, camera: Camera) => {
      const zoom = (camera as OrthographicCamera).isOrthographicCamera ? (camera as OrthographicCamera).zoom : AMBIENT.zoom.from;
      ambientView(zoom, n, seen);
      const v = uniforms.uAmbientView.value;
      v.x = seen.shown; v.z = seen.near;
      // (the fish are in rank order, and one ranked out at this zoom draws nothing: only those that draw are sent, Home's few of them)
      geometry.instanceCount = Math.min(n, Math.ceil(seen.shown));
      if (lite || veiled === water.uOceanDepthMap.value) return;
      veiled = water.uOceanDepthMap.value;
      const m = mesh.matrixWorld.elements;
      shoal.clouds.forEach((c, i) => surfaceOver(water, m[12] + c.x, m[14] + c.z, uniforms.uAmbientVeil.value[i]));
    };
    return { mesh, geometry, material };
  }, [habitat, level, count, movers, ocean, lite]);
  useEffect(() => () => { view.geometry.dispose(); view.material.dispose(); }, [view]);
  return <primitive object={view.mesh} />;
}

/** The warm-up's stand-in (warm-specimens.ts): the same material on one fish. */
export function ambientSpecimen(ocean: OceanUniforms, lite: boolean): Object3D {
  const geometry = createFishGeometry();
  geometry.setAttribute('aFish', new InstancedBufferAttribute(new Float32Array(4), 4));
  geometry.setAttribute('aSwim', new InstancedBufferAttribute(new Float32Array(4), 4));
  geometry.setAttribute('aLook', new InstancedBufferAttribute(new Float32Array(4), 4));
  geometry.setAttribute('aCloud', new InstancedBufferAttribute(new Float32Array(2), 2));
  geometry.instanceCount = 1;
  return new Mesh(geometry, createAmbientMaterial(ocean, lite));
}
