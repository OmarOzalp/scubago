import { useContext, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, Vector3, ZeroFactor } from 'three';
import { hullOf } from '@/lib/marine-bodies';
import type { MarineMotion } from '@/lib/marine-motion';
import { MARINE_SHADOW, marineShadow, SHADOW_SLANT } from '@/lib/marine-shadow';
import { OCEAN } from '@/lib/ocean';
import { PASS } from '@/lib/ocean-depth';
import { HIDE_SECONDS } from './animated-marine';
import { IslandFocusContext } from './island-focus';
import { OceanContext } from './ocean-context';
import { costOff } from './cost-switches';

/**
 * The animals' soft shadows on the sand of the shallows (marine-shadow.ts says how dark, how wide and where): one instanced
 * mesh of soft ovals, one draw call for every animal at an island, and none while no animal is over water shallow enough to
 * show one. Full quality only (the scene leaves it out of the lite tier).
 *
 * It lies on the seabed and is drawn right after it (with it, in the scene's first, opaque pass: the seabed is drawn first and
 * without depth testing, so the shadows must come straight after it), blended over it without testing depth, so the island's
 * coast, the reef's rocks and the animals themselves, all drawn later, cover it where they are in front.
 */
const VERTEX = /* glsl */ `
attribute vec2 aShadow;
varying vec2 vLocal;
varying vec2 vShadow;
void main() {
  vLocal = position.xz;
  vShadow = aShadow;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform vec3 uShade;
varying vec2 vLocal;
varying vec2 vShadow;
void main() {
  // A soft oval: aShadow.x its opacity, .y where its edge begins to soften (0: soft all the way in, for an animal high above).
  gl_FragColor = vec4(uShade, vShadow.x * (1.0 - smoothstep(vShadow.y, 1.0, length(vLocal))));
  #include <colorspace_fragment>
}`;

/** A square of side 2 on the ground (x, z from -1 to 1), each instance stretched to its animal's footprint. */
function groundSquare() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  geometry.setIndex([0, 2, 1, 0, 3, 2]);
  geometry.computeBoundingSphere();
  return geometry;
}

/** How many shadows the mesh has room for: the island's animals rounded up to a step, so a newcomer seldom remakes it. */
const roomFor = (count: number) => Math.max(16, Math.ceil(count / 16) * 16);
/** A hair above the bottom, so a shadow never sinks into the seabed's facets. */
const LIFT = .012;

/**
 * `count`: how many animals the island has (the mesh's room follows it); `inView`: whether any of the island's water is on screen (the
 * explorer looking at another island): while it isn't, no shadow is laid out or drawn.
 */
export function MarineShadows({ motion, count, inView }: { motion: MarineMotion; count: number; inView: { readonly current: boolean } }) {
  const ocean = useContext(OceanContext), focus = useContext(IslandFocusContext);
  // (on an island off the explorer's focus its animals' deep passes are not drawn, animated-marine.tsx: nor are their shadows)
  const hiding = useRef(focus.focused ? 0 : 1);
  const room = roomFor(count);
  const view = useMemo(() => {
    // The shade: the island's deep water, darkened (linear), so a shadow is the water's own colour, never grey.
    const shade = new Color(OCEAN.palettes.island.deep).multiplyScalar(.3);
    if (ocean) shade.copy(ocean.uOceanDeep.value).multiplyScalar(.3);
    const material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uShade: { value: shade } },
      // Blended, yet in the opaque pass, so it lies on the seabed before anything else is drawn (see above). The canvas's own alpha
      // is left as it is (opaque): lowered, the page behind would show through the shadow and pale it.
      transparent: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
      depthTest: false, depthWrite: false, side: DoubleSide,
    });
    const mesh = new InstancedMesh(groundSquare(), material, room);
    const state = new InstancedBufferAttribute(new Float32Array(room * 2), 2).setUsage(DynamicDrawUsage);
    mesh.geometry.setAttribute('aShadow', state);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.name = 'marine-shadows';
    mesh.renderOrder = -.5;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.count = 0;
    // (left out by a measuring switch: cost-switches.ts)
    mesh.visible = !costOff('shadows');
    const matrix = new Matrix4(), size = new Vector3();
    return {
      mesh,
      /** Lay a shadow under every animal over water shallow enough to show one (none allocated per frame). */
      update(motion: MarineMotion, shown: boolean, hide: number) {
        let n = 0;
        if (shown) for (const { model, lane } of motion.swimmers) {
          if (n >= room) break;
          const pose = motion.get(lane);
          if (!pose) continue;
          const dive = motion.dive(lane), hull = hullOf(model);
          const y = pose.y + dive.y, floor = motion.ground(pose.x, pose.z);
          const hidden = dive.fade > 0 || hide <= 0 ? 0 : hide * Math.min(1, dive.depth / PASS.depth);
          const { opacity, scale } = marineShadow(y - hull.keel - floor, OCEAN.surfaceLevel - floor, dive.opacity * (1 - hidden));
          if (!opacity) continue;
          // Thrown away from the sun by the height of the body's middle over the bottom.
          const lift = Math.max(0, y - floor);
          matrix.makeRotationY(pose.heading);
          matrix.scale(size.set(hull.width * MARINE_SHADOW.size * scale, 1, hull.length * MARINE_SHADOW.size * scale));
          matrix.setPosition(pose.x + SHADOW_SLANT.x * lift, floor + LIFT, pose.z + SHADOW_SLANT.z * lift);
          mesh.setMatrixAt(n, matrix);
          // The edge softens as the animal rises: a firm core on the bottom, all blur high above.
          state.setXY(n, opacity, .5 * (1 - (scale - 1) / MARINE_SHADOW.spread));
          n++;
        }
        mesh.count = n;
        if (n) { mesh.instanceMatrix.needsUpdate = true; state.needsUpdate = true; }
      },
    };
  }, [ocean, room]);
  useEffect(() => () => { view.mesh.geometry.dispose(); (view.mesh.material as ShaderMaterial).dispose(); view.mesh.dispose(); }, [view]);
  useFrame((_, delta) => {
    hiding.current += ((focus.focused ? 0 : 1) - hiding.current) * Math.min(1, delta / HIDE_SECONDS);
    view.update(motion, inView.current, hiding.current);
  });
  return <primitive object={view.mesh} dispose={null} />;
}
