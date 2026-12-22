import type { ComponentProps } from 'react';
import { Canvas } from '@react-three/fiber';
import { AMBIENT_FPS, FramePacer, FrameRateContext } from './frame-pacer';
import { ProgramKeeper } from './program-keeper';
import { sceneQuality, SceneQualityContext } from './scene-quality';
import { GovernorContext, useCanvasGovernor } from './governor';
import { CanvasDprContext } from './scene-performance';

/**
 * The sharpest a browser on a touch screen (a phone's or a tablet's: its pointer is coarse) draws the scene at, pixels per point, until a phone
 * browser's /perf run shows 2 is affordable there: at 2 a phone fills 2.56 times the pixels of the 1.25 the web drew at before, and the governor
 * steps a level down only after seconds of slow frames (at 1.5, 1.44 times). A computer's screen (a fine pointer) draws at up to 2.
 */
export const TOUCH_WEB_DPR = 1.5;

/**
 * The drawing buffer's pixels per point a browser draws the scene at. As on a phone (scene-canvas.native.tsx), the screen's own sharpness up to
 * the quality governor's level (2, the look as designed, down to 1.25 on a browser that cannot keep up: governor.tsx), never less than 1; on a
 * touch screen (`touch`) no more than TOUCH_WEB_DPR. A canvas with a touch cap of its own (`touchCap`: Home's card, CARD_TOUCH_WEB_DPR in
 * card-dpr.ts) draws on a touch screen at the screen's sharpness up to that cap, scaled by the governor's share of a phone's 2, so a phone
 * browser that cannot keep up sheds pixels on every rung (1.25 down to 0.78 at 2 pixels a point, as wave 1's fixed 1.25 did). A ratio given
 * (`dpr`, /inspect's) or pinned (EXPO_PUBLIC_WEB_DPR, e.g. 1.25: for measuring against builds that drew at it, which the harness's builds set;
 * restart Metro with --clear) is scaled the same way, as the web's fixed 1.25 was. (Read here rather than once: the tests switch it.)
 */
export function webDpr(given: number | undefined, level: number, device: number, touch = false, touchCap?: number) {
  const pinned = given ?? (Number(process.env.EXPO_PUBLIC_WEB_DPR) || undefined);
  if (pinned !== undefined) return pinned * level / 2;
  if (touch && touchCap !== undefined) return Math.min(Math.max(1, device), touchCap) * level / 2;
  return Math.min(Math.max(1, device), level, touch ? TOUCH_WEB_DPR : Infinity);
}

const ownSize = { offsetSize: true } as const;

/** Whether the browser's main pointer is a finger (a phone's or a tablet's screen), as far as it says. */
const touchScreen = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

/**
 * Browsers draw with the real GPU, so the scene runs at full quality unless a tier is forced. While its frameloop is
 * 'always' the scene draws `fps` times a second (60, or half that on a machine that cannot hold it: governor.tsx) and moves by the time
 * between frames, so animals swim at the same speed at any rate (frame-pacer.tsx).
 * `touchDpr`: a touch cap of its own, scaled by the governor (`webDpr`; Home's card gives CARD_TOUCH_WEB_DPR); without one, TOUCH_WEB_DPR.
 */
export function SceneCanvas({ children, frameloop = 'always', fps = AMBIENT_FPS, dpr, touchDpr, ...props }: ComponentProps<typeof Canvas> & { fps?: number; touchDpr?: number }) {
  const paced = frameloop === 'always';
  // The quality governor (governor.tsx) halves the rate at rest, then steps the resolution down from the screen's own sharpness, while the machine cannot keep up.
  const { governor, level, rest } = useCanvasGovernor(), rate = Math.min(fps, rest);
  const drawn = webDpr(typeof dpr === 'number' ? dpr : undefined, level.dpr, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, touchScreen(), touchDpr);
  // Sized by its own box, not by the room it takes on screen: Home's print leans, and measured on screen its scene was drawn a few points
  // too large, so the island sat off its middle and the edges were cut.
  return <Canvas {...props} dpr={drawn} frameloop={paced ? 'demand' : frameloop} resize={ownSize}>
    <FrameRateContext.Provider value={paced ? rate : 60}>
      <SceneQualityContext.Provider value={sceneQuality(false)}><GovernorContext.Provider value={governor}><CanvasDprContext.Provider value={drawn}>{children}</CanvasDprContext.Provider></GovernorContext.Provider></SceneQualityContext.Provider>
    </FrameRateContext.Provider>
    {paced && <FramePacer fps={rate} />}
    <ProgramKeeper />
  </Canvas>;
}
