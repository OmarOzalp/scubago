import { useCallback, useEffect, useMemo, useState } from 'react';
import type { MarineModel } from '@/lib/swimming';
import { getLoadedMarineModels, loadMarineModel } from './marine-loader';
import { MARINE_SIZE } from './tap-target';

/**
 * The order a lineup's models are asked for: the biggest first (MARINE_SIZE), the animal that fills most of the view and is seen first, so its model's
 * bytes arrive and its parse starts first; the name settles a tie, so the order is the same every time.
 */
export function heroFirst(models: readonly MarineModel[]): MarineModel[] {
  return [...new Set(models)].sort((a, b) => MARINE_SIZE[b] - MARINE_SIZE[a] || (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * The models of the animals in the scene (and of one about to join it), each there as soon as it is loaded: the scene
 * doesn't wait for the slowest, and each animal joins as its own model arrives (null until the first of them has). All of a
 * lineup's models are asked for at once, the biggest first (`heroFirst`).
 * Models loaded for an earlier request are there at once. Any model failing to load fails the request (the scene shows
 * its illustration, with a retry); a fresh visit to the same selection starts afresh. Home's card (`card`) has each model once its lighter
 * triangles are worked out as well (marine-loader.ts).
 */
export function useMarineModels(requested: readonly MarineModel[], card = false) {
  const key = [...new Set(requested)].sort().join(',');
  const [attempt, setAttempt] = useState(0);
  // A fresh visit to the same selection must not revive an earlier failure.
  const request = useMemo(() => ({ key, attempt, card }), [key, attempt, card]);
  const [failure, setFailure] = useState<typeof request | null>(null);
  // (bumped as each model arrives, to draw the scene with it)
  const [, setArrivals] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  useEffect(() => {
    let current = true;
    const selected = request.key ? request.key.split(',') as MarineModel[] : [];
    for (const model of heroFirst(selected)) {
      if (getLoadedMarineModels([model], request.card)) continue;
      loadMarineModel(model, request.card)
        .then(() => { if (current) setArrivals((count) => count + 1); })
        .catch((error) => {
          if (!current) return;
          current = false;
          console.warn('marine models failed to load; using the illustrated island', error);
          setFailure(request);
        });
    }
    return () => { current = false; };
  }, [request]);
  // The same object for as long as the same models are loaded (the scene compares it).
  const loaded = getLoadedMarineModels(key ? key.split(',') as MarineModel[] : [], card);
  const signature = loaded ? Object.keys(loaded).sort().join(',') : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- (keyed by which are loaded: the models themselves never change once loaded)
  const models = useMemo(() => loaded, [signature]);
  return { models, failed: failure === request, retry };
}
