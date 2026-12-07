import { OCEAN } from './ocean';
import { smoothstep } from './steering';

/**
 * Soft shadows on the sand under the animals in shallow water (drawn by marine-shadows.tsx): a dark, blurred
 * oval of the body's footprint where the sun throws it, darkest and crispest for an animal on the bottom,
 * paler, wider and farther off along the sun's slant as it swims higher, gone over water too deep for the
 * sun to reach the bottom in a picture (where the sand has faded into the water's colour anyway).
 */
export const MARINE_SHADOW = {
  /** Opacity of the shadow of an animal right on the bottom. */
  opacity: .42,
  /** Height of the body's lowest point above the bottom (units) at which its shadow has faded away. */
  reach: 1.1,
  /** How much wider a shadow is at that height than on the bottom (the sun's soft edge). */
  spread: .9,
  /** Water over the bottom (units) between which shadows fade out: over the lagoon and shelf, not the deep. */
  deep: [.75, 1.5] as const,
  /** Footprint: a shadow is the body's half span and half length (its hull) times this. */
  size: 1.1,
};

/** Where the sun throws a shadow, per unit of height: the sun's direction (OCEAN.sun) across the ground over its height. */
const [sunX, sunY, sunZ] = OCEAN.sun;
export const SHADOW_SLANT = { x: -sunX / sunY, z: -sunZ / sunY };

/**
 * An animal's shadow: its opacity (0: none to draw) and how much larger than its footprint it is, from how high its
 * lowest point is above the bottom (`height`, units; at or below 0 it lies on it), how much water is over the bottom
 * there (`water`) and how much of the animal is in sight (`presence`, 0 to 1: its dive's fade).
 */
export function marineShadow(height: number, water: number, presence: number) {
  const up = smoothstep(0, MARINE_SHADOW.reach, Math.max(0, height));
  const opacity = MARINE_SHADOW.opacity * (1 - up) * (1 - smoothstep(MARINE_SHADOW.deep[0], MARINE_SHADOW.deep[1], water)) * Math.max(0, Math.min(1, presence));
  return { opacity: opacity > .004 ? opacity : 0, scale: 1 + MARINE_SHADOW.spread * up };
}
