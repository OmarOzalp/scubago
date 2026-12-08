import type { BufferGeometry, Object3D } from 'three';

/**
 * On a phone every animal is drawn with all its triangles: its GPU sets up a small triangle as cheaply as a large one, and the
 * simplifier that makes the web card's lighter ones (card-lod.ts) is WebAssembly, which Hermes does not have.
 */
export const CARD_LOD = { share: 1, error: 0, normal: 0, color: 0 } as const;
export const cardIndexOf = (_geometry: BufferGeometry): null => null;
export const prepareCardLod = (_source: Object3D): void => {};
export const lightenForCard = (_instance: Object3D, _source: Object3D): boolean => false;
