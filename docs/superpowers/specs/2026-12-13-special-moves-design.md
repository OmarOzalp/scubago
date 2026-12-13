# Special moves: breaches, slaps, spy-hops and tail-whips

**Date:** 2026-12-13. **Status:** design, awaiting approval.

## Why

The swimming rework (PR #35) got every species' everyday gait right. The owner held back "special events like
breaching" until that was done. Now they want the big animals to do the things people go out to see them do,
and they want the great white to feel fast. The goal is an ocean that occasionally surprises you, not one that
loops through tricks.

## What the owner chose

Seven moves, all **rare, like real life**: each animal does one every few minutes, so spotting one feels special
(the dolphins' existing leap already works this way).

| # | Move | Who | What it looks like |
| --- | --- | --- | --- |
| 1 | **Breach** | humpback whale | From a breath, it drives up nearly vertically. About two thirds of its body clears the water, it twists onto its side or back, and it crashes down with a big splash. |
| 1b | **Tail slap and pectoral slap** | humpback whale | At the surface. Tail slap: head down, it lifts its tail stock and slaps its flukes on the water 2–4 times. Pectoral slap: it rolls onto its side, raises one long flipper and slaps it down 2–3 times. Each slap splashes. |
| 2 | **Flukes up** | humpback, sperm whale | As a deep dive (a "sound-out") begins, it arches, tips nose-down steeply and lifts its flukes clear of the water as it goes under. |
| 3 | **Spy-hop** (and an occasional breach) | orca | It rises vertically until its head is out of the water to the eyes, holds 2–3 s while turning slowly, then sinks back. Rarer than the spy-hop: a breach like the humpback's, smaller and quicker. |
| 4 | **Porpoising** | bottlenose, common and spinner dolphins | During a fast travelling bout, the pod makes low, quick leaps one after another (3–6 each), together. This is in addition to the high leaps they already do. |
| 5 | **Fast, with bursts, and a breach** | great white shark | Faster cruising, sudden bursts of speed, and, rarely, an ambush breach: it sinks deep, then rockets up nearly vertically and clears the water completely before falling back. Not tied to breathing. |
| 6 | **Tail-whip** | thresher shark | It speeds up, brakes, dips its head and whips its long upper tail lobe forward over its head, then recovers and swims on. |
| 7 | **Somersaults and leaps** | reef and oceanic mantas | Somersaults: feeding, with lobes unfurled, it loops backward 2–4 times in place. Leap: it jumps clear of the water and belly-flops back with a big flat splash. Not tied to breathing. |

## Goals

- Each of the seven moves happens, reads clearly from the scene camera and matches reference footage of the
  real animal.
- **Rare:** an animal does a special move on average every few minutes (porpoising bouts and flukes-up follow
  their own triggers, below). Never two special moves at once in one scene, and a short gap between any two.
- Moves start only where there is room for the whole move and the animal is in clear view. This uses the same
  kind of checks the dolphin leap makes today: water depth, island clearance, the frame, the view and nearby
  animals.
- The great white cruises faster than today and has sudden bursts.

## Non-goals

- No new animals or props: no seals for the great white, no bait ball for the thresher, no plankton for the mantas.
- No tap-to-trigger and no sound effects.
- No new models. The remaining shared reef-fish models come later.
- Not the island bands in the zoomed-out explorer or the six failing test files. Those are the next piece of work
  after this one.

## Anti-goals (a failure even if it technically works)

- A move that clips into an island, the seabed or another animal, or leaves the frame.
- Moves frequent enough to feel like a loop.
- Jitter or a snap at the start or end of a move. Every move eases in and out of the normal swim.
- Breaking today's swimming: the existing marine-motion, rig and tuna-school tests keep passing, and the
  dolphins' current leap behaves as before.
- A frame-rate drop on the lite tier.

## How it works today (what this builds on)

- `src/lib/breach.ts`: the dolphin leap (`DOLPHIN_BREACH`): a run-up, a ballistic arc with a fixed heading,
  a nose-first plunge, its room checks and splash strengths. It is triggered by a breath.
- `src/lib/marine-motion.ts`: per-species `Movement` settings with existing occasional behaviours: `breathe`
  and `blow`, `sounds` (deep dives on every second dive cycle), `breach`, `pause` (slow, then dash), `barrel`
  (a sea lion's roll), and the great white's hunt of the tuna school (`GREAT_WHITE_HUNT`, only where a school swims).
- `src/lib/marine-rigs.ts`: the bones and the per-frame `SwimDrive` inputs (`effort`, `turn`, `climb`, `air`,
  `thrust`, `feed`, `sail`…). Cetaceans have `PectoralL/R` and fluke bones, sharks have `TailUpper`, and mantas
  have wing chains and cephalic lobes.
- `src/components/home/three/animated-marine.tsx` and `swim-rig-driver.ts`: turn a pose into a drive each frame.
  `marine-splashes.tsx` draws splashes and blows.

## Approaches

**A. Extend the leap, and add in-place moves alongside it (picked).**
- Leaps (humpback, orca, great white, manta, porpoising) become more `breach.ts` configs. They gain the few
  fields they need: a twist in the air, how steep the exit is, how it lands (nose-first, on its side, flat),
  what triggers it (a breath, or a timer from depth) and repeats (porpoising).
- The in-place moves (tail and pectoral slaps, flukes-up, spy-hop, tail-whip, somersault) are short timed
  "acts", each a small timeline of height, pitch, roll, speed and rig inputs. They sit beside the existing
  `pause` and `barrel`.
- One small scheduler gives the rarity, one-at-a-time and in-view rules to both.
- Why: it reuses the leap code's room, view and splash handling, which is tested. Each move stays small, and the
  working dolphin leap is left alone.

**B. One general "special moves" engine.** Every move, the dolphin leap included, becomes data in one module of
keyframed timelines. Adding moves later would be cheaper, but it rewrites a working, tested leap and makes a
bigger up-front change for no visible gain now.

**C. Animate the moves in the renderer only.** The body keeps to its path while the rig plays the move. This is
cheap for a slap or a whip, but a breach, a spy-hop or a somersault changes height and position, so the simulation's
clearance and frame checks have to know about them. It's ruled out as the main approach; A uses rig inputs for the
parts that are only drawn.

## Design (approach A)

- **Leaps** (`breach.ts`): a config per leaping species, built from `DOLPHIN_BREACH`'s shape.
  - New fields: `twist` (roll through the air, rad), an exit steepness, `land` (`'nose' | 'side' | 'flat'`,
    which sets the reentry pose and splash), `trigger` (`'breath'` for the whales and dolphins, `'depth'` for the
    great white and mantas, run off the scheduler) and, for porpoising, a repeat count range with the pod
    leaping in rhythm.
  - The dolphins' current config and behaviour stay as they are.
- **Acts** (a small new module beside `breach.ts`): each act is a duration and eased curves for height offset,
  pitch, roll, speed share and rig inputs, plus splash cues at set moments.
  - Spy-hop and somersault need a pitch the motion sets directly (vertical, and a full loop), rather than one
    worked out from climbing.
  - Flukes-up runs at the start of a sound-out, not off the scheduler: humpbacks and sperm whales do it on most
    deep dives, and sound-outs are already rare.
- **Rig inputs** (`SwimDrive`): new optional inputs, all 0 unless set:
  - an arch (tail stock up, flukes lifted);
  - a pectoral raise for each side (the pectoral slap);
  - a fluke slap (lobtail);
  - a tail-whip (the thresher's upper lobe swung forward over its head).
  The mantas' somersaults reuse `feed` for the unfurled lobes.
- **Scheduler:**
  - Per animal: a rolled interval of a few minutes between its scheduled moves.
  - Per scene: one move at a time, and a gap of tens of seconds between any two.
  - A move starts only once its room and view checks pass, and waits a short window for that before giving up
    on this turn.
  - Seeded like the rest of the motion, so a scene replays the same.
- **Great white speed:** a higher cruise and bigger surges, plus occasional bursts using the existing `pause`
  dash. The mako stays the fastest shark by a margin the builder judges. The tuna hunt's settings are adjusted
  only if the faster cruise breaks them.
- **Splashes:** reuse the splash pool, with stronger and wider splashes for whale landings, slaps and the manta's
  belly-flop.

## Calls made for the owner to check

A reviewer read this design as its builder would. These are the answers to what it asked. All are my calls unless
the owner says otherwise.

- **How often, in real time.** Each eligible animal does a scheduled move every 2.5–6 minutes (about 4 on
  average). A scene allows one move at a time, with at least 30 s between any two. So a scene with several of
  these animals (the Open Ocean has humpbacks, dolphins and mantas) shows something about once a minute, while
  each animal stays rare. Flukes-up follows the sound-outs, and porpoising follows fast travelling bouts.
- **The humpback breach fits the scene; the scene doesn't change.**
  - A humpback is about 3 units long, so a breach with two thirds of its body out would rise about 2 units.
  - There are no world, depth or camera changes. The breach is sized to the room the scene really has: as much of
    the body as fits clears the water (aiming for half to two thirds), and the whole leap stays in view.
  - The frame and clearance rules are never loosened. If a check fails, the whale breathes normally that time.
- **Clearance scales with size.** The gap a move keeps from other animals grows with the mover's footprint, so a
  whale landing on its side needs the space a whale needs. A big move starts only when no large animal is near.
- **"One at a time" means per scene.** Each scene runs one motion (`createMarineMotion` in `marine-swimmers.tsx`),
  so the scheduler lives inside it and is seeded with it. Separate islands are separate scenes.
- **Manta leaps.** The flat landing is a `land` variant of the leap, sharing `breach.ts`. A leap happens wherever
  its water-depth check passes, so it is naturally rarer, or absent, over the Coral Reef's shallow shelf. No
  special case for each island.
- **The great white's hunt wins.** No special move starts while it is stalking or charging the tuna school, just
  as `pause` already waits for the hunt. Bursts and the breach run only in its normal phase.
- **Large pitch angles.** The renderer applies the motion's pitch directly (`rotation.set(pitch, heading, bank,
  'YXZ')`) without clamping, so a vertical spy-hop and a full loop draw as they are. Anything in the rig driver
  that assumes a small pitch is the builder's to handle.
- **Frame rate.**
  - The moves add no per-frame allocations, and nothing new is drawn apart from extra splashes from the existing pool.
  - The check: the simulation's step time on the motion survey stays within a few percent of main's, and the lite
    tier is compared before and after with the in-app performance badge.

## Checking it

- **Tests:** in a long simulation, each move happens, at a rate within its bounds. During every move the animal
  stays in its water and frame and clear of other animals. Two moves never overlap in a scene. Rig inputs stay in range.
- **By eye:** each move is recorded in the app from the normal scene camera. The recordings are compared with
  reference footage and sent to the owner, who has offered to watch real-animal videos and say what looks wrong.

## Left to the builder

The exact numbers: intervals, heights, angles, durations and splash sizes, tuned against reference footage.
Also: how each in-place act blends with breathing and diving, whether Munk's devil ray (if it uses the manta's
model) also leaps, the file and test layout, and the order the moves are built in. Humpback breach and the great white come first,
because they are the most visible.
