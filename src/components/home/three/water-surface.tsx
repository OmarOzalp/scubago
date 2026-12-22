import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Habitat } from '@/lib/home';
import { OCEAN } from '@/lib/ocean';
import type { OceanLight } from '@/lib/ocean-light';
import { LivingOcean } from './living-ocean';
import { advanceSwimTime } from '@/lib/swimming';
import {
  applyOceanPalette, applyRegionPalettes, buildDepthField, buildLiteOceanMap, createLiteOceanMesh, createOceanUniforms, createSeabedMesh, createWaterMesh,
  setOceanCaustics, setOceanDepthMap, setOceanLiteMap, setOceanTime, type OceanIsland, type WaterExtent,
} from './ocean-mesh';
import { useGovernor } from './governor';
import { useSceneQuality, type SceneQuality } from './scene-quality';

/**
 * Build the ocean once per level and set of islands; the card's palette follows the habitat without
 * rebuilding. Full quality draws a seabed and a separate wave surface; lite draws one baked, faceted layer.
 */
/**
 * The ocean around the islands (`islands`; the habitat's own island alone in the middle unless given):
 * its uniforms, depth field and meshes, the water reaching `reach` units each way from every island
 * (farther in the explorer).
 */
export function useOcean(habitat: Habitat, level: number, card: string, quality: SceneQuality = 'full', reach: WaterExtent = OCEAN.waterExtent, islands?: readonly OceanIsland[]) {
  // One uniforms object for the scene's lifetime, so swimmers keep their materials across changes.
  const [uniforms] = useState(() => createOceanUniforms(habitat, card));
  useEffect(() => () => { uniforms.uOceanRipples.value.dispose(); uniforms.uOceanGround.value.dispose(); }, [uniforms]);
  const placed = JSON.stringify(islands ?? [{ x: 0, z: 0, habitat }]);
  const field = useMemo(() => buildDepthField(level, JSON.parse(placed) as OceanIsland[]), [level, placed]);
  const lite = quality === 'lite';
  const meshes = useMemo(() => lite ? [createLiteOceanMesh(uniforms, field, OCEAN, reach)]
    : [createSeabedMesh(uniforms, field, reach), createWaterMesh(uniforms, field, OCEAN, reach)], [lite, uniforms, field, reach]);
  const liteMap = useMemo(() => lite ? buildLiteOceanMap(field) : null, [lite, field]);
  useLayoutEffect(() => { applyOceanPalette(uniforms, habitat, card); }, [uniforms, habitat, card]);
  useLayoutEffect(() => {
    setOceanDepthMap(uniforms, field);
    applyRegionPalettes(uniforms, field.habitats);
    return () => { field.texture.dispose(); field.region.dispose(); field.regionMore.dispose(); };
  }, [uniforms, field]);
  useLayoutEffect(() => {
    setOceanLiteMap(uniforms, liteMap);
    return () => liteMap?.dispose();
  }, [uniforms, liteMap]);
  useEffect(() => () => meshes.forEach((mesh) => { mesh.geometry.dispose(); (mesh.material as { dispose(): void }).dispose(); }), [meshes]);
  return useMemo(() => ({ uniforms, field, meshes }), [uniforms, field, meshes]);
}
export type Ocean = ReturnType<typeof useOcean>;

/**
 * Advances the shared water clock (frozen while paused or still for Reduce Motion: the caustics hold still with it) and draws the
 * ocean's meshes. The caustics are on at full quality while the quality governor's level keeps them: a phone a little short of GPU
 * time keeps them through its first, small step down in resolution, and gives them up at the next (quality-governor.ts).
 */
export function WaterSurface({ ocean, active, light }: { ocean: Ocean; active: boolean; light?: OceanLight }) {
  const elapsed = useRef(0);
  useLayoutEffect(() => {
    ocean.uniforms.uOceanLight.value.set(light ? 1 : 0, light === 'sunset' ? 1 : 0, light === 'night' ? 1 : 0);
  }, [light, ocean]);
  const full = useSceneQuality() === 'full', governor = useGovernor();
  useFrame((_, delta) => {
    elapsed.current = advanceSwimTime(elapsed.current, delta, active);
    setOceanTime(ocean.uniforms, elapsed.current);
    setOceanCaustics(ocean.uniforms, full && (governor?.current().caustics ?? true));
  }, -2);
  return <>
    {ocean.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} dispose={null} />)}
    {light && <LivingOcean ocean={ocean} night={light === 'night'} />}
  </>;
}
