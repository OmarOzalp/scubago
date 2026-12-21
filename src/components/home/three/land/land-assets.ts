import { useContext, useEffect, useLayoutEffect, useState } from 'react';
import type { LandReader } from '@/lib/land-pack';
import type { Group } from '../stager';
import { IslandContext, StagerContext } from '../staging';
import type { LandName } from './land-files';
import { landHeld, loadLand, whenLandArrives } from './land-store';

/** The land of these names once all of it has been read (read now if it was not), null until then. */
export function useLands<const N extends readonly LandName[]>(...names: N): { [K in keyof N]: LandReader } | null {
  const [, again] = useState(0), all = names.map(landHeld), ready = all.every(Boolean);
  useEffect(() => {
    if (ready) return;
    const leave = whenLandArrives(() => again((n) => n + 1));
    for (const name of names) void loadLand(name);
    return leave;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the names are the same for as long as the component lives
  }, [ready]);
  return ready ? all as { [K in keyof N]: LandReader } : null;
}

/** How long (ms) a slice of building works before it hands the thread back. */
const SLICE_MS = 10;
const clock = () => (typeof performance === 'undefined' ? Date.now() : performance.now());
const built = new Map<string, unknown>();

/**
 * Something made from the land's files, `key` for `key` only once and kept for every scene that wants it: a piece at a time where the scene is
 * built in steps (staging.tsx), the generator run a few milliseconds and stopped at its next `yield` with the screen drawn between; at once
 * where it is not. Null until it is made, or while there is nothing to make it from (`make` null: its files are still being read).
 */
export function useBuilt<T>(key: string, stage: number, make: (() => Generator<void, T, void>) | null): T | null {
  const stager = useContext(StagerContext), island = useContext(IslandContext), [, again] = useState(0);
  if (!stager && make && !built.has(key)) built.set(key, runThrough(make()));
  const waiting = !!stager && !!make && !built.has(key);
  useLayoutEffect(() => {
    if (!waiting || !stager || !make) return;
    const job = make(), group: Group = {
      island, stage, total: 1, opened: 0,
      open: () => {
        const began = clock();
        let step = job.next();
        while (!step.done && clock() - began < SLICE_MS) step = job.next();
        if (step.done) { built.set(key, step.value); group.total = group.opened; again((n) => n + 1); } else group.total = group.opened + 1;
        stager.committed(group);
      },
    }, leave = stager.register(group);
    return () => { leave(); job.return(undefined as never); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the job is the key's
  }, [waiting, stager, island, stage, key]);
  return (built.get(key) as T | undefined) ?? null;
}
export function runThrough<T>(job: Generator<void, T, void>): T {
  for (;;) { const step = job.next(); if (step.done) return step.value; }
}
/** Let go of everything made (the tests). */
export const forgetBuilt = () => built.clear();
