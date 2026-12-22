import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { addAfterEffect, useFrame, useThree } from '@react-three/fiber';
import { islandFrameStats, slowFrameMs } from '@/lib/frame-stats';
import { perfReport } from '@/lib/perf-report';
import { GOVERNOR_LEVELS, JS_LEVELS, REST_RATES, type Governor } from '@/lib/quality-governor';
import { useGovernor } from './governor';
import { useFrameRate } from './frame-pacer';
import { useSceneQuality } from './scene-quality';

/** Development-only JS frame timing; Expo GL may present later on its native queue. */
export function ScenePerformance({ ready, active }: { ready: boolean; active: boolean }) {
  const [started] = useState(() => performance.now());
  const sample = useRef({ first: false, frames: 0, seconds: 0, slow: 0 });
  const late = slowFrameMs(useFrameRate()) / 1000;
  useFrame(({ gl }, delta) => {
    const value = sample.current;
    if (!value.first) {
      value.first = true;
      console.info(`[island] first scene frame: ${Math.round(performance.now() - started)}ms after mount`);
    }
    if (!ready || !active || value.frames >= 122) return;
    value.frames++;
    // Skip the first two frames, which include shader compilation and rig attachment.
    if (value.frames <= 2) return;
    value.seconds += delta;
    if (delta > late) value.slow++;
    if (value.frames === 122) console.info(`[island] 120 JS frames: ${Math.round(120 / value.seconds)}fps scheduled (not display FPS); ${value.slow} frames over ${Math.round(late * 1000)}ms; ${gl.info.render.calls} draw calls; ${gl.info.render.triangles} triangles; ${gl.info.programs?.length ?? '?'} shader programs`);
  });
  return null;
}

/** Drawing-buffer pixels per point of a canvas whose resolution is set by its layout (a phone's: scene-canvas.native.tsx); null where three.js's pixel ratio says it. */
export const CanvasDprContext = createContext<number | null>(null);

/**
 * How long (ms) a canvas's frame waited at its start for the GL thread (a phone with back-pressure on: scene-canvas.native.tsx), keyed by its
 * renderer: written there, read and cleared (-1: not measured) by FrameReport with the rest of the frame.
 */
const waits = new WeakMap<object, { ms: number }>();
export function glWaitOf(gl: object) {
  let wait = waits.get(gl);
  if (!wait) { wait = { ms: -1 }; waits.set(gl, wait); }
  return wait;
}

/** Where a governor is, for the report: "60 a second · GPU 1/4 dpr 1.75 · JS 0/3 as designed". */
const rungsOf = (governor: Governor) =>
  `${governor.restRate()} a second · GPU ${governor.level()}/${GOVERNOR_LEVELS.length - 1} ${governor.current().name} · JS ${governor.jsLevel()}/${JS_LEVELS.length - 1} ${governor.jsCurrent().name}`;
/**
 * What the report says of a canvas's governor, read when it changes and kept as state: the React Compiler keeps a value worked out from the
 * governor while rendering for as long as the governor is the same object, so a read there stays at the first rungs.
 */
const governorState = (governor: Governor | null) => governor
  ? { levelName: governor.describe(), level: governor.level() + 10 * governor.jsLevel() + 100 * governor.restLevel(), rungs: rungsOf(governor) }
  : { levelName: 'off', level: 0, rungs: undefined };

/**
 * Feeds the performance report (src/lib/perf-report.ts) with every frame this canvas draws: ms since its last frame, the JS time from the
 * first frame callback until three.js has issued its draw calls (less any GL-thread wait), the renderer's counts and, on a frame that measured
 * it, its GL-thread wait;
 * and the canvas's quality governor (governor.tsx) with the same. Two clock reads and a few numbers written a frame: it is always on. A canvas
 * asleep draws nothing and feeds nothing; the first frame after a pause is a stall, which the report counts apart. What the renderer holds
 * (programs, geometries, textures) is read every SAMPLE_EVERY frames (perf-report.ts), and each change of the governor's is noted with its time.
 */
export function FrameReport({ name }: { name: string }) {
  const gl = useThree((state) => state.gl);
  const governor = useGovernor();
  const [{ levelName, level, rungs }, setGoverned] = useState(() => governorState(governor));
  useEffect(() => governor?.subscribe(() => {
    setGoverned(governorState(governor));
    perfReport.count(`${name}: quality governor to ${governor.describe()}`);
    const change = governor.changes().at(-1);
    if (change) {
      const nameOf = (at: number) => (change.ladder === 'rest' ? `${REST_RATES[at]} a second` : (change.ladder === 'gpu' ? GOVERNOR_LEVELS : JS_LEVELS)[at].name);
      perfReport.note(name, `governor ${{ rest: 'at rest', gpu: 'GPU', js: 'JS' }[change.ladder]} ${nameOf(change.from)} to ${nameOf(change.to)} (${Math.round(change.missShare * 100)}% late · JS ${change.jsMs.toFixed(1)} · GL wait ${change.glMs.toFixed(1)} ms)`);
    }
  }), [governor, name]);
  useEffect(() => perfReport.renderer(name, gl.info), [gl, name]);
  const fps = useFrameRate(), quality = useSceneQuality(), canvasDpr = useContext(CanvasDprContext);
  const dpr = Math.round((canvasDpr ?? gl.getPixelRatio()) * 100) / 100;
  useEffect(() => { perfReport.info(name, { fps, quality, dpr, level, levelName, rungs }); }, [name, fps, quality, dpr, level, levelName, rungs]);
  const timing = useRef({ start: 0, last: 0 });
  useFrame(() => { timing.current.start = performance.now(); }, -1000);
  // (after effects are global to every canvas: only the one whose frame this was has its start set)
  useEffect(() => addAfterEffect(() => {
    const value = timing.current;
    if (!value.start) return;
    const wait = glWaitOf(gl), glWait = wait.ms;
    wait.ms = -1;
    // (the JavaScript's own time: a frame that waited for the GL thread did so inside it, just after its start)
    const now = performance.now(), js = now - value.start - Math.max(0, glWait);
    value.start = 0;
    if (value.last) {
      const interval = now - value.last;
      perfReport.frame(name, interval, js, gl.info.render.calls, gl.info.render.triangles, glWait);
      governor?.frame(interval, fps, js, glWait);
    }
    value.last = now;
  }), [gl, name, governor, fps]);
  return null;
}

/**
 * On-device readout (EXPO_PUBLIC_ISLAND_PERF=1, the EAS preview profile): per frame, the JS time from
 * the first frame callback until three.js has issued its draw calls, the renderer's counts, and about
 * once a second how long Expo GL's queue takes to finish the frame (a GPU-bound frame shows up there,
 * not in JS time). Feeds islandFrameStats for the badge drawn over the card.
 */
export function IslandPerfProbe() {
  const gl = useThree((state) => state.gl);
  const quality = useSceneQuality();
  const fps = useFrameRate();
  const timing = useRef({ start: 0, last: 0, sampled: 0 });
  // Runs before every other frame callback (the motion steps at -1).
  useFrame(() => { timing.current.start = performance.now(); }, -1000);
  useEffect(() => addAfterEffect(() => {
    const value = timing.current;
    if (!value.start) return;
    const now = performance.now(), js = now - value.start;
    value.start = 0;
    if (now - value.sampled > 1000) {
      value.sampled = now;
      const flush = (gl.getContext() as { flushEXP?: () => void }).flushEXP;
      if (flush) {
        const before = performance.now();
        flush.call(gl.getContext());
        islandFrameStats.gl(performance.now() - before);
      }
    }
    if (value.last) islandFrameStats.frame((now - value.last) / 1000, js, gl.info.render.calls, gl.info.render.triangles, quality, fps);
    value.last = now;
  }), [gl, quality, fps]);
  return null;
}
