import { reefBait } from './ambient-life';
import type { IslandShape } from './island-outline';
import type { Seabed } from './seabed';
import { smoothstep, variation } from './steering';
import type { MarineModel } from './swimming';

type Swimmer = {
  model: MarineModel; x: number; z: number; worldY: number; heading: number; speed: number;
  base: { halfLength: number };
};
type Bait = NonNullable<ReturnType<typeof reefBait>>;
type Visitor = { x: number; y: number; z: number; heading: number; pitch: number; bank: number; opacity: number };
export type Pursuit = {
  kind: 'ambush' | 'herd' | 'dash' | 'marlin';
  age: number; x: number; z: number;
  bait: Bait | null; visitor: Visitor | null;
  hx: number; hz: number; run: number; split: number;
};
function fishHunter(model: MarineModel) {
  return model === 'sailfish' || model === 'bottlenose-dolphin' || model === 'common-dolphin' || model === 'spinner-dolphin';
}

// A guest arrives from deeper water along the tangent to the drop-off.
// A shallow arc brings the bill through the shoal, then it banks back out.
function pass(v: Visitor, bait: Bait, age: number, side: number, bearing: number) {
  const t = age - 3.6, along = side * (t * .78 + .68 * Math.tanh(t * 1.7));
  const nx = Math.cos(bearing), nz = Math.sin(bearing);
  const out = .105 * along * along, bend = .21 * along;
  v.x = bait.x + nx * out - nz * along;
  v.z = bait.z + nz * out + nx * along;
  v.y = bait.y + .14 - .78 * smoothstep(.5, 3.6, Math.abs(t));
  v.heading = Math.atan2(side * (nx * bend - nz), side * (nz * bend + nx));
  v.bank = side * (.23 + .24 * Math.exp(-t * t));
  v.pitch = .36 * Math.sin(.86 * t);
  v.opacity = smoothstep(0, 1.35, age) * smoothstep(7.2, 5.65, age);
}

/** One event per island. Ordinary swimmers still use all their own steering
 * and collision constraints. Only the passing marlin has a prescribed path. */
export function createPursuits<T extends Swimmer>(shape: IslandShape, level: number, seed: number) {
  let bait = shape === 'reef' ? reefBait(level) : null;
  let next = 4 + seed * 4, visit = 32 + seed * 18, turn = 0, bearing = 0;
  let active: (Pursuit & { hunter: T | null; prey: T | null; side: number; start: number;
    strength: number; dodge: number; aimX: number; aimZ: number; duration: number; peak: number }) | null = null;
  const guest = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, bank: 0, opacity: 0 };
  function begin(time: number, kind: Pursuit['kind'], hunter: T | null, prey: T | null, side: number) {
    const duration = kind === 'marlin' ? 7.2 : kind === 'ambush' ? 5.5 : kind === 'herd' ? 6 : 4.6;
    active = { kind, hunter, prey, side, start: time, duration, age: 0, strength: 0, dodge: 0, peak: 0,
      bait: prey ? null : bait, visitor: hunter ? null : guest, run: 0, split: 0,
      aimX: 0, aimZ: 0, hx: 0, hz: 0, x: 0, z: 0 };
    next = time + duration + 16 + 12 * variation(seed, ++turn);
    if (!hunter) visit = time + 85 + 45 * variation(seed, turn + 2);
  }

  function choose(time: number, swimmers: readonly T[], ready: (animal: T) => boolean, bottom: Seabed) {
    next = time + .45;
    for (const hunter of swimmers) {
      const shark = hunter.model === 'great-white-shark' || hunter.model === 'orca';
      if (!(shark || (bait && fishHunter(hunter.model))) || !ready(hunter)) continue;
      const hx = Math.sin(hunter.heading), hz = Math.cos(hunter.heading);
      if (shark) {
        for (const prey of swimmers) {
          if ((prey.model !== 'harbor-seal' && prey.model !== 'california-sea-lion') || !ready(prey)) continue;
          const dx = prey.x - hunter.x, dz = prey.z - hunter.z, d = Math.hypot(dx, dz);
          if (d < 2.1 || d > 4.2 || dx * hx + dz * hz < .68 * d || Math.abs(hunter.worldY - prey.worldY) > .75) continue;
          return begin(time, 'ambush', hunter, prey, dx * hz - dz * hx < 0 ? -1 : 1);
        }
      } else if (bait) {
        const dx = bait.x - hunter.x, dz = bait.z - hunter.z, d = Math.hypot(dx, dz);
        if (d < 1.65 || d > 3.35 || dx * hx + dz * hz < .76 * d) continue;
        return begin(time, hunter.model === 'sailfish' ? 'dash' : 'herd', hunter, null, dx * hz - dz * hx < 0 ? -1 : 1);
      }
    }
    if (!bait || time < visit || !swimmers.some(ready)) return;
    const side = variation(seed, turn + 7 + Math.floor(time / 3)) < .5 ? -1 : 1;
    // A later island's islet can obstruct the tangent. Try a more oblique
    // approach on either side, or let this opportunity go entirely.
    for (const angle of [0, .38, -.38]) {
      bearing = Math.atan2(bait.z, bait.x) + angle;
      if (clearPass(bait, side, bottom, swimmers)) return begin(time, 'marlin', null, null, side);
    }
  }

  function clearPass(target: Bait, side: number, bottom: Seabed, swimmers: readonly T[]) {
    for (let i = 0; i <= 24; i++) {
      pass(guest, target, i * .3, side, bearing);
      const hx = Math.sin(guest.heading), hz = Math.cos(guest.heading);
      for (let k = -2; k <= 2; k++) {
        if (bottom.floor(guest.x + k * .49 * hx, guest.z + k * .49 * hz) > guest.y - .42) return false;
      }
      for (const other of swimmers) {
        const ahead = Math.min(3, i * .3) * other.speed;
        if (Math.hypot(guest.x - other.x - ahead * Math.sin(other.heading), guest.z - other.z - ahead * Math.cos(other.heading)) < other.base.halfLength + 1) return false;
      }
    }
    return true;
  }

  return {
    current: () => active,
    cancel(a?: T) { if (!a || active?.hunter === a || active?.prey === a) active = null; },
    resize(at: number) { active = null; if (shape === 'reef') bait = reefBait(at); },
    step(time: number, swimmers: readonly T[], ready: (animal: T) => boolean, bottom: Seabed, busy: boolean) {
      if (!active && !busy && time >= next) choose(time, swimmers, ready, bottom);
      const p = active;
      if (!p) return;
      const { hunter, prey, duration, side } = p;
      const t = p.age = time - p.start;
      if (t >= duration || (hunter && (busy || !ready(hunter))) || (prey && !ready(prey))) { active = null; return; }
      if (!hunter && p.bait) pass(guest, p.bait, t, side, bearing);
      const leader = hunter ?? guest, target = prey ?? p.bait!;
      const dx = target.x - leader.x, dz = target.z - leader.z, dist = Math.hypot(dx, dz);
      p.hx = Math.sin(leader.heading); p.hz = Math.cos(leader.heading);
      p.x = (target.x + leader.x) * .5; p.z = (target.z + leader.z) * .5;
      const ahead = dx * p.hx + dz * p.hz;
      const closing = smoothstep(-.35, .65, ahead);
      p.strength = smoothstep(0, 1.1, t) * smoothstep(duration, duration - 1.6, t) * closing;
      if (prey) {
        // Aim ahead of the seal. As the shark closes, the seal cuts across
        // and down while the larger body carries on past the turn.
        p.peak = Math.max(p.peak, smoothstep(3.1, 1.65, dist));
        p.dodge = p.peak * smoothstep(0, .45, t) * smoothstep(duration, duration - 1.3, t);
        p.aimX = prey.x + Math.sin(prey.heading) * prey.speed * .8;
        p.aimZ = prey.z + Math.cos(prey.heading) * prey.speed * .8;
      } else {
        // Dolphins sweep in from the flank. A billfish takes a direct line.
        const flank = p.kind === 'herd' ? .68 * side * smoothstep(1, 3, dist) : 0;
        p.aimX = target.x - flank * p.hz; p.aimZ = target.z + flank * p.hx;
        const end = smoothstep(duration, duration - 1.8, t);
        p.run = smoothstep(3.1, .95, dist) * smoothstep(0, .9, t) * end;
        p.peak = Math.max(p.peak, smoothstep(1.7, .74, dist) * smoothstep(0, .95, t));
        p.split = p.peak * end;
      }
    },
  };
}
