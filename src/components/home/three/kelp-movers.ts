import { createContext } from 'react';
import { Vector4 } from 'three';
import { createPlantFocus } from './plant-focus';

/**
 * The animals swimming round an island, for what makes way for them in the shaders: the kelp parts round them (kelp-forest.tsx) and the
 * ambient fish scatter (ambient-fish.tsx). Every island has them (sanctuary-environment.tsx); the island's swimmers write them every
 * frame its water is on screen (marine-swimmers.tsx).
 */

/** How many animals at once an island's shaders make way for. */
export const MOVERS = 12;
/**
 * The animals as a shader uniform: each one's body as a capsule along its heading, in two entries: its middle (x, y, z, in the island's
 * frame) and girth (w, units; 0 for an unused slot), then which way it points (x, z, a unit vector), half its length, and whether the
 * ambient fish scatter for it (w: 1 for an animal swimming through the water, 0 for one that lives on the reef, resting or hovering by the
 * coral, which the fish are used to; the kelp makes way for both). So a long whale parts the kelp (and the fish) along its length rather
 * than shoving everything round its middle.
 */
export type Movers = {
  value: Vector4[]; focus: ReturnType<typeof createPlantFocus>;
  /** Target shoal x/z and incoming direction, then flight and split amounts. */
  bait: Vector4; flight: Vector4;
};
export const createMovers = (): Movers => ({
  value: Array.from({ length: MOVERS * 2 }, (_, i) => new Vector4(0, i % 2 ? 0 : -100, 0, 0)),
  focus: createPlantFocus(),
  bait: new Vector4(0, 0, 0, 0), flight: new Vector4(0, 0, 0, 0),
});
/**
 * One animal in a slot: its middle, heading (radians, as its pose's), half its length and its girth (0 empties the slot), and whether the
 * fish scatter for it (`startles`: 1 or 0, ambient-life.ts `scatters`).
 */
export function setMover(movers: Movers, slot: number, x: number, y: number, z: number, heading: number, halfLength: number, girth: number, startles = 1) {
  movers.value[slot * 2].set(x, y, z, girth);
  movers.value[slot * 2 + 1].set(Math.sin(heading), Math.cos(heading), halfLength, startles);
}
/** Empty every slot (the island's swimmers are gone: nothing is left for the kelp to part round or the fish to scatter from). */
export function clearMovers(movers: Movers) {
  movers.focus.clear();
  movers.flight.set(0, 0, 0, 0);
  for (let slot = 0; slot < MOVERS; slot++) movers.value[slot * 2].w = 0;
}
/** The island's movers, for its kelp, its fish and its swimmers. */
export const MoversContext = createContext<Movers | null>(null);

// The names from when only the kelp made way (marine-swimmers.tsx and the scene tests still use them): the same things.
export const KELP_MOVERS = MOVERS;
export type KelpMovers = Movers;
export const createKelpMovers = createMovers;
export const setKelpMover = setMover;
export const KelpMoversContext = MoversContext;
