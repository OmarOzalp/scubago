import { createContext, useContext, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

/** How often a scene draws unless told otherwise (Home's card, the explorer at rest); the quality governor halves it where that cannot be held (quality-governor.ts REST_RATES). */
export const AMBIENT_FPS = 60;
/** Below 60, the next frame is asked for this long (ms) before it is due, so it lands on the display refresh it belongs to rather than the one after. */
export const LEAD_MS = 8;
/** At 60, a refresh this much (ms) short of a frame's time since the last counts as due: every refresh of a 60 Hz screen, every second one of a 120 Hz screen. */
export const SLACK_MS = 6;

/** How often the scene draws while it animates (60 unless paced), for readouts that call a frame slow only when it is late for that. */
export const FrameRateContext = createContext(60);
export const useFrameRate = () => useContext(FrameRateContext);

/**
 * Draws a canvas that is on demand (frameloop 'demand') `fps` times a second for as long as it is mounted.
 * - At 60 it asks at each refresh of the screen that a frame is due by (a fast screen draws 60 too, not its 90 or 120).
 * - Below 60 each frame asks, a little before it is due, for the next one `1000 / fps` ms after its own start. A frame drawn for another
 *   reason (the explorer asks for one every refresh while fingers are down, the view eases, or it follows an animal met in the water)
 *   puts the next paced one back, so those run at the display's rate for as long as they last and the scene falls back to
 *   `fps` as soon as they stop; on the quality governor's "steady 30" rung the explorer asks for none, and a follow pans on
 *   these paced frames alone (explorer-camera.tsx).
 * A device too slow for `fps` just draws as fast as it can: the next is asked for the moment the last is done. Everything the scene does is
 * worked out from the time between frames, so its speed is the same at any rate.
 */
export function FramePacer({ fps }: { fps: number }) {
  const invalidate = useThree((state) => state.invalidate);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const refreshes = fps >= 60;
  useEffect(() => {
    invalidate();
    if (!refreshes) return () => clearTimeout(timer.current);
    let last = -Infinity, next = 0;
    const refresh = (now: number) => {
      if (now - last >= 1000 / fps - SLACK_MS) { last = now; invalidate(); }
      next = requestAnimationFrame(refresh);
    };
    next = requestAnimationFrame(refresh);
    return () => cancelAnimationFrame(next);
  }, [invalidate, refreshes, fps]);
  // First in the frame, so the next one is timed from where this one started rather than from where it ended.
  useFrame(() => {
    if (refreshes) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(invalidate, Math.max(0, 1000 / fps - LEAD_MS));
  }, -1000);
  return null;
}
