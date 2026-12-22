import type { MoveId } from './special-moves';
import type { MacroKind } from './macro-life';
import type { MarineModel } from './swimming';

/** A tap requests one behaviour on the animal's own simulation clock. */
export const ENCOUNTER_COOLDOWN = 8;
export const PREPARE_SECONDS = 4;

/** Order is specific to a diver's invitation. Spontaneous moves retain their own weights. */
export const SIGNATURES: Partial<Record<MarineModel, readonly MoveId[]>> = {
  'great-white-shark': ['great-white-breach'],
  'humpback-whale': ['humpback-breach', 'tail-slap', 'pec-slap'],
  orca: ['orca-breach', 'spy-hop'],
  'reef-manta': ['somersault', 'manta-leap'],
  'oceanic-manta': ['somersault', 'manta-leap'],
  'bottlenose-dolphin': ['porpoise'], 'common-dolphin': ['porpoise'], 'spinner-dolphin': ['porpoise'],
};

export const ENCOUNTER_LABELS = {
  'humpback-breach': 'Breaching',
  'orca-breach': 'Sideways breach',
  'great-white-breach': 'Ambush breach',
  'manta-leap': 'Leaping clear',
  fin: 'Fin skimming the surface',
  arch: 'Arching its back',
  glide: 'Rolling glide',
  pod: 'Swimming in formation',
  porpoise: 'Porpoising',
  'tail-slap': 'Tail slap',
  'pec-slap': 'Flipper slap',
  'flukes-up': 'Flukes up',
  'spy-hop': 'Spyhopping',
  'tail-whip': 'Tail whip',
  somersault: 'Feeding loop',
  breathe: 'Surfacing for air',
  turn: 'Banking turn',
  feeding: 'Feeding turn',
  display: 'Raising its sail',
  roll: 'Barrel roll',
  dash: 'Burst of speed',
  scatter: 'Scattering and regrouping',
  dart: 'Darting over the anemone',
  retreat: 'Slipping into the den',
  jet: 'Jetting backwards',
  crawl: 'Crawling across the reef',
  chromodoris: 'Folding its gills',
  pikachu: 'Lifting its head',
  dancer: 'Rippling its mantle',
  seahorse: 'Leaning into the current',
  pipefish: 'Drifting upwards',
  harlequin: 'Raising its claws',
  mantis: 'Peeking out',
  lobster: 'Sweeping its antennae',
  'tree-worms': 'Retreating into their tubes',
  clam: 'Closing its shell',
  'wart-slug': 'Drawing in its horns',
  'coral-shrimp': 'Waving its antennae',
  'squat-lobster': 'Brandishing its claws',
} satisfies Record<MoveId | MacroKind, string> & Record<string, string>;

export type Encounter = keyof typeof ENCOUNTER_LABELS;
