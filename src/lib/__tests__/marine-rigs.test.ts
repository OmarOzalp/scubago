import { expect, test } from '@jest/globals';
import { createSwimRig, CRUISE, CUTTLEFISH_FINS, MAX_BEAT, OCTOPUS_ARMS, octopusArmBone, OCTOPUS_SEGMENTS, RIG_EULER_ORDER, rigBones, showreel, SHOWREEL_SECONDS, SHOWREEL_YAW, strokeFrequency, SWIM_RIGS, type SharkRig, type SwimDrive, type SwimRigModel } from '../marine-rigs';
import { FOLLOWER_SIZE, memberLook, steerOf, swimDrive, TEMPO } from '@/components/home/three/swim-rig-driver';
import { createMarineMotion } from '../marine-motion';

const SHARKS = ['tiger-shark', 'whale-shark', 'great-white-shark', 'scalloped-hammerhead'] as const;
const REEF = ['day-octopus', 'giant-cuttlefish', 'giant-moray'] as const;
const ALL: SwimRigModel[] = [...SHARKS, 'reef-manta', 'mola-mola', 'green-turtle', 'bottlenose-dolphin', ...REEF,
  'great-barracuda', 'sailfish', 'california-sea-lion', 'spotted-eagle-ray', 'golden-jellyfish', 'clownfish',
  'humpback-whale', 'sperm-whale', 'oceanic-whitetip', 'leatherback-turtle', 'oceanic-manta',
  'harbor-seal', 'sea-otter', 'garibaldi', 'leafy-seadragon', 'orca'];
const SPINE = ['Spine1', 'Spine2', 'RearBody', 'TailBase', 'Tail'];

/** Sample one stroke; returns per-sample rotations keyed by bone. */
function cycle(model: SwimRigModel, drive: SwimDrive = CRUISE, samples = 64) {
  const rig = createSwimRig(model);
  return Array.from({ length: samples }, (_, i) => {
    rig.sample(Math.PI * 2 * i / samples, drive);
    return Object.fromEntries(rig.bones.map((bone, b) => [bone, [rig.rotation[b * 3], rig.rotation[b * 3 + 1], rig.rotation[b * 3 + 2]]]));
  });
}
/** Heading of each spine segment relative to the body root (accumulated local yaw). */
const segmentYaw = (pose: Record<string, number[]>) => SPINE.map((_, i) => SPINE.slice(0, i + 1).reduce((sum, bone) => sum + pose[bone][1], 0));
/** Pitch of each spine segment relative to the body root (accumulated local pitch). */
const segmentPitch = (pose: Record<string, number[]>) => SPINE.map((_, i) => SPINE.slice(0, i + 1).reduce((sum, bone) => sum + pose[bone][0], 0));
const peak = (values: number[]) => Math.max(...values.map(Math.abs));
/** A shark's head yaw through a sampled stroke without its scan (a hammerhead sweeps its head once a stroke in a baked loop). */
const headSway = (model: SwimRigModel, poses: Record<string, number[]>[]) => {
  const scan = (SWIM_RIGS[model] as SharkRig).scan ?? 0;
  return peak(poses.map((pose, i) => pose.Head[1] - scan * Math.sin(Math.PI * 2 * i / poses.length)));
};

test('every species drives its full bone hierarchy with finite, seamlessly looping poses', () => {
  for (const model of ALL) {
    const rig = createSwimRig(model);
    expect(rig.bones).toEqual(rigBones(model));
    rig.sample(0);
    const start = Array.from(rig.rotation);
    rig.sample(Math.PI * 2);
    Array.from(rig.rotation).forEach((value, i) => expect(value).toBeCloseTo(start[i], 6));
    for (let i = 0; i < 400; i++) {
      rig.step(1 / 30, { effort: 1 + Math.sin(i / 20) * .5, turn: Math.sin(i / 50) * .4, curvature: Math.sin(i / 50), climb: Math.cos(i / 40) });
      expect(Array.from(rig.rotation).every(Number.isFinite)).toBe(true);
      expect([rig.offset.x, rig.offset.y, rig.offset.z].every(Number.isFinite)).toBe(true);
    }
  }
});

test('shark swimming grows toward the tail while the head stays steady', () => {
  for (const model of SHARKS) {
    const poses = cycle(model);
    const peaks = SPINE.map((_, i) => peak(poses.map((pose) => segmentYaw(pose)[i])));
    for (let i = 1; i < peaks.length; i++) expect(peaks[i]).toBeGreaterThan(peaks[i - 1]);
    // (the hammerhead's deliberate scan aside: see its own test)
    expect(headSway(model, poses)).toBeLessThan(.25 * peaks[4]);
    expect(peaks[0]).toBeLessThan(.2 * peaks[4]);
  }
});

test('each shark has its own gait: whale slowest, great white fastest and stiffest in front', () => {
  const tiger = SWIM_RIGS['tiger-shark'], whale = SWIM_RIGS['whale-shark'], white = SWIM_RIGS['great-white-shark'];
  expect(strokeFrequency(whale, 1)).toBeLessThan(strokeFrequency(tiger, 1));
  expect(strokeFrequency(tiger, 1)).toBeLessThan(strokeFrequency(white, 1));
  const frontShare = (model: SwimRigModel) => {
    const poses = cycle(model);
    return peak(poses.map((pose) => segmentYaw(pose)[2])) / peak(poses.map((pose) => segmentYaw(pose)[4]));
  };
  expect(frontShare('great-white-shark')).toBeLessThan(frontShare('tiger-shark'));
});

test('tail beats speed up with effort and stop advancing while paused', () => {
  for (const model of ALL) {
    const spec = SWIM_RIGS[model];
    expect(strokeFrequency(spec, .5)).toBeLessThan(strokeFrequency(spec, 1));
    expect(strokeFrequency(spec, 1)).toBeLessThan(strokeFrequency(spec, 1.4));
    expect(strokeFrequency(spec, 0)).toBeGreaterThan(0);
    const rig = createSwimRig(model, 1);
    const before = Array.from(rig.rotation);
    rig.step(0, { ...CRUISE, effort: 1.5 });
    expect(Array.from(rig.rotation)).toEqual(before);
  }
});

test('turning bends a shark into the turn and dips the inside pectoral', () => {
  for (const model of SHARKS) {
    const mean = (poses: Record<string, number[]>[], pick: (pose: Record<string, number[]>) => number) => poses.reduce((sum, pose) => sum + pick(pose), 0) / poses.length;
    const left = cycle(model, { effort: 1, turn: .4, curvature: .8, climb: 0 });
    const straight = cycle(model);
    // A left turn curves the tail toward the left (+X), which is a negative segment yaw, and turns the head left.
    expect(mean(left, (pose) => segmentYaw(pose)[4])).toBeLessThan(mean(straight, (pose) => segmentYaw(pose)[4]) - .02);
    expect(mean(left, (pose) => pose.Head[1])).toBeGreaterThan(0);
    expect(mean(left, (pose) => pose.PectoralL[2])).toBeLessThan(mean(straight, (pose) => pose.PectoralL[2]));
  }
});

test('manta strokes travel outward along each wing and mirror left to right', () => {
  const poses = cycle('reef-manta');
  const phaseOfPeak = (bone: string) => poses.reduce((best, pose, i) => (pose[bone][2] > poses[best][bone][2] ? i : best), 0);
  expect(phaseOfPeak('WingL5')).toBeGreaterThan(phaseOfPeak('WingL1'));
  expect(phaseOfPeak('WingL3')).toBeGreaterThan(phaseOfPeak('WingL1'));
  for (const pose of poses) {
    for (let i = 1; i <= 5; i++) expect(pose[`WingR${i}`][2]).toBeCloseTo(-pose[`WingL${i}`][2], 6);
    expect(Math.abs(pose.Root[0])).toBeLessThan(.05);
  }
  // Outer wing segments carry more of the stroke than the shoulder.
  expect(peak(poses.map((pose) => pose.WingL5[2]))).toBeGreaterThan(peak(poses.map((pose) => pose.WingL1[2])));
});

test('manta banks with its outer wing, climbs with stronger strokes and glides when slow', () => {
  const stroke = (drive: SwimDrive, bone: string) => peak(cycle('reef-manta', drive).map((pose) => pose[bone][2]));
  const left = { effort: 1, turn: .4, curvature: 0, climb: 0 };
  expect(stroke(left, 'WingR4')).toBeGreaterThan(stroke(left, 'WingL4'));
  expect(stroke({ ...CRUISE, climb: 1 }, 'WingL4')).toBeGreaterThan(stroke(CRUISE, 'WingL4'));
  const glide = cycle('reef-manta', { effort: .4, turn: 0, curvature: 0, climb: -.5 });
  expect(peak(glide.map((pose) => pose.WingL4[2]))).toBeLessThan(.6 * stroke(CRUISE, 'WingL4'));
  // Gliding wings are held in a shallow V.
  expect(glide.reduce((sum, pose) => sum + pose.WingL3[2], 0) / glide.length).toBeGreaterThan(0);
});

test('the ocean sunfish sculls with its dorsal and anal fins together while its disc stays stiff', () => {
  const poses = cycle('mola-mola');
  // Fin bones roll about the body axis. The dorsal fin points up and the anal fin down, so opposite
  // roll signs mean both tips swing to the same side at once.
  const together = poses.filter((pose) => Math.abs(pose.Dorsal1[2]) > .1).every((pose) => Math.sign(pose.Dorsal1[2]) === -Math.sign(pose.Anal1[2]) || Math.abs(pose.Anal1[2]) < .08);
  expect(together).toBe(true);
  const fin = peak(poses.map((pose) => pose.Dorsal1[2]));
  const body = Math.max(peak(poses.map((pose) => pose.Root[1])), peak(poses.map((pose) => pose.Root[2])));
  expect(fin).toBeGreaterThan(.3);
  expect(body).toBeLessThan(.12 * fin);
  // The clavus steers like a rudder.
  const mean = (list: Record<string, number[]>[], bone: string) => list.reduce((sum, pose) => sum + pose[bone][1], 0) / list.length;
  expect(mean(cycle('mola-mola', { effort: 1, turn: .4, curvature: 0, climb: 0 }), 'Clavus2')).toBeGreaterThan(mean(poses, 'Clavus2') + .1);
});

test('the green turtle flies in bouts of flipper strokes separated by glides', () => {
  const rig = createSwimRig('green-turtle', .4);
  const flipper = rig.bones.indexOf('FrontL1') * 3;
  let gliding = 0, stroking = 0, longestGlide = 0, glide = 0, previous = rig.rotation[flipper + 2];
  const dt = 1 / 30;
  for (let i = 0; i < 30 * 60; i++) {
    rig.step(dt, CRUISE);
    const flap = rig.rotation[flipper + 2];
    const moving = Math.abs(flap - previous) / dt > .05;
    previous = flap;
    if (moving) { stroking++; glide = 0; } else { gliding++; glide += dt; longestGlide = Math.max(longestGlide, glide); }
  }
  // Both states are common, and glides last for several seconds rather than flickering.
  expect(stroking / (stroking + gliding)).toBeGreaterThan(.3);
  expect(gliding / (stroking + gliding)).toBeGreaterThan(.2);
  expect(longestGlide).toBeGreaterThan(2);
  // While gliding, the front flippers hold swept back along the shell.
  const hold = createSwimRig('green-turtle');
  for (let i = 0; i < 30 * 30 && hold.rotation[flipper + 1] < .5; i++) hold.step(dt, CRUISE);
  expect(hold.rotation[flipper + 1]).toBeGreaterThan(.5);
});

test('the bull ray, the cownose ray and the mantas fly in bouts of wing strokes with glide pauses; the eagle ray keeps stroking', () => {
  const dt = 1 / 30;
  const measure = (model: SwimRigModel) => {
    const rig = createSwimRig(model, .3);
    const tip = rig.bones.indexOf('WingL5') * 3 + 2;
    let still = 0, moving = 0, glide = 0, longest = 0, previous = rig.rotation[tip];
    for (let i = 0; i < 30 * 90; i++) {
      rig.step(dt, CRUISE);
      const rate = Math.abs(rig.rotation[tip] - previous) / dt;
      previous = rig.rotation[tip];
      if (rate < .15) { still++; glide += dt; longest = Math.max(longest, glide); } else { moving++; glide = 0; }
    }
    return { share: still / (still + moving), longest };
  };
  const bull = measure('bull-ray'), cownose = measure('cownose-ray');
  // Both rest between bouts, the heavy bull ray for longer.
  expect(bull.share).toBeGreaterThan(.2);
  expect(cownose.share).toBeGreaterThan(.08);
  expect(bull.longest).toBeGreaterThan(cownose.longest);
  expect(bull.longest).toBeGreaterThan(1.5);
  // A ray without bouts only slows at the top and bottom of each stroke.
  expect(measure('spotted-eagle-ray').share).toBeLessThan(bull.share / 2);
  // The mantas glide between a few deep wingbeats (1.5 to 3.5 s), the bigger oceanic manta at least as long.
  const reef = measure('reef-manta'), oceanic = measure('oceanic-manta');
  for (const manta of [reef, oceanic]) {
    expect(manta.share).toBeGreaterThan(.2);
    expect(manta.longest).toBeGreaterThan(1.2);
  }
  // The wave still reaches the tips during a bout: the outer segment lags the inner one.
  const poses = cycle('bull-ray');
  const flap = (bone: string) => poses.map((pose) => pose[bone][2]);
  expect(peak(flap('WingL5'))).toBeGreaterThan(peak(flap('WingL1')) * 1.8);
});

test('the hammerhead sways more of its body than the great white, and sweeps its wide head from side to side as it swims', () => {
  const frontShare = (model: SwimRigModel) => {
    const poses = cycle(model);
    return peak(poses.map((pose) => segmentYaw(pose)[1])) / peak(poses.map((pose) => segmentYaw(pose)[4]));
  };
  expect(frontShare('scalloped-hammerhead')).toBeGreaterThan(1.3 * frontShare('great-white-shark'));
  // Its swimming barely sways the cephalofoil (under a degree and a half either way, less than the great white's head)...
  const sway = (model: SwimRigModel) => headSway(model, cycle(model));
  expect(sway('scalloped-hammerhead')).toBeLessThan(sway('great-white-shark'));
  expect(sway('scalloped-hammerhead')).toBeLessThan(.025);
  // ...but it scans the water with it, 6 to 8 degrees either way (deliberately: swim-with-intent), once a stroke in a baked loop...
  const head = peak(cycle('scalloped-hammerhead').map((pose) => pose.Head[1]));
  expect(head).toBeGreaterThan(6 * Math.PI / 180);
  expect(head).toBeLessThan(8.5 * Math.PI / 180);
  // ...and swimming, at half the rate of its tail: about one sweep across for every tail beat.
  const rig = createSwimRig('scalloped-hammerhead'), at = rig.bones.indexOf('Head') * 3 + 1;
  let crossings = 0, beats = 0, side = Math.sign(rig.rotation[at]), phase = rig.phase;
  for (let i = 0; i < 60 * 40; i++) {
    rig.step(1 / 60, CRUISE);
    if (Math.sign(rig.rotation[at]) !== side && Math.abs(rig.rotation[at]) > .01) { crossings++; side = Math.sign(rig.rotation[at]); }
    if (rig.phase < phase) beats++;
    phase = rig.phase;
  }
  expect(crossings).toBeGreaterThan(.75 * beats);
  expect(crossings).toBeLessThan(1.25 * beats);
  expect(strokeFrequency(SWIM_RIGS['scalloped-hammerhead'], 1)).toBeGreaterThan(strokeFrequency(SWIM_RIGS['tiger-shark'], 1));
  expect(strokeFrequency(SWIM_RIGS['scalloped-hammerhead'], 1)).toBeLessThan(strokeFrequency(SWIM_RIGS['great-white-shark'], 1));
});

test('the dolphin beats its flukes up and down: the spine pitches, growing toward the tail, and never yaws when swimming straight', () => {
  const poses = cycle('bottlenose-dolphin');
  const peaks = SPINE.map((_, i) => peak(poses.map((pose) => segmentPitch(pose)[i])));
  for (let i = 1; i < peaks.length; i++) expect(peaks[i]).toBeGreaterThan(peaks[i - 1]);
  expect(peaks[4]).toBeGreaterThan(.3);
  // Side to side, nothing moves: no yaw or roll anywhere along the body.
  for (const pose of poses) for (const bone of [...SPINE, 'Head', 'Root']) expect(Math.abs(pose[bone][1]) + Math.abs(pose[bone][2])).toBeLessThan(1e-9);
  // The head stays level, and the front body is steady.
  expect(peak(poses.map((pose) => pose.Head[0]))).toBeLessThan(.1 * peaks[4]);
  expect(peaks[0]).toBeLessThan(.15 * peaks[4]);
  // The fluke tips flex together, mirrored left and right.
  for (const pose of poses) expect(pose.FlukeR[2]).toBeCloseTo(-pose.FlukeL[2], 6);
  expect(peak(poses.map((pose) => pose.FlukeL[2]))).toBeGreaterThan(.05);
  // Its beat is quicker than any shark's.
  for (const shark of SHARKS) expect(strokeFrequency(SWIM_RIGS['bottlenose-dolphin'], 1)).toBeGreaterThan(strokeFrequency(SWIM_RIGS[shark], 1));
});

test('a dolphin bends sideways into a turn, and pitches its flippers up to climb', () => {
  const mean = (poses: Record<string, number[]>[], pick: (pose: Record<string, number[]>) => number) => poses.reduce((sum, pose) => sum + pick(pose), 0) / poses.length;
  const left = cycle('bottlenose-dolphin', { effort: 1, turn: .4, curvature: .8, climb: 0 });
  const straight = cycle('bottlenose-dolphin');
  expect(mean(left, (pose) => segmentYaw(pose)[4])).toBeLessThan(mean(straight, (pose) => segmentYaw(pose)[4]) - .02);
  expect(mean(left, (pose) => pose.Head[1])).toBeGreaterThan(0);
  const climbing = cycle('bottlenose-dolphin', { ...CRUISE, climb: 1 });
  expect(mean(climbing, (pose) => pose.PectoralL[0])).toBeLessThan(mean(straight, (pose) => pose.PectoralL[0]) - .1);
});

test('out of the water a dolphin stills its tail beat, stretches out and folds its flippers in; other species ignore it', () => {
  const swimming = cycle('bottlenose-dolphin'), flying = cycle('bottlenose-dolphin', { ...CRUISE, air: 1 });
  const beat = (poses: Record<string, number[]>[]) => peak(poses.map((pose) => segmentPitch(pose)[4]));
  expect(beat(flying)).toBeLessThan(beat(swimming) * .15);
  expect(peak(flying.map((pose) => pose.FlukeL[2]))).toBeLessThan(peak(swimming.map((pose) => pose.FlukeL[2])) * .15);
  // Flippers tuck against the flanks, mirrored.
  const mean = (poses: Record<string, number[]>[], pick: (pose: Record<string, number[]>) => number) => poses.reduce((sum, pose) => sum + pick(pose), 0) / poses.length;
  expect(mean(flying, (pose) => pose.PectoralL[2])).toBeGreaterThan(mean(swimming, (pose) => pose.PectoralL[2]) + .25);
  expect(mean(flying, (pose) => pose.PectoralR[2])).toBeLessThan(mean(swimming, (pose) => pose.PectoralR[2]) - .25);
  // Stepped, the change eases in rather than snapping.
  const rig = createSwimRig('bottlenose-dolphin');
  rig.step(1 / 60, CRUISE);
  const before = Array.from(rig.rotation);
  rig.step(1 / 60, { ...CRUISE, air: 1 });
  expect(Math.max(...Array.from(rig.rotation).map((v, i) => Math.abs(v - before[i])))).toBeLessThan(.06);
  for (const model of SHARKS) expect(cycle(model, { ...CRUISE, air: 1 })).toEqual(cycle(model));
});

/** Where an octopus arm's first segment points (rad from +Z toward +X, seen from above) in this pose: its rest direction turned by the bone's Z·X·Y rotation. */
function armHeading(pose: Record<string, number[]>, arm: (typeof OCTOPUS_ARMS)[number]) {
  expect(RIG_EULER_ORDER).toBe('ZXY');
  const [x, y, z] = pose[octopusArmBone(arm.name, 1)], vx = Math.sin(arm.angle), vz = Math.cos(arm.angle);
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  return Math.atan2((c * e - d * f * b) * vx + (d * e + c * f * b) * vz, -a * d * vx + a * c * vz);
}

test('the octopus walks on eight arms, each in its own rhythm, never in lockstep', () => {
  const poses = cycle('day-octopus', { ...CRUISE, ground: 1 }, 96);
  // Each arm reaches forward and back around its own direction...
  const swings = OCTOPUS_ARMS.map((arm) => poses.map((pose) => armHeading(pose, arm) - arm.angle));
  for (const swing of swings) expect(Math.max(...swing) - Math.min(...swing)).toBeGreaterThan(.05);
  // ...at its own moment: the arms reach their furthest forward at many different points in the stride.
  const peaks = new Set(swings.map((swing) => Math.round(swing.indexOf(Math.max(...swing)) / 6)));
  expect(peaks.size).toBeGreaterThanOrEqual(6);
  // Every segment of every arm moves.
  for (const { name } of OCTOPUS_ARMS) for (let s = 1; s <= OCTOPUS_SEGMENTS; s++) {
    const bone = octopusArmBone(name, s), ys = poses.map((pose) => pose[bone][1]);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(.01);
  }
});

test('a jetting octopus streams its arms together behind it; resting, it coils them and settles its mantle', () => {
  const rig = createSwimRig('day-octopus');
  const pose = () => Object.fromEntries(rig.bones.map((bone, b) => [bone, [rig.rotation[b * 3], rig.rotation[b * 3 + 1], rig.rotation[b * 3 + 2]]]));
  rig.sample(1, { ...CRUISE, ground: 1 });
  const walking = OCTOPUS_ARMS.map((arm) => Math.abs(armHeading(pose(), arm)));
  rig.sample(1, { ...CRUISE, jet: 1, ground: 0 });
  const jetting = OCTOPUS_ARMS.map((arm) => Math.abs(armHeading(pose(), arm)));
  // Jetting mantle first (toward -Z), every arm swings round toward +Z, the whole bundle within a narrow fan.
  expect(Math.max(...jetting)).toBeLessThan(.5);
  expect(jetting.reduce((a, b) => a + b)).toBeLessThan(walking.reduce((a, b) => a + b) * .25);
  const mantle = rig.bones.indexOf('Mantle');
  expect(rig.scale[mantle * 3]).toBeLessThan(1);
  rig.sample(1, { ...CRUISE, effort: .25, rest: 1, ground: 1 });
  // Resting, the tips curl to the side and up, the mantle lowers, and the body settles a touch.
  const tips = OCTOPUS_ARMS.map(({ name, angle }) => rig.rotation[rig.bones.indexOf(octopusArmBone(name, OCTOPUS_SEGMENTS)) * 3 + 1] * Math.sign(angle));
  expect(Math.min(...tips)).toBeGreaterThan(0);
  expect(rig.rotation[mantle * 3]).toBeLessThan(-.1);
  expect(rig.offset.y).toBeLessThan(0);
});

test("a cuttlefish ripples a wave backward along its fin skirt, softer while hovering, and folds it to jet", () => {
  const roll = (poses: Record<string, number[]>[], fin: string) => poses.map((pose) => pose[fin][2]);
  const cruising = cycle('giant-cuttlefish', CRUISE, 96), hovering = cycle('giant-cuttlefish', { ...CRUISE, effort: .25 }, 96);
  // The wave reaches each fin a little after the one in front of it: the peaks march toward the back.
  const peaks = CUTTLEFISH_FINS.map((_, i) => { const r = roll(cruising, `FinL${i + 1}`); return r.indexOf(Math.max(...r)); });
  const lags = peaks.slice(1).map((p, i) => ((p - peaks[i]) % 96 + 96) % 96);
  for (const lag of lags) expect(lag).toBeGreaterThan(0);
  // Left and right mirror each other, and hovering keeps the ripple gentler.
  const middle = `FinL${Math.ceil(CUTTLEFISH_FINS.length / 2)}`;
  expect(peak(roll(hovering, middle))).toBeLessThan(peak(roll(cruising, middle)));
  cruising.forEach((pose) => expect(pose[middle][2]).toBeCloseTo(-pose[middle.replace('L', 'R')][2], 5));
  // A jet folds the skirt down against the mantle and squeezes it.
  const rig = createSwimRig('giant-cuttlefish');
  rig.sample(0, { ...CRUISE, jet: 1 });
  const left = rig.bones.indexOf(middle), mantle = rig.bones.indexOf('Mantle');
  expect(rig.rotation[left * 3 + 2]).toBeLessThan(-.2);
  expect(rig.scale[mantle * 3]).toBeLessThan(1);
});

test('a resting moray breathes through its slowly opening mouth and lies still; swimming, a wave runs down its whole body', () => {
  const lateral = (poses: Record<string, number[]>[], bone: string) => peak(poses.map((pose) => pose[bone][1]));
  const resting = cycle('giant-moray', { ...CRUISE, effort: .25, rest: 1 }, 96), swimming = cycle('giant-moray', CRUISE, 96);
  // The jaw opens and closes with each breath, never past closed.
  const jaw = resting.map((pose) => pose.Jaw[0]);
  expect(Math.min(...jaw)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...jaw) - Math.min(...jaw)).toBeGreaterThan(.15);
  // Swimming bends the body far more than resting does, more toward the tail than at the neck.
  expect(lateral(swimming, 'Body6')).toBeGreaterThan(lateral(resting, 'Body6') * 3);
  expect(lateral(swimming, 'Body7')).toBeGreaterThan(lateral(swimming, 'Body2'));
});

/** How far the tail swings (the spine's summed yaw, or pitch for a cetacean) as it beats: its envelope at `at` s, from its angle and how fast it changes. */
function tailEnvelope(model: SwimRigModel, drives: { until: number; drive: SwimDrive }[], at: number, dt = 1 / 60) {
  const rig = createSwimRig(model), axis = SWIM_RIGS[model].kind === 'cetacean' ? 0 : 1;
  const angle = () => SPINE.reduce((sum, bone) => sum + rig.rotation[rig.bones.indexOf(bone) * 3 + axis], 0);
  let previous = angle(), envelope = 0;
  for (let t = dt; t <= at + 1e-9; t += dt) {
    const drive = drives.find((d) => t <= d.until)?.drive ?? drives[drives.length - 1].drive;
    const before = rig.phase;
    rig.step(dt, drive);
    const rate = (((rig.phase - before) % TAU) + TAU) % TAU / dt, now = angle();
    envelope = Math.hypot(now, (now - previous) / dt / Math.max(rate, .05));
    previous = now;
  }
  return envelope;
}
const TAU = Math.PI * 2;
const cruiseEnvelope = (model: SwimRigModel) => Math.max(...[4, 4.3, 4.6, 4.9, 5.2].map((t) => tailEnvelope(model, [{ until: 99, drive: CRUISE }], t)));
/** Beats a second over one step. */
const beatOf = (rig: ReturnType<typeof createSwimRig>, dt: number, drive: SwimDrive) => {
  const before = rig.phase;
  rig.step(dt, drive);
  return (((rig.phase - before) % TAU) + TAU) % TAU / dt / TAU;
};

test('a dash beats hard: quicker strokes that cover about the water a cruising beat does, the rig answering within a fraction of a second', () => {
  const spec = SWIM_RIGS['great-barracuda'];
  // At its dash (2.6 times its cruise) it beats at least 1.8 times as fast, each beat carrying it no more than 1.4 cruising strides.
  expect(strokeFrequency(spec, 2.6)).toBeGreaterThanOrEqual(1.8 * strokeFrequency(spec, 1));
  expect(2.6 / strokeFrequency(spec, 2.6)).toBeLessThan(1.4 / strokeFrequency(spec, 1));
  // Stepped from a lurk (.07) into the dash, as its speed comes up (at 2.8/s): a second in, the beat is 1.8 times its cruise.
  const rig = createSwimRig('great-barracuda');
  let pace = .07, rate = 0;
  for (let i = 0; i < 360; i++) rig.step(1 / 60, { ...CRUISE, effort: pace });
  for (let i = 1; i <= 60; i++) {
    pace += (2.6 - pace) * (1 - Math.exp(-2.8 / 60));
    rate = beatOf(rig, 1 / 60, { ...CRUISE, effort: pace, thrust: 2.6 - pace });
  }
  expect(rate).toBeGreaterThanOrEqual(1.8 * strokeFrequency(spec, 1));
  // A step in pace: the rig is 90% of the way there within .4 s.
  const step = createSwimRig('great-barracuda');
  for (let i = 0; i < 24; i++) step.step(1 / 60, { ...CRUISE, effort: 2.6 });
  expect(step.pace).toBeGreaterThan(1 + .9 * 1.6);
  // Nothing anywhere beats faster than MAX_BEAT, however fast it goes and whatever its own tempo.
  for (const model of Object.keys(SWIM_RIGS) as SwimRigModel[]) {
    const quick = createSwimRig(model, 0, TEMPO[1]);
    for (let i = 0; i < 90; i++) expect(beatOf(quick, 1 / 60, { ...CRUISE, effort: 3.5, thrust: 2 })).toBeLessThanOrEqual(MAX_BEAT + 1e-6);
  }
});

test('a burst kicks the tail wider; held in place or easing off, the stroke falls away within a second and the tail straightens', () => {
  for (const model of ['tiger-shark', 'great-white-shark', 'grey-reef-shark', 'bottlenose-dolphin', 'humpback-whale'] as SwimRigModel[]) {
    const cruise = cruiseEnvelope(model), at = (drive: SwimDrive) => tailEnvelope(model, [{ until: 6, drive: CRUISE }, { until: 99, drive }], 7);
    // Held (well under a quarter of its cruise): under 30% of its cruising stroke a second later.
    expect(at({ ...CRUISE, effort: .2 })).toBeLessThan(.3 * cruise);
    // Easing off (thrust -.5): it coasts, its tail sway under 40% of its cruise a second later.
    expect(at({ ...CRUISE, thrust: -.5 })).toBeLessThan(.4 * cruise);
  }
  // A fish's kick: the barracuda's tail sweeps wider at the start of its dash than it does cruising; a whale's stroke never kicks.
  const kick = Math.max(...[.3, .45, .6, .75, .9].map((t) => tailEnvelope('great-barracuda', [{ until: 1, drive: CRUISE }, { until: 99, drive: { ...CRUISE, effort: 1.6, thrust: 1.5 } }], 1 + t)));
  expect(kick).toBeGreaterThan(1.3 * cruiseEnvelope('great-barracuda'));
  const whale = createSwimRig('humpback-whale'), calm = createSwimRig('humpback-whale');
  whale.sample(1, { ...CRUISE, thrust: 2 });
  calm.sample(1);
  expect(Array.from(whale.rotation)).toEqual(Array.from(calm.rotation));
});

test('turns start at the head: the bend runs down the body to the tail, which flicks once past straight as the turn ends', () => {
  const DT = 1 / 60, phases = [0, Math.PI / 2, Math.PI, 1.5 * Math.PI];
  const pairs = phases.map((phase) => [createSwimRig('tiger-shark', phase), createSwimRig('tiger-shark', phase)]);
  const head = (rig: ReturnType<typeof createSwimRig>) => rig.rotation[rig.bones.indexOf('Head') * 3 + 1];
  const tail = (rig: ReturnType<typeof createSwimRig>) => SPINE.reduce((sum, bone) => sum - rig.rotation[rig.bones.indexOf(bone) * 3 + 1], 0);
  const front = (rig: ReturnType<typeof createSwimRig>) => -rig.rotation[rig.bones.indexOf('Spine1') * 3 + 1];
  const heads: number[] = [], tails: number[] = [], fronts: number[] = [];
  // It sets itself to turn left (intent) a moment before the curve comes; the curve eases in over .3 s, holds, and eases out as it
  // straightens (as swimDrive bends it ahead of the path); against a twin swimming straight, averaged over four stroke phases.
  for (let k = 1; k <= 6 * 60; k++) {
    const t = k * DT, curve = t < .5 ? 0 : t < .8 ? (t - .5) / .3 : t < 3 ? 1 : t < 3.3 ? 1 - (t - 3) / .3 : 0;
    const drive = { effort: 1, turn: .3 * curve, curvature: curve, climb: 0, intent: t > .3 && t < 2.8 ? .6 : 0, speed: .17 };
    let h = 0, b = 0, f = 0;
    for (const [turning, straight] of pairs) {
      turning.step(DT, drive);
      straight.step(DT, { ...CRUISE, speed: .17 });
      h += (head(turning) - head(straight)) / 4;
      b += (tail(turning) - tail(straight)) / 4;
      f += (front(turning) - front(straight)) / 4;
    }
    heads.push(h);
    tails.push(b);
    fronts.push(f);
  }
  const when = (values: number[], share: number) => (values.findIndex((v) => v >= share * Math.max(...values.slice(0, 180))) + 1) * DT;
  // The head leads the tail into the turn by at least .15 s, and the tail is at 63% of its bend within .5 s of the front of the body (the
  // head's own turn is only its small lead: HEAD_KINK).
  const head63 = when(heads, .63), tail63 = when(tails, .63), front63 = when(fronts, .63);
  expect(tail63 - head63).toBeGreaterThanOrEqual(.15);
  expect(tail63 - front63).toBeLessThanOrEqual(.5);
  // As the turn ends the tail flicks past straight once (more than 3% of its bend, and never back again) and settles: 1.1 s after the
  // curve is gone, no more than 10% of the bend is left.
  const plateau = Math.max(...tails.slice(0, 180)), after = tails.slice(Math.round(3.3 / DT));
  let flicks = 0, side = 1;
  for (const value of after) if (Math.sign(value) !== side && Math.abs(value) > .03 * plateau) { flicks++; side = Math.sign(value); }
  expect(flicks).toBe(1);
  expect(Math.abs(tails[Math.round(4.4 / DT)])).toBeLessThanOrEqual(.1 * plateau);
  // The inside pectoral dips as it sets itself to turn, before the turn comes; the head turns toward it too.
  const ready = createSwimRig('tiger-shark'), level = createSwimRig('tiger-shark');
  for (let i = 0; i < 20; i++) { ready.step(DT, { ...CRUISE, intent: .6 }); level.step(DT, CRUISE); }
  const fin = (rig: ReturnType<typeof createSwimRig>) => rig.rotation[rig.bones.indexOf('PectoralL') * 3 + 2];
  expect(fin(ready)).toBeLessThan(fin(level) - .02);
  expect(head(ready)).toBeGreaterThan(head(level) + .05);
  // A glance (the close-up's) turns the head alone: the fins go on as they were.
  const glancing = createSwimRig('tiger-shark'), ahead = createSwimRig('tiger-shark');
  for (let i = 0; i < 20; i++) { glancing.step(DT, { ...CRUISE, look: .6 }); ahead.step(DT, CRUISE); }
  expect(head(glancing)).toBeGreaterThan(head(ahead) + .05);
  expect(fin(glancing)).toBeCloseTo(fin(ahead), 9);
  // Through an S-turn (still turning left, already wanting to turn right) the fins pass from one side to the other smoothly: against a
  // twin swimming straight, neither pectoral moves more than a fraction of a degree a frame (taking the larger of the two would flip
  // both at once).
  const weaving = createSwimRig('tiger-shark'), level2 = createSwimRig('tiger-shark');
  const finR = (rig: ReturnType<typeof createSwimRig>) => rig.rotation[rig.bones.indexOf('PectoralR') * 3 + 2];
  let worst = 0, last = [0, 0];
  for (let k = 1; k <= 4 * 60; k++) {
    weaving.step(DT, { ...CRUISE, turn: .25 - .5 * Math.min(1, k / 180), intent: -.6 });
    level2.step(DT, CRUISE);
    const now = [fin(weaving) - fin(level2), finR(weaving) - finR(level2)];
    if (k > 30) worst = Math.max(worst, Math.abs(now[0] - last[0]), Math.abs(now[1] - last[1]));
    last = now;
  }
  expect(worst).toBeLessThan(.004);
  // After a gap in its steps (off screen) the bend starts afresh: a turn met at once is already all the way down the body.
  const back = createSwimRig('tiger-shark'), even = createSwimRig('tiger-shark');
  back.step(DT, CRUISE);
  back.step(.6, { ...CRUISE, turn: .3, curvature: 1, speed: .17 });
  even.sample(back.phase, { ...CRUISE, turn: .3, curvature: 1 });
  expect(tail(back)).toBeCloseTo(tail(even), 2);
});

test('a bend grows evenly as a turn tightens, frame by frame, at 60 and at 30 frames a second alike', () => {
  // The path's curvature tightening steadily (against a twin swimming straight, so the stroke cancels): each frame the spine's bend
  // grows by the same step (within 10%), never in uneven runs as the ring of past curvatures fills (RING_STEP).
  for (const fps of [60, 30]) {
    for (const model of ['tiger-shark', 'california-sea-lion'] as SwimRigModel[]) {
      const turning = createSwimRig(model), straight = createSwimRig(model), dt = 1 / fps;
      const bones = ['Spine1', 'Spine2'].map((bone) => turning.bones.indexOf(bone) * 3 + 1);
      const steps: number[][] = bones.map(() => []), previous = bones.map(() => 0);
      for (let k = 1; k <= 3 * fps; k++) {
        const curve = Math.min(1, k * dt / 4) * 1.2;
        turning.step(dt, { ...CRUISE, turn: .2 * curve, curvature: curve, speed: .5 });
        straight.step(dt, { ...CRUISE, speed: .5 });
        bones.forEach((at, b) => {
          const bend = turning.rotation[at] - straight.rotation[at];
          if (k > 1.5 * fps && k <= 1.5 * fps + 12) steps[b].push(bend - previous[b]);
          previous[b] = bend;
        });
      }
      for (const run of steps) {
        const mean = run.reduce((a, b) => a + b, 0) / run.length;
        expect(Math.abs(mean)).toBeGreaterThan(1e-4);
        for (const step of run) expect(Math.abs(step - mean)).toBeLessThanOrEqual(.1 * Math.abs(mean));
      }
    }
  }
});

test('however hard it turns, no swimmer\'s head bends more than about 5° against the body behind it: the turn is the whole body\'s curve', () => {
  const DT = 1 / 60, MOST = 5 * Math.PI / 180;
  // (the bone behind the head: none for a turtle's or cuttlefish's, whose head sits on the body itself)
  const behind = (rig: ReturnType<typeof createSwimRig>) => ['Spine1', 'Body1'].map((bone) => rig.bones.indexOf(bone)).find((i) => i >= 0);
  const kink = (rig: ReturnType<typeof createSwimRig>) => {
    const b = behind(rig);
    return rig.rotation[rig.bones.indexOf('Head') * 3 + 1] - (b === undefined ? 0 : rig.rotation[b * 3 + 1]);
  };
  const bent: string[] = [];
  for (const model of ALL) {
    if (!rigBones(model).includes('Head')) continue;
    // Through a hard turn each way, set up ahead (intent) and slow (a tight curve), then a glance aside, its head bends no more than 5°
    // beyond the most it does swimming straight (its stroke, a hammerhead's scan, a resting look about: those stay).
    const turning = createSwimRig(model), straight = createSwimRig(model);
    let worst = 0, usual = 0;
    for (let k = 1; k <= 8 * 60; k++) {
      const t = k * DT, side = t < 3 ? 1 : -1, glance = t > 6.5 ? .8 : 0;
      turning.step(DT, { effort: .6, turn: t < 6.5 ? 1.2 * side : 0, curvature: t < 6.5 ? 1.5 * side : 0, climb: 0, intent: .8 * side, look: glance, speed: .1 });
      straight.step(DT, { ...CRUISE, effort: .6, speed: .1 });
      worst = Math.max(worst, Math.abs(kink(turning))); usual = Math.max(usual, Math.abs(kink(straight)));
    }
    if (worst > usual + MOST * 1.05) bent.push(`${model} ${(worst * 180 / Math.PI).toFixed(1)}° (straight ${(usual * 180 / Math.PI).toFixed(1)}°)`);
  }
  expect(bent).toEqual([]);
});

test("a group's leader bends ahead into the turn it sets itself; its followers, turning with it, bend with their own paths", () => {
  // A pod of dolphins and a school of hammerheads swimming the island (marine-motion.ts), each driven as AnimatedMarine drives it
  // (steerOf): a follower's bend always takes its path's side of a turn, its head and fins answering the turn as it comes; the leaders
  // lead into theirs.
  const motion = createMarineMotion([{ model: 'bottlenose-dolphin', lane: 0, group: 3 }, { model: 'scalloped-hammerhead', lane: 1, group: 3 }], 1, { seed: .37 });
  const drive: SwimDrive = { ...CRUISE };
  let followers = 0, along = 0, leaders = 0, ahead = 0;
  for (let f = 1; f <= 180 * 30; f++) {
    motion.step(1 / 30, true);
    if (f < 20 * 30) continue;
    for (const swimmer of motion.swimmers) {
      const pose = motion.get(swimmer.lane);
      if (!pose || Math.abs(pose.turn) < .1) continue;
      // (any body length: the curvature is in body lengths, the same scale for the path's and the drive's)
      const size = 1.5, path = pose.turn / Math.max(pose.speed, .05) * size;
      swimDrive(pose, size, 0, steerOf(swimmer.model, swimmer.index), drive);
      if (swimmer.index > 0) {
        followers++;
        if (drive.curvature * path > 0) along++;
        expect(drive.intent).toBeUndefined();
      } else {
        leaders++;
        if (Math.abs(drive.curvature - path) > .05 * Math.abs(path)) ahead++;
      }
    }
  }
  expect(followers).toBeGreaterThan(500);
  expect(along / followers).toBeGreaterThanOrEqual(.97);
  expect(ahead / leaders).toBeGreaterThan(.2);
});

test('gliding never freezes: a turtle looks about and trims its flippers, a bout ray keeps a slow wave in its tail and a ripple at its wingtips', () => {
  const dt = 1 / 30;
  for (const model of ['green-turtle', 'hawksbill-turtle', 'leatherback-turtle', 'loggerhead-turtle'] as SwimRigModel[]) {
    const rig = createSwimRig(model, .4), at = (bone: string, axis: number) => rig.rotation[rig.bones.indexOf(bone) * 3 + axis];
    let glide: number[][] = [], widest = { head: 0, rear: 0 };
    for (let i = 0; i < 30 * 120; i++) {
      rig.step(dt, CRUISE);
      // (front flippers swept back along the shell: gliding)
      if (at('FrontL1', 1) > .5) glide.push([at('Head', 1), at('RearL', 1)]);
      else glide = [];
      if (glide.length === 1.5 * 30) {
        const range = (k: number) => Math.max(...glide.map((g) => g[k])) - Math.min(...glide.map((g) => g[k]));
        widest = { head: Math.max(widest.head, range(0)), rear: Math.max(widest.rear, range(1)) };
      }
    }
    // Over 1.5 s of a glide (the leatherback's shortest: an ocean traveller, it barely pauses), the head and the rear flippers each move by at least .04 rad.
    expect(widest.head).toBeGreaterThanOrEqual(.04);
    expect(widest.rear).toBeGreaterThanOrEqual(.04);
  }
  // ...and never jumps: over two minutes at 60 fps no frame moves its rear flippers or its front flipper's feathering more than twice as
  // far as nearly all frames do (its slow clock wraps once a look: anything on it must come round whole).
  for (const model of ['green-turtle', 'hawksbill-turtle', 'leatherback-turtle', 'loggerhead-turtle'] as SwimRigModel[]) {
    const rig = createSwimRig(model, .4), channels = [rig.bones.indexOf('RearL') * 3 + 1, rig.bones.indexOf('RearR') * 3 + 1, rig.bones.indexOf('FrontL1') * 3];
    const moves: number[][] = channels.map(() => []), last = channels.map((at) => rig.rotation[at]);
    for (let i = 0; i < 60 * 120; i++) {
      rig.step(1 / 60, CRUISE);
      channels.forEach((at, c) => { moves[c].push(Math.abs(rig.rotation[at] - last[c])); last[c] = rig.rotation[at]; });
    }
    for (const move of moves) {
      const sorted = [...move].sort((a, b) => a - b);
      expect(sorted[sorted.length - 1]).toBeLessThanOrEqual(2 * sorted[Math.floor(.99 * sorted.length)]);
    }
  }
  // A bout ray's tail keeps at least 30% of its wave through a glide (where its wingtips have all but stopped: under .03 rad over
  // 1.5 s), and its wingtips ripple.
  for (const model of ['bull-ray', 'reef-manta', 'oceanic-manta'] as SwimRigModel[]) {
    const ray = createSwimRig(model, .3), tip = ray.bones.indexOf('WingL5') * 3 + 2, tails = ['Tail1', 'Tail2', 'Tail3'].map((bone) => ray.bones.indexOf(bone) * 3);
    const window: number[] = [];
    let stroking = 0, gliding = 0, ripple = 0;
    for (let i = 0; i < 60 * 240; i++) {
      ray.step(1 / 60, CRUISE);
      window.push(ray.rotation[tip]);
      if (window.length > 90) window.shift();
      if (i < 600) continue;
      const span = Math.max(...window) - Math.min(...window), tail = Math.max(...tails.map((at) => Math.abs(ray.rotation[at])));
      if (span < .03) { gliding = Math.max(gliding, tail); ripple = Math.max(ripple, span); }
      if (span > .15) stroking = Math.max(stroking, tail);
    }
    expect(gliding).toBeGreaterThanOrEqual(.3 * stroking);
    expect(ripple).toBeGreaterThan(.01);
  }
});

test('a manta unfurls its cephalic lobes as it slows, turns or feeds, and rolls them up again cruising', () => {
  const lobe = (drive: SwimDrive) => { const rig = createSwimRig('reef-manta'); rig.sample(1, drive); return rig.rotation[rig.bones.indexOf('CephalicL') * 3 + 2]; };
  const rolled = lobe(CRUISE);
  for (const drive of [{ ...CRUISE, effort: .5 }, { ...CRUISE, turn: .3 }, { ...CRUISE, feed: 1 }]) expect(lobe(drive)).toBeLessThan(rolled - .2);
  // Stepped, they unfurl gradually, never snapping.
  const rig = createSwimRig('reef-manta'), at = rig.bones.indexOf('CephalicL') * 3 + 2;
  rig.step(1 / 60, CRUISE);
  const before = rig.rotation[at];
  rig.step(1 / 60, { ...CRUISE, feed: 1 });
  expect(Math.abs(rig.rotation[at] - before)).toBeLessThan(.05);
});

test('the members of a group differ a little: followers a touch smaller than their leader, each stroking at a tempo of its own', () => {
  for (let leader = 0; leader < 12; leader++) {
    expect(memberLook(leader, leader, 0).size).toBe(1);
    for (let index = 1; index < 5; index++) {
      const { size, tempo } = memberLook(100 + leader * 8 + index, leader, index);
      expect(size).toBeGreaterThanOrEqual(FOLLOWER_SIZE[0]);
      expect(size).toBeLessThanOrEqual(FOLLOWER_SIZE[1]);
      expect(tempo).toBeGreaterThanOrEqual(TEMPO[0]);
      expect(tempo).toBeLessThanOrEqual(TEMPO[1]);
    }
  }
  // Deterministic, and no two followers alike.
  expect(memberLook(109, 1, 1)).toEqual(memberLook(109, 1, 1));
  expect(memberLook(109, 1, 1).size).not.toBe(memberLook(110, 1, 2).size);
  // Two of a pod at their own tempos drift in and out of step over a minute.
  const a = createSwimRig('bottlenose-dolphin', 0, memberLook(100, 0, 0).tempo), b = createSwimRig('bottlenose-dolphin', 0, memberLook(101, 0, 1).tempo);
  const gaps: number[] = [];
  for (let i = 0; i < 60 * 30; i++) {
    a.step(1 / 30, CRUISE);
    b.step(1 / 30, CRUISE);
    if (i % 30 === 0) gaps.push(Math.abs(Math.sin((a.phase - b.phase) / 2)));
  }
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(.5);
});

test('the close-up showreel: turns either way with their bend, a burst and a coast, a glance and a climb, looping where it began', () => {
  const dt = .01, beats = Array.from({ length: SHOWREEL_SECONDS / dt + 1 }, (_, i) => showreel(i * dt));
  // Deterministic: a function of the time alone.
  expect(showreel(13.37)).toEqual(showreel(13.37));
  expect(showreel(13.37 + SHOWREEL_SECONDS).turn).toBeCloseTo(showreel(13.37).turn, 9);
  // It starts at rest, as reduced motion holds it: no turn, its resting yaw.
  expect(showreel(0)).toMatchObject({ turn: 0, yaw: 0, thrust: 0, climb: 0, pace: 1 });
  // A turn each way (a curvature peak on either side), a burst (a pace of 1.6 or more, kicking) and a coast after it.
  expect(Math.max(...beats.map((b) => b.turn))).toBeGreaterThan(.1);
  expect(Math.min(...beats.map((b) => b.turn))).toBeLessThan(-.2);
  expect(Math.max(...beats.map((b) => b.pace))).toBeGreaterThanOrEqual(1.6);
  expect(Math.max(...beats.map((b) => b.thrust))).toBeGreaterThan(1);
  expect(Math.min(...beats.map((b) => b.thrust))).toBeLessThanOrEqual(-.5);
  // It sets itself to each turn half a second ahead; a glance turns its head alone, with no turn of its body; and a climb.
  for (const t of [4, 5.5, 18, 20, 25]) expect(showreel(t).ahead).toBeCloseTo(showreel(t + .5).turn, 9);
  expect(beats.some((b) => b.glance > .4 && b.turn === 0) && beats.some((b) => b.glance < -.4 && b.turn === 0)).toBe(true);
  expect(Math.max(...beats.map((b) => b.climb))).toBeGreaterThan(.3);
  // The yaw is the turn integrated (so the bend matches the turn), within SHOWREEL_YAW either way, and back where it began to loop.
  let yaw = 0;
  for (let i = 1; i < beats.length; i++) {
    yaw += (beats[i - 1].turn + beats[i].turn) / 2 * dt;
    expect(beats[i].yaw).toBeCloseTo(yaw, 3);
    expect(Math.abs(beats[i].yaw)).toBeLessThanOrEqual(SHOWREEL_YAW);
  }
  expect(showreel(SHOWREEL_SECONDS - 1e-9).yaw).toBeCloseTo(0, 6);
});

/** A rig's rotations keyed by bone. */
const posed = (rig: ReturnType<typeof createSwimRig>) => Object.fromEntries(rig.bones.map((bone, b) => [bone, [rig.rotation[b * 3], rig.rotation[b * 3 + 1], rig.rotation[b * 3 + 2]]]));
/** Steps a fresh rig at cruise with `extra` inputs for `seconds`, at 60 fps. */
const held = (model: SwimRigModel, extra: Partial<SwimDrive>, seconds: number, rig = createSwimRig(model)) => {
  for (let i = 0; i < seconds * 60; i++) rig.step(1 / 60, { ...CRUISE, ...extra });
  return rig;
};

test('with none of the move inputs set, every rig poses exactly as before', () => {
  const NONE = { arch: 0, pec: 0, lobtail: 0, whip: 0 };
  for (const model of ALL) {
    expect(cycle(model, { ...CRUISE, ...NONE }, 16)).toEqual(cycle(model, CRUISE, 16));
    expect(Array.from(held(model, NONE, 2).rotation)).toEqual(Array.from(held(model, {}, 2).rotation));
  }
});

test('a whale arches its flukes up, raises a flipper and slaps its flukes', () => {
  const cruise = posed(held('humpback-whale', {}, 2));
  expect(segmentPitch(posed(held('humpback-whale', { arch: 1 }, 2)))[4]).toBeGreaterThan(.8);
  const left = posed(held('humpback-whale', { pec: 1 }, 2)), right = posed(held('humpback-whale', { pec: -1 }, 2));
  expect(Math.abs(left.PectoralL[2])).toBeGreaterThan(1.2);
  expect(Math.abs(left.PectoralR[2] - cruise.PectoralR[2])).toBeLessThan(.05);
  expect(Math.abs(right.PectoralR[2])).toBeGreaterThan(1.2);
  expect(Math.abs(right.PectoralL[2] - cruise.PectoralL[2])).toBeLessThan(.05);
  const stock = (pose: Record<string, number[]>) => pose.TailBase[0] + pose.Tail[0];
  const rig = held('humpback-whale', { lobtail: -1 }, 2), down = stock(posed(rig));
  expect(stock(posed(held('humpback-whale', { lobtail: 1 }, 2, rig))) - down).toBeGreaterThan(1.2);
});

test('a thresher whips its tail over its back', () => {
  const pose = posed(held('thresher-shark', { whip: 1 }, 1.5));
  expect(pose.TailBase[0] + pose.Tail[0] + pose.TailUpper[0]).toBeGreaterThan(1.8);
});

test('move inputs ease in', () => {
  for (const [model, input] of [['humpback-whale', 'arch'], ['humpback-whale', 'pec'], ['humpback-whale', 'lobtail'], ['thresher-shark', 'whip']] as const) {
    const rig = held(model, {}, 1), before = Array.from(rig.rotation);
    rig.step(1 / 60, { ...CRUISE, [input]: 1 });
    Array.from(rig.rotation).forEach((value, i) => expect(Math.abs(value - before[i])).toBeLessThan(.25));
  }
});
