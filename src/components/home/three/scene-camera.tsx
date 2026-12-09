import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree, type RootState } from '@react-three/fiber';
import { OrthographicCamera } from 'three';
import { cardCamera, OCEAN_GROWTH, VIEW_SPAN } from '@/lib/steering';

/**
 * How much of the close-up's stage (/inspect) is fitted across the canvas's shorter side (world units): its animal, scaled to 4.5
 * (animated-marine.tsx), fills about 70% of a phone's width side on, with room left for it to turn.
 */
export const INSPECT_SPAN = 5;

/**
 * Fit the view: the swimming area at `scale` (1 at the first level) across the canvas's shorter side. The one place the card's camera is
 * posed: from (0, 12, 6 + f) looking at (0, -.15, f), f the card's focus (CARD_FOCUS_Z, steering.ts), so the island sits a little higher on
 * the card at the camera's one angle. /inspect keeps its own pose and only looks at its animal (INSPECT_SPAN across).
 */
export function fit({ camera, size, invalidate }: Pick<RootState, 'camera' | 'size' | 'invalidate'>, inspect: boolean, scale: number) {
  if (!(camera instanceof OrthographicCamera)) return;
  camera.zoom = Math.max(1, Math.min(size.width, size.height)) / (inspect ? INSPECT_SPAN : VIEW_SPAN * scale);
  if (inspect) camera.lookAt(0, .2, 0);
  else {
    const { position: [x, y, z], target } = cardCamera();
    camera.position.set(x, y, z);
    camera.lookAt(target[0], target[1], target[2]);
  }
  camera.updateProjectionMatrix();
  invalidate();
}

/**
 * Keep the whole swimming area in frame at phone, tablet and browser sizes. `scale` pulls the view
 * back as the ocean grows with the island's level (oceanScale in steering.ts); a change eases in at
 * the same pace as the animals' space widens, so nothing jumps.
 */
export function SceneCamera({ inspect = false, scale = 1 }: { inspect?: boolean; scale?: number }) {
  const get = useThree((state) => state.get);
  const width = useThree((state) => state.size.width), height = useThree((state) => state.size.height);
  const shown = useRef(scale), posed = useRef(false);
  // R3F owns the mutable Three camera; update it after React commits the viewport.
  useLayoutEffect(() => { fit(get(), inspect, shown.current); }, [get, width, height, inspect]);
  useFrame((state, delta) => {
    // (posed again at the first frame: the canvas's own onCreated looks at the island's middle after this component's layout effect)
    if (!posed.current) { posed.current = true; fit(state, inspect, shown.current); }
    const gap = scale - shown.current;
    if (Math.abs(gap) < 1e-4) return;
    // A long or out-of-order frame never makes the view jump.
    const dt = Math.max(0, Math.min(delta, .1));
    shown.current = Math.abs(gap) < 2e-3 ? scale : shown.current + gap * (1 - Math.exp(-OCEAN_GROWTH.ease * dt));
    fit(state, inspect, shown.current);
  });
  return null;
}
