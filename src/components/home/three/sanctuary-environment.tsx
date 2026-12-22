import { useMemo, useState, type ReactNode } from 'react';
import type { Object3D } from 'three';
import type { Habitat } from '@/lib/home';
import { ambientPopulation } from '@/lib/ambient-life';
import { shapeFor } from '@/lib/island-outline';
import { OCEAN } from '@/lib/ocean';
import { JETTY, jettyLine } from '@/lib/reef-coast';
import type { OceanLight } from '@/lib/ocean-light';
import { AmbientFish } from './ambient-fish';
import { islandScale } from './island-shape';
import { ArchipelagoSea } from './archipelago-sea';
import { KelpForest } from './kelp-forest';
import { createKelpMovers, KelpMoversContext } from './kelp-movers';
import { OceanContext } from './ocean-context';
import { islandOceanUniforms, type WaterExtent } from './ocean-mesh';
import { useSceneQuality } from './scene-quality';
import { submerge } from './islet-material';
import { VolcanoAir } from './volcano-air';
import { Afloat, Gift, IslandLand } from './land/island-land';
import { NightLights } from './night-lights';
import { Seabirds } from './seabirds';
import { ReefCorals, ReefShowpieces, SunkenWreck } from './land/reef-corals';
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

/** Where the reef's dive boat is moored, off its jetty's end, and the way it lies (island units: src/lib/reef-coast.ts). */
const MOORING = { x: Math.cos(JETTY.angle) * jettyLine.boat, y: OCEAN.surfaceLevel, z: Math.sin(JETTY.angle) * jettyLine.boat, heading: -(JETTY.angle + Math.PI / 2 + .25) };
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
  const shape = shapeFor(shore);
  const coast = <IslandLand shape={shape} level={level}>
    <NightLights shape={shape} />
    {shape === 'volcanic' && <VolcanoAir />}
    {shape === 'wreck' && <SunkenWreck />}
    {reef && <>
      <Afloat shape="reef" name="boat" {...MOORING} />
      <Gift shape="reef" name="gift:palmB" at={4} level={level} />
      <ReefShowpieces level={level} ocean={ocean} place={[island.x, island.z]} />
    </>}
  </IslandLand>;
  const props = kelp ? <KelpForest level={level} /> : shore === 'mangrove' ? <SeagrassMeadow level={level} /> : reef ? <ReefCorals level={level} /> : null;
  return <group position={[island.x, 0, island.z]}>
    <OceanContext.Provider value={uniforms}><GrowthContext.Provider value={growth}><KelpMoversContext.Provider value={movers}>
      <IslandContext.Provider value={island.key}><SeenContext.Provider value={seen}>
        {/* (the land and the reef's corals are made in slices: land/land-assets.ts) */}
        <Whole memory={memory}>
          <Stage at={STAGE.coast} staged={false}>
            <group scale={islandScale(level)}>{coast}</group>
            <Seabirds shape={shape} />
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
function IslandWorld({ habitat, level, active, growIn, reach, islands, children, light }: {
  light?: OceanLight;
  habitat: Habitat; level: number; active: boolean; growIn: boolean; reach?: WaterExtent; islands: readonly SceneIsland[]; children?: ReactNode;
}) {
  const quality = useSceneQuality();
  const ocean = useOcean(habitat, level, WATER[habitat], quality, reach, islands.map(({ x, z, habitat: shores }) => ({ x, z, habitat: shores })));
  // (the sea between the islands is simply there when every island in it was built before)
  const [builtBefore] = useState(() => islands.every((island) => wasBuilt(builtKey(island.habitat, level, quality))));
  return <OceanContext.Provider value={ocean.uniforms}>
    <WaterSurface ocean={ocean} active={active} light={light} />
    {ocean.field.bank && <SeenContext.Provider value={builtBefore}><Stage at={STAGE.props} grow staged={false}><ArchipelagoSea bank={ocean.field.bank} /></Stage></SeenContext.Provider>}
    {islands.map((island) => <IslandPlace key={island.key} island={island} ocean={ocean} level={level} growIn={growIn} />)}
    {children}
  </OceanContext.Provider>;
}

/**
 * Lights and backdrop for every scene; the islands and their ocean only outside the close-up, whose stage /inspect adds itself
 * (close-up-stage.tsx: kept out of here, as three.js is kept out of the tests that load this).
 * `islands`: every island in the ocean and what lives at each (its `content`). Unless given, the
 * habitat's island alone in the middle, with `children` living there; given, `children` go in the
 * ocean itself.
 */
export function SanctuaryEnvironment({ habitat, level, active, inspect = false, growIn = false, reach, islands, ready = true, children, light }: {
  light?: OceanLight;
  habitat: Habitat; level: number; active: boolean; inspect?: boolean;
  /** The ocean can be built (its seabed's bake is loaded, or there is none to wait for: seabed-assets.ts); until then, only the water's colour. */
  ready?: boolean;
  /** A new level's additions rise or grow in (see Growth), rather than simply being there. */
  growIn?: boolean;
  /** How far the water reaches from every island's middle (units): farther than the card's in the island explorer, which fills a whole screen with it (waterReach). */
  reach?: WaterExtent; islands?: readonly SceneIsland[]; children?: ReactNode;
}) {
  const alone = useMemo(() => [{ key: habitat, habitat, x: 0, z: 0 }], [habitat]);
  const night = light === 'night', sunset = light === 'sunset';
  return <>
    <color attach="background" args={[night ? '#0A213D' : sunset ? '#DE9987' : WATER[habitat]]} />
    <hemisphereLight args={night ? ['#95B4FF', '#246784', .82] : sunset ? ['#FFD4BD', '#806588', 1.15] : ['#F4F7EC', '#5E8F91', 1.15]} />
    <directionalLight position={sunset ? [-6, 3, 2] : OCEAN.sun} intensity={night ? .98 : sunset ? 2.2 : 1.7}
      color={night ? '#AFDBFF' : sunset ? '#FFAC62' : '#FFFFFF'} />
    {inspect ? children : !ready ? null : islands
      ? <IslandWorld habitat={habitat} level={level} active={active} growIn={growIn} reach={reach} islands={islands} light={light}>{children}</IslandWorld>
      : <IslandWorld habitat={habitat} level={level} active={active} growIn={growIn} reach={reach} islands={alone.map((island) => ({ ...island, content: children }))} light={light} />}
  </>;
}
