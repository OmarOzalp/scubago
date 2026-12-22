import { useContext, useEffect, useMemo } from 'react';
import { DoubleSide, Mesh, MeshLambertMaterial, Vector4 } from 'three';
import type { LandReader } from '@/lib/land-pack';
import { SEAGRASS, type SeagrassTuft } from '@/lib/seagrass';
import { useBuilt, useLands } from './land/land-assets';
import { quiet } from './land/land-meshes';
import { OceanContext } from './ocean-context';
import { KelpMoversContext } from './kelp-movers';
import { createPlantFocus, partPlantsGLSL, plantUniformsGLSL } from './plant-focus';
import { buildSeagrassGeometry } from './seagrass-geometry';
import { createOceanUniforms, OCEAN_SHADER_CHUNKS, type OceanUniforms } from './ocean-mesh';
import { useSceneQuality } from './scene-quality';
import { STAGE } from './stager';
import { underwaterTintGLSL, underwaterVertexGLSL } from './underwater-material';

/**
 * The blades sway with the surge, a wave travelling through the meadow, more toward their tips; under
 * the water they take on its depth tint and haze like the animals (underwater-material.ts).
 */
export function createSeagrassMaterial(ocean: OceanUniforms, lite = false, focus = createPlantFocus()) {
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const { reach, period, direction } = SEAGRASS.surge;
  const surge = { value: new Vector4(Math.cos(direction), Math.sin(direction), reach, Math.PI * 2 / period) };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ocean, focus.uniforms, { uGrassSurge: surge });
    shader.vertexShader = `attribute vec4 aGrass;\nuniform vec4 uGrassSurge;\nuniform float uOceanSurface;\nuniform float uOceanDistortion;\nuniform vec2 uOceanEdge;
${plantUniformsGLSL}
varying float vOceanDepth;\nvarying float vOceanHaze;\n${OCEAN_SHADER_CHUNKS.waves}\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float grassBend = aGrass.x * aGrass.x;
        float grassSwing = sin(uGrassSurge.w * uOceanTime + aGrass.y * .3 - dot(uGrassSurge.xy, position.xz) * 1.4);
        vColor.rgb *= 1.0 + grassBend * (.08 + .07 * grassSwing);
        transformed.xz += uGrassSurge.xy * (uGrassSurge.z * grassBend * grassSwing);
        transformed.xz += vec2(-uGrassSurge.y, uGrassSurge.x) * (.006 * grassBend * sin(uOceanTime * 1.7 + aGrass.y));`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 oceanWorld = modelMatrix * vec4(transformed, 1.0);${underwaterVertexGLSL(lite)}
        ${partPlantsGLSL('aGrass.x')}`);
    shader.fragmentShader = `uniform vec4 uOceanUnderwater;\nuniform vec3 uOceanCard;\nuniform vec2 uOceanOpacity;\nvarying float vOceanDepth;\nvarying float vOceanHaze;\n${OCEAN_SHADER_CHUNKS.color}\n${shader.fragmentShader}`
      .replace('#include <opaque_fragment>', `${underwaterTintGLSL(lite)}
        outgoingLight = mix(outgoingLight, uOceanCard, vOceanHaze);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => (lite ? 'seagrass-v2-lite' : 'seagrass-v2');
  return material;
}

/** The meadows at a level, from where the file has each tuft (scripts/art/land/corals.ts `seagrass`: x, floor, z, height, phase, turn each); in lite quality every third, with fewer blades. */
export function* seagrassJob(meadows: LandReader, level: number, lite: boolean) {
  const { stride, values: v } = meadows.list(`${level}`), tufts: SeagrassTuft[] = [];
  for (let o = 0; o < v.length; o += stride * (lite ? 3 : 1)) tufts.push({ x: v[o], floor: v[o + 1], z: v[o + 2], height: v[o + 3], phase: v[o + 4], turn: v[o + 5] });
  yield;
  const built = buildSeagrassGeometry(tufts, lite ? SEAGRASS.blades.lite : SEAGRASS.blades.full);
  built.boundingSphere!.radius += .2;
  return built;
}

/**
 * The Mangroves & Seagrass island's seagrass meadows (src/lib/seagrass.ts) on the shelf around it, in
 * one mesh swaying on the island's water clock (so it stills when the scene does). Fewer tufts with
 * fewer blades in lite quality.
 */
export function SeagrassMeadow({ level }: { level: number }) {
  const ocean = useContext(OceanContext), focus = useContext(KelpMoversContext)?.focus, lands = useLands('seagrass');
  const lite = useSceneQuality() === 'lite', at = Math.min(6, Math.max(1, Math.round(level)));
  const geometry = useBuilt(`seagrass:${at}:${lite}`, STAGE.props, lands && (() => seagrassJob(lands[0], at, lite)));
  const mesh = useMemo(() => {
    if (!geometry) return null;
    const mesh = quiet(new Mesh(geometry, createSeagrassMaterial(ocean ?? createOceanUniforms('mangrove'), lite, focus)), 'seagrass-meadow');
    mesh.renderOrder = 1;
    return mesh;
  }, [geometry, lite, ocean, focus]);
  // (the geometry is shared: only the material is this mesh's own to dispose)
  useEffect(() => () => (mesh?.material as MeshLambertMaterial | undefined)?.dispose(), [mesh]);
  return mesh && <primitive object={mesh} />;
}
