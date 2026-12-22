import { Group, type Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { MacroKind } from '@/lib/macro-life';
import { FAN_LEAN, fanSway, PERCH } from './macro-homes';

/**
 * The reef's small creatures (macro-life.ts) in their homes (macro-homes.ts): each its own model (scripts/art/species, macro-loader.ts), about
 * one unit long, its head toward +z, set down in its home's frame, and moved gently by a few of its bones: a head, a pair of feelers, a
 * shell. Sizes are world units.
 */
export type MacroBody = {
  body: Group;
  /** Moves it for time t (seconds); `response` (0 to 1) is how far into its answer to an encounter it is (encounters.ts). */
  animate: (t: number, response?: number) => void;
};

/**
 * How each stands in its home: how long its model's unit is there, where its middle goes, and how it is turned: `pitch` nose down, then `yaw`
 * about its own height, then the whole leaned back or forward (`lean`, about x). The camera looks down from the +z side.
 */
const STAND: Record<MacroKind, { size: number; at: readonly [number, number, number]; yaw?: number; pitch?: number; lean?: number }> = {
  chromodoris: { size: .2, at: [0, PERCH.chromodoris, 0] },
  pikachu: { size: .16, at: [0, PERCH.pikachu, 0] },
  'wart-slug': { size: .165, at: [0, PERCH['wart-slug'], 0] },
  dancer: { size: .31, at: [0, 0, 0] },
  // Side on to the camera, flat against its fan, on a branch near the top left; its sprig of the fan with it.
  seahorse: { size: .17, at: [-.055, .19, -.092], yaw: -Math.PI / 2, lean: FAN_LEAN },
  // Hanging head down beside the feather star, its side to the camera.
  pipefish: { size: .27, at: [.12, .15, .05], yaw: -Math.PI / 2, pitch: .55, lean: -.85 },
  harlequin: { size: .19, at: [.02, .014, .03], yaw: -.6 },
  mantis: { size: .26, at: [0, 0, 0] },
  lobster: { size: .37, at: [0, 0, .07] },
  'tree-worms': { size: .44, at: [0, .058, 0] },
  clam: { size: .42, at: [0, -.03, 0] },
  'coral-shrimp': { size: .28, at: [0, 0, .07], yaw: .35 },
  // On the side of its sponge that faces the camera.
  'squat-lobster': { size: .17, at: [.01, .1, .088], yaw: -.5, lean: .95 },
};
/** Where a creature stands in its home and how large, for its tap target (loaded or not yet). */
export const standOf = (kind: MacroKind) => STAND[kind];

/** Crawling slowly round a small loop on its perch (radius rx by rz, one lap in `lap` seconds), facing the way it goes. */
function crawl(seat: Object3D, t: number, rx: number, rz: number, lap: number, sense = 1) {
  const a = sense * t * Math.PI * 2 / lap;
  seat.position.x = Math.cos(a) * rx; seat.position.z = Math.sin(a) * rz;
  seat.rotation.y = Math.atan2(-Math.sin(a) * rx * sense, Math.cos(a) * rz * sense);
}
/** A value that looks random but never changes (0 to 1). */
const chance = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = (f: number) => f * f * (3 - 2 * f);

/** One look out of the burrow: seconds in, coming out, out, going in (a cycle). */
const MANTIS_CYCLE = { inside: 6, out: 7, move: 1.2 };
/** Seconds a worm takes to snap back into its tube, stays hidden, and takes to unfurl again. */
const WORM_HIDE = { snap: .25, hidden: 2.5, unfurl: 2 };

/** What moves a creature: the seat it is on (its home's frame: at rest where STAND puts it) and its bones by name. */
type Parts = { seat: Group; bone: (name: string) => Object3D };
type Move = (t: number, response: number) => void;
/** Both of a pair of bones, the left one first. */
const pair = (bone: Parts['bone'], name: string) => [bone(`${name}L`), bone(`${name}R`)] as const;

const MOVES: Record<MacroKind, (parts: Parts) => Move> = {
  chromodoris({ seat, bone }) {
    const head = bone('Head'), gills = bone('Gills'), tail = bone('Tail');
    return (t, response) => {
      crawl(seat, t, .028, .02, 70);
      head.rotation.y = .16 * Math.sin(t * .6); tail.rotation.y = .2 * Math.sin(t * .6 - 1.4);
      gills.rotation.z = .12 * Math.sin(t * 1.7) + .5 * response;
      gills.scale.setScalar(1 + .06 * Math.sin(t * 2.3) - .6 * response);
    };
  },
  pikachu({ seat, bone }) {
    const head = bone('Head'), ears = pair(bone, 'Ear'), horns = bone('Horns'), gills = bone('Gills'), tail = bone('Tail');
    return (t, response) => {
      crawl(seat, t, .02, .016, 80, -1);
      head.rotation.x = .05 * Math.sin(t * .9) - .42 * response; head.rotation.y = .14 * Math.sin(t * .5);
      ears.forEach((ear, i) => { ear.rotation.z = (i ? -1 : 1) * (.1 * Math.sin(t * 1.6 + i) + .3 * response); });
      horns.rotation.x = .06 * Math.sin(t * 1.1); gills.scale.setScalar(1 + .07 * Math.sin(t * 2)); tail.rotation.y = .12 * Math.sin(t * .5 - 1);
    };
  },
  'wart-slug'({ seat, bone }) {
    const head = bone('Head'), horns = bone('Horns');
    return (t, response) => {
      crawl(seat, t, .02, .016, 110);
      head.rotation.y = .1 * Math.sin(t * .45);
      horns.rotation.y = .08 * Math.sin(t * 1.3);
      horns.scale.setScalar(1 - .85 * response);
    };
  },
  dancer({ seat, bone }) {
    const head = bone('Head'), gills = bone('Gills'), hem = [1, 2, 3].flatMap((i) => [bone(`HemL${i}`), bone(`HemR${i}`)]), rest = hem.map((h) => h.position.y);
    return (t, response) => {
      crawl(seat, t, .045, .03, 90);
      head.rotation.y = .1 * Math.sin(t * .5); gills.rotation.z = .08 * Math.sin(t * 1.4); gills.scale.setScalar(1 + .04 * Math.sin(t * 2.1));
      // A wave down each side of its mantle.
      hem.forEach((h, i) => { h.position.y = rest[i] + (.022 + .04 * response) * Math.sin(t * 2.2 - (i >> 1) * 1.6 + (i & 1) * .9); });
    };
  },
  seahorse({ seat, bone }) {
    const body = bone('Body'), head = bone('Head');
    return (t, response) => {
      const [x, z] = fanSway(t);
      seat.rotation.set(x, 0, z);
      body.rotation.x = .05 * Math.sin(t * 1.3) + .24 * response; head.rotation.x = .07 * Math.sin(t * .8 + 1) - .1 * response;
    };
  },
  pipefish({ seat, bone }) {
    const fins = pair(bone, 'Fin'), tail = bone('Tail'), head = bone('Head');
    return (t, response) => {
      seat.position.set(.01 * Math.sin(t * .37), .008 * Math.sin(t * 1.4) + .046 * response, 0);
      seat.rotation.z = .08 * Math.sin(t * .6);
      fins.forEach((fin, i) => { fin.rotation.z = (i ? -1 : 1) * (.16 * Math.sin(t * 1.7) + .3 * response); });
      tail.rotation.y = .14 * Math.sin(t * 1.1); head.rotation.x = .05 * Math.sin(t * .7);
    };
  },
  harlequin({ seat, bone }) {
    const claws = pair(bone, 'Claw'), petals = bone('Petals'), tail = bone('Tail');
    return (t, response) => {
      claws.forEach((claw, i) => { claw.rotation.x = .14 * Math.sin(t * 1.9 + i * 1.3) - .75 * response; });
      petals.rotation.x = .12 * Math.sin(t * 2.7) + .25 * response; tail.rotation.x = .05 * Math.sin(t * 1.2);
      seat.position.y = .002 * Math.sin(t * 2.4);
    };
  },
  mantis({ seat, bone }) {
    const eyes = pair(bone, 'Eye'), feelers = pair(bone, 'Feeler'), clubs = bone('Clubs'), tail = bone('Tail');
    return (t, response) => {
      // Starting partway through a look out, so that it is out when the reef holds still (time 0, with reduced motion).
      const { inside, out, move } = MANTIS_CYCLE, period = inside + out + 2 * move, s = (t + inside + move + 1) % period;
      // How far out (0 in the burrow, 1 all the way out), easing in and out.
      const raw = s < inside ? 0 : s < inside + move ? (s - inside) / move : s < inside + move + out ? 1 : 1 - (s - inside - move - out) / move;
      const e = Math.max(response, ease(raw));
      seat.visible = e > .02;
      seat.position.set(0, -.2 * (1 - e) ** .8, -.04 + .12 * e);
      seat.rotation.set(-1.1 * (1 - e), -.35 + (e > .99 ? .12 * Math.sin(t * .8) : 0) + .28 * response, 0);
      // Each eye looks about on its own.
      eyes.forEach((eye, i) => { eye.rotation.set(.3 * Math.sin(t * (1.1 + .4 * i) + i * 2), 0, .35 * Math.sin(t * (.8 + .5 * i) + i)); });
      feelers.forEach((feeler, i) => { feeler.rotation.y = .18 * Math.sin(t * 1.3 + i * 1.9); });
      clubs.rotation.x = .04 * Math.sin(t * 2.2) - .35 * response; tail.rotation.x = .06 * Math.sin(t * .9);
    };
  },
  lobster({ seat, bone }) {
    const feelers = pair(bone, 'Feeler'), tail = bone('Tail');
    return (t, response) => {
      feelers.forEach((feeler, i) => { feeler.rotation.y = .2 * Math.sin(t * .8 + i * 1.7) + (i ? -1 : 1) * .5 * response; feeler.rotation.x = -.05 + .05 * Math.sin(t * 1.1 + i); });
      seat.position.z = .01 * Math.sin(t * .23); tail.rotation.x = .04 * Math.sin(t * .6);
    };
  },
  'coral-shrimp'({ seat, bone }) {
    const arms = pair(bone, 'Arm'), feelers = pair(bone, 'Feeler'), tail = bone('Tail');
    return (t, response) => {
      arms.forEach((arm, i) => { arm.rotation.set(.05 * Math.sin(t * .9 + i * 2), (i ? -1 : 1) * (.07 * Math.sin(t * .7 + i) - .12 * response), 0); });
      feelers.forEach((feeler, i) => { feeler.rotation.set(.16 * Math.sin(t * 1.2 + i * 2.1) + .3 * response * Math.sin(t * 5 + 1 + i), .2 * Math.sin(t * .8 + i) + (i ? -.35 : .35) * response, 0); });
      seat.position.y = .002 * Math.sin(t * 1.8); tail.rotation.x = .05 * Math.sin(t * 1.1);
    };
  },
  'squat-lobster'({ seat, bone }) {
    const arms = pair(bone, 'Arm');
    return (t, response) => {
      arms.forEach((arm, i) => { arm.rotation.set(.07 * Math.sin(t * 1.1 + i * 1.8) - .5 * response, (i ? -1 : 1) * (.08 * Math.sin(t * .8 + i) + .2 * response), 0); });
      seat.rotation.z = .03 * Math.sin(t * .5);
    };
  },
  'tree-worms'({ bone }) {
    const worms = [1, 2, 3].map((n, i) => {
      const period = 11 + i * 1.7, hide = WORM_HIDE.snap + WORM_HIDE.hidden + WORM_HIDE.unfurl;
      // Ducking in at the end of a cycle, never at its start: at time 0 (the reef held still, with reduced motion) every worm is out.
      return { worm: bone(`Worm${n}`), phase: chance(i, 7) * (period - hide - .5), period, from: period - hide };
    });
    return (t, response) => {
      for (const [i, w] of worms.entries()) {
        const cycle = Math.floor((t + w.phase) / w.period), s = (t + w.phase) % w.period;
        // Some of its cycles, a worm ducks into its tube for a moment.
        let out = 1;
        if (chance(i, cycle) > .6 && s >= w.from) {
          const { snap, hidden, unfurl } = WORM_HIDE, r = s - w.from;
          out = r < snap ? 1 - r / snap : r < snap + hidden ? 0 : r < snap + hidden + unfurl ? (r - snap - hidden) / unfurl : 1;
        }
        const e = (1 - response) * ease(out);
        w.worm.scale.set(.25 + .75 * e, .05 + .95 * e, .25 + .75 * e);
        w.worm.rotation.set(.04 * Math.sin(t * .9 + i), 0, .05 * Math.sin(t * .7 + i * 2));
      }
    };
  },
  clam({ bone }) {
    const [left, right] = pair(bone, 'Valve'), mantle = bone('Mantle');
    return (t, response) => {
      // A half-close every 30 s or so, held a moment.
      const s = t % 29, close = s < 1.2 ? s / 1.2 : s < 3.2 ? 1 : s < 5.5 ? 1 - (s - 3.2) / 2.3 : 0, e = Math.max(response, ease(Math.min(1, Math.max(0, close))));
      left.rotation.z = .24 * e; right.rotation.z = -.24 * e;
      mantle.scale.set(1 - .4 * e, 1 + .03 * Math.sin(t * .9), 1 - .06 * e); mantle.position.y = .25 - .06 * e + .004 * Math.sin(t * .9);
    };
  },
};

/**
 * A creature from its parsed model (`source`, left as it is): a copy with bones of its own, standing in its home's frame. Or `alone`, for its
 * close-up (macro-close-up.tsx): at its model's own size and place, moving on the spot (it neither crawls about nor goes into its hole).
 */
export function buildBody(kind: MacroKind, source: Object3D, alone = false): MacroBody {
  const { size, at, yaw = 0, pitch = 0, lean = 0 } = alone ? { size: 1, at: [0, 0, 0] as const } : STAND[kind], body = new Group(), seat = new Group(), stand = new Group(), model = clone(source);
  model.rotation.set(pitch, yaw, 0, 'YXZ');
  model.scale.setScalar(size);
  stand.position.set(...at);
  stand.rotation.x = lean;
  stand.add(model); seat.add(stand); body.add(seat);
  model.traverse((o) => { o.raycast = () => {}; });
  const move = MOVES[kind]({ seat, bone: (name) => { const found = model.getObjectByName(name); if (!found) throw new Error(`${kind}: no bone ${name}`); return found; } });
  return { body, animate: (t, response = 0) => {
    move(t, response);
    if (alone) { seat.visible = true; seat.position.set(0, 0, 0); seat.rotation.set(0, 0, 0); }
  } };
}
