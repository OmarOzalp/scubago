import type { Object3D } from 'three';
import { MOVEMENT, type MarinePose, type Movement } from '@/lib/marine-motion';
import { createSwimRig, RIG_EULER_ORDER, type SwimDrive, type SwimRigModel } from '@/lib/marine-rigs';
import { variation } from '@/lib/steering';
import type { MarineModel } from '@/lib/swimming';

/**
 * How much of the turn an animal is setting itself to make its body bends into ahead of the path (0 the path's own curvature, 1 the
 * turn it aims for): it bends as it sets up a turn and straightens as it sets itself straight again, the path catching up after.
 */
export const BEND_LEAD = .85;
/** What a pose may say about an animal's moment: a feeding circle (a manta's) unfurls its lobes. */
type Moment = string | { kind?: string } | null | undefined;
const feeding = (moment: Moment) => {
  const kind = typeof moment === 'string' ? moment : moment?.kind;
  return kind !== undefined && (kind.includes('circle') || kind.includes('feed')) ? 1 : 0;
};

/**
 * The turning a swimmer's bend, head and fins lead with (swimDrive's `steer`): its species' own for an animal that sets its own course (a
 * group's leader, `index` 0, or one on its own); none for a follower, whose turns are its leader's as much as the one it sets itself
 * (marine-motion.ts turns it by both), so that what it wants is no guide to the turn it is about to make.
 */
export const steerOf = (model: MarineModel, index = 0): Movement | undefined => (index > 0 ? undefined : MOVEMENT[model]);

/**
 * Translate a swimmer's movement into rig inputs: speed sets stroke rate, the
 * heading change bends the body along its path (in body lengths, hence `size`: as it
 * is drawn), and rising or sinking through the water column changes stroke strength.
 * With its species' turning (`steer`, steerOf), the bend leads into the turn it is
 * setting itself to make (BEND_LEAD) and its head and inside fin lead into it too
 * (`intent`); without (a group's follower), it bends with its path and its head and
 * fins answer the turn as it comes. Written into `out` (a drive of the caller's own,
 * reused frame to frame) when given.
 */
export function swimDrive(
  pose: Pick<MarinePose, 'pace' | 'turn' | 'speed' | 'climb'> & Partial<Pick<MarinePose, 'kick' | 'air' | 'rest' | 'jet' | 'ground' | 'sail' | 'thrust' | 'intent' | 'arch' | 'pec' | 'lobtail' | 'whip' | 'feed' | 'gesture'>> & { moment?: Moment } | undefined,
  size: number, sink = 0, steer?: Pick<Movement, 'turnEase' | 'turnRate'>, out: SwimDrive = { effort: 1, turn: 0, curvature: 0, climb: 0 },
): SwimDrive {
  const turn = pose?.turn ?? 0, speed = Math.max(pose?.speed ?? .3, .05), intent = pose?.intent;
  const aim = steer && intent !== undefined ? Math.max(-steer.turnRate, Math.min(steer.turnRate, intent * steer.turnEase)) : turn;
  out.effort = (pose?.pace ?? 1) + (pose?.kick ?? 0);
  out.turn = turn;
  out.curvature = (turn + BEND_LEAD * (aim - turn)) / speed * size;
  out.climb = Math.max(-1, Math.min(1, (pose?.climb ?? 0) * .5 - sink * 2));
  // Out of the water (a leap), the stroke stills and the body stretches out.
  out.air = pose?.air ?? 0;
  // Reef animals: resting in place, jetting, walking on the bottom (reef-life.ts).
  out.rest = pose?.rest; out.jet = pose?.jet; out.ground = pose?.ground;
  // A sailfish raises its sail to display and folds it for a dash (marine-motion.ts).
  out.sail = pose?.sail;
  // Speeding up it kicks, easing off it coasts; its head leads into the turn it sets itself (setting its own course); a bend runs down it
  // at its speed.
  out.thrust = pose?.thrust; out.intent = steer ? intent : undefined; out.speed = speed / size;
  // (a glance aside is the close-up's alone: AnimatedMarine)
  out.look = undefined;
  // A special move's rig inputs (marine-motion.ts): a whale's arch and slaps, a thresher's tail-whip, a manta feeding as it somersaults.
  out.arch = pose?.arch; out.pec = pose?.pec; out.lobtail = pose?.lobtail; out.whip = pose?.whip; out.gesture = pose?.gesture;
  const fed = feeding(pose?.moment);
  out.feed = pose?.feed ? Math.max(fed, pose.feed) : fed;
  return out;
}

/** A group's followers are each a little smaller than its leader (a share of its size): no two alike. */
export const FOLLOWER_SIZE = [.88, .98] as const;
/** Each animal strokes at a tempo of its own (a share of its rig's), so the members of a group drift in and out of step. */
export const TEMPO = [.93, 1.07] as const;
/** The size (a share of its species') and stroke tempo of the animal in `lane`, `index` its place in its group (0 the leader). Deterministic. */
export function memberLook(lane: number, leader: number, index: number) {
  return {
    size: index > 0 ? FOLLOWER_SIZE[0] + (FOLLOWER_SIZE[1] - FOLLOWER_SIZE[0]) * variation(leader, index) : 1,
    tempo: TEMPO[0] + (TEMPO[1] - TEMPO[0]) * variation(lane, 7),
  };
}

/**
 * Drive one cloned species skeleton from its procedural swim rig. Bones are
 * looked up once by name; each update eases the rig toward the swimmer's
 * current speed, turn and climb and writes the pose back to the bones. `tempo`
 * quickens or slows its strokes a little (each member of a group its own).
 */
export function attachSwimRig(instance: Object3D, model: SwimRigModel, phase = 0, tempo = 1) {
  const rig = createSwimRig(model, phase, tempo);
  const bones = rig.bones.map((name) => instance.getObjectByName(name));
  const root = bones[rig.bones.indexOf('Root')];
  const rest = root?.position.clone();
  const apply = () => {
    for (let i = 0; i < bones.length; i++) {
      bones[i]?.rotation.set(rig.rotation[i * 3], rig.rotation[i * 3 + 1], rig.rotation[i * 3 + 2], RIG_EULER_ORDER);
    }
    // Mantles breathe and squeeze (only the few bones a rig scales).
    for (const i of rig.scaled) bones[i]?.scale.set(rig.scale[i * 3], rig.scale[i * 3 + 1], rig.scale[i * 3 + 2]);
    if (root && rest) root.position.set(rest.x + rig.offset.x, rest.y + rig.offset.y, rest.z + rig.offset.z);
  };
  apply();
  // The scene's time at the last update: a rig left alone for a while (off screen, covered) lets its bend start afresh.
  let last = NaN;
  return {
    rig,
    /** True when every bone the rig drives exists in this asset. */
    complete: bones.every(Boolean),
    /** Step by `dt` (s); `at` is the scene's time now, if known, so a gap since the last update is noticed. */
    update(dt: number, drive: SwimDrive, at?: number) {
      if (at !== undefined) { if (at - last > dt + .5) rig.reset(); last = at; }
      rig.step(dt, drive);
      apply();
    },
    sample(at: number, drive?: SwimDrive) { rig.sample(at, drive); apply(); },
  };
}
export type AttachedSwimRig = ReturnType<typeof attachSwimRig>;
