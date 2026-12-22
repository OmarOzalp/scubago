import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MACRO_SPECIES, type MacroSpecies } from '@/lib/macro-life';
import { smoothstep } from '@/lib/steering';
import { CLOSE_UP_FLOOR } from './close-up-stage';
import { buildBody } from './macro-bodies';
import { disposeMacroModel, loadMacroModel } from './macro-loader';
import { bodyPoints, closeUpFrame, CLOSE_UP_POSE, outlineOf, pivotOffset, type CloseUpFrame, type Turn } from './scene-camera';
import { disposeSkeletons } from './skeleton-dispose';

/** A small reef creature's model for its close-up: read as the screen opens and let go as it closes. */
export function useMacroModel(species: MacroSpecies | null) {
  const [attempt, setAttempt] = useState(0), [state, setState] = useState<{ species: MacroSpecies; gltf?: GLTF; attempt: number } | null>(null);
  useEffect(() => {
    if (!species) return;
    let current = true, loaded: GLTF | null = null;
    loadMacroModel(species).then((gltf) => {
      if (!current) { disposeMacroModel(gltf); return; }
      loaded = gltf;
      setState({ species, gltf, attempt });
    }).catch((error) => { if (current) { console.warn(`${species} failed to load`, error); setState({ species, attempt }); } });
    return () => { current = false; if (loaded) disposeMacroModel(loaded); };
  }, [species, attempt]);
  const own = state && state.species === species && state.attempt === attempt ? state : null;
  return { gltf: own?.gltf ?? null, failed: !!own && !own.gltf, retry: () => setAttempt((n) => n + 1) };
}

/**
 * The close-up framed to a small creature, and how high it is held (`y`): standing on the stage's sand, as it lives, but for the pipefish, which
 * hangs in the water; the camera follows it there.
 */
export function frameMacro(species: MacroSpecies, gltf: GLTF): { frame: CloseUpFrame; y: number } {
  const points = bodyPoints(gltf.scene), frame = closeUpFrame(outlineOf(points));
  if (species === 'ornate-ghost-pipefish') return { frame, y: CLOSE_UP_POSE.y };
  let foot = Infinity;
  for (let i = 1; i < points.length; i += 3) foot = Math.min(foot, points[i]);
  const y = CLOSE_UP_FLOOR.y - foot * CLOSE_UP_POSE.scale;
  return { frame: { ...frame, at: [frame.at[0], frame.at[1] + y - CLOSE_UP_POSE.y, frame.at[2]] }, y };
}

/** How far it turns from side to side by itself, and how long a turn takes there and back (s). */
const SWAY = { turn: .45, every: 16 } as const;
/** Every so often it does what it does when a diver comes near (macro-bodies.ts): once every `every` seconds, from `from`, over `rise`, `hold` and `fall`. */
const ANSWER = { every: 11, from: 5, rise: .5, hold: 1.1, fall: 1.4 } as const;
const NO_TURN: Turn = { yaw: 0, tilt: 0 };

/** One of the reef's small creatures in the close-up (/inspect), posed as the swimmers are (CLOSE_UP_POSE), moving as it does in its home on the reef. */
export function MacroCloseUp({ species, gltf, active, turn, pivot, y }: { species: MacroSpecies; gltf: GLTF; active: boolean; turn?: RefObject<Turn>; pivot: readonly [number, number, number]; y: number }) {
  const built = useMemo(() => buildBody(MACRO_SPECIES[species], gltf.scene, true), [species, gltf]);
  useEffect(() => () => disposeSkeletons(built.body), [built]);
  const group = useRef<Group>(null), time = useRef(0), spot = useRef([0, 0, 0]);
  useFrame((_, delta) => {
    if (active) time.current += Math.min(delta, .1);
    const t = time.current, s = t % ANSWER.every - ANSWER.from, { rise, hold, fall } = ANSWER;
    built.animate(t, smoothstep(0, rise, s) * (1 - smoothstep(rise + hold, rise + hold + fall, s)));
    if (!group.current) return;
    const a = .04, b = CLOSE_UP_POSE.yaw + SWAY.turn * Math.sin(t * Math.PI * 2 / SWAY.every), by = turn?.current ?? NO_TURN, at = spot.current;
    pivotOffset(pivot, CLOSE_UP_POSE.scale, a, b, 0, by, at);
    group.current.position.set(at[0], y + at[1], at[2]);
    group.current.rotation.set(a + by.tilt, b + by.yaw, 0);
  });
  return <group ref={group} position={[0, y, 0]} rotation={[0, CLOSE_UP_POSE.yaw, 0]} scale={CLOSE_UP_POSE.scale}><primitive object={built.body} dispose={null} /></group>;
}
