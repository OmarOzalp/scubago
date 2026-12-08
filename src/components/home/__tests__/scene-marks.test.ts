import { beforeEach, expect, jest, test } from '@jest/globals';

// The timing marks (three/scene-marks.ts): made once each, and awaited by what should wait for the island to be on show.
let marks: typeof import('../three/scene-marks');
beforeEach(() => {
  jest.resetModules();
  marks = require('../three/scene-marks'); // eslint-disable-line @typescript-eslint/no-require-imports
});

test('whoever waits for a mark is let go when it is made, once, and at once if it was made already', async () => {
  const seen: string[] = [];
  const first = marks.whenMarked('scubago:first-animal').then(() => seen.push('first'));
  const second = marks.whenMarked('scubago:first-animal').then(() => seen.push('second'));
  const other = marks.whenMarked('scubago:picture').then(() => seen.push('picture'));
  await Promise.resolve();
  expect(seen).toEqual([]);
  marks.markOnce('scubago:first-animal');
  marks.markOnce('scubago:first-animal');
  await Promise.all([first, second]);
  expect(seen).toEqual(['first', 'second']);
  // (made already: nothing to wait for)
  await marks.whenMarked('scubago:first-animal');
  expect(seen).toEqual(['first', 'second']);
  marks.markOnce('scubago:picture');
  await other;
  expect(seen).toEqual(['first', 'second', 'picture']);
});

test('“all its animals present” is never before “first animal drawn”: a scene complete before its first animal is drawn waits for it', () => {
  // (the report is a module of its own: the same one the marks write to)
  const { perfReport, perfMark } = require('@/lib/perf-report'); // eslint-disable-line @typescript-eslint/no-require-imports
  perfReport.reset();
  perfMark('home-animals');
  expect(perfReport.markAt('home-animals')).toBeUndefined();
  marks.markOnce('scubago:first-animal');
  const first = perfReport.markAt('home-first-animal');
  expect(first).toBeDefined();
  expect(perfReport.markAt('home-animals')).toBeGreaterThanOrEqual(first);
});

test('an island with no animals is all present once complete: it waits for no first animal, which would never come', () => {
  const { perfReport, perfMark } = require('@/lib/perf-report'); // eslint-disable-line @typescript-eslint/no-require-imports
  perfReport.reset();
  // Complete before its residents are known to be none (the scene marks it; the swimming says there are none in the same commit, or after).
  perfMark('home-animals');
  expect(perfReport.markAt('home-animals')).toBeUndefined();
  perfReport.alone('home-animals', true);
  expect(perfReport.markAt('home-animals')).toBeDefined();
  // And the other way round.
  perfReport.reset();
  perfReport.alone('home-animals', true);
  perfMark('home-animals');
  expect(perfReport.markAt('home-animals')).toBeDefined();
  // An island that has animals after all waits for its first.
  perfReport.reset();
  perfReport.alone('home-animals', true);
  perfReport.alone('home-animals', false);
  perfMark('home-animals');
  expect(perfReport.markAt('home-animals')).toBeUndefined();
});
