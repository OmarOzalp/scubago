# Island ocean

The water around the island on My Home: how it is built, what it costs, and
which numbers to change to tune it. Every tunable lives in `OCEAN` in
`src/lib/ocean.ts`; the meshes and shaders are in
`src/components/home/three/ocean-mesh.ts`, and the animals' water response is in
`underwater-material.ts`.

## How it works

**Surface.** A jittered triangle lattice (about 2,050 vertices, `facetSize` 0.42)
is displaced in the vertex shader by four wave layers: a broad swell, a cross
swell, a medium chop and a small ripple. Each layer has its own heading,
wavelength and speed, and their periods are not multiples of one another, so the
pattern travels across the water and never pulses in place. Crests roll forward
only slightly (`roll`), which keeps the water calm rather than choppy. Waves fade
out over the beach (`waveShoaling`), so the waterline laps gently. Each triangle
is shaded with its own flat normal, which gives the low-poly facets.

**Depth.** `buildDepthField(level, islands)` bakes a 128 × 128 map from the island's
shoreline (larger with more islands: see [Islands in one ocean](#islands-in-one-ocean)),
including the islets at higher levels. It holds the water depth, the
beach height above the surface and seagrass patches. The seabed profile runs from
the beach down to a sandy shelf, then to a reef edge, then deepens smoothly into
open water. The shelf width varies around the coast (`shelfVariation`), so the
shallows follow the island's geology instead of forming a perfect ring.

**Color.** Water color goes from `shallow` to `mid` to `deep` with depth
(`shoreDepthRange`). Home's island is a jewel sea: luminous aqua shallows
(`#3ED8CE`), a cerulean drop-off (`#1C9AC2`) and a deep sapphire offshore (`#0E6190`),
dark enough for the animals to stand out on and still a touch tealer than the
Volcanic Pinnacle's cobalt, so each island's water stays its own. The seabed's sand
is seen through the water's own hue (`absorption`, Beer-Lambert: each colour fades
by its share of the water's shallow colour per unit of depth, red first;
`waterAbsorption` works each water's out on the CPU into `uOceanRegionAbsorb`, and the
lite map bakes the same), so the lagoon glows a saturated aqua instead of a milky
mint, then fades into the water's colour as the water deepens (`seabedVisibility`),
which produces the turquoise halo around the island. The
seabed is a low-poly radial terrain drawn first, without depth testing. Its
geometry adds relief and facet light, but it can never hide an animal, even one
diving below the modeled floor. A steep facet reads the water's true depth over it
where that is deeper than the depth map says, and the Coral Reef's outer wall (a cliff
far steeper than any island's drop-off) only its true depth, to 1.2 under, for the
water's colour and for how its rock is seen through it: the map is read from above, so
it smears the deep floor's depth up the wall's top by as much as the crest wanders.
The wall is plain reef rock, which takes the water's colour as the sand does once it is
a little under. So the wall falls evenly into the blue with no streaks down it, pale,
dark or of the crest's colours. Only the Coral Reef's wall reads so: a cliff on its coral,
or where the water is mostly the Coral Reef's (the region map's share of it over .7 to .8,
which the region palettes carry as the fourth figure of each water's clarity). The
explorer's bank cays and its other islands' islets have sides as steep, in water at most
.7 the reef's, and keep the depth the map gives them.

**Surface layer.** The surface itself is mostly clear (`opacity`: 0.16 in the
shallows, 0.3 over deep water) and uses premultiplied blending, so what is below
stays visible. It adds:

- a restrained Fresnel sky reflection that grows slightly toward the far water;
- soft sun highlights on only the few facets tilted toward the sun (`specular`);
- short offshore whitecaps, rolling reef breaks and a thin wash that drains off the beach.

Out over deep water, where the animals swim, the facets and glints calm by up to 55%
(`deepCalm`, from 1.2 to 2.6 deep; lite reads the depth from its baked opacity), so
the sea behind them is a quiet backdrop rather than a field of shards as busy as they are.

The top and bottom of the view haze into the card color (`edgeFade`): only the outer
15% at each end (from .70 of the way to the edge), easing in, a quarter of it halfway
and all of it at the edge (`hazeAt` on the CPU, `hazeGLSL` in every shader that hazes),
so the bands are short and have no line where they begin. Animals take only 60% of it
(`underwater.hazeShare`), so they stay in sight round the whole island.

**Animals.** Swimmers render inside `SanctuaryEnvironment` and read the same
uniforms through `OceanContext`. Each vertex measures its depth below the moving
surface. Deeper parts take on more of the water color (`underwater.tintStrength`,
`visibility`, `clearDepth`) and lose saturation (`desaturation`), and a small
refraction offset follows the wave slope (`distortion`), read at the animal's own middle so the
whole animal shifts together: read at each vertex, a long whale's body bent with every passing
wave, which showed close up in the explorer. The slope is worked out once a draw on the CPU
(`waveSlope`, the twin of the shaders' `oceanSlope`, in each animal mesh's `onBeforeRender`)
into a per-animal uniform, rather than by every vertex (four cosines each, the same number
every time). A diving animal
first sinks into the blue, then fades head first. Pitch follows the animal's
actual rise and fall, and its gentle vertical drift runs on its own clock,
separate from the waves.

**Caustics.** At full quality a web of sunlight, the light the waves focus, drifts over
the sand of the shallows and the backs of animals near the surface (`caustics`;
`oceanCaustics` in `ocean-mesh.ts`). It is texture-free: two crossing, gently warped
sine patterns, bright only where they cancel, which draws thin curved lines round
rounded cells (seven sines a pixel, no texture taps). On the seabed it brightens the
sand under water, fading with depth (`caustics.depth`) and gone over the dry beach; on
an animal it lights what faces up, before the water's depth tint, so it too fades with
depth; the reef's rocks and coral take it the same way. It is drawn by the seabed's and
the animals' own shaders: no extra pass (the full-screen caustic pass removed in
September 2026 stays removed), and it moves with the water clock, so it holds still
when the scene is paused or still for Reduce Motion. It is switched on per frame
(`setOceanCaustics`, in `WaterSurface`) only at full quality and only while the quality
governor is at its first step: the first step down in resolution turns it off too. The
lite tier has none (its baked ocean and its animals' shaders have no code for it).

**The animals' light.** On top of the island's hemisphere and sun, every animal's
material (`animal-shading.ts`; the tuna's too) has a painted rather than plain matte
look: a soft, wrapped step for the sun (it reaches a little past the shoulder, then the
shade falls off over a short band), counter-shading from world up (a paler belly, lit by
light bounced off the sand), a narrow sheen of the sun on wet skin whose strength is the
species' own (`SHEEN`: glossy dolphins, orcas and seals, silver trevally and tarpon,
polished turtle shells, matte octopus and cuttlefish), and in the water a rim: the
silhouette's edge on the side toward the sun catches the light in a pale tint of the
island's shallow water, and the far edge darkens a shade, so a body stands out from the
blue as a rounded form. The rim is mixed in, never added, and weakens in murkier water.
The close-up (no water) has its own stage and light (see "The close-up" below). The reef's
rocks, coral and wreck share the animals' program with a look of 0, which leaves them plain
diffuse.

In the water the sheen and the rim follow a key light of their own (`ANIMAL_KEY`, high and
to the back left) rather than the island's sun, which is only 19° off the camera's axis:
every back has one bright edge and one dark edge (the rim squared, its dark side .55), and
the sheen slides along it rather than sitting as a dot in its middle; the back's own 12%
darkening is dropped there. The close-up is keyed by it too (`marine-animal-v2`, below).
The key light in view space is a uniform (`uOceanKey`), worked out on the CPU once a frame
by the ocean's first layer (the seabed, or the lite backdrop, drawn before any animal:
`animalKeyInView`), not at every pixel of every animal.

**Vivid animals.** Three things make the animals pop out of the darker sea:

- *The unveil.* The surface layer veils whatever is under it in about a third of the
  water's colour. An animal's shader lays on beforehand 75% of what that layer will take
  away (`underwater.unveil`, after its colour conversion: `(c - v S) / (1 - v)`), with the
  surface's colour and opacity over that animal worked out on the CPU before each draw
  (`surfaceOver`: the depth map read as the shaders read it, clearing at the waterline as
  the surface does, with nothing made), so a shark over the drop-off and an octopus in the
  lagoon each take back exactly their own patch of veil.
  It waits on the depth below the surface (`smoothstep(0, .03, depth)`), so a leaping
  dolphin, a breathing whale's back or a fin above the surface (the surface layer is depth
  tested and does not cover them) keeps its true colour with no halo; less of it in the
  haze, none for props. Lite has no surface layer: it lays 40% of its own veil on an
  animal instead of 85% (props keep 85%). The tuna school takes back the open water's.
- *A grade per model* (`GRADE` in `animal-shading.ts`, beside `SHEEN`): saturation,
  contrast about the model's own back (the up-facing surface by area, as the camera sees
  it), brightness, and how much of the water's own colour it takes with depth (its share
  of the tint: 1 all of it). The paler grey sharks, the whales, the dolphins and the seals take
  1.55 contrast, 1.05 brightness and 1.25 saturation; the slate-backed sharks 1.45, 1.3 and
  1.3; the whale shark, whose back is as dark as the deep water, 1.6, 2.2 and 1.3 (at 2.7 its
  whole back went a pale grey and lost its spots); the manta and the sperm whale 1.4, 1.1 and
  1.2. All of them take .7 of the water's tint. The colourful fish and turtles take 1.15 to
  1.25 saturation and half of the water's tint, so their colour keeps its hue deeper down.
  A grade only, never a recolour, so the field guide's markings stay true. A reef animal's colour states (reef-life.ts) go on top of it
  and keep their own average shade. (Less of the tint does not part a dark back from the
  water: at an animal's depth the tint is a paler blue than the deep water seen from
  above, so it only darkens it toward the water's shade. Light does.)
- *A share of the haze* (60%) and the key light's rim, above.

**The crest.** The Coral Reef's crest reads as a fringing reef does from the air: one
warm family seen through clear shallow water, not a candy border (`reefCrest.coral`). Reef
rock in two tones, a warm sand-brown and a darker umber, is most of it (about three
quarters), under a fine grain (14 features a unit, a few pixels on the card). Where one
broad noise is high there are patches of a soft coral rose or ochre (a second broad noise
picks which; about a twelfth each), and where the same noise is low a little muted sage
(about a fourteenth); the grain breaks up every patch's edge, so they read as clusters of
coral heads rather than flat blobs. That is three noises a pixel and five colours
(`MOTTLE` in `ocean-mesh.ts`). Every colour is muted on purpose: under the water's veil,
saturated pink, lime and violet read as confetti. Standing proud of the bottom just under
the surface, the coral takes a quarter of the water's colour the sand at its depth takes
(`reefCrest.clear`), and only a third of the seabed's facet light, since lit a facet at a
time its triangles read as flat polygons of colour. Down the wall it is plain rock
(above). The lite map bakes the same mottle from the same recipe (`coralAt`, averaged
over each texel at 3 by 3 points): over the card's crest the lite tier's mean colour is
about ΔE 4 from the full tier's (December 2026).

**Shadows.** Animals over the lagoon and the shelf cast a soft oval of shade on the
sand where the sun throws it (`marine-shadow.ts`, `marine-shadows.tsx`): darkest and
tightest for one lying on the bottom (the octopus, the cuttlefish), paler, wider and
farther off along the sun's slant the higher it swims (gone at `reach`), none over water
deeper than `deep` or for an animal on a dive. One instanced mesh per island, drawn
straight after the seabed in the opaque pass without depth testing, so the coast, rocks
and animals drawn later cover it; it keeps the canvas's alpha opaque (a lowered alpha let
the page show through and paled it). Full quality only.

**Cost.** The ocean adds two draw calls, the surface (about 3,900 triangles) and
the seabed (about 4,600). Waves are evaluated per vertex, and reflection and foam
break-up are per vertex too. Each surface or seabed pixel does one depth-map
fetch, one facet normal and a few blend terms, plus the caustics' seven sines at full
quality. The seabed works out the coral's three noises only where there is coral, and the
caustics only under water shallower than three times their fade depth. There are no
render targets, screen reads or post-processing. Animals add no
draw calls for their light, caustics, unveil or grade; their shadows add one per island, and none while
no animal is over shallow water or the island is out of view. Their refraction and the
surface over them are worked out once a draw on the CPU (a few cosines and one depth-map
read an animal), not per vertex or per pixel.

**Kept pictures.** The pictures of Home's card and the explorer's opening view kept from
one launch to the next (`home-start.ts`) carry the look they were taken with
(`SCENE_LOOK`); a picture of another look is dropped as it is read, so an update that
changes the scene's colours or framing opens straight on the new look. Raise
`SCENE_LOOK` whenever the scene's still changes. The bundled starter picture
(`assets/images/starter-island.jpg`) is what a first launch on the first level, and every
launch whose kept picture was just dropped, opens on before the scene has drawn itself; it is
made by `scripts/make-starter-picture.mjs` from a web export of the same code (December 2026:
the calm crest's build). Make it again whenever the first level's still changes, judged by
pixels, not by mean lightness (a change of hue, as the crest's from rainbow to warm rock was,
hardly moves the mean): if a picture made fresh from the new build differs from the bundled
one by more than ΔE 6 on over 2% of its pixels, the bundled one is out of date, and the card
would cross-fade from the old look into the new. (Two runs of the script on one build differ
there on about 0.01% of pixels; the rainbow crest's picture against the calm crest's, 6.2%.)
Every change to the still that ships together needs the check once they are merged. (Wave 2's merge, with
living-island's wind, reef fish and steam over the calm crest: a picture made fresh from it differs from the bundled one
by more than ΔE 6 on 0.2% of pixels, and the bundled one is 1.35 mean |ΔL*| from the first live frame, so it was kept.
Wave 3's merge, with the card's lighter animals and the carousel: again 0.2% over ΔE 6 and 1.35 mean |ΔL*|, so kept.
Wave 4's merge, with the bodies' new strokes, the meet card and the close-up's stage: again 0.2% over ΔE 6 and 1.35 mean |ΔL*|, so kept.)
The darker sea also makes the top and bottom haze read as a pale band, which is for the
owner to judge on phone captures. The zoomed explorer's crest no longer shows broad flat
facets of colour (they came from the seabed's facet light on the saturated mottle), and its surf's white no longer stands in a staircase of flat blocks
along the depth map's texels: the map's fourth channel is coarser than the crest's
grooves, so the torn water dithers the surf's strength before it scales the white
(`oceanSurf`). The dither shrinks with the strength below a quarter, so the white still
fades to nothing where the reef ends, with no hard edge there, and on average stays
within 7% of the undithered white.

## Islands in one ocean

One ocean can hold several islands (`OceanIsland`: a middle and a habitat): one on Home's
card, every island found in the explorer (`docs/island-explorer.md#one-ocean`).

- **Depth.** The map reaches 9 units past every island's middle at the same 7.1 texels a
  unit (`DEPTH`), so with the Coral Reef and the Kelp Forest it is 139 × 293, and with the
  Volcanic Pinnacle too, 152 × 293; with the Mangroves & Seagrass as well, 156 × 380; with the
  Shipwreck, 156 × 464. Each texel's
  depth comes from the nearest island's shore, measured in that island's own frame, so its
  shelf is the one its kelp and reef animals stand on; past 10 units from an island
  (`ISLAND_REACH`) only open-ocean depth is left of its shelf, so its shore isn't measured.
  `uOceanDepthArea` says where the map lies (x0, z0, width, depth).
- **The Coral Reef.** Around Home's island the shelf runs on as a lagoon to a reef crest just
  under the surface before the reef's outer slope drops away (`seabedProfile` with the reef's
  place, `OCEAN.reefCrest` and `reefShape`: the crest wanders, its outer edge cut into spurs and
  grooves, two boat passes through it), and the depth map's fourth channel carries its coral (the
  crest and each bommie's rubble, painted on the seabed in a mottle of coral colours) and where
  the swell breaks on the crest (`oceanSurf`: sets of white water rolling along it, never quite
  clearing; the lite map bakes a still line of it). All of it is in `docs/coral-reef.md`.
- **The cays.** With several islands, small cays and rocks stand out on the flanks of the chain, each
  on a turquoise shoal of its own (`archipelagoBank` in `src/lib/banks.ts`;
  `docs/archipelago.md#the-cays-between-the-islands`): wherever a shoal's depth (`bankDepth`) is
  shallower than an island's own seabed there, the map takes it. None reaches into any island's
  animals' water, where the seabed is the island's own. The field keeps them (`field.bank`) for the
  scene to draw the cays and rocks.
- **Whose water.** Two more maps beside it (the region maps, four channels each) hold each
  texel's share of up to eight waters (`OCEAN_REGIONS`, one channel each, in the order of
  `field.habitats`): an island's own palette around it, giving way to the next across the sea
  between them (`REGION_BLEND`, 2.4 units). The surface and seabed shaders blend the palettes'
  colours (`REGION_COLORS`: shallow, mid, deep, sand, wet sand, seagrass, sky) and clarity by
  those shares (`regionGlsl`, built for as many waters as the ocean has, so the second map is only
  read past four); the lite map bakes the same blend.
- **Each island's things.** Everything at an island (its animals, kelp, reef rocks and rising
  islets) reads its own uniforms (`islandOceanUniforms`): the ocean's own waves, clock, depth
  map and haze, but the island's own palette and clarity, so an otter fades into the Kelp
  Forest's cold green and a manta into the reef's turquoise.
- **Seabed and water.** Around one island alone, as before. With several, each island's
  radial terrain stops halfway to its neighbour (less its own size) and a coarse grid of deep
  floor lies under the sea between them (finer over the cays' shoals, whose sand shows through the clear
  water); the surface lattice covers the box `reach` units past every island (farther across on a
  wide screen: `waterReach` in explorer-view.ts). With the two islands in the explorer, the water
  is about 14,900 vertices and the seabed 9,200; with all five, about 22,300 and 16,000, and on the
  widest screen at most 55,200 and 25,300 (16-bit indices allow 65,536).
- **Drifting reflections.** Both quality tiers keep the same wind patches at every
  Explorer zoom. The 128×128 texture in `ocean-ripples.ts` packs two surface slopes,
  a broad swell and the edges of foam bubbles into 64 KiB. Each ocean owns its GPU texture
  and the CPU bytes are shared. Filtering averages out short ripples as the view
  pulls back. These samples move in world space, so panning keeps reflections on the water.
  Full quality combines two directions and speeds, bends one with the other and uses
  the slopes for sky reflections and glints. Lite uses one
  wave direction. Both sample the same tile at a finer scale for foam.
- **Whitecaps.** The main swell, glints and foam travel on one current in world
  space. Smaller ripples cross it and bubbles fall slightly behind the crest.
  They break only where a gust is up, and not in every patch there: a soft bright lip,
  thinning to nothing at its ends, that leaves a wide wake of lace behind it.
  Each crest builds and dissolves over about 3.4 to 4.9 seconds. The next crest
  varies in position, length and angle. Neighboring patches have independent
  start times and periods, and the foam and reflections follow the same
  gently curved paths to break up diagonal rows.
  Both graphics settings use the ocean clock, so pausing holds the foam in place.
- **Breaking waves.** The water lattice carries distances to the nearest shore and
  the coral crest, plus how much reef is present at a pass (`aSurf`). These values
  are computed once with the lattice. A wave breaks in sections on the reef, then
  reaches the sand and pulls back over a 6.2-second cycle. The foam tile breaks its lip
  into lace, so the surf along the reef is a broken line of white water and not a drawn
  outline. The two graphics settings
  share the same timing, so switching quality keeps the wave in place. The animation
  uses the existing ocean clock and adds no render pass. It leaves the waves that
  move animals unchanged.
- **Shelf light.** The full seabed darkens the seaward slope as the sand falls away.
  Sunlight focused onto the sand leaves softer shadows between bright bands. The
  effect fades at sunset and again under moonlight. The quality governor can still
  switch it off.
- **Time of day.** `litWater` adjusts the ambient colour of the seabed and surface.
  Only the surface adds the reflection (`oceanGleam`). At sunset the glints turn amber
  and the shallows keep their turquoise. Check the wide view at sunset whenever these
  shaders change. Periodic reflections are particularly visible across open water.

## The close-up

`/inspect` shows one animal on a small stage of its own rather than on a flat colour
(`CloseUpStage` in `src/components/home/three/close-up-stage.tsx`, drawn by `src/app/inspect.tsx`; its palette
`CLOSE_UP` in `animal-shading.ts`), the same on every tier:

- **The water and the sand, in one draw.** One opaque pass over the whole view, drawn first
  with no depth test. A grid of 5 x 33 vertices carries the gradient, worked out once on the
  CPU as the screen shows it (`backdropColour`): sunlit aqua at the top of the view, a little
  brighter toward the key light, the pale water round the animal through the middle, deep blue
  at the foot. A pixel only blends its vertices' colours, which stays within one level of 255
  of the gradient worked out per pixel, and adds a hair of interleaved-gradient noise (a dot
  and two fracts) so so broad a gradient never bands. The water round the animal is pale on
  purpose (L* about 85): a grey shark, a dark manta or an orange clownfish stands 35 to 49 L*
  clear of it.
- **Sand and a soft shadow.** Each pixel of that draw also knows where it looks onto the
  floor's plane, 1.45 units under the animal (for the close-up's orthographic camera an affine
  map of the view, set from the camera once a frame: `floorOfView`). Inside a disc of sand
  under the middle of the animal's body at rest, sized in proportion to its frame, it draws
  the sand under the stage's slow caustics, mixed over the water from 42% of the disc's
  radius out to its edge. The animal's shadow lies in it: a soft ellipse under its body as it
  is turned now (the group holding it gives its yaw), two thirds of its half length along it
  and .7 of its half width across it, thrown a little away from the key light
  (`CLOSE_UP_FLOOR`). The sand, the caustics' brightening and the shadow's darkening are
  worked out as the screen shows them, so no pixel converts a colour. The animal, above the
  sand, is drawn over it.
- **The animal's light** (`marine-animal-v2`, `shadeCloseUp`). Keyed by the water's key light
  (`ANIMAL_KEY`) as in the water: the sheen at it, the back keeping all its light, the rim in a
  pale tint of the sunlit water at half the water's strength (seen from a little above, a broad
  back catches the rim all over: at full strength it greyed a manta's back and a turtle's shell),
  and the stage's slow caustics on what faces up, by where each pixel is in the world. The key
  light in view space is one uniform, set from the camera once a frame. Nothing of the water's
  tint, grade or unveil: the water is behind it, not over it. `v1` was lit by the sun alone, so
  a manta's black back was a flat black cut-out (L* 13); now it is a rounded charcoal form (the
  darker half of its body L* 25 to 29, all of it 36 to 37, over two captures) with its pale
  shoulder patches.
- **Framed to its animal** (`frameCloseUp` in `scene-camera.tsx`). Worked out once as the page
  opens, from the animal's model. An animal with a swim rig of its own is framed from its body
  as that rig poses it (`strokePoints`, `CLOSE_UP_STROKES`): its cruise, a hard turn each way
  bent to the rigs' limit (a curvature of 1.5) at its top effort with a climb or a dive, a
  burst, and a glance each way, each at 8 points through its stroke. Only the few hundred
  vertices that can mark its outline are posed (in 32 slices along the body, the farthest to
  each side, the highest and the lowest, and its nose and tail), and the model's bones are put
  back afterwards. Its outline is reduced to a convex hull seen from above, extruded by its
  height. The three family models, which play their clips, keep their outline at rest stretched
  to the reach of their stroke (`marine-bodies.ts`'s hull). That hull is measured over the
  island's gentle turns, and a supple body curls far past it in a hard turn: a sea otter's tail
  reaches .4 of its model's units to the side against a hull width of .25, which carried it off
  a desktop's canvas. Every pose the close-up turns it through (`CLOSE_UP_POSE`: its yaw, .6
  either way for swim-with-intent's showreel, side on and past it, tilted .2 either way) fits
  within 90% of the canvas's width and of its height. The camera looks at the middle of them
  all, from the same angle as ever, unless that leaves the body at rest more than 8% of the
  view's half-width off the middle (a turtle's flippers reach far ahead of it); then it looks
  back toward the body just far enough (`INSPECT_CENTRED`). Wave 3 looked at the model's
  origin, two fifths of the way back from a shark's nose, so its body sat right of the middle;
  at a fixed 5 units across, a great white's or a humpback's tail went off the right edge as it
  swayed. `close-up-frame.test.ts` drives every model through its own rig: strokes, hard turns
  with a climb or a dive, turns bent to the limit, a burst and a glance. It turns and tilts the
  model as the close-up does and keeps every vertex on a phone's, a tablet's and a desktop's
  canvas: at most .905 of the way to an edge, on this branch and merged with
  swim-with-intent's rigs. At rest each body sits within .08 of the middle. A great white spans
  .79 of a phone's half-width each way; the smallest, the leatherback, spans .57. Replaying the
  merged close-up's real showreel (28 s, every vertex), the farthest any animal reaches is .93
  of the way to an edge, for the moray in its den.
- **Still under Reduced Motion.** The stage's clock (`uStageTime`) moves only while the scene
  is active, so the caustics stop with the animal.

It costs one draw call and 256 triangles more than the old flat colour, one small program of
its own, and the close-up's program for the animal (which replaces `v1`, so the scenes'
warm-up counts are unchanged: `scripts/verify-warm-up.mjs`). Framing the animal takes 7 ms on
average, once, on a laptop's Node (12 ms for the whale shark; about 2 ms of it is posing the
strokes).

Measured unthrottled (vsync and the frame-rate limit off, so the cost shows rather than a
16.7 ms cap), on SwiftShader (a CPU renderer: per-pixel work costs far more there than on a
phone's GPU) at 390x844 and twice the pixels, the great white and the reef manta, three
alternating rounds of 6 s each at load 1.1 to 2.0; mean and p50 frame, ms:

| Close-up | Great white | Reef manta |
| --- | --- | --- |
| Wave 3 (flat colour, `v1`) | 4.2 / 4.0 | 4.3 / 4.1 |
| The first stage (backdrop and blended disc, converted per pixel) | 10.6 / 10.2 | 11.3 / 10.8 |
| The stage now | 8.5 / 7.9 | 8.4 / 8.1 |
| The stage now, its draw skipped | 4.7 / 4.5 | 5.1 / 4.9 |

What is left, about 3.5 ms there, is what any pass over the whole view costs a CPU renderer:
outside the disc its pixels only take their vertices' colour, measure how far they are from the
disc and add the noise (leaving the noise out measured the same). With the stage's draw skipped,
the animal's own program and its larger framing cost half a millisecond to a millisecond over
wave 3. Drawn as two passes (the gradient grid, then a blended disc of
sand) it cost the same there; one pass needs one program and no blending. The clear stays: on a
phone's tiled GPU it is free and spares loading the last frame.

## Quality tiers

GPUs emulated in software (the iOS simulator, Android emulators) get a **lite** tier; physical
devices and browsers get **full** quality (`src/components/home/three/scene-quality.ts`). Lite
keeps the palette, halo, waves and animal tinting, but:

- the static seabed and water colors are baked into one texture per level, and the ocean is
  drawn as a single opaque layer over the wave lattice;
- facet shading is held flat per triangle and highlights are evaluated per vertex;
- animals skip the per-vertex wave math and take the surface tint in their own shader
  (40% of it, where full quality unveils 75% of its separate layer);
- no caustics and no animal shadows (the animals keep their light, sheen and rim).

On a CPU renderer this cuts the frame cost from about 84 ms to about 32 ms. Force a tier with
`EXPO_PUBLIC_SCENE_QUALITY=lite` or `full`, then restart Metro with `--clear`. See
`island-performance.md` for measurements.

## Tuning quick reference

| To get… | Change first | Then |
| --- | --- | --- |
| Bigger waves | `waves.large.amplitude` (keep the four amplitudes summing under ~0.08) | `waves.medium.amplitude` for more facet play |
| Slower waves | every `waves.*.speed` by the same factor | longer `wavelength` for broader swells |
| Clearer water | lower `opacity.deep` / `opacity.shallow` | raise `seabedVisibility` |
| Bluer water | `palettes.<habitat>.mid` and `.deep` toward blue | lower `shoreDepthRange.deep` so blue arrives sooner |
| More turquoise shallows | a more saturated `palettes.<habitat>.shallow` | raise `shoreDepthRange.mid`; widen `seabed.shelfWidth` |
| Deeper underwater visibility | raise `underwater.visibility` | raise `underwater.clearDepth`; lower `tintStrength` |
| More or less reflection | `reflection.strength` | `specular.strength` for the facet highlights |
| Crisper or softer facets | `facetShading` | `specular.softness` (0 = crisp, 1 = smooth) |
| Less shore foam | `foam.strength` (0 disables beach and reef foam) | `foam.depth` for the residual waterline |
| Subtler caustics | `caustics.strength` (0 disables them) | `caustics.depth` to keep them nearer the surface; `caustics.scale` for finer cells |
| Glossier or duller animals | the species' `SHEEN` (strength, sharpness) in `animal-shading.ts` | `ANIMAL_LOOK` for every other animal; its last term is the rim |
| Animals that pop more or sit deeper in the water | `underwater.unveil` (keep it under .8, or they sit on the water) | a model's `GRADE` brightness and contrast; `underwater.hazeShare` |
| A calmer or livelier open sea | `deepCalm.amount` | `facetShading`, `specular.strength` |
| A more or less saturated lagoon | `absorption` | `palettes.<habitat>.shallow` |
| A shorter or longer haze | `edgeFade.start` (motion's clear-view bound follows it) | — |
| Darker or softer shadows | `MARINE_SHADOW.opacity` (`src/lib/marine-shadow.ts`) | `reach` for how high an animal still casts one; `deep` for how deep the water may be |

Keep `specular.tilt` above about three times `specular.spread`. Otherwise flat
water catches the sun too, and the whole surface washes out.

## Verifying

```sh
npx jest src/lib/__tests__/ocean.test.ts   # calm, traveling, unsynchronized waves; seabed profile; palettes, absorption, haze, deep calm; the CPU slope against the GLSL
npm run verify:ocean       # real meshes and depth maps for levels 1–6: budgets, shoaling, depth
npm run verify:underwater  # every GLB: dive fade orientation, private materials, shared ocean uniforms, the animals' light, caustics, key light, unveil, grade, haze share and CPU refraction
npx jest src/components/home/__tests__/home-start.test.js   # kept pictures: dropped when their look is not the current one
npx jest src/lib/__tests__/marine-shadow.test.ts   # shadows: darker on the bottom, paler and wider higher up, none in the deep
```

Native frame timing with the new ocean has not been measured on a device or the
iOS simulator yet (see `island-performance.md`).
