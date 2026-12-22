import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box3, Group, Mesh, Vector3, type Material } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { IslandShape } from '@/lib/island-outline';
import { ENCOUNTER_COOLDOWN } from '@/lib/encounters';
import type { PoseBoard } from '@/lib/explorer-view';
import { smoothstep } from '@/lib/steering';
import { MACRO, macroHomes, macroPresence, type MacroKind, type MacroSpecies } from '@/lib/macro-life';
import { buildBody, standOf } from './macro-bodies';
import { buildHome } from './macro-homes';
import { disposeMacroModel, loadMacroModel } from './macro-loader';
import { OceanContext } from './ocean-context';
import type { OceanUniforms } from './ocean-mesh';
import { useSceneQuality } from './scene-quality';
import { disposeSkeletons } from './skeleton-dispose';
import { MIN_TAP, TAP_SLOP } from './tap-target';
import { FLOOR_BIAS, prepareUnderwater } from './underwater-material';

/**
 * Which way each home faces (local +z, rad from the world's +z). Most face the camera, so that the
 * sea fan is seen flat on and the lobster and the mantis shrimp come out toward it; the clam lies
 * across the view.
 */
const YAW: Partial<Record<MacroKind, number>> = { clam: Math.PI / 2, dancer: .6, chromodoris: -.4 };
/** Above this much in view a tap opens a creature's page; below the lower figure, a tap on its home zooms in to find it (with a margin, so it doesn't flicker). */
const TAPPABLE = [.5, .35] as const;
/** How far in a tap on a home zooms (points per unit): the creature well in view. */
const FOCUS = MACRO.clear * 1.6;
/** The island camera's slant (from (0, 12, 6) to (0, -.15, 0)): a point this far below the water's middle plane shows this far farther down the screen. */
const SLANT = 6 / 12.15;
/** The creatures' models are asked for once the explorer is this far in (points per unit): a little before they come into view, so an explorer never zoomed in loads none. */
const LOAD_FROM = MACRO.appear * .7;
/** How long (s) a creature takes to come into view once its model has arrived, if the explorer is already close. */
const ARRIVE = .4;

/** A creature in its home, ready to draw. */
type Body = ReturnType<typeof dress>;
function dress(kind: MacroKind, gltf: GLTF, ocean: OceanUniforms | null, lite: boolean) {
  const { body, animate } = buildBody(kind, gltf.scene);
  // Bright as they are, the creatures barely take on the water's color.
  const look = prepareUnderwater(body, ocean ?? undefined, lite, { bias: FLOOR_BIAS, seabed: .08 }, gltf.scene), fading = new Set<Material>();
  body.traverse((o) => { if ((o as Mesh).isMesh) for (const material of [(o as Mesh).material].flat()) fading.add(material); });
  body.visible = false;
  return { body, animate, fading: [...fading], dispose() { look.dispose(); disposeSkeletons(body); } };
}
/** One creature: its model read (and let go when it leaves), dressed for the water, and put among the `bodies` MacroLife moves. Nothing until it is loaded. */
function Creature({ species, kind, ocean, lite, bodies }: { species: MacroSpecies; kind: MacroKind; ocean: OceanUniforms | null; lite: boolean; bodies: Map<MacroSpecies, Body> }) {
  const [gltf, setGltf] = useState<GLTF | null>(null);
  useEffect(() => {
    let current = true, loaded: GLTF | null = null;
    loadMacroModel(species).then((model) => {
      if (!current) { disposeMacroModel(model); return; }
      loaded = model;
      setGltf(model);
    }).catch((error) => { if (current) console.warn(`${species} failed to load; its home stays empty`, error); });
    return () => { current = false; if (loaded) disposeMacroModel(loaded); };
  }, [species]);
  const built = useMemo(() => gltf && dress(kind, gltf, ocean, lite), [kind, gltf, ocean, lite]);
  useEffect(() => {
    if (!built) return;
    bodies.set(species, built);
    return () => { bodies.delete(species); built.dispose(); };
  }, [built, bodies, species]);
  return built && <primitive object={built.body} dispose={null} />;
}

/**
 * The reef's small life in the island explorer (macro-life.ts): each logged macro species in its home
 * on the shelf (macro-homes.ts). Homes always show; the creatures, each its own model (macro-bodies.ts),
 * are loaded as the explorer nears and come into view as it zooms in close (`zoom`, read every frame). From farther out a tap on a home zooms in on
 * it (`onFocus`); once the creature is in view, a tap on it (or its home) opens its page. They take
 * on the water like the reef's rocks and anemones, and move only while the scene is `active` (not
 * with reduced motion, nor in the background).
 */
export function MacroLife({ level, species, zoom, tapScale, active, onPress, onFocus, poses, shape = 'reef' }: {
  poses?: PoseBoard;
  level: number; species: readonly MacroSpecies[];
  /** The island they live around (its outline places their homes). */
  shape?: IslandShape;
  /** The explorer's zoom now (screen points per world unit). */
  zoom: () => number;
  /** How much larger than MIN_TAP a tap target must be in the world to keep its size on screen (tapScaleAt). */
  tapScale: number;
  active: boolean; onPress: (species: MacroSpecies) => void;
  /** Look closely at a point on the water (the middle plane the explorer moves over), at least this zoomed in. */
  onFocus?: (x: number, z: number, zoom: number) => void;
}) {
  const ocean = useContext(OceanContext);
  const lite = useSceneQuality() === 'lite';
  // A new list with the same species (a re-render) keeps the creatures as they are.
  const key = species.join(',');
  const list = useMemo(() => key.split(',').filter(Boolean) as MacroSpecies[], [key]);
  const life = useMemo(() => {
    const creatures = macroHomes(level, list, shape).map((home) => {
      const perch = buildHome(home.kind, lite), root = new Group(), { size, at } = standOf(home.kind);
      root.add(perch.home);
      // Its tap target covers it and its home, measured before it is moved into place (the creature by its size: its model may not be there yet).
      const box = new Box3().setFromObject(root), reach = new Vector3(size * .5, size * .35, size * .5), stand = new Vector3(...at);
      box.expandByPoint(stand.clone().sub(reach).setY(Math.max(0, at[1] - reach.y))).expandByPoint(stand.clone().add(reach));
      const middle = box.getCenter(new Vector3()), half = box.getSize(new Vector3()).multiplyScalar(.5);
      root.position.set(home.x, home.floor, home.z);
      root.rotation.y = YAW[home.kind] ?? 0;
      root.updateMatrixWorld(true);
      const geometries: Mesh['geometry'][] = [];
      root.traverse((o) => { if ((o as Mesh).isMesh) geometries.push((o as Mesh).geometry); });
      // Homes take on the water's color a little.
      const look = prepareUnderwater(perch.home, ocean ?? undefined, lite, { bias: FLOOR_BIAS, seabed: .25 });
      geometries.forEach((geometry) => geometry.dispose());
      return { home, perch, root, look, middle, half };
    });
    return { creatures, dispose() { creatures.forEach((c) => c.look.dispose()); } };
  }, [level, list, ocean, lite, shape]);
  useEffect(() => () => life.dispose(), [life]);
  // The creatures loaded so far, and when each arrived and last answered an encounter (s, on `time`): they outlast a rebuilt home.
  const [bodies] = useState(() => new Map<MacroSpecies, Body>());
  const [since] = useState(() => new Map<MacroSpecies, { arrived: number; responded: number }>());

  const time = useRef(0);
  useEffect(() => {
    if (!active || !poses) return;
    return poses.onEncounter((id) => {
      const c = life.creatures.find(({ home }) => home.species === id), own = c && since.get(c.home.species);
      if (!c || !own || !bodies.has(c.home.species) || time.current - own.responded < ENCOUNTER_COOLDOWN) return null;
      own.responded = time.current;
      return c.home.kind;
    });
  }, [active, life, poses, bodies, since]);
  const [tappable, setTappable] = useState(false), [near, setNear] = useState(false);
  const shown = useRef(0);
  useFrame((_, delta) => {
    const scale = zoom(), presence = macroPresence(scale), step = Math.min(delta, .1), t = time.current += active ? step : 0;
    // (a clock of its own for fading in: a creature arrives even while the reef holds still)
    const clock = shown.current += step;
    for (const { home: { species: id }, perch } of life.creatures) {
      perch.stir?.(t);
      const body = bodies.get(id);
      if (!body) { since.delete(id); continue; }
      let own = since.get(id);
      if (!own) since.set(id, own = { arrived: clock, responded: -Infinity });
      const seen = presence * Math.min(1, (clock - own.arrived) / ARRIVE);
      body.body.visible = seen > .01;
      if (!body.body.visible) continue;
      for (const material of body.fading) material.opacity = seen;
      const age = t - own.responded;
      body.animate(t, age < 3.6 ? smoothstep(.15, .8, age) * (1 - smoothstep(1.7, 3.6, age)) : 0);
    }
    if (!near && scale > LOAD_FROM) setNear(true);
    if (tappable ? presence < TAPPABLE[1] : presence > TAPPABLE[0]) setTappable(!tappable);
  });

  const least = MIN_TAP * tapScale;
  return <>{life.creatures.map((c) => <group key={c.home.species}>
    <primitive object={c.root} />
    <group position={[c.home.x, c.home.floor, c.home.z]} rotation={[0, YAW[c.home.kind] ?? 0, 0]}>
      {near && <Creature species={c.home.species} kind={c.home.kind} ocean={ocean} lite={lite} bodies={bodies} />}
      <mesh visible={false} position={c.middle} scale={[2 * Math.max(c.half.x, least), 2 * Math.max(c.half.y, least), 2 * Math.max(c.half.z, least)]}
        onClick={(event) => {
          if (event.delta > TAP_SLOP) return;
          event.stopPropagation();
          // Its home, seen in the middle of the screen (the explorer looks at the plane above it).
          if (tappable) onPress(c.home.species);
          else onFocus?.(c.home.x, c.home.z + SLANT * (-.15 - c.home.floor - c.middle.y), FOCUS);
        }}>
        <boxGeometry />
      </mesh>
    </group>
  </group>)}</>;
}
