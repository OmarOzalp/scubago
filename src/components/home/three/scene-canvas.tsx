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
 * Home's card on a touch screen's browser draws no sharper than the 1.25 pixels a point every web canvas drew at before (wave 1's): at the 1.5 the
 * explorer keeps there, the card shaded 1.44 times the pixels and a phone browser on the software renderer took a quarter longer a frame with the
 * same animals (docs/island-performance.md, "Cost of the full cast"). The explorer, at 1.5, measures as base did at 1.25.
 */
export const CARD_TOUCH_WEB_DPR = 1.25;

/**
 * The drawing buffer's pixels per point a browser draws the scene at. As on a phone (scene-canvas.native.tsx), the screen's own sharpness up to
 * the quality governor's level (2, the look as designed, down to 1.25 on a browser that cannot keep up: governor.tsx), never less than 1; on a
 * touch screen (`touch`) no more than `touchCap` (TOUCH_WEB_DPR; Home's card CARD_TOUCH_WEB_DPR). A ratio given (`dpr`, /inspect's) or pinned (EXPO_PUBLIC_WEB_DPR, e.g. 1.25: for measuring
 * against builds that drew at it, which the harness's builds set; restart Metro with --clear) is scaled by the governor's share of a phone's 2,
 * as the web's fixed 1.25 was. (Read here rather than once: the tests switch it.)
 */
export function webDpr(given: number | undefined, level: number, device: number, touch = false, touchCap: number = TOUCH_WEB_DPR) {
  const pinned = given ?? (Number(process.env.EXPO_PUBLIC_WEB_DPR) || undefined);
  return pinned !== undefined ? pinned * level / 2 : Math.min(Math.max(1, device), level, touch ? touchCap : Infinity);
}

/** Whether the browser's main pointer is a finger (a phone's or a tablet's screen), as far as it says. */
const touchScreen = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

/**
 * Browsers draw with the real GPU, so the scene runs at full quality unless a tier is forced. While its frameloop is
 * 'always' the scene draws `fps` times a second, 30 unless asked for more: it is ambient, and moves by the time between
 * frames, so animals swim at the same speed at any rate (frame-pacer.tsx). `fps` 60 or more draws at every refresh.
 * `touchDpr`: the sharpest it draws at on a touch screen (TOUCH_WEB_DPR unless given: Home's card gives CARD_TOUCH_WEB_DPR).
 */
export function SceneCanvas({ children, frameloop = 'always', fps = AMBIENT_FPS, dpr, touchDpr = TOUCH_WEB_DPR, ...props }: ComponentProps<typeof Canvas> & { fps?: number; touchDpr?: number }) {
  const paced = frameloop === 'always' && fps < 60;
  // The quality governor (governor.tsx) steps the resolution down from the screen's own sharpness while the GPU cannot keep up.
  const { governor, level } = useCanvasGovernor();
  const drawn = webDpr(typeof dpr === 'number' ? dpr : undefined, level.dpr, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, touchScreen(), touchDpr);
  return <Canvas {...props} dpr={drawn} frameloop={paced ? 'demand' : frameloop}>
    <FrameRateContext.Provider value={paced ? fps : 60}>
      <SceneQualityContext.Provider value={sceneQuality(false)}><GovernorContext.Provider value={governor}><CanvasDprContext.Provider value={drawn}>{children}</CanvasDprContext.Provider></GovernorContext.Provider></SceneQualityContext.Provider>
    </FrameRateContext.Provider>
    {paced && <FramePacer fps={fps} />}
    <ProgramKeeper />
  </Canvas>;
}
