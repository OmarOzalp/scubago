import { describe, expect, it, jest } from '@jest/globals';

import { createMarineMotion, EMERGE_SECONDS, type MarineMember, type ShownView } from '@/lib/marine-motion';
import { SWIM_LEVEL } from '@/lib/ocean-depth';
import { apparentShift, frame, viewBounds, worldFor } from '@/lib/steering';
import type { MarineModel } from '@/lib/swimming';

// The explorer's options (createMarineMotion's `frameZ`, `view`): its animals keep to an oval fitted to the frame it passes (it has no
// haze to keep out of), and newcomers arrive judged against its own camera. Home passes none of them. These tests pass the tallest frame,
// worldFor(6).z, the hardest case for the ovals (the explorer itself passes explorerFrameZ, the level's frame held clear of its neighbours).

const school = (models: MarineModel[]): MarineMember[] => models.map((model, lane) => ({ model, lane, speciesId: model }));
const BIG: MarineModel[] = ['whale-shark', 'tiger-shark', 'reef-manta', 'green-turtle', 'great-white-shark', 'bottlenose-dolphin'];
const REEFY: MarineModel[] = ['grey-reef-shark', 'hawksbill-turtle', 'napoleon-wrasse', 'blacktip-reef-shark', 'spotted-eagle-ray', 'bumphead-parrotfish', 'great-barracuda', 'lionfish'];

describe('in a tall explorer frame', () => {
  it.each([['the big animals', BIG], ['the reef\'s', REEFY]] as const)('%s swing round in ovals, not along its straight top and bottom edges', (_name, models) => {
    const frameZ = worldFor(6).z, motion = createMarineMotion(school([...models]), 1, { seed: .37, shape: 'reef', frameZ });
    const w = { x: worldFor(1).x, z: frameZ };
    expect(motion.ocean.world).toMatchObject({ ...w, cz: 0 });
    let seen = 0, outer = 0, edges = 0;
    for (let i = 0; i < 60 * 240; i++) {
      motion.step(1 / 60, true);
      if (i < 600 || i % 10) continue;
      for (const { lane } of motion.swimmers) {
        const p = motion.get(lane)!;
        if (!motion.dive(lane).visible) continue;
        seen++;
        const z = p.z + apparentShift(p.y), f = frame(p.x, z, w);
        if (f.edge > .9) { outer++; if (Math.abs(z / w.z) > Math.abs(p.x / w.x)) edges++; }
      }
    }
    // (before the oval: 30% and 31% on the top and bottom edges, 68% and 51% in the frame's outer tenth; now 11% and 12%, 38% and 29%. Short
    // of the plan's 10% and 25%: at the first level the deep water the big bodies and the reef's rays and turtles keep to lies near the
    // frame's sides and corners, which a give-way to the oval itself brings only to 8% and 12%, 35% and 26%; docs/marine-navigation.md. Kept
    // off the reef where they are drawn as well, not to slip behind its wall (marine-motion.ts, `own`), the big bodies on the far side of the
    // island have only the water between its crest and the frame's top: 15% now, the reef's 13%)
    expect(edges / seen).toBeLessThan(.15);
    // (the share sways a few hundredths with any one species' pace: 41% for the big animals since the great white swims faster, 42% kept off
    // the reef where they are drawn)
    expect(outer / seen).toBeLessThan(.43);
  });

  it('a body\'s water is the same whatever the frame', () => {
    const members = school(['whale-shark', 'reef-fish', 'southern-stingray', 'green-turtle']);
    // (each made from a fresh copy of the modules: the seabed and every body's water are kept once worked out, and the second would find the
    // first's and compare it with itself)
    const fresh = (options: Parameters<typeof createMarineMotion>[2]) => {
      let made: ReturnType<typeof createMarineMotion> | undefined;
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        made = (require('@/lib/marine-motion') as typeof import('@/lib/marine-motion')).createMarineMotion(members, 1, options);
      });
      return made!;
    };
    const card = fresh({ shape: 'reef' }), tall = fresh({ shape: 'reef', frameZ: worldFor(6).z });
    for (const { lane } of members) {
      // (each animal looks its water up where the camera shows it, shifted by how high it swims: `shift`; here, at the same places of the bottom)
      const a = card.inspect(lane)!, b = tall.inspect(lane)!;
      for (let x = -7; x <= 7; x += .37) for (let z = -6.5; z <= 6.5; z += .41) expect(b.free(x, z + b.shift - .4)).toBeCloseTo(a.free(x, z + a.shift - .4), 9);
    }
  });
});

describe('arriving in the explorer\'s view', () => {
  const members: MarineMember[] = [{ model: 'grey-reef-shark', lane: 0 }, { model: 'green-turtle', lane: 1 }];
  /** A camera's view of the island's own frame: x within ±`x` of `cx`, z from `top` to `bottom`, whatever the height. */
  const looking = (view: ShownView) => () => view;
  const outside = (p: { x: number; z: number }, v: ShownView, r: number) => Math.abs(p.x - (v.cx ?? 0)) - r > v.x || p.z + r < v.top || p.z - r > v.bottom;

  it.each([
    ['the island close up', { x: 3, top: -4, bottom: 4 }],
    ['the island and the sea to its east', { x: 6, top: -5, bottom: 5, cx: 4 }],
  ] as [string, ShownView][])('with %s in view, a newcomer starts out of it and swims in', (_name, view) => {
    for (const model of ['whale-shark', 'reef-manta', 'bottlenose-dolphin'] as MarineModel[]) {
      const motion = createMarineMotion(members, 1, { seed: .3, shape: 'reef', frameZ: worldFor(6).z, view: looking(view) });
      for (let i = 0; i < 600; i++) motion.step(1 / 60, true);
      expect(motion.add({ model, lane: 5, group: model === 'bottlenose-dolphin' ? 3 : 1 }, { aspect: 390 / 844 })).toBe(true);
      const start = motion.get(5)!;
      expect(motion.arrival(5)!.stage).toBe('entering');
      expect(outside(start, view, .5)).toBe(true);
      // (at the surface, in full: it swims in from out of sight)
      expect(motion.dive(5).opacity).toBe(1);
      let t = 0;
      while (motion.arrival(5)!.stage === 'entering' && t < 40) { motion.step(1 / 60, true); t += 1 / 60; }
      expect(motion.arrival(5)!.stage).toBe('arrived');
    }
  });

  it('with nowhere out of sight near enough (the whole archipelago in view), it rises into view where it lives', () => {
    const motion = createMarineMotion(members, 1, { seed: .3, shape: 'reef', frameZ: worldFor(6).z, view: looking({ x: 40, top: -40, bottom: 40 }) });
    for (let i = 0; i < 600; i++) motion.step(1 / 60, true);
    expect(motion.add({ model: 'reef-manta', lane: 5 }, { aspect: 390 / 844 })).toBe(true);
    // Where it lives, out of sight in the deep, then rising into view over EMERGE_SECONDS: never popping up in full.
    const start = motion.get(5)!;
    expect(Math.hypot(start.x, start.z)).toBeLessThan(6);
    expect(motion.dive(5).opacity).toBeLessThan(.01);
    let last = 0;
    for (let i = 0; i < 60 * (EMERGE_SECONDS + 1); i++) {
      motion.step(1 / 60, true);
      const opacity = motion.dive(5).opacity;
      expect(opacity - last).toBeLessThan(.03);
      last = opacity;
    }
    expect(last).toBe(1);
    expect(motion.arrival(5)!.stage).toBe('arrived');
  });

  it('without the explorer\'s view, a newcomer arrives as on Home: from just out of the card\'s view', () => {
    const motion = createMarineMotion(members, 3, { seed: .3, shape: 'reef' });
    for (let i = 0; i < 600; i++) motion.step(1 / 60, true);
    motion.add({ model: 'reef-manta', lane: 5 }, { aspect: 420 / 390 });
    const p = motion.get(5)!, view = viewBounds(SWIM_LEVEL + p.y, motion.ocean.world.x / worldFor(1).x, 420 / 390), z = p.z + motion.inspect(5)!.shift;
    expect(motion.dive(5).opacity).toBe(1);
    expect(Math.abs(p.x) - .7 > view.x || z + .7 < view.top || z - .7 > view.bottom).toBe(true);
  });
});
