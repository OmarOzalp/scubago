import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { isDevice } from 'expo-device';
import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { AMBIENT_FPS, FramePacer, FrameRateContext } from './frame-pacer';
import { ProgramKeeper } from './program-keeper';
import { CanvasDprContext, glWaitOf } from './scene-performance';
import { GovernorContext, useCanvasGovernor } from './governor';
import { sceneQuality, SceneQualityContext } from './scene-quality';

/**
 * Pause before the next simulator frame: frames start at least 50ms apart (20fps at most),
 * and the JS thread stays idle for most of the time the last frame took to draw.
 */
export const nextFrameDelay = (cost: number) => Math.max(50 - cost, cost * .8);

/**
 * The simulator draws GL in software on a worker thread, which falls behind if frames are
 * requested on a fixed timer: queued frames pile up and the picture freezes. Instead, render
 * each frame here, wait for the worker to finish it (expo-gl's flushEXP returns once all
 * queued GL work has run), and only then schedule the next one. The scene then animates at
 * whatever rate the simulator can draw, and the picture stays current.
 */
function SimulatorFrames({ active }: { active: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef(false);
  const log = useRef({ frames: 0, total: 0 });
  useEffect(() => {
    running.current = active;
    if (active) invalidate();
    return () => { running.current = false; clearTimeout(timer.current); };
  }, [active, invalidate]);
  // Priority 1 runs after every other frame callback and takes over rendering for this canvas.
  useFrame(({ gl, scene, camera }) => {
    const started = performance.now();
    gl.render(scene, camera);
    (gl.getContext() as { flushEXP?: () => void }).flushEXP?.();
    const cost = performance.now() - started;
    if (__DEV__) {
      const value = log.current;
      value.frames++; value.total += cost;
      if (value.frames === 60) {
        const average = value.total / 60;
        console.info(`[island] simulator GL: ${Math.round(average)}ms per frame, about ${Math.round(1000 / (average + nextFrameDelay(average)))}fps`);
        value.frames = 0; value.total = 0;
      }
    }
    clearTimeout(timer.current);
    if (running.current) timer.current = setTimeout(invalidate, nextFrameDelay(cost));
  }, 1);
  return null;
}

/** A phone's frames that wait for the GL thread (GlBackpressure): one in this many. */
export const GL_WAIT_EVERY = 3;

/**
 * Back-pressure on a phone's GL thread (EXPO_PUBLIC_GL_BACKPRESSURE=1: the EAS `preview-glwait` profile only, beside a plain `preview` build
 * for the same phone; production leaves it off until a device report says it helps). Expo GL runs what three.js issues on a GL thread of its
 * own, after the JavaScript has moved on (a frame's commands go to it at endFrameEXP, as the frame's JavaScript ends: EXGLNativeContext.cpp
 * `endNextBatch`), so a phone whose GL thread cannot keep up looks on time to the JavaScript's clock while frames queue up behind it: the
 * quality governor would never see it. On one frame in GL_WAIT_EVERY this waits for the GL thread to work through what is queued (expo-gl's
 * flushEXP, EXWebGLMethodsDraw.cpp: a no-op batch the JavaScript blocks on) and hands the wait to the frame's report and governor
 * (scene-performance.tsx `glWaitOf`), which judge the GL thread by it and do not count it against the frame. It is the GL thread's command
 * processing, not the GPU finishing its work (the driver may still queue that), so the report calls it "GL-thread wait". It costs: on that
 * frame the JavaScript waits out the last frame's GL work instead of overlapping it. It waits just after the frame pacer has timed the next
 * frame (priority -999, after -1000), so the wait comes out of the frame's slack, and the next frame is late only when this one's JavaScript
 * and wait together outrun the frame time. No more than GL_WAIT_EVERY frames are ever queued.
 */
function GlBackpressure() {
  const since = useRef(0);
  useFrame(({ gl }) => {
    const context = gl.getContext() as { flushEXP?: () => void };
    if (!context.flushEXP || ++since.current < GL_WAIT_EVERY) return;
    since.current = 0;
    const before = performance.now();
    context.flushEXP();
    glWaitOf(gl).ms = performance.now() - before;
  }, -999);
  return null;
}

/** (the web's cap for Home's card on a touch screen, scene-canvas.tsx: a phone's resolution is the governor's, `touchDpr` is not read here) */
export const CARD_TOUCH_WEB_DPR = 1.25;

/**
 * Expo GL owns its drawing buffer, so native resolution is controlled by layout. On a phone the scene draws `fps` times a second
 * while its frameloop is 'always', 30 unless asked for more (it is ambient, and moves by the time between frames, so animals swim
 * at the same speed at any rate: frame-pacer.tsx); `fps` 60 or more draws at every refresh. The simulator has its own pace.
 */
export function SceneCanvas({ style, children, frameloop = 'always', fps = AMBIENT_FPS, touchDpr: _touchDpr, ...props }: ComponentProps<typeof Canvas> & { fps?: number; touchDpr?: number }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Two pixels a point on a phone, or fewer while the quality governor finds the phone cannot keep up (governor.tsx).
  const { governor, level } = useCanvasGovernor();
  const scale = Math.min(1, (isDevice ? level.dpr : 1) / PixelRatio.get());
  const paced = isDevice && frameloop === 'always' && fps < 60;
  // (read here rather than once: the tests switch it)
  const backpressure = isDevice && process.env.EXPO_PUBLIC_GL_BACKPRESSURE === '1';
  return <View style={[styles.container, style]} onLayout={({ nativeEvent: { layout } }) => {
    setSize((previous) => previous.width === layout.width && previous.height === layout.height
      ? previous : { width: layout.width, height: layout.height });
  }}>
    {size.width > 0 && size.height > 0 && <Canvas {...props} frameloop={isDevice && !paced ? frameloop : 'demand'} style={{
      // Fiber's native Canvas spreads this over its own `flex: 1`, which would stretch the reduced
      // height back to the card's full height: a GL buffer 1.5x the intended size on a @3x iPhone
      // (3x on the simulator), the extra third drawn off-screen and clipped every frame.
      flex: 0,
      width: size.width * scale,
      height: size.height * scale,
      transform: [{ scale: 1 / scale }],
    }}>
      <FrameRateContext.Provider value={paced ? fps : 60}>
        <SceneQualityContext.Provider value={sceneQuality(!isDevice)}><CanvasDprContext.Provider value={scale * PixelRatio.get()}><GovernorContext.Provider value={isDevice ? governor : null}>
          {children}
          {backpressure && <GlBackpressure />}
        </GovernorContext.Provider></CanvasDprContext.Provider></SceneQualityContext.Provider>
      </FrameRateContext.Provider>
      {!isDevice && <SimulatorFrames active={frameloop === 'always'} />}
      {paced && <FramePacer fps={fps} />}
      <ProgramKeeper />
    </Canvas>}
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
