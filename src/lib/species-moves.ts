/**
 * Each species' own special move (docs/animal-moves.md has what each is taken from, and how sure of it we are). Nobody shares one with an
 * unrelated animal, and nobody only turns: a tiger shark circles for a look, a grey reef shark hunches its back, a boxfish spins on the
 * spot. The seconds are the animals' own where someone has measured them, and otherwise made to fit in a few seconds from how the move is
 * described. A length is a body length (acts.ts ActPose). marine-motion.ts plays them on the schedule and when one is tapped.
 */
import { act, beatsAt, cues, hold, leap, round, swing, then, times, type Act } from './acts';
import type { MarineModel } from './swimming';

const PI = Math.PI, TURN = 2 * PI;
type SpeciesMove = {
  /** Who makes it. */ of: readonly MarineModel[];
  /** What the explorer says it is doing. */ label: string;
  act: Act;
};

/** (each `pace` and `round` takes the species' own cruise first, in body lengths a second) */
export const SPECIES_MOVES = {
  // --- Sharks ---
  'circling-look': {
    of: ['tiger-shark', 'shark'], label: 'Circling for a look',
    act: act(12.5, { water: .7 }, {
      course: [[.8, 0], [11.4, TURN]], speed: [[0, 1], [2, round(.14, .85, 10)], [10.6, round(.14, .85, 10)], [12.5, 1]],
      roll: hold(.8, 11, -.32, 1.6), curl: hold(.8, 11, .3, 1.6), head: hold(2, 10, .22, 1.4), tip: hold(10.6, 12.5, -.2, .9),
    }),
  },
  'vertical-feeding': {
    of: ['whale-shark'], label: 'Feeding upright',
    act: act(12, { water: 1.4, deep: true, splashes: cues([4.2, 6, 7.8], .22, .45) }, {
      pitch: [[0, 0], [3.4, -1.38], [8.8, -1.38], [11.4, 0]], up: hold(.4, 11.8, 1, 3), speed: hold0(0, 12, .05, 2),
      rise: [[.6, 0], [3.4, -.45], [4.2, -.41], [5.1, -.46], [6, -.41], [6.9, -.46], [7.8, -.41], [8.8, -.46], [11.4, 0]],
      still: hold(2, 9.6, .55, 1.4), nod: beatsAt([3.8, 5.6, 7.4], .5, .8, -.12),
    }),
  },
  'somersault-leap': {
    of: ['shortfin-mako'], label: 'Somersault leap',
    act: leap({ lead: 1.9, air: 1.35, after: 2.8, apex: .85, exit: 1.05, land: 'side', flips: 1, twist: .9, deep: .4 }, { water: 1.3 }, { kick: hold(.3, 3.6, 1.6, .5) }),
  },
  'charge-shiver': {
    of: ['silvertip-shark'], label: 'Charge, brake and shiver',
    act: act(9, { water: .8, response: 4 }, {
      speed: [[0, 1], [.8, 4], [2, 4], [2.6, .15], [6.6, .15], [7.3, 3.6], [8.2, 2.6], [9, 1]], kick: hold(.2, 2.2, 1, .4),
      course: [[2, 0], [3, 1.15], [6.4, 1.15], [7.4, 0]], hunch: hold(2.4, 6.9, .95, .5), fins: hold(2.4, 6.9, -.95, .5), shiver: hold(3, 6.6, 1, .4), roll: hold(2.8, 6.6, -.2, .6),
    }),
  },
  'giant-breach': {
    of: ['basking-shark'], label: 'Slow giant breach',
    act: leap({ lead: 3.4, air: 1.15, after: 3.8, apex: .3, exit: 1.33, land: 'side', twist: 1.35, deep: .35 }, { water: 1.5 }, { kick: [[0, 0], [2.4, 1.8], [3.6, 1.8], [4.6, 0]] }),
  },
  'stubborn-approach': {
    of: ['oceanic-whitetip'], label: 'Coming back for a closer look',
    act: act(13, { water: .7 }, {
      course: [[1.2, 0], [9.6, TURN]], speed: [[0, 1], [2, round(.14, .95, 8.6)], [9, round(.14, .95, 8.6)], [10.4, .45], [11.6, .6], [13, 1]],
      roll: hold(1.2, 9.4, -.24, 1.4), curl: hold(1.2, 9.4, .32, 1.4), fins: hold(.4, 12.4, .22, 1), spread: hold(.4, 12.4, .25, 1),
      ahead: [[10.4, 0], [10.9, .12], [11.8, .1], [12.6, .1]], nod: beatsAt([10.3], .5, .5, -.18), up: hold(.6, 12.6, .35, 2),
    }),
  },
  'snake-back': {
    of: ['blue-shark'], label: 'Gliding, then snaking back',
    act: act(11, { water: .8 }, {
      course: [[1.4, 0], [4.4, 2.5], [8.4, -.9], [10.2, 0]], curl: [[1.2, 0], [2.6, .85], [4.2, .1], [5.6, -.85], [7.6, -.2], [9.2, .35], [10.4, 0]],
      roll: [[1.2, 0], [2.6, -.42], [4.4, 0], [6, .42], [8, .1], [9.2, -.2], [10.4, 0]], still: hold(.4, 9, .45, .8), spread: hold(.4, 9, .25, .8),
      tip: [[0, 0], [1.2, .28], [3.4, .12], [7, 0], [9, -.2], [11, 0]], speed: [[0, 1], [1.4, 1.5], [9.4, 1.5], [11, 1]],
    }),
  },
  corkscrew: {
    of: ['scalloped-hammerhead'], label: 'Corkscrewing',
    act: act(8.6, { water: 1, response: 4 }, {
      speed: [[0, 1], [.9, 4.4], [3.6, 4.2], [4.6, .8], [8, .9], [8.6, 1]], kick: hold(.3, 3.6, 1.2, .4), course: [[1, 0], [4.2, TURN]],
      roll: [[1.2, 0], [4, -TURN]], curl: hold(1, 4.4, .55, .7), head: swing(4.6, 7.8, 1.1, .5), wag: swing(4.9, 8.1, 1.1, -.2),
    }),
  },
  'pin-pivot': {
    of: ['great-hammerhead'], label: 'Pinning its prey to the sand',
    act: act(10.5, { water: .5, response: 3, sand: [...cues([2.4], 1, .42), ...cues([4, 6.4, 8.4], .55, .4)] }, {
      down: hold(.6, 9.8, 1, 1.7), pitch: [[0, 0], [1.4, .78], [2.4, .6], [8, .55], [9.8, 0]], speed: [[0, 1], [1.2, 1.7], [2.4, .05], [8, .05], [9.4, 1.4], [10.5, 1]],
      course: [[2.6, 0], [4.4, 1.45], [7.4, -1.45], [9.2, 0]], curl: [[2.6, 0], [3.6, .7], [5, -.2], [6.2, -.75], [7.6, .2], [9, 0]], kick: hold(2.6, 8, 1.1, .5),
    }),
  },
  'hunched-roll': {
    of: ['galapagos-shark'], label: 'Hunched warning roll',
    act: act(8.6, { water: .8 }, {
      hunch: hold(.2, 7.8, 1, .9), fins: hold(.2, 7.8, -.7, .9), still: hold(.6, 7.4, .4, .8), roll: swing(1, 7.2, 2.7, .85), head: swing(1.6, 7.2, 1.5, .34),
      speed: [[0, 1], [1, .75], [7, .75], [7.8, 2.2], [8.6, 1]],
    }),
  },
  // (measured in the wild: 1.05 s to line up, .35 s to strike, .52 s to fall back)
  'tail-whip': {
    of: ['thresher-shark'], label: 'Tail whip',
    act: act(5, { water: 1.2, response: 3 }, {
      speed: [[0, 1], [1.05, 2], [1.35, .3], [3, .3], [5, 1]], pitch: [[0, 0], [1, -.06], [1.3, .5], [1.9, .42], [3.2, 0]], fins: hold(.3, 2.2, -.5, .6),
      whip: [[0, 0], [1.06, 0], [1.38, 1], [1.5, 1], [2.02, 0]],
    }),
  },
  'sand-rub': {
    of: ['lemon-shark'], label: 'Rubbing along the sand',
    act: act(8.4, { water: .4, response: 3, sand: cues([2.3, 2.8, 5, 5.5], .8, -.05, .5) }, {
      down: hold(.2, 7.8, 1, 1.5), tip: hold(0, 1.6, .22, .6), roll: [[1.4, 0], [2.2, -1.1], [3, -1.1], [4.6, 1.1], [5.6, 1.1], [6.6, 0]],
      speed: [[0, 1], [1.4, 1.8], [6, 1.8], [8.4, 1]], kick: hold(.4, 6.4, .7, .8),
    }),
  },
  'arched-threat': {
    of: ['grey-reef-shark'], label: 'Arched-back threat',
    act: act(14, { water: .8, response: 3 }, {
      hunch: hold(.2, 12.4, 1, 1), fins: hold(.2, 12.4, -1, 1), course: [[1, 0], [6.2, TURN], [11.4, 0]], wag: swing(1.2, 11.2, 1.3, .62), head: swing(1.2, 11.2, 1.3, -.4),
      roll: [[1.2, 0], [3, -.5], [6.2, 0], [9, .5], [11.2, 0]], speed: [[0, 1], [1.4, round(.21, .75, 5.2)], [11.2, round(.21, .75, 5.2)], [11.8, .4], [12.6, 3.4], [14, 1]],
    }),
  },
  'shallows-dash': {
    of: ['blacktip-reef-shark'], label: 'Dashing, fin out of the water',
    act: act(8.6, { water: .4, response: 5, splashes: [...cues([2.2, 2.8, 3.4], .3, -.35), ...cues([4.9, 5.4], .4, -.35)] }, {
      up: hold(.2, 8.2, 1, 1.5, 1.8), rise: hold(.2, 8.2, -.1, 1.5, 1.8), speed: [[0, 1], [1.7, 1], [2.2, 3.6], [3.5, 3.4], [4, 1.4], [4.6, 3.8], [5.8, 3.4], [7, 1]],
      course: [[3.4, 0], [4.5, 1.9], [5.6, 1.9], [7.8, 0]], roll: [[3.4, 0], [4, -.45], [4.8, 0], [6.4, .2], [7.8, 0]], kick: then(hold(1.8, 3.6, 1, .3), hold(4.2, 6, 1, .3)),
    }),
  },
  'crevice-wriggle': {
    of: ['whitetip-reef-shark'], label: 'Wriggling into a crevice',
    act: act(9.5, { water: .3, response: 3, sand: cues([2.2, 3.1, 4], .7, .35) }, {
      down: hold(.1, 9.2, 1, 1.4, 1), pitch: [[0, 0], [1.4, .68], [4.6, .6], [5.6, 0]], speed: [[0, 1], [1.4, .35], [4.6, .3], [5.6, .02], [8.6, .02], [9.5, 1]],
      wag: swing(1.6, 4.7, .52, .7), head: swing(1.7, 4.8, .52, -.3), kick: hold(1.4, 4.8, 1.2, .4), still: hold(5.2, 9.2, 1, .8, .5),
    }),
  },
  headstand: {
    of: ['nurse-shark'], label: 'Feeding on its head',
    act: act(11, { water: 1.1, response: 3, sand: cues([3, 4.2, 5.4], .75, .47) }, {
      down: hold(.2, 10.6, 1, 1.8, 1), pitch: [[.4, 0], [2.4, 1.38], [5.8, 1.38], [7.6, 0]], speed: hold0(0, 10.6, .04, .9), still: hold(1, 10.4, .75, 1),
      wag: swing(2.2, 6.2, 2, .4), nod: beatsAt([2.8, 4, 5.2], .3, .5, .3), one: swing(7.8, 10.4, 1.2, .7), ahead: [[7.8, 0], [10.2, .16]], fins: hold(7.4, 10.4, -.6, .5),
    }),
  },
  propped: {
    of: ['zebra-shark'], label: 'Propped up on its fins',
    act: act(10.5, { water: .3, response: 3, sand: cues([2.4], .6, .1) }, {
      down: hold(.1, 10, 1, 2.2, .9), tip: [[0, 0], [1, .12], [2.4, 0], [3.4, -.3], [8.6, -.3], [9.8, 0]], speed: hold0(.2, 10, .02, 1.8, .9), still: hold(1, 9.8, 1, 1.2, .7),
      fins: hold(2.4, 9.2, -.9, .8), head: hold(3.2, 8.8, .35, 1.2), nod: hold(3, 9, -.12, .8),
    }),
  },
  'tail-lure': {
    of: ['tasselled-wobbegong'], label: 'Luring fish with its tail',
    act: act(10, { water: .3, response: 4, sand: cues([7.5], .7, .4) }, {
      down: hold(0, 9.8, 1, 1.2, .8), speed: hold0(0, 9.6, 0, .8), still: hold(.2, 9.4, 1, .8), curl: hold(.8, 7.6, 1.35, 1.2), wag: swing(1.9, 7.1, 1, .75),
      nod: beatsAt([7.3], .14, .9, -.6), ahead: [[7.3, 0], [7.46, .1], [8.6, .1]], tip: beatsAt([7.3], .16, 1, -.22),
    }),
  },
  'air-gulp': {
    of: ['sand-tiger-shark'], label: 'Gulping air, then hovering',
    act: act(11.5, { water: 1.2, splashes: cues([2.7], .35, .45), bubbles: cues([5.2, 5.6, 8.8], .5, .4) }, {
      pitch: [[0, 0], [1.4, -.85], [3, -.85], [4.6, 0]], up: hold(.2, 11, 1, 2.2, 5.6), rise: [[.2, 0], [2.6, -.33], [3, -.31], [5.4, -.3], [11, 0]],
      speed: [[0, 1], [1, 1.3], [2.8, .3], [4.6, .02], [9.4, .02], [11.5, 1]], still: hold(4.2, 9.8, 1, .8), fins: hold(4, 9.8, .25, .9),
    }),
  },
  'tight-loops': {
    of: ['silky-shark'], label: 'Stiff, tight loops',
    act: act(13, { water: .8, response: 4 }, {
      course: [[1, 0], [6, TURN], [11, 2 * TURN]], hunch: hold(.2, 11.6, .7, .9), fins: hold(.2, 11.6, -.75, .9), nod: hold(.2, 11.4, -.3, .9), still: hold(.8, 11.2, .35, .8),
      speed: [[0, 1], [1.4, round(.19, .62, 5)], [10.8, round(.19, .62, 5)], [11.8, 2.8], [13, 1]], kick: beatsAt(times(1.2, 14, .7), .12, .4, 1.1), roll: hold(1.2, 11, -.16, 1),
    }),
  },
  'circle-bump': {
    of: ['bull-shark'], label: 'Circling in for a bump',
    act: act(11.5, { water: .6, response: 3 }, {
      course: [[.6, 0], [7.6, TURN]], down: hold(.4, 8.4, .6, 2), speed: [[0, 1], [1.8, round(.13, .85, 7)], [7, round(.13, .85, 7)], [8, 3.8], [8.6, .15], [9.6, .3], [11.5, 1]],
      roll: hold(.6, 7.4, -.28, 1.2), curl: hold(.6, 7.4, .3, 1.2), ahead: [[8.4, 0], [8.62, .1], [9.4, .06], [10.4, .06]], head: [[8.5, 0], [8.8, .45], [9.6, .3], [10.6, 0]], kick: hold(7, 8.6, 1, .4),
    }),
  },
  'sand-ambush': {
    of: ['angelshark'], label: 'Ambush from the sand',
    act: act(9.6, { water: .4, response: 4, sand: [...cues([3.05], 1, .3), ...cues([4.8, 6.2, 6.9, 7.6], .5, 0)] }, {
      down: hold(0, 9.2, 1, 1, .8), speed: hold0(0, 9, 0, .8), still: hold(0, 9, 1, .7), tip: [[3, 0], [3.17, -.92], [4, -.75], [5, 0]], nod: [[3, 0], [3.15, -.5], [4, -.3], [4.8, 0]],
      fins: then([[3, 0], [3.14, -1], [4.2, -.4], [5, 0]], swing(5.6, 7.9, .46, .8)), ahead: [[3, 0], [3.2, .08], [8.6, .08]],
    }),
  },
  'fin-walk': {
    of: ['epaulette-shark'], label: 'Walking on its fins',
    act: act(9.6, { water: .3, response: 3, sand: cues([1], .3, .2) }, {
      down: hold(0, 9.2, 1, 1, .8), speed: [[0, 1], [1, .5], [1.6, 1.5], [6.8, 1.5], [7.4, 2.4], [8.6, 2.4], [9.6, 1]], one: swing(1, 8.2, 1.5, .95), curl: swing(1.1, 8.3, 1.5, -.5),
      still: hold(.4, 8.8, .75, .8), fins: hold(.6, 8.6, -.35, .5),
    }),
  },
  'drop-clamp': {
    of: ['brownbanded-bamboo-shark'], label: 'Dropping and clamping down',
    act: act(9, { water: .3, response: 3, sand: cues([2.7], .6, .2) }, {
      tip: [[0, 0], [1.2, .36], [2.6, 0], [3.4, -.16], [7, -.16], [8, 0]], down: hold(1, 8.8, 1, 1.7, .8), speed: hold0(1, 8.6, 0, 1.4, .8), fins: hold(.6, 7.6, -1, 1.2),
      still: hold(1.6, 8.2, 1, .8, .5), wag: beatsAt([4.6, 6], .4, .6, .45),
    }),
  },
  'saw-slash': {
    of: ['sawfish'], label: 'Slashing with its saw',
    act: act(9, { water: .3, response: 3, sand: cues([4.1, 5.3, 6.9], .8, .45) }, {
      down: hold(.1, 8.6, .9, 1.4, 1), head: then(swing(1.6, 3.7, .42, .72), beatsAt([6.4], .4, .7, .5)), curl: swing(1.68, 3.78, .42, -.16), tip: hold(3.6, 6, .2, .5, .7),
      speed: [[0, 1], [1.4, .55], [3.7, .4], [4.4, .1], [5, .55], [7.4, .6], [9, 1]], ahead: [[3.8, 0], [4, .05], [8, .05]],
    }),
  },
  'settle-launch': {
    of: ['giant-guitarfish'], label: 'Settling, then launching',
    act: act(10.4, { water: .3, response: 5, sand: [...cues([2.5, 3.1, 3.7], .6, .15), ...cues([7.3, 7.6], .9, -.1)] }, {
      down: hold(.1, 9.6, 1, 2.2, 1.2), speed: [[0, 1], [2, .1], [2.6, 0], [7, 0], [7.5, 4.6], [8.5, 4], [10.4, 1]], fins: swing(2.4, 4.2, .42, .6), still: hold(1, 7.2, 1, 1, .3),
      shiver: hold(2.4, 4, .5, .3), kick: hold(7, 8.8, 1.2, .3),
    }),
  },
  'helmet-press': {
    of: ['bowmouth-guitarfish'], label: 'Pressing prey to the sand',
    act: act(9, { water: .3, response: 3, sand: cues([2.6, 3.5, 4.4, 5.3], .8, .42) }, {
      down: hold(.2, 8.4, 1, 1.8, 1.2), tip: [[0, 0], [1.4, .1], [2.5, .42], [5.6, .4], [7, -.1], [8.4, 0]], speed: hold0(.6, 7, .08, 1.4, 1.4), fins: hold(1.8, 6, -.7, .6),
      ahead: [[2.7, 0], [2.95, .05], [3.6, .05], [3.85, .1], [4.5, .1], [4.75, .15], [8, .15]], head: swing(2.8, 5.6, .5, .28), kick: hold(2.4, 6.6, .8, .5),
    }),
  },
  // --- Rays ---
  'belly-flop': {
    of: ['munks-devil-ray'], label: 'Popping out like popcorn',
    act: leap({ lead: 1.3, air: 1.15, after: 2.4, apex: 1.25, exit: 1.4, land: 'flat', count: 2, under: 1.7, lower: .8, deep: .5 }, { water: 1 }, { kick: hold(.1, 5.8, 1.6, .4, .8) }),
  },
  'skipping-leaps': {
    of: ['spotted-eagle-ray'], label: 'Leaping again and again',
    act: leap({ lead: 1.5, air: .8, after: 2.6, apex: .42, exit: .8, land: 'nose', count: 3, under: 1.1, lower: .85, deep: .35 }, { water: .9, together: .55 }, { kick: hold(.2, 6.4, 1.4, .4, .8) }),
  },
  'pit-digging': {
    of: ['bat-ray'], label: 'Digging a pit',
    act: act(9.4, { water: .4, response: 3, sand: [...cues(times(1.9, 5, .86), .85, .1, .7), ...cues(times(2.3, 5, .86), .85, .1, -.7)] }, {
      down: hold(.1, 8.8, 1, 1.5, 1.4), speed: hold0(.1, 8.6, .02, 1.3, 1.2), fins: swing(1.5, 6.5, .86, -1), rise: beatsAt(times(1.6, 6, .86), .4, .42, .07), nod: hold(4, 6.6, .45, .8), tip: hold(3.8, 6.8, .24, .9),
      still: hold(1.2, 6.8, .8, .6),
    }),
  },
  'snout-plough': {
    of: ['bull-ray', 'manta'], label: 'Ploughing with its snout',
    act: act(9.6, { water: .3, sand: [...cues(times(2, 7, .55), .5, .3), ...cues([6.4], .9, 0)] }, {
      down: hold(.1, 9, .95, 1.6, 1.8), tip: [[0, 0], [1.8, .3], [5.6, .3], [6.6, -.2], [8.4, 0]], nod: beatsAt(times(1.9, 5, .75), .3, .4, .3), speed: [[0, 1], [1.8, .7], [5.6, .7], [6.6, 1.7], [9.6, 1]],
      roll: hold(6.8, 9.4, -.35, 1), fins: beatsAt([5.8], .4, .7, -.9), still: hold(1.8, 5.8, .5, .7),
    }),
  },
  'wing-tips': {
    of: ['cownose-ray'], label: 'Wing tips out of the water',
    act: act(9, { water: .3, together: .45, splashes: cues([2.4, 3.6, 4.8, 6], .16, 0, 1) }, {
      up: hold(.2, 8.8, 1, 1.8, 2), rise: hold(.2, 8.8, -.02, 1.8, 2), fins: beatsAt(times(1.8, 5, 1.1), .5, .55, .75), roll: hold(4, 5.8, .72, .7), speed: hold1(.6, 8.4, 1.25), kick: hold(.6, 7.6, .3),
    }),
  },
  'burying-ripple': {
    of: ['southern-stingray'], label: 'Burying itself in sand',
    act: act(10.6, { water: .25, response: 4, sand: [...cues(times(1.8, 5, .34), .8, -.05, .8), ...cues(times(1.95, 5, .34), .8, -.05, -.8), ...cues([8], 1, 0)] }, {
      down: hold(0, 10, 1, 1.5, 1.6), speed: [[0, 1], [1.4, 0], [7.9, 0], [8.5, 3], [10.6, 1]], fins: swing(1.6, 3.6, .36, 1), still: hold(.6, 8, 1, .8, .3), flash: hold(2.2, 8.2, .22, 1.2, .4), vivid: hold(2.2, 8.2, -.45, 1.2, .4),
    }),
  },
  'ripple-dash': {
    of: ['bluespotted-ribbontail-ray'], label: 'Rippling away over the sand',
    act: act(8.6, { water: .25, response: 6, sand: cues([1.4, 7.4], .6, 0) }, {
      down: hold(0, 8.4, .92, .9, .8), speed: [[0, 1], [.6, 0], [1.4, 0], [2, 6], [4.2, 5], [6, 1.4], [7.2, 0], [7.9, 0], [8.6, 1]], still: hold(.2, 1.7, 1, .4, .3), kick: hold(1.3, 4.6, 1.6, .4, 1),
      fins: beatsAt([1.1, 7.2], .3, .5, .7), flash: hold(6.8, 8.4, .28, .5), vivid: hold(6.6, 8.5, .6, .5), curl: [[2, 0], [3, .3], [4, -.3], [5.2, 0]], course: [[2, 0], [3, .4], [4.2, -.3], [5.4, 0]],
    }),
  },
  'scorpion-tail': {
    of: ['marbled-ray'], label: 'Scorpion-tail warning',
    act: act(9.8, { water: .3, response: 3, sand: cues([8.6], .9, 0) }, {
      down: hold(.1, 9.4, 1, 1.8, 1), speed: hold0(.1, 9, .02, 1.6, .8), hunch: [[1.8, 0], [3.4, 1], [7, 1], [8.6, 0]], wag: swing(3.4, 7.2, 1.25, .55), tip: hold(1.8, 8, .12, 1), still: hold(1.4, 8.4, .55, .8), fins: beatsAt([8.3], .3, .6, -.8),
    }),
  },
  pounce: {
    of: ['marbled-electric-ray'], label: 'Pouncing to stun its prey',
    act: act(9, { water: .25, response: 4, sand: cues([3.2, 4.6, 5.4], .8, .2) }, {
      down: hold(0, 8.6, 1, 1, .8), speed: hold0(0, 8.4, 0, .8), still: hold(0, 8.4, 1, .7), rise: beatsAt([2.6], .24, .3, .22), tip: [[2.6, 0], [2.9, -.35], [3.3, .34], [3.8, .1], [6.2, .1], [7, 0]],
      ahead: [[2.6, 0], [3.1, .22], [4.4, .22], [4.6, .28], [5.2, .28], [5.4, .34], [8, .34]], fins: hold(3, 6.6, -1, .3, .8), flash: beatsAt(times(3.2, 4, .26), .08, .14, .75), shiver: hold(3.1, 4.4, 1, .1, .3),
    }),
  },
  // --- Sea lions, seals, otters, whales and dolphins ---
  'clap-loop': {
    of: ['california-sea-lion'], label: 'Clap, glide and loop',
    act: act(7.4, { water: 1, response: 4 }, {
      fins: [[0, 0], [.35, 1], [.8, -1], [2, -.9], [2.6, 0]], spread: [[0, 0], [.3, .6], [.8, -.6], [2, -.5], [2.6, 0]], still: hold(0, 6.6, .85, .3, 1),
      pitch: [[1.7, 0], [4.2, -TURN]], hunch: hold(1.7, 4.2, -.5, .5), rise: [[1.8, 0], [2.95, .55], [4.2, 0]], roll: [[4.5, 0], [6.6, TURN]], wag: swing(4.6, 6.4, .9, .3),
      speed: [[0, 1], [.5, 1], [.9, 3.2], [2.2, 2.4], [4.2, 1.7], [7.4, 1]],
    }),
  },
  bottling: {
    of: ['harbor-seal'], label: 'Bottling: dozing upright',
    act: act(12.5, { water: 1.2 }, {
      pitch: [[0, 0], [2.4, -1.5], [9, -1.5], [10.6, 0]], up: hold(.2, 11.6, 1, 2.4, 3.2), still: hold(.6, 10.4, 1, 1), speed: hold0(.2, 11, 0, 1.6, 1.4), fins: hold(1, 9.6, -.4, 1),
      rise: [[.4, 0], [2.6, -.43], [3.6, -.39], [4.6, -.44], [5.6, -.39], [6.6, -.44], [9.2, -1.1], [11.6, 0]],
    }),
  },
  'log-roll': {
    of: ['sea-otter'], label: 'Rolling over to groom',
    act: act(10.6, { splashes: cues([2.4, 3.8, 8.6], .22, .1) }, {
      up: hold(0, 10.4, 1, 1.2, 1.8), roll: [[0, 0], [1.3, PI], [1.7, PI], [4.6, 5 * PI], [8, 5 * PI], [9.4, 6 * PI]], speed: hold0(0, 10, .1, 1.2, 1.4), still: hold(.4, 9.6, .8, .6),
      fins: swing(5, 7.8, .34, .8), nod: hold(4.8, 8, .5, .6), rise: hold(0, 10.2, .02, 1, 1.4),
    }),
  },
  'logging-spin': {
    of: ['short-finned-pilot-whale'], label: 'Resting, then turning upright',
    act: act(12.6, { water: 1.2, deep: true, splashes: cues([10.4], .35, .3) }, {
      up: hold(0, 12.2, 1, 1.8), rise: [[0, 0], [1.8, -.03], [3.4, -.03], [5, -.37], [9, -.37], [10.6, -.03], [11.4, -.03], [12.4, 0]], pitch: [[3.4, 0], [5, -1.5], [9, -1.5], [10.6, 0]],
      roll: [[5.2, 0], [8.8, TURN]], still: hold(.4, 11.8, .9, 1), speed: hold0(.2, 12.2, .05, 1.6, 1.2),
    }),
  },
  'tail-walk': {
    of: ['bottlenose-dolphin'], label: 'Tail walking',
    act: act(8.4, { water: 1, up: .3, response: 4, splashes: [...cues([1.7], .7, -.2), ...cues([2.4, 3, 3.6, 4.2, 4.8], .4, -.35), ...cues([6.1], 1, .1)] }, {
      up: hold(0, 8, 1, 1.3, 1.9), rise: [[0, 0], [.9, -.75], [1.9, .22], [2.5, .17], [3.1, .23], [3.7, .17], [4.3, .23], [5, .18], [6.1, 0], [6.7, -.3], [8, 0]],
      pitch: [[.2, 0], [.8, -.5], [1.6, -1.62], [5, -1.72], [6.1, -.35], [7, 0]], roll: [[5.2, 0], [6.1, .8], [7.2, 0]], speed: [[0, 1], [1, 1.6], [2, .9], [5, .9], [7, 1.4], [8.4, 1]], kick: hold(.2, 5.6, 2, .5, .6), spread: hold(1.6, 5.6, .7, .5),
    }),
  },
  'pitch-poling': {
    of: ['common-dolphin'], label: 'Pitch-poling',
    act: leap({ lead: 1.6, air: 1.3, after: 2.6, apex: 1.15, exit: 1.5, land: 'side', twist: 1.4, deep: .6 }, { water: 1.1 }, { kick: hold(.1, 2, 2, .4) }),
  },
  'spinning-leap': {
    of: ['spinner-dolphin'], label: 'Spinning leap',
    act: leap({ lead: 1.5, air: 1.25, after: 2.4, apex: 1, exit: 1.15, land: 'side', spins: 4, count: 2, under: 1.8, lower: .75, deep: .5 }, { water: 1 }, { kick: hold(.1, 1.8, 1.8, .4) }),
  },
  'bubble-net': {
    of: ['humpback-whale'], label: 'Blowing a bubble net',
    act: act(16.5, { water: 1.6, splashes: cues([13.9], .6, .4), bubbles: cues(times(1.4, 20, .5), 1, -.1) }, {
      course: [[1, 0], [11.8, TURN]], speed: [[0, 1], [2, round(.08, .72, 9.8)], [11, round(.08, .72, 9.8)], [13.4, .8], [16.5, 1]], roll: hold(.8, 11.4, -.75, 1.8), spread: hold(.6, 14, .5, 1.6), fins: hold(.6, 14, .3, 1.6),
      rise: [[0, 0], [1.6, -.2], [11, 0], [16, 0]], up: hold(9.5, 16.4, 1, 4, 2.2), pitch: [[11, 0], [13, -.95], [14.2, -.95], [15.8, 0]],
    }),
  },
  'side-lunge': {
    of: ['common-minke-whale'], label: 'Lunging on its side',
    act: act(9.6, { water: 1, splashes: [...cues([3.3], .85, .3), ...cues([4, 4.7], .6, .1)] }, {
      speed: [[0, 1], [1.4, 3.2], [4, 3], [6, .7], [9.6, 1]], kick: hold(.2, 4.2, 1.2, .5), roll: [[1.4, 0], [3, -1.5], [5.4, -1.5], [7.4, 0]], up: hold(.6, 9, 1, 2.4, 3), rise: [[.6, 0], [2.4, -.18], [3.6, .02], [4.8, 0], [6.4, -.2], [9, 0]],
      pitch: [[1, 0], [2.6, -.3], [4.4, -.1], [5.8, .2], [7.6, 0]], pec: hold(3, 5.6, .8, .6),
    }),
  },
  'upright-sleep': {
    of: ['sperm-whale'], label: 'Sleeping upright',
    act: act(14, { water: 1.6, deep: true }, {
      pitch: [[1.6, 0], [4.8, -1.5], [10.6, -1.5], [13, 0]], up: hold(.6, 13.6, 1, 3.6, 2.8), rise: [[.6, 0], [4.8, -.56], [7.6, -.58], [10.6, -.56], [13.6, 0]], still: hold(.4, 13, 1, 1.4), speed: hold0(.2, 13.4, .01, 2, 2),
      roll: [[4.8, 0], [8, .17], [10.6, 0]],
    }),
  },
  'feeding-trail': {
    of: ['dugong'], label: 'Ploughing a feeding trail',
    act: act(11.8, { water: .4, sand: cues(times(2.8, 10, .7), .5, .42) }, {
      down: hold(.1, 11, 1, 2.4, 1.8), tip: [[0, 0], [1.6, .36], [2.8, .2], [9.8, .2], [10.8, -.2], [11.8, 0]], still: hold(.6, 10, .85, 1), speed: [[0, 1], [2.4, .75], [9.8, .75], [11.8, 1]],
      head: swing(2.8, 9.8, 1.4, .3), nod: hold(2.4, 10, .28, .6), fins: hold(2, 10, -.5, .7), course: [[2.8, 0], [4.8, .3], [7.4, -.3], [9.8, 0]],
    }),
  },
  'slow-roll': {
    of: ['west-indian-manatee'], label: 'Slow roll, then a nap',
    act: act(13, { water: .5, sand: cues([7.2], .5, 0) }, {
      roll: [[.4, 0], [4.8, TURN]], down: hold(4.6, 12.6, 1, 2.6, 2.2), still: hold(.4, 11.4, 1, 1), speed: hold0(.2, 12, .04, 1.4, 1.4), fins: then(hold(.6, 4.8, .3, .8), hold(6.4, 10.2, -.4, .8), beatsAt([10.4], .4, .7, -.9)), nod: hold(6.6, 10.4, .15, .8),
    }),
  },
  // --- Turtles and other reptiles ---
  'shell-scrub': {
    of: ['green-turtle'], label: 'Scrubbing its shell',
    act: act(10, { water: .3, response: 3, sand: cues([3.2, 4.2, 5.2, 6.2], .5, 0, .6) }, {
      down: hold(.1, 9.4, 1, 2.1, 1.4), tip: [[0, 0], [1.2, .34], [2.4, 0], [7.6, 0], [8.6, -.35], [10, 0]], roll: swing(2.8, 7.2, 1.1, .32), still: hold(.6, 7.8, .85, .8), spread: hold(1.6, 7.6, -.5, .8), speed: hold0(.4, 8.2, .02, 1.6, .9), fins: beatsAt([7.8], .3, .6, -.7),
    }),
  },
  'deep-glide': {
    of: ['leatherback-turtle'], label: 'Diving into a long glide',
    act: act(12, { water: 1 }, {
      pitch: [[0, 0], [.9, -.2], [2.8, .8], [5, .7], [6.4, .38], [8.6, .36], [10.2, -.4], [12, 0]], rise: [[1.2, 0], [5, -.75], [8.6, -1.05], [12, 0]], down: [[1.2, 0], [6, .3], [8.6, .3], [12, 0]], kick: hold(1.2, 5, 1, .6),
      speed: [[0, 1], [2, 1.7], [8.4, 1.5], [12, 1]], still: hold(5, 9.2, 1, .9), fins: hold(5, 9.2, .15, .9), flash: hold(3, 11, -.3, 3),
    }),
  },
  'brace-tug': {
    of: ['hawksbill-turtle'], label: 'Bracing to tug at a sponge',
    act: act(10, { water: .3, response: 3, sand: cues([3.4, 4.5, 5.6], .4, .4) }, {
      down: hold(.1, 9.4, 1, 2.1, 1.6), tip: [[0, 0], [1.6, .5], [6.6, .42], [8.4, -.2], [10, 0]], still: hold(.8, 8.4, .9, .8), speed: hold0(.3, 8.4, 0, 1.6, .9), spread: hold(1.8, 6.8, .9, .7), fins: hold(1.8, 6.8, -.4, .7),
      nod: then(hold(2.4, 3.2, .3, .3), beatsAt([3.2, 4.3, 5.4], .22, .6, -.75)), ahead: [[3.2, 0], [3.42, -.1], [4, 0], [4.3, 0], [4.52, -.1], [5.1, 0], [5.4, 0], [5.62, -.12], [6.2, 0], [7.2, 0], [8, -.25]], one: beatsAt([6.7], .4, .6, .9),
    }),
  },
  'shell-digging': {
    of: ['loggerhead-turtle'], label: 'Digging for shells',
    act: act(11, { water: .3, response: 3, sand: [...cues([2.5, 4.5, 6.5], .8, 0, .8), ...cues([3.5, 5.5, 7.5], .8, 0, -.8), ...cues([9.6], .8, 0)] }, {
      down: hold(.1, 10.4, 1, 2, 1.4), tip: hold(1.2, 9.2, .16, 1), still: hold(.8, 9.4, .9, .8), speed: hold0(.3, 9.6, .02, 1.6, .9), one: swing(2, 8, 2, 1), head: swing(2, 8, 2, -.2),
      nod: then(hold(1.4, 7.8, .2, .8), beatsAt([8, 8.8], .3, .45, .7)), ahead: [[8, 0], [8.3, .06], [8.8, .06], [9.1, .12], [10.4, .12]], fins: beatsAt([9.4], .3, .7, -.9),
    }),
  },
  'sun-basking': {
    of: ['olive-ridley-turtle'], label: 'Basking in the sun',
    act: act(12.6, { water: .4, splashes: cues([2.7], .2, .2) }, {
      tip: [[0, 0], [1.2, -.42], [2.6, 0], [10.4, 0], [11.6, .6], [12.6, 0]], up: hold(.1, 12.2, 1, 2.4, 1.8), rise: [[.1, 0], [2.5, -.03], [3.5, 0], [4.5, -.05], [5.5, 0], [6.5, -.05], [7.5, 0], [8.5, -.05], [10.4, -.03], [12.2, 0]],
      still: hold(1.4, 11, 1, .9), spread: hold(2.4, 10.4, .3, 1), speed: hold0(.6, 11.4, .03, 1.8, 1), course: [[2.8, 0], [7, .45], [11, 0]], nod: beatsAt([5.4], .6, 1, -.5),
    }),
  },
  'dive-graze': {
    of: ['marine-iguana'], label: 'Clinging on to graze',
    act: act(12, { water: .5, response: 3 }, {
      nod: then(hold(0, 1.4, -.35, .4), beatsAt([5.8, 6.8, 7.8, 8.8], .3, .45, .5)), tip: [[1, 0], [2.2, .85], [3.9, .6], [4.8, 0], [10.4, 0], [11.4, -.3], [12, 0]], down: hold(1.2, 11.6, 1, 3.4, 1.8), kick: hold(1.2, 4.4, .8, .6),
      speed: [[0, 1], [2, 1.5], [4, .8], [4.9, 0], [10, 0], [12, 1]], still: hold(4.4, 10.4, 1, .6), fins: hold(4.4, 10.2, -.7, .6), spread: hold(4.4, 10.2, .6, .6), roll: swing(5, 10, 2.5, .13), wag: swing(5.2, 10.2, 2.5, .25),
    }),
  },
  'two-heads': {
    of: ['banded-sea-krait'], label: 'The two-headed trick',
    act: act(10.6, { water: .3, response: 3 }, {
      down: hold(.1, 9.8, .9, 1.8, 1.8), tip: [[0, 0], [1.8, .62], [7, .62], [8.6, -.3], [10.6, 0]], speed: hold0(.2, 8.6, .02, 1.6, 1.2), still: hold(1, 8, .85, .9), wag: swing(2.4, 7.2, 2.3, .85), hunch: hold(1.8, 7.4, -.7, .9), nod: hold(1.8, 7, .3, .7), curl: hold(2, 7.2, .3, .9),
    }),
  },
  // --- Octopuses, cuttlefish, squid and the nautilus ---
  'passing-cloud': {
    of: ['day-octopus'], label: 'Passing cloud',
    act: act(10, {}, {
      still: hold(.4, 7, .9, .7), flash: then(hold(1.6, 3, .55, .35), hold(6.8, 8.4, .3, .4)), cloud: hold(2.9, 6.6, 1, .5), rise: [[6.6, 0], [7.4, .26], [8.8, 0]], fins: hold(6.6, 8.9, 1, .5, .7), spread: hold(6.6, 8.9, .8, .5, .7), ahead: [[6.7, 0], [8.4, .3], [9.8, .3]], tip: beatsAt([6.6], .7, 1.2, -.2),
    }),
  },
  'web-parachute': {
    of: ['giant-pacific-octopus'], label: 'Parachuting over a rock',
    act: act(11, {}, {
      rise: [[.2, 0], [2.4, .4], [4, .34], [5.8, 0]], fins: [[1, 0], [2.6, 1], [4.4, 1], [5.8, -.15], [6.5, .22], [7.1, -.15], [7.7, .22], [8.3, -.15], [8.9, .15], [10, 0]], spread: hold(1.4, 9.8, 1, 1.2), jet: beatsAt([.3], .4, .9, .6), ahead: [[.6, 0], [4.8, .3], [10.8, .3]],
      flash: hold(4.6, 9.2, .4, 1, 1.4), vivid: hold(4.6, 9.2, -.4, 1, 1.4), still: hold(.8, 9.6, .7, .8),
    }),
  },
  'ring-flash': {
    of: ['blue-ringed-octopus'], label: 'Flashing its blue rings',
    act: act(9, {}, {
      still: hold(.2, 5.6, .85, .6), spread: hold(.2, 5.8, .8, .8), fins: hold(.2, 5.8, .2, .8), vivid: then([[0, 0], [.9, .15]], times(1.2, 6, .95).flatMap((t) => [[t, .15], [t + .14, 1], [t + .42, 1], [t + .62, .15]] as const), [[8.4, 0]]),
      flash: then(beatsAt(times(1.2, 6, .95), .14, .5, .45)), rise: beatsAt([5.8], .4, 1, .16), jet: beatsAt([5.7], .3, .8, .8), ahead: [[5.8, 0], [7, -.35], [8.8, -.35]],
    }),
  },
  'flatfish-pose': {
    of: ['mimic-octopus'], label: 'Posing as a flatfish',
    act: act(9.6, {}, {
      jet: hold(.8, 7.6, 1, .8), rise: [[.8, 0], [2, .1], [2.6, .06], [3.2, .12], [3.8, .06], [4.4, .12], [5, .06], [5.6, .12], [6.4, .08], [7.8, 0]], ahead: [[1.4, 0], [7, -.7], [9.4, -.7]], still: hold(.6, 7.8, .6, .7), tip: swing(1.6, 6.8, 1.1, .1), flash: hold(1, 7.4, .12, .8),
    }),
  },
  'two-arm-walk': {
    of: ['coconut-octopus'], label: 'Walking on two arms',
    act: act(9.6, {}, {
      curl: hold(.3, 8.6, 1, 1.1), spread: hold(.3, 8.6, -.6, 1.1), rise: then([[.4, 0], [1.6, .16]], times(1.8, 11, .5).map((t, i) => [t, i % 2 ? .19 : .16] as const), [[7.4, .16], [8.6, 0]]), roll: swing(1.6, 7.2, 1, .09), ahead: [[1.6, 0], [7.2, -.55], [9.4, -.55]], tip: hold(.6, 8.4, -.2, .9),
    }),
  },
  'zebra-display': {
    of: ['giant-cuttlefish'], label: 'Zebra side display',
    act: act(9.4, {}, {
      still: hold(.4, 7.8, .5, .8), fins: hold(1.2, 7.8, .35, .8), spread: hold(1.2, 7.8, .9, .8), cloud: hold(2, 7.8, 1, .7), flash: hold(1.8, 7.8, .2, .8), vivid: hold(1.8, 7.8, .5, .8), roll: hold(1, 7.8, .25, 1), course: [[.2, 0], [1.8, .5], [7.4, .5], [9, 0]], nod: hold(1.4, 7.6, -.12, .7),
    }),
  },
  'hypnotic-stripes': {
    of: ['broadclub-cuttlefish'], label: 'Hypnotising with stripes',
    act: act(9.8, {}, {
      flash: [[.2, 0], [1.4, -.35], [6.2, -.35], [6.5, .6], [7.2, .3], [9.4, 0]], cloud: hold(1.4, 6.4, 1, .5, .2), still: hold(.4, 6.4, .4, .7), spread: hold(.6, 6.4, -.5, .8), ahead: [[1.4, 0], [6.2, .4], [6.42, .75], [7, .75], [9.6, .3]], fins: beatsAt([6.2], .25, .8, .8), jet: beatsAt([7], .5, 1.2, .5),
    }),
  },
  neon: {
    of: ['flamboyant-cuttlefish'], label: 'From dull to dazzling',
    act: act(9.4, {}, {
      vivid: [[0, 0], [1, -.7], [1.8, -.7], [2.5, 1], [7.2, 1], [8.6, 0]], flash: [[0, 0], [1, -.2], [1.8, -.2], [2.5, .25], [7.2, .15], [8.6, 0]], cloud: hold(2.8, 7.4, .75, .6), fins: hold(2, 7.4, .85, .6), spread: hold(2, 7.4, .6, .6), ahead: [[2, 0], [7, .45], [9.2, .45]], roll: swing(2.2, 7.2, 1, .09),
    }),
  },
  'arm-spread': {
    of: ['bigfin-reef-squid'], label: 'Spreading its arms',
    act: act(9.4, { water: .4, response: 5 }, {
      speed: hold0(0, 6, .05, 1.2, .3), tip: [[1, 0], [2.6, .5], [5.8, .5], [6.6, 0]], spread: hold(1.4, 6.2, 1, 1, .3), fins: hold(1.4, 6.2, 1, 1, .3), flash: then(hold(2.6, 3.8, -.4, .4), hold(4, 5.4, -.4, .4), hold(6, 8.4, .35, .3, 1.4)), jet: hold(6, 7.4, 1, .2, .6), ahead: [[6.1, 0], [7.5, -1.5], [9.2, -1.6]],
    }),
  },
  'sand-bury': {
    of: ['bobtail-squid'], label: 'Burying itself in the sand',
    act: act(10.4, { water: .25, response: 4, sand: [...cues(times(1.3, 4, .9), .7, .4), ...cues(times(1.75, 4, .9), .7, -.4), ...cues([9], .9, 0)] }, {
      down: hold(0, 9.6, 1, 1.1, .8), speed: hold0(0, 9.4, 0, .9, .8), still: hold(.4, 9, 1, .7, .3), tip: swing(1.2, 4.8, .9, .22), jet: beatsAt(times(1.2, 8, .45), .1, .28, .5), fins: beatsAt([5, 5.9], .4, .45, 1), one: [[5, 0], [5.4, .6], [5.9, 0], [6.3, -.6], [6.8, 0]],
      flash: hold(3, 9.1, .25, 1.6, .3), vivid: hold(3, 9.1, -.5, 1.6, .3), ahead: [[8.9, 0], [9.5, -.5], [10.3, -.55]],
    }),
  },
  'shut-hood': {
    of: ['chambered-nautilus'], label: 'Shutting its hood',
    act: act(11, { water: .3 }, {
      speed: hold0(0, 9.4, .02, 1.2, 1.4), still: hold(.6, 8.6, 1, .8), hunch: hold(1.4, 8.2, 1, .8, 1.6), rise: [[1.4, 0], [2.6, -.14], [6.6, -.34], [10.4, 0]], tip: [[1.8, 0], [2.4, .3], [3.3, -.24], [4.2, .16], [5.1, -.1], [6, .05], [6.8, 0]], roll: [[2, 0], [2.8, .12], [3.8, -.09], [4.8, 0]], flash: hold(1.6, 7.8, -.12, .8),
    }),
  },
  // --- Jellyfish and the sunfish ---
  'sun-turn': {
    of: ['golden-jellyfish'], label: 'Turning to the sun',
    act: act(11, { water: .3, together: .3 }, {
      pitch: [[0, 0], [2.2, 1.1], [7, 1.1], [9.6, 0]], speed: [[0, 1], [2.2, 3.2], [7, 3.2], [10.6, 1]], kick: hold(.4, 10.4, .7, 1), rise: [[7, 0], [9.6, .3], [11, 0]],
    }),
  },
  sunbathing: {
    of: ['mola-mola'], label: 'Sunbathing on its side',
    act: act(14, { water: 1, splashes: cues([5.4, 7.2, 9.6], .2, 0) }, {
      up: hold(.2, 13.6, 1, 3, 2.4), roll: hold(1, 13.8, 1.5, 3, 2.6), rise: [[3, 0], [4.4, -.04], [5.4, 0], [6.6, -.05], [7.8, 0], [9, -.05], [10.2, 0], [11.4, -.05], [13.6, 0]],
      still: hold(2.6, 12.4, .8, 1), speed: hold0(.6, 13.2, .06, 2, 1.6), one: beatsAt([5, 7, 9.2], .5, .7, .9), wag: swing(5.4, 11, 2.8, .5),
    }),
  },
  // --- Eels ---
  'lean-lunge': {
    of: ['giant-moray'], label: 'Leaning out to lunge',
    act: act(10.6, {}, {
      ahead: [[.2, 0], [2.4, .2], [5.4, .2], [5.62, .4], [7.4, .4], [9.8, 0]], curl: [[.4, 0], [2.2, .4], [5.4, .5], [5.6, 0]], gape: then(beatsAt([2.4, 3.4, 4.4], .4, .5, .7), hold(5.4, 7.2, 1, .14, .6)), head: [[5.8, 0], [6.3, .45], [7, -.45], [7.8, 0]], nod: hold(2, 5.4, -.1, .8),
    }),
  },
  'crevice-back': {
    of: ['green-moray'], label: 'Backing into its crevice',
    act: act(12, {}, {
      gape: beatsAt([.6, 1.8, 7.4, 8.6, 9.6], .5, .6, .65), wag: swing(1.8, 5.8, 1.2, .5), curl: swing(1.6, 5.6, 2, .35), ahead: [[2.2, 0], [6.4, -.3], [9.6, -.3], [11.8, 0]], head: swing(6.6, 9.8, 1.8, .25),
    }),
  },
  'den-coil': {
    of: ['wolf-eel'], label: 'Curling up at its den',
    act: act(11.4, {}, {
      nod: hold(.3, 9, -.18, .9), curl: [[1.2, 0], [4.6, 1.5], [8.4, 1.5], [11, 0]], gape: beatsAt([5, 6.4, 7.8], .45, .6, .7), fins: swing(5, 8.4, 1, .3), ahead: [[1.2, 0], [4, .1], [8.6, .1], [11, 0]], still: hold(1, 10, .7, 1),
    }),
  },
  'periscope-sway': {
    of: ['ribbon-eel'], label: 'Swaying from its burrow',
    act: act(9.8, { water: .7, response: 3 }, {
      pitch: [[0, 0], [2, -1.05], [7.2, -1.05], [8.8, 0]], down: hold(0, 9.2, 1, 1.4, 1.4), speed: hold0(0, 8.6, 0, 1.2, 1), nod: hold(.6, 8, 1, 1), curl: swing(2, 7.4, 1.5, .55), still: hold(.6, 8.2, .6, .8), gape: beatsAt(times(1.2, 10, .62), .24, .28, .7), ahead: [[7, 0], [7.25, .08], [8, 0]],
    }),
  },
  'sink-away': {
    of: ['garden-eel'], label: 'Sinking into the sand',
    act: act(11, {}, { hunch: [[1, 0], [1.8, 1], [4.8, 1], [5.4, .82], [6.4, .82], [7.2, .45], [8.2, .45], [9.8, 0]], still: hold(.8, 9.8, .8, .4), nod: beatsAt([10], .2, .4, .3) }),
  },
  // --- Fishes ---
  'dip-loop': {
    of: ['garibaldi'], label: 'Courtship dip loop',
    act: act(8.4, { water: .5, response: 5 }, {
      rise: [[.4, 0], [1.4, 1.1], [2.5, 0], [3.5, .95], [4.5, 0], [5.4, .8], [6.4, 0]], pitch: [[.4, 0], [.8, -.9], [1.5, .2], [2, 1], [2.7, -.6], [3, -.9], [3.6, .2], [4.1, 1], [4.7, -.6], [5, -.9], [5.5, .2], [6, 1], [6.8, 0]],
      speed: [[0, 1], [.7, 2.4], [6.2, 2.2], [7, .1], [7.8, .1], [8.4, 1]], fins: hold(.3, 7.8, .4, .4), kick: hold(.4, 6.4, .8, .4), vivid: hold(.4, 8, .3, .6),
    }),
  },
  'weed-sway': {
    of: ['leafy-seadragon'], label: 'Swaying like seaweed',
    act: act(9.6, { water: .3 }, { tip: hold(0, 9.2, .42, 1.2), roll: swing(.8, 8.8, 2.6, .24), course: swing(1, 9, 2.6, .12), ahead: swing(1.2, 9.2, 2.6, .14), still: hold(.4, 9, .85, .8), speed: hold0(.2, 9.2, .2, 1), wag: hold(1, 8.8, .25, 1.4) }),
  },
  'courtship-dance': {
    of: ['weedy-seadragon'], label: 'Courtship dance',
    act: act(10.2, { water: .4 }, {
      rise: [[1, 0], [5, .75], [9, 0]], course: [[1, 0], [5, PI], [9, TURN]], speed: hold0(.2, 9.6, 0, .9), wag: hold(.6, 9.2, .8, 1), tip: hold(.4, 9.4, -.2, 1), vivid: hold(.2, 9.8, .5, .9), flash: hold(.2, 9.8, .1, .9), nod: swing(2, 8.4, 2, .15),
    }),
  },
  'hang-dart': {
    of: ['great-barracuda'], label: 'Hanging, coiling, darting',
    act: act(9, { water: .4, response: 9 }, {
      speed: [[0, 1], [.6, 0], [3.5, 0], [3.75, 9.5], [4.3, 8], [5.2, 1.6], [6.4, 0], [8, 0], [9, 1]], still: then(hold(.2, 3.7, .92, .6, .15), hold(4.6, 8.4, .8, .8, .6)), shiver: hold(1, 3.2, .18, .5), curl: [[3.05, 0], [3.4, .6], [3.6, -.2], [3.8, 0]], head: [[3.05, 0], [3.4, -.35], [3.65, 0]], spread: hold(5, 7, .8, .5, .8), kick: hold(3.5, 4.5, 1.2, .12),
    }),
  },
  tornado: {
    of: ['chevron-barracuda'], label: 'Circling into a tornado',
    act: act(13, { water: .6 }, {
      course: [[.6, 0], [6.4, TURN], [12, 2 * TURN]], speed: [[0, 1], [1.8, round(.21, .95, 5.7)], [11.4, round(.21, .95, 5.7)], [13, 1]], roll: hold(.8, 11.8, -.24, 1.4), curl: hold(.8, 11.8, .22, 1.4), rise: [[1, 0], [11, .55], [13, 0]],
    }),
  },
  'sail-slash': {
    of: ['sailfish'], label: 'Sail up, slashing its bill',
    act: act(8.2, { water: .7, response: 5 }, {
      sail: [[0, .72], [.5, 1], [5.4, 1], [5.8, 0], [7.2, 0], [8.2, .72]], speed: [[0, 1], [.8, .5], [5.3, .5], [5.8, 3.6], [6.6, 3], [8.2, 1]], fins: hold(.2, 5.6, -.5, .5), head: [[2.6, 0], [2.78, .75], [3.1, .75], [3.32, -.75], [3.7, -.75], [3.92, .75], [4.3, .75], [4.55, -.6], [5, 0]],
      wag: [[2.6, 0], [2.8, -.35], [3.1, -.35], [3.34, .35], [3.7, .35], [3.94, -.35], [4.3, -.3], [5, 0]], flash: hold(.3, 5.8, -.22, .5), vivid: hold(.3, 5.8, .7, .5), kick: hold(5.3, 6.8, 1, .3),
    }),
  },
  'anemone-wriggle': {
    of: ['clownfish'], label: 'Wriggling into its anemone',
    act: act(8.6, {}, {
      tip: hold(0, 7.4, .4, .8), rise: hold(0, 7.8, -.22, .8, 1), wag: then(swing(.8, 2.9, .34, .8), swing(3.8, 6, .34, .8)), curl: then(swing(.84, 2.94, .34, -.3), swing(3.84, 6.04, .34, -.3)), course: [[2.9, 0], [3.7, PI], [6.2, PI], [7.6, TURN]], ahead: [[.8, 0], [2.8, .12], [3.8, .12], [5.8, .24], [8.4, .24]], spread: hold(6, 8, .5, .4), kick: hold(.8, 6, .6, .3),
    }),
  },
  'surface-smash': {
    of: ['giant-trevally'], label: 'Smashing the surface',
    act: leap({ lead: 2.2, air: .75, after: 2.8, apex: .5, exit: .7, land: 'side', twist: 1.2, deep: .7 }, { water: .8 }, { kick: hold(.8, 2.8, 2, .4), flash: hold(.2, 4.6, -.32, .7, 1.4), speed: [[0, 1], [.9, .8], [1.6, 3.4], [3, 2.8], [4.4, 1.4], [5.75, 1]] }),
  },
  'shark-cleaning': {
    of: ['king-angelfish'], label: 'Rising to clean a shark',
    act: act(9.4, { water: .5, response: 5 }, {
      pitch: [[0, 0], [.6, -.8], [1.8, -.7], [2.4, 0], [6.2, 0], [6.9, .8], [8, .5], [9.2, 0]], rise: [[.4, 0], [2.2, 1.9], [6.2, 1.9], [8.8, 0]], speed: [[0, 1], [.8, 2.2], [2.2, .5], [6, .5], [7, 1.8], [9.4, 1]], roll: hold(2, 6.4, .55, .6), kick: hold(.4, 2.2, 1, .3),
      ahead: then([[2.5, 0]], times(2.6, 4, .85).flatMap((t) => [[t, 0], [t + .16, .24], [t + .5, 0]] as const)), nod: beatsAt(times(2.6, 4, .85), .16, .3, .25),
    }),
  },
  'fin-flick': {
    of: ['queen-angelfish'], label: 'Flicking its fins in courtship',
    act: act(10.4, { water: .5, response: 4 }, {
      speed: hold0(0, 8.6, .04, .9), still: hold(.4, 6, .85, .6), spread: beatsAt([1.4, 2.8, 4.2], .12, .55, 1), fins: beatsAt([1.4, 2.8, 4.2], .12, .55, .8), vivid: hold(.6, 9.4, .45, .8), rise: [[5.2, 0], [8, 1.5], [10.2, 0]], roll: hold(5.2, 9, .55, 1.2), pitch: [[5.2, 0], [6, -.4], [8, 0], [9, .5], [10.2, 0]],
    }),
  },
  'startle-drum': {
    of: ['emperor-angelfish'], label: 'Drumming an alarm',
    act: act(7.6, { water: .4, response: 7 }, {
      ahead: [[.05, 0], [.2, -.18], [7, -.18]], course: [[.2, 0], [1.3, 1.5], [3.4, 1.5], [5.4, 0]], shiver: beatsAt([1.6, 2.1, 2.6], .08, .26, 1), flash: hold(.2, 3.6, -.3, .4), vivid: hold(.2, 4, .4, .4), speed: [[0, 1], [.2, 0], [3.1, 0], [3.5, 5], [4.4, 4], [5.4, .2], [6.4, .2], [7.6, 1]], kick: hold(3.1, 4.6, 1.4, .2), fins: hold(.6, 3, .4, .4),
    }),
  },
  'sunset-arc': {
    of: ['french-angelfish'], label: 'Rising in a sunset arc',
    act: act(9.8, { water: .5 }, {
      rise: [[.8, 0], [5.4, 2], [6, 2], [9.4, 0]], pitch: [[.6, 0], [1.6, -.45], [4.4, -.3], [5.4, 0], [6.4, .45], [8.4, .35], [9.6, 0]], roll: hold(1, 6.4, .42, 1.2), speed: [[0, 1], [1.4, 2.4], [5, 2], [6.4, 2.6], [9.8, 1]], fins: beatsAt([5.3], .15, .5, .9), course: [[5.6, 0], [7.2, .8], [9.6, 0]],
    }),
  },
  'drive-by': {
    of: ['dogtooth-tuna'], label: 'Gliding by, then gone',
    act: act(8.6, { water: .7, response: 6 }, {
      course: [[.2, 0], [3.4, .9], [4, .9], [5, -.1], [6, 0]], roll: [[.2, 0], [1.6, -.3], [3.4, -.45], [4, .3], [5, 0]], still: hold(.4, 3.8, .5, .8, .3), speed: [[0, 1], [1, .8], [3.6, .6], [4.1, 4], [4.9, 3.6], [6.6, 1]], kick: hold(3.6, 5, 1.6, .2), head: hold(1.4, 3.6, -.25, .8, .3),
    }),
  },
  'tuna-leap': {
    of: ['yellowfin-tuna'], label: 'Leaping and crashing back',
    act: leap({ lead: 1.8, air: .85, after: 2.8, apex: .5, exit: .72, land: 'nose', deep: .5 }, { water: 1 }, { kick: hold(.2, 2.8, 2, .5) }),
  },
  'air-roll': {
    of: ['tarpon'], label: 'Rolling over for air',
    act: act(7.4, { water: .5, together: 1.4, splashes: [...cues([1.8], .3, .42), ...cues([3.1], .2, -.35)], bubbles: cues([4, 4.4, 4.9], .5, .4) }, {
      up: hold(0, 6.6, 1, 1.7, 3.6), rise: [[0, 0], [1.4, -.16], [1.9, -.1], [2.6, 0], [3.4, -.16], [6.6, 0]], pitch: [[0, 0], [1, -.5], [1.8, -.4], [2.5, .1], [3.2, .55], [4.8, .5], [6.6, 0]], still: hold(.8, 4.8, .5, .7), flash: hold(2, 3.6, .3, .5), speed: hold1(.6, 4, 1.35),
    }),
  },
  'fin-flare': {
    of: ['lionfish'], label: 'Flaring its fins to stalk',
    act: act(9.6, { water: .3, response: 4 }, {
      tip: hold(0, 8.6, .22, 1), spread: hold(1, 8.4, 1, .6, .9), fins: hold(1, 8.4, .55, .6, .9), speed: [[0, 1], [.8, 0], [1.8, 0], [2.3, 2.6], [2.8, .1], [3.4, .1], [3.9, 2.6], [4.4, .1], [5, .1], [5.5, 2.6], [6, .05], [8.6, .05], [9.6, 1]], still: hold(.4, 8.4, .6, .6), shiver: hold(6, 6.6, .7, .15), wag: swing(6, 6.7, .3, .35), one: [[6.7, 0], [7.2, .6], [7.9, -.6], [8.4, 0]],
    }),
  },
  'courting-cruise': {
    of: ['napoleon-wrasse'], label: 'Courting cruise',
    act: act(10.6, { water: .5 }, {
      fins: hold(.2, 9.2, -.6, 1.2), spread: hold(.2, 9.2, -.4, 1.2), still: hold(.2, 9.2, .75, 1.2), course: [[1, 0], [5.4, .9], [9.6, 0]], roll: [[1, 0], [3, -.22], [5.4, .22], [8.4, 0]], speed: hold1(.6, 9.8, 1.8, 1.4), vivid: hold(.2, 9.6, .5, 1.2), hunch: hold(.4, 9, -.35, 1.2),
    }),
  },
  'head-butt': {
    of: ['bumphead-parrotfish'], label: 'Head-butting charge',
    act: act(9.6, { water: .5, response: 7, sand: cues([2.75, 6.75], .5, .5) }, {
      speed: [[0, 1], [1.2, .6], [1.8, 6], [2.6, 6], [2.8, 0], [3.6, 0], [4.4, 1.6], [5.6, 1.6], [5.9, 6], [6.6, 6], [6.8, 0], [7.8, 0], [9.6, 1]], ahead: [[2.68, 0], [2.86, -.16], [4, -.12], [6.68, -.12], [6.86, -.28], [9, -.28]], shiver: beatsAt([2.7, 6.7], .08, .5, 1), nod: then(hold(1.4, 2.8, .3, .4), hold(5.4, 6.8, .3, .4)),
      tip: then(hold(1.4, 2.9, .14, .4), hold(5.4, 6.9, .14, .4)), kick: then(hold(1.5, 2.7, 1.4, .2), hold(5.6, 6.7, 1.4, .2)), course: [[3.6, 0], [5.4, .7], [7.4, .7], [9.2, 0]],
    }),
  },
  boom: {
    of: ['goliath-grouper'], label: 'Booming',
    act: act(9.6, { water: .4, response: 4, sand: cues([2.3, 4, 5.7], .4, 0) }, {
      speed: hold0(0, 7.8, 0, 1.2, .9), still: hold(.4, 7.6, 1, .9), tip: hold(.4, 7.6, -.1, .9), spread: hold(1.2, 7.4, .8, .6), fins: hold(1.2, 7.4, .35, .6), flash: hold(1.2, 7.8, -.3, .6), shiver: beatsAt([2.2, 3.9, 5.6], .06, .42, 1), ahead: then(times(2.2, 3, 1.7).flatMap((t, i) => [[t, .05 * i], [t + .1, .05 * i + .07], [t + .5, .05 * i + .05]] as const), [[9.4, .15]]), wag: beatsAt([7.6], .5, .9, .8),
    }),
  },
  'courtship-circle': {
    of: ['giant-sea-bass'], label: 'Circling in courtship',
    act: act(14, { water: .5 }, {
      course: [[.8, 0], [11, TURN]], speed: [[0, 1], [2.4, round(.07, .75, 10)], [10.4, round(.07, .75, 10)], [12, .4], [14, 1]], curl: hold(.8, 11, .35, 1.6), roll: hold(.8, 11, -.2, 1.6), flash: hold(.2, 13, .22, 1.2), vivid: hold(.2, 13, .4, 1.2), tip: beatsAt([11.2], .6, .9, -.42), ahead: [[11.3, 0], [11.9, .08], [13.6, .08]],
    }),
  },
  'cleaning-pose': {
    of: ['giant-grouper'], label: 'Posing to be cleaned',
    act: act(9.2, { water: .4 }, { speed: hold0(0, 8, 0, 1.5, .9), tip: hold(1, 7.4, -.28, 1), spread: hold(.4, 7.2, .8, .8), fins: swing(2.4, 6.8, 1.1, .4), flash: hold(1, 7.4, .32, 1.1), still: hold(.6, 7.4, .9, .9), shiver: beatsAt([7], .1, .5, 1), wag: beatsAt([7.8], .5, .8, .8), gape: hold(2, 7, .6, 1) }),
  },
  'nose-visit': {
    of: ['potato-cod'], label: 'Coming nose to nose',
    act: act(10, { water: .4, response: 4 }, {
      speed: [[0, 1], [.8, 4.5], [2.4, 4.2], [3, 0], [6.4, 0], [7.4, 1.6], [10, 1]], spread: hold(2.4, 6, 1, .4, .8), still: hold(2.6, 6.4, .8, .5), roll: [[3.2, 0], [4, .26], [5.2, .26], [6.2, -.1], [7, 0]], head: [[3.2, 0], [3.8, .4], [5, .4], [5.8, -.3], [6.8, 0]], flash: [[3, 0], [3.8, -.28], [4.8, .2], [6, 0]], course: [[6.2, 0], [7.4, .5], [9.6, 0]],
    }),
  },
  'night-colours': {
    of: ['moorish-idol'], label: 'Changing to night colours',
    act: act(9.6, { water: .4 }, { rise: hold(0, 9.2, -.4, 1.4, 1.8), flash: [[.8, 0], [3, -.48], [6.4, -.48], [7.6, 0]], vivid: [[.8, 0], [3, -.85], [6.4, -.85], [7.6, 0]], roll: hold(2.6, 6.8, .2, 1), still: hold(.6, 7, .85, 1), speed: hold0(0, 7.8, .02, 1.2) }),
  },
  'playing-dead': {
    of: ['blue-tang'], label: 'Playing dead',
    act: act(8.6, { water: .4, response: 8 }, {
      speed: [[0, 1], [.15, 4], [.5, 4], [1, 0], [6.2, 0], [6.8, 2.6], [8.6, 1]], tip: beatsAt([0], .2, .8, .6), rise: [[0, 0], [.6, -.5], [1.2, -.6], [6, -.9], [8.4, 0]], roll: [[.6, 0], [1.4, 1.52], [5.9, 1.52], [6.4, 0]], still: hold(.7, 6.4, 1, .4, .3), flash: hold(.6, 6.4, -.28, .6), vivid: hold(.6, 6.4, .3, .6), kick: hold(6.1, 7.8, 1, .3),
    }),
  },
  'shade-freeze': {
    of: ['masked-butterflyfish'], label: 'Freezing in the shade',
    act: act(11, { water: .3, response: 4 }, { speed: hold0(.2, 10.2, 0, .8), still: hold(.4, 10, .92, .6), spread: beatsAt([.4], .15, .6, .9), course: [[3.8, 0], [5.6, PI], [8.2, PI], [10, TURN]], one: then(hold(3.8, 5.6, .4, .5), hold(8.2, 10, .4, .5)) }),
  },
  'spines-up': {
    of: ['raccoon-butterflyfish'], label: 'Standing up its spines',
    act: act(7.8, { water: .3, response: 6, together: .25 }, { speed: hold0(0, 6, 0, .5), pitch: [[.4, 0], [1.2, .85], [5, .85], [6.4, 0]], still: hold(.4, 5.4, .8, .4), course: [[1.8, 0], [2.6, .7], [3.4, .7], [4.4, -.4], [5.2, -.4], [6.6, 0]], wag: beatsAt([4.7], .1, .4, 1), fins: hold(.6, 5.4, .5, .5) }),
  },
  'on-the-spot-spin': {
    of: ['yellow-boxfish'], label: 'Spinning on the spot',
    act: act(8.6, { water: .2, response: 5 }, { speed: hold0(0, 7.8, 0, .7), course: [[.8, 0], [4, TURN], [5.2, TURN], [7.8, 2 * TURN]], wag: [[.7, 0], [1.2, -.9], [3.6, -.9], [4.2, 0], [5.2, 0], [5.7, -.9], [7.3, -.9], [8, 0]], one: [[.7, 0], [1.2, .5], [3.6, .5], [4.2, 0], [5.2, 0], [5.7, .5], [7.3, .5], [8, 0]], rise: [[4, 0], [4.4, .12], [4.8, 0]] }),
  },
  'trigger-lock': {
    of: ['clown-triggerfish'], label: 'Locking its trigger',
    act: act(9, { water: .4, response: 7 }, {
      speed: [[0, 1], [.2, 3.6], [.7, 3.2], [1.2, 0], [7, 0], [9, 1]], rise: [[0, 0], [1, -.8], [6.4, -.8], [8.8, 0]], tip: [[0, 0], [.6, .7], [1.2, .35], [6.2, .35], [7.4, 0]], sail: [[0, 0], [.9, 0], [1.05, 1], [5.2, 1], [5.5, .82], [6, .82], [6.5, 0]], still: hold(1, 6.4, 1, .3), curl: [[2.2, 0], [2.36, .4], [2.8, 0], [3.8, 0], [3.96, -.4], [4.4, 0]],
      ahead: [[2.2, 0], [2.36, .06], [2.8, 0], [3.8, 0], [3.96, .06], [4.4, 0], [6.4, 0], [8, -.5], [8.8, -.55]], kick: hold(0, 1, 1.2, .2),
    }),
  },
  'urchin-blow': {
    of: ['queen-triggerfish'], label: 'Blowing over an urchin',
    act: act(9.4, { water: .4, response: 5, sand: cues([2.2, 3.1, 4, 6.2], .8, .55) }, {
      down: hold(0, 9, .75, 1.6, 1.6), pitch: [[.2, 0], [1.6, 1.12], [6.6, 1.12], [8, 0]], speed: hold0(0, 7.6, 0, 1), sail: hold(.6, 7, .8, .5), ahead: then([[2, 0]], [2.1, 3, 3.9, 6.1].flatMap((t) => [[t, 0], [t + .14, -.12], [t + .6, 0]] as const)), course: [[4.8, 0], [5.8, 1.3], [7, 1.3], [8.8, 0]], nod: beatsAt([6.7], .14, .4, .3),
    }),
  },
  'lying-down': {
    of: ['picasso-triggerfish'], label: 'Lying down to sleep',
    act: act(9.8, { water: .3, response: 4, sand: cues([2.8], .35, 0) }, { down: hold(0, 9.2, .95, 2.2, 1.6), speed: hold0(0, 8, 0, 1.2), roll: [[1.6, 0], [2.8, 1.45], [7, 1.45], [7.6, 0]], still: hold(1.2, 7.4, 1, .8, .4), flash: hold(2.4, 7, .16, .8), vivid: hold(2.4, 7, -.3, .8), shiver: hold(6.6, 7.3, .9, .12), sail: beatsAt([6.7], .2, 1, 1) }),
  },
  'nest-charge': {
    of: ['titan-triggerfish'], label: 'Charging off its nest',
    act: act(12.4, { water: .5, response: 7, sand: cues([10.6], .8, .5) }, {
      sail: hold(.1, 11.6, 1, .2, .6), roll: [[.2, 0], [.8, .68], [1.9, .68], [2.3, 0], [4.4, 0], [5.4, -.2], [8.4, -.2], [9.2, 0]], speed: [[0, 1], [.5, 0], [2, 0], [2.4, 8], [3.1, 7], [3.4, 0], [4, 0], [5, round(.16, .8, 5)], [8.6, round(.16, .8, 5)], [9.6, 0], [11.4, 0], [12.4, 1]], kick: hold(2, 3.2, 1.4, .2),
      head: hold(.4, 2, .4, .4), course: [[3.8, 0], [9.4, TURN]], pitch: [[9.2, 0], [10.2, .95], [11, .95], [12, 0]], ahead: [[10.4, 0], [10.54, -.08], [11, 0]], shiver: beatsAt([3.35], .08, .3, .6),
    }),
  },
  'puff-up': {
    of: ['porcupinefish'], label: 'Puffing up',
    act: act(12, { water: .4, response: 6 }, {
      // (mouthful by mouthful: ten gulps)
      puff: then(times(.5, 10, .33).flatMap((t, i) => [[t, i / 10], [t + .2, (i + 1) / 10]] as const), [[8, 1], [11, 0]]), speed: hold0(0, 10.6, .08, .3), still: hold(.2, 10.4, .55, .6), roll: swing(4, 8.4, 2.1, .2), tip: swing(4.4, 8.2, 1.9, .16), nod: beatsAt(times(.5, 10, .33), .1, .2, -.12), course: [[4, 0], [6.6, .7], [10.4, 0]], rise: [[1, 0], [4, .25], [8, .2], [11.4, 0]],
    }),
  },
  'round-puff': {
    of: ['star-puffer'], label: 'Swelling into a ball',
    act: act(11.4, { water: .4, response: 6 }, {
      puff: then(times(.5, 6, .46).flatMap((t, i) => [[t, i / 6], [t + .34, (i + 1) / 6]] as const), [[7, 1], [10.2, 0]]), speed: hold0(0, 10, .06, .3), still: hold(.2, 9.8, .5, .6), flash: hold(1, 9.4, .2, 1.6), rise: [[1, 0], [3.4, .3], [7, .24], [10.8, 0]], roll: swing(3.8, 7.4, 2.3, .18),
    }),
  },
  'belly-nap': {
    of: ['star-puffer'], label: 'Settling on its belly',
    act: act(10, { water: .25, response: 3, sand: cues([2.5, 3], .5, 0, .6) }, { down: hold(0, 9.4, 1, 2.2, 1.5), speed: hold0(0, 8.6, 0, 1.4), roll: swing(2.3, 3.5, .6, .14), curl: hold(3, 7.8, .85, .9), wag: hold(3, 7.8, .7, .9), still: hold(1.6, 8, 1, .8), flash: hold(3, 8, -.16, 1) }),
  },
  'coral-bite': {
    of: ['stoplight-parrotfish'], label: 'Biting coral, trailing sand',
    act: act(8.8, { water: .3, response: 5, sand: [...cues([1.5, 2.2, 2.9], .5, .5), ...cues(times(4.6, 5, .3), .5, -.5)] }, {
      down: hold(0, 4.4, .7, 1, 1.6), pitch: [[0, 0], [1, .95], [3.2, .95], [4.2, 0]], speed: [[0, 1], [.7, 0], [3.2, 0], [4.2, 2.2], [6, 1.6], [8.8, 1]], ahead: then([[1.2, 0]], times(1.35, 3, .7).flatMap((t, i) => [[t, i ? .04 : 0], [t + .14, .22], [t + .42, .04]] as const), [[8, .04]]), nod: beatsAt(times(1.35, 3, .7), .14, .28, .22),
    }),
  },
  'holding-station': {
    of: ['oriental-sweetlips'], label: 'Holding still in the current',
    act: act(10.2, { water: .3 }, { speed: hold0(0, 8.8, .02, 1.5), still: hold(.6, 8.4, .55, .9), spread: hold(1.2, 8, .6, .7), ahead: [[1.8, 0], [3, -.22], [4.2, 0], [5.4, -.22], [6.6, 0]], wag: then(swing(3.1, 4.3, .5, .4), swing(5.5, 6.7, .5, .4)), roll: swing(1.6, 7.6, 3, .1), rise: hold(6.4, 10, -.35, 1.6) }),
  },
  'u-swim': {
    of: ['sea-goldie'], label: 'Showing off in U-swims',
    act: act(8.4, { water: .7, response: 8 }, {
      rise: [[.5, 0], [1.6, -1.9], [2.8, .1], [3.6, .1], [4.7, -1.9], [5.9, .1], [7.6, 0]], pitch: [[.4, 0], [.8, 1.15], [1.4, .9], [1.8, -.9], [2.5, -1.1], [3, 0], [3.5, 0], [3.9, 1.15], [4.5, .9], [4.9, -.9], [5.6, -1.1], [6.2, 0]], speed: [[0, 1], [.4, .3], [.9, 2.6], [2.6, 2.6], [3.1, .3], [3.5, .3], [4, 2.6], [5.6, 2.6], [6.3, .2], [7.4, .4], [8.4, 1]],
      kick: hold(.5, 6, 1, .3), vivid: hold(.2, 8, .5, .5), shiver: then(hold(2.8, 3.5, .6, .1), hold(6, 7, .6, .1)), spread: beatsAt([1.4, 4.5], .15, .5, .8),
    }),
  },
  'cleaner-dance': {
    of: ['bluestreak-cleaner-wrasse'], label: 'Dancing for customers',
    act: act(8.8, { water: .2, response: 6 }, {
      tip: then(swing(.4, 4.6, .5, .42), swing(6.8, 8, .5, .38)), nod: then(swing(.4, 4.6, .5, -.3), swing(6.8, 8, .5, -.28)), speed: [[0, 1], [.4, .3], [4.6, .3], [5, 3.2], [5.4, 3], [5.8, 0], [6.8, 0], [7.8, .5], [8.8, 1]], still: hold(.2, 4.8, .8, .3), fins: swing(5.8, 6.8, .3, .7), kick: hold(4.6, 5.5, 1, .2),
    }),
  },
  'sea-whip': {
    of: ['trumpetfish'], label: 'Posing as a sea whip',
    act: act(9.6, { water: .5, response: 5 }, { pitch: [[0, 0], [1.8, 1.42], [3, 1.54], [4.4, 1.3], [5.8, 1.54], [7, 1.42], [7.5, .1], [8.4, 0]], roll: swing(2, 7, 2.5, .12), still: hold(.4, 7.2, 1, .9, .3), speed: [[0, 1], [1.2, 0], [7, 0], [7.4, 5], [8.2, 2], [9.6, 1]], kick: hold(6.9, 8, 1.4, .15) }),
  },
  'perch-hop': {
    of: ['longnose-hawkfish'], label: 'Hopping between perches',
    act: act(8.4, { water: .3, response: 8 }, {
      down: hold(0, 7.8, 1, 1, .8), speed: hold0(0, 7.6, 0, .7), still: hold(.2, 7.6, 1, .5), rise: then(beatsAt([2.1], .3, .34, 1), [[2.85, .12], [3, 0]], beatsAt([5.4], .3, .34, 1)), ahead: [[2.1, 0], [2.7, 1.3], [5.4, 1.3], [6, 2.4], [8.2, 2.4]], tip: then(hold(.6, 2.1, -.16, .4), [[2.12, 0], [2.3, -.5], [2.7, .3], [3, -.16], [5.3, -.16], [5.5, -.5], [6, .3], [6.4, -.16], [7.6, 0]]),
      head: then(hold(1, 1.9, .5, .3), hold(3.4, 4.6, -.5, .3)), spread: hold(.6, 7.4, .5, .5), fins: then(hold(.8, 2.1, -.8, .3), hold(2.6, 5.4, -.8, .3), hold(5.9, 7.6, -.8, .3)), wag: beatsAt([2.05, 5.35], .1, .3, .9), course: [[4.2, 0], [4.7, .5], [7, 0]],
    }),
  },
  'flash-turn': {
    of: ['pygmy-sweeper', 'reef-fish'], label: 'Flash-turning together',
    act: act(6.4, { water: .2, response: 9, together: .05 }, { speed: [[0, 1], [.4, .4], [.9, .2], [1.1, 4.5], [1.7, 4], [2.4, .6], [3.4, .4], [3.6, 4.5], [4.2, 4], [5, .8], [6.4, 1]], course: [[1, 0], [1.55, 2.2], [3.5, 2.2], [4.1, 0]], roll: then(hold(1, 1.9, -.55, .2), hold(3.5, 4.4, .55, .2)), flash: then(hold(1.1, 2.1, .6, .15, .5), hold(3.6, 4.6, .6, .15, .5)), kick: then(hold(1, 1.9, 1, .1), hold(3.5, 4.4, 1, .1)) }),
  },
  'sand-shuffle': {
    of: ['stonefish'], label: 'Shuffling into the sand',
    act: act(10, { water: .2, response: 4, sand: [...cues([1.3, 2.3, 3.3, 4.3], .6, 0, .9), ...cues([1.8, 2.8, 3.8], .6, 0, -.9), ...cues([8], .7, .4)] }, { down: hold(0, 9.6, 1, .8, .7), speed: hold0(0, 9.4, 0, .6), still: hold(.2, 9.4, 1, .5), one: swing(1, 4.9, 1, 1), roll: swing(1.05, 4.95, 1, .15), flash: hold(3, 9.2, .14, 1.4), vivid: hold(3, 9.2, -.3, 1.4), tip: beatsAt([7.9], .08, .5, -.45), ahead: [[7.9, 0], [7.99, .14], [8.6, 0]] }),
  },
  'leaf-rock': {
    of: ['leaf-scorpionfish'], label: 'Rocking like a leaf',
    act: act(9.4, { water: .2 }, { down: hold(0, 9, 1, .8, .7), speed: hold0(0, 8.8, 0, .6), still: hold(.2, 8.8, 1, .5), roll: swing(.6, 8, 1.8, .34), fins: hold(.4, 8.4, -.5, .5), ahead: [[5.8, 0], [6.3, .16], [6.9, .16], [7.4, .32], [9, .32]] }),
  },
  'walk-and-lure': {
    of: ['giant-frogfish'], label: 'Walking, then luring',
    act: act(10, { water: .2, response: 4 }, { down: hold(0, 9.6, 1, .8, .7), speed: hold0(0, 9.4, 0, .6), still: hold(.2, 9.4, 1, .5), one: swing(.6, 3.7, 1.2, 1), roll: swing(.6, 3.7, 1.2, .13), ahead: [[.6, 0], [1.1, .14], [1.3, .14], [1.8, .28], [2, .28], [2.5, .42], [2.7, .42], [3.3, .55], [9.6, .55]], tip: hold(3.6, 9, -.2, .6), head: then(swing(4.6, 5.6, .24, .16), swing(6.2, 7.2, .24, .16), swing(7.8, 8.6, .24, .16)), nod: then(hold(4.5, 5.8, -.14, .2), hold(6.1, 7.4, -.14, .2), hold(7.7, 8.8, -.14, .2)) }),
  },
  'scoot-settle': {
    of: ['crocodilefish'], label: 'Scooting off and settling',
    act: act(7.8, { water: .2, response: 6, sand: cues([1.65, 3.7, 4.4], .7, 0) }, { down: hold(0, 7.4, 1, .8, .7), speed: hold0(0, 7.2, 0, .6), still: then(hold(.2, 1.7, 1, .5, .2), hold(3.4, 7, 1, .3, .6)), ahead: [[1.6, 0], [2.7, 1.6], [3.6, 1.9], [7.6, 1.9]], rise: [[1.55, 0], [1.9, .14], [2.9, .12], [3.6, 0]], spread: hold(2.2, 4, .8, .4), fins: hold(2.2, 4, .3, .4), kick: hold(1.5, 2.8, 2, .15), wag: swing(3.9, 5.6, .5, .6), curl: swing(3.95, 5.65, .5, -.2) }),
  },
  'open-wings': {
    of: ['flying-gurnard'], label: 'Opening its wings',
    act: act(9.2, { water: .25, response: 4, sand: cues([.9, 1.5, 7.8], .3, .2) }, { down: hold(0, 9, 1, .8, .7), spread: [[0, 0], [.6, -1], [1.9, -1], [2.5, .7], [6.8, .7], [7.5, -.8], [8.4, -.8], [9.1, 0]], fins: hold(1.9, 7.2, .5, .5), rise: hold(1.9, 7.6, .14, .7), speed: [[0, 1], [.7, 1.2], [1.8, .3], [2.6, 3.6], [6.4, 3.4], [7.4, 1], [9.2, 1]], roll: swing(2.8, 6.8, 2.6, .18), one: swing(.4, 1.8, .7, .25), vivid: hold(2, 7.4, .5, .4), still: hold(2, 7, .6, .5) }),
  },
  'nest-rush': {
    of: ['lingcod'], label: 'Rushing off its nest',
    act: act(10.4, { water: .4, response: 8, sand: cues([1.7, 9], .5, -.2) }, { down: then(hold(0, 1.8, 1, 1, .4), hold(6.6, 10.2, 1, 1.8, .7)), tip: then(hold(.4, 1.7, -.24, .5, .2), hold(8.4, 10, -.24, .5)), speed: [[0, 1], [.8, 0], [1.6, 0], [1.9, 9], [2.5, 8], [2.9, .3], [3.4, .3], [4.2, round(.12, .55, 5)], [7.8, round(.12, .55, 5)], [8.8, 0], [9.8, 0], [10.4, 1]], kick: hold(1.5, 2.6, 1.6, .15), spread: then(hold(.4, 1.6, .5, .4), hold(2.5, 3.8, 1, .2)), course: [[3.2, 0], [8.4, TURN]], curl: hold(3.2, 8.2, .6, .7) }),
  },
  'dusk-rise': {
    of: ['mandarinfish'], label: 'Rising at dusk',
    act: act(9.6, { water: .7, response: 6 }, { speed: hold0(0, 7, .05, .8, .3), tip: [[.8, 0], [1.8, -.5], [6.4, -.5], [6.8, 1], [7.6, .8], [8.4, 0]], rise: [[1, 0], [5.6, 3.2], [6.6, 3.2], [7.8, 0]], shiver: hold(1.6, 6.8, .4, .8, .1), vivid: hold(.4, 7.6, .55, .8), fins: swing(1, 6.6, .42, .5), roll: hold(1.4, 6.6, .4, 1, .2), kick: hold(6.6, 8, 1.6, .15) }),
  },
  'burrow-drop': {
    of: ['yellowhead-jawfish'], label: 'Dropping tail first to its burrow',
    act: act(10.4, { water: .4, response: 7, sand: cues([4.4], .6, -.3) }, { pitch: [[0, 0], [1, -1.15], [8.4, -1.15], [9.8, 0]], speed: hold0(0, 9.4, 0, .6), rise: [[.4, 0], [1.4, .7], [2, .6], [2.6, .74], [3.3, .64], [3.7, .7], [4.3, 0], [6.4, 0], [8, .6], [10, 0]], down: hold(3.7, 9.6, 1, .6, 2.4), wag: swing(1, 3.6, 1, .35), shiver: beatsAt([3.55], .06, .3, .5), head: swing(4.9, 6.7, 1.2, .6), still: hold(3.6, 6.8, .9, .1, .5) }),
  },
  'leaf-drift': {
    of: ['circular-batfish'], label: 'Drifting like a dead leaf',
    act: act(9.6, { water: .4, together: .3, response: 4 }, { speed: hold0(0, 8, .02, .9), roll: [[.4, 0], [1.8, 1.4], [2.7, 1.1], [3.7, 1.6], [4.7, 1.1], [5.7, 1.6], [6.6, 1.3], [7.8, 0]], tip: swing(1.8, 6.8, 2, .2), rise: [[1.4, 0], [6.8, -.75], [9.4, 0]], still: hold(.6, 7.2, 1, .8), flash: hold(1, 7.2, -.16, 1), vivid: hold(1, 7.2, -.4, 1) }),
  },
  'greeting-dance': {
    of: ['common-seahorse'], label: 'Dawn greeting dance',
    act: act(11, {}, { roll: swing(.2, 2.2, 2, .14), vivid: hold(.8, 10, .6, 1), flash: hold(.8, 10, .14, 1), course: [[2.2, 0], [6.6, TURN]], nod: beatsAt([6.8, 7.7], .35, .45, .4), head: swing(1, 9, 2.6, .2), kick: hold(1.8, 9, 1, .6) }),
  },
} satisfies Record<string, SpeciesMove>;
export type SpeciesMoveId = keyof typeof SPECIES_MOVES;
export const SPECIES_MOVE_IDS = Object.keys(SPECIES_MOVES) as SpeciesMoveId[];

/** The moves each species makes that are its own. */
export const MOVES_OF: Partial<Record<MarineModel, readonly SpeciesMoveId[]>> = {};
for (const id of SPECIES_MOVE_IDS) for (const model of SPECIES_MOVES[id].of as readonly MarineModel[]) (MOVES_OF as Record<string, SpeciesMoveId[]>)[model] = [...(MOVES_OF[model] ?? []), id];

/** Its pace, 1, down to `value` over `ease` s from `from`, held, and back up over `out` s by `to`. */
function hold0(from: number, to: number, value: number, ease = .8, out = ease) { return [[from, 1], [from + ease, value], [to - out, value], [to, 1]] as [number, number][]; }
/** Its pace, 1, up to `value` from `from` to `to`. */
function hold1(from: number, to: number, value: number, ease = .8) { return hold0(from, to, value, ease); }
