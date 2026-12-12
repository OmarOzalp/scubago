import { expect, test } from '@jest/globals';

import { BLOW_LIFE, createMarineMotion, MOVEMENT } from '@/lib/marine-motion';

// A whale's or a dolphin's breath sends up its blow (Movement.blow, drawn by marine-splashes.tsx): from its blowhole, forward of its middle,
// as high and wide as its species' blow; a fish never blows.
test('a whale blows as it breathes, from forward of its middle, and a whale shark never does', () => {
  const motion = createMarineMotion([{ model: 'humpback-whale', lane: 0 }, { model: 'whale-shark', lane: 1 }], 3, { shape: 'reef', seed: 1, school: false });
  const seen: { x: number; z: number; height: number; width: number; whale: { x: number; z: number; heading: number } }[] = [];
  let last = -Infinity;
  for (let step = 0; step < 90 * 60; step++) {
    motion.step(1 / 60, true);
    for (const blow of motion.blows) {
      if (blow.time <= last) continue;
      last = blow.time;
      const whale = motion.get(0)!;
      seen.push({ x: blow.x, z: blow.z, height: blow.height, width: blow.width, whale: { x: whale.x, z: whale.z, heading: whale.heading } });
    }
  }
  expect(seen.length).toBeGreaterThan(0);
  for (const { x, z, height, width, whale } of seen) {
    expect({ height, width }).toEqual(MOVEMENT['humpback-whale'].blow);
    // (ahead of the whale's middle along its heading, on the step it blew)
    expect((x - whale.x) * Math.sin(whale.heading) + (z - whale.z) * Math.cos(whale.heading)).toBeGreaterThan(.2);
  }
  expect(MOVEMENT['whale-shark'].blow).toBeUndefined();
  expect(BLOW_LIFE).toBeGreaterThan(1);
});
