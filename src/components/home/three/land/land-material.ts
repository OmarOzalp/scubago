import { Color, DataTexture, LinearFilter, MeshLambertMaterial, RGFormat, UnsignedByteType, Vector4, type Material, type WebGLProgramParametersWithUniforms } from 'three';
import type { LandShade } from '@/lib/land-pack';
import type { OceanUniforms } from '../ocean-mesh';

/**
 * How the islands' land is drawn (made by scripts/art/land, read by land-assets.ts). Three materials for everything on every island, each one
 * program with its island's colours as uniforms:
 *
 * - the ground: sand, grass, dark soil and rock laid over each other by the shares its corners carry, their edges broken up and their surface
 *   given grain by one small repeating tile (ocean-ripples.ts' ground), under the sun and sky that reach it past the trees (its shade map);
 * - what grows: a few plants drawn many times over (instanced), moving in the wind;
 * - what is built: plain painted surfaces, the light on them worked out ahead of time.
 *
 * Clouds drift over all three alike, and over the water (CLOUD_GLSL).
 */
type Water = Pick<OceanUniforms, 'uOceanTime' | 'uOceanGround' | 'uOceanSurface'>;

/** What an island's ground is made of: its sand (dry, and damp at the tide line), grass in two shades, the soil under its trees and its rock in two shades. */
export type LandPalette = { sand: string; damp: string; grass: readonly [string, string]; soil: string; rock: readonly [string, string] };

/** GLSL: how much of the sun the clouds let through at a place in the world (1 most of the time; a soft shadow drifting by with the wind). Needs uOceanGround and uOceanTime. */
export const CLOUD_GLSL = /* glsl */ `
float cloudAt(vec2 xz) {
  vec2 p = xz * .021 + vec2(.0021, -.00075) * uOceanTime;
  float thick = texture2D(uOceanGround, p).r * .7 + texture2D(uOceanGround, p * 2.3 + .4).r * .3;
  return 1.0 - .34 * smoothstep(.6, .74, thick);
}`;

const injects = new WeakMap<Material, (shader: WebGLProgramParametersWithUniforms) => void>();
/** What gives a land material its look, for a copy of it that must look the same (an islet's rising copy: islet-material.ts), and its program's name. */
export const landInjectOf = (material: Material) => injects.get(material) ?? null;
function injected(material: MeshLambertMaterial, key: string, inject: (shader: WebGLProgramParametersWithUniforms) => void) {
  injects.set(material, inject);
  material.onBeforeCompile = inject;
  material.customProgramCacheKey = () => key;
  material.userData.landKey = key;
  return material;
}

/** An island's shade map as a texture (sun in red, sky in green). */
export function shadeTexture(shade: LandShade) {
  const texture = new DataTexture(shade.data, shade.columns, shade.rows, RGFormat, UnsignedByteType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

const colours = (p: LandPalette) => [p.sand, p.damp, p.grass[0], p.grass[1], p.soil, p.rock[0], p.rock[1]].map((c) => new Color(c));

export function createGroundMaterial(ocean: Water, palette: LandPalette, shade: { texture: DataTexture; area: LandShade['area'] }) {
  const uniforms = {
    uOceanTime: ocean.uOceanTime, uOceanGround: ocean.uOceanGround, uOceanSurface: ocean.uOceanSurface,
    uLandShade: { value: shade.texture }, uLandArea: { value: new Vector4(...shade.area) }, uLandColors: { value: colours(palette) },
  };
  return injected(new MeshLambertMaterial({ vertexColors: true, transparent: true }), 'land-ground-v2', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `varying vec3 vLand;\nvarying vec3 vLandWorld;\n${shader.vertexShader}`
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
  vLand = position;
  vLandWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  // The beach runs on under the shallows, clear by then: that part is drawn behind whatever is in the water there, which it would otherwise cut into.
  gl_Position.z -= projectionMatrix[2][2] * 3.0 * (1.0 - smoothstep(0.0, .4, vColor.a)) * gl_Position.w;`);
    shader.fragmentShader = `varying vec3 vLand;\nvarying vec3 vLandWorld;\nuniform sampler2D uOceanGround; uniform sampler2D uLandShade; uniform vec4 uLandArea; uniform vec3 uLandColors[7]; uniform float uOceanTime; uniform float uOceanSurface;\n${CLOUD_GLSL}\n${shader.fragmentShader}`
      // What the ground is here: the corners' shares, each kind's edge broken up by the tile, so grass creeps into sand in tufts and rock breaks through in points.
      .replace('#include <color_fragment>', /* glsl */ `
  vec4 landBroad = texture2D(uOceanGround, vLand.xz * .31), landNear = texture2D(uOceanGround, vLand.xz * 1.27 + .3), landFine = texture2D(uOceanGround, vLand.xz * 4.3);
  vec2 landSide = vec2(vLand.x - vLand.z * .6, vLand.y * 2.2 + vLand.z * .35);
  float landRock = smoothstep(.36, .56, vColor.g + (landNear.a - .5) * .5 + (landFine.a - .5) * .2);
  float landGrass = smoothstep(.34, .56, vColor.r + (landNear.b - .5) * .45 + (landFine.r - .5) * .35) * (1.0 - landRock);
  float landSoil = smoothstep(.3, .6, vColor.b + (landNear.r - .5) * .5) * (1.0 - landRock);
  // Sand: soft patches, fine grain, ripples the wind has left, damp and darker where the tide has been.
  float landDry = smoothstep(uOceanSurface + .012, uOceanSurface + .04, vLandWorld.y + .02 * (landNear.r - .5));
  vec3 landColor = mix(uLandColors[1], uLandColors[0], landDry) * (.88 + .16 * landBroad.r + .1 * (landFine.g - .5) + .06 * landNear.a);
  // (a line of weed and shells where the last tide stopped)
  float landWrack = smoothstep(.02, .0, abs(vLandWorld.y - uOceanSurface - .082 + .02 * (landBroad.a - .5))) * smoothstep(.45, .7, landFine.r);
  landColor = mix(landColor, uLandColors[4], landWrack * .45);
  vec3 landGreen = mix(uLandColors[2], uLandColors[3], smoothstep(.25, .75, landBroad.r * .55 + landNear.r * .45)) * (.7 + .26 * landFine.b + .3 * landFine.a - .1 * landNear.g);
  landColor = mix(landColor, landGreen, landGrass);
  landColor = mix(landColor, uLandColors[4] * (.7 + .6 * landFine.r), landSoil);
  // Rock: worn bands along it, dark in its cracks.
  vec4 landStrata = texture2D(uOceanGround, landSide * 1.1);
  vec3 landStone = mix(uLandColors[5], uLandColors[6], smoothstep(.3, .75, landStrata.a * .6 + landNear.r * .4)) * (.66 + .5 * landFine.a);
  landColor = mix(landColor, landStone * mix(.62, 1.0, landDry), landRock);
  diffuseColor = vec4(landColor, vColor.a);`)
      // The grain catches the light: each kind's own relief, as a slope in the screen's space.
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
  float landRelief = mix(mix(.0035 * landFine.a + .004 * landNear.r, .007 * landFine.b + .004 * landFine.a, landGrass), .022 * landStrata.a + .012 * landFine.a, landRock);
  vec3 landDx = dFdx(-vViewPosition), landDy = dFdy(-vViewPosition), landR1 = cross(landDy, normal), landR2 = cross(normal, landDx);
  float landDet = dot(landDx, landR1);
  normal = normalize(abs(landDet) * normal - sign(landDet) * (dFdx(landRelief) * landR1 + dFdy(landRelief) * landR2));`)
      .replace('#include <aomap_fragment>', /* glsl */ `
  vec2 landLit = texture2D(uLandShade, (vLand.xz - uLandArea.xy) / uLandArea.zw).rg;
  reflectedLight.directDiffuse *= 1.3 * landLit.r * cloudAt(vLandWorld.xz);
  reflectedLight.indirectDiffuse *= .35 + .65 * landLit.g;`);
  });
}

/** What grows: drawn once for each plant, over and over (instanced). A corner whose alpha is 0 takes the plant's own colour (instanceColor), one whose alpha is 1 keeps its own. */
export function createPlantMaterial(ocean: Water) {
  const uniforms = { uOceanTime: ocean.uOceanTime, uOceanGround: ocean.uOceanGround };
  return injected(new MeshLambertMaterial({ vertexColors: true }), 'land-plant-v1', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float uOceanTime;\nuniform sampler2D uOceanGround;\nvarying float vPlantCloud;\n${CLOUD_GLSL}\n${shader.vertexShader}`
      .replace('#include <color_vertex>', /* glsl */ `
  vColor = vec4(color.rgb * mix(instanceColor, vec3(1.0), color.a), 1.0);`)
      // The wind: gusts rolling over the island bend each plant from its foot, its crown swings in them and its leaves flutter.
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
  vec3 plantAt = (modelMatrix * instanceMatrix[3]).xyz;
  vPlantCloud = cloudAt(plantAt.xz);
  float plantHigh = max(0.0, position.y);
  float plantAlong = dot(plantAt.xz, vec2(.942, -.336)), plantOwn = dot(plantAt.xz, vec2(7.1, 5.3));
  float plantGust = (.5 + .5 * sin(plantAlong * 1.5 - uOceanTime * 1.1)) * (.65 + .35 * sin(plantAlong * .6 - uOceanTime * .37 + 1.3));
  float plantSwing = sin(uOceanTime * 1.7 + plantOwn) * .5 + sin(uOceanTime * 2.9 + plantOwn * 1.7) * .2;
  vec2 plantWay = vec2(dot(instanceMatrix[0].xz, vec2(.942, -.336)), dot(instanceMatrix[2].xz, vec2(.942, -.336))) / length(instanceMatrix[0].xyz);
  transformed.xz += plantWay * (plantHigh * plantHigh * (.02 + .075 * plantGust + .03 * plantSwing));
  transformed += normal * (.011 * plantHigh * (.3 + plantGust) * sin(uOceanTime * 6.1 + dot(position, vec3(23.0, 17.0, 29.0)) + plantOwn));`);
    shader.fragmentShader = `varying float vPlantCloud;\n${shader.fragmentShader}`
      // (leaves are lit as part of their crown, whichever side of one is seen)
      .replace('#include <aomap_fragment>', /* glsl */ `
  reflectedLight.directDiffuse *= 1.25 * vPlantCloud;
  // Sunlight through the leaves: warmer, on the side the sun is behind.
  reflectedLight.indirectDiffuse *= 1.0 + .18 * vPlantCloud;`);
  });
}

/** What is built: its colours carry the sky's light on them already, their alpha the sun's. */
export function createBuiltMaterial(ocean: Water) {
  const uniforms = { uOceanTime: ocean.uOceanTime, uOceanGround: ocean.uOceanGround };
  return injected(new MeshLambertMaterial({ vertexColors: true, side: 2 }), 'land-built-v1', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform float uOceanTime;\nuniform sampler2D uOceanGround;\nvarying float vBuiltCloud;\n${CLOUD_GLSL}\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBuiltCloud = cloudAt((modelMatrix * vec4(position, 1.0)).xz);');
    shader.fragmentShader = `varying float vBuiltCloud;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;')
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse *= 1.25 * vColor.a * vBuiltCloud;');
  });
}
