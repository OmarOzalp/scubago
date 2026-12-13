# Special Moves Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rare, realistic special moves for seven species groups (humpback breach and slaps, flukes-up, orca spy-hop and
breach, dolphin porpoising, a fast great white with bursts and an ambush breach, the thresher's tail-whip, manta somersaults
and leaps).

**Architecture:**
- Leaps extend `breach.ts`: more configs, each with a twist, a landing style and a trigger.
- The in-place moves are short timelines ("acts") in a new `special-moves.ts`, which also holds the scheduler's settings.
- `marine-motion.ts` runs both on its fixed simulation clock and publishes the extra rig inputs on the pose.
  `marine-rigs.ts` turns them into bone angles.

**Tech Stack:** TypeScript, Expo SDK 58 / React Native, three.js / React Three Fiber, Jest.

**Spec:** `docs/superpowers/specs/2026-12-13-special-moves-design.md`, including its "Calls made for the owner
to check".

## Global Constraints

- Each eligible animal gets a scheduled move every **2.5–6 minutes** (about 4 on average), seeded so the same seed replays the same.
- At most **one special move at a time per scene** (per `createMarineMotion`), at least **30 s** between the starts of
  any two. Flukes-up follows sound-outs, and porpoising follows its pod's schedule.
- The dolphins' existing high leap (`DOLPHIN_BREACH`) is **not** a special move. Its behaviour and tests stay as they are.
- A move starts only when its room checks pass: water depth, island clearance plus a margin, the frame, the view, and
  clearance from other animals **scaled by the mover's size**. Otherwise it waits up to a short window, then reschedules
  30–60 s later. Checks are never loosened.
- No world, depth or camera changes. The humpback breach is sized to fit, aiming for **half to two thirds** of the body clear.
- The great white's tuna hunt wins: no move starts unless `hunt.phase === 'normal'`.
- Every move eases in and out of the normal swim, with no snap in position, pitch, roll or rig angles.
- No per-frame allocations in the motion step or the rig. Splashes come from the existing pool.
- Determinism: everything runs on the fixed `STEP` clock, so 20 fps and 60 fps give the same moves.
- AGENTS.md: read https://docs.expo.dev/versions/v58.0.0/ before writing Expo-facing code. Little of this touches Expo APIs.
- Git: commit and push as you go on `claude/special-moves`. Open a PR and **never merge**. Commit trailer:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_017rDwtV6x3BzwvRCv2t8zxw`.

## Review Focus

1. **Stall watchdog during an in-place act.** A spy-hop, slap or somersault barely moves over the ground. `watch()` must
   not treat that as a stall and push it or turn it about mid-move. (Test in Task 5.)
2. **A move colliding with a dive, an arrival or a departure.** No move starts if a dive is due during its duration or
   the group is arriving or leaving. A started move keeps the animal up until it ends. (Test in Task 5.)
3. **Frame rate.** The same seed at 20 fps and 60 fps gives identical move starts. (Test in Task 5.)
4. **The small level-1 island and tight water.** With moves forced frequent, every move stays clear of the shore and
   inside the frame and view at levels 1 and 6. In tight water a move doesn't start rather than clip. (Tests in Tasks 5, 6 and 7.)
5. **The great white with a tuna school.** It never starts a move unless its hunt phase is `'normal'`. (Test in Task 6.)

---

### Task 1: Great white: faster, with bursts

**Files:**
- Modify: `src/lib/marine-motion.ts` (the `'great-white-shark'` entry in `MOVEMENT`)
- Test: `src/lib/__tests__/special-moves.test.ts` (create)

**Interfaces:**
- Produces: `MOVEMENT['great-white-shark'].pause` (an existing `Movement.pause` shape).

- [ ] **Step 1: Write the failing test** `great white cruises faster than the other big sharks but under the mako, and bursts`:

```ts
const gw = MOVEMENT['great-white-shark'];
expect(gw.cruise).toBeGreaterThanOrEqual(.56);
expect(gw.cruise).toBeLessThan(MOVEMENT['shortfin-mako'].cruise);
for (const other of ['tiger-shark', 'galapagos-shark', 'grey-reef-shark', 'bull-shark'] as const) expect(gw.cruise).toBeGreaterThan(MOVEMENT[other]?.cruise ?? 0);
expect(gw.surge).toBeGreaterThanOrEqual(.3);
expect(gw.pause).toBeDefined();
expect(gw.pause!.burst).toBeGreaterThanOrEqual(2);
expect(gw.pause!.slow).toBeGreaterThanOrEqual(.7); // a brief gather, not a hang
expect(gw.pause!.hold + gw.pause!.dash + 2).toBeLessThan(gw.pause!.every);
```

- [ ] **Step 2: Run it and confirm it fails:** `npx jest src/lib/__tests__/special-moves.test.ts`. It should FAIL on cruise.
- [ ] **Step 3: Change the entry.** Set cruise to about .57 and surge to about .35, and add `pause: { every: 38, hold: .8, slow: .75, burst: 2.3, dash: 1.8 }`.
  Tune by eye later. Keep the comment above the entry true.
- [ ] **Step 4: Run** the new test, plus `npx jest src/lib/__tests__/tuna-school.test.ts src/lib/__tests__/kelp-animals.test.ts`. All PASS.
  If the tuna hunt breaks, adjust `GREAT_WHITE_HUNT` (`src/lib/tuna-school.ts`) only as far as needed, and say so in the commit.
- [ ] **Step 5: Commit** "Great white: faster, with sudden bursts".

### Task 2: Rig inputs for the moves

**Files:**
- Modify: `src/lib/marine-rigs.ts`: the `SwimDrive` type, `RigState`, `poseCetacean`, `poseShark` (the spine loop and `TailUpper`) and `poseManta` (nothing new; `feed` already exists).
- Test: `src/lib/__tests__/marine-rigs.test.ts`

**Interfaces:**
- Produces, on `SwimDrive`, all optional with 0 unless set:
  - `arch?: number` (0..1): cetaceans' tail stock curls up and the flukes lift. The spine bones from `RearBody` back pitch up, totalling about 1.0 rad at 1, and the stroke fades to 20%.
  - `pec?: number` (-1..1): cetaceans' pectoral slap. A positive value raises `PectoralL` (lift about 1.4 rad), a negative one raises `PectoralR`, and the magnitude is how high.
  - `lobtail?: number` (-1..1): cetaceans' fluke slap. It drives the tail stock's pitch directly (+1 up, -1 down, about ±.8 rad summed over `TailBase` and `Tail`) in place of the stroke.
  - `whip?: number` (0..1): sharks' tail-whip. `TailBase`, `Tail` and `TailUpper` pitch up and forward, totalling at least 1.8 rad at 1, and the lateral stroke fades to 10%.
- Inputs are eased inside the rig: each eases toward its drive value at a rate of about 6/s, so a step change never snaps a bone.

- [ ] **Step 1: Write the failing tests:**
  - `with none of the move inputs set, every rig poses exactly as before`: for every model in `ALL`, sample `CRUISE` and `{ ...CRUISE, arch: 0, pec: 0, lobtail: 0, whip: 0 }` and expect identical rotations (`toEqual`).
  - `a whale arches its flukes up, raises a flipper and slaps its flukes`: on `humpback-whale`, after 2 s of `update` at `arch: 1`, `segmentPitch(pose)[4] > .8`. After 2 s at `pec: 1`, `PectoralL[0]` is past 1.2 in magnitude and `PectoralR` is unchanged from cruise within .05. With `pec: -1`, the reverse. Driving `lobtail` from -1 to 1 swings the summed `TailBase+Tail` pitch by more than 1.2 rad.
  - `a thresher whips its tail over its back`: on `thresher-shark`, after 1.5 s of `update` at `whip: 1`, the summed pitch of `TailBase`, `Tail` and `TailUpper` exceeds 1.8 rad.
  - `move inputs ease in`: a step from 0 to 1 of any input changes no bone by more than .25 rad in one 1/60 s update.
- [ ] **Step 2: Run** `npx jest src/lib/__tests__/marine-rigs.test.ts`. The new tests FAIL.
- [ ] **Step 3: Implement.** Add the four fields to `SwimDrive` with doc comments in the file's style, eased state on `RigState`
  (`arch`, `pec`, `lobtail`, `whip`), and their effects in `poseCetacean` and `poseShark`. Zero must leave every expression exactly
  as today: guard with `if (s.arch)` and the like, or multiply terms that are exactly 0. That keeps the first test bit-identical.
- [ ] **Step 4: Run** `npx jest src/lib/__tests__/marine-rigs.test.ts`. All PASS.
- [ ] **Step 5: Commit** "Rigs: a whale's arch, flipper and fluke slaps, and a thresher's tail-whip".

### Task 3: Leap configs: twist, landing and trigger

**Files:**
- Modify: `src/lib/breach.ts`
- Test: `src/lib/__tests__/breach.test.ts`

**Interfaces:**
- Produces:
  - `export type BreachConfig = typeof DOLPHIN_BREACH & { twist?: number; land?: 'nose' | 'side' | 'flat'; trigger?: 'breath' | 'depth'; repeat?: readonly [number, number] }`. The extra fields are optional. A missing `land` is `'nose'`, a missing `trigger` is `'breath'`, and a missing `repeat` is one leap.
  - New exported configs, each spreading `DOLPHIN_BREACH` and overriding fields:
    - `HUMPBACK_BREACH`: `land: 'side'`, `twist` about 1.6, `apex` about .45, `length` about .4 (steep), `air` about 1.4, `water` about 1.6, bigger gaps and splash.
    - `ORCA_BREACH`: `land: 'side'`, `twist` about 1, `apex` about .5, `length` about .5.
    - `GREAT_WHITE_BREACH`: `trigger: 'depth'`, `land: 'side'`, `twist` about .8, `apex` about 1.2, `length` about .6, `build` about 2.4.
    - `MANTA_LEAP`: `trigger: 'depth'`, `land: 'flat'`, `apex` about .5.
    - `PORPOISE`: `apex` about .18, `air` about .45, `length` about .7, `build` about .5, `reentry` about .9, `repeat: [3, 6]`, `chance: 0`.
  - `export function breachAirPitch(config: BreachConfig, s: number): number | null`: the pitch to hold at share `s` of the air (rad, positive nose-down).
    - `land: 'flat'`: eased from the exit's nose-up to level by the apex, and level through the landing.
    - `land: 'side'`: it holds near the exit pitch through the first half, so the body stays steep at the apex as a real breach does, then falls back to about −.3 by the landing.
    - `'nose'` (the default): null, so pitch follows the path as today.
  - `export function breachClear(config: BreachConfig, length: number): number`: the share of a body of `length` above the surface at the apex, `min(1, (apex + length / 2 * sin(exit)) / length)`, where `exit = atan2(4 * apex, config.length)` is the exit's steepness. It applies to `'side'` and `'flat'` leaps.
  - `export function breachRoll(config: BreachConfig, stage: BreachStage, s: number): number`: the twist's roll at share `s` of a stage. It is 0 through `build`, eases to `twist` through `air`, holds through the first half of `reentry`, then eases back to 0.
- The splash strength stays 0..1. Size is added in Task 8.

- [ ] **Step 1: Write the failing tests:**
  - `the new leaps keep the dolphin's smooth arc`: for each new config, the existing kink check (the first test's method) passes.
  - `a humpback breach clears half to two thirds of its body, and a great white clears the water`: `breachClear(HUMPBACK_BREACH, 2 * MOVEMENT['humpback-whale'].halfLength)` is in [.5, .67], and `breachClear(GREAT_WHITE_BREACH, 2 * MOVEMENT['great-white-shark'].halfLength)` ≥ .95.
  - `twist and landing`: `breachRoll(HUMPBACK_BREACH, 'air', 1)` equals `HUMPBACK_BREACH.twist`. `breachRoll(..., 'reentry', 1)` is 0. `breachRoll(DOLPHIN_BREACH, s, t)` is 0 everywhere. `breachAirPitch(MANTA_LEAP, .5)` is near 0, `breachAirPitch(HUMPBACK_BREACH, .4)` is below −1 (steep, nose up), and `breachAirPitch(DOLPHIN_BREACH, .5)` is null.
  - `the dolphins' leap is unchanged`: `DOLPHIN_BREACH` has no `twist`, `land`, `trigger` or `repeat`. All existing breach tests still pass untouched.
- [ ] **Step 2: Run** `npx jest src/lib/__tests__/breach.test.ts`. The new tests FAIL.
- [ ] **Step 3: Implement** the type, the configs and the two helpers. Numbers are starting points and are tuned by eye in Task 9.
- [ ] **Step 4: Run.** All PASS.
- [ ] **Step 5: Commit** "Leaps: humpback, orca, great white, manta and porpoising configs".

### Task 4: Acts and the schedule

**Files:**
- Create: `src/lib/special-moves.ts`
- Test: `src/lib/__tests__/special-moves.test.ts`

**Interfaces:**
- Produces:
  - `export type ActId = 'tail-slap' | 'pec-slap' | 'flukes-up' | 'spy-hop' | 'tail-whip' | 'somersault'`.
  - `export type LeapMove = 'humpback-breach' | 'orca-breach' | 'great-white-breach' | 'manta-leap' | 'porpoise'`.
  - `export type MoveId = ActId | LeapMove`.
  - `export type ActPose = { lift: number; pitch: number | null; roll: number; speed: number; arch: number; pec: number; lobtail: number; whip: number; feed: number }`.
    - `lift` is height relative to where the act anchors (units).
    - `pitch` is an absolute body pitch override (rad, **positive nose-down**, as `animated-marine.tsx` applies it), or null to keep the motion's own.
    - `roll` is added to its bank (rad).
    - `speed` is a share of cruise.
  - `export type Act = { duration: number; anchor: 'surface' | 'depth'; room: { water: number; up: number }; splashes: readonly { at: number; strength: number }[]; pose(t: number, out: ActPose): ActPose }`.
    - `water` is the depth it needs under it (units) and `up` how far above its depth it rises.
    - `pose` writes into `out`: no allocation. At `t = 0` and `t = duration`, every field is neutral (lift 0, pitch null, roll 0, speed 1, rig inputs 0), so acts start and end without a snap.
  - `export const ACTS: Record<ActId, Act>`:
    - `tail-slap`: at the surface, head down. `pitch` about +.5, and `lobtail` swinging 2–4 slaps, each with a splash at the slap's bottom.
    - `pec-slap`: at the surface, `roll` about ±1.4 onto its side, `pec` raised then slapped 2–3 times, with splashes.
    - `flukes-up`: `pitch` easing to about +1.15 and `arch` to 1 over ~1.2 s, held ~2 s while the dive takes it down, then eased off. One small splash as the flukes go under.
    - `spy-hop`: at the surface, `pitch` to −π/2 (vertical), `lift` raising the head clear (about .35 × body length), held 2–3 s with `speed` 0, then sinking back.
    - `tail-whip`: at depth, `speed` 1.5 for 1 s, then a brake to .3. `pitch` about +.4 as `whip` goes 0 → 1 → 0 over ~0.6 s, then it recovers.
    - `somersault`: at depth, `speed` about .2, `feed` 1, and `pitch` going 0 → −2π per loop (backward: nose up and over) for 2–4 loops. `up` is the loop's height, about 1.6 × half-length. The pitch is published modulo 2π so the end matches the start.
  - `export const SPECIAL_MOVES: Partial<Record<MarineModel, readonly MoveId[]>>`:
    - humpback: breach, tail-slap, pec-slap.
    - sperm whale: none scheduled (it gets flukes-up only, from its sound-outs).
    - orca: spy-hop, orca-breach.
    - bottlenose, common and spinner dolphins: porpoise.
    - great white: great-white-breach.
    - thresher: tail-whip.
    - reef and oceanic manta: somersault, manta-leap.
    - Munk's devil ray: whatever its model maps to, only if that is a manta model.
  - `export const FLUKES_UP: readonly MarineModel[] = ['humpback-whale', 'sperm-whale']`.
  - `export const SCHEDULE = { every: [150, 360] as const, gap: 30, window: 6, retry: [30, 60] as const }`.
  - `export function nextMoveIn(lane: number, count: number, seed: number): number`: seconds to the next scheduled move, in `SCHEDULE.every`, from `variation(lane * k + seed * j, count)` (steering.ts). Deterministic.
  - `export function pickMove(model: MarineModel, lane: number, count: number, seed: number): MoveId | null`: which of the species' moves comes next. Weighted: a breach is rarer than a slap for the humpback (about 1 in 3), and a breach rarer than a spy-hop for the orca (about 1 in 4).

- [ ] **Step 1: Write the failing tests:**
  - `every act starts and ends neutral`: for each act, `pose(0)` and `pose(duration)` give lift 0, pitch null, roll 0, speed 1 and rig inputs 0.
  - `every act is smooth`: sampled at 1/120 s, no field jumps by more than 0.15 per sample, comparing pitch modulo 2π.
  - `acts stay in range`: |pec|, |lobtail| ≤ 1; arch, whip and feed in [0, 1]; speed in [0, 2].
  - `the schedule is rare and replayable`: 1000 draws of `nextMoveIn` all fall in [150, 360] with a mean in [220, 290]. The same arguments give the same value, and another seed gives a different sequence.
  - `who does what`: `SPECIAL_MOVES` matches the spec's table exactly, and dolphins have only `porpoise`.
  - `acts never allocate`: calling `pose` 10,000 times with one reused `out` returns that same object.
- [ ] **Step 2: Run** `npx jest src/lib/__tests__/special-moves.test.ts`. The new tests FAIL.
- [ ] **Step 3: Implement** `special-moves.ts`. It depends only on `steering.ts`'s `variation`, the `MarineModel` type and `MOVEMENT` sizes. Build curves from `smoothstep`, as `marine-motion.ts` does.
- [ ] **Step 4: Run.** All PASS.
- [ ] **Step 5: Commit** "Special moves: the acts and their schedule".

### Task 5: The motion runs acts (scheduler, room, pose)

**Files:**
- Modify: `src/lib/marine-motion.ts`:
  - the `Animal` type: add `move: { id: MoveId; since: number; act: Act | null } | null`, `nextMove: number` (scene time of its next scheduled move) and `moveCount: number` (moves drawn so far, for `nextMoveIn` and `pickMove`);
  - scene state: add `lastMoveStart` and `moving`;
  - `advance()`: call `considerMove(a)` and `progressMove(a)` next to `considerLeap` and `progressLeap`;
  - `rise()`: the act's lift on its anchor;
  - `settleHeight()`: the pitch override;
  - `roll()`: the act's roll;
  - `watch()`: skip an animal while `a.move` is set;
  - `publish()`: the rig inputs on the pose;
  - `inspect()`: return `move`;
  - options: `moves?: { rate?: number; only?: MoveId[] }`, for tests and recordings (rate divides the intervals).
- Modify: the `MarinePose` type: add optional `arch`, `pec`, `lobtail`, `whip`, `feed`.
- Modify: `src/components/home/three/swim-rig-driver.ts` `swimDrive()`: copy `arch`, `pec`, `lobtail` and `whip` onto the drive. Set `out.feed = Math.max(feeding(moment), pose.feed ?? 0)`.
- Test: `src/lib/__tests__/special-moves.test.ts`

**Interfaces:**
- Consumes: `ACTS`, `SPECIAL_MOVES`, `SCHEDULE`, `nextMoveIn` and `pickMove` (Task 4), and the `SwimDrive` fields (Task 2).
- Produces:
  - `motion.inspect(lane).move: { id: MoveId; since: number } | null`;
  - the pose fields above;
  - `function moveFits(a: Animal, room: { water: number; up: number; reach: number }, heading: number): boolean`, reusing `leapFits`'s island, frame, view and water checks along `reach`. Animal clearance is `(o.base.halfLength + o.base.halfWidth) / 2 + a.base.halfLength * .6 + .3`, so it scales with size;
  - the scene rules: one move at a time, `SCHEDULE.gap` between starts, `hunt.phase === 'normal'`, settled, not leaping, no dive due within the act's duration, not arriving or departing.
- Leap moves (`LeapMove`) are only scheduled here. Until Task 6 lands, a picked leap move is skipped and rescheduled after `SCHEDULE.retry`. Task 6 starts them.
- Surface acts (`tail-slap`, `pec-slap`, `spy-hop`) wait for the top of the animal's next breath and extend its hold while they run. Depth acts start when their room fits.
- `flukes-up` starts on its own, without scheduling, as a sounder's sound-out begins (`FLUKES_UP`). It doesn't count toward `SCHEDULE.gap`, but it is skipped if another move is running.

- [ ] **Step 1: Write the failing tests.** Each runs a scene with `createMarineMotion(members, level, { seed, moves: { rate: 8 } })` at 20 fps and records `inspect(lane).move` starts, as `breach.test.ts`'s `watch` does with leaps:
  - `each act happens, eased in and out`: tail-slap and pec-slap on a humpback, spy-hop on an orca, tail-whip on a thresher, somersault on a reef manta, and flukes-up on a humpback and a sperm whale over 1200 s. Each happens at least twice. Pitch, bank and y never jump by more than .2 between frames.
  - `acts keep their room`: during every act, at levels 1 and 6, the shore distance is above `islandClearance` (minus .15), `frame().edge` is below 1.12, the view height is below .75, and every other visible animal is beyond `halfWidth + .26`.
  - `one move at a time, 30 s apart`: in a scene with a humpback, an orca, a thresher and a reef manta, there are never two `move`s at once, and starts are at least 30 s apart (rate 1, 3600 s).
  - `rare at the real rate`: at rate 1 over 3600 s, a lone humpback starts between 6 and 24 scheduled moves.
  - `the same at any frame rate, another with another seed`: start times at 20 and 60 fps are equal, and seed .81 differs from .37.
  - `the stall watchdog leaves a move alone`: `motion.unstuck()` counts do not rise during any act (compare before and after each).
  - `no move by a dive, arriving or leaving`: at every act frame, `dive(lane).depth === 0` (flukes-up excepted: it leads the dive) and the group is settled.
- [ ] **Step 2: Run** `npx jest src/lib/__tests__/special-moves.test.ts`. The new tests FAIL.
- [ ] **Step 3: Implement** in `marine-motion.ts` following the interfaces above. Keep each new function small with a doc comment in the file's style. The act's speed multiplies the `target` in `advance()` with `response` 2. While an act's `pitch` is non-null, `settleHeight` eases toward it with `PITCH_EASE.flying`, interpolated in `publish()` the short way, as a barrel roll's spin is. A somersault's pitch goes through `wrap`.
- [ ] **Step 4: Run** the new tests, then the regression set: `npx jest src/lib/__tests__/breach.test.ts src/lib/__tests__/marine-rigs.test.ts src/lib/__tests__/tuna-school.test.ts src/lib/__tests__/swim-depth.test.ts src/lib/__tests__/open-ocean.test.ts src/lib/__tests__/kelp-animals.test.ts src/lib/__tests__/volcanic-animals.test.ts`. All PASS.
- [ ] **Step 5: Commit** "Motion: special moves run on the scene's schedule".

### Task 6: Scheduled leaps (humpback, orca, great white, manta)

**Files:**
- Modify: `src/lib/marine-motion.ts`:
  - `Movement` already has `breach?`. Add `leaps?: Partial<Record<LeapMove, BreachConfig>>` to `Movement`, set on the four species.
  - `considerLeap`: for a scheduled leap move, use that config. `'breath'` waits for the breath to start, as now. `'depth'` starts once `leapHeading` finds a heading, with no breath needed.
  - `progressLeap` and `rise`: use the leap's own config, stored on `Leap` as `config: BreachConfig`, not `a.m.breach`.
  - `roll()`: add `breachRoll(config, stage, s)`.
  - `settleHeight()`: use `breachAirPitch` when non-null.
  - `leapFits`: the animal-gap term scales with size for the new leaps. The existing dolphin term is unchanged.
- Test: `src/lib/__tests__/special-moves.test.ts`

**Interfaces:**
- Consumes: the Task 3 configs and helpers, and the Task 5 scheduler (a scheduled `LeapMove` hands over to `considerLeap`).
- Produces: `inspect(lane).leap` for these leaps, carrying `config` and the existing stage fields.

- [ ] **Step 1: Write the failing tests:**
  - `each scheduled leap happens and completes`: humpback, orca, great white, reef manta and oceanic manta at `moves: { rate: 8 }` over 1500 s on `flatSeabed(6)`. Each flies at least twice and every airborne leap reaches `'reentry'`.
  - `leaps keep their room`: the `breach.test.ts` room test pattern for these species at levels 1 and 6, using each config's `islandMargin`, `frameEdge` and `view`.
  - `the twist and the landing show`: a humpback's |bank| exceeds 1.2 at some frame in every flown leap. A manta's pitch stays within ±.35 through `air`.
  - `the hunt wins`: a great white with `school: true` over 1800 s at rate 8 never has a `move` or a leap while `motion.hunt(lane).phase !== 'normal'`.
  - `dolphins still leap as before`: the leap starts from `breach.test.ts`'s "rare" test (seed .37, 20 fps) are unchanged. Run that file.
- [ ] **Step 2: Run.** The new tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the new tests and the Task 5 regression set. All PASS.
- [ ] **Step 5: Commit** "Leaps: the humpback, orca and great white breach, and the manta's belly-flop".

### Task 7: Porpoising

**Files:**
- Modify: `src/lib/marine-motion.ts`:
  - A scheduled `porpoise` on a dolphin pod's leader starts a bout: the pod's pace rises to about 1.5× cruise.
  - Each member makes `repeat` leaps with `PORPOISE`, chained: `reentry` goes straight into the next `build`. Members are offset by ~0.3 s.
  - During a bout, the one-leaper-per-group rule is lifted for `PORPOISE` leaps only.
  - Room is checked for the whole bout's path (`repeat[1] × (length + runOut)`) before it starts.
- Test: `src/lib/__tests__/special-moves.test.ts`

**Interfaces:**
- Consumes: `PORPOISE` (Task 3), the scheduler (Task 5) and the leap config on `Leap` (Task 6).

- [ ] **Step 1: Write the failing tests:**
  - `a pod porpoises together`: a bottlenose pod of 4 at rate 8 over 1500 s on `flatSeabed(6)`. At least one bout where ≥3 members each fly ≥3 low leaps within 10 s. Apex height above the surface is below `PORPOISE.apex + .05`.
  - `porpoising keeps its room`: as in Task 6's room test, at levels 1 and 6.
  - `the high leap is untouched`: `breach.test.ts` passes unchanged.
- [ ] **Step 2: Run.** FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the new tests, `breach.test.ts` and the regression set. PASS.
- [ ] **Step 5: Commit** "Dolphins: porpoising bouts".

### Task 8: Bigger splashes for big bodies

**Files:**
- Modify: `src/lib/marine-motion.ts` `splash()`: add a `size = 1` parameter, stored on the pool record as `size`. Leaps and acts pass size from the body: `clamp(a.hull.length / 1.9, 1, 2.2)`. Breath rings keep 1.
- Modify: `src/components/home/three/marine-splashes.tsx`: scale the ring radius and the droplets' throw height by the record's `size`, without changing the instance count.
- Test: `src/lib/__tests__/special-moves.test.ts`

- [ ] **Step 1: Write the failing test** `a whale's landing throws a bigger splash than a dolphin's`: the humpback breach re-entry splash has `size > 1.5`, and the dolphin re-entry has `size === 1`. The pool length is still `SPLASH_POOL`.
- [ ] **Step 2: Run.** FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the new test and `breach.test.ts` (its splash tests). PASS.
- [ ] **Step 5: Commit** "Splashes: a whale's landing throws more water".

### Task 9: Tune by eye, document, and check the whole suite

**Files:**
- Modify: the numbers in `src/lib/breach.ts` and `src/lib/special-moves.ts`, from what the recordings show.
- Modify: `docs/marine-navigation.md`: add a "Special moves" section listing each move, its species, its trigger, its rarity and the files involved.
- Modify: `docs/tuna-school.md`: one line saying no special move starts while the great white hunts.
- No new test files.

- [ ] **Step 1: Record each move** in the app on the normal scene camera, using `moves: { rate: 20, only: [id] }` passed through a dev-only query flag. Follow the project's existing in-app capture flow (the side-by-side capture script used for the marine models). Do not ship the flag on by default.
- [ ] **Step 2: Compare** each clip with reference footage of the real animal. Adjust heights, angles, durations and splash sizes. Check the Global Constraints by eye: no clipping, no snaps.
- [ ] **Step 3: Send the clips to the owner** (SendUserFile) for review.
- [ ] **Step 4: Check speed.** Time 600 s of the Open Ocean's full cast (level 6) on main and on this branch with the same seed. The step loop's total time stays within 5%. Compare the lite tier before and after on the in-app performance badge.
- [ ] **Step 5: Run the full suite:** `npx jest`. The only failures are the 6 already failing on main (mesh-fresh, ocean-pack-shipped, ocean-version, seabed-bake-explorer, seabed-bake-islands, seabed-bake-reef). `npx tsc --noEmit` is clean.
- [ ] **Step 6: Commit** the tuning and docs, push, and open the PR (with the gh CLI) listing each move, the test results and the calls from the spec. Do not merge.
