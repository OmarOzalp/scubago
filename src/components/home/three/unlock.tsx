import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';

/**
 * How the island grows into a new level while it is on screen: newly unlocked props rise or grow in
 * over `duration` seconds (quicker in lite quality). Without animation (reduced motion, or the scene
 * paused) they are simply there.
 */
export type Growth = {
  animate: boolean; duration: number;
  /** Make a rising islet look under water below the surface; returns the undo (see islet-material.ts). */
  submerge?: (group: Group) => () => void;
};
export const GrowthContext = createContext<Growth>({ animate: false, duration: 3.5 });
export const GROWTH_SECONDS = { full: 3.5, lite: 2 };
/** How far below its place (units) an islet starts: deep enough that its sand and palm are out of sight. */
export const ISLET_DEPTH = .7;
const easeInOut = (t: number) => t * t * (3 - 2 * t);

/**
 * Something the island gains at level `at`. If it appears while the island is already shown, it
 * rises from the water (`rise`: an islet, carrying what stands on it) or grows from nothing (`grow`:
 * coral, a rock, a palm); present from the start, it is simply there. Only while it rises or grows
 * does it ask anything of the frames (`Frames`): an island has dozens of these, and once in place they
 * cost a frame nothing.
 */
export function Unlock({ at, level, kind, children }: { at: number; level: number; kind: 'rise' | 'grow'; children: ReactNode }) {
  const { animate, duration, submerge } = useContext(GrowthContext);
  const present = level >= at;
  const [initially] = useState(present);
  // (in place: there from the start, or grown in; gone and back, it grows in again)
  const [done, setDone] = useState(initially);
  const [was, setWas] = useState(present);
  if (was !== present) { setWas(present); if (!present) setDone(false); }
  const group = useRef<Group>(null);
  // How far it has grown in (0 hidden, 1 in place). Set only from effects and frames, never as JSX props:
  // a re-render must not undo a rise part-way.
  const progress = useRef(initially ? 1 : 0);
  // While an islet is rising, the undo for its underwater look.
  const underwater = useRef<(() => void) | null>(null);
  const surface = () => { underwater.current?.(); underwater.current = null; };
  const apply = (t: number) => {
    const g = group.current, e = easeInOut(t);
    if (!g) return;
    if (kind === 'rise') g.position.y = e >= 1 ? 0 : -ISLET_DEPTH * (1 - e);
    else g.scale.setScalar(Math.max(.001, e));
  };
  useLayoutEffect(() => {
    // Gone (the level is held back for its level-up, or fell): when it comes back, it grows in again.
    if (!present) { progress.current = 0; surface(); return; }
    if (!animate) progress.current = 1;
    apply(progress.current);
    if (kind === 'rise' && progress.current < 1 && !underwater.current && group.current && submerge) underwater.current = submerge(group.current);
    if (progress.current >= 1) surface();
  });
  useLayoutEffect(() => surface, []);
  const grow = (delta: number) => {
    if (progress.current < 1) {
      progress.current = animate ? Math.min(1, progress.current + Math.min(delta, .05) / duration) : 1;
      apply(progress.current);
    }
    if (progress.current >= 1) { surface(); setDone(true); }
  };
  return present ? <>
    <group ref={group}>{children}</group>
    {!done && <Frames onFrame={grow} />}
  </> : null;
}

/**
 * Calls `onFrame` with each frame's time for as long as it is mounted: what changes over a few seconds (growing in, rising) mounts it while it
 * changes, so that nothing is asked of the frames once it is done (each frame subscription is a call every frame, for the canvas's life).
 */
export function Frames({ onFrame }: { onFrame: (delta: number) => void }) {
  useFrame((_, delta) => onFrame(delta));
  return null;
}
