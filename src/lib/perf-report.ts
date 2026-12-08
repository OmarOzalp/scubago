/**
 * The performance report (src/app/perf.tsx): what the phone itself measured this session, as plain numbers the owner can copy and send.
 * Pure: it keeps marks, episodes (an explorer open, an island switch, each timed from its start), rolling frame statistics for each scene (the
 * GL-thread wait among them, where a phone measures it), what each scene's renderer holds and the quality governor's changes, and a few
 * counters, and formats them as one compact text block. It costs nothing when nobody reads it: a mark is a number put in a map, a frame is a
 * number written into a ring buffer (a scene's counts read every SAMPLE_EVERY frames), and nothing is worked out until the report is asked for.
 *
 * Times are ms on the clock the report is given (performance.now(): on a phone, since the app's process started; on the web, since the page).
 */

/** Milestones of a launch, each kept the first time it happens (in this order in the report). */
export const MILESTONES = [
  ['js-start', 'JS start (root layout evaluated)'],
  ['fonts-ready', 'Fonts ready'],
  ['store-ready', 'Collection read (store ready)'],
  ['home-picture', 'Home: kept picture shown'],
  ['home-frame', 'Home: scene first frame'],
  ['home-first-animal', 'Home: first animal drawn'],
  ['home-animals', 'Home: all its animals present'],
  ['home-built', 'Home: scene fully built'],
  ['explorer-frame', 'Explorer: first frame (first open)'],
  ['explorer-built', 'Explorer: fully built (first open)'],
] as const;
export type Milestone = (typeof MILESTONES)[number][0];
/**
 * Milestones that cannot come before another: Home's animals are all present only once one of them is drawn. One reached first waits (its latest
 * time kept: the island may change before then, an empty one for the demo log's) and is kept at the other's time, if that is later, once it comes.
 */
export const MILESTONE_AFTER: Partial<Record<Milestone, Milestone>> = { 'home-animals': 'home-first-animal' };

/** Something timed from its own start, and its steps (the first time each is reached): an explorer open, an island switch on Home. */
export type EpisodeKind = 'explorer' | 'switch';
export type EpisodeStep = 'picture' | 'frame' | 'animal' | 'complete';
export type Episode = { kind: EpisodeKind; label: string; start: number; steps: Partial<Record<EpisodeStep, number>> };
/** The episodes kept of each kind (the latest). */
export const KEPT_EPISODES = 4;

/**
 * What a scene's frames are measured against: its target rate, quality tier, resolution and the governor's level (`rungs`: where it is on each
 * of its two ladders, quality-governor.ts).
 */
export type SceneInfo = { fps: number; quality: string; dpr: number; level: number; levelName: string; rungs?: string };
/** The renderer's own counts (three.js's `renderer.info`: what it holds on the GPU). */
export type RendererCounts = { memory: { geometries: number; textures: number }; programs?: readonly unknown[] | null };
/**
 * What a scene holds and draws (the renderer's counts, the animals drawn) is read every this many of its frames, and kept: the report shows
 * them as the scene last drew, even once it is asleep or gone (the report's own screen is over it). A few reads every two seconds or so.
 */
export const SAMPLE_EVERY = 64;
/** A scene's notes kept (the latest): what the quality governor changed, and when. */
export const KEPT_NOTES = 10;
/** Frames kept for the rolling statistics: about 8 s at 30 a second. */
export const FRAME_WINDOW = 240;
/** A frame interval longer than this (ms) is a stall (a build step, a program compile, the app in the background), counted apart. */
export const STALL_MS = 250;

export type FrameSummary = {
  frames: number; seconds: number; fps: number; slow: number; stalls: number;
  p50: number; p95: number; max: number; jsMean: number; jsP95: number; draws: number; triangles: number;
  /** The GL-thread wait of the frames that measured it (scene-canvas.native.tsx), the last FRAME_WINDOW of them; null where none did (the web). */
  glWait: { samples: number; p50: number; p95: number } | null;
};

type SceneFrames = {
  interval: Float32Array; js: Float32Array; count: number; next: number;
  /** The GL-thread waits measured (only some frames measure one), in a ring of their own. */
  wait: Float32Array; waits: number; nextWait: number;
  /** Over the whole session, not just the window. */
  total: number; totalSlow: number; totalStalls: number; maxInterval: number;
  draws: number; triangles: number; info: SceneInfo | null;
  /** Where its counts are read from while it lives, and what was last read. */
  renderer: RendererCounts | null; held: { programs: number | null; geometries: number; textures: number } | null;
  /** Numbers read now and then (the animals drawn), each the sum of what each island adds, and what was last read. */
  gauges: Map<string, Set<() => number>>; values: Map<string, number>;
  notes: { at: number; text: string }[];
};

export type ReportEnv = {
  dev: boolean; environment: string; platform: string; device: string; os: string; app: string;
  /** React Native's own startup timing (performance.rnStartupTiming), on the same clock, where there is one. */
  startup?: { startTime?: number | null; initializeRuntimeStart?: number | null; executeJavaScriptBundleEntryPointStart?: number | null; endTime?: number | null } | null;
  screen?: string;
};

const quantile = (values: number[], q: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};

export function createPerfReport(now: () => number = () => globalThis.performance?.now?.() ?? Date.now()) {
  const marks = new Map<Milestone, number>();
  /** Milestones reached before the one they follow (MILESTONE_AFTER), and when. */
  const early = new Map<Milestone, number>();
  /** Milestones that follow nothing for now (`alone`: Home's island has no animals to draw, so none will be drawn first). */
  const alone = new Set<Milestone>();
  const episodes: Episode[] = [];
  const open = new Map<EpisodeKind, Episode>();
  const scenes = new Map<string, SceneFrames>();
  const counters = new Map<string, number>();

  const scene = (name: string) => {
    let s = scenes.get(name);
    if (!s) {
      s = {
        interval: new Float32Array(FRAME_WINDOW), js: new Float32Array(FRAME_WINDOW), count: 0, next: 0, wait: new Float32Array(FRAME_WINDOW), waits: 0, nextWait: 0,
        total: 0, totalSlow: 0, totalStalls: 0, maxInterval: 0, draws: 0, triangles: 0, info: null, renderer: null, held: null, gauges: new Map(), values: new Map(), notes: [],
      };
      scenes.set(name, s);
    }
    return s;
  };
  /** Read what a scene holds and draws, from what is there to read now. */
  const sample = (s: SceneFrames) => {
    const r = s.renderer;
    if (r) s.held = { programs: r.programs?.length ?? null, geometries: r.memory.geometries, textures: r.memory.textures };
    for (const [label, reads] of s.gauges) {
      if (reads.size === 0) continue;
      let sum = 0;
      for (const read of reads) sum += read();
      s.values.set(label, sum);
    }
  };

  return {
    /** A milestone, kept the first time (later ones are ignored), never before the one it follows (MILESTONE_AFTER). */
    mark(name: Milestone, at = now()) {
      if (marks.has(name)) return;
      const after = MILESTONE_AFTER[name];
      if (after && !marks.has(after) && !alone.has(name)) { early.set(name, at); return; }
      marks.set(name, after && marks.has(after) ? Math.max(at, marks.get(after)!) : at);
      for (const [waiting, was] of early) {
        if (MILESTONE_AFTER[waiting] !== name) continue;
        early.delete(waiting);
        marks.set(waiting, Math.max(was, at));
      }
    },
    markAt: (name: Milestone) => marks.get(name),
    /**
     * Whether a milestone follows nothing for now (MILESTONE_AFTER): Home's island has no animals to draw (marine-swimmers.tsx says so as its
     * residents change), so "all its animals present" is kept when it comes, and at once if it was waiting for a first animal.
     */
    alone(name: Milestone, on: boolean) {
      if (!on) { alone.delete(name); return; }
      alone.add(name);
      const was = early.get(name);
      if (was !== undefined && !marks.has(name)) { early.delete(name); marks.set(name, was); }
    },
    /** An episode starts (the latest of its kind is the one steps go to). */
    begin(kind: EpisodeKind, label: string, at = now()) {
      const episode: Episode = { kind, label, start: at, steps: {} };
      open.set(kind, episode);
      episodes.push(episode);
      const same = episodes.filter((e) => e.kind === kind);
      if (same.length > KEPT_EPISODES) episodes.splice(episodes.indexOf(same[0]), 1);
    },
    /** A step of the open episode of `kind`, the first time it is reached; nothing if none is open. */
    step(kind: EpisodeKind, step: EpisodeStep, at = now()) {
      const episode = open.get(kind);
      if (!episode || episode.steps[step] !== undefined) return;
      episode.steps[step] = at;
      if (step === 'complete') open.delete(kind);
    },
    /** Whether an episode of `kind` is waiting for `step`. */
    waiting: (kind: EpisodeKind, step: EpisodeStep) => { const e = open.get(kind); return !!e && e.steps[step] === undefined; },
    episodes: () => episodes.slice(),
    /**
     * One drawn frame of `name`: ms since its previous frame and JS ms spent on it, the renderer's counts, and the ms it waited at its start for
     * the GL thread (negative: not measured this frame).
     */
    frame(name: string, intervalMs: number, jsMs: number, draws: number, triangles: number, glWaitMs = -1) {
      if (!(intervalMs > 0)) return;
      const s = scene(name);
      s.total++;
      if (intervalMs > STALL_MS) { s.totalStalls++; return; }
      if (glWaitMs >= 0) { s.wait[s.nextWait] = glWaitMs; s.nextWait = (s.nextWait + 1) % FRAME_WINDOW; s.waits = Math.min(FRAME_WINDOW, s.waits + 1); }
      s.interval[s.next] = intervalMs; s.js[s.next] = jsMs;
      s.next = (s.next + 1) % FRAME_WINDOW; s.count = Math.min(FRAME_WINDOW, s.count + 1);
      const fps = s.info?.fps ?? 60;
      if (intervalMs > 1500 / fps) s.totalSlow++;
      s.maxInterval = Math.max(s.maxInterval, intervalMs);
      s.draws = draws; s.triangles = triangles;
      if (s.total % SAMPLE_EVERY === 0) sample(s);
    },
    info(name: string, info: SceneInfo) { scene(name).info = info; },
    sceneInfo: (name: string) => scenes.get(name)?.info ?? null,
    /**
     * The renderer whose counts (programs, geometries, textures) the scene's section shows, read now and then while the scene draws (null: the
     * canvas is gone; what was last read stays): returns its removal.
     */
    renderer(name: string, counts: RendererCounts) {
      const s = scene(name);
      s.renderer = counts;
      return () => { if (s.renderer === counts) s.renderer = null; };
    },
    rendererCounts: (name: string) => scenes.get(name)?.held ?? null,
    /** A number read now and then while the scene draws, summed over everything that adds one under the same label (each island its animals): returns its removal. */
    gauge(name: string, label: string, read: () => number) {
      const gauges = scene(name).gauges;
      let set = gauges.get(label);
      if (!set) gauges.set(label, set = new Set());
      set.add(read);
      return () => { set.delete(read); };
    },
    gauges: (name: string): [string, number][] => [...scenes.get(name)?.values ?? []],
    /** Something that happened to a scene (a change of the quality governor's), kept with its time: the latest KEPT_NOTES. */
    note(name: string, text: string, at = now()) {
      const notes = scene(name).notes;
      notes.push({ at, text });
      if (notes.length > KEPT_NOTES) notes.shift();
    },
    notes: (name: string) => scenes.get(name)?.notes.slice() ?? [],
    /** The rolling statistics of `name` over its last FRAME_WINDOW frames (null before any). */
    summary(name: string): FrameSummary | null {
      const s = scenes.get(name);
      if (!s || s.count === 0) return null;
      const intervals = Array.from(s.interval.subarray(0, s.count)), js = Array.from(s.js.subarray(0, s.count)), waits = Array.from(s.wait.subarray(0, s.waits));
      const seconds = intervals.reduce((a, b) => a + b, 0) / 1000, fps = s.info?.fps ?? 60;
      return {
        frames: s.count, seconds, fps: s.count / Math.max(seconds, 1e-3), slow: intervals.filter((v) => v > 1500 / fps).length, stalls: s.totalStalls,
        p50: quantile(intervals, .5), p95: quantile(intervals, .95), max: Math.max(...intervals),
        jsMean: js.reduce((a, b) => a + b, 0) / js.length, jsP95: quantile(js, .95), draws: s.draws, triangles: s.triangles,
        glWait: waits.length ? { samples: waits.length, p50: quantile(waits, .5), p95: quantile(waits, .95) } : null,
      };
    },
    sessionFrames: (name: string) => { const s = scenes.get(name); return s ? { total: s.total, slow: s.totalSlow, stalls: s.totalStalls, max: s.maxInterval } : null; },
    sceneNames: () => [...scenes.keys()],
    count(key: string, by = 1) { counters.set(key, (counters.get(key) ?? 0) + by); },
    counter: (key: string) => counters.get(key) ?? 0,
    counters: () => new Map(counters),
    /** For tests. */
    reset() { marks.clear(); early.clear(); alone.clear(); episodes.length = 0; open.clear(); scenes.clear(); counters.clear(); },
  };
}

export type PerfReport = ReturnType<typeof createPerfReport>;

/** The app's one report. */
export const perfReport = createPerfReport();
export const perfMark = (name: Milestone) => perfReport.mark(name);

const ms = (v: number | undefined | null) => (v === undefined || v === null || !Number.isFinite(v) ? '-' : `${Math.round(v)}`);
const one = (v: number) => v.toFixed(1);

/** The first line: how the JS was built, which alone can explain slowness (a development build runs unminified with React's checks). */
export function buildLine(env: ReportEnv) {
  return env.dev
    ? 'DEVELOPMENT build (__DEV__ on: unminified JS, React dev checks; much slower than release; start Expo with --no-dev --minify to measure)'
    : 'Release JS (__DEV__ off)';
}

/** Rows for the screen: [label, value] in sections. */
export function reportSections(report: PerfReport, env: ReportEnv): { title: string; rows: [string, string][] }[] {
  const sections: { title: string; rows: [string, string][] }[] = [];
  sections.push({ title: 'Build', rows: [
    ['JS', env.dev ? 'development (__DEV__)' : 'release'],
    ['Runs in', env.environment], ['Device', env.device], ['System', `${env.platform} ${env.os}`], ['App', env.app],
    ...(env.screen ? [['Screen', env.screen] as [string, string]] : []),
  ] });
  const start = env.startup ?? null;
  const launch: [string, string][] = [];
  if (start?.startTime) {
    launch.push(['Native start', ms(start.startTime)]);
    if (start.executeJavaScriptBundleEntryPointStart) launch.push(['JS bundle starts', ms(start.executeJavaScriptBundleEntryPointStart)]);
  }
  for (const [key, label] of MILESTONES) launch.push([label, ms(report.markAt(key))]);
  sections.push({ title: 'Launch (ms on the app clock)', rows: launch });
  const episodes = report.episodes();
  if (episodes.length) {
    sections.push({ title: 'Opens and switches (ms after each starts)', rows: episodes.map((e) => {
      const s = e.steps, at = (k: EpisodeStep) => (s[k] === undefined ? '-' : ms(s[k]! - e.start));
      return [`${e.kind === 'explorer' ? 'Explorer' : 'Switch'} ${e.label}`, `picture ${at('picture')} · frame ${at('frame')} · animal ${at('animal')} · done ${at('complete')}`];
    }) });
  }
  for (const name of report.sceneNames()) {
    const sum = report.summary(name), session = report.sessionFrames(name), info = report.sceneInfo(name), counts = report.rendererCounts(name);
    const rows: [string, string][] = [];
    if (info) rows.push(['Target', `${info.fps} fps · ${info.quality} · DPR ${info.dpr} · governor ${info.levelName}`]);
    if (info?.rungs) rows.push(['Governor rungs', info.rungs]);
    if (sum) {
      rows.push(['Last frames', `${sum.frames} in ${one(sum.seconds)} s · ${one(sum.fps)} fps · ${sum.slow} slow`]);
      rows.push(['Frame time', `p50 ${one(sum.p50)} · p95 ${one(sum.p95)} · max ${one(sum.max)} ms`]);
      rows.push(['JS per frame', `mean ${one(sum.jsMean)} · p95 ${one(sum.jsP95)} ms`]);
      // (the GL thread working through what the JavaScript queued, not the GPU's own work: what a phone's frame waited for at its start. A
      // frame that waits does not overlap the GL thread, which costs: the plain preview build, without it, is the one to read fps from)
      rows.push(['GL-thread wait', sum.glWait ? `p50 ${one(sum.glWait.p50)} · p95 ${one(sum.glWait.p95)} ms · ${sum.glWait.samples} frames sampled, each not overlapping the GL thread`
        : env.platform === 'web' ? 'n/a on the web' : 'n/a (not sampled: back-pressure is off but in the preview-glwait build, and never in the simulator)']);
      rows.push(['Drawn', `${sum.draws} draw calls · ${sum.triangles} triangles`]);
    }
    for (const [label, value] of report.gauges(name)) rows.push([label, String(value)]);
    if (counts) rows.push(['Renderer holds', `${counts.programs ?? '?'} programs · ${counts.geometries} geometries · ${counts.textures} textures`]);
    if (session) rows.push(['Session', `${session.total} frames · ${session.slow} slow · ${session.stalls} stalls over ${STALL_MS} ms`]);
    for (const note of report.notes(name)) rows.push([`At ${ms(note.at)} ms`, note.text]);
    sections.push({ title: `Scene: ${name}`, rows });
  }
  const counters = [...report.counters()].sort(([a], [b]) => a.localeCompare(b));
  if (counters.length) sections.push({ title: 'Counts', rows: counters.map(([k, v]) => [k, String(v)]) });
  return sections;
}

/** The whole report as one compact text block to paste: the build line first. */
export function formatReport(report: PerfReport, env: ReportEnv) {
  const lines = [`ScubaGo performance report. ${buildLine(env)}`];
  for (const section of reportSections(report, env)) {
    lines.push(`# ${section.title}`);
    for (const [label, value] of section.rows) lines.push(`${label}: ${value}`);
  }
  return lines.join('\n');
}
