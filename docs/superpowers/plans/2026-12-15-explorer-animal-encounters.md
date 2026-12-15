# Explorer animal encounters implementation plan

> **For agentic workers** Use superpowers:executing-plans to implement this plan task by task. Checkboxes track each step.

**Goal** Give the first five animal groups a recognisable tap response in a wider, calmer shot.

**Architecture** Keep the selected animal's preparation and move on the marine simulation clock. Send discrete behaviour changes through the pose board. Let the existing camera spring read shot information from the selected swimmer.

**Tech stack** Expo SDK 58, React Native, TypeScript, Three.js, Jest and tsx.

**Spec** [Approved design](../specs/2026-12-15-explorer-animal-encounters-design.md)

## Global constraints

Keep the passive ocean unchanged, maintain clearance through landing and preserve manual controls, pause and Reduce Motion. Use no new dependencies or per-frame React updates. Keep the eight-second cooldown and four-second maximum preparation. The shared checkout contains earlier uncommitted work. Leave changes together for review and avoid staging unrelated files.

## Review focus

1. A shallow dip must leave the entire body clear of the bottom.
2. Aborts and rapid taps must not replay an abandoned request.
3. A new swimmer in a reused lane must not inherit preparation.
4. A rotating phone and a tall card must leave room for the selected animal.
5. A missed leap must not count as a successful first display.

### Task 1 — Motion

Files in src/lib include encounters.ts, marine-motion.ts, breach.ts and __tests__/encounters.test.ts. Add scripts/verify-encounters.ts for the repeatable habitat checks.

- [ ] Run the new cases with Jest. Expect a forced breath, a great white launch, a cancellation and a second distinct display to fail before the change.
- [ ] Extend encounter(lane, notify?) to use the actual occupant, bounded steering and checked alternatives. Add cancelEncounter() for uncommitted requests. Apply an adaptive approach to tapped leaps and use the same geometry in validation and playback. Track launch separately from preparation.
- [ ] Verify finite poses, clearance, abort, lane reuse, cooldown and variety. Replay 100 trials for each species in isolation and in the demo population, scoring completion with the thresholds in the spec. Run node --import tsx scripts/verify-encounters.ts.

### Task 2 — Camera

Files in src/lib include explorer-view.ts and __tests__/explorer-view.test.ts. Update src/components/home/three/marine-swimmers.tsx to publish framing information.

- [ ] Add cases for width, height, occupied space and settling. Verify the old 45% framing fails.
- [ ] Add followInsets(top, bottom) and a move flag on FollowTarget. Fit the animal at min(0.28w, 0.55h) and during a move at min(0.22w, 0.40h). Offset the spring to the clear region, frame the landing and damp vertical movement.
- [ ] Run the explorer-view suite including reduced motion, resizing and manual interruptions.

### Task 3 — Screen and verification

Change src/app/(tabs)/explore.tsx, src/components/home/meet-card.tsx, the pose board, marine-swimmers.tsx and docs/island-explorer.md. Cover the flow in src/components/home/__tests__/explore-screen.test.js and sanctuary-scene.test.js.

- [ ] Verify that switching subjects and losing focus cancel preparation, that the compact card still exposes both actions and that only an actual response replaces the memory.
- [ ] Wire notification and cancellation through mounted listeners, measure the card and account for controls. Keep Home and call-ins passive.
- [ ] Run the screen, motion and camera suites, tsc --noEmit, npm run lint, git diff --check and expo export --platform all. Review the live preview and document the results and any unavailable device checks.
