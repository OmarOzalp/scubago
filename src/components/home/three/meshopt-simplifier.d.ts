/** The part of meshoptimizer's simplifier (shipped with three.js, untyped there) that card-lod.ts uses. */
declare module 'three/examples/jsm/libs/meshopt_simplifier.module.js' {
  type Flag = 'LockBorder' | 'Sparse' | 'ErrorAbsolute' | 'Prune' | 'Regularize' | 'Permissive';
  /** (`supported` false, and nothing else, where the browser has no WebAssembly) */
  export const MeshoptSimplifier: {
    supported: boolean;
    ready: Promise<void>;
    simplify(indices: Uint32Array, positions: Float32Array, positionsStride: number, targetIndexCount: number, targetError: number, flags?: Flag[]): [Uint32Array, number];
    simplifyWithAttributes(
      indices: Uint32Array, positions: Float32Array, positionsStride: number, attributes: Float32Array, attributesStride: number,
      attributeWeights: number[], vertexLock: Uint8Array | null, targetIndexCount: number, targetError: number, flags?: Flag[],
    ): [Uint32Array, number];
  };
}
