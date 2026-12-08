import type { ComponentProps } from 'react';
import { Canvas } from '@react-three/fiber';
import { AMBIENT_FPS, FramePacer, FrameRateContext } from './frame-pacer';
import { ProgramKeeper } from './program-keeper';
import { sceneQuality, SceneQualityContext } from './scene-quality';
import { GovernorContext, useCanvasGovernor } from './governor';
import { CanvasDprContext } from './scene-performance';

/**
 * The drawing buffer's pixels per point a browser draws the scene at. As on a phone (scene-canvas.native.tsx), the screen's own sharpness up to
 * the quality governor's level (2, the look as designed, down to 1.25 on a phone browser that cannot keep up: governor.tsx), never less than 1.
 * A ratio given (`dpr`, /inspect's) or pinned (EXPO_PUBLIC_WEB_DPR, e.g. 1.25: for measuring against builds that drew at it; restart Metro with
 * --clear) is scaled by the governor's share of a phone's 2, as the web's fixed 1.25 was. (Read here rather than once: the tests switch it.)
 */
export function webDpr(given: number | undefined, level: number, device: number) {
  const pinned = given ?? (Number(process.env.EXPO_PUBLIC_WEB_DPR) || undefined);
  return pinned !== undefined ? pinned * level / 2 : Math.min(Math.max(1, device), level);
}

/**
 * Browsers draw with the real GPU, so the scene runs at full quality unless a tier is forced. While its frameloop is
 * 'always' the scene draws `fps` times a second, 30 unless asked for more: it is ambient, and moves by the time between
 * frames, so animals swim at the same speed at any rate (frame-pacer.tsx). `fps` 60 or more draws at every refresh.
 */
export function SceneCanvas({ children, frameloop = 'always', fps = AMBIENT_FPS, dpr, ...props }: ComponentProps<typeof Canvas> & { fps?: number }) {
  const paced = frameloop === 'always' && fps < 60;
  // The quality governor (governor.tsx) steps the resolution down from the screen's own sharpness while the GPU cannot keep up.
  const { governor, level } = useCanvasGovernor();
  const drawn = webDpr(typeof dpr === 'number' ? dpr : undefined, level.dpr, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  return <Canvas {...props} dpr={drawn} frameloop={paced ? 'demand' : frameloop}>
    <FrameRateContext.Provider value={paced ? fps : 60}>
      <SceneQualityContext.Provider value={sceneQuality(false)}><GovernorContext.Provider value={governor}><CanvasDprContext.Provider value={drawn}>{children}</CanvasDprContext.Provider></GovernorContext.Provider></SceneQualityContext.Provider>
    </FrameRateContext.Provider>
    {paced && <FramePacer fps={fps} />}
    <ProgramKeeper />
  </Canvas>;
}
