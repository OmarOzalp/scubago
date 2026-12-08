# Ambient life: wind, reef fish, anemones and roaming reef animals

The islands used to look like a still diorama. The water moved round them, but the palms stood rigid, the lagoon was
empty between the diver's own animals, and the reef's cuttlefish turned on the spot. This page covers what moves on
and round the islands that is not one of the diver's species, and what each piece costs. All of it runs on the
island's water clock (`uOceanTime`), so Reduce Motion and a paused scene still it with the water. None of it is
tappable, counted with the animals, or named in the scene's label.

## Wind

`src/components/home/three/coast-material.ts` gives every coast's flat, vertex-coloured solid the wind, in the vertex
shader (`COAST_SWAY_GLSL`, after `#include <begin_vertex>`). The coasts' geometry is not touched, so nothing is baked
again (`assets/baked/mesh` and `mesh-fresh.test.ts` are unchanged).

- **Gusts.** Gusts roll across each island the way the volcano's steam drifts (`WIND.way`). Each crown swings in them,
  and its leaflets flutter at the tips (`WIND`).
- **What moves is told by height alone.** Nothing moves below a coast's band (`from`). A vertex there costs one compare
  and exits before any trig. The weight then grows as `smoothstep(from, to, y)²`, so the band's foot barely moves and
  the crowns sway in full. Because the weight depends only on where a vertex is, a crown never parts from its trunk.
- **Where the ground rises,** the band rises with it (`rise`: the Kelp Forest's hill). In a calm circle nothing moves
  at all (`calm`: up to `COAST_CALM` = 4).
- **One program for every coast.** Every coast's material comes from `createCoastMaterial`, with its own uniforms and
  the same code. That leaves exactly two coast programs, one- and two-sided. `verify-warm-up` builds every coast's
  material and checks this.
- **Rising islets.** An islet's rising copy (`islet-material.ts`, `submerge`) chains the coast's sway: the same uniforms
  and the same code, so nothing snaps when the islet's own material comes back.

| Coast | Wind (`*_WIND`) | What sways | What stands still |
| --- | --- | --- | --- |
| Coral Reef (`REEF_WIND`), its islets and the level-4 palm (offset) | from `TOP` + 0.065 to 0.3, 0.02 | palm crowns, the forest's canopy | the beach, the jetty, the boat (below the band) |
| Shipwreck (`WRECK_WIND`) and its islets | from `TOP` + 0.08 to 0.3, 0.02 | palms, sea grape | the lighthouse, the keeper's hut, the funnel, the foremast and its yard (calm circles); the hull and her bow (below the band) |
| Mangroves (`MANGROVE_WIND`) | from `TOP` + 0.2 to 0.4, 0.016 | the canopy | mud, prop roots, the boardwalk, the egrets |
| Kelp Forest (`KELP_WIND`) | from `TOP` + 0.105 to `TOP` + 0.405 over the hill, 0.01 (half) | the cypresses | grass, rock, sea stacks |
| Volcanic Pinnacle (`STILL`) | none | nothing: the cone rises far above any band | everything; it shares the coast program only |
| The bank's cays (`BANK_WIND`) | from 0.06 to 0.3, 0.02 | the palms' upper trunks and crowns | the cays, the shrubs, the rocks |

Measured with the shader's JavaScript twin (`coastSwayAt`) over the built coasts (`coast-sway.test.ts`):

- Nothing moves below `TOP` + 0.05 on any coast, nor in the wreck cay's calm circles.
- Palm tips peak at 0.019 to 0.021 units. The kelp's cypresses peak at 0.0098 units.
- In the zoomed explorer (about 146 points a unit), a crown tip moves 1.6 points from one second to the next (median
  of each 6 s window's largest step), and at most 3.4 points.
- On Home's card the same sway is under a point. That is a stir, not a flap.

A frame-difference mask of 6 s of the zoomed explorer changes on the crowns and nowhere else on land. The beaches, the
jetty, the boat, the lighthouse and the wreck's hull stay the same.

## Reef fish

`src/lib/ambient-life.ts` is pure and deterministic. `src/components/home/three/ambient-fish.tsx` draws the fish.

- **How many.** An island has none with nothing logged on it. Otherwise it has 40, plus 12 for each species shown there,
  up to 150 (75 in lite quality) (`ambientPopulation`). The scene passes each island how many species it shows
  (`SceneIsland.life`, from sanctuary-scene.tsx: those not leaving).
- **Where.** In clouds, at least a unit apart (`AMBIENT.apart`), at most 12 an island:
  - the Coral Reef: over the lagoon's biggest coral heads;
  - the Shipwreck: in the shade of the sunken hull, then round the cay;
  - the Kelp Forest: mid-water among the kelp nearest the island;
  - the Volcanic Pinnacle: along its walls over the drop;
  - the Mangroves: in the shallows off the roots.
- **Colours** (`AMBIENT_PALETTES`). Each cloud is mostly one colour:
  - the reef: orange, yellow and electric blue;
  - the wreck: glassy, coppery sweepers;
  - the kelp and the volcano: silver-blue fusiliers;
  - the mangroves: silversides and yellow-tailed snappers.
- **Each fish** has a rank, a cloud, how far from the cloud's middle it mills and how high, where it starts, how fast it
  goes round, its close-up length and its colour.
- **Home's card** (about 31 points a unit) shows the first 30 by rank, 0.14 units long (about 4 points), in 4 tight
  clouds. Every one of them keeps within 0.3 units (9 points) of its cloud's middle.
- **The explorer.** From 60 points a unit the rest grow in one by one by rank. All are in at 100, easing down to 0.07 to
  0.09 units long (`ambientView`, read from the camera's zoom before each draw). A fish ranked out collapses to a point.
- **Swimming.** Each fish mills round its cloud's middle with surges, bobbing a little, its tail beating, banked into its
  turn. Seen from above, its flank shows as it goes round, and it glints (`ambientFishAt` is the shader's twin).
- **Shading.** Lambert, flat-shaded, with the animals' underwater tint, their share of the haze and (full quality) the
  unveil. The surface over each cloud is worked out on the CPU when the depth map changes. A fish takes back 1.4 times an
  animal's unveil (`AMBIENT.unveil`: 0.84 of the veil), so a speck a few points long keeps its colour under the surface
  layer, over the deep as over the lagoon. The kelp's fusiliers swim high under its canopy, above the water's clear
  depth (0.35), where the tint begins.
- **Scattering.** The kelp's movers (`kelp-movers.ts`: the animals swimming round the island, as capsules along their
  spines) are every island's now. A fish within twice an animal's reach (its girth + 0.1) is pushed straight out from
  the body and down, into the coral. This is a pure function of the distance (`startleAt` and the shader's): at the
  body it is pushed out to the reach + 0.15; beyond twice the reach, not at all. With nothing kept between frames, a
  cloud parts as an animal goes through and re-forms as it passes.
- **One draw.** One draw an island: a 10-triangle fish (9 vertices), instanced, so at most 1,500 triangles on full. It
  is opaque at `renderOrder` 1 and never tapped (`raycast` does nothing). It is left out of the picture kept for the
  next launch (`userData.hideInPicture`) and culled with its island by bounds set by hand.

Measured on Home (demo log, 390×844 at 2×, a frame a second for 30 s). The fish were made magenta in a copy of the build
so they could be counted:

- about 31 fish in view (median of the frames; 20 to 40 by pixel area), in 4 clouds;
- no isolated speck (more than 20 points from a cloud's middle) in 26 of the 31 frames, and up to 6 in the others, where
  a cloud lies over the crest's confetti and is counted short;
- in the explorer zoomed on the reef cay, about 83 fish in view.

## The anemones

The clownfish's anemones swayed on the CPU: a loop over about 2,400 vertices every frame, uploading their positions again,
on R3F's clock. It cost 0.35 ms a frame without a JIT (0.06 ms with one), timed over the old loop. Now each vertex carries how much it sways and
its tentacle's phase (`aSway`, `aPhase`), and the vertex shader moves it (`ANEMONE_SWAY` in `underwater-material.ts`). The
chunk is written only into the anemones' own program (`ReefLook.sway`, cache key `marine-ocean-water-v6-anemone`). No
animal, coral head or wreck carries a line of it; verify-warm-up checks every program.

## Reef animals that roam

`src/lib/reef-life.ts`. The cuttlefish keeps hover spots over its stretch of reef edge, and turns to face the next one as
it hovers. The octopus walks faster and rests less. Numbers and tests are in docs/coral-reef.md ("Life on the reef") and
`reef-life.test.ts`. A stretch's spots depend on the island and its seabed alone, so they are found once a level. They
are not found again at every change of who is on the reef: without a JIT, that cost 13.8 ms at a turn with two
cuttlefish; now it costs 0.09 ms.

## The volcano's steam

Its 8 puffs (4 in lite quality) are one instanced mesh with an opacity per puff (`createSteamMaterial`): one draw, not 8.

## Costs

| | Before | After |
| --- | --- | --- |
| Shader programs (verify-warm-up, exact) | full 14 / lite 13 | full 16 / lite 15: the fish and the anemones; the coasts still 2, the steam 1 |
| Draw calls | the steam 8 (lite 4) | the steam 1; +1 an island in view for its fish |
| Triangles | | +1,500 at most an island on full (150 fish × 10), +750 on lite |
| Per vertex | | the coasts: one compare below the band, about 20 ALU in it; the fish: their mill and a 12-slot scatter loop |
| JavaScript a frame | the anemones' loop, 0.35 ms (jitless) | none for the wind, the fish or the anemones; filling an island's movers, 21 µs (jitless; 8 µs with the JIT) on every island, not only the kelp's |

The /perf A/B numbers are in the item's report.

## Known limitations

- The wind is the same everywhere: no stronger gusts on the windward side, and nothing for the sea's state.
- The fish are generic: they are not any species, and a tap goes through them.
- The fish scatter for any animal that comes close, not only for predators.
