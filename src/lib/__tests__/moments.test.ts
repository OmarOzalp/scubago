import { describe, expect, it, test } from '@jest/globals';
import { createMarineMotion, type MarineMember, type MarineMotion } from '../marine-motion';
import { CIRCLES, momentKinds, MOMENTS, PATROL, PATROLLERS, playsMoment, TURNABOUT, within, type MomentKind } from '../moments';
import type { MarineModel } from '../swimming';

// The island's moments (moments.ts, played by marine-motion.ts's director): now and then one animal does something readable at a glance (a
// patrol along the reef wall, a feeding circle, a turnabout), one at a time, on the simulation's own clock.

const school = (models: MarineModel[]): MarineMember[] => models.map((model, lane) => ({ model, lane }));
/** A cast of lone animals that play every kind: two patrollers, two mantas, a turtle and a barracuda. */
const CAST: MarineModel[] = ['grey-reef-shark', 'reef-manta', 'green-turtle', 'great-barracuda', 'oceanic-manta', 'tiger-shark'];
const TAU = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Played = { at: number; lane: number; kind: MomentKind; end: number };
/** Run a scene for `seconds` of frames `dt` long, the moments it plays: when each began and ended, whose and which (and the steps' checks). */
function run(motion: MarineMotion, seconds: number, dt: number, each?: (time: number) => void) {
  const played: Played[] = [];
  let current: Played | null = null;
  for (let frame = 1; frame <= Math.round(seconds / dt); frame++) {
    motion.step(dt, true);
    const time = frame * dt, moment = motion.moment();
    if (moment && (!current || current.end < time - dt * 1.5 || current.lane !== moment.lane || current.kind !== moment.kind)) {
      current = { at: time, lane: moment.lane, kind: moment.kind, end: time };
      played.push(current);
    }
    if (moment && current) current.end = time;
    each?.(time);
  }
  return played;
}

describe('which moments a species plays', () => {
  it('a patrol for the reef sharks, the tiger shark, the great white, the hammerhead and the barracuda; a circle for the mantas and the whale shark; a turnabout for any that swims alone', () => {
    for (const model of ['grey-reef-shark', 'blacktip-reef-shark', 'whitetip-reef-shark', 'tiger-shark', 'great-white-shark', 'scalloped-hammerhead', 'great-barracuda'] as MarineModel[]) {
      expect(playsMoment(model, 'patrol', true)).toBe(true);
      expect(playsMoment(model, 'patrol', false)).toBe(true);
    }
    for (const model of ['reef-manta', 'oceanic-manta', 'whale-shark'] as MarineModel[]) expect(momentKinds(model, true)).toEqual(['circle', 'turnabout']);
    expect(momentKinds('green-turtle', true)).toEqual(['turnabout']);
    // (a group's followers keep their places by their leader's way round: no turnabout or circle for a group)
    expect(momentKinds('green-turtle', false)).toEqual([]);
    expect(momentKinds('reef-manta', false)).toEqual([]);
    expect(PATROLLERS.every((model) => !CIRCLES[model])).toBe(true);
    // (the circles are flat: no pitch loop, so a hull stays level in the water; slowed, and a full turn in about 8 s for a manta)
    expect(CIRCLES['reef-manta']!.seconds).toBeLessThanOrEqual(9);
    expect(CIRCLES['reef-manta']!.pace).toBeLessThan(.6);
    expect(MOMENTS.gap[0]).toBe(25);
    expect(MOMENTS.gap[1]).toBeLessThanOrEqual(45);
    expect(within(MOMENTS.gap, 0)).toBe(25);
    expect(within(MOMENTS.gap, 1)).toBe(MOMENTS.gap[1]);
  });
});

describe('the director', () => {
  // (the same scene: 60 steps a second, met in frames of 1/60 s and 1/20 s; then the phones' 30 and 20 steps a second)
  const scene = (cadence: number, moments = true) => createMarineMotion(school(CAST), 1, { shape: 'reef', seed: .37, cadence, moments });
  const sixty = run(scene(60), 300, 1 / 60);

  it('plays the same moments whatever the frame rate: they are on the simulation\'s own clock', () => {
    const twenty = run(scene(60), 300, 1 / 20);
    expect(twenty.map((p) => [p.lane, p.kind])).toEqual(sixty.map((p) => [p.lane, p.kind]));
    twenty.forEach((p, i) => expect(Math.abs(p.at - sixty[i].at)).toBeLessThan(.06));
    // and again, the same: the seed decides (never Math.random)
    expect(run(scene(60), 300, 1 / 60)).toEqual(sixty);
  });

  const kinds = new Set<MomentKind>();
  it.each([60, 30, 20])('at %i steps a second: one at a time, 25 to 45 s apart, more than one kind', (cadence) => {
    const played = cadence === 60 ? sixty : run(scene(cadence), 300, 1 / 60);
    expect(played.length).toBeGreaterThanOrEqual(6);
    let inRange = 0;
    for (let i = 1; i < played.length; i++) {
      const gap = played[i].at - played[i - 1].at;
      // (never two at once: each ends before the next begins)
      expect(played[i].at).toBeGreaterThan(played[i - 1].end);
      expect(gap).toBeGreaterThanOrEqual(MOMENTS.gap[0]);
      // (due MOMENTS.gap after the last began, and each is room-checked, so one may come a little late: never by much)
      expect(gap).toBeLessThanOrEqual(50);
      if (gap <= 45) inRange++;
    }
    expect(inRange / (played.length - 1)).toBeGreaterThanOrEqual(.8);
    expect(played[0].at).toBeGreaterThanOrEqual(MOMENTS.first[0]);
    // (the kinds come round: never one kind alone over five minutes; and every kind over the three runs, below)
    expect(new Set(played.map((p) => p.kind)).size).toBeGreaterThanOrEqual(2);
    for (const p of played) kinds.add(p.kind);
  });

  it('plays every kind (a circle needs open water no one will swim into: in this cast, one or two in the three runs above)', () => {
    expect(kinds).toEqual(new Set(['patrol', 'circle', 'turnabout']));
  });

  it('plays none without them (`moments: false`, and unless asked for), and none while the scene is still (Reduced Motion: it is not stepped)', () => {
    const off = scene(60, false);
    expect(run(off, 120, 1 / 20)).toEqual([]);
    expect(off.moments().played).toBe(0);
    // (off unless asked for: Home's card and the explorer as they were, docs/marine-navigation.md "Moments")
    const plain = createMarineMotion(school(CAST), 1, { shape: 'reef', seed: .37 });
    expect(run(plain, 120, 1 / 20)).toEqual([]);
    const still = scene(60);
    for (let i = 0; i < 2400; i++) still.step(.05, false);
    expect(still.moments().played).toBe(0);
    expect(still.moment()).toBeNull();
  });

  it('shows the moment on the pose (pose.moment), kept out of the pose\'s numbers', () => {
    const motion = scene(60);
    let shown = 0;
    run(motion, 120, 1 / 20, () => {
      const moment = motion.moment();
      for (const { lane } of motion.swimmers) {
        const pose = motion.get(lane)!;
        expect(pose.moment).toBe(moment?.lane === lane ? moment.kind : undefined);
        if (pose.moment) shown++;
        expect(Object.values(pose).every(Number.isFinite)).toBe(true);
      }
    });
    expect(shown).toBeGreaterThan(0);
  });
});

describe('room checks', () => {
  // A scene where the animals often crowd one another: the room checks must turn every cramped case down.
  const crowd = (level: number) => createMarineMotion(school(CAST), level, { shape: 'reef', seed: .53, moments: false });

  it('a turnabout never has room with anyone within two body lengths ahead of it the other way', () => {
    const motion = crowd(1);
    let cramped = 0, open = 0;
    run(motion, 200, 1 / 20, (time) => {
      if (time < 5 || Math.round(time * 20) % 10) return;
      for (const { lane } of motion.swimmers) {
        const a = motion.inspect(lane)!, bx = -Math.sin(a.heading), bz = -Math.cos(a.heading), ahead = TURNABOUT.clear * 2 * a.m.halfLength;
        const blocked = motion.swimmers.some(({ lane: other }) => {
          if (other === lane) return false;
          const o = motion.inspect(other)!, qx = o.x - a.x, qz = o.z - a.z, r = Math.max(o.m.halfLength, o.m.halfWidth);
          const along = qx * bx + qz * bz, across = Math.abs(qx * bz - qz * bx);
          return motion.dive(other).opacity > .2 && along > -r && along < ahead + r && across < a.m.halfWidth + r + TURNABOUT.space;
        });
        if (blocked) { cramped++; expect(motion.room(lane, 'turnabout')).toBe(false); } else if (motion.room(lane, 'turnabout')) open++;
      }
    });
    expect(cramped).toBeGreaterThan(20);
    expect(open).toBeGreaterThan(0);
  });

  it('a feeding circle never has room with another body inside it, on either side it could turn to', () => {
    const motion = crowd(1);
    let cramped = 0, open = 0;
    run(motion, 200, 1 / 20, (time) => {
      if (time < 5 || Math.round(time * 20) % 10) return;
      for (const lane of [1, 4]) {
        const a = motion.inspect(lane)!, c = CIRCLES[CAST[lane]]!, r = c.pace * a.m.cruise * c.seconds / TAU;
        const hx = Math.sin(a.heading), hz = Math.cos(a.heading), reach = Math.max(a.m.halfLength, a.m.halfWidth);
        const inside = (side: number) => motion.swimmers.some(({ lane: other }) => {
          if (other === lane || motion.dive(other).opacity <= .2) return false;
          const o = motion.inspect(other)!;
          return Math.hypot(o.x - (a.x + hz * r * side), o.z - (a.z - hx * r * side)) < r + reach + Math.max(o.m.halfLength, o.m.halfWidth) + a.m.personalSpace;
        });
        if (inside(1) && inside(-1)) { cramped++; expect(motion.room(lane, 'circle')).toBe(false); } else if (motion.room(lane, 'circle')) open++;
      }
    });
    expect(cramped).toBeGreaterThan(5);
    expect(open).toBeGreaterThan(0);
  });

  it('a patrol never has room where the shark already swims along its line', () => {
    const motion = crowd(5);
    let near = 0;
    run(motion, 120, 1 / 20, (time) => {
      if (time < 5 || Math.round(time * 20) % 10) return;
      for (const lane of [0, 3, 5]) {
        const s = motion.inspect(lane)!, line = Math.min(s.high, s.low + PATROL.off);
        if (s.field.island(s.x, s.z, s.allowance).distance - line < PATROL.inward) { near++; expect(motion.room(lane, 'patrol')).toBe(false); }
      }
    });
    expect(near).toBeGreaterThan(0);
  });
});

describe('each moment', () => {
  it.each([[1, 60], [5, 30]])('a patrol keeps the shark within .2 of its line along the reef wall for 12 s or more (level %i, %i steps a second)', (level, cadence) => {
    const motion = createMarineMotion(school(['grey-reef-shark', 'tiger-shark', 'great-barracuda', 'scalloped-hammerhead']), level, { shape: 'reef', seed: .37, cadence, moments: false });
    let patrols = 0, held = 0, next = 0, holding = 0;
    for (let frame = 1; frame <= 260 * 20 && patrols < 4; frame++) {
      motion.step(.05, true);
      const moment = motion.moment();
      if (moment) {
        const s = motion.inspect(moment.lane)!;
        if (Math.abs(s.field.island(s.x, s.z, s.allowance).distance - moment.line) <= .2) held += .05;
        // (slowed, and holding its line: the pose shows it)
        expect(motion.get(moment.lane)!.moment).toBe('patrol');
        continue;
      }
      if (held > 0) { holding = Math.min(holding || Infinity, held); patrols++; held = 0; }
      if (frame / 20 > 10 && motion.play(next % 4, 'patrol')) next++;
      else if (frame % 20 === 0) next++;
    }
    expect(patrols).toBeGreaterThanOrEqual(2);
    expect(holding).toBeGreaterThanOrEqual(12);
  });

  it('a feeding circle turns 330 to 390 degrees, within 10 s for a manta (and a slower one for the whale shark), and swims on', () => {
    const motion = createMarineMotion(school(['reef-manta', 'oceanic-manta', 'whale-shark', 'grey-reef-shark']), 1, { shape: 'reef', seed: .37, moments: false });
    const circles: { lane: number; turned: number; seconds: number }[] = [];
    let current: { lane: number; turned: number; seconds: number; heading: number } | null = null, next = 0;
    for (let frame = 1; frame <= 400 * 20 && circles.length < 4; frame++) {
      motion.step(.05, true);
      const moment = motion.moment();
      if (current) {
        const heading = motion.inspect(current.lane)!.heading;
        current.turned += wrap(heading - current.heading); current.heading = heading; current.seconds += .05;
        if (!moment) { circles.push(current); current = null; }
        continue;
      }
      if (frame / 20 > 8 && motion.play(next % 3, 'circle')) current = { lane: next % 3, turned: 0, seconds: 0, heading: motion.inspect(next % 3)!.heading };
      next++;
    }
    expect(circles.length).toBeGreaterThanOrEqual(3);
    for (const c of circles) {
      expect(Math.abs(c.turned) * 180 / Math.PI).toBeGreaterThanOrEqual(330);
      expect(Math.abs(c.turned) * 180 / Math.PI).toBeLessThanOrEqual(390);
      expect(c.seconds).toBeLessThanOrEqual(c.lane === 2 ? CIRCLES['whale-shark']!.seconds + 2 : 10);
    }
  });

  it('a turnabout swings round and swims the other way round the island for a lap at least before it may turn again', () => {
    const motion = createMarineMotion(school(['grey-reef-shark', 'green-turtle']), 1, { shape: 'reef', seed: .37, moments: false });
    let before = 0;
    for (let t = 0; t < 60; t += .05) {
      before = motion.inspect(0)!.direction;
      if (motion.play(0, 'turnabout')) break;
      motion.step(.05, true);
    }
    expect(motion.moment()?.kind).toBe('turnabout');
    expect(motion.inspect(0)!.direction).toBe(-before);
    // The half turn: over within the time it was given.
    let half = 0;
    while (motion.moment()) { motion.step(.05, true); half += .05; }
    expect(half).toBeLessThanOrEqual(TURNABOUT.most);
    // Then a lap the new way round, never back the old way for more than a moment, and no second turnabout until it is done.
    let round = 0, last = Math.atan2(motion.inspect(0)!.z, motion.inspect(0)!.x), back = 0, longest = 0, seconds = 0;
    while (round < TAU && seconds < 240) {
      motion.step(.05, true); seconds += .05;
      const s = motion.inspect(0)!, angle = Math.atan2(s.z, s.x), d = wrap(angle - last) * s.direction;
      last = angle; round += d;
      back = d < -1e-4 ? back + .05 : 0; longest = Math.max(longest, back);
      expect(s.direction).toBe(-before);
      if (round < TAU * .95) expect(motion.room(0, 'turnabout')).toBe(false);
    }
    // (a lap in good time: within the 240 s every animal's first lap takes at most, marine-motion.test.ts)
    expect(round).toBeGreaterThanOrEqual(TAU);
    expect(seconds).toBeLessThan(240);
    expect(longest).toBeLessThanOrEqual(2);
  });
});
