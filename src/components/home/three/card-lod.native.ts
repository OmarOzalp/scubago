import type { Object3D } from 'three';

/**
 * On a phone every animal is drawn with all its triangles: the simplifier that makes the web card's lighter ones (card-lod.ts) is
 * WebAssembly, which Hermes does not have. Whether a phone's GPU would draw the card faster with fewer of them has not been measured
 * (docs/island-performance.md, "Open": a /perf run on a device first; were it to, the lighter indices would be worked out ahead, when
 * the models are built, rather than in the app).
 */
export const CARD_LOD = { share: 1, error: 0, normal: 0, color: 0 } as const;
export const SIMPLIFIER_WAIT_MS = 0;
export const prepareCardLod = (_source: Object3D): Promise<void> => Promise.resolve();
export const cardLodSettled = (_source: Object3D): boolean => true;
export const forCard = <T extends { scene: Object3D }>(parsed: Promise<T>): Promise<T> => parsed;
export const lightenForCard = (_instance: Object3D, _source: Object3D): boolean => false;
