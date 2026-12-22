# Island rendering and loading

The September 2026 refinement keeps the Quaternius swim rigs but presents them
from a higher orthographic camera with diffuse materials. The island uses flat,
asymmetric shoreline layers and broad palm leaves. Live shadow maps and the
full-screen animated caustic shader have been removed.

The scene mounts while discovery data and model assets load, rather than waiting
behind both loading gates. Animals appear once collection data is ready; already
parsed models are available synchronously when a scene is revisited. Existing
timeout, retry, focus, background, and reduced-motion behavior remains in place.

## Asset budgets

| Asset | Previous bytes | Current bytes | Current triangles |
| --- | ---: | ---: | ---: |
| Shark | 335,524 | 104,888 | 2,840 |
| Manta | 381,604 | 129,328 | 3,104 |
| Reef fish | 300,004 | 96,412 | 2,508 |

Combined downloads dropped from 1,017,132 to 330,628 bytes (67.5%). One subdivision
level preserves smooth silhouettes and skin weights. The original source files
are retained. Re-export without studio renders using:

```sh
blender --background --factory-startup --python scripts/art/prepare-marine.py -- --export-only
python3 scripts/art/refine-reef-fish.py
node scripts/art/slim-marine.mjs --only=shark,manta,reef-fish
npm run verify:marine
```

`refine-reef-fish.py` post-processes the exported reef-fish GLB (body 1.35x wider, eyes
smaller and set into the head) without touching bones or animation; run it after every
Blender export, since the export rewrites the file. Slim the three last (see Instant start below).

The verifier checks actual vertex deformation, loop seams, normalization,
independent skeletons, and budgets of 5,000 triangles / 220,000 bytes per rig
(a species may have its own in `BUDGETS`: the newest six, drawn in more detail, have 8,000 / 340,000).
The studio PNGs in art-previews predate this refinement; use the app to review
the current appearance.

## Observed performance and limits

On this Mac's Chrome development preview, warm reloads loaded and parsed the
three animals in 26–128ms. A 120-frame sample of the two visiting animals
averaged about 120fps with no frames over 25ms, 32 draw calls, and 6,540 triangles.
These are short desktop measurements, not cold-start or phone benchmarks. The
web drawing resolution was capped at 1.25 pixels per CSS pixel (since December 2026 it is
the screen's own up to 2, as on a phone: [The web canvas at the screen's sharpness](#the-web-canvas-at-the-screens-sharpness-december-2026)). Native rendering
now uses the layout-based resolution cap described below.

Development builds log local-only asset and frame timings prefixed with
`[island]`. The first-frame timer starts inside the canvas, so it excludes app
startup and GL context creation. It must not be described as launch time.

Expo's initial development compilation still takes time after a cold start or
cache clear. Keep the dev server running and avoid `--clear` for routine previews.
No native device frame-rate measurement has been made for this refinement.

Validation: 70 Jest tests, TypeScript, iOS/web export, actual rig verification,
and browser checks of the island, pause/resume, and animal close-up screens.

## Follow-up: close-up readability

The inspection camera now looks across the animal from a lower angle, with the
rig turned farther sideways. This exposes the reef fish's body, fins and tail
instead of presenting its narrow top silhouette. Warm sky / cool water
hemisphere lighting replaces uniform ambient fill, with a stronger directional
key to make the animals' curved surfaces easier to read. These changes retain
the existing geometry, shared diffuse materials and shadow-free rendering.

Verified this follow-up in the browser at desktop and 390 × 844 phone viewport
sizes: the island and visiting animals render, and reef fish, shark and manta
close-ups remain visible. TypeScript, lint on the three changed components,
all 70 Jest tests and all three GLB rig checks pass. This follow-up has not been
visually tested on a native device.

## Simulator animation correction

Reproduced a static GL image on the iPhone 17 Pro / iOS 26.5 simulator while the
JavaScript frame counter and world matrices continued advancing. A native thread
sample showed the GL worker busy in software triangle rendering, with queued
draw work delaying presentation. The JavaScript FPS logger therefore did not
measure actual displayed frame rate.

`SceneCanvas` now caps native drawing resolution at one physical pixel per
displayed point on simulators/emulators and two on physical devices, and native
multisampling is disabled. Expo owns the GL buffer, and Fiber's native Canvas
ignores the web DPR override: the wrapper lays out a smaller GL view and scales
it back to the intended visible size. Camera fitting follows the smaller layout.
The web Canvas remains unchanged.

Verified visibly changing swimmer positions over time and pause/resume on the
booted iPhone simulator. Real-device performance and maximum-resident load still
need measurement. No diagnostic text or blocking GL reads remain in the app.

## Water surface and staggered dives

The sanctuary now draws one translucent water plane above the swimmers and below
its dry shoreline. A single mesh of gently moving ripple strips creates broken surface highlights;
no custom fragment shader, reflection pass, textures or postprocessing are used.
An initial per-pixel wave shader stalled the simulator software renderer and
was replaced with this two-draw-call version. Depth testing preserves
the island, and the surface does not intercept animal taps.

`sampleDive` staggers 38-second cycles by lane. Small collections spend more time
near the surface; with eight residents, approximately two to five are clearly
visible at a time. Animals descend and fade, remain hidden briefly, then return.
Each swimmer owns its fading materials so cached assets and other swimmers are
unaffected; those materials are disposed on unmount. Hidden swimmers cannot be
tapped. Close-ups remain fully visible. Pause/background behavior stops both
the water clock and the dive clock. Real iPhone GPU performance remains unmeasured.

With the extra alpha-blended water, even the lightweight version could overwhelm
simulator GL at 60 queued frames per second. Native simulator canvases now use a
20 Hz invalidation timer and demand rendering, while retaining one physical pixel
per displayed point. Physical iPhones retain the existing continuous loop and
2-pixel-per-point cap. The timer stops when the scene pauses or unmounts. A fake
clock test checks the 20-frame schedule and zero scheduled frames while paused.

## Directional underwater color

The water tint is now 27% at the center, feathered toward the scene edges so it
blends into the surrounding card. Each animal gets an isolated length attribute
and a small extension of its existing material: submersion mixes its lit color
into the habitat's water color and reduces alpha progressively from head to tail.
The rise phase uses a separate emergence gradient, so the head appears first as
well. A slight nose-down/nose-up pitch accompanies each direction. Close-ups keep
the unmodified material. This adds no animal draw calls or full-screen shader.

`npm run verify:underwater` checks all seven real assets for correct head/tail
orientation, private geometry/materials, and independent dive and rise uniforms.
Updated timing tests distinguish descent from emergence.

## Shared cruising behavior

The visible school now advances once per frame before individual animals render.
Species have different cruising rates, with slow pace changes and independently
changing route widths. A swimmer eases off as it approaches the animal ahead;
initial positions are spread around the island. Turns are rate-limited, banking
follows the turn, and tail/wing animation responds to cruising effort. The
existing independent head-first dive/emergence cycles and water effects remain.

This is a lightweight spacing system, not a full collision/physics simulation:
animals share a circulation direction, and silhouettes can still overlap in
projection. Tests simulate one, three and eight animals for five minutes, checking
center spacing, shoreline clearance, scene bounds, finite coordinates, turn rate,
pause and background resume. Simulator motion and pause/resume were also checked.

A second route pass adds species-scaled bends along each circuit: whale sharks
sweep broadly while mantas weave more. Additional ten-minute simulations cover
eight whale sharks and eight reef fish, and a 20 Hz versus 60 Hz comparison checks
that frame rate does not materially change route positions.

## Species rigs

The tiger, whale and great white sharks and the reef manta are driven by procedural
rigs instead of clip playback. Each frame, a swimmer's rig computes 12 (sharks) or
17 (manta) bone rotations from a handful of trigonometric terms and writes them to
its cloned skeleton; eight swimmers cost a few hundred rotation updates, far below
the skinning and draw cost. Assets stay within the existing budgets: 3,096–4,084
triangles, 136,800–212,504 bytes, one skinned vertex-colored draw call, no textures.
Pause, background and reduced motion freeze the rigs with the rest of the scene
(zero elapsed time means zero rig steps). Native frame timing with these rigs has
not been measured on a physical device.

## Low-poly ocean

The flat water plane, ripple strips and underwater shore rings are replaced by a
faceted ocean (details and tuning in `docs/ocean.md`):

- a jittered water lattice (2,058 vertices) displaced per vertex by four crossing
  wave layers;
- a low-poly seabed backdrop (2,400 vertices);
- a 128 × 128 depth map baked from the shoreline once per level.

This adds two draw calls. Both use custom shaders, so the earlier "no custom
fragment shader" constraint no longer holds. To stay clear of the per-pixel wave
cost that stalled the simulator, waves, Fresnel reflection and foam break-up are
all evaluated per vertex. Each pixel does one depth-map lookup, a
derivative-based facet normal, one highlight term and blending, with no discard,
render targets or screen reads.

Swimmers now render inside the environment and share its uniforms. Their
existing materials gain a depth tint, desaturation, a refraction offset and the
edge haze, with no extra draw calls. The dive fade now starts after a short
delay, and pitch follows the vertical velocity.

Verified in headless Chromium (SwiftShader) and in the exported web app:

- `npm run verify:ocean` passes (levels 1–6);
- `npm run verify:underwater`, `npm run verify:marine`, all Jest tests,
  TypeScript and lint on the changed files pass.

The iOS simulator's software renderer and physical devices have not been
measured with the new ocean. Check that first. If the simulator struggles,
raising `facetSize` and lowering the simulator canvas resolution are the
cheapest levers.

## Simulator frame pacing and lite quality

After the ocean pass, the home scene stopped animating on the iOS simulator. The simulator
draws GL in software, so the problem was measured the same way. The app's real scene ran in
headless Chromium on SwiftShader, a CPU renderer, pinned to one core. The canvas was
390 × 363 px, which matches the simulator's one pixel per point. Frames were stepped manually,
and a one-pixel read-back waited for each frame to finish.

| Scene (2 preview animals) | ms per frame |
| --- | ---: |
| Before the species and ocean work (`16b0b8a`) | 25 |
| After the ocean pass, full quality | 84 |
| Lite quality (this change) | 32 |
| Lite quality, 4 species animals | 37 |

Where the 84 ms went:

- **Ocean, about 66 ms.** Seabed about 31, surface about 37. Each full-screen layer costs 8–10 ms
  just to cover the screen, plus about 23 ms of per-pixel shading.
- **Two species animals, about 16 ms.** The per-vertex wave math is about 1.4 ms of that per
  animal. The species models cost about 35% more than the family models.
- **Island, about 3 ms.**

The expensive part was the new water, not mainly the fish.

The picture froze rather than just slowing down because expo-gl queues GL work for a worker
thread. The old 20 Hz timer requested frames regardless of whether the previous one had
finished drawing, so frames piled up. Two fixes:

- **Frame pacing (simulator only).** `SceneCanvas` renders each frame itself and waits on
  expo-gl's `flushEXP()`, which returns once all queued GL work has run. Only then does it
  schedule the next frame, at least 50 ms apart and leaving the JS thread idle for about 80% of
  the frame's cost. Any remaining excess becomes a lower frame rate instead of a frozen picture.
  Development builds log
  `[island] simulator GL: …ms per frame, about …fps` every 60 frames.
- **Lite quality on software GPUs.** This is the default on the simulator and emulators;
  `scene-quality.ts` controls it. The static seabed and water colors are baked per level into
  one 128² texture and drawn as a single opaque layer. The waves still move per vertex: facet
  shade is flat per triangle and highlights are smooth. Animals skip per-vertex wave math and
  carry the surface tint in their own shader, since there is no separate surface pass. Physical
  devices and web keep full quality.

To compare the tiers anywhere, set `EXPO_PUBLIC_SCENE_QUALITY=lite` or `full` and restart Metro
with `--clear`. Metro caches the inlined value otherwise. Verified:

- 109 Jest tests pass, including pacing tests with a simulated slow GL worker.
- `verify:ocean` checks the lite map at every level; `verify:underwater` checks the lite animal
  shaders.
- Forced-lite and full web exports both render.

The fixes have not yet been run on the iOS simulator itself, and physical-device timings are
still unmeasured. The species models were not simplified: the benchmark showed they are the
smaller cost, and lighter versions would ship extra assets for the simulator alone.


## Ocean sunfish, green turtle and steering navigation

Two species drafts join the island, and the shared circulation ring described under
"Shared cruising behavior" is replaced by steering navigation (see
`docs/marine-navigation.md`). Animals now keep lanes to pass one another, keep a
species-specific distance from the island and islets, and turn and bank smoothly.

- **Assets.** The ocean sunfish is 1,832 triangles and 79,480 bytes; the green turtle is
  1,226 triangles and 93,228 bytes. Each is one skinned, vertex-colored draw call, and
  each is lighter than any shark.
- **Simulation.** About 20 µs per frame for 2 animals and 70 µs for 8, measured in
  Node; allow several times that on a phone's JavaScript engine. The shore-distance
  field is built once per level, in about 10 ms. There are no per-frame allocations
  beyond small snapshot objects.
- **Rendering is unchanged by navigation.** Same scene before and after, on the
  SwiftShader benchmark above (390 × 363, one core):

| Scene, lite quality | Before (`cb8f164`) | After |
| --- | ---: | ---: |
| 2 preview animals | 36.2 ms | 36.6 ms |
| 6 species animals | 50.1 ms | 52.6 ms |

JavaScript time per frame is 1.0–1.6 ms in both. The differences are within run-to-run
noise; this machine measures about 4 ms slower than the earlier table. At full
quality, 2 animals take 94 ms and 6 take 109 ms. Each extra animal adds one draw call
and about 3 ms of CPU-rendered skinning and shading, which a phone GPU does not notice.
Physical-device timing is still unmeasured.

## Tuna school

The school of tuna (see `docs/tuna-school.md`) is one instanced mesh: one draw call for all 28 fish.
Each fish is a runtime mesh of 167 triangles, so 4,676 for the school. In lite quality the fish is
83 triangles, 2,324 for the school: six body sides instead of eight, fewer rings, and no finlets
or eyes, which are under two pixels there. The matrices and per-fish swim attributes are rewritten
in place each frame, with no allocation. The simulation steps at 30 Hz inside the animals' 60 Hz
loop, interpolated like the animals, and allocates nothing per step.

Measured on the SwiftShader benchmark above (390 × 363, one core, the two preview animals):

| Scene | No school | 28 fish |
| --- | ---: | ---: |
| Lite quality | 33.4 ms | 37.0 ms |
| Full quality | 86.6 ms | 94.8 ms |
| JavaScript per frame (included above) | 1.05 ms | 1.35 ms |

Timings vary by about 2 ms between runs. The school costs about as much as one more large
animal, on a renderer where every small triangle costs. With the full 167-triangle fish in lite
quality it cost 5–7 ms, which is why lite quality uses the lighter fish. On a phone GPU, 4,700
triangles and one draw call are negligible.

Measured in Node, the simulation adds about 26 µs per frame with the two preview animals and
42 µs with all six. Allow several times that on a phone's JavaScript engine, which is still well
under a millisecond. School size barely changes the cost: 20 fish cost about the same as 28, and
40 add about 13 µs. Profiling set the design: the frame test, angle wrapping and per-fish
trigonometry dominated the first version, and each now runs once per step or only where needed.

Set `TUNA_SCHOOL.size` in `src/lib/tuna-school.ts` lower to lighten the scene further, or to 0 to
leave the school out. Physical-device timing is still unmeasured.

## Instant start (October 2026)

The animals are on screen as soon as they can be, and Home's ocean is never rebuilt.

### Slimmer models

Every marine GLB is slimmed by `scripts/art/slim-marine.mjs` (run it after `npm run build:species`
or a Blender export): gltf-transform's dedup, prune (every node kept, so the rigs find their bones),
weld, resample (animation keys within 1e-5 of a straight line) and quantize (KHR_mesh_quantization,
read natively by three's GLTFLoader: positions 16-bit, normals 8-bit, vertex colours 16-bit, skin
weights bytes summing to exactly 255). No Draco or meshopt: their decoders need WebAssembly, which
Hermes lacks.

| | Before | After |
| --- | ---: | ---: |
| All 51 models | 7.97 MB | 4.71 MB |
| Parse, all 51, interpreter (`node --jitless`, the closest to Hermes), warm | 128 ms | 38 ms |
| Parse, all 51, interpreter, cold (first parse of each) | 184 ms | 61 ms |
| Parse, all 51, JIT (Node), warm | 31 ms | 34 ms |

Most of a parse without a JIT was GLTFLoader renormalizing every skinned vertex's weights. Weights
stored as bytes summing to 255 come through that pass unchanged, so `marine-loader.ts` skips it
while a model parses (`marine-assets.test.ts` checks every shipped vertex). The bodies are the same:
over every triangle corner, in the bind pose, under the procedural rig and through the Swim clip,
the largest difference is 0.0005 model units (a hundredth of a pixel on Home), normals within 0.4°,
colours within 0.2 of a step; renders of all 51 in their pose and mid-swim differ only in a few
anti-aliased edge pixels. `npm run verify:marine` reports the same as before.

### The seabed built ahead of time

Showing an island the first time used to work out its seabed: the lattice the seabed is drawn from and
the animals swim over (seabed-lattice.ts), the depth map's texels, the water's shoaling and the animals'
grid of the bottom. The Coral Reef's lattice was also worked out twice (once for the drawn seabed, once
for the animals: their caches had different keys). Now the two share one, and `scripts/bake-seabed.ts`
writes what each island alone at each level works out (and Home's island alone in the explorer, at a
phone's reach) to `assets/baked/seabed/*.bin` (1.5 MB in all; one file, 40 to 52 KB, is loaded for the island on show). It
was 8.8 MB until the numbers were kept to a sixteen-thousandth of a unit (`fine-numbers.ts`: the code works them out to that
too, so a bake is still the very same numbers), each put away as the step from the one before, and deflated. Once loaded (`seabed-assets.ts`), a scene uses it instead: the very same numbers. The
`seabed-bake-*.test.ts` tests compare every file with the computation, so a bake left stale by a change
to the seabed fails them: run `npx tsx scripts/bake-seabed.ts` again. Without a bake (several islands in
the explorer, another reach), everything is worked out as before.

Building a scene, in the app's order (depth map, seabed mesh, water, the animals' seabed, the swimming's
start with three animals), in Node: the interpreter (`--jitless`) is the closer to Hermes.

| | Before | After |
| --- | ---: | ---: |
| Coral Reef, level 1, interpreter | 8.4 s | 0.9 s |
| Coral Reef, level 6, interpreter | 11.7 s | 1.15 s |
| Kelp Forest, level 1, interpreter | 1.86 s | 0.62 s |
| Coral Reef, level 1, JIT | 582 ms | 239 ms |

What is left is mostly the swimming's own start (its shore fields and the distance fields for each body).

### Animals as they are ready, from launch

- **One by one.** `useMarineModels` hands the scene each model as soon as it is loaded; it no longer waits
  for the whole set. The ocean and the school swim on meanwhile, and each animal joins as its own model
  arrives: one already on the island whose model has only now loaded comes into view where it is, rising
  out of the deep blue head first over 1.6 s (`AnimatedMarine`'s `emerge`, the dive's own emergence); a
  newcomer at the end of another's turn still swims in from the open sea. While Home's picture still covers
  the scene (below), or with the scene still or paused, it is simply there. One model failing still shows
  the illustrated island with its "Try again".
- **At launch.** What Home's card showed last is kept on the device (`home-start.ts`: its island, level and
  animals' models). The root layout calls `startHome()` (one import, one call in `src/app/_layout.tsx`):
  it reads that record and starts loading those models and that island's seabed bake straight away, during
  the splash, while the collection is still being read. Nothing waits for it. Once Home is on show, the
  next level's bake and Home's island in the explorer load ahead.
- **The picture.** About three seconds after Home's own island is on show with all its animals, the card
  takes its picture (scene-snapshot.ts's capture) and keeps it: on a phone a PNG in the app's documents,
  on the web a small JPEG in storage. At the next launch the card shows it at once, until the live scene
  has drawn itself with its animals, then cross-fades (`instant-picture.tsx`; at once with Reduce Motion;
  in any case after 4 s). Only a picture of the same island is shown; while the collection is still being
  read it is taken to be the level the picture was kept at, and once it is known the live scene shows what
  is true. Under the picture nothing is built that no one would see.
- **Timing marks.** `performance.mark('scubago:scene-frame' | 'scubago:picture' | 'scubago:first-animal')`
  (`scene-marks.ts`), once each per launch, for measuring.

### Measured on the web

Time from opening the app to each mark, in Chromium with software WebGL (SwiftShader), a phone-sized
window and a collection at level 3 on Home's island with seven animals; before and after builds run in
turn. "Second launch" reopens the app after a first visit has kept the record and picture.

| | Before | After |
| --- | ---: | ---: |
| First launch: first animal on screen | 3.05 s | 2.93 s |
| Second launch: Home's island on screen (the scene's first frame / the picture) | 1.66 s | 0.99 s |
| Second launch: first live animal | 3.06 s | 2.16 s |
| CPU slowed 4x, first launch: first animal | 7.4–7.5 s | 6.7–6.8 s |
| CPU slowed 4x, second launch: first live animal | 5.6–6.1 s | 3.5–3.7 s |
| CPU slowed 4x, second launch: the picture | — | 1.4 s |

Medians of three runs (two at 4x, both shown). The web's JIT already parses models and works out a
single island quickly, so the first launch gains little there; the larger gains are on Hermes, which has
no JIT (see the interpreter rows above). At 4x one second launch had no picture: the first visit was
closed before all its animals had arrived, so none was taken.

Home's ocean is never rebuilt: with Home's island paused, going to the Field guide and the Logbook tabs
and opening and closing the explorer leaves it paused, its animals exactly where they were (the same
picture to the pixel, before and after this work).

### Limits

- The explorer with several islands in reach still works out its seabed (about 1.2 s with a JIT, much
  longer on an interpreter); only Home's island alone is baked for it. (It is now worked out once for each
  set of islands and level and kept, about 40% quicker the first time: see "Building less" below; and since then it
  arrives in slices, is saved on the phone and is made ready while Home is idle: see "Ready before you open it".)
- With Reduce Motion the island is still, and a still island is not photographed (as for Share), so the
  card takes no new picture; one kept earlier is still shown and replaced at once.
- Physical-device timing is still unmeasured.


## Drawing less (November 2026)

The card and the explorer drew every refresh (60 a second) however still the sea was, rebuilt each
animal's tap target at every redraw, left a bone texture behind for every animal that went, and
relinked the same shader programs at every switch of island. None of it changes how anything looks.

- **30 frames a second at rest** (`frame-pacer.tsx`). `SceneCanvas` runs its canvas on demand and a
  `FramePacer` asks for each frame, a little before it is due, `1000 / 30` ms after the start of the last.
  Everything is worked out from the time between frames (the swimming's own fixed step included), so
  animals swim at the same speed at any rate. The explorer draws at every refresh while a finger is
  on it (`explorer.touching`) or its view eases or glides (`explorer.moving`: a zoom button, "show the
  whole ocean", a tap on a reef creature), as it always asked to; the pacer puts its own next frame back
  after any frame, so the two never add up. A scene that is hidden, paused or behind another screen still
  asks for nothing. The animal close-up (`inspect`) keeps `fps={60}`. The simulator keeps its own pace
  (it waits for the GL worker). The slow-frame count of the dev log and the `ISLAND_PERF` badge is
  relative to the rate (`slowFrameMs`: 50 ms at 30 a second).
- **Bone textures.** `AnimatedMarine` frees its clone's skeletons when it unmounts (`skeleton-dispose.ts`).
- **Tap targets.** An animal's tap target depends on whether it has a handler, not on the closure the
  scene hands down at every render, and the body it is worked out from is measured once for each parsed
  model (`tapTarget`'s `source`): measuring skins every vertex. A rebuild used to measure the body
  wherever the animal was by then, in the world, so the oval of a reef fish ended up elsewhere in the
  ocean and a dolphin lost its own; it is now always the body at rest, which is what the first build gave.
- **Shader programs** (`program-keeper.tsx`). A canvas keeps what it has linked: a built-in material's
  program gets one more use, and the first material seen with each ShaderMaterial program stays alive
  (its code gets new numbers in three.js's cache once its last material goes, so the old program would
  never be found again). Going back to an island links nothing.

Measured in a browser with software WebGL (SwiftShader) and a collection at level 3 on three islands
(mid3), before and after builds run in turn:

| | Before | After |
| --- | ---: | ---: |
| Card at rest, frames a second (draw skipped: this machine's rasterizer can't do 60) | 59 | 30 |
| Card at rest, main-thread work (ms a second) | 150 | 98 |
| Explorer at rest / finger resting / dragging / glide over, frames a second | 57 / 60 / 60 / 60 | 28.5 / 60 / 60 / 30 |
| The scene's own work for 6 s of scene time (no drawing), interpreter / JIT, Coral Reef level 3 | 597-633 / 262-269 ms | 401-447 / 136-144 ms |
| GL calls for a frame: card / explorer | 148 / 359 | 146 / 376 |
| GL calls a second at rest: card / explorer (calls a frame x frames a second) | 8,700 / 20,500 | 4,400 / 10,700 |
| Tap targets built, island mounted then redrawn twice (9-10 animals) | 27-30 | 9-10 |
| Tap targets built through a run of 6 island switches and 2 explorer opens | 197 | 81 |
| Measuring bodies, first mount / every later mount, interpreter | 125-140 / 130-175 ms | 111-120 / 0 ms |
| Measuring bodies, first mount / every later mount, JIT | 36-42 / 14-18 ms | 29-52 / 0 ms |
| GL textures live in the card's context after 6 island switches | 36 | 5 |
| Textures live after 2 explorer opens and closes (all contexts) | 82 | 19 |
| Programs linked by 6 island switches (13 at first) | 63 | 14 |
| Revisit of an island links | 8-9 programs | none |

The animals' places agree to 1e-15 between the real scene stepped at 60 and at 30 a second after the
first seconds, and they swim the same distance each second. Stills of the card and the explorer before
and after look the same; the card without its animals, frozen, after six switches is the same pixel for
pixel but for a 30 x 25 patch of what moves by its own clock. The `ISLAND_PERF` badge reads
"60 fps · 0 slow" before and "30 fps · 0 slow" after (it would have counted every frame slow, late for 60).

The 4 textures left by each explorer open are three.js's own empty textures of the explorer's lost GL
context, not animals'.

Not done: the first measuring of a body still skins its vertices (about 14 ms a model in the
interpreter, once for each model a session meets); the explorer's programs, which it links afresh at
every open because it is a second GL context; unifying the animals' program variants (open water and reef
differ in code, not only in flags). On a phone to time: the card's and the explorer's feel at 30 a second,
the explorer under a finger, the first switch to each island.

## Building less (November 2026)

On a phone the islands' JavaScript is the wait: the explorer rebuilt its whole archipelago at every open
(about 18 s under `node --jitless`, the closest stand-in for Hermes, with five islands; four fifths of it
the seabed's maths, two fifths the one function that measures how far a point is from a shore), Home built its
ocean twice on a first launch, and every island pill rebuilt everything. None of it changes how anything looks
or swims: every number the islands and animals are made from is the same (477 fingerprints: every coast,
coral, kelp and seagrass mesh at every level, full and lite, each mounted twice; depth maps; lattices; the
animals' paths in Home's and the explorer's worlds), and `npm run verify:swim` still finds 0 clipped, 0 on
land, 0 grazing (a subset of it is byte-identical before and after).

- **A faster, exact shore distance** (`shoreDistance`, island-outline.ts). A shoreline's edges are kept in
  runs of eight with a bounding box each; a point looks first in the run that held its last nearest edge,
  then only in runs whose box could hold a nearer one, and counts crossings only in runs its row falls in.
  The very same numbers, bit for bit, as walking every edge (`shoreDistanceByEdges`, kept as the oracle and
  tested on 100,000 points over every shape and level). Runs of eight were the quickest of 4, 6, 8, 12 and 16.
- **Exact trims.** `bankDepth` leaves out a platform, saddle, cay or rock that cannot change the answer (a
  `pruned` flag turns it off for the tests); the direction away from the shallows, which most fields are never
  asked for, is worked out when first asked (`distanceTo`); the depth map's region weights make nothing per texel.
- **Worked out once.** `coralHeads(level)` (frozen, shared) and `shorePolygons` are found once; the depth map
  works out no coral heads where it is baked; the seagrass search skips ground too far from every shore.
- **Nothing is built until the level is known** (`sanctuary-scene.tsx`). Home without a kept picture, and a
  cold explorer, built the ocean at the first level while the collection loaded and again at the real one.
- **The explorer's ocean is kept** (`seabed-depth.ts`): the last eight sets of islands' depth maps and, for each,
  the last three reaches of water, let go of with the baked seabeds (0.3 MB for a lone island, 2.9 MB for the
  explorer's five).
- **Built geometry is shared** (`geometry-cache.ts`): coasts, corals, kelp and seagrass are made once and
  handed to every mount, canvas and island pill. A mesh never disposes a shared geometry itself
  (`useHeldGeometry`): it is disposed, its graphics-card buffers freed in every renderer, only once it has left
  the cache and nothing holds it. Bounded at 24 geometries and 24 MB, least recently used first; all five
  islands at level 6 hold 13 geometries and 15.8 MB (9.6 MB at lite quality). A coast that differs between
  levels only by its islets is made once for each number of islets.

Measured with the same harness on the original and the changed tree, runs alternating (`node --jitless` on
the process's CPU time; V8 on wall time, where the first run of a fresh process is mostly the engine warming
up, so its differences are small and noisy), median of three, before -> after:

| | jitless | V8 |
| --- | ---: | ---: |
| Home's island built cold, level 1 / 3 / 6: reef | 1.90 / 1.96 / 2.56 -> 1.44 / 1.48 / 1.83 s | 0.45 / 0.49 / 0.61 -> 0.39 / 0.52 / 0.53 s |
| mangrove | 2.20 / 2.13 / 2.50 -> 1.53 / 1.52 / 1.72 s | 0.48 / 0.42 / 0.50 -> 0.47 / 0.41 / 0.45 s |
| kelp | 1.11 / 1.15 / 1.31 -> 0.99 / 0.95 / 1.06 s | 0.30 / 0.30 / 0.31 -> 0.28 / 0.28 / 0.35 s |
| volcanic | 0.93 / 0.97 / 1.06 -> 0.91 / 0.83 / 0.94 s | 0.27 / 0.26 / 0.31 -> 0.26 / 0.27 / 0.28 s |
| wreck | 0.96 / 0.95 / 1.19 -> 0.77 / 0.87 / 0.87 s | 0.24 / 0.24 / 0.26 -> 0.24 / 0.24 / 0.27 s |
| Explorer, first open, 5 islands, level 1 / 3 / 6 | 17.9 / 18.7 / 29.1 -> 11.4 / 11.5 / 14.7 s | 1.97 / 1.87 / 2.36 -> 1.61 / 1.61 / 1.77 s |
| 3 islands | 11.5 / 12.0 / 18.3 -> 7.1 / 7.1 / 9.5 s | 1.27 / 1.20 / 1.63 -> 1.18 / 1.19 / 1.32 s |
| 1 island (baked) | 2.0 / 2.0 / 2.5 -> 1.4 / 1.5 / 1.9 s | 0.41 / 0.48 / 0.63 -> 0.42 / 0.53 / 0.60 s |
| Explorer's ocean (depth map, seabed, water), 5 islands, level 3: first open / every open after | 11.6 / 9.0 -> 6.2 / 0.06 s | 1.12 / 0.64 -> 0.92 / 0.02 s |
| level 6: first open / every open after | 21.9 / 16.9 -> 8.8 / 0.06 s | 1.51 / 0.92 -> 1.06 / 0.02 s |
| Second mount of the eight island parts, level 3 | 2.56 -> 0.08 s | |
| Home's island pills, level 3, first visit: reef / kelp / volcanic / mangrove / wreck | 1.91 / 1.03 / 0.94 / 2.03 / 0.95 -> 1.42 / 0.93 / 0.86 / 1.63 / 0.71 s | |
| going back to the reef / the kelp | 1.35 / 0.45 -> 0.22 / 0.10 s | 0.47 / 0.19 -> 0.11 / 0.03 s |

In a browser with software WebGL (SwiftShader) on the web build, the app's own timing marks and the
browser's long tasks, median of three runs in turn at full speed (and two at 4x slower CPU, in brackets):
the cold explorer's first animal 3.7 -> 3.1 s (4x, mean of two: 10.8 -> 8.4 s) and its longest blocking task
1.5 -> 1.1 s; opening the explorer from Home a second time blocks the main thread for 1.4 -> 0.56 s (4x, mean
of two: 5.7 -> 1.5 s); Home on a first launch shows its first animal at 2.4 s either way at full speed (the
first ocean builds in a fraction of a second on the web's JIT, alongside the collection loading), and at 4x
slower CPU in 7.7 -> 5.9 s (mean of two): the slower the engine, the more the one build instead of two saves.
Home with a kept picture is unchanged (1.8 s). Stills of Home and the explorer before and after show the
same islands, corals, forests and boats in the same places.

Not done: the animals' simulation is still started for every island at every mount (about 0.55 s an island
under `--jitless`, 0.09 s more for each animal after the first), the first mount of each island's coast and
props (the corals' own copy for the water's tint is 60 ms a mount even from the cache), the explorer's
five-island ocean the first time (6.2 s of the 11.5 s at level 3 under `--jitless`: it has no bake; since sliced, saved and made ready: see below), islets and the level-4 palm, which are small and still built at each mount. On a phone to
time: Home on a first launch and after a level-up, the explorer's first open with one, three and five
islands, and its second open, going back to an island pill, and memory after a session of opening the explorer
(`geometryCacheSize()` in geometry-cache.ts reports what is kept).

## Building in steps (November 2026)

However quick each part had become, the scene was still built in one task: the ocean, every island's coast, corals and forests,
the animals' swimming and each animal, mounted in one go. On a phone nothing on screen answered for that long (about 1.5 s on Home and
11 s in the explorer with five islands, under `node --jitless`), and the explorer built islands nobody could see before the one it
opened on. Now a scene is built in steps, each in a task of its own with the screen drawn in between, nearest and most visible first.
Nothing that is built looks or swims differently: the same code makes the same numbers.

- **The order** (`stager.ts`, `staging.tsx`). A step belongs to an island (or to none: the sea between) and has a stage: its coast,
  then what grows on and round the island (corals, the kelp forest, seagrass), the animals' swimming, each animal, then its small life (the
  props come before the animals so that an island new to the scene, shown whole once its coast and props are built, is not held back by its
  animals: "Islands that are already there" below).
  The next step is always the pending one of lowest rank: islands in or near the view before the rest, then stage by stage, so every island
  in view has its coast before any has its props, and its props before any has its swimming, and its first animal before any has its second. Nothing but the ocean is built before
  the scene's first frame has been drawn. In the explorer "in or near the view" is `islandsByView` (explorer-view.ts): the islands whose
  swimming areas reach into the water the screen shows, with a quarter of the screen to spare; it is asked afresh before every step, so an
  island the camera nears (a drag, a pill, the zoom out) moves to the front of the queue.
- **Pace.** Steps follow one another straight away while frames keep coming (the last no older than 50 ms), wait for a drawn frame after a
  step of 30 ms or more, and ask for a frame themselves only when the scene is drawing none (still, paused, Reduce Motion). A scene that is
  hidden builds nothing. A step the scene never shows is given up on, so one lost part never stops the rest.
- **Slices** (`sliced-geometry.ts`). A coast is one geometry made by one long run of code. The coasts of the Coral Reef, the Mangroves, the Volcanic Pinnacle
  and the Kelp Forest and the reef's corals are now generators: the same code in the same order with places to stop, which the stager
  runs about 12 ms at a time, each slice a task of its own; the mesh is made when the last is done. Written this way the
  geometry is the same, bit for bit (below). The Shipwreck's coast, the kelp forest itself, the seagrass and the animals' swimming start are
  still one step each.
- **Animals one at a time** (`marine-swimmers.tsx`). The swimming starts with nobody on the island, and each species joins in a step
  of its own (a pod or a squadron with its group), sized as it always was: group sizes are worked out for everyone together when the
  swimming starts and kept. An animal that joins while the scene is on show rises out of the deep blue where it is, as one whose model
  arrived late already did; under a picture, or on an island built before, it is simply there.
- **Growing in.** (Replaced: see "Islands that are already there" below.) What arrived after the first frame grew from nothing over 0.6 s
  (`Arrive`, like a new coral at a level-up); under a picture of the scene, or with Reduce Motion, it was simply there. It still can be
  (`EXPO_PUBLIC_ISLAND_ARRIVAL=grow`); by default an island is now shown whole.
- **The explorer's picture.** Home's mechanism (instant-picture.tsx, scene-snapshot.ts, home-start.ts), for the explorer's opening view.
  Once everything in view is built, the view has not been moved and no good picture of it was shown, the scene takes a picture of it
  1.5 s later (twice the screen's size; a PNG on a phone, a JPEG on the web) and keeps it under the key of that view: the islands in the
  ocean, the level, the island it opens on and the shape of the screen (`explorerViewKey`). The last four views are kept (two on the web,
  where they sit in storage). The next time the same view opens, the picture is on screen at once, over the scene being built, and
  cross-fades away once the scene has drawn all that is in view with its animals (at once with Reduce Motion), or in any case after 12 s (Home's: 4 s),
  or the moment a finger, a button or the wheel moves the view (it would be a picture of where the view was). A picture of another view,
  another level or another set of islands is never shown. It covers the wait for the collection to be read too. Frames drawn while the
  stager still has something in view to build do not count towards "drawn" (the canvas's first two frames come before its islands have said
  what they have to build: they once ended the picture some 50 ms after mount, in 2 of 9 reopens on the web, with the build still seconds
  from done), and the explorer's picture waits up to 12 s, not 4: with the CPU slowed 4x it went at 5 to 6 s while the build ended at 8 to 9 s.
- **Marks.** `scubago:explorer-frame`, `-animal`, `-built` and `-picture` beside Home's `scene-frame`, `first-animal`, `scene-built`, and a
  measure `scubago:step <island> <stage>.<n>` for each step, for measuring on a phone.

Identical: the 417 fingerprints of `perf-build` (every coast, coral, kelp and seagrass mesh at every level, full and lite; depth maps,
lattices, the animals' paths) are the same before and after, and the 60 meshes made in slices (the four coasts and the corals, full and
lite, levels 1 to 6) are the same bit for bit when made under a stager a slice at a time as when made in one go. `npm run verify:swim --
--one-by-one` (nobody on the island to start with, each species joining in its turn, as the steps bring them in) finds 0 clipped, 0 on land
and 0 grazing over the five islands at six levels, as the sweep with everyone at the start does, and `swim-depth.test.ts` runs that coarsely.
Stills of Home's first launch and of the explorer's first and second opening (the second with its kept picture) read as the same islands,
corals, forests and animals as before, built in the order above.

### Measured

The same tree built in one go (no stager above the scene) and in steps, in Node, one fresh process each, runs alternating, median of three;
`--jitless` (the interpreter) is the closest to Hermes; frames are stood in for by one every 33 ms costing 8 ms of the thread, as on a phone
where the GPU does the drawing (`perf-build/staged-build.tsx`). ms from the start of the build:

| Home, level 3 | one go: all on screen | in steps: sea | coast | first animal | all built | longest task, one go -> in steps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Coral Reef, jitless | 1387 | 35 | 687 | 1072 | 1789 | 1387 -> 208 |
| Kelp Forest | 1029 | 32 | 246 | 625 | 1050 | 1028 -> 249 |
| Volcanic Pinnacle | 859 | 33 | 354 | 759 | 970 | 858 -> 259 |
| Mangroves | 1546 | 33 | 1016 | 1425 | 1841 | 1546 -> 250 |
| Shipwreck | 737 | 34 | 215 | 645 | 842 | 736 -> 279 |
| Coral Reef, level 1 / 6 | 1299 / 1933 | 35 / 36 | 667 / 616 | 1037 / 1110 | 1599 / 2085 | 1299 / 1932 -> 214 / 249 |
| Coral Reef, V8 | 539 | 39 | 342 | 531 | 711 | 539 -> 121 |
| Kelp / Volcanic / Mangroves / Shipwreck, V8 | 390 / 346 / 643 / 258 | 33-37 | 204 / 243 / 482 / 183 | 345 / 409 / 690 / 348 | 462 / 448 / 783 / 381 | 390 / 346 / 643 / 257 -> 89 / 106 / 128 / 116 |

| Explorer, level 3, 3 animals an island | one go: all on screen | the ocean (the first frame) | opening island's coast | its first animal | everything in view | every island | longest task, one go -> in steps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 island, jitless | 1363 | 57 | 655 | 1015 | 1729 | 1729 | 1363 -> 214 |
| 3 islands, jitless | 7344 | 3539 | 4969 | 6415 | 8172 | 8172 | 7344 -> 3539 |
| 5 islands, jitless | 12063 | 6443 | 7815 | 9281 | 10977 | 12616 | 12062 -> 6443 |
| 1 / 3 / 5 islands, V8 | 408 / 1169 / 1652 | 41 / 423 / 683 | 277 / 803 / 1161 | 420 / 1122 / 1461 | 573 / 1500 / 1820 | 573 / 1500 / 2079 | 407 / 1169 / 1652 -> 90 / 422 / 683 |

The work is the same (the sum of the tasks is within 4% either way, and less on the Kelp Forest and at level 6), so all built comes 0 to
0.8 s later than the one go, and everything is on screen sooner than that: the sea in a frame, the island in view in about half the one
go's time or less. What the ocean costs (the explorer's first task: 3.5 s with three islands and 6.4 s with five under
`--jitless`) is the ocean's own: it is not built in steps here. After it, what is still one task over 100 ms under `--jitless` is the
animals' swimming start (150 to 450 ms an island: marine-motion.ts), the first three animals of an island to join it (105 to 140 ms each),
the Shipwreck's coast (110), the mangroves' seagrass (175) and the kelp forest (195); a slice of the reef's or the mangroves' coast
that merges its parts is 105 to 120 ms. Under V8 the longest build task after the ocean is 90 to 130 ms (the swimming's start).

In a browser with software WebGL (SwiftShader, a 200 x 430 window, V8, median of three, before and after runs alternating) the first
drawn frame comes 0.15 to 0.35 s sooner (Home with a kept picture 1177 -> 1023 ms, a first launch 1638 -> 1279 ms, the explorer from
Home 1508 -> 1109 ms), the first animal is 0.25 s later with a kept picture (1815 -> 2072 ms) and the same on a first launch, and the longest
task after the explorer's tap goes 1200 -> 802 ms, but the whole build takes longer there: every frame is drawn by the CPU, 100 ms or more
of the main thread, and a program's first draw compiles it, 300 to 900 ms; the one-go build pays both once, in one task, and the steps pay
the compiles in the frames of the animals' first draws and a frame between steps. The longest tasks left there are those frames, not a build
step (mostly under 80 ms each: the `scubago:step` measures). Under a 4x slower CPU the longest task of Home with a kept picture is
1.35 -> 0.63 s (mean of two). On a phone the GPU draws and compiles off the JavaScript thread, so the interpreter table is the closer.

Not done: the animals' swimming start and each early join (marine-motion.ts), the kelp forest, the seagrass and the Shipwreck's coast
(each still one step: the kelp and seagrass builders and the wreck's shared cache would need their own generators); the explorer's ocean
(another change); the shader programs compile at the first draw of each variant, spread over the frames the steps bring them in
(about eight variants of the animals), which is the next thing a phone will show; a pill switch on Home still builds the island afresh, in steps
(an island seen before is now there at once: see "Islands that are already there").
To time on a phone: Home's first launch, with and without a kept picture (`scubago:scene-frame`, `first-animal`, `scene-built`), the explorer's first
and second open with one, three and five islands (`scubago:explorer-frame`, `-animal`, `-built`, `-picture`), the steps' lengths (the `scubago:step`
measures), whether the picture is there from the first frame, and whether the animals' arrival and the islands growing in read as smooth.

## Islands that are already there (November 2026)

After building in steps, every island pill on Home and every opening of the explorer still staged its islands piece by piece and grew each piece
in from nothing, though the geometry was cached and the work, warm, is small (Home's reef at level 4, a second time in one process: 1368 -> ~200 ms
under `node --jitless`; the explorer's five islands 11.8 s -> ~650 ms). What the owner saw was an island coming up out of the ground every time:
the lagoon, then the forest growing from a dot over a second or more, and in the explorer the same for each island.

- **An island built before is simply there** (`built-islands.ts`). Once an island's coast and what grows on and round it have all been shown,
  it is remembered for the session by its shores, level and quality tier (the same key as its cached geometry). Mounted again (the pill
  switched back, the explorer opened again, an island seen on Home and then in the explorer), its coast, corals, forest, seagrass and the sea
  between are in the first commit: no step of theirs goes to the stager and nothing grows (`SeenContext`, `Stage staged={false}`). The
  animals are the exception, since their simulation is made afresh each time: they still join in steps of their own, but without rising.
- **An island new to the session is shown whole** (`Whole` in `staging.tsx`). Its coast and what grows on and round it are built in steps as
  before (a sliced coast, the corals) but kept hidden, and appear all at once when the last of their steps has opened: no piece grows and no
  piece pops. `arrival()` in `staging.tsx` is the one switch: `whole` (the default) or `grow`, the earlier way, each piece growing as its
  step opens (`EXPO_PUBLIC_ISLAND_ARRIVAL=grow` for comparing them, and the place a nicer arrival would plug in). What a level-up adds
  (`unlock.tsx`: the palm and corals growing, an islet rising) is deliberate and is untouched.
- **The picture waits for the stager** (`instant-picture.tsx`): see "The explorer's picture" above.

Measured on the web (V8 + software GL, so ratios, not phone milliseconds; three runs of each, interleaved, base against new; the machine was
shared and busy):

| | before | after |
|---|---|---|
| Home pill back to a built island: steps staged / pieces that grow | 7 / 2 | 5 (the animals) / 0 |
| Explorer reopened, with its picture: steps staged | 30 | 21 |
| Same: the last step ends at | 3.3 and 3.1 s | 2.8 and 3.0 s |
| Same: main-thread long tasks in the first 4 s | 2.3 and 3.1 s | 1.8 and 2.1 s |
| Explorer first opened, no picture, the reef built on Home | the reef's forest grows from a dot over ~4 s | the reef is complete in the first live frame |

Stills read for each: the Home pill switched back and the explorer opened with no picture (the island complete in its first frame, not
growing), a first visit (the island appears whole), the explorer reopened under its picture, and a level-up (the islet still rises).

What whole arrival costs: the island of a first visit appears once all of its coast and props are built, not as the first piece is. On Home's
first launch with no kept picture (the reef alone, three runs, medians) the forest was first on screen at 4.0 s (2.7 to 4.6 s) and all there at
7.6 s (6.7 to 8.3 s); with the steps in the order they had (coast, animals, props) the whole island came at 7.3 s (6.9 to 7.9 s), nearly as late
as the old way finished. With the props
built before the animals (coast, props, animals) the whole island is there at 3.7 s (3.4 to 4.3 s), sooner than the first piece was before; the
first animal comes at 3.4 s (3.6 s before) and everything is built at 5.5 s (6.3 s before; the runs vary by seconds on this busy machine). The
animals now join a little after the island rather than before it, which keeps them from swimming over water the island is about to appear in.

Identical: the 162 fingerprints of `perf-build --quick --explorer`; `npm run verify:swim` 0 clipped, 0 on land, 0 grazing in all 30 cases.

## Ready before you open it (November 2026)

The explorer's ocean of several islands (its depth map and region maps, the seabed's lattice and the water's
shoaling) was the longest wait of its first open: 6.2 s of 11.5 s at level 3 under `node --jitless` (the closest
stand-in for Hermes) for the five islands, 8.6 s at level 6, all in one task that froze the screen, and the same
numbers every time for the same islands, level and reach. It now arrives in slices, is kept on the phone, and is
made ready while Home sits idle. Every number is the same as before.

- **Slices** (`slices.ts`). The depth map, the seabed's lattice and the water are written once as generators that
  yield between a texel row, a ray of an island's terrain and a row of the water (`depthTexelSteps`,
  `seabedLatticeSteps`, `waterVertexSteps`). The plain calls (`depthTexels`, `waterVertices`, `lattice`, the tests, the
  bake script) run them to the end at once; `runSliced` runs them a slice at a time, giving the thread back with a
  zero timeout, working about 12 ms while idle and 40 ms while someone waits (a slice stops before a step that would
  take it over, judged by the last one). The same code gives the same numbers: `seabed-steps.test.ts` checks every
  array against the plain call, and the arrays hash the same as before. They also come out the same through the Babel
  transform an Expo Go dev bundle gets on a phone (generators as regenerator state machines) as through native
  generators. Worked out in slices the ocean costs no more: five islands at level 3, 6.3 s at once and 6.5 s sliced.
- **The gate** (`useSeabedReady`, `seabed-assets.ts`). The explorer's islands without a bake shipped wait for their
  ocean (held, read back, or worked out) through the readiness gate the scene already had, and no longer. A scene that
  stops waiting (a screen whose reach turned out wider than the first frame's, or one that closes) lets go of what it
  asked for, and an ocean only waiting scenes asked for is given up at the end of its slice. Home's island alone, with
  its bake shipped, is as before.
- **Saved** (`ocean-store.ts`, `ocean-files.ts`, `ocean-files.web.ts`). A worked-out ocean is held in memory (the last
  three, in `seabed-bake.ts` beside the shipped bakes, so the scene finds it by the same lookups) and written to a file
  in the cache directory (IndexedDB on the web), the last four kept. A file is the bake format with the region maps
  added and a digest of its numbers, written under a temporary name and moved into place; its name is a hash of the
  islands in the explorer's order, the level, the reach and a version. A file that is damaged, cut short, from another
  version or another ocean is ignored and deleted. Five islands come to 1.64 MB (1.67 at level 6), three islands to
  1.05 MB (1.09); making the bytes takes 16-32 ms and reading them back 27-41 ms under `--jitless` (8-20 and 18-27 ms
  under V8; 15 ms for the read from IndexedDB in the browser).
- **The version** (`ocean-version.ts`, `ocean-fingerprint.ts`). The explorer's oceans are not baked into the app, so a
  change to the seabed's or the water's maths must not leave old files in use. The version is a digest of the shipped
  bakes and of three oceans of several islands worked out in full (the whole archipelago at level 6, a part of it in
  another order on a wide screen, two islands at level 3). `ocean-version.test.ts` fails while the code makes other
  numbers than the version was written for (checked by changing a sandbar's width in `banks.ts`: all three probes
  fail), and `npx tsx scripts/bake-seabed.ts`, which already rewrites the bakes, writes the version again.
- **Ready ahead** (`ocean-ahead.ts`, called from Home's screen). Once Home has an animal on show (`whenMarked`), the
  phone has been left alone 2.5 s and is idle (`requestIdleCallback` where there is one), the ocean the explorer will
  ask for (the islands found so far in its order, at `home.level`, with the water's reach for this screen:
  `waterReach`) is read back or worked out in 12 ms slices and saved. It is made again after a level-up, a newly found
  island or a screen that reaches farther, and not when it is held or saved, or is Home's island alone on the usual
  screen.
- **The other islands' animals' seabed** is baked like the Coral Reef's: the kelp forest, volcanic pinnacle,
  mangroves and shipwreck bakes now hold the animals' grid of the bottom, which was rasterised from the lattice at
  the first show of each island and level. `createSeabed` takes 92-146 ms under `--jitless` without it and 1.5-4 ms
  with it, the very same grid. The bakes grow from 6.4 MB to 8.6 MB.

Measured with the same harness on the tree before and after, runs alternating, median of three (`node --jitless` on
the process's CPU time; V8 on the same): what the explorer waits for before it can build its islands. "Before" is one
task; "sliced" is the first open of a phone that has not had the ocean ready, waiting for it with 40 ms slices;
"ready" is an open after Home had it made (or the next launch, read from the file): the read and the scene's own
calls in it.

| | before (longest task) | sliced (longest task) | ready (read + scene's own, longest task) |
| --- | ---: | ---: | ---: |
| 5 islands, level 3, `--jitless` | 6.22 s (4.08 s) | 6.26 s (68 ms) | 0.13 s (0.04 + 0.09, 47 ms) |
| 5 islands, level 6, `--jitless` | 8.63 s (5.53 s) | 9.00 s (87 ms) | 0.14 s (0.04 + 0.10, 50 ms) |
| 3 islands, level 3 / 6, `--jitless` | 3.49 / 5.10 s (2.10 / 2.92 s) | 3.63 / 5.23 s (64 / 84 ms) | 0.09 / 0.10 s (35 ms) |
| 5 islands, level 3 / 6, V8 | 1.06 / 1.12 s (0.78 / 0.79 s) | 1.09 / 1.15 s (44 / 41 ms) | 0.09 / 0.10 s (37 ms) |
| 3 islands, level 3 / 6, V8 | 0.64 / 0.75 s (0.43 / 0.51 s) | 0.68 / 0.77 s (40 ms) | 0.08 / 0.09 s (37 ms) |
| Home's island alone, level 3 / 6 | 41 / 43 ms | the same | the same (its bake ships) |

While Home is idle the work is in 12 ms slices: five islands at level 3 take 6.6 s of CPU (7.3 s with the pauses) in
718 slices, the longest 56 ms (level 6: 9.2 s, 799 slices, 76 ms). All but that one are under 30 ms, and it is
`coralHeads`, found once (50 ms at level 3, 80 ms at level 6, in `reef-coast.ts`), which Home's own reef needs too.
Making the file's bytes and reading them back are each a task of 16-41 ms.

In a browser (Chromium, software WebGL, a phone-sized window; the app's own timing marks, with `x:explorer-ocean` for
the explorer's ocean mounted, and the gaps between zero timeouts chained on the page's event loop), median of three
runs (the mean of two at 4x slower CPU) with the builds run in turn. The machine was shared with other work, so the
spread between runs is wide:

| | before | after |
| --- | ---: | ---: |
| Explorer opened cold (a log never opened on Home), five islands at level 3: first animal / longest gap | 3.8 s / 1.84 s | 3.0 s / 0.88 s |
| ... five islands at level 6 (63 species): first animal / longest gap | 5.2 s / 2.2 s | 3.9 s / 0.14-1.7 s |
| Home, then the explorer, five islands at level 3: tap to the ocean mounted / longest gap | 2.09 s / 1.61 s | 1.55 s / 0.83 s straight away, 1.43 s / 0.91 s after Home had been idle 12 s |
| ... five islands at level 6 | 2.74 s / 2.36 s | 2.27 s / 1.59 s, 2.02 s / 1.55 s |
| ... three islands at level 3 / 6: tap to the ocean | 1.66 / 2.51 s | 1.31 / 2.29 s, 1.56 / 1.89 s |
| ... Home's island alone (its bake ships): tap to the ocean | 1.26 s | 1.30 s, 1.75 s (no change) |
| CPU 4x slower, Home then the explorer, five islands at level 3: tap to the ocean / longest gap | 5.4 s / 5.1 s | 2.9 s / 2.4 s |
| ... five islands at level 6 | 8.1 s / 7.5 s | 5.8 s / 4.7 s |
| An ocean saved in IndexedDB, a new browser session, five islands | | 1.64 MB read in 15 ms; the ocean mounts at 1.8 s |

The sliced wait is not quicker in wall time (a cold explorer at CPU 4x slower mounts its ocean later, 11.7 s against
8.0 s for the level-6 five islands, with the first animal at about the same 11.2-11.9 s); what is better is that the screen
is not frozen for it and the animals' models load meanwhile, so the first animal follows the ocean by under 100 ms
rather than a second or three later. What remains after it is the scene's own build, the coasts, props and each
animal's start, in one task (about 1.2 s at full speed in some runs of the level-6 five islands, 4.3 s at 4x slower):
it was then the longest block of the explorer's opening (the steps of "Building in steps" above split it; the numbers here were taken before them). In the 12 s Home sat idle the page
shows one gap of 300-520 ms, in every profile including the one island with no ocean to make: it is Home's own picture
being taken, and the slices add no gap over 53 ms.

Not done: the animals' grid of the bottom for each island of the explorer (about 0.1 s each under `--jitless`, five
of them at the explorer's open) could be saved with the ocean (0.45 MB more); `coralHeads` and the islands' coast
builders are not sliced. On a phone to time: the explorer's
first open with and without Home having been left idle (and after a level-up or a newly found island), the second
launch (the file read), Home's frame rate while the ocean is made, the cache directory's file after the system has
cleared its caches, and the size of the app with the baked grids.

## The explorer's ocean ships with the app (November 2026)

A diver who opens the explorer for the first time (a new install, or right after a level-up or a new island, before Home had time to make the
ocean ready) used to wait for the ocean to be worked out: 6.2 s with five islands at level 3 and 8.4 s at level 6 under `node --jitless` (the
closest stand-in for Hermes), in slices that kept the screen alive but did not make the wait shorter. The ocean of the islands a diver can have is
the same numbers every time, so it now ships with the app, worked out ahead of time, and the first open reads it: 0.14 s for the five islands under
`--jitless`, in steps no longer than 10 ms. Every number is the same as the computation gives.

- **What can be shipped.** Home's island is always first in the explorer's list (`foundIslands`), and the others follow in the order they were found.
  The level comes from the species count (3 species is level 2, 8 is level 3: `levelForCount`), so a diver of level 1 has found at most two other
  islands and one of level 2 or more may have all four: 85 sets of islands and levels (10 at level 1, 15 at each of levels 2 to 6), 336 lists in all
  with their orders. The explorer's water on any phone, or a tablet held upright, reaches 20 units each way (`waterReach`); only a screen wide enough
  to need more (a tablet on its side) works the ocean out as before, as does anything else nothing ships for.
- **What is shipped** (`assets/baked/ocean`, 130 files, 2.28 MB, all deflated: a zip around them gains nothing; the sizes below are from before
  `fine-numbers.ts`, when they came to 3.76 MB). Not the arrays (1.6 MB for the
  five islands, 85 of them would be 100 MB) but what the code cannot make quickly, kept as small as the ocean's structure allows:
  - a *pack* for each set and level (85, 2.29 MB): the depth map's four planes (each as predicted from its row above or its left neighbour), the
    water's shoaling, and the heights of the open sea's floor between the islands. These are the same in every order of the islands after Home's, so
    one pack serves them all;
  - a *table* for each island and level (30, 1.3 MB): the heights of the seabed round the island, ray by ray, which are the same in every set that
    has the island except at a few vertices (0 for the Kelp Forest and the Shipwreck, about 30 for the Mangroves, 75 for the Volcanic Pinnacle, 80
    to 120 for the Coral Reef) where the shallow bank between the islands is nearer the surface: the pack holds those. The Coral Reef's table holds
    its rays' x and z too, which are dear to find;
  - the *region maps* of each set (15, 158 KB): whose water each texel is. They do not depend on the level, and one plane for each island goes to
    its channel in any order of the islands.
  Everything else (the plain shores' rays, the triangles, the water's own vertices) is made by the same code as always: `seabedLatticeSteps`
  takes a `known` argument (`LatticeKnown`) naming the numbers it need not work out, and `regionFiller` (seabed-depth.ts) is the one formula for the
  region maps, with a short way for islands that each have a water of their own. `src/lib/inflate.ts` reads the files back (there is no zlib in
  Hermes): 14.7 ms for 300 KB under `--jitless`, tested against node's zlib.
- **Where the ocean store looks** (`ocean-store.ts`): held in memory, a saved file, the shipped files, working it out. A shipped file that is not in the
  app, fails its digest, does not inflate, is for other islands or is not the size of the ocean is a `console.warn` in a development build (once for
  each ocean) and the ocean is worked out as before: nothing throws. The shipped ocean is never written to a saved file, so the phone's files stay
  for the oceans nothing ships. Islands, an order (Home's island not first) or a reach nothing ships for are worked out too.
- **Why Home must be first.** Far from every shore, `nearest` (seabed.ts) falls back to the first island in the list, so the depth map and the water
  differ in the open sea (about 4,000 to 6,000 texels) if another island is listed first. The app never does; `oceanPackName` gives no name then.
- **Exactness.** `scripts/bake-oceans.ts` (run by `npx tsx scripts/bake-seabed.ts`, or `npm run bake:oceans`) works out all 85 oceans the slow way,
  unpacks every pack again from the bytes it is about to write (with and without its region maps) and compares it with the computation number for
  number (`Object.is`); a pack that differs is never written. `npm run verify:ocean-packs` (about three minutes) works out every one of the 336 lists
  of islands from nothing and compares it with what the ocean store hands out from the files on disk: 314,243,580 numbers identical (depth map, region
  maps, shoaling, lattice vertices and triangles), at levels 1 to 6. The ocean version (`ocean-version.ts`) records the files' digests, so a saved
  ocean from before a change is never used and the version test fails while the files are not the ones it was written for;
  `ocean-pack-shipped.test.ts` unpacks the shipped packs of the version's probes to the very fingerprints it records, and `ocean-pack.test.ts` and the
  store tests make files from the computation for small sets and check each way a file can be wrong. A change to the seabed's maths (checked by
  widening the sandbars in `banks.ts` by 0.05: 1,707 depth texels, 37 shoaling values and 94 lattice numbers differed) fails them until
  `npx tsx scripts/bake-seabed.ts` makes the files again. The 477 fingerprints of `perf-build` (every coast, coral, kelp and seagrass mesh, depth
  maps, lattices, the animals' paths) are the same as before the stage-1 work, and `npm run verify:swim` still finds 0 clipped, 0 on land and 0
  grazing over the five islands at six levels.
- **Hermes.** The shipped numbers are those of the machine that made them (Node's V8). Hermes's `Math.sin`, `Math.exp` and `Math.hypot` may differ from
  V8's in the last bit, so the few numbers the phone still works out for itself (a plain shore's rays, the water's jittered vertices, and the region maps
  where no file of them is read) could differ from the shipped ones by about 1e-16, which nothing can show. "Identical" means identical to the Node
  computation, as it already did for the baked seabeds. There is no Hermes here to compare with, and no test of it on a phone.

Measured with the same harness on the tree before and after (`node --jitless` on the process's CPU time, V8 on the same; median of 5, fresh process each;
what the explorer waits for before it can build its islands: the ocean unpacked and the scene's own calls with it held; `ocean-store` reading from
the files):

| | worked out (before) | shipped (after) | V8 before -> after |
| --- | ---: | ---: | ---: |
| 5 islands, level 3, `--jitless` | 6,191 ms | 140 ms | 917 -> 128 ms |
| 5 islands, level 6 | 8,447 ms | 161 ms | 1,062 -> 165 ms |
| 3 islands, level 3 | 3,441 ms | 89 ms | 682 -> 105 ms |
| 2 islands, level 3 | 2,280 ms | 62 ms | 536 -> 77 ms |
| 2 islands, level 1 | 2,300 ms | 66 ms | 540 -> 78 ms |

The longest step of the unpacking is 9.5 ms (the unpacking is sliced like the computation, 12 ms while idle and 40 ms while someone waits). For comparison an
ocean saved in a file is 67 ms. Where the time goes for five islands at level 3: depth planes 25 ms, region planes 33, shoaling 6, tables 10, lattice 26,
the scene's own calls 22.

In a browser (Chromium with software WebGL, a phone-sized window, the app's own timing marks and `x:explorer-ocean` for the explorer's ocean mounted;
a collection never opened on Home, so no ocean saved, and nothing made ready by an idle Home), builds of the tree before and after run in turn, median
of three runs (two at 4x slower CPU):

| | before | after |
| --- | ---: | ---: |
| Five islands, level 3, cold explorer: ocean mounted / first animal / everything built | 2.01 / 6.8 / 14.2 s | 1.33 / 6.0 / 10.9 s |
| Five islands, level 6 (63 species) | 2.24 / 7.9 / 24.0 s | 1.15 / 5.6 / 14.3 s |
| CPU 4x slower, level 3 | 7.2 / 17.4 / 27.5 s | 3.6 / 16.0 / 29.5 s |
| CPU 4x slower, level 6 | 8.9 / 21.5 / 42.9 s | 4.5 / 18.3 / 44.7 s |
| Home idle 12 s, then the explorer (level 3): tap to the ocean / what Home saved in IndexedDB | 1.26 s / 1.64 MB | 1.10 s / nothing |

The web's JIT works the ocean out in about a second, so the cold open gains less there than on an interpreter, and the first animal is waiting for other
things (models, the swimming's start) as well. Under the 4x slower CPU the longest single block is *longer* after (4.2 s against 1.7 s at level 3, 6.4
against 2.4 s at level 6) and everything built comes 2 s later: it is the explorer's picture being taken (`captureScene`: resizing the canvas to twice the
screen and encoding it, 2.4 s and 2.0 s in a CPU profile), which no build step is (the longest `scubago:step` is 315 ms). Before, with the ocean not yet
there, the picture's mark (`scubago:explorer-picture`) came at 6 s, before the ocean was mounted (by the marks, the picture was taken of a scene with
nothing in view yet to build; not looked at); now it is taken once the islands are built. That is the explorer picture's own timing (`sanctuary-scene.tsx`, not changed here), and it is the first thing to look at next.
Stills of Home and of the explorer before and after (a cold open, and after Home sat idle) show the same islands, corals, forests, boats and shoals.


Not done: the animals' grid of the bottom for each island of the explorer (`createSeabed`: about 0.1 s each under `--jitless`) is still worked out when
an island's swimming starts; the Reef's x and z as ray offsets (about 0.3 MB less), byte-splitting the tables (about 0.1 MB) and level-to-level deltas of
the depth planes (about 0.6 MB, with a chain to inflate) would make the files smaller; the shipped oceans are for the water a phone has, and a screen
that reaches farther still works its ocean out. On a phone to time: the first-ever explorer open with 2, 3 and 5 islands; an open right after a level-up
and after a newly found island; Home's frame rate while its idle work makes the ocean ready (about 0.15 s of CPU now, not seven to nine seconds in
slices); and the six small file reads at an open, in Expo Go and in a release build.

## Smoother frames (November 2026)

The explorer and an island's first visit stalled at the moment new things arrived (each new kind of material links a shader program the
first time it is drawn, and JavaScript waits for the GL thread to build it), and every frame did a little work for things that never
move. None of it changes how anything looks; every picture below is compared pixel for pixel.

- **One program for every animal** (`marine-colors.ts`, `underwater-material.ts`). Animals compiled to four programs: models with plain
  colours (the shark, manta and reef fish, and everyone's eyes), the usual models with red-green-blue vertex colours, the golden jellyfish
  with colours that carry an alpha, and the reef's animals (their den cut, colour states, set-back and rock tint were different code). The
  loader now gives every mesh vertex colours with an alpha (white and opaque where it had none, an alpha of 1 where it had red, green and
  blue, the jellyfish's own left alone), and the reef's extra work sits behind a `diveReef` flag that open-water animals leave at 0, so
  there is one program (`marine-ocean-water-v4`). Colour times white and alpha times 1 are exact, and the flag skips the reef's code
  instead of feeding it neutral numbers, so the open-water animals come out as they always did.
- **Fewer matrices per frame** (`static-matrix.ts`). `holdStill(mesh)` on meshes made once in place (coasts, forests, corals, rocks, the
  ocean's layers) makes their matrix once; `freezeMatrices(instance, true)` leaves an animal's skeleton (a bone each) alone for as long as
  it is out of view, and it is brought up to date by the frame it comes back (before the renderer updates the scene).
- **The water's surface skips the dry beach and the island** (`ocean-mesh.ts`). Where there is no water, no foam line, no whitecap and no
  surf, every term of the surface's colour is zero and the pixel is (0, 0, 0, 0), which blending leaves as it is: the shader now returns
  before the noise, the glint and the colour. All texture reads stay above the return.
- **A warm-up** (`warm-up.tsx`; wired in "The explorer stays" below).

Measured (web build, Chromium with software GL, this machine shared with other work, so every figure is from builds run in turn):

| | before | after |
| --- | ---: | ---: |
| Programs for the animals of any island (51 models, full and lite, resting, mid-dive, the reef's states) | 4 | 1 |
| Programs linked by Home's reef card / by the explorer with five islands | 8 / 13 | 7 / 12 |
| A new animal joins the reef (a golden jellyfish; three runs, 1x CPU): programs linked, main thread waiting on them | 1, 0.63 / 0.69 / 0.75 s (one task of 0.66-0.78 s) | 0, 0 s, no long task |
| First visit to the Kelp Forest from Home's pill (three runs): programs linked after the tap, main thread waiting on them | 2, 0.42 / 0.94 / 0.62 s | 0, 0 s with the warm-up run at Home's start (wired for the measurement only); 2, 0.55 / 0.34 / 0.78 s without it |
| The explorer's open, time the main thread waits on programs in the first 9 s (three runs) | 3.4 / 4.9 / 4.1 s | 2.6 / 3.7 / 4.5 s (the animals' one program); warming all five islands' kinds at the open: 7.8 / 6.5 / 5.2 s (worse, see below) |
| `scene.updateMatrixWorld`, the explorer zoomed in with 2 of 30 animals in view (least of seven batches) | 0.048-0.075 ms | 0.015-0.016 ms |
| ... the opening view, 19 of 30 in view / Home, all 8 in view | 0.050-0.054 / 0.011-0.014 ms | 0.039-0.043 / 0.012-0.014 ms |
| ... a tree shaped like the explorer's (341 objects), Node without a JIT, every animal hidden | 0.574 ms | 0.110 ms |
| The whole real scene, 60 frames, Node without a JIT and a stand-in GL context (median of three): explorer / Home | 475 / 288 ms | 383 / 290 ms |

The pictures are the same: Home's card (the reef, the mangroves, the wreck) and the explorer zoomed in three times, animals hidden and the water clock
fixed, differ in no pixel of 160,000 and 514,000; the explorer's whole view and the volcano differ only where the steam moves on its own clock (the same
number of pixels as between two runs of the same build), the kelp card only where the animals push the kelp, and 51 models drawn in fixed poses (resting,
mid-dive, with the reef's den and colour states, full and lite) differ in no pixel of 1,080,000 in any of five pictures. `verify:swim` still reports
0 clipped, 0 on land and 0 grazing, and the geometry fingerprints are identical.

The pixel cost of the explorer, for reference only (nothing was lowered). One frame of the settled explorer, 390 x 844 points, in software GL (the
least of the renders, two runs; the ratios are the thing, not the milliseconds), and the same card of Home (332 x 308):

| Pixel ratio | Explorer frame | of it the ocean (seabed + surface) | Home frame | of it the ocean |
| ---: | ---: | ---: | ---: | ---: |
| 2 (what a phone draws at: two pixels a point) | 1028-1126 ms | 759-860 ms (74-76%) | 237 ms | 134 ms (56%) |
| 1.5 | 706-871 ms | 469-535 ms | 190 ms | 113 ms |
| 1.25 (the web build's) | 647-650 ms | 409-411 ms (63%) | 134 ms | 50 ms |
| 1 | 523-581 ms | 304-368 ms | 133 ms | 22 ms |

So at the phone's own ratio the ocean is three quarters of an explorer frame and a pixel ratio of 1.5 would be 0.7-0.75 of the cost, 1.25 about 0.6; the
picture is visibly crisper at 2 (palm fronds, the forest's edge: `shots/dpr-sheet-explorer-reef.png` in the measuring folder), which is why none of it
is done. The water surface's shader skips the dry beach and the island with an early return that leaves every pixel exactly as it was; it covers 4.5-8.4% of
the surface's pixels and, paired in one page, was not measurably cheaper (medians 219 against 222 ms for the explorer's surface alone, 56 against 53 ms for Home's), so it was not kept.

What did not work, and what was learnt:

- The coasts' two programs (flat-shaded and vertex-coloured, one-sided for the kelp, volcanic and mangrove coasts and the bank's cays,
  two-sided for the reef's and the wreck's) are the same code for flat shading (three.js's derivative normal ignores `DOUBLE_SIDED`) but
  link as two programs because the side is part of a program's key. Making the one-sided meshes two-sided changes 17 pixels by up to 3 levels at
  silhouettes (back faces tie with front ones at the edge, 3 million pixels compared); making the two-sided ones one-sided changes 32,000
  and loses their back faces. Neither is the same picture, so the two stay.
- A matrix pass is small (about 2% of an explorer frame under `--jitless`): the frame is mostly the swimming, the draw calls and their uniforms.
- A browser's software GL builds a program's pipeline at its first draw, not when it is linked, so `compile` alone does not move that work earlier
  there; on a phone it may or may not (the GL thread does the linking and the driver may finish at the first draw too). That is why
  `<WarmUp />` also draws each stand-in once, outside the view, a kind a frame.

Where to call the warm-up (it is now wired, and not as first written here: see "The explorer stays" below for what was measured):

- In the explorer's canvas, as early as the canvas exists (under the picture that stands in for the scene), with the habitats of the islands in view:
  `<WarmUp habitats={inView} />` inside `<Canvas>`, after `SanctuaryEnvironment` (so the lights are in the scene); then, when the scene is built and idle,
  `warmUp(gl, scene, camera, { habitats: all })` for the rest (it links only the kinds not done yet). The explorer is a GL context of its own, so it
  links everything afresh at every open. Warming all five islands' kinds at the open was measured and is slower to settle (above): a kind the opening view does
  not need only delays the ones it does. Pass `school` if a tuna is logged. `drawWarmed` draws the next kind (the component calls it each frame).
- In Home's canvas, once, at start, with every habitat the collection has (`waters={1}`: Home's ocean has one island's water): a canvas keeps its programs
  across islands (`ProgramKeeper`), so a first visit to an island links nothing.
- `scripts/verify-warm-up.mjs` checks it against three.js's own renderer (a stand-in GL context): the warm-up links exactly the programs the real scene needs,
  after it the real scene links none, and it does nothing the second time. Run it when a material is added or changed: a new kind of program wants a stand-in
  in `warm-specimens.ts`.

On a phone to time: opening the explorer (the stall after the picture, and how long the picture waits), the first visit to each island from Home's pills,
the explorer zoomed in (frame rate), and that the animals (the reef's dens, the jellyfish's see-through bell, the sharks' eyes) look as before.

## The islands' coasts and what grows on them ship with the app (November 2026)

The first time an island is shown in a session (Home's first launch, a pill tapped for an island not seen yet, the explorer's first open) its meshes were worked out on
the phone: the coast and the corals of the Coral Reef, the Kelp Forest's coast and its kelp, the Volcanic Pinnacle, the Mangroves' coast and their seagrass, the
Shipwreck's cay. Under `node --jitless` (the stand-in for Hermes) that is 0.45 to 0.7 s for the Coral Reef, 0.7 to 0.9 s for the Mangroves, and about 2.4 s
for the five islands of the explorer at level 3. They are the same meshes every time, so they now ship with the app, worked out ahead of time by the very builders, and
the first build reads them.

- **What is shipped** (`assets/baked/mesh`, 24 files, 3,896,040 bytes, deflated): every mesh the geometry cache (`builtOnce`, `useSlicedGeometry`) is asked for in
  the full quality tier, for each island at levels 1 to 6: the reef's coast (1) and corals (6 levels), the kelp coast (3 sizes), the volcanic
  coast (3), the mangrove coast (3) and seagrass (6), the wreck's cay and the part of the wreck under the water. The keys are in one place (`mesh-keys.ts`) so the
  components, the bake and the loader cannot disagree. Not shipped: the kelp forest (see below), and, because they cost next to nothing, the reef's rocks and anemones (15 to 25 ms), the
  showpiece corals, and the simulator's `lite` tier (which still computes).
- **Bit for bit.** A mesh is a list of separate triangles, and the file holds exactly the bits the builder made: a colour a whole face shares or a vertex shared by
  the corners of several triangles is stored once and pointed at; an all-zero attribute (the uv) is not stored; the flat normals are not stored where they are what
  three.js's own `computeVertexNormals` makes of the positions (`flatNormals` does the same sums in the same order, and the bake checks that it comes out the same, mesh by mesh);
  the bounding sphere is kept as the builder left it. Chunks of 8192 vertices are deflated by themselves (`src/lib/mesh-pack.ts`, `src/lib/inflate.ts`), so a mesh is read a
  chunk at a time (no step is longer than 16 ms jitless) and a damaged chunk is found. Each file names its key and a digest of the rest.
- **The bake refuses to write anything that differs.** `npm run bake:meshes` (scripts/bake-meshes.ts) builds each mesh twice (it must come out the same), at every level that
  shares its key (the same mesh), encodes it, reads the file back with the code the app reads it with, and compares every float's bits and the sphere with the builder's; one that
  differs stops the bake and nothing is written. `npm run verify:meshes` checks the files as they are on disk, through the store the app uses, against every builder at every
  level, and the list of files and the size (at most 4,000,000 bytes). `src/lib/__tests__/mesh-fresh.test.ts` runs it: it fails when a builder (or anything a mesh is made
  from) has changed and the files have not been baked again.
- **How the app finds them.** `mesh-assets.ts` starts reading a mesh's file with the island's seabed (`loadSeabedBake`, and beside the explorer's wait for its ocean), and for the next level and the other islands Home may show (`preloadSeabedBakes`); a sliced builder also asks for its file when its step is registered. `builtOnce` makes a mesh of the file if
  it is held, else by the builder; a sliced mesh does the same when its first step runs. Nothing waits for the files: a first try that held the scene's first frame until they were read made
  it later on the web (1.43 to 1.79 s at 1x in a first launch), because the reads queue behind the launch's own work; read in step with the seabed but not waited for, the coast's steps (which come after the first frame) find them held, and a file not read by then is a mesh built as before. A file that is not there, is for another mesh, is damaged or cut short, or does not inflate
  is a mesh made as before (a `console.warn` in a development build). The shipped geometry gets the same `holdStill` (static matrices) as the builders' meshes did, since that is
  done on the mesh, not the geometry.
- **Measured** (`perf-build/ab.mjs`, alternating runs, CPU time, medians of 3, the island scene's coast and props phases before and after):

  | | jitless before | jitless after | V8 before | V8 after |
  |---|---|---|---|---|
  | Home, Coral Reef level 3 (coast + corals) | 859 ms | 259 ms | 287 ms | 156 ms |
  | Home, Mangroves level 3 (coast + seagrass) | 833 ms | 217 ms | 522 ms | 165 ms |
  | Home, Kelp Forest level 3 (coast only; the forest is still made) | 138 ms | 43 ms | – | – |
  | Home, Volcanic Pinnacle level 3 | 276 ms | 62 ms | 110 ms | 55 ms |
  | Home, Shipwreck level 3 | 122 ms | 53 ms | 115 ms | 72 ms |
  | Explorer, five islands, level 3 (all meshes) | 2361 ms | 673 ms | 564 ms | 229 ms |

  What is left is the inflating (66 ms for the reef's coast, 129 to 146 for the Mangroves', 112 for the kelp forest), the meshes and materials, which are the same as before.
- **Not shipped: the explorer islands' bottom grids** (`createSeabed`, about 0.1 s jitless each). The grid depends on the whole set of islands: at level 3 the Coral Reef has 15
  different grids over the 64 orders of the others, the Mangroves 8, the Shipwreck 7, the Volcanic Pinnacle 5, the Kelp Forest 2, thousands of cells differing each,
  about 8 MB in all. They are still worked out when the animals start swimming.
- **The kelp forest is not shipped.** Its six files would be 2,065,944 bytes (5,961,984 in all) to save about 55 ms jitless (176 to 121), and the saving would stay one block, since it is
  built in one go by `builtOnce`. It is made on the phone as before; with no file for its key nothing is read and no warning is given.

## The explorer stays (November 2026)

Opening the explorer used to build it again every time: a new route, a new canvas and GL context, the five islands made again and every shader program of the
new context linked again (12 of them; each stops the frame that first draws with it until the GL thread has built it), with a blank frame, then the kept
picture, before the live scene. Now the explorer is a tab of Home's navigator that the tab bar draws no button for (`src/app/(tabs)/explore.tsx`), so closing it
does not unmount it: the scene is **kept, mounted and asleep**, and opening it again shows the live scene at once.

- **Lifecycle.** Tabs mount on their first visit (so a first open is exactly what it was: the kept picture over the scene being built) and react-native-screens
  detaches a closed tab's view without unmounting it (`freezeOnBlur` is false in Expo Router's tabs). expo-gl's `GLView` destroys its context only when its own view
  is removed from its superview (`removeFromSuperview`, `GLView.swift`), which a detached screen does not do, so the context, its programs and its buffers
  survive. It cannot be tried here: see "On a phone to check" below.
- **One canvas draws at a time.** A scene that has been on show and is not (another tab or screen is over it, or the app is in the background) has its
  frame loop set to `never`, not even a frame on demand, and its stager holds, so nothing is built while hidden (`SanctuaryScene`, `asleep`); on show again it
  asks for a frame at once (`Wake`). Home's canvas sleeps while the explorer is on show, the explorer's while Home is. A closed explorer lets nothing of the
  collection in (`useHeld`): a level-up or a newly found island is let into the scene, and built, when the explorer is next shown, not while it is out of sight.
  Each open puts the view where it opens (`explorer.reopen`: the island asked for, `?island=`, on every open; the whole ocean in view; nothing moving).
- **The switch and the relief.** `EXPO_PUBLIC_EXPLORER_KEEP=0` (a build-time switch: restart Metro with `--clear`) or iOS's memory warning (React Native's
  `AppState` `'memoryWarning'`, once heard it holds for the rest of the session) makes the explorer render no scene while it is closed: the scene is let go
  once the tab has faded out, and built afresh at the next open, as it always was (`explorer-keep.ts`, `useSceneMounted`). A warning heard while the explorer
  is on show lets the scene go when it is closed.
- **Going back** (`explorer-origin.ts`). The route's `from` param says where it was opened from and the close button, the Android back button and a link with nothing
  before it all go there: Home opens it with none and closing goes back to Home (Home too from a deep link); Rewards -> Islands goes to the one explorer with
  `goToSection({ pathname: '/explore', params: { ..., from: 'islands' } })` (`src/lib/sections.ts`: it closes the Islands screen and switches to the explorer's
  tab; a second explorer over that screen would be a second canvas) and closing puts the Rewards and Islands screens back
  (back from the explorer's tab, then Rewards, then Islands); another tab would pass its own path (`from=/logbook`) and closing goes to that tab. The tabs' own back
  behaviour is not touched. There was never an iOS back swipe on the explorer (it was a full-screen modal), and it has none now. `/explore` and `/explore?island=...`
  still open it. The bar draws nothing while the explorer is on show.
- **Feel.** The explorer fades in over the screen it was opened from and out as it closes, 300 ms each way (the full-screen modal fade it replaces was the native stack's own, of about the same length; neither could be timed on a phone from here).
  What is different: on every open after the first the scene is there at once, with its animals, where there was a picture and then a cross-fade to the live scene.
- **Warm-up wired** (`three/warm-up.tsx`). Home: once its first animal has been drawn and the phone has been idle for 2.5 s (`ocean-ahead.ts`'s wait), the shader
  programs of every island the collection has are linked, a kind a frame; a new island found later links its own. The explorer: once it is built and has been idle for
  a second, one kind a frame (`warmNext`: each frame links and draws the next kind the islands bring, so no frame waits for more than one program), and none in a frame
  while a finger is down or the camera is easing (`explorer.touching` / `moving`), so a tap on an island's button never lands on a warm-up. Warming the islands in view
  first, under the picture (`EXPO_PUBLIC_EXPLORER_WARM=view`), was measured and made the first open slower on the web (below): of its thirteen stand-ins five were
  programs the scene does not make until later (the rising islet's two for a level-up, the kelp's and the reef's small-life variants for a visit). Nothing was dropped
  from the kinds: `scripts/verify-warm-up.mjs` shows the warm-up links exactly the programs the real scene can make (full quality 14, the emulator's lite tier 13) and
  that a kind a frame links the same ones, so a kind that never matches anything the scene makes does not exist; what an iPhone never uses is the lite tier, which it
  is not given.

Measured (web build, Chromium with software GL on a shared machine, 200 x 430 points, one session per arm in turn, the median of three, the 4 seconds after the tap;
`before` is the branch before this change):

| | before | after |
| --- | ---: | ---: |
| Reopening the explorer (2nd and 3rd open): programs linked | 12 | 0 |
| ... main thread waiting on programs | 1.09 / 1.03 s | 0 |
| ... long tasks, total / longest | 1.23 / 0.73 s, 1.27 / 0.71 s | none |
| ... growing steps, building under the scene | 21 | 0 |
| Closing it (Home taking over): longest task | 0.74 / 0.67 / 0.70 s | none |
| GL contexts after three opens | 4 (a browser does not release one) | 2 |
| First visit to an island from Home's pill (after 9 s at Home): programs linked / main thread waiting | 2 / 0.12 s | 0 / 0 |
| First visit to an island from the explorer's pill: programs linked / waiting / longest task | 1 / 0.26-0.36 s / 0.29-0.37 s | 0 / 0 / none |
| First explorer open, in the first 14 s: first animal, built | 2.6-4.3 s, 3.6-5.7 s (two sets of runs) | with the in-view warm-up under the picture: 5.2-6.2 s, 6.2-7.2 s; as shipped: 3.9 s, 5.6 s (within the noise of the first) |
| ... programs linked, main thread waiting on them | 12, 0.7-1.2 s | in view first: 17, 2.5-3.2 s; as shipped: 17, 0.7 s in the first 4 s and the rest, 1.8 s, once built and idle |

The explorer's idle warm-up (the same builds, a pill tapped after the scene was built; two to three runs): started a second after it is built, once the browser calls
the page idle (up to 5 s later, as on a phone), it is 3 tasks of 0.5-1.0 s (longest 0.98 s, 2.1 s in all: each kind links one to three programs, 0.3 s each in software
GL) against 3 tasks, longest 1.17 s, 2.7 s in all, when every kind was queued at once; once it has run, a first visit to another island's button costs no task (0.55 s
before, one program). Tapped 1.5 or 3 s after the scene is built, before the warm-up has started, the tap costs what it did (one task of 0.8-1.0 s, the first visit's
program), and the warm-up waits for a finger or the camera to be still before each kind.

Work in each state (software GL draws on the CPU, so the browser's GPU process stands in for GPU work; one run, a quiet 6 s each, frames counted by each renderer
itself): Home on show, 48-50 frames, the explorer (kept, asleep) 0, the GPU process at 160-165% of a core; the explorer on show, 13-14 frames (it is the heavier
scene), Home 0, the GPU process at 160-170%; another tab on show, both 0, the page's renderer process at 5% and the GPU process at 1.5%. With Reduce Motion on, each
scene on show draws on demand (a frame or a few as it comes on show) and the one asleep draws nothing, 5 s of quiet drew none. (The branch before this change already
kept Home from drawing under the explorer; it had no explorer to keep.)

Memory (the same run; JS heap from Chromium): Home alone 32 geometries (5.2 MB of vertex data), 11 textures, 15 programs (7 before the warm-up), 1 GL context, 56 MB of
heap; Home and the kept explorer: + 65 geometries (20.6 MB), 23 textures (0.9 MB), 17 programs, a second context, 76 MB of heap (+20 MB); after a memory
warning the explorer's scene is disposed (its geometries and textures freed; what stays is the geometry cache's shared ones, 17 geometries) and Home alone is back to
its size. Native GPU memory is not measured here.

Unchanged: the 162 fingerprints of `perf-build --quick --explorer` are identical to the branch's, `verify:swim` finds 0 clipped, 0 on land and 0 grazing, and filmed
stills of the open, the close, three reopens, an explorer pill visit, a Home pill revisit and a Home pill first visit read as the same islands and animals as before.

On a phone to check (Expo Go, iPhone 15 or newer): open the explorer and close it three times: from the second open the live scene should be there at once, with
its animals, with no picture and no blank frame. If a reopened explorer comes back black, or builds again as it did on the first open, the GL context did not survive
the tab being detached: set `EXPO_PUBLIC_EXPLORER_KEEP=0` and say so. For memory, shake the phone and choose Show Performance Monitor: it shows RAM (the app's footprint, in MB), the JS heap and the UI and JS frame rates;
read RAM at Home alone, after opening the explorer once, and after opening and closing it a few times (it should stay level, about 50-100 MB above Home alone, not climb). To send the memory warning from a simulator: Debug > Simulate Memory Warning; the explorer should then build afresh at its next open.

## What the phone measures, and three things fixed from the filmstrips (10 November 2026)

The owner still saw, on an iPhone 15 or newer in Expo Go: a slow first open, animals or islands popping in, and choppy movement. Every
number before this section is from this container (a web build drawn by SwiftShader, or `node --jitless`), never from a phone. So this
round first makes the phone report its own numbers, then fixes what the filmstrips here showed.

### The performance report (`/perf`)

- `src/lib/perf-report.ts` (pure, tested) keeps, always and cheaply (a number in a map, a number in a ring buffer): JS start (the root
  layout's first import, `src/lib/perf-start.ts`), fonts ready, the store ready, Home's kept picture shown, Home's first frame, first animal,
  all its animals present and fully built, and the explorer's first frame and build; every explorer open and every island switch on Home,
  each timed from its start to its picture, first frame, first animal and done; for each scene the last 240 frames (fps, slow frames,
  p50/p95/max frame time, JS ms per frame, draw calls, triangles) against its target rate, quality tier, pixels per point and the quality
  governor's level, with stalls over 250 ms counted apart; and how each animal came on (rose into view, faded into view, swam in, joined
  unseen, or appeared at once).
- `src/app/perf.tsx` shows it in plain rows with **Copy report** (web) or **Share report** (a phone's share sheet, whose Copy action puts it on
  the clipboard: there is no clipboard module installed). Its first line says whether the JS is a development build. Nothing links to it yet.
- **Development builds.** In Expo Go started with plain `npx expo start` the JS is a development bundle: unminified, React's development
  checks, and expo-router's development check (`validateRouteTreeExports` in `getRoutesCore.js`, run only when `NODE_ENV` is `development`)
  loads every route module at start-up, so all of three.js, the scenes and the species data are evaluated before the first screen, where a
  release build loads a route when it is shown. That alone can explain a slow first open. To measure: `npx expo start --no-dev --minify`.

### Measured on the web, and fixed

Chromium, SwiftShader, a 390 x 844 phone-sized window; a collection of 62 species on five islands (level 6) logged through the app's own store;
filmstrips from the browser's screencast (every frame it produced, with its timestamp), the app's marks on the same clock. Before = the branch
tip f49a873, after = this round. The browser cache is disabled in every run: a profile that had loaded one build's scripts before keeps V8's
code cache for them, which made the old build look 0.7-1 s quicker to its first frame at 4x than the same build fresh (three runs each: the
kept picture at 1955 / 2235 / 2130 ms before and 1839 / 2242 / 2088 ms after, CPU 4x slower).

| Symptom | Cause, from the evidence | Fix | Before | After |
| --- | --- | --- | --- | --- |
| The explorer opened at `/explore` shows a blank page (web) | The page rendered ahead as HTML has a 0 x 0 window; hydrating keeps that style, so the explorer's root stayed 0 x 0 (the canvas's ancestors measured 0 x 0 after 8 s) | `useWindowSize` in explore.tsx: a store whose server snapshot is 0 x 0, so React renders again with the real size | no frame in 12 s | first frame 757 ms, first animal 4.4 s (1x) |
| Animals jump at launch | Home's kept picture shows each animal where it was in another session; the live scene's animals are elsewhere: frozen for 4 s, then a cross-fade in which they jump (the manta from the right edge to the top left) | Pictures are kept without what moves (`stillOnly`, `userData.hideInPicture`): the island shows at once, the animals come in where they really are | animals jump | no animal in the picture; they fade or rise in place |
| Animals pop in on an island seen before | Joining an island built before (a pill switched back, the explorer showing Home's island) took the "simply there" path | `QUICK_EMERGE_SECONDS` (0.6 s): they fade up out of the blue where they are | 26 at Home, 8 in the explorer appeared at once (same scenario, the report's counts) | 0; 26 and 8 faded in |
| An island switched to on Home is a hole, then pops in | The new sea is drawn at once with the island's place empty (the card's paper through it, or a blank card) until its coast and what grows on it are built | `HoldDrawing`: a priority-1 useFrame that draws nothing keeps the last frame until the island is whole (1.5 s at most) | blank and holed card for about 0.75 s (4x slower CPU; measured on this round's build without the hold) | the island left stays until the new one is whole |
| Choppy movement | Not measurable here (the frame is SwiftShader's). JS per frame in the explorer, V8, 1x: mean 12.7 ms, p95 21.5 ms (a CPU profile: three.js's renderer about half, the swimming's step about a third); Home 3-4 ms. An interpreter (Hermes) is several times slower, so the explorer under a finger (60 a second, 16.7 ms) is likely over budget on a phone: to be confirmed by the report | A quality governor (`src/lib/quality-governor.ts`, `three/governor.tsx`) steps the drawing buffer 2 -> 1.75 -> 1.5 -> 1.25 pixels a point after two 2 s windows with over a fifth of the frames late, and back up after five clean ones (doubling after each flap); nothing judged while building, hidden, still or behind a picture | Home, SwiftShader: frame p50 217 / 199 ms | 168 / 172 ms (it stepped to 1.25 within 20 s; two runs each) |

Filmstrips and data are in the round's measuring folder (`loop11/render/film`, `report`, `steady`, `turns`): `base-pic-handoff.png` (the jump),
`ho-base-x4-sheet.png` / `ho-fin2-x4-sheet.png` (the launch before and after), `sw-fin2-x4-sheet.png` / `sw-fin3-x4-sheet.png` (the switch),
`ex-base-x1-sheet.png` / `ex-fin3-x1-sheet.png` (the explorer at its address).

Checked and not a cause here: an animal's turn (a newcomer joining, its swimming's distance fields worked out for a new body) gives a main-thread
task of 58-156 ms at 4x slower CPU in the explorer, no worse than the tasks between turns (up to 181 ms).

Unchanged: verify:swim 0 clipped, 0 on land, 0 grazing; verify:ocean-packs, verify:meshes identical; verify:marine, verify:underwater and
`scripts/verify-warm-up.mjs` pass. Where the look changes: the picture at launch has no animals (they come in over the cross-fade, or rise if
their models load later); on a phone that is slow to keep up, the governor makes the scene softer.

### Limits and what is next

- None of this is a phone number. The report is how to get them: a release-mode run (`--no-dev --minify`) and a development run, Home left for
  a minute, the explorer opened twice, two pills tapped, then Share report.
- The governor lowers resolution only, which helps a phone short of GPU time. If the report shows JS per frame near the frame time (JS-bound),
  resolution does not help: the next steps then are the swimming's step and three.js's per-object work in the explorer.
- On a phone the still picture is drawn with three.js's own `render` (not R3F's, which presents) and read by `takeSnapshotAsync` queued
  behind it; that order is expo-gl's GL queue, not tried on a device. Changing the GL view's size (the governor) resizes its buffers in
  `layoutSubviews`; also not tried on a device. `EXPO_PUBLIC_QUALITY_GOVERNOR=0` turns the governor off.
- Not done: the explorer's first open with no kept picture still shows its islands' places empty for a second or two while their coasts
  build; the "New" tag can show over the picture before its animal is there; detail by zoom (cheaper stand-ins for the six 8,000-triangle
  models when small, cheaper far ocean); the kept picture is sometimes not replaced in a session (seen in both builds, in about half of the
  runs; not looked into).

### Phase 2: the explorer's JavaScript with no JIT (10 November 2026, later)

A phone runs Hermes, which has no JIT, so the explorer's frame JavaScript was measured with V8's JavaScript tiers off (Chromium with
`--js-flags=--no-opt --no-maglev --no-sparkplug --no-turbofan`, its interpreter only; `--jitless` itself also turns WebAssembly off,
and the web build's SQLite then never opens). The heavy collection (62 species, five islands, level 6), the browser cache off, the
explorer at rest after it is built, every requestAnimationFrame callback timed (R3F's loop: the useFrame callbacks and three.js's
render). Two measuring traps found on the way: the GL-timing shim used by earlier harnesses wraps every GL call in JavaScript, which
inflates an interpreter's frames (removed for these runs), and the frame rate in SwiftShader (about one frame a second) leaves 20 to 60
frames a run, so every figure below is from repeated, alternating runs.

| | JIT (V8) | interpreter |
| --- | ---: | ---: |
| Home at rest: JS a frame, mean / p50 / p95 | | 7.7 / 7.0 / 12.9 ms |
| Explorer at rest: JS a frame, mean / p50 / p95 | 12.8 / 11.5 / 26 ms | 47-58 / 43-46 / 78-122 ms |
| Explorer under a finger (dragging) | | 64 / 71 / 123 ms |

Where the explorer's frame goes, interpreter, CPU profile, per frame: the swimming's step 27 ms (of it the steering about 8: shore-distance
lookups), three.js's render 18-27 ms (projecting objects, setting programs and uniforms, matrices), plus React work outside the frames:
an animal's turn (its water's distance fields, worked out for a new body: about 150-300 ms in one task) and, before the fix below, the
whole scene re-rendered once a second.

What was cut, measured the same way (explorer at rest, small window so more frames, two runs each, alternating):

| Change | before | after |
| --- | ---: | ---: |
| The swimming at 30 steps a second (`setCadence`, the governor's JavaScript ladder; verify:swim at 30 steps: 0 clipped, 0 on land, 0 grazing) | p50 44.7 / 41.6, mean 46.8 / 51.0 ms | p50 30.7 / 29.3, mean 32.0 / 31.4 ms |
| ... the swimming's own share of a frame (profile) | 27.2 ms | 15.3 ms |
| No re-render every second while an animal leaves (React work a second) | 14 / 11 ms | 5 / 8 ms |
| Bones marked not visible, so three.js's walk skips them (tried) | p50 44.7 / 41.6 | 46.3 / 43.4: no measurable change, not kept |
| Faster distance transform (closures inlined; tried, node --jitless) | start 2151 ms | 2076-2304 ms: noise, not kept |

The 30 steps are not the default: the governor takes them on a phone whose late frames are the JavaScript's (mean JS over 60% of the frame
time), then a steady 30 frames a second under a finger, and the report says so ("governor ... swimming at 30 steps"). With them the
explorer's frame is about 30 ms of interpreter JavaScript: inside a 30-a-second budget at p50, not at p95 (52-70 ms, the frames with a turn
or a mount). The target of a 25 ms p95 is not met.

Where the explorer's triangles come from (341,375 at the default zoom): the 57 animal models average 3,988 triangles (the two carpet sharks
7,900, six over 4,700), and the explorer shows about 50-60 animals, so roughly 200-240 thousand are the animals, each 10-20 points long at
that zoom; the rest are the islands and the sea. Stand-ins with fewer triangles when an animal is small would cut GPU vertex work, not
JavaScript: not done.

Startup with the interpreter (the reef profile returning, small window): the kept picture at 1.0-2.2 s, the scene's first frame 0.1 s later,
the first animal at 4.0-9.0 s, everything built at 5.3 s. Of the 4.8 s of JavaScript to "built": the swimming's start 1.47 s (31%; each animal's
water, its distance fields), drawing the first frames 0.61 s, the Home cards' species plates 0.44 s, measuring the animals' bodies for their tap
targets (skinning every vertex) 0.34 s, unpacking the shipped meshes 0.23 s, navigation and route loading about 0.3 s. Nothing of it was
trimmed here; the swimming's start is the one to take next (its fields could be worked out ahead in slices, or kept).

Also in this phase: the New tag shows only over the island its animal lives on, and not over the launch picture or a held frame; Home's kept
picture no longer waits for three seconds with no model loading (with discoveries arriving it was replaced in about half the visits, with
none arriving in 3 of 3; it leaves out the animals, so it waits for the island to be whole); a veil over the explorer's first build was tried
and taken out (the screen was a plain colour from 1.0 to 4.3 s where without it the reef is on screen at 2.0 s and the last empty island
place fills at 2.8 s, at 1x).

Not done: a designed arrival for the explorer's first build (the sea would have to stand in for an island not built yet); the island
switch's cross-fade, and the title changing at the swap rather than before; on the design-system build a filmed switch at 4x showed the card
blank for a few frames during the hold rather than the island it left (sw-p2c-x4 in the measuring folder; not looked into); stand-ins by
zoom; the turn's long task; startup trims.

To read in the phone report: the first line (a development build is much slower); "Scene: explorer" JS per frame against its frame time
(JS near the frame time: the phone is JavaScript-bound, and the governor should show "swimming at 30 steps"); the counts "quality governor to
..." (which ladder it used, and whether it flapped); stalls over 250 ms; the explorer's open and Home's switches (frame and done).

## An animal's turn without a stall, the switch without a blank, a first launch with its island (10 November 2026, round 3)

All numbers here are from this container: Chromium with V8's JIT off (`--no-opt --no-maglev --no-sparkplug --no-turbofan`, the stand-in for
Hermes), SwiftShader, the heavy collection (62 species, five islands, level 6) unless said, the browser cache off; or `node --jitless`. None
is a phone number.

### The water an animal swims in, worked out for less and ahead of its turn

What each animal body cost (`waterFor`, marine-motion.ts): the cells of a 64 x 58 grid too shallow for it (`tooShallow` asked at every cell:
the coast's direction there, then up to nine headings of six bottom lookups), four distance fields over that grid (the shallows, then two more
to open their thin streaks, then the water it keeps to), and the shelf (72 rays walked out from the island's middle, up to four times). About
100 ms a body under `node --jitless`, 85-190 ms in the browser's interpreter, in one task at each turn, and 1.0 s of a launch.

Same answers for less (each checked against the old way in `water-cells.test.ts`; the swimming's fingerprints over every island shape at levels
1, 3 and 6 are identical, and verify:swim's whole report is the same line for line at 60 and at 30 steps):
- the cells are judged for the whole grid at once (`tooShallowCells`): the coast's direction per cell once per island (`coastAt`), and a cell
  where even the highest bottom within the body's reach leaves it under the surface (`Seabed.solidAround`, from 3 x 3 blocks of the baked grid)
  is open water without judging each heading;
- only the sign of the shallows' field was ever read, so it is found from the eight cells round each one (`edgeSide`), not a distance field;
- the thin streaks are opened by one cell directly (`openedCells`: the old threshold of a cell and a half on two fields is exactly that);
- a shelf ray is looked along from where the ocean ends inward until a wide enough stretch is found, each place judged once however many
  oceans are tried.

And ahead (`motion.prepare`, run in slices of about 6 ms with `runSliced`): each island's next species is already known (its model was loaded
ahead of its turn); four seconds after it is, its water is worked out a few rows at a time, then its model's measures as an animal of it mounts
(where along its body each vertex is for the dive fade, `prepareUnderwater`'s `source`; its body's box for a tap target), on a clone of its own,
kept for every clone (verify:underwater checks the kept measures equal a clone's own). Should the turn come first it is all worked out as it
joins, as before.

Measured (explorer at rest 150 s after it is built, JIT off; every main-thread task from Chromium's trace, each with the CPU profile's samples
in it; two runs each, alternating; `loop11/render3/tasks`):

| | before | after |
| --- | ---: | ---: |
| Turns whose task was over 50 ms | 9 of 9, 9 of 9 | 0, 0 |
| ... those tasks | 111-234 ms (the water 84-189 ms of each) | none; the longest task with any of a turn's work in it 38 / 46 ms (the 46 is a model measured ahead; a join itself at most 22 ms) |
| Water in 150 s, in all | 1071 / 1128 ms | 311 / 275 ms (and 178 / 167 ms of models measured ahead) |

Startup (Home, from navigation to "built", JIT off, small window, CPU profile; two runs each): the water 1032 / 1003 ms before, 345 / 343 ms
after; joining in all (`add`, what the brief calls starting the swimming) 1073 / 1038 ms before, 384 / 398 ms after; "built" at 4.36 / 4.37 s
before, 3.71 / 4.10 s after. With the reef-only profile: the water 612 / 625 ms before, 176 / 206 ms after. Under `node --jitless`, an animal
joining with its water prepared takes 4-9 ms (99-136 ms before); the prepared slices are 7-8 ms at most.

### The blank card on an island switch

The cause, from the evidence: a switch to an island not visited before loads that island's seabed as it is tapped (the request goes out with
the tap, `mangrove-6....bin` in `film/sw-base-x4c.json`); until it is there the scene draws only the water's colour, nothing of the island has
begun to build, nothing is pending, and the hold that keeps the island being left (HoldDrawing) let go after two frames. Filmed with that load
made 0.8 s slower (`film/sw-base-x4-slow-sheet.png`, 4x CPU): the card is the water's flat colour from 0.84 to 1.24 s, then the island with
its places empty until 1.8 s. A second, rarer cause, filmed at rest (`film/sw-b-x1`): the quality governor resizing the canvas clears it, and
in SwiftShader's slow frames the cleared card shows until the next.

Fixed: the hold waits for the seabed too (4 s at most in all, 1.5 s once it is there); every island's seabed is loaded ahead once the card is
idle; the governor does not resize the canvas during a hold; the title changes when the card's picture does (`onShown`), not when the pill is
tapped. Filmed after, at 1x and 4x, with and without the slowed load (`film/sw-b-x1`, `sw-b-x4`, `sw-b-x1-slow`, `sw-b-x4-slow`): the island
left stays until the new one is whole, no blank frame and no empty island; the two-line title ("Mangroves & Seagrass") comes with the new
picture (one screencast frame after it at 4x). The cross-fade was not done: on a phone it needs a picture of the frame being left, read back
from the GL view at the tap (`takeSnapshotAsync`: a long task exactly when the switch should feel quick), or both islands drawn at once.

### Nothing off screen pays (checked; nothing changed)

Explorer at rest, JIT off, small window, one run each: at the default zoom JS a frame mean / p50 / p95 38 / 35 / 58 ms, of which the
swimming's step is half (1452 ms of 20 s); zoomed in on one island (six zoom-ins) 6.1 / 5.5 / 10.8 ms, the step 325 ms. What is off screen
already costs nothing: an island whose water is out of view does not step its swimming (they rest where they are and go on from there), an
animal off screen has its skeleton and matrices frozen and is not drawn, and three.js stops at its group. At the default zoom every island is in
view: what is left is the visible animals' own swimming (the steering's shore lookups) and three.js's render. Updating tiny animals' rigs
less often would save about 1 ms a frame there (rigs and bones are about 5% of the frame) and was not done.

### A first launch opens on its island

A new install's Home showed a flat block of the water's colour with "Loading your discoveries..." and then the island with its lagoon empty
while what grows on it built (`film/first-b-x4-sheet.png`: flat to 2.9 s, empty until 4.2 s at 4x). Now a 38 KB picture of that very scene
(Home's island at the first level; `assets/images/starter-island.jpg`, made from a web export by `scripts/make-starter-picture.mjs`; the scene
is the same in light and dark) stands in, as a kept picture does, and cross-fades to the live scene once it has drawn itself whole
(`film/first-d2-x1`, `first-d2-x4`): the picture from 2.06 s at 4x (0.73 s at 1x), the live scene behind it, no empty lagoon and no jump. What is
still flat at 4x before 2 s is the web's page rendered ahead of its scripts; a phone has no such page. Used only where nothing is kept for
Home's island at the first level; a collection that turns out to be at another level goes live at once.

Not done: a designed arrival for the explorer's first open (its islands' places are empty while their coasts build, as before).

## The animals' look: light, caustics, shadows and eyes (December 2026)

What changed (details in `docs/ocean.md` and `docs/marine-species-art.md`): the animals' shaders gained a wrapped
sun, counter-shading, a per-species sheen and, in the water, a rim (`animal-shading.ts`); caustics light the shallows'
sand and the backs of animals near the surface at full quality, while the governor is at its first step; animals over
the lagoon and shelf cast soft shadows (one instanced draw call per island, full quality); every eye has a painted
catch-light, and the clownfish's far eye no longer shows over its head. The caustics are per object, in the seabed's and
the animals' own shaders: the full-screen caustic pass removed in September 2026 is not back. No new packages, textures
or render targets. Program keys moved to `marine-ocean-water-v5` and `marine-school-v2`; the close-up's animals have
their own (`marine-animal-v1`). The warm-up still links exactly the programs the scene needs (`scripts/verify-warm-up.mjs`:
full 14, lite 13); the shadows' small shader is not warmed, as the splashes' is not.

Measured with the app's own report (`/perf`), Chromium on SwiftShader (a CPU renderer: not a phone, and per-pixel ALU
costs far more there than on a GPU), the quality governor off (`EXPO_PUBLIC_QUALITY_GOVERNOR=0`) so both builds draw at
the same resolution, the demo log, the last 240 frames after a steady run; before = `8d1f73c`, alternating runs:

| Scene | Before, p50 frame (runs) | After, p50 frame (runs) | JS a frame, mean (before / after) |
| --- | --- | --- | --- |
| Home card, 1280 x 800 window | 116.5, 111.2, 115.6, 113.0 ms | 116.6, 130.7, 119.4, 121.2 ms | 2.5 / 2.5 ms |
| Explorer, 640 x 480 window | 168.7, 150.6, 151.1, 157.5 ms | 167.3, 167.2, 164.8, 166.3 ms | 4.0 / 4.5 ms |

About 5% (Home) and 8% (explorer) slower on SwiftShader, almost all of it the caustics' sines on every seabed pixel;
JavaScript a frame is within noise (the shadows' layout is a few lookups per animal). Draw calls: one more per island with
an animal over shallow water. With the governor on, the same SwiftShader run steps down at once and the caustics go off
with the first step. Phones: unmeasured; if a phone's report shows the GPU ladder stepping where it did not before, the
caustics' strength (or turning them off below a GPU class) is the lever, then the shadows.

## Headroom on phones (December 2026)

Four changes for a mid-range phone, and a way to see what keeps one waiting. Every number here is from the web export driven by
Playwright in a container (Chromium on SwiftShader, the demo log, a 390 x 844 window unless said, the quality governor off so both builds
draw at the same resolution, before = `fb227db`, runs alternating); none is a phone's.

### The swimming steps at the rate the picture is drawn

`swimCadence` (quality-governor.ts): the swimming steps 30 times a second while its canvas is paced at 30 and nothing moves the view, and 60
under a finger, while the view eases or glides, and on a canvas drawn at every refresh (the explorer's camera says which, every frame:
`drawQuick`, island-focus.ts). What is drawn is interpolated between the last two steps either way, so at rest the second step of each pair was
work no one saw. A change of cadence never moves a drawn pose: `createSteadySteps` (island-focus.ts) waits for the frame in which the school (or
any animal) next steps, lands on that step, then feeds the motion its clock at the ratio of the two steps until the lag between the simulation
and the picture is the new cadence's (60 to 20 goes by way of 30). It follows the motion's clock with a mirror of marine-motion.ts's step; should
a change to `step()` ever break the mirror, every change would be made at once again, with a jump: the tests assert the mirror holds
(`mirrored()`).

The test (`island-focus.test.ts`) makes each change as the island's rule does (`swimCadence`: a finger landing or lifting, an island leaving or
entering focus, both under a finger) and pins under .01 units of added jolt. It judges only the frames of a change, from the frame it is asked
until two frames after the new cadence has settled (`settled()`), against the larger of two controls: the old cadence throughout, and the new
one since 0.6 s before. (It first compared every frame of the half second after a switch with the old cadence alone, which measures how the
two cadences' swimming drifts apart: with the whole of wave 1 merged, a tuna 0.35 s after a 20 to 30 switch read .0104. Judged over the
change's own frames it is .0025, and .0052 is the worst of all the cases; every change made at once instead reads up to .04.) The cases run on
cruisers, a dolphin that comes up to breathe and the tuna school round the reef, and on a dolphin's leap from its run-up to its plunge.

Across the swim sweep's scenes (its first three, reef and kelp, six switch times each, every frame of half a second after the switch) the
added jolt is under .005 at the 99th percentile. The few above .01 are the cadence's own, not the switch's. A sea otter's roll (.05, in the 30
to 60 pair) is .106 at a steady 60 against .053 at 30, as it always was at 60. The largest, in the pairs into 20, are not leaps: an orca, a
dolphin and a sea lion lifted by a shoaling bottom have a one-frame blip in drawn height (the per-frame clearance of the bottom, `publish`
in marine-motion.ts), .31 units for the orca at a steady 20 steps with no switch at all, against .08 at 60; the sea lion's .063 came five frames
after its switch had settled. That is what the first JavaScript rung costs, on an island off focus only.

A leap is the exception. An island off focus steps at least 30 times a second (`LEAP_CADENCE`) from the moment one of its animals leaves the water
until 1.3 s after its plunge (`leaping`, island-focus.ts: the motion's splashes, eight numbers read, only on an island the rung slows). A dolphin's
flight at 20 steps has a second difference of .0073 units, against .0050 at 30 and .0013 at 60. `npm run verify:swim -- --cadence 60|30|20` (or
SWIM_CADENCE) finds 0 clipped, 0 on land and 0 grazing at all three.

### The JavaScript ladder sheds what cannot be seen, and never blurs

The governor's JavaScript ladder (`JS_LEVELS`), cheapest unseen loss first: the islands off focus at 20 steps a second (focus: the island whose
frame fills most of the screen, judged every frame with the camera `onScreen` uses, `screenShare`; another takes it only by filling a quarter
more, so panning between two never flickers; Home's one island is always in focus, so this rung costs Home nothing), then the swimming at 30
steps under a finger too, then a steady 30 frames a second under a finger. A late window whose frames' JavaScript took over 60% of the frame
time their rate allows (and fewer than half of whose late frames are the GL thread's, below) is the JavaScript's; a run of late windows mostly
the JavaScript's never steps the resolution, even with the JavaScript ladder at its end (it used to fall through to the resolution ladder and
blur the animals for a JavaScript problem). The other way still holds: with the resolution ladder at its end, a run the GPU's steps the
JavaScript ladder, now straight to the steady 30 under a finger (the two rungs before it draw no less), and back up a rung at a time. Each
island provides its focus to what it draws (`IslandFocusContext`, `{ focused }`, read in frame callbacks: it changes without a render).
Nothing reads it yet: it is there for the plan's steady-cast item, which keeps the deep passes of the island in focus only.

`swimCadence` takes its arguments in place: it is asked every frame for every island, and an object for them was 180 small allocations a
second with six islands.

### The resolution ladder keeps the caustics a step longer, and settles a weak phone sooner

2 (caustics) -> 1.75 (caustics) -> 1.75 -> 1.5 -> 1.25 pixels a point (`GovernorLevel.caustics`, read by `WaterSurface`): a phone a little over its GPU
budget keeps the new light through its first, small step. A run of windows each with at least twice the share of late frames that makes a window
bad takes two rungs at once, so a phone far over its budget is at the last rung in 8 s (12 s on the old four-rung ladder). With no GL-thread wait and
a low JavaScript share, the change log is the old governor's to the millisecond (pinned in quality-governor.test.ts).

### Nothing asks for a frame that does not need one

`Arrive` (staging.tsx) and `Unlock` (unlock.tsx) mount the child holding their frame callback (`Frames`) only while something grows or rises in:
an island has dozens of them, and each was a call every frame for the canvas's life. The tuna school (`TunaSchoolMesh`) neither recomposes its 28
matrices nor uploads them, nor lays out its tap target, while its island is out of view. Tests count the subscriptions and the uploads.

### First life

- `useMarineModels` and the launch preload (`home-preload.ts`) ask for a lineup's models all in one task, the biggest first (`heroFirst`, by
  `MARINE_SIZE`): a fresh load's network log has all seven of the opening cast's requests within 1 ms, the whale shark first (before: within
  3 ms too, by name).
- An animal joining a scene already on show only now (its model just in, or its step of the building just come) fades up out of the blue where it
  swims over `QUICK_EMERGE_SECONDS` (0.6 s), on a first visit too: the report counts 8 "faded into view" and no "rose into view" at Home, 33 in
  the explorer.
- "Home: all its animals present" is never before "Home: first animal drawn" (`MILESTONE_AFTER`, perf-report.ts): before, an empty island (or one
  whose models were all in) marked it a second or seconds before any animal was drawn. An island with no animals at all (a new diver's) has no
  first animal to wait for: `MarineSwimmers` tells the report so (`perfReport.alone`), and the milestone is kept when the scene is complete.
- `AnimatedMarine`'s slow rise from the deep (`emerge === true`, `EMERGE_SECONDS`) can no longer be reached: every late animal fades in. It is
  left in animated-marine.tsx, outside this change's files, to be removed with the next change there.

The first animal is not sooner, though. A fresh load with the demo log on (two runs each): first animal at 1528 and 1769 ms before, 1529 and
1644 ms after. The demo log opened 5 s after a first load (the harness's flow, which gave the audit's 6.7 s; one run each): 1626 ms after the
click before, 1597 ms after. The models are all in by 270 ms; what the first animal waits for is the building's order (stager.ts `STAGE`: the
coast, then what grows on and round the island, then the swimming, then the first animal: eight steps, each waiting for a drawn frame, 0.7 to
1.4 s from the scene's first frame in SwiftShader). Bringing it sooner means drawing animals round an island not yet whole, or a cheaper build
of the props: not done here. On a phone, where parsing a model takes longer, the biggest-first order may count for more; unmeasured.

### What keeps a phone waiting: the GL thread (behind a flag)

Expo GL runs what three.js issues on a GL thread of its own, after the JavaScript has moved on: a frame's commands go to it at `endFrameEXP`, as
the frame's JavaScript ends (EXGLNativeContext.cpp), so a phone whose GL thread cannot keep up looks on time to the JavaScript's clock while
frames queue behind it, and the governor never saw it. With `EXPO_PUBLIC_GL_BACKPRESSURE=1` (only in the EAS `preview-glwait` profile; the
plain `preview` build and production leave it unset), a phone's canvas (`GlBackpressure`, scene-canvas.native.tsx) waits on one frame in
three for the GL thread to work through what is queued (`flushEXP`: a no-op batch the JavaScript blocks on). No more than three frames are ever
queued. It is the GL thread's command processing, not the GPU finishing (the driver may queue that too), and the report says "GL-thread wait".

The wait costs: on that frame the JavaScript waits out the last frame's GL work instead of overlapping it. It waits at priority -999, just after
the frame pacer (-1000) has timed the next frame, so the wait comes out of the frame's slack, and the next frame is late only when this one's
JavaScript and its wait together outrun the frame time. (It first waited at -1001, before the pacer, which pushed the whole schedule back by
every wait, and on every frame while the governor's last window was the GPU's, which ran the JavaScript and the GL thread one after the other
for good.) The frame is not judged late for its wait. The wait judges the GL thread (quality-governor.ts): less the frame's JavaScript, which
the GL thread overlaps when it keeps up, and shared over the frames since the last wait, it is how far the GL thread falls behind the pace each
frame. Past a tenth of a frame (`GL_BEHIND`) the waiting frame counts late, and once it is as far behind as a missed frame, all the frames
since the last wait do. Late frames of the GL thread's are the GPU's, however long the JavaScript.

Modelled frame by frame with the real governors (JS and GL ms a frame at 30 fps; frames the GL thread finishes a second over the last 10 s of
40; before is the first version, after is this one):

| JS / GL ms | flag off | before | after |
| --- | --- | --- | --- |
| 15 / 25 | 30.0 | 28.1 | 30.0 |
| 20 / 28 | 30.0 | 26.2 | 28.9 |
| 22 / 30 | 30.0 | 25.2, and the JS ladder to steady 30 fps | 26.7, as designed |
| 22 / 40 | 25.0, 201 frames queued | 21.1, the JS ladder | 21.1, the resolution ladder |
| 2 / 60 | 16.7, 534 frames queued | 16.5, the JS ladder | 16.5, the resolution ladder, two rungs at once |

(The model holds the GL time fixed as the resolution drops, so it walks every ladder to its end; a phone would stop where it keeps up.) Where
the JavaScript and the GL thread together are more than twice the frame time, the wait still costs a few frames a second: read frame rates from
the plain preview build. `scene-canvas.test.js` drives a slow-GL fake: 60 ms of GL work a frame on a 30 fps pacer queues at most 3 frames and
steps the resolution within two judging windows; 25 ms with 15 ms of JavaScript draws as many frames as without the flag (85 instead of 90 with
the first version's priority) and the governor stays as designed; without the flag nothing waits, frames queue past 3 and the governor stays
put, as before. The simulator keeps `SimulatorFrames`; the web is unaffected.

### `/perf`'s new rows

Each scene's section: **Governor rungs** (`GPU 1/4 dpr 1.75 · JS 0/3 as designed`); **GL-thread wait** p50 / p95 of the sampled frames, and that
each of them did not overlap the GL thread ("n/a on the web"; on a phone without the flag, says it is in the preview-glwait build); **Animals drawn** (in a recent frame) and **Renderer holds** (programs, geometries, textures),
both read every 64 of the scene's frames and kept, so they are as the scene last drew under the report's own screen; and the governor's latest ten
changes with their time on the app clock, which ladder, the share of late frames, the JavaScript and the GL-thread wait that decided each.

A web build with the governor on, the explorer at rest 40 s in SwiftShader (every frame late, the JavaScript 5-7 ms of 120-200): the GPU's, so two
rungs at once to 1.75 without caustics at 19.4 s, then 1.25 at 23.5 s; then, the resolution ladder at its end, the JavaScript ladder a rung every
4 s. That run also showed the rungs row stuck at "GPU 0/4 full · JS 0/3" under five changes: the React Compiler keeps what a render works out from
the governor for as long as it is the same object, so FrameReport now reads the rungs when the governor changes and keeps them as state (anything
read from the governor, a motion or a focus belongs in a frame callback or in state set by a subscription, never in the render). The same run
after the fix: "GPU 4/4 dpr 1.25 · JS 3/3 steady 30 fps".

### Measured

`/perf` after 45 s at rest (two runs each, alternating; the explorer's frames are SwiftShader's 180-200 ms, so its JavaScript is a small part of
them):

| | before | after |
| --- | --- | --- |
| Explorer, V8: frame p50; JS a frame, mean | 196.6, 181.8 ms; 9.6, 6.9 ms | 184.9, 182.0 ms; 7.2, 7.4 ms |
| Explorer, interpreter (`--no-opt --no-maglev --no-sparkplug --no-turbofan`): frame p50; JS mean | 193.6, 182.6 ms; 14.9, 16.3 ms | 183.8, 183.2 ms; 14.6, 13.5 ms |
| Explorer, interpreter, a 360 x 300 window (10 fps; three runs each): JS mean | 14.7, 14.1, 14.9 ms | 12.0, 12.5, 12.1 ms (-16%) |
| Home, V8: frame p50; JS mean | 61.4, 66.7 ms; 2.6, 2.1 ms | 62.1, 66.6 ms; 2.5, 2.0 ms |
| Home, interpreter: frame p50; JS mean | 66.7, 66.3 ms; 7.1, 6.5 ms | 65.9, 65.6 ms; 5.2, 4.9 ms (-26%) |

The explorer's JavaScript at rest is 10-16% less, not the third the plan hoped for (the review's own alternating interpreter runs: 15.3 and 15.6
ms before, 12.7 and 13.0 after, -17%). Halving the steps saved 2.4 ms a frame in the small window,
so with the demo log's 33 animals the swimming at 60 steps was about a third of the frame's JavaScript (about 5 of 14.6 ms); the rest is
three.js's render and the animals' rigs, which run every frame whatever the cadence. Halving a third gives a sixth. The next lever is those
rigs: an island off focus on a JavaScript rung could advance its animals' mixers and rigs at its own 20 steps too (animated-marine.tsx).

So against what this change set out to do: the explorer's JavaScript at rest is 10-17% less, not a third (not met); Home's is a quarter
less under the interpreter and no worse under V8 (met); Home's first animal is not sooner (not met: the building's order decides it, and
changing that order is a change of its own, outside these files); the continuity, the ladders, `verify:swim` at 60, 30 and 20, the idle work
and the report's rows are as planned. The earlier "Phase 2"
measurement (62 species, the swimming 27 ms of a 47 ms frame, and 30 steps took the frame from 47-51 to 31-32 ms) is where the cadence pays
most: a heavy collection on a phone. Home's JavaScript is a quarter less under the interpreter (V8 makes it small either way).

Frame times are within SwiftShader's noise. More alternating V8 runs later (two more of the explorer, four of Home; other work sharing the
CPU): the explorer's p50 168.6 and 177.1 ms before, 166.7 and 169.9 after (JS 5.8 and 5.3 ms, 4.1 and 5.5); Home's 52.4, 53.7, 52.9 and
53.4 ms before, 54.3, 53.4, 58.7 and 52.5 after, the same draw calls. Over all its runs the explorer's p50 is 3% lower; Home's mean p50 is 2%
higher, the branch lower in three pairs of six and higher in three (by up to 5.8 ms in one), with less JavaScript a frame and nothing more
drawn: no cause found in the change, to be read on a phone.

### On a phone, to do

Two EAS builds on a mid-range Android and an iPhone: `eas build --profile preview` (`EXPO_PUBLIC_ISLAND_PERF=1`) and `--profile preview-glwait`
(the same, and `EXPO_PUBLIC_GL_BACKPRESSURE=1`). In each: Home a minute, the explorer at rest and dragged, then Share report from `/perf`. Read
frame rates from the plain build. From the other, read "GL-thread wait" against "JS per frame" (which of the two keeps the frames late), the
governor's rungs and changes, and what the wait costs (its frame rate against the plain build's). Back-pressure stays off in production until
those reports.

## The web canvas at the screen's sharpness (December 2026)

Home's card and the explorer drew at a fixed 1.25 pixels a point on the web (the governor scaling that down further), soft on a phone's
browser at 2. They now start, as on a phone, at the screen's own ratio up to 2 (`webDpr` in `three/scene-canvas.tsx`: never below 1 pixel a
point), and the quality governor's GPU ladder steps them down 2 -> 1.75 -> 1.5 -> 1.25 as it does a phone's GL view. On a touch screen's
browser (a coarse pointer: a phone's or a tablet's) no higher than 1.5 (`TOUCH_WEB_DPR`; Home's card, since "Cost of the full cast" below,
no higher than 1.25, `CARD_TOUCH_WEB_DPR` in `three/card-dpr.ts`, scaled by the governor's share of 2 as the fixed 1.25 was: 1.25, 1.09,
1.09, 0.94 and 0.78 down its rungs), until a phone browser's /perf run shows 2 is affordable there: at 2 a phone fills 2.56 times the old 1.25's pixels, and the governor steps a rung down only after seconds of slow frames
(measured below: 46 s and more on SwiftShader); at 1.5, 1.44 times. A computer's screen (a fine pointer) draws at up to 2. A ratio a screen
gives (/inspect's 1.25) is kept as it was. `EXPO_PUBLIC_WEB_DPR` pins one (restart Metro with `--clear`), scaled by the governor's share of 2
as the fixed 1.25 was: the shared harness's `build.sh` sets `EXPO_PUBLIC_WEB_DPR=1.25` (`=0` for the screen's own), so A/B runs draw the
same pixels as builds before this (`scene-canvas-web.test.js` pins all three). On a desktop screen at 1 the canvas is now 1 pixel a point,
not 1.25.

Measured on the web export before the touch cap (SwiftShader, the demo log, a 390 x 844 phone at 2x, the governor on, nothing pinned, a
fine pointer: Playwright's default): Home's drawing buffer is
780 x 724 for a 390 x 362 card at once (2 a point); SwiftShader cannot keep up, so the governor took two rungs at once at 13.3 s (to 1.75 without
caustics) and the last at 17.4 s, and by 18 s the buffer was 487 x 452 (1.25), as on the slowest phone. The explorer opened at 2 (780 x 1526 for
390 x 763) and was still at 2 after 46 s (it took 22 s to build under that load, and the governor judges nothing while a scene builds); by
96 s it was 487 x 953 (1.25), the governor having taken the same steps.

## The explorer lands on life (December 2026)

What changed for the phone in the explorer (docs/island-explorer.md has the rest):

- **Its animals' frame** is the level's, clamped from level 3 on to 5.04 units up and down so that two neighbours' animals, held out to 1.13
  of it at most, never share water (`explorerFrameZ`, `EXPLORER_WATERS`), and they are told what the screen shows (`view`, one object written
  over, read only as an animal arrives or swims off). Neither is a per-frame cost. The water each body keeps to is the same whatever the frame
  (marine-view.test.ts), so no field is built differently. `SWIM_SCENE=explorer npm run verify:swim` (each island among the other four, their
  land and the bank's cays and rocks counted as land) finds 2 samples clipped (in a sweep's first second) and 90 on land at 60 steps a second,
  4 and 88 at 30, 4 and 96 at 20 (120 s sweeps of every model, about 1.1 million samples each). The last level's height at every level, first
  built, took the biggest bodies over the bank's shallow saddle: 92 and 139 at 60, 84/140 at 30, 81/156 at 20; the explorer as it was at
  `0423ec4`, 46 and 137 at 60. The rest on land is bodies held at the frame's side passing the bank's rocks past its corners. Home's sweep is
  unchanged: 0 clipped, 0 on land, 0 grazing at 60, 30 and 20.
- **Zooming toward life** reads each island's animals only when + or a double tap asks (a list of 10-20 places), never per frame.
- **Opening from Home's card** reads the card's place once, as it is tapped (`getBoundingClientRect`), and holds the explorer's camera there
  for 0.3 s before it eases: nothing per frame beyond the eased move every button already makes.
- **The window less the demo banner**: the explorer's canvas on a phone with the banner is 390 x 763, not 390 x 844 with its bottom off the
  screen: 10% fewer pixels drawn there.

Measured (the web export, SwiftShader, the demo log, `/explore` loaded directly at 390 x 844, `EXPO_PUBLIC_WEB_DPR=1.25`, the governor off,
runs alternating): the explorer's frame p50 150.5, 149.8, 149.7 and 150.0 ms against `fb227db`'s 184.3 and 182.9 and the wave-1 merge's 154.5
and 166.1; JS per frame 4.4-6.3 ms (base 5.7-6.3, merge 4.6-5.1); 57-60 draw calls and 275-288k triangles against 76 and 299k (base) and 70-73
and 291-304k (merge), the opening view looking where the card does and the canvas the banner's height shorter. Home: 29 draw calls and 91,725
triangles, the same as the merge.

## Cost of the full cast (December 2026)

Keeping every animal on Home's card through its deep passes (marine-navigation.md, "Dives, deep passes and breaths") draws about 10 of
them where wave 1 drew about 6 on average, and on the software renderer Home's frame went from a mean of about 56 ms to about 67 (a median
of 50.3 to 66.6, stalls over 250 ms from 0-2 to 2-3). JavaScript per frame rose only 1.6 to 2.0 ms, so the time went to drawing. Before
changing anything, the drawing was taken apart.

### Where the frame goes

Measured on the web export (Chromium on SwiftShader driven by Playwright, the demo log, 390 x 844, the quality governor off, the canvas
pinned at 1.25 pixels a point, Math.random fixed so every run has the same cast). Each part was left out with a measuring switch
(`?cost=` on the web address, `three/cost-switches.ts`: read once at start, applied where the part is built, nothing in a frame; only in a
development build or an export made with `EXPO_PUBLIC_COST_SWITCHES=1`, so a release build reads no address) and the build run with and
without it, alternating. The figure is the GPU process's processor time per frame drawn (SwiftShader draws on the
processor, so this is the drawing's own cost, with the machine's other work mostly left out): the least of four 2-3 s windows of a run,
after 15 s on Home. Five runs of the same build with nothing switched off gave 52.6-55.1 ms (mean 53.9); a part whose figure falls
inside that spread costs nothing measurable.

| Left out | GPU ms a frame | Against nothing left out |
|---|---|---|
| Nothing (five runs) | 52.6-55.1 | |
| The open-water animals (10 drawn) | 43.4, 45.4 | -9.5 (18%); after this change -3.2 (see below) |
| Their skinning (bind pose) | 53.3, 54.7 | none |
| Their shadows | 53.5, 57.3 | none |
| Their transparency (drawn opaque) | 56.4 | none |
| Their rim, unveil and grade | 55.6 (54.6, 55.2, 56.6 each) | none |
| Their CPU refraction | 54.6 | none |
| The waves' height at each of their vertices | 55.0 | none |
| Reef fish, coast wind, anemones, splashes together | 52.8 (56.2, 52.3, 52.3, 52.7 each) | about -1, inside the spread |

What a frame draws (a sampled frame at wave 2's head, counted with a WebGL hook): 30 draw calls and 93,141 triangles, of which the animals'
16 skinned draws (10-12 bodies, the reef's octopuses and cuttlefish among them) are 129,600 indices, 43,200 triangles: 46% of the frame's
triangles for a few percent of its pixels. Each body is one draw: their materials are two-sided but drawn in a single pass (no back-then-front
pass for the transparent ones), there is no depth pre-pass, and all their shadows are one instanced draw. About 25-30k vertices are skinned a
frame. 19 programs, against wave 1's 17: the reef fish and the anemones have one each.

So the animals are the cost, and of an animal, neither its skinning nor any one term of its shading. A bench of the animals alone shows
what is (a page of ten of the demo log's bodies at the card's size on a 487 x 452 canvas, the app's own materials,
SwiftShader, timed by reading a pixel back after each frame; ms a frame, best of five):

| Ten animals, 38,500 triangles | ms a frame |
|---|---|
| As drawn | 13.3-14.9 |
| Not skinned | 13.8, 16.8 |
| A constant colour for every pixel (the fragment shader's whole cost) | 9.0-10.4 |
| Trivial vertex and fragment shaders | 7.0-7.7 |
| No multisampling | 10.4-10.7 |
| Half their size on screen (a quarter of the pixels) | 10.8-11.3 |
| Half their triangles | 9.4-9.9 |
| 35% of their triangles | 7.2-7.4 |

The software renderer pays for every triangle, however small: setting it up, clipping it and rasterizing it at each of the canvas's four
samples is half of an animal's cost even with shaders that do nothing. On the card a shark of 4,000 triangles covers a few hundred pixels,
more than ten triangles to a pixel. Its fragment shader is most of the rest, spread over the whole of it (caustics, rim, sheen or unveil
alone are each inside the noise). Drawing every animal with fewer triangles is the lever; making any one of them cheaper to shade is not.

### What changed

- **Fewer triangles on the card** (`three/card-lod.ts`). On Home's card, on the web, each animal is drawn with 40% of its triangles: the
  same vertices, skin, normals and colours, only fewer triangles between them, chosen once per model by meshoptimizer's simplifier (three.js
  ships it). Its normals and vertex colours count in the error, so a body keeps its shading and its markings (a whale shark's spots, a
  whitetip's tips), and its open edges (fins, a manta's wing tips) are locked where they are. Across the 57 models, 227,938 triangles become
  93,739 (41%; the zebra shark and the wobbegong, whose many open edges are locked, keep 54% and 46%). No program, uniform or draw call is
  added.
- **Worked out as the model loads, never as an animal mounts.** A model the card asks for (`loadMarineModel(model, true)` in
  `three/marine-loader.ts`: Home's preload at launch, and the card's `useMarineModels(requested, true)`) counts as loaded for the card only
  once its lighter triangles are worked out, each mesh in a task of its own after the model's parse (`prepareCardLod`). An animal mounting
  only reads them (`lightenForCard`); one whose model has none is drawn in full for as long as it is on, so no body ever changes while it is
  drawn. The explorer and the close-up never ask for them. A model takes 0.9-6 ms in Node, 12.5 ms for the first (the simplifier warming
  up), and under load up to 44 ms for the first and 6-14 for several; a phone's processor takes several times that. As first written it ran
  inside `AnimatedMarine`'s render for every model already on Home (`measureMarine` only reached the one coming next): a CPU profile of
  Home's first 20 s put 31-61 ms of `lightenForCard` inside the React commit that mounts the cast. Now none is (0.0 ms in two profiles of
  the final build, alternating with wave 2's on a quiet machine): `AnimatedMarine` takes 47 and 59 ms in all over those 20 s against wave
  2's 49 and 46, and the simplification, 36 and 41 ms in all, runs in 9-11 tasks of its own of 0.3-11 ms each, none of them a render.
- **The simplifier only where the card asks for it.** It is WebAssembly with its JavaScript, a chunk of its own (42 KB, a dynamic import)
  fetched as the card first asks, with Home's models at launch, rather than part of every web visit's common bundle: `__common` is 4,420,005
  bytes against wave 2's 4,414,411 (it was 4,461,552 with the simplifier in it). A browser without WebAssembly (Safari in Lockdown Mode, for
  one), or one that cannot fetch or compile it within a second of a model's parse, draws every animal in full. A simplification that fails
  (an assertion, its memory), or a mesh in groups or with a draw range of its own, leaves that animal in full; the scene goes on.
- **Not on the phone app.** The simplifier is WebAssembly, which Hermes does not have, so a phone draws every animal with all its
  triangles. Whether a phone's GPU would draw the card faster with fewer is not measured: it sets up and bins every triangle, and triangles
  of a few pixels shade the 2 x 2 pixel quads along their edges more than once, but the bodies cover a few percent of the frame's pixels;
  how much that comes to is for a device's /perf run ("Open" below).
- **The card at wave 1's sharpness on a touch screen** (`CARD_TOUCH_WEB_DPR` in `three/card-dpr.ts`). A phone's browser drew the card at
  1.5 pixels a point (the touch cap from "The web canvas at the screen's sharpness"), 1.44 times wave 1's fixed 1.25; on the software renderer
  at 390 x 844 @2 with touch that took a quarter longer a frame (p50 67-83 ms against wave 1's 61-67, two runs each). The card now draws at
  1.25 there, scaled by the quality governor's share of 2 as wave 1's 1.25 was (1.25, 1.09, 1.09, 0.94, 0.78 down its rungs), so a phone
  browser that cannot keep up still sheds pixels on Home; the explorer keeps 1.5, at which it measures as base did at 1.25 (p50 185.3 and
  185.3 against 186.5 and 183.0).
- **Only the reef fish that show are sent.** The fish are in rank order and Home's card shows the first 30 of up to 136; the draw now stops
  there instead of sending the rest to a point off screen.

### Measured after

The same harness (the demo log, 390 x 844, the governor off, Math.random fixed per round so every arm of a round has the same cast), on the
final build of this change. Every table is in rounds: in each, the arms run back to back, so they share the machine's load (the one-minute
load average as each ran is given; SwiftShader's frame times rise with it). The GPU process's processor time a frame (the least of four 2 s
windows, as above) moves far less with the load than the frame times do.

**The animals' share, before and after** (the switch build and the change's first build, which draws the same lighter triangles as the
final one, each with and without `?cost=animals`, three rounds alternating; GPU ms a frame, least of four windows): before, 50.4-53.5 with
the animals and 42.2-44.7 without (about 8 ms theirs); after, 46.0-50.2 and 40.6-48.2 (about 3 ms). Everything else draws as before (the
other rows of the table above are code this change leaves alone).

**Home, the canvas pinned at 1.25** (three rounds; in each cell the mean frame / p50 in ms, the stalls over 250 ms, and GPU ms a frame):

| Round (load) | base `fb227db` | wave 1 `0423ec4` | wave 2 `5ccd47e` | this change |
|---|---|---|---|---|
| 1 (3.3-3.7) | 60.4 / 60.4, 2, 47.1 | 53.3 / 51.0, 2, 48.6 | 61.7 / 63.8, 3, 52.1 | 51.7 / 49.9, 2, 43.9 |
| 2 (0.9-2.2) | 59.2 / 57.6, 1, 56.7 | 58.8 / 59.2, 2, 54.8 | 66.3 / 66.6, 2, 54.8 | 55.0 / 50.2, 0, 45.1 |
| 3 (0.9-1.0) | 58.3 / 56.9, 1, 52.8 | 56.7 / 50.8, 1, 50.3 | 64.6 / 66.5, 2, 53.4 | 51.7 / 50.0, 1, 43.8 |
| The three (means; stalls in all) | 59.3 / 58.3, 4, 52.2 | 56.3 / 53.7, 5, 51.2 | 64.2 / 65.6, 7, 53.4 | 52.8 / 50.0, 3, 44.3 |

In every round Home's frame is at or below wave 1's with every animal drawn: a mean of 52.8 against 56.3 over the three (-6%) and a p50 of
50.0 against 53.7 (-7%; it is 49.9-50.2 in each round, three vsync steps, where wave 1's moves between 50.8 and 59.2). Stalls over 250 ms
are 2, 0 and 1 against wave 1's 2, 2 and 1: as few, and one or two a run is the noise of the window. The drawing work is 13% below wave 1's
(44.3 GPU ms a frame against 51.2) and 17% below wave 2's. 28-30 draw calls (wave 2: 28-30; wave 1: 27-29) and 63-66k triangles (wave 2:
85-93k; wave 1: 84-92k); the same 10-12 animals drawn as wave 1 and wave 2 in each round; JavaScript 1.7-1.9 ms a frame (wave 1 1.6-1.7,
wave 2 1.8-2.1). The scene is fully built in 1.1-1.3 s (wave 1 1.2-3.0, wave 2 1.2-2.1), so waiting for each model's lighter triangles
does not hold the cast back. Programs: 19 (warm-up exact, full 16 / lite 15).

(A five-round run of the change's first build, under another agent's load of 2-17, gave the same order in GPU time, 51.7 against wave 1's
56.5 and wave 2's 57.8, but its frame times swung with the load, and comparing its quietest rounds paired different rounds for different
builds; the rounds above replace it.)

**Home on a phone's browser** (390 x 844 at 2 with touch, so the web's own sharpness rules apply: wave 1 draws at its fixed 1.25, wave 2 at
the touch cap of 1.5, this change at the card's 1.25; three rounds at a load of 0.8-1.0, each column of figures one round's, in order):

| Build | Drawing buffer | Mean frame | p50 | Stalls | GPU ms a frame |
|---|---|---|---|---|---|
| wave 1 | 487 x 452 | 57.1, 58.3, 58.3 | 51.6, 62.8, 55.9 | 1, 1, 2 | 49.7 |
| wave 2 | 585 x 543 | 70.4, 71.3, 70.8 | 66.8, 66.8, 66.9 | 3, 1, 1 | 61.7 |
| this change | 487 x 452 | 50.4, 56.7, 51.3 | 49.8, 50.8, 49.9 | 1, 1, 0 | 45.8 |

Below wave 1 in every round (a mean of 52.8 against 57.9, a p50 of 50.2 against 56.8; stalls 2 in all against 4), and wave 2's extra
pixels gone.

**The explorer** (`/explore`, the canvas pinned at 1.25, two rounds at a load of 0.9-1.0; its animals keep every triangle): p50 150.1 and
150.0 ms against wave 2's 151.0 and 150.4 and base's 171.5 and 182.5 in the same rounds; 62-64 draw calls and 281-289k triangles (wave 2:
62-63, 284-288k; base 76-77, 300-303k).

**The cast is all there.** The simulation is untouched: the steady-cast measure (the demo log, 300 s) gives open water visible 100%, a
mean of 10.00 in view at level 1 (60 steps a second) and 9.98 at level 5 (30), never 2 or fewer, as at wave 2. A 60 s capture of Home on a
phone's screen (390 x 844, a frame every 2 s, the skinned draws of each frame counted with a WebGL hook) has 9 open-water bodies drawn in
every one of its 30 frames, the reef's octopus and cuttlefish besides; on the final build, the same 15 skinned draws in every frame, each at
its lighter count (no animal mounted before its model was made light).

**Looks.** Before and after at the card's size, the same seed and time (390 x 844 and 1280 x 800, where the card is half as large again),
and 4x crops of a manta, an oceanic whitetip and two dolphins lower in the water: the bodies' outlines, the whitetip's white fin tips,
the manta's pale shoulder patches and the shading across a back are the same. Fewer triangles show only as slightly different facets
on a body's back at 4x, which at the card's own size is under a pixel. The explorer and the close-ups are unchanged (they draw every
triangle).

### Open

- **The phone app, on a device.** Everything above is the web on the software renderer. The phone app draws the full cast with every
  triangle, and nothing here says what that costs its GPU: run `/perf` on Home for a minute on a mid-range Android and an iPhone (the EAS
  builds in "On a phone, to do"), against wave 1's merge, and read the frame and GL-thread rows. If the bodies' triangles show there, the
  lighter indices would be worked out ahead, when the models are built (a second index in each GLB, or a file beside it: about 10 KB a
  model, 562 KB for all 57, 93,739 triangles at 6 bytes each), read on the phone and the web alike, with no WebAssembly and nothing worked
  out in the app. Not done now: it adds those bytes to every model's download on every platform, the explorer's included, for a gain
  measured only on the web, and the build's prune step (`scripts/art/slim-marine.mjs`) drops an accessor nothing in the file refers to.
- **The governor's rungs on a phone's browser.** The card's touch cap now steps down with the governor; the runs above have it off. A phone
  browser's /perf run with it on would show the card shedding pixels as wave 1's did.

## The revamp: more to see, less to download (December 2026)

Every one of the 140 species has a model of its own, the five islands are planted and built anew, and the water is drawn with ripples, foam
and caustics from small tiles. What the app downloads for it (a web export's `assets`, which the phone apps carry too) went from 39 MB to 27 MB:

| | Before | After | How |
| --- | ---: | ---: | --- |
| Animals | 14.1 MB (as models of their own would have been) | 5.9 MB, and .5 MB for the 13 small creatures | `src/lib/marine-pack.ts`: columns of bytes, deflated; skins in the file |
| Plates | one engraving a species, drawn in code | 3.1 MB | Printed from the models (`docs/species-plates.md`) |
| Seabeds | 8.8 MB | 1.5 MB | A coarser lattice where nothing shows it, packed |
| Oceans | 3.4 MB | 2.3 MB | Packed by columns |
| Islands | meshes for every island and level | 1.1 MB | Plants drawn many times over from one mesh (`docs/land.md`) |

Sound is the largest part left: 7.3 MB.

- **60 pictures a second** at rest, on the phone and the web (`AMBIENT_FPS`), and 30 where that cannot be held: the quality governor's first
  step (`REST_RATES`), before it takes any sharpness.
- **Animals far off are drawn with fewer triangles**, and come and go between the two without a jump.
- **The phone waits for its graphics thread** (back-pressure, once behind a flag) so that taps are answered while the picture is heavy.
- **Nothing is worked out twice**: the seabed, the water's depths and the islands' ground come made.

Still to be measured on a real phone: `/perf` on Home and in the explorer for a minute each, on a mid-range Android and an iPhone. Everything
measured so far is a browser with a software renderer.
