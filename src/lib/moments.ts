import type { MarineModel } from './swimming';

/**
 * Showpieces (docs/marine-navigation.md, "Moments"): now and then one animal on an island does something you can read at a glance, one
 * at a time, so the island stops reading as a conveyor belt and rewards watching. The director that plays them lives in marine-motion.ts
 * (`direct`); this is what it plays.
 * - `patrol`: a reef shark, a tiger shark, a great white, a hammerhead or a barracuda swings in to the inside of its range and runs tight
 *   along the reef wall for a while, a little below its cruise.
 * - `circle`: a manta (or the whale shark) slows and wheels one flat circle, feeding, then swims on the way it was going. No pitch loop:
 *   its body stays level in the water, so the bottom and the surface are as they always are for it.
 * - `turnabout`: a lone animal swings round in a smooth half turn and goes round the island the other way (motion-core's turnAbout), for
 *   a lap at least before it may do so again.
 */
export type MomentKind = 'patrol' | 'circle' | 'turnabout';

/**
 * When moments come, on the simulation's own clock (the same at any frame rate and cadence), chosen with `variation`:
 * - the first is due `first` seconds after the island's motion starts (a range: where in it, by the scene's seed), and each next one `gap`
 *   seconds after the last began (a range, by how many have played);
 * - once one is due, the director looks for an animal to play it every `look` seconds until one fits (each is room-checked, so one can
 *   come a little later than due; docs/marine-navigation.md): for the first `patience` seconds past due (a range, by variation, a new
 *   one each time: a kind that seldom has room must not leave the island playing another at the same beat every time), and no later
 *   than `until` seconds after the last one began, only for the kind played least so far that an animal on the island plays (a patrol
 *   or a circle has room less often than a turnabout, so without it the island would play little else), then for any;
 * - an animal plays one only while it is in sight now and stays so (its dive's opacity `opacity` or more, looked at every `every` seconds
 *   through the moment; a patrol, which pulls it in to the reef wall, only up in the water: no deeper than `sunk` of a dive), and
 *   inside its clear view (`inside` of it, CLEAR_VIEW: 1 at its edge, where the card's haze is all but clear; the biggest bodies' lanes run
 *   along it); the one that played one longest ago first (of those, the biggest), and no kind twice in a row while another could play
 *   (MOMENT_ORDERS).
 */
export const MOMENTS = { first: [10, 20] as const, gap: [25, 35] as const, look: .5, patience: [5, 12] as const, until: 40, opacity: .85, sunk: .05, every: 2, inside: 1 };

/**
 * A patrol: for `seconds` (a range, by variation) its lane is pinned to its line, `off` units outside the nearest its lane may be to the
 * shore (the inside of its range, where its water lets it: the reef wall; any nearer, its look ahead round the coast's bends holds it off
 * the line), easing in and out over `ease` seconds either side, at `pace` of its cruise, with none of its usual meander (Movement.weave):
 * a slower, straight, purposeful run along the wall. It holds that line `hold` times more firmly than it keeps its lane as usual (its pull
 * toward it, marine-motion.ts's `radial`, which may turn it in toward the shore `swing` more: it swings in to the wall, rather than
 * drifting in), keeping the inside of anyone passing it and leaving them all the room-making (its heft, `heft` times more). It plays only
 * where it swims `inward` units or more outside its line now (a patrol along where it swims anyway reads as nothing), and where its body
 * fits the water along its line for the whole run (`looks` points along it, each `fits` units inside its water).
 */
export const PATROL = { seconds: [15, 20] as const, pace: .8, off: .05, hold: 2, swing: .5, heft: 50, ease: 2, inward: .1, looks: 6, fits: .08 };
/** Who patrols: the reef sharks, the tiger shark, the great white, the hammerhead and the barracuda (a hunter of the tuna school aside: its charge is its own moment). */
export const PATROLLERS: readonly MarineModel[] = [
  'grey-reef-shark', 'blacktip-reef-shark', 'whitetip-reef-shark', 'galapagos-shark', 'lemon-shark', 'bull-shark', 'shark',
  'tiger-shark', 'great-white-shark', 'scalloped-hammerhead', 'great-barracuda',
];

/**
 * A feeding circle: it slows to `pace` of its cruise and turns one full circle (its turn rate a full turn in `seconds`, eased in and out over
 * about a second each way: the whole circle a second or two longer), to the side with the open water. Its radius is its pace over its turn
 * rate. It plays only where the circle, and the body round it (its footprint's reach), keeps to its water, its clearance from the island and
 * its clear view at `looks` points round it, and nobody else will come within that of it while it turns. The whale shark, long and
 * reluctant to turn, takes its circle more slowly than the mantas do.
 */
export const CIRCLES: Partial<Record<MarineModel, { seconds: number; pace: number }>> = {
  'reef-manta': { seconds: 8, pace: .4 },
  'oceanic-manta': { seconds: 8.5, pace: .4 },
  'whale-shark': { seconds: 14, pace: .45 },
};
/**
 * How quickly (1/s) a circle's turn eases in, and how sharply it eases out as the last of the circle comes round; how many points round it
 * are looked at, how far inside its water each must be (units), how far past its clear view's edge the far side of the circle may
 * swing (CLEAR_VIEW: the biggest bodies' lanes run along its edge, so a circle on the open side bulges a little past it, for a few
 * seconds), and in how many steps over the circle's time where the others will be is looked at (`ahead`: now, and each step on).
 */
export const CIRCLE = { ease: 2.4, out: 1.6, looks: 12, room: .05, over: .05, ahead: 4 };

/**
 * A turnabout: only for a lone animal (a group's followers keep their places by their leader's way round) with a body `least` units
 * long or more from its middle (Movement.halfLength: a small reef fish's half turn reads as nothing on the card), and only once it has gone a
 * full `laps` round the island since it last turned about (it swims at least a lap the other way first). Its half turn is a tight one, at
 * `agility` times its own turn rate and `pace` of its speed, so it swings round in view rather than out into the haze (quicker than the
 * species' top turn rate, which marine-motion.test holds the card's turns to: one reason the director is off unless asked for; at its
 * own rate the half turn has room too seldom for moments 25 to 45 s apart). It plays only where
 * nobody else is within `clear` body lengths ahead of it in its new direction (across its path, its width and theirs and `space` units),
 * and that half turn has room on one side (marine-motion.ts, turnaboutSide). It is over once the half turn is and it heads within `onto`
 * rad of its new way round, `most` seconds at the longest. Nor where another group going the new way round is near it round the island
 * (marine-motion.ts's CAROUSEL.apart, as for a newcomer: the other way's stream has room for it), nor unless it goes the busier way
 * round (more bodies going its way than the other, itself among them: the two ways' carousels never grow more uneven than they were).
 */
export const TURNABOUT = { laps: 1, least: .4, agility: 2.5, pace: .75, clear: 2, space: .3, onto: .6, most: 20 };

/** Whether a species plays a kind of moment: a patrol or a circle its own, a turnabout any that swims alone. */
export function playsMoment(model: MarineModel, kind: MomentKind, lone: boolean) {
  return kind === 'patrol' ? PATROLLERS.includes(model) : lone && (kind === 'turnabout' || !!CIRCLES[model]);
}
/** Which moments a species may play: its own (a patrol, a circle), and a turnabout when it swims alone. */
export function momentKinds(model: MarineModel, lone: boolean): MomentKind[] {
  return (['patrol', 'circle', 'turnabout'] as const).filter((kind) => playsMoment(model, kind, lone));
}
/**
 * The orders the director tries the kinds in, one picked by `variation` for each moment (marine-motion.ts, `startMoment`), the last kind
 * played moved to the end: every order of the three.
 */
export const MOMENT_ORDERS: readonly (readonly MomentKind[])[] = [
  ['patrol', 'circle', 'turnabout'], ['patrol', 'turnabout', 'circle'], ['circle', 'patrol', 'turnabout'],
  ['circle', 'turnabout', 'patrol'], ['turnabout', 'patrol', 'circle'], ['turnabout', 'circle', 'patrol'],
];

/** Where in a range a moment's timing falls, by a variation (0..1). */
export const within = (range: readonly [number, number], v: number) => range[0] + (range[1] - range[0]) * v;
