# Ambient life: wind, reef fish, anemones and roaming reef animals

The islands used to look like a still diorama. The water moved round them, but the palms stood rigid, the lagoon was
empty between the diver's own animals, and the reef's cuttlefish turned on the spot. This page covers what moves on
and round the islands that is not one of the diver's species, and what each piece costs. All of it runs on the
island's water clock (`uOceanTime`), so Reduce Motion and a paused scene still it with the water. None of it is
tappable, counted with the animals, or named in the scene's label.

## Wind

Everything that grows on an island is drawn with one material (`createPlantMaterial`, `three/land/land-material.ts`), whose vertex shader is the wind.

- **Gusts** roll across each island the way the volcano's steam drifts. Each plant bends from its foot, more the higher up it is, its crown swings in the gusts
  and its leaves flutter. Each plant swings in its own time.
- The ground and what is built never move, being other materials. (The Shipwreck's flag of cloth and the boats are still too.)
- The shadows of the clouds drift the same way over the land, the water and the plants (`CLOUD_GLSL`).
- **Cost:** about 40 operations a plant's corner, four sines among them, in the draw that draws the plant anyway: no draw call and no JavaScript of its own.

## Reef fish

`src/lib/ambient-life.ts` is pure and deterministic. `src/components/home/three/ambient-fish.tsx` draws the fish.

- **How many.** An island has 40, plus 12 for each species swimming there, up to 150 (75 in lite quality)
  (`ambientPopulation`). The scene passes each island how many species swim there (`SceneIsland.life`, from
  sanctuary-scene.tsx: the animals shown, not those leaving). An island with no species swimming there has no fish. That
  includes one where only the tuna school or the reef's small life is logged, since neither is counted. A turn swaps one
  species for another, so the count stays the same through it.
- **Where.** In clouds, at most 12 an island:
  - the Coral Reef: over the lagoon's biggest coral heads, and two bait balls out over the drop-off (below);
  - the Shipwreck: in the shade of the sunken hull, then round the cay;
  - the Kelp Forest: mid-water among the kelp nearest the island;
  - the Volcanic Pinnacle: along its walls over the drop;
  - the Mangroves: in the shallows off the roots.

  The reef's, the kelp's and the volcano's clouds are at least a unit apart (`AMBIENT.apart`; 1.0 to 1.13 at levels 1, 3
  and 6). The wreck's hull clouds run together along her (0.29 to 0.33 apart), and the mangroves' ring is closer than a
  unit (0.84 to 0.92). Every cloud has room for its fish between the surface and what it is over (`floor`: a coral
  head's top, the sand by the wreck, the bottom). A place on a ring where the water is too shallow moves a little
  farther out, and is left out where it never deepens (an islet's sand: the wreck has 11 clouds at levels 5 and 6). A
  coral head too near the surface takes no cloud.
- **Bait balls** (`AMBIENT.bait`). The open-water animals never come into the Coral Reef's lagoon. They swim the deep
  beyond the drop-off, about a unit down. So the reef has two bait balls out there as well, toward 0 and 200 degrees.
  Each is as far out as the frame the animals keep to measures 0.82, which is in their lanes at every level, and 0.15
  under their cruising depth (`SWIM_LEVEL`). Where an islet's reef comes up there, it turns up to 30 degrees aside.
- **Colours** (`AMBIENT_PALETTES`). Each cloud is mostly one colour:
  - the reef: orange, yellow and electric blue;
  - the wreck: glassy, coppery sweepers;
  - the kelp and the volcano: silver-blue fusiliers;
  - the mangroves: silversides and yellow-tailed snappers.
- **Each fish** has a rank, a cloud, how far from the cloud's middle it mills and how high, where it starts, how fast it
  goes round, its close-up length and its colour.
- **Home's card** (about 31 points a unit) shows the first 30 by rank, 0.14 units long (about 4 points), in 4 tight
  clouds. On the Coral Reef that is 6 over each of three coral heads and 12 in the right-hand bait ball, which takes
  twice a lagoon cloud's share (`AMBIENT.bait.share`): out over the blue, a ring of a dozen reads as a school. Every one
  of them keeps within 0.3 units (9 points) of its cloud's middle.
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
  spines) are every island's now. Each says whether the fish scatter for it (`scatters`, in the spine's w): they do for
  an animal swimming through the open water, and not for the reef's own animals (the octopus, the cuttlefish, the moray,
  the clownfish), which rest and hover by the coral the fish mill round. The kelp makes way for both. A fish within
  twice an animal's reach (its girth + 0.1) is pushed straight out from the body and down. This is a pure function of
  the distance (`startleAt` and the shader's): at the body it is pushed out to the reach + 0.15, and beyond twice the
  reach not at all. A push never takes a fish down nearer its cloud's floor than 0.04 (`AMBIENT.above`), and a fish
  already that near is pushed aside only. With nothing kept between frames, a cloud parts as an animal goes through
  and re-forms as it passes. When an island's swimmers go (a level-up, a switch), they empty its movers.

  Measured with the demo log's cast on its Coral Reef (seed 0.37, 300 s), movers filled as the scene fills them: Home's
  bait ball scatters 11, 9 and 10 times at levels 1, 3 and 5, and is parted 8 to 15% of the time. The reef's three
  lagoon clouds are never pushed, and no fish goes below its floor. With six open-water animals at level 3, scatters
  a minute: the Coral Reef 3.3 (its bait balls), the Shipwreck 2.4, the Kelp Forest 3.0, the Volcanic Pinnacle 4.2
  and the Mangroves 1.5.
- **One draw.** One draw an island: a 10-triangle fish (9 vertices), instanced, so at most 1,500 triangles on full. It
  is opaque at `renderOrder` 1 and never tapped (`raycast` does nothing). It is left out of the picture kept for the
  next launch (`userData.hideInPicture`) and culled with its island by bounds set by hand.

Measured on Home before the bait balls (demo log, 390×844 at 2×, a frame a second for 30 s). The fish were made magenta
in a copy of the build so they could be counted:

- about 31 fish in view (median of the frames; 20 to 40 by pixel area), in 4 clouds;
- no isolated speck (more than 20 points from a cloud's middle) in 26 of the 31 frames, and up to 6 in the others, where
  a cloud lies over the crest's confetti and is counted short;
- in the explorer zoomed on the reef cay, about 83 fish in view.

The same series with the bait balls shows the right-hand one in every frame as a ring of a dozen orange fish under the
reef's wall, over the blue. The lagoon's three clouds still lie by the crest. While a bait ball scatters, its fish
are pushed up to about 0.7 units (some 20 points) from its middle: that is the parting, not stray specks.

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

## Seabirds

`seabirds.tsx` puts a few birds over each island: white terns over the Coral Reef, frigatebirds over the volcano, pelicans
off the kelp coast, egrets over the mangroves and gulls round the Shipwreck (`FLOCKS`). They mostly glide on wide,
drifting rings, lean into their turns and beat their wings for a while now and then, each with its shadow running over the
water and the land below. An island's birds and shadows are one instanced draw of 18 triangles a bird, moved wholly in the
vertex shader on the water's clock. At night they are gone.

## Clouds on the water

The soft cloud shadows that drift over the land (`CLOUD_GLSL` in `land/land-material.ts`) run on over the sea: the water
works them out at its vertices and darkens itself and what lies in it (`ocean-mesh.ts`, full quality).

## Lights at night

`night-lights.tsx` lights each island at dusk: the lantern on the Coral Reef's landing, its dive hut, its boat and a fire on
the beach; the lookout's windows; the landing among the mangroves; the glow over the lava; and the Shipwreck's lighthouse,
whose beam goes round every 14 seconds (`NIGHT_LIGHTS`). One draw an island, added to what is on the screen. By day every
corner of it is in one place, so nothing is drawn.

## Costs

| | Before | After |
| --- | --- | --- |
| Shader programs (verify-warm-up, exact) | full 14 / lite 13 | full 16 / lite 15: the fish and the anemones; the coasts still 2, the steam 1. The warm-up links the fish's program for every island and the anemones' for every reef or wreck, even where none are drawn (nothing swimming there yet, no clownfish): 2 links at a first launch that may go unused |
| Draw calls | the steam 8 (lite 4) | the steam 1; +1 an island in view for its fish |
| Triangles | | +1,500 at most an island on full (150 fish × 10), +750 on lite |
| Per vertex | | the plants: about 40 operations (see "Wind"); the fish: their mill and a 12-slot scatter loop |
| JavaScript a frame | the anemones' loop, 0.35 ms (jitless) | none for the wind, the fish or the anemones; filling an island's movers, 21 µs (jitless; 8 µs with the JIT) on every island, not only the kelp's |

The /perf A/B numbers are in the item's report.

## Known limitations

- The wind is the same everywhere: no stronger gusts on the windward side, and nothing for the sea's state.
- The fish are generic: they are not any species, and a tap goes through them.
- The fish scatter for any open-water animal that comes close, not only for predators, and never for the reef's own.
- The Coral Reef's lagoon clouds never scatter: no open-water animal goes into the lagoon. Only its bait balls do.
- The tuna school is not one of the island's movers, so a bait ball does not scatter for it as it swims through.
