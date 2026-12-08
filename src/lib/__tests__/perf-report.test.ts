import { describe, expect, it } from '@jest/globals';
import { createPerfReport, formatReport, FRAME_WINDOW, KEPT_EPISODES, KEPT_NOTES, reportSections, SAMPLE_EVERY, STALL_MS, type ReportEnv } from '../perf-report';

const env = (dev: boolean): ReportEnv => ({ dev, environment: 'Expo Go', platform: 'ios', device: 'iPhone 15 Pro', os: '18.1', app: '1.0.0' });

describe('perf report', () => {
  it('keeps the first time of each milestone', () => {
    let t = 0;
    const report = createPerfReport(() => t);
    t = 120; report.mark('js-start');
    t = 900; report.mark('js-start');
    report.mark('home-frame', 1500);
    expect(report.markAt('js-start')).toBe(120);
    expect(report.markAt('home-frame')).toBe(1500);
    expect(report.markAt('fonts-ready')).toBeUndefined();
  });

  it('never has all of Home’s animals present before the first of them is drawn', () => {
    const report = createPerfReport(() => 0);
    // An empty island is complete at once; the demo log's animals are complete a little before the first frame draws one.
    report.mark('home-animals', 1555);
    report.mark('home-animals', 6500);
    expect(report.markAt('home-animals')).toBeUndefined();
    report.mark('home-first-animal', 6691);
    expect(report.markAt('home-animals')).toBe(6691);
    expect(report.markAt('home-first-animal')).toBe(6691);
    // Kept: a later one is ignored, as for any milestone.
    report.mark('home-animals', 9000);
    expect(report.markAt('home-animals')).toBe(6691);
    // In the usual order, as it comes.
    const later = createPerfReport(() => 0);
    later.mark('home-first-animal', 2300);
    later.mark('home-animals', 4100);
    expect([later.markAt('home-first-animal'), later.markAt('home-animals')]).toEqual([2300, 4100]);
  });

  it('times the steps of an episode from its start, the first time each is reached, and keeps the latest few', () => {
    let t = 0;
    const report = createPerfReport(() => t);
    report.step('explorer', 'frame'); // nothing open: ignored
    t = 1000; report.begin('explorer', 'reef');
    t = 1040; report.step('explorer', 'frame');
    t = 1300; report.step('explorer', 'frame');
    expect(report.waiting('explorer', 'complete')).toBe(true);
    t = 2500; report.step('explorer', 'complete');
    expect(report.waiting('explorer', 'complete')).toBe(false);
    t = 2600; report.step('explorer', 'animal'); // closed: ignored
    const [episode] = report.episodes();
    expect(episode.steps).toEqual({ frame: 1040, complete: 2500 });
    for (let i = 0; i < KEPT_EPISODES + 3; i++) report.begin('switch', `s${i}`);
    report.begin('explorer', 'kelp');
    const kinds = report.episodes().map((e) => e.kind);
    expect(kinds.filter((k) => k === 'switch')).toHaveLength(KEPT_EPISODES);
    expect(kinds.filter((k) => k === 'explorer')).toHaveLength(2);
    expect(report.episodes().filter((e) => e.kind === 'switch').map((e) => e.label)).toEqual(['s3', 's4', 's5', 's6']);
  });

  it('summarises the last frames of a scene: rate, slow frames, quantiles, JS time; stalls apart', () => {
    const report = createPerfReport(() => 0);
    report.info('home', { fps: 30, quality: 'full', dpr: 2, level: 0, levelName: 'full' });
    for (let i = 0; i < 90; i++) report.frame('home', i % 10 === 0 ? 60 : 33.3, 4 + (i % 3), 40, 12000);
    report.frame('home', STALL_MS + 1, 3, 40, 12000);
    const s = report.summary('home')!;
    expect(s.frames).toBe(90);
    expect(s.slow).toBe(9); // 60 ms is over 1.5 x 33.3
    expect(s.stalls).toBe(1);
    expect(s.p50).toBeCloseTo(33.3, 1);
    expect(s.max).toBe(60);
    expect(s.jsMean).toBeCloseTo(5, 1);
    expect(s.fps).toBeGreaterThan(25);
    expect(s.draws).toBe(40);
    expect(report.sessionFrames('home')).toEqual({ total: 91, slow: 9, stalls: 1, max: 60 });
  });

  it('keeps only the last window of frames', () => {
    const report = createPerfReport(() => 0);
    for (let i = 0; i < FRAME_WINDOW; i++) report.frame('explorer', 100, 1, 1, 1);
    for (let i = 0; i < FRAME_WINDOW; i++) report.frame('explorer', 16, 1, 1, 1);
    expect(report.summary('explorer')!.max).toBe(16);
    expect(report.summary('nothing')).toBeNull();
  });

  it('says in its first line whether the JS is a development build', () => {
    const report = createPerfReport(() => 0);
    report.mark('js-start', 350);
    expect(formatReport(report, env(true)).split('\n')[0]).toMatch(/DEVELOPMENT build/);
    expect(formatReport(report, env(false)).split('\n')[0]).toMatch(/Release JS/);
  });

  it('formats every section as plain label: value lines', () => {
    const report = createPerfReport(() => 0);
    report.mark('js-start', 350.4);
    report.begin('explorer', 'reef', 1000); report.step('explorer', 'frame', 1016);
    report.frame('home', 33, 5, 10, 100);
    report.count('home: animals arrived at once');
    const text = formatReport(report, { ...env(false), startup: { startTime: 10, executeJavaScriptBundleEntryPointStart: 200 } });
    expect(text).toContain('JS start (root layout evaluated): 350');
    expect(text).toContain('Native start: 10');
    expect(text).toContain('Explorer reef: picture - · frame 16 · animal - · done -');
    expect(text).toContain('# Scene: home');
    expect(text).toContain('home: animals arrived at once: 1');
    expect(text).not.toMatch(/undefined|NaN/);
    const titles = reportSections(report, env(false)).map((s) => s.title);
    expect(titles[0]).toBe('Build');
  });

  it('times the GL-thread wait of the frames that measured it (a phone with back-pressure), over the last window of them', () => {
    const report = createPerfReport(() => 0);
    report.info('explorer', { fps: 30, quality: 'full', dpr: 2, level: 0, levelName: 'full' });
    // One frame in three waited; the others did not measure it (-1, as FrameReport hands them on).
    for (let i = 0; i < 90; i++) report.frame('explorer', 33.3, 6, 40, 1000, i % 3 === 0 ? 10 + (i % 9) : -1);
    const s = report.summary('explorer')!;
    expect(s.frames).toBe(90);
    expect(s.glWait).toEqual({ samples: 30, p50: expect.any(Number), p95: expect.any(Number) });
    expect(s.glWait!.p50).toBeGreaterThanOrEqual(10);
    expect(s.glWait!.p95).toBe(16);
    // A stall's wait is not load either.
    report.frame('explorer', STALL_MS + 1, 3, 40, 1000, 200);
    expect(report.summary('explorer')!.glWait!.samples).toBe(30);
    const text = formatReport(report, { ...env(false), platform: 'android' });
    expect(text).toMatch(/GL-thread wait: p50 1\d\.\d · p95 16\.0 ms · 30 frames sampled, each not overlapping the GL thread/);
  });

  it('shows the GL-thread wait as n/a on the web, and says why on a phone that did not sample it', () => {
    const report = createPerfReport(() => 0);
    report.frame('home', 33, 5, 10, 100);
    expect(report.summary('home')!.glWait).toBeNull();
    expect(formatReport(report, { ...env(false), platform: 'web' })).toContain('GL-thread wait: n/a on the web');
    expect(formatReport(report, env(false))).toContain('GL-thread wait: n/a (not sampled: back-pressure is off but in the preview-glwait build, and never in the simulator)');
  });

  it('shows what the renderer holds, the animals drawn, the governor’s rungs and its changes with their times', () => {
    let t = 0;
    const report = createPerfReport(() => t);
    report.info('explorer', { fps: 30, quality: 'full', dpr: 1.75, level: 1, levelName: 'dpr 1.75', rungs: 'GPU 1/4 dpr 1.75 · JS 0/3 as designed' });
    const info = { memory: { geometries: 120, textures: 9 }, programs: [{}, {}, {}, {}] };
    const detach = report.renderer('explorer', info);
    // Each island adds its own animals drawn.
    let a = 3, b = 2;
    report.gauge('explorer', 'Animals drawn (a recent frame)', () => a);
    const gone = report.gauge('explorer', 'Animals drawn (a recent frame)', () => b);
    // (read every SAMPLE_EVERY frames while the scene draws, not when the report is)
    const draw = (frames: number) => { for (let i = 0; i < frames; i++) report.frame('explorer', 33, 5, 71, 295000); };
    draw(SAMPLE_EVERY - 1);
    expect(formatReport(report, env(false))).not.toMatch(/Renderer holds|Animals drawn/);
    draw(1);
    t = 12345.6; report.note('explorer', 'governor GPU full to dpr 1.75 (45% late · JS 6.1 · GL wait 22.0 ms)');
    let text = formatReport(report, env(false));
    expect(text).toContain('Governor rungs: GPU 1/4 dpr 1.75 · JS 0/3 as designed');
    expect(text).toContain('Renderer holds: 4 programs · 120 geometries · 9 textures');
    expect(text).toContain('Animals drawn (a recent frame): 5');
    expect(text).toContain('At 12346 ms: governor GPU full to dpr 1.75 (45% late · JS 6.1 · GL wait 22.0 ms)');
    // The next read has what holds and draws then: an island gone adds nothing.
    info.memory.geometries = 130; a = 4; gone();
    draw(SAMPLE_EVERY);
    text = formatReport(report, env(false));
    expect(text).toContain('Renderer holds: 4 programs · 130 geometries · 9 textures');
    expect(text).toContain('Animals drawn (a recent frame): 4');
    // A scene gone (its canvas disposed, the islands unmounted: the report's screen is over it) keeps what it last read.
    detach(); info.memory.geometries = 0; a = 0;
    draw(SAMPLE_EVERY);
    text = formatReport(report, env(false));
    expect(text).toContain('Renderer holds: 4 programs · 130 geometries · 9 textures');
    // The latest notes only.
    for (let i = 0; i < KEPT_NOTES + 5; i++) report.note('explorer', `note ${i}`, 20000 + i);
    const notes = reportSections(report, env(false)).find((section) => section.title === 'Scene: explorer')!.rows.filter(([label]) => label.startsWith('At '));
    expect(notes).toHaveLength(KEPT_NOTES);
    expect(notes.at(-1)).toEqual(['At 20014 ms', 'note 14']);
    expect(text).not.toMatch(/undefined|NaN/);
  });
});
