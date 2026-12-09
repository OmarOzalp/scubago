import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { CircleGeometry, Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector4, type Object3D } from 'three';
import type { Habitat } from '@/lib/home';
import { ambientPopulation } from '@/lib/ambient-life';
import { OCEAN } from '@/lib/ocean';
import { AmbientFish } from './ambient-fish';
import { animalKeyInView, CLOSE_UP, closeUpUniforms, STAGE_CAUSTICS_GLSL } from './animal-shading';
import { islandScale } from './island-shape';
import { ArchipelagoSea } from './archipelago-sea';
import { KelpCoast } from './kelp-coast';
import { KelpForest } from './kelp-forest';
import { createKelpMovers, KelpMoversContext } from './kelp-movers';
import { OceanContext } from './ocean-context';
import { islandOceanUniforms, type WaterExtent } from './ocean-mesh';
import { useSceneQuality } from './scene-quality';
import { submerge } from './islet-material';
import { VolcanicCoast } from './volcanic-coast';
import { MangroveCoast } from './mangrove-coast';
import { ReefCoast, ReefCorals } from './reef-coast';
import { WreckCoast } from './wreck-coast';
import { SeagrassMeadow } from './seagrass-meadow';
import { builtKey, wasBuilt } from './built-islands';
import { IslandContext, SeenContext, Stage, Whole } from './staging';
import { STAGE } from './stager';
import { GROWTH_SECONDS, GrowthContext } from './unlock';
import { useOcean, WaterSurface, type Ocean } from './water-surface';

export const WATER: Record<Habitat, string> = { island: '#C5E3DF', lagoon: '#B9DEDC', cove: '#C5DCD3', kelp: '#BED2CB', volcanic: '#BFD6E6', mangrove: '#C3E3D9', wreck: '#C2E3E9' };

/**
 * An island in the scene's ocean: where its middle lies (world units), whose shores it has, and
 * what lives there (its animals, drawn in the island's own frame and water; `small`, the reef's small life, which comes last).
 * `life`: how many species are shown at it, which brings its ambient fish (ambient-life.ts; none when 0 or unset).
 */
export type SceneIsland = { key: string; habitat: Habitat; x: number; z: number; content?: ReactNode; small?: ReactNode; life?: number };

/**
 * One island, in its own frame at its place in the ocean: its shores (the Kelp Forest's rocky coast
 * and kelp, the Volcanic Pinnacle's lava cone, the mangrove cay and its seagrass, the Shipwreck's cay and wreck, or the Coral Reef's cay, lagoon and corals) and its animals, which take on its own water (islandOceanUniforms).
 */
function IslandPlace({ island, ocean, level, growIn }: { island: SceneIsland; ocean: Ocean; level: number; growIn: boolean }) {
  const quality = useSceneQuality();
  const uniforms = useMemo(() => islandOceanUniforms(ocean.uniforms, island.habitat), [ocean.uniforms, island.habitat]);
  // Built to the end before in this session (built-islands.ts)? Then it is simply there: nothing of it is staged. Otherwise it is built in steps and shown whole.
  const memory = builtKey(island.habitat, level, quality);
  const [seen] = useState(() => wasBuilt(memory));
  const growth = useMemo(() => ({
    animate: growIn, duration: GROWTH_SECONDS[quality],
    submerge: (group: Object3D) => submerge(group, uniforms, quality === 'lite'),
  }), [growIn, quality, uniforms]);
  // The animals swimming round the island, for the kelp to make way for them and the fish to scatter (kelp-movers.ts): every island has them.
  const [movers] = useState(createKelpMovers);
  const kelp = island.habitat === 'kelp';
  // Its ambient fish: none with nothing logged on it.
  const fish = ambientPopulation(island.life ?? 0, quality === 'lite');
  // Built in steps (staging.tsx): the coast first, then what grows on and round the island, then the animals' swimming (and each animal in
  // its turn), then the reef's small life. Each is made when its step opens; the coast and what grows on and round it are shown together, whole,
  // when the last of their steps has (an island built before is simply there).
  const shore = island.habitat;
  const reef = shore !== 'kelp' && shore !== 'volcanic' && shore !== 'mangrove' && shore !== 'wreck';
  const coast = kelp ? <KelpCoast level={level} /> : shore === 'volcanic' ? <VolcanicCoast level={level} /> : shore === 'mangrove' ? <MangroveCoast level={level} />
    : shore === 'wreck' ? <WreckCoast level={level} /> : <ReefCoast level={level} ocean={ocean} place={[island.x, island.z]} />;
  const props = kelp ? <KelpForest level={level} /> : shore === 'mangrove' ? <SeagrassMeadow level={level} /> : reef ? <ReefCorals level={level} /> : null;
  return <group position={[island.x, 0, island.z]}>
    <OceanContext.Provider value={uniforms}><GrowthContext.Provider value={growth}><KelpMoversContext.Provider value={movers}>
      <IslandContext.Provider value={island.key}><SeenContext.Provider value={seen}>
        {/* (the reef's, the mangroves', the volcano's and the kelp's coasts and the reef's corals are made in slices: sliced-geometry.ts) */}
        <Whole memory={memory}>
          <Stage at={STAGE.coast} grow={shore === 'wreck'} staged={false}>
            <group scale={islandScale(level)}>{coast}</group>
            {/* (in the island's frame, not scaled with it, like the corals and the kelp) */}
            {fish > 0 && <AmbientFish habitat={island.habitat} level={level} count={fish} movers={movers} />}
          </Stage>
          {props && <Stage at={STAGE.props} grow={!reef} staged={false}>{props}</Stage>}
        </Whole>
        <Stage at={STAGE.swim}>{island.content}</Stage>
        {island.small && <Stage at={STAGE.small} grow>{island.small}</Stage>}
      </SeenContext.Provider></IslandContext.Provider>
    </KelpMoversContext.Provider></GrowthContext.Provider></OceanContext.Provider>
  </group>;
}

/** The ocean and every island in it; `children` go in the ocean itself (the explorer's camera). */
function IslandWorld({ habitat, level, active, growIn, reach, islands, children }: {
  habitat: Habitat; level: number; active: boolean; growIn: boolean; reach?: WaterExtent; islands: readonly SceneIsland[]; children?: ReactNode;
}) {
  const quality = useSceneQuality();
  const ocean = useOcean(habitat, level, WATER[habitat], quality, reach, islands.map(({ x, z, habitat: shores }) => ({ x, z, habitat: shores })));
  // (the sea between the islands is simply there when every island in it was built before)
  const [builtBefore] = useState(() => islands.every((island) => wasBuilt(builtKey(island.habitat, level, quality))));
  return <OceanContext.Provider value={ocean.uniforms}>
    <WaterSurface ocean={ocean} active={active} />
    {ocean.field.bank && <SeenContext.Provider value={builtBefore}><Stage at={STAGE.props} grow staged={false}><ArchipelagoSea bank={ocean.field.bank} /></Stage></SeenContext.Provider>}
    {islands.map((island) => <IslandPlace key={island.key} island={island} ocean={ocean} level={level} growIn={growIn} />)}
    {children}
  </OceanContext.Provider>;
}

/**
 * The close-up's floor (/inspect, CloseUpStage): a disc of sand `radius` units across the middle, `y` (world) below the animal (which swims
 * at .2), fading out from `fade` of its radius to its edge; the animal's soft shadow on it, an ellipse `shadow` units (along its body, across
 * it) under it, thrown a little away from the key light (`slant`, x and z), and as dark as `shade` at its middle.
 */
export const CLOSE_UP_FLOOR = { y: -1.25, radius: 2.7, fade: .42, shadow: [1.5, .8] as const, slant: [.22, .3] as const, shade: .38 };
/** The animal's heading in the close-up (animated-marine.tsx turns it about this): its shadow is laid along it. */
const CLOSE_UP_YAW = -1.05;

const BACKDROP_VERTEX = /* glsl */ `
varying vec2 vScreen;
void main() {
  // (the whole view, whatever the camera: behind everything)
  vScreen = position.xy;
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}`;
const BACKDROP_FRAGMENT = /* glsl */ `
uniform vec3 uSunlit; uniform vec3 uWater; uniform vec3 uDeep;
varying vec2 vScreen;
void main() {
  // Sunlit at the top of the view, the pale water round the animal through the middle, deep blue at the foot; a little brighter toward the
  // key light (above, to the left).
  float up = vScreen.y * .5 + .5;
  vec3 c = mix( uDeep, uWater, smoothstep( .08, .5, up ) );
  c = mix( c, uSunlit, smoothstep( .55, 1.0, up ) * ( .75 + .25 * smoothstep( 1.0, -1.0, vScreen.x ) ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
  // (a hair of noise: no bands in so broad and smooth a gradient)
  gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) / 255.0;
}`;
const FLOOR_VERTEX = /* glsl */ `
varying vec2 vFloor;
void main() {
  vFloor = ( modelMatrix * vec4( position, 1.0 ) ).xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;
const FLOOR_FRAGMENT = /* glsl */ `
uniform vec3 uSand; uniform float uStageTime; uniform vec4 uShadow; uniform vec2 uShadowAxis; uniform vec2 uFade;
varying vec2 vFloor;
${STAGE_CAUSTICS_GLSL}
void main() {
  // The sand, under the stage's slow caustics (the animal's own: animal-shading.ts), with the animal's soft shadow on it, fading out to its edge.
  vec3 c = uSand * ( 1.0 + uStageCaustics.x * 1.3 * stageCaustics( vFloor, uStageTime ) );
  vec2 d = vFloor - uShadow.xy, q = vec2( dot( d, uShadowAxis ), dot( d, vec2( -uShadowAxis.y, uShadowAxis.x ) ) ) / uShadow.zw;
  c *= 1.0 - ${CLOSE_UP_FLOOR.shade.toFixed(2)} * exp( -2.0 * dot( q, q ) );
  gl_FragColor = vec4( c, 1.0 - smoothstep( uFade.x, uFade.y, length( vFloor ) ) );
  #include <colorspace_fragment>
}`;

/** The close-up's stage, drawn (made once): the water behind everything, and the sand with the animal's shadow. Two draws, 50 triangles. */
function makeCloseUpStage() {
  const stage = closeUpUniforms();
  const backdrop = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthTest: false, depthWrite: false,
    uniforms: { uSunlit: { value: new Color(CLOSE_UP.sunlit) }, uWater: { value: new Color(CLOSE_UP.water) }, uDeep: { value: new Color(CLOSE_UP.deep) } },
  }));
  backdrop.name = 'close-up-water';
  backdrop.renderOrder = -1;
  backdrop.frustumCulled = false;
  const { y, radius, fade, shadow, slant } = CLOSE_UP_FLOOR;
  const floor = new Mesh(new CircleGeometry(radius, 48), new ShaderMaterial({
    vertexShader: FLOOR_VERTEX, fragmentShader: FLOOR_FRAGMENT, transparent: true, depthWrite: false,
    uniforms: {
      uSand: { value: new Color(CLOSE_UP.sand) }, uStageTime: stage.uStageTime, uStageCaustics: stage.uStageCaustics,
      uShadow: { value: new Vector4(slant[0], slant[1], shadow[0], shadow[1]) }, uShadowAxis: { value: new Vector2(Math.sin(CLOSE_UP_YAW), Math.cos(CLOSE_UP_YAW)) },
      uFade: { value: new Vector2(fade * radius, radius) },
    },
  }));
  floor.name = 'close-up-sand';
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  for (const mesh of [backdrop, floor]) mesh.raycast = () => {};
  return { backdrop, floor };
}

/**
 * The close-up's stage (/inspect: CLOSE_UP, animal-shading.ts): sunlit water fading to deep blue behind the animal, and a disc of sand under
 * it with its soft shadow, under the same slow caustics as its body. Moves the stage's clock on while the scene is active (still under
 * Reduced Motion, and with it the caustics), and keeps the close-up's key light in view space for its camera.
 */
function CloseUpStage({ active }: { active: boolean }) {
  const { backdrop, floor } = useMemo(() => makeCloseUpStage(), []);
  useEffect(() => () => {
    for (const mesh of [backdrop, floor]) { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); }
  }, [backdrop, floor]);
  useFrame(({ camera }, delta) => {
    const stage = closeUpUniforms();
    if (active) stage.uStageTime.value += Math.min(Math.max(delta, 0), .1);
    animalKeyInView(camera.matrixWorldInverse, stage.uStageKey.value);
  });
  return <>
    <primitive object={backdrop} />
    <primitive object={floor} />
  </>;
}

/**
 * Lights and backdrop for every scene; the islands and their ocean only outside the close-up, which has its own stage (CloseUpStage).
 * `islands`: every island in the ocean and what lives at each (its `content`). Unless given, the
 * habitat's island alone in the middle, with `children` living there; given, `children` go in the
 * ocean itself.
 */
export function SanctuaryEnvironment({ habitat, level, active, inspect = false, growIn = false, reach, islands, ready = true, children }: {
  habitat: Habitat; level: number; active: boolean; inspect?: boolean;
  /** The ocean can be built (its seabed's bake is loaded, or there is none to wait for: seabed-assets.ts); until then, only the water's colour. */
  ready?: boolean;
  /** A new level's additions rise or grow in (see Growth), rather than simply being there. */
  growIn?: boolean;
  /** How far the water reaches from every island's middle (units): farther than the card's in the island explorer, which fills a whole screen with it (waterReach). */
  reach?: WaterExtent; islands?: readonly SceneIsland[]; children?: ReactNode;
}) {
  const alone = useMemo(() => [{ key: habitat, habitat, x: 0, z: 0 }], [habitat]);
  return <>
    <color attach="background" args={[inspect ? CLOSE_UP.water : WATER[habitat]]} />
    <hemisphereLight args={['#F4F7EC', '#5E8F91', 1.15]} />
    <directionalLight position={OCEAN.sun} intensity={1.7} />
    {inspect ? <><CloseUpStage active={active} />{children}</> : !ready ? null : islands
      ? <IslandWorld habitat={habitat} level={level} active={active} growIn={growIn} reach={reach} islands={islands}>{children}</IslandWorld>
      : <IslandWorld habitat={habitat} level={level} active={active} growIn={growIn} reach={reach} islands={alone.map((island) => ({ ...island, content: children }))} />}
  </>;
}
