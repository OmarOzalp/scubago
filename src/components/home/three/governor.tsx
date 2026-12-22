import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { createGovernor, GOVERNOR_LEVELS, REST_RATES, type Governor } from '@/lib/quality-governor';

/**
 * The canvas's quality governor (src/lib/quality-governor.ts): made by SceneCanvas, fed by the scene's FrameReport, read by SceneCanvas for
 * the drawing buffer's resolution. `EXPO_PUBLIC_QUALITY_GOVERNOR=0` (restart Metro with --clear) turns it off: always as designed.
 */
export const GovernorContext = createContext<Governor | null>(null);
export const useGovernor = () => useContext(GovernorContext);

const OFF = process.env.EXPO_PUBLIC_QUALITY_GOVERNOR === '0';

/** Which of the rest rates the last canvas found this device holds: the next (the explorer after Home) starts there rather than finding out again. */
let restFound = 0;
function canvasGovernor() {
  const governor = createGovernor({ startRest: restFound });
  governor.subscribe(() => { restFound = governor.restLevel(); });
  return governor;
}
/** What one canvas found, forgotten (the tests). */
export const forgetRest = () => { restFound = 0; };

/** A canvas's own governor (null when switched off), its level now, and how often (a second) it draws at rest. */
export function useCanvasGovernor() {
  const [governor] = useState(() => (OFF ? null : canvasGovernor()));
  const subscribe = (listener: () => void) => governor?.subscribe(listener) ?? (() => {});
  const level = useSyncExternalStore(subscribe, () => governor?.level() ?? 0, () => 0);
  const rest = useSyncExternalStore(subscribe, () => governor?.restRate() ?? REST_RATES[0], () => REST_RATES[0]);
  return { governor, level: GOVERNOR_LEVELS[level], rest };
}

/**
 * In the canvas: the governor judges only the steady scene. While it is being built, behind its picture, still, paused or out of sight,
 * its frames are not load (a build step, a compile, a frame on demand), so they are not counted.
 */
export function GovernorHold({ hold }: { hold: boolean }) {
  const governor = useGovernor();
  useEffect(() => { governor?.hold(hold); }, [governor, hold]);
  return null;
}
