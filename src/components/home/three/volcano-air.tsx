import { useContext, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, ShaderMaterial, Sphere,
  Vector2, Vector3, type Material,
} from 'three';
import { smoothstep } from '@/lib/steering';
import { OceanContext } from './ocean-context';
import { OCEAN_SHADER_CHUNKS } from './ocean-mesh';
import { useSceneQuality } from './scene-quality';
import { holdStill } from './static-matrix';

/**
 * What moves about the Volcanic Pinnacle besides its lava (land/land-fluids.ts): the steam its crater breathes out, the steam where the lava
 * meets the sea, and the current that sweeps past the island. Its land is made and drawn like every island's (scripts/art/land/volcanic.ts).
 */
/** Where steam rises: the crater's lake, and the river's mouth at the shore (x, y, z; how big and how thick its puffs are). */
export const VENTS = [{ at: [-.06, .98, .02], size: 1, thick: 1 }, { at: [1.18, -.14, 1.0], size: .62, thick: .85 }] as const;
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export function VolcanoAir() {
  return <>
    {VENTS.map((vent, i) => <Steam key={i} vent={vent} />)}
    <Currents />
  </>;
}

/** Puffs of steam: each rises from the vent, swelling and thinning as the wind carries it off, then starts again (half as many, coarser, in lite quality). */
export const STEAM = { puffs: 8, period: 10, rise: .95, drift: [.7, -.25] as const, size: [.07, .34] as const, opacity: .55 };
/**
 * The steam's material: a pale, faintly lit Lambert whose every puff (an instance) has an opacity of its own (`aPuff`), so that all of them are
 * one draw (createSteamMaterial is the warm-up's stand-in's too: warm-specimens.ts).
 */
export function createSteamMaterial() {
  const material = new MeshLambertMaterial({ color: '#F4F2EE', transparent: true, depthWrite: false, emissive: '#5A5A5A' });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float aPuff;\nvarying float vPuff;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPuff = aPuff;');
    shader.fragmentShader = `varying float vPuff;\n${shader.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vPuff;');
  };
  material.customProgramCacheKey = () => 'volcano-steam';
  return material;
}

/** The steam of one vent: one instanced mesh, each puff an instance placed and faded on the island's water clock (so it stills when the scene does). */
function Steam({ vent: { at: [vx, vy, vz], size: swell, thick } }: { vent: (typeof VENTS)[number] }) {
  const ocean = useContext(OceanContext);
  const lite = useSceneQuality() === 'lite';
  const view = useMemo(() => {
    const count = lite ? STEAM.puffs / 2 : STEAM.puffs;
    const geometry = new IcosahedronGeometry(1, lite ? 0 : 1);
    const fade = new InstancedBufferAttribute(new Float32Array(count), 1).setUsage(DynamicDrawUsage);
    geometry.setAttribute('aPuff', fade);
    const mesh = new InstancedMesh(geometry, createSteamMaterial(), count);
    mesh.name = 'volcanic-steam';
    mesh.raycast = () => {};
    mesh.renderOrder = 2;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // The plume's reach about the vent, for culling (rather than bounds worked out from the moving puffs every frame).
    const base = vy, reach = STEAM.rise * swell;
    mesh.boundingSphere = new Sphere(new Vector3(vx + STEAM.drift[0] / 2, base + reach / 2, vz + STEAM.drift[1] / 2), Math.hypot(STEAM.drift[0], STEAM.drift[1], STEAM.rise) / 2 + STEAM.size[1] + .1);
    const matrix = new Matrix4(), at = new Vector3(), turn = new Quaternion(), size = new Vector3();
    const update = (time: number) => {
      for (let i = 0; i < count; i++) {
        const p = (time / STEAM.period + i / count) % 1, seed = i * 1.618;
        const wobble = Math.sin(time * .7 + seed * 3) * .03 * p;
        at.set(vx + STEAM.drift[0] * p * p + wobble, base + reach * (1 - (1 - p) ** 1.6), vz + STEAM.drift[1] * p * p + wobble * .5);
        const s = (STEAM.size[0] + (STEAM.size[1] - STEAM.size[0]) * p) * swell;
        mesh.setMatrixAt(i, matrix.compose(at, turn, size.set(s * (1 + .2 * Math.sin(seed)), s * .75, s)));
        fade.setX(i, STEAM.opacity * thick * smoothstep(0, .12, p) * (1 - p) ** 1.3);
      }
      mesh.instanceMatrix.needsUpdate = true;
      fade.needsUpdate = true;
    };
    update(ocean?.uOceanTime.value ?? 0);
    return { mesh, update };
  }, [lite, ocean, vx, vy, vz, swell, thick]);
  useEffect(() => () => { view.mesh.geometry.dispose(); (view.mesh.material as Material).dispose(); view.mesh.dispose(); }, [view]);
  // The island's water clock, so the steam stills when the scene does.
  useFrame(() => view.update(ocean?.uOceanTime.value ?? 0));
  return <primitive object={view.mesh} />;
}

/**
 * The current sweeping past the island: faint lines of foam on the water along its flow, bending
 * round the island as a stream bends round a stone (potential flow past a circle of `radius`),
 * dashes of foam drifting downstream on the island's water clock and riding the waves. `offsets`
 * are the lines' distances from the island's middle across the flow.
 */
export const CURRENT = { angle: 2.75, speed: .1, radius: 1.85, offsets: [-3, -2.05, -1.25, 1.2, 2, 2.95], reach: 7, width: .061, strength: .3 };

/** Points along one streamline, `offset` across the flow, in the island's frame (x, z), and how far along it each is. */
function streamline(offset: number, samples = 48) {
  const { radius: R, reach, angle } = CURRENT, cos = Math.cos(angle), sin = Math.sin(angle);
  const points: [number, number, number][] = [];
  let along = 0, last: [number, number] | null = null;
  for (let i = 0; i <= samples; i++) {
    const u = -reach + 2 * reach * i / samples;
    // The stream function of uniform flow past a circle: v - R²v/(u² + v²) = offset, solved for v.
    let v = offset + Math.sign(offset) * R * .5;
    for (let k = 0; k < 12; k++) {
      const f = v - R * R * v / (u * u + v * v) - offset, h = 1e-4;
      const d = (v + h - R * R * (v + h) / (u * u + (v + h) ** 2) - offset - f) / h;
      v -= f / d;
    }
    const x = u * cos - v * sin, z = u * sin + v * cos;
    if (last) along += Math.hypot(x - last[0], z - last[1]);
    points.push([x, z, along]);
    last = [x, z];
  }
  return points;
}

function Currents() {
  const ocean = useContext(OceanContext);
  const lite = useSceneQuality() === 'lite';
  const mesh = useMemo(() => {
    const positions: number[] = [], extra: number[] = [], indices: number[] = [];
    CURRENT.offsets.forEach((offset, line) => {
      const points = streamline(offset), length = points[points.length - 1][2], seed = hash(line, 4.2);
      points.forEach(([x, z, along], i) => {
        const [nx, nz] = points[Math.min(points.length - 1, i + 1)], [px, pz] = points[Math.max(0, i - 1)];
        const dx = nx - px, dz = nz - pz, n = Math.hypot(dx, dz) || 1;
        for (const side of [-1, 1]) {
          positions.push(x - dz / n * side * CURRENT.width / 2, 0, z + dx / n * side * CURRENT.width / 2);
          // How far along (units), which side, how near an end (0 at either end, 1 in the middle), the line's own phase.
          extra.push(along, side, Math.min(1, Math.min(along, length - along) / (length * .25)), seed);
        }
        if (i > 0) { const b = positions.length / 3 - 4; indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      });
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aCurrent', new Float32BufferAttribute(extra, 4));
    geometry.setIndex(indices);
    const material = new ShaderMaterial({
      // The ocean's own uniforms (shared, so the waves and clock follow it), and the foam's.
      uniforms: { ...(ocean ?? {}), uCurrent: { value: new Color('#F4F9FC') }, uCurrentFlow: { value: new Vector2(CURRENT.speed, CURRENT.strength) } },
      transparent: true, depthWrite: false,
      vertexShader: `${OCEAN_SHADER_CHUNKS.waves}
        uniform float uOceanSurface;
        attribute vec4 aCurrent;
        varying vec4 vCurrent;
        varying float vClipY;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          ${lite ? 'world.y = uOceanSurface + .008;' : 'vec3 wave = oceanWave(world.xz); world.xz += wave.xz; world.y = uOceanSurface + wave.y + .008;'}
          gl_Position = projectionMatrix * viewMatrix * world;
          vCurrent = aCurrent;
          vClipY = gl_Position.y / gl_Position.w;
        }`,
      fragmentShader: `
        uniform float uOceanTime; uniform vec2 uOceanEdge; uniform vec3 uCurrent; uniform vec2 uCurrentFlow;
        varying vec4 vCurrent;
        varying float vClipY;
        void main() {
          // Dashes of foam drifting downstream, soft across the line, fading at its ends and toward the view's hazy edges.
          float f = fract(vCurrent.x * .45 - uOceanTime * uCurrentFlow.x + vCurrent.w);
          float dash = smoothstep(0.0, .12, f) * (1.0 - smoothstep(.26, .42, f));
          float across = 1.0 - abs(vCurrent.y);
          float edge = 1.0 - smoothstep(uOceanEdge.x, uOceanEdge.y, abs(vClipY));
          gl_FragColor = vec4(uCurrent, dash * smoothstep(0.0, .6, across + .4) * vCurrent.z * edge * uCurrentFlow.y);
        }`,
    });
    const mesh = new Mesh(geometry, material);
    mesh.name = 'volcanic-currents';
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    holdStill(mesh);
    return mesh;
  }, [ocean, lite]);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}
