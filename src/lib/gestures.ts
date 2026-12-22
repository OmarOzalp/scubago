/**
 * What an animal's body can do besides swim: the gestures its special moves (special-moves.ts) are made of, laid over its stroke by its rig
 * (marine-rigs.ts). Each is 0 at rest and eased, so none ever snaps a bone. Dependency-free, as the rigs are.
 */
export type Gesture = {
  /** Its stroke stilled, 0 to 1: every bone eased toward its place at rest, before the rest of the gesture. */
  still: number;
  /** The whole body curled sideways into a C, -1 (to its right) to 1 (its left): nose and tail toward the same side. */
  curl: number;
  /** Its back hollowed, -1 to 1: snout and tail up for negative; for positive the snout lifted and the rear sagging (a shark's threat). */
  hunch: number;
  /** Both pectoral fins (flippers, wings, a ray's edge; a cephalopod's upper arms) raised, up to 1, or dropped, down to -1. */
  fins: number;
  /** The pectorals swung out from the flanks and forward, 0 to 1 (a cephalopod's arms parted). */
  spread: number;
  /** One fin alone raised, -1 to 1: the left for positive values, the right for negative. */
  one: number;
  /** The head turned aside (rad, positive to its left) and tipped (rad, positive down). */
  head: number; nod: number;
  /** The tail swung aside, -1 to 1 (positive to its left): a lure waved, a slap sideways. */
  wag: number;
  /** A fine, quick tremble through the whole body, 0 to 1. */
  shiver: number;
  /** Swallowing water, 0 to 1: a puffer blown up (SharkRig.puff). */
  puff: number;
  /** The mouth, 0 to 1, for a body that can open it (the eels). */
  gape: number;
};
export const GESTURES = ['still', 'curl', 'hunch', 'fins', 'spread', 'one', 'head', 'nod', 'wag', 'shiver', 'puff', 'gape'] as const satisfies readonly (keyof Gesture)[];
export const noGesture = (): Gesture => ({ still: 0, curl: 0, hunch: 0, fins: 0, spread: 0, one: 0, head: 0, nod: 0, wag: 0, shiver: 0, puff: 0, gape: 0 });
/** How fast a gesture follows what asks for it (1/s), and how fast a shiver trembles (Hz: slow enough for a picture drawn 30 times a second). */
export const GESTURE_EASE = 16, SHIVER_RATE = 6.5;

type Add = (bone: string, x: number, y: number, z: number) => void;
type Kind = 'shark' | 'manta' | 'stingray' | 'sunfish' | 'turtle' | 'cetacean' | 'octopus' | 'cuttlefish' | 'moray' | 'pinniped' | 'jelly';
/** A backbone's share of a curl (rad at 1), joint by joint from the front, and of a hunch. */
const SPINE = ['Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail'], CURL = [.22, .28, .32, .32, .28], HUNCH = [0, .1, .15, .18, .15], SHIVER = [.03, .04, .05, .06, .07];

/** Lay a gesture over a rig's stroke: turns added (rad) to its bones' own, `shake` the phase of its shivers. */
export function addGesture(kind: Kind, g: Gesture, shake: number, add: Add, arms: readonly { name: string; angle: number }[]) {
  const { curl, hunch, fins, spread, one, head, nod, wag, shiver } = g, left = Math.max(0, one), right = Math.max(0, -one);
  if (kind === 'shark' || kind === 'cetacean' || kind === 'pinniped') {
    // (behind a joint the body runs back along -Z: a negative yaw swings it to the left, a negative pitch lowers it)
    for (let i = 0; i < 5; i++) add(SPINE[i], -HUNCH[i] * hunch, -CURL[i] * curl - (i > 2 ? .45 * wag : 0) + SHIVER[i] * shiver * Math.sin(shake - .5 * i), 0);
    add('Head', nod - .25 * hunch, head + .3 * curl, 0);
    if (shiver) add('Root', 0, .035 * shiver * Math.sin(shake + .8), .05 * shiver * Math.sin(shake));
    const [l, r] = kind === 'pinniped' ? ['ForeL1', 'ForeR1'] : ['PectoralL', 'PectoralR'];
    add(l, 0, -.9 * spread - .5 * left, .85 * fins + 1.15 * left);
    add(r, 0, .9 * spread + .5 * right, -.85 * fins - 1.15 * right);
    if (kind === 'pinniped') { add('ForeL2', 0, 0, .35 * fins); add('ForeR2', 0, 0, -.35 * fins); add('HindL', 0, -.5 * wag, 0); add('HindR', 0, -.5 * wag, 0); }
  } else if (kind === 'turtle') {
    add('Head', nod - .2 * hunch, head, 0);
    add('FrontL1', 0, -.7 * spread - .6 * left, .8 * fins + .7 * left); add('FrontL2', 0, -.5 * left, .3 * fins);
    add('FrontR1', 0, .7 * spread + .6 * right, -.8 * fins - .7 * right); add('FrontR2', 0, .5 * right, -.3 * fins);
    add('RearL', 0, -.4 * wag, 0); add('RearR', 0, -.4 * wag, 0); add('Tail', 0, -.4 * wag, 0);
  } else if (kind === 'manta') {
    for (let i = 1; i <= 5; i++) { const more = .1 + .035 * i; add(`WingL${i}`, 0, 0, more * fins + 1.3 * more * left); add(`WingR${i}`, 0, 0, -more * fins - 1.3 * more * right); }
    add('Head', nod, head, 0);
    for (let i = 1; i <= 3; i++) add(`Tail${i}`, .12 * hunch, -.3 * curl - .4 * wag, 0);
    if (shiver) add('Root', 0, 0, .05 * shiver * Math.sin(shake));
  } else if (kind === 'stingray') {
    for (let i = 1; i <= 6; i++) { add(`RimL${i}`, 0, 0, .45 * fins + .7 * left + .16 * shiver * Math.sin(shake - i)); add(`RimR${i}`, 0, 0, -.45 * fins - .7 * right - .16 * shiver * Math.sin(shake - i)); }
    add('Head', nod, head, 0);
    // (its tail arched right over its back, the tip pointing forward: a stingray's threat)
    for (let i = 1; i <= 3; i++) add(`Tail${i}`, .92 * hunch, -.3 * curl - .4 * wag, 0);
  } else if (kind === 'sunfish') {
    add('PectoralL', 0, -.6 * spread, .7 * fins); add('PectoralR', 0, .6 * spread, -.7 * fins);
    for (let i = 1; i <= 3; i++) add(`Clavus${i}`, 0, -.3 * wag - .2 * curl, 0);
    if (shiver) add('Root', 0, 0, .05 * shiver * Math.sin(shake));
  } else if (kind === 'moray') {
    for (let i = 1; i <= 8; i++) add(`Body${i}`, -.05 * hunch * (i < 5 ? 1 : 0), -.2 * curl - (i > 5 ? .3 * wag : 0) + .04 * shiver * Math.sin(shake - .5 * i), 0);
    add('Head', nod - .3 * hunch, head + .2 * curl, 0); add('Jaw', .5 * g.gape, 0, 0);
  } else if (kind === 'cuttlefish') {
    // (raising an arm tips it up: a negative pitch; the upper pair most)
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      const lone = side === 'L' ? left : right;
      add(`Arm${side}U1`, -1.05 * fins - lone, s * .45 * spread, 0); add(`Arm${side}U2`, -.35 * fins, s * .2 * spread, 0);
      add(`Arm${side}D1`, -.35 * fins + .3 * spread, s * .7 * spread, 0); add(`Arm${side}D2`, 0, s * .3 * spread, 0);
    }
    add('Head', nod, head + .06 * shiver * Math.sin(shake), 0);
  } else if (kind === 'jelly') {
    // (a nautilus's hood shut, its tentacles drawn in: each arm swung in toward the middle, tip most)
    for (const { name, angle } of arms) { const c = Math.cos(angle), s = Math.sin(angle); add(`Arm${name}A`, .4 * hunch * c, 0, -.4 * hunch * s); add(`Arm${name}B`, .7 * hunch * c, 0, -.7 * hunch * s); }
  } else if (kind === 'octopus') {
    for (const { name, angle } of arms) {
      const side = angle > 0 ? 1 : -1, front = .5 + .5 * Math.cos(angle), lift = (-.62 * fins * (.7 + .3 * front) - .9 * (side > 0 ? left : right) * front ** 2), c = Math.cos(angle), s = Math.sin(angle);
      // Raised at the root, the tips hanging: a parachute; parted, each arm swings away from the one before it.
      add(`Arm${name}_1`, lift * c, .22 * side * spread * Math.sin(2 * angle) + .25 * curl, -lift * s);
      add(`Arm${name}_2`, -.45 * lift * c, .2 * curl, .45 * lift * s); add(`Arm${name}_3`, -.5 * lift * c, .2 * curl, .5 * lift * s);
    }
    add('Mantle', nod - .3 * hunch, head, 0);
  }
}
