# Species art direction and production plan

Approved direction: recognizable, polished stylized animals with accurate shapes
and markings. Collection cards use actual photographs. The island uses animated
3D animals. Photographs must not be replaced with AI illustrations presented as
real wildlife.

## Current inventory

The catalog contains **140 species** (the first 120, plus twenty added in November 2026: rays, small
sharks, reef fish, macro animals and three whales and dolphins). All 140 have photos under CC0, CC BY or CC BY-SA (October 2026), each
looked over by eye on contact sheets for the right animal, alive and visible; 16 were
chosen by hand, twenty of them (`OVERRIDES` in `scripts/fetch-species-photos.ts`). Twenty-five animated GLBs now exist: three family
representatives and species drafts for whale shark, tiger shark, great white shark,
scalloped hammerhead, reef manta ray, ocean sunfish, green sea turtle, bottlenose
dolphin, day octopus, giant cuttlefish, giant moray, great barracuda, sailfish,
California sea lion, spotted eagle ray, golden jellyfish, ocellaris clownfish, and the
Open Ocean's humpback whale, sperm whale, oceanic whitetip shark, leatherback turtle and
oceanic manta ray. The
mapping in `src/lib/swimming.ts` resolves these exact IDs before category fallbacks,
and draws close relatives with them (great hammerheads as the scalloped hammerhead,
spinner dolphins as the bottlenose, the giant Pacific, blue-ringed, mimic and coconut
octopuses as the day octopus, the broadclub and flamboyant cuttlefish as the giant
cuttlefish, the green moray as the giant moray, chevron barracuda as the great
barracuda; like family representatives, these are not offered as the relative's own 3D
model). Before the reef animals no cephalopod had any island presence; squid and the
nautilus still have none. Before batch v4 no marine mammal but the dolphins and no
jellyfish had any either; the other mammals (the orca, the harbor seal, the sea otter,
the dugong and the manatee), the other turtles and the other jellies still have none. This
is **22 of 120 species with dedicated draft art**, not 120 approved models.

The existing photo map contains 26 "all rights reserved" images, 67 CC BY-NC,
10 CC BY-NC-SA, 2 CC BY-NC-ND, 10 CC BY and 4 CC BY-SA. It is a reference catalog,
not a release-ready rights-cleared asset library. The importer currently takes
the first taxon search result and doesn't enforce a matching scientific name or
license. Do not bulk regenerate or publish from it without correcting those checks.
See [iNaturalist's media reuse guidance](https://help.inaturalist.org/en/support/solutions/articles/151000169918-can-i-use-the-photos-and-sounds-that-are-posted-on-inaturalist-).

## Build one reviewed asset record per species

Each record needs the species ID and accepted scientific name, reference photos,
creator and source links, explicit licenses/permissions, an identity-review status,
3D asset/version, rig family, animation clips, bounds, download size, and review
status. Missing artwork stays missing; category placeholders do not count as
species-specific coverage.

1. **Photographs:** resolve the exact taxon and review diagnostic features. Choose
   owned/permissioned photos or suitably licensed images, preserve photographer
   credits and source/license links, and prepare a consistent thumbnail crop.
   Mark juvenile/adult, sex, regional and color-phase differences when relevant.
   Download approved derivatives to controlled storage with offline caching.
2. **Reference sheets:** collect side, top and front views, silhouette, proportions,
   fin placement, key markings and typical motion. Human review is mandatory;
   an image generator cannot certify species identity or unseen anatomy.
3. **Base rigs:** develop a small set of reusable skeletons and swimming cycles
   for similar body plans. Sharks, flat rays, deep-bodied reef fish, elongated
   fish/eels, turtles, cetaceans and cephalopods need different approaches.
   Bottom-dwelling species need suitable crawling/resting behavior rather than
   forcing every animal into an identical swimming orbit.
4. **Species variants:** model distinctive geometry and author markings per
   species. Reuse a rig where anatomy allows; recoloring a generic model is not
   enough. Produce consistent stylized materials and inspect at both island and
   close-up scale.
5. **Export and validate:** export animated GLB, normalize forward direction and
   scale, verify skinning, loop continuity and bounds, and test on a real iPhone.
   Start from the existing 5,000-triangle/220 KB texture-free rig budgets; set and
   measure a separate texture budget when markings require textures. Load only
   visible species and cache assets rather than parsing 119 rigs at startup.
6. **Review:** compare a turntable and swimming clip against the real photos.
   Approve silhouette, anatomy, pattern placement, motion, small-screen readability,
   licenses and mobile performance before changing status to ready.

## First production batch

Start with the animals already in the simulator collection: **whale shark, tiger
shark and reef manta ray**. Whale shark and tiger shark require separate meshes
and markings even if part of their skeleton can be shared. Then add a hammerhead,
a distinctive reef fish, turtle and octopus to prove the pipeline across body
plans before expanding to all 119. The hammerhead, the turtle and a first cetacean
(the bottlenose dolphin) are done; a distinctive reef fish and an octopus remain.

The eight species drafts are implemented and can be opened from their species
pages using **See [species] in 3D**. The remaining supported species still use
clearly described family representatives; unsupported body plans remain without
3D assets. No asset has been marked scientifically or artistically approved.

## Batch v2: species models and swimming

Each species is its own modeling and animation problem. The models are generated
by `scripts/art/build-species.ts` (Node + three.js; `npm run build:species`), with
shared helpers in `scripts/art/species/` for lofting, airfoil fins, decals and
skinning, and one design file per species for proportions, fins and markings.
Every asset is a single skinned, vertex-colored draw call with no textures.

| Species | Model | Swimming | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Tiger shark | Broad blunt snout, heavy shoulders tapering to a slender keeled tail stock, falcate fins, long notched upper lobe, irregular dark bars, cream belly | Heavy, controlled carangiform stroke from the rear third; long flexible upper lobe; steady head; 0.44 strokes/s | 4,084 | 184,088 |
| Whale shark | Huge flat truncated head with a terminal mouth, small eyes, flank ridges, rearward dorsal, big semi-lunate tail, spots between pale grid lines, white belly | Slow, long, large sweeps in the rear body; almost no head movement; gentle roll; 0.22 strokes/s | 3,986 | 212,504 |
| Great white shark | Conical snout, deep torpedo body, tall triangular dorsal, long pectorals with dark tips beneath, keeled peduncle, crescent tail, jagged gray/white line | Near-thunniform: rigid body, powerful beats packed into the peduncle and stiff tail; slight roll; 0.6 strokes/s | 3,580 | 146,876 |
| Reef manta ray | Continuous disc lofted from airfoil sections, broad pointed wings, rolled cephalic lobes, thin tail, pale shoulder patches on a dark back, white belly with dark wing margins | Underwater flight: flexible wing strokes traveling outward and backward, glides, banking; 0.3 strokes/s | 3,096 | 136,800 |
| Ocean sunfish | Tall, laterally compressed, near-round body that ends abruptly in a scalloped clavus; tall sickle dorsal and anal fins set far back; tiny rounded pectorals; small beaked mouth; blue-gray skin with pale mottling | Sculls with the dorsal and anal fins swinging together to the same side (the tips lagging), the clavus rippling as a rudder; the body stays rigid with a slow yaw and roll; drifts tilted onto its side; 0.36 strokes/s | 1,832 | 79,480 |
| Green sea turtle | Low heart-shaped carapace built from flat-shaded scute plates (vertebral, costal, marginal) in olive and brown; pale plastron; small blunt head and beak; long curved front flippers; small rounded rear flippers | Underwater flight: bouts of 2–3 front-flipper strokes (down and back, feathering on the return) then 2.5–5.5 s glides with flippers swept back; rear flippers steer; gentle pitch and bob; 0.42 strokes/s | 1,226 | 93,228 |
| Scalloped hammerhead | A wide, flat, thin cephalofoil a quarter of the body length across, lofted as its own airfoil blade: an arched front margin with a central notch and shallow scallops, narrow lobes with the eyes at their tips, rear margins sweeping into the neck. A lean body (narrower and shallower than the great white's), a tall sickle-shaped first dorsal, a small second dorsal with a long free tip over a larger notched anal fin, falcate pectorals with dusky tips beneath, and an asymmetrical tail with a long, notched upper lobe; grayish bronze above, pale below | Agile and slightly serpentine: the wave starts in the mid-body (a lower envelope and shorter wave than the great white's) and swells toward the long upper lobe, while the head follows only 40% of the body's sway, so the hammer stays steady; 0.52 strokes/s | 4,108 | 163,936 |
| Bottlenose dolphin | Streamlined fusiform body; a short, stout beak set off by a crease from a rounded melon; a curved, backswept dorsal fin at mid-back; tapered, pointed flippers low on the flanks; a narrow, deep tail stock keeled above and below; horizontal flukes swept back to pointed tips with a central notch; a darker gray cape over paler flanks, a light belly and lower jaw, the mouth's upturned line and a blowhole | Up-and-down propulsion: the spine pitches (never yaws when swimming straight) in a wave that grows toward the flukes, which heave and angle into each beat while their tips flex; the head stays level; turns add a sideways bend; 1.3 beats/s | 3,682 | 144,372 |

### Rigs and animation

The app drives the bones procedurally every frame (`src/lib/marine-rigs.ts`,
applied by `src/components/home/three/swim-rig-driver.ts`), so the motion follows
each swimmer's actual speed, turns and climbs. The baked `Swim` clip in each GLB is
the same rig sampled at cruising effort, for previews and verification.

- **Sharks:** `Root → Spine1 → Spine2 → RearBody → TailBase → Tail →
  TailUpper/TailLower`, with `Head`, `Dorsal` and `PectoralL/R` nodes. A traveling
  wave runs down the midline with an amplitude envelope that grows toward the tail;
  each spine bone takes the change in midline angle across its segment, so rotation
  increases toward the tail and the caudal fin lags the peduncle. Turning adds a
  C-shaped bend into the turn and dips the inside pectoral; climbing pitches both
  pectorals. The hammerhead's whole cephalofoil rides on `Head`, which follows only
  part of the body's sway (`headSteady`), so the wide head stays steady while the
  body swims behind it; it still leads into turns.
- **Bottlenose dolphin:** the shark's spine chain (`Root → Spine1 → Spine2 →
  RearBody → TailBase → Tail`), with the horizontal flukes on `Tail` and their tips
  on `FlukeL/R`, plus `Head` and `PectoralL/R`. The traveling wave runs in the
  vertical plane: each spine bone pitches (rotation about X) by the change in
  midline slope across its segment, so the tail stock heaves the flukes up and
  down. The flukes add their own pitch, trailing the stroke, so they angle into
  each beat, and their tips flex a little later still. The front body barely
  moves and the head stays level; turns add a sideways C-bend, and climbing pitches
  both flippers up. Nothing moves side to side while swimming straight.
- **Reef manta:** five wing segments per side (`WingL1–5`, `WingR1–5`), plus `Head`,
  `CephalicL/R` and a three-bone tail. Each segment flaps about an axis parallel to
  the body with a growing phase delay, so strokes roll outward to the tips; a
  quarter-cycle twist lifts the trailing edge after the leading edge. The body rides
  up on the downstroke, the outer wing strokes harder in turns, stronger strokes
  come with climbing, and below cruising speed the wings are held in a shallow V.
- **Ocean sunfish:** `Root`, two-bone dorsal and anal fins (`Dorsal1/2`,
  `Anal1/2`), a three-bone clavus (`Clavus1–3`) and `PectoralL/R`. The dorsal and
  anal fins sweep in a coordinated oscillation (the anal fin mirrored so both tips
  swing to the same side), their tips lagging; the body answers with a slight yaw
  and roll; the clavus ripples and angles into turns; the tiny pectorals flutter.
  There is almost no tail motion: the fins drive it.
- **Green sea turtle:** `Root`, `Head`, two-bone front flippers (`FrontL1/2`,
  `FrontR1/2`), `RearL/R` and `Tail`. Strokes come in bouts separated by glides
  (the rig tracks strokes and glide time itself); each stroke sweeps the flipper
  down and back with the elbow lagging and the blade feathering on the return,
  then eases into a swept-back glide pose. Rear flippers paddle to steer, and the
  shell pitches gently with each stroke.

### Swimming with intent

The rigs read more of what the motion knows (`MarinePose.thrust`, `intent` and its real
`pace`, `src/lib/marine-motion.ts`), passed through `swimDrive`
(`src/components/home/three/swim-rig-driver.ts`), so a body moves the way the animal means to
move rather than in a steady sway. All of it is in `step()`, per drawn animal and
allocation-free; `sample()` (the baked loops) is unchanged for a cruise, so the loops stay
seamless.

- **The beat follows the pace.** `strokeFrequency(spec, pace)` is `frequency × (.35 + .65 ×
  pace)`, from .4 to 2.6 times the cruising beat and never above `MAX_BEAT` (4 Hz, so nothing
  strobes at 30 fps). The rig's pace eases up at 6/s and down at 1.5/s. A barracuda's dash
  (2.6 times its cruise) beats 1.86 times its cruise a second in (it was 1.13) and covers .34
  body lengths a beat (.26 cruising; it was .56), and the rig is 90% of the way to a new pace
  in .38 s.
- **Kick and coast.** A fish speeding up strokes harder, `KICK` (.6) of its stroke more per
  unit of thrust up to `KICK_MOST` (1: at most 1.6 times its stroke, which every fish's hull
  holds): the barracuda's tail sweeps 1.53 times its cruise at the start of a dash. Easing off
  (thrust below -.15, fully at -.5), any swimmer coasts: its stroke falls to
  `COAST_HOLD` (.22) and the tail straightens (a whale or a ray glides; their strokes never
  kick). Held in place (pace under about .5) a body's stroke falls away too: at pace .2 it is
  under 30% of its cruise within a second (it was 77-82%).
- **Turns start at the head.** An animal that sets its own course (a group's leader, or one on
  its own: `steerOf`) leads its turns. Its head yaws into the turn it is setting itself to make
  (`HEAD_LEAD`, .35 of its intent), and its inside pectoral dips before the turn comes: the fins
  answer the larger of the turn it is making and `FIN_LEAD` (.25) of the one it is setting up,
  or, where the two disagree (an S-turn, still turning one way and already wanting the other),
  their sum, so the fins pass from one side to the other without a jump. `swimDrive` bends its
  body `BEND_LEAD` (.85) of the way toward the turn it aims for rather than the path's own
  curve, so it bends as it sets a turn up and straightens as it sets itself straight. A group's
  follower does none of this: it turns with its leader as much as by what it wants itself, so
  what it wants is no guide to its next turn (leading by it bent 13-16% of its turning frames
  against the turn); it bends with its own path, and its head and fins answer the turn as it
  comes.
  The rig takes the path's curvature up through two eases in a row (`CURVE_EASE`, 16/s each,
  about a sixth of a second in all), so the bend never changes speed in a jolt when the motion
  steps at 30 or 20 Hz, or when a sharp turn meets the curvature's limit (1.5). It keeps the
  head's curvature in a ring of 32 samples (`RING_STEP` 1/40 s), each stored as it was at its
  own moment, and reads it back between samples (between now and the newest, for the nearest
  joints). Each joint takes it from as long ago as the bend takes to reach it (`LEAD` .14 s per
  body length of distance at a body length a second, at most .55 s), the body bent joint by
  joint from the root back (`bendAlong`, so a bend that has not reached the tail leaves it
  straight behind it). A steady tightening grows the bend by the same step every frame, at 60
  and at 30 fps. The tail follows on a damped spring (1.2 Hz, damping .5, `whip` 1.5) that keeps
  up with the turn and swings on past where the bend stops: a little deeper into a turn as it
  starts, and once past straight as it ends. A gap of more than .5 s in the steps (off screen,
  covered) starts the ring afresh. On the tiger shark's turn (the turn eased in at 1.6/s for
  3 s, as the motion turns it, with its intent), the head reaches 63% of its turn .30 s before
  the tail does (they were together). The tail flicks 5% past straight once, and 1.1 s after it
  stops wanting to turn, 2% of the bend is left (33% before). On a course change as the motion
  makes one (1.2 rad), the tail follows the head by .37 s at 60 and 30 fps, and .35 s at 20 fps.
  A sea lion's or a seal's head leads by its turn and twice its intent, softly limited to 1.2
  rad/s of lead (`tanh`, never a corner). However hard the turn, no head bends more than about
  5° against the bone behind it (`HEAD_KINK`, a soft limit on the lead, the curve and the stroke
  together): the turn reads as the whole body's curve, never a kink at the neck (it was up to
  20-46° in a tight turn). A hammerhead's scan and a resting animal's look about stay on top.
- **Glides stay alive.** A gliding turtle looks about (`look`, `lookRate`), nods a little, trims
  its rear flippers (`trim`) and feathers its front ones (±.04), all on its slow look clock. That
  clock wraps once a look, so each of these turns a whole number of times a look; anything
  else would jump as it wraps. All of it comes in and goes with a smoothstep of the glide, so
  nothing jolts as a bout starts. Over a 4 s glide its head swings .26-.42 rad and its rear
  flippers .14-.21 (the head was still). Over two minutes at 60 fps no frame moves a rear
  flipper or a front flipper's feathering more than twice as far as nearly all frames do. A
  bout ray (the bull and cownose rays, and the mantas) keeps `GLIDE_TAIL` (35%) of its tail's
  wave at the same effort through a glide (35% of its stroking wave where its wingtips have all
  but stopped; it was 3%), and a ±.02 ripple at its wingtips, on a clock that runs on through
  the glide.
- **Each its own.** The hammerhead scans the water with its head (`scan`, 7° either way at half
  its tail's rate; once a stroke in the baked loop). The reef and oceanic mantas fly in bouts
  (three to five strokes, then a glide of 1.5-3.5 s) and unfurl their cephalic lobes into a
  funnel as they slow below .75 of their cruise, turn, or feed (a pose's `moment`, as the
  feeding circle sets it). The dolphins' and whales' flukes angle deeper into each beat
  (`fluke` .23-.3, `flukeFlex` .13-.2) and the body rocks against them (`rock`), so a beat reads
  from above. The dolphin and the orca rock .032: their fluke tips heave 32-34% more on screen
  (the dolphin 2.0 to 2.7 pt on a phone at level 1, the orca 3.0 to 4.0). The humpback and the
  sperm whale rock .008, as much as their hulls hold (below): the humpback's flukes heave 20%
  more (3.9 to 4.7 pt), the sperm whale's 15% (3.5 to 4.0). The dugong keeps its gentle beat.
- **Pods of individuals.** A group's followers are drawn at .88-.98 of their species' size (the
  leader at 1) and every animal strokes at a tempo of its own (.93-1.07), both decided by its lane
  (`memberLook`), so a pod's members differ and drift in and out of step. A follower's drive (its
  bend in body lengths) and its guaranteed tap target use the size it is drawn at.
- **The close-up's showreel.** `/inspect` plays a 28 s table (`showreel` in `marine-rigs.ts`): a
  cruise, a left turn with its bend, a 1.2 s burst and the coast after it, a glance either way, a
  right turn and a gentle climb as it turns back, the yaw integrated from the turns (within .6
  rad of its resting yaw, mostly on the broadside side) and back where it began as it loops.
  The glance is the head's alone (`SwimDrive.look`): the body and the fins go straight on.
  The reef's own animals go through their states (`REEF_REEL`), the hoverers hover but for the
  burst, the turtles and the sea lion keep their bouts, and under Reduce Motion it holds its
  first beat.
- **Bodies.** The hulls the swimming keeps above the seabed and below the surface
  (`src/lib/marine-bodies.ts`) are checked over these poses too (`npm run verify:marine`: the
  head-led turns, a fish's burst at the top of its own dash, any fish's hardest kick at
  `KICK_MOST`, a manta feeding). The rigs are tuned to stay inside wave 3's hulls, not the
  other way round: a hull row that grows changes the swimming everywhere its animal swims. The
  first cut re-measured three rows (the humpback's crest .49 to .52, the sperm whale's tail and
  crest, the sailfish's span). That moved every cast they were in and cost the busy-surface
  breach sweep (kept splashes at 6 or fewer in 7 of 32 seeds against 5). So the whales rock less
  and a kick tops out at `KICK_MOST`, and the swimming is exactly wave 3's.

Measured with the scratch scripts that drive the rigs as the scene does (before at f01a040,
after on this branch). A rig's step costs about 2.5 µs a drawn animal on a loaded machine (V8,
14 rigs, alternating benches: 10-22% more than wave 3's). An input at rest costs nothing to ease
(`ease` returns its target once within a millionth of it), and the drive is written into an
object reused frame to frame rather than made anew.

On the web build at 390x844 (SwiftShader, governor off, Math.random seeded per round, arms
alternating, against the wave-3 build), Home over ten rounds averaged a 66.7 ms mean frame and a
65.9 ms p50 (64.1 and 62.8 before; the machine's load was 2-4.9). Over the seven quieter rounds
it was 63.2 and 62.2 (62.1 and 61.1). Per frame, SwiftShader's rendering took 54.7 ms against
54.4 and the page 4.9 ms against 4.8, with the same 24-29 draw calls, triangles and 19 programs.
The explorer's p50 was 190.5 ms (184.2) over three rounds.

The close-up and the explorer compared frame for frame on a fake clock (Playwright's, with
Math.random seeded) draw the same scene time, cast and camera in both builds, so the swimming
matches exactly and only the bodies differ: a fish bends into its turn, the turtle glides,
and the sharks turn through the showreel.

Tuning parameters:

- **Swimming speed, turning, spacing and island distance:** `MOVEMENT` in
  `src/lib/marine-motion.ts` (see `docs/marine-navigation.md` for every setting
  and a tuning guide).
- **Stroke frequency and amplitude:** `SWIM_RIGS` in `src/lib/marine-rigs.ts`:
  `frequency` (strokes per second at cruise, scaled by speed via `strokeFrequency`),
  `tailAmplitude`, `envelope`, `wavelength`, `lobes`, `dorsal`, `pectoral`, `roll`,
  `bend`, `headSteady` and `scan` for sharks; `tailAmplitude`, `envelope`, `wavelength`,
  `fluke`, `flukeLag`, `flukeFlex`, `heave`, `rock`, `pectoral` and `bend` for the dolphin;
  `flap`, `waveLag`, `twist`, `glideDihedral`, `cephalic`, `bout`, `glide`,
  `turnAsymmetry`, `climbGain`, `bob` and `pitch` for the manta; `sweep`, `flex`,
  `tipLag`, `analLag`, `clavus` and `rudder` for the sunfish; `flap`, `sweep`,
  `feather`, `elbow`, `bout`, `glide`, `paddle`, `look`, `lookRate` and `trim` for the
  turtle. How every rig answers the pace, a kick, a coast and a turn it is setting up:
  `MAX_BEAT`, `KICK`, `KICK_MOST`, `COAST_HOLD`, `HEAD_LEAD`, `HEAD_KINK`, `FIN_LEAD`, `CURVE_EASE`, `LEAD`,
  `TAIL_SPRING` and `GLIDE_TAIL` in `marine-rigs.ts`, and `BEND_LEAD` and `steerOf` in
  `swim-rig-driver.ts` (see "Swimming with intent"). Anything that makes a body reach farther
  must still pass `npm run verify:marine` against the hulls as they are.
- **Size in the scene:** `SIZE` in `src/components/home/three/animated-marine.tsx` (a group's
  followers a little smaller: `FOLLOWER_SIZE` in `swim-rig-driver.ts`).

Movement personalities: the whale shark cruises slowest with broad, gentle arcs and
barely rolls; the manta glides at slow to medium speed, weaves in wide turns with
deep banks and the largest rises and falls; the tiger shark cruises at medium speed
with confident curves and an occasional lazy roll; the great white is fastest,
holds a line and then turns decisively with a slight bank, with occasional surges
that quicken its tail beat. The ocean sunfish is the slowest: heavy and calm, it
drifts tilted onto its side through deeper water and turns reluctantly. The green
turtle cruises close to shore, calm but agile, alternating stroke bouts and long
glides. The scalloped hammerhead is agile and curious: medium speed, the tightest
turns of the sharks with a moderate bank, mid-water, meandering in smooth arcs. The
bottlenose dolphin is the most playful: medium-fast with short bursts, the most
agile, swimming highest with the most rise and fall, and coming up now and then
until its dorsal fin breaks the surface (see `docs/marine-navigation.md`).

Rebuild: `npm run build:species` (or `-- --only=tiger-shark`), then slim what it wrote with
`node scripts/art/slim-marine.mjs` (or `--only=tiger-shark`): quantized with KHR_mesh_quantization and
about 40% smaller, with no visible change (see `docs/island-performance.md`). The GLB bytes in the
tables here are as built; `assets/models/marine/species-manifest.json` has the shipped sizes. Verify exports:
`npm run verify:marine` (rig bones, procedural deformation, loop continuity,
bounds, budgets; for the reef animals also their jet, fin fold, den rest and breathing
mouth) and `npm run verify:underwater`.

**Eyes.** Every eye has a catch-light: a small, flat white fleck of six triangles on the pupil's dome, toward
the sky and a little forward (`catchLight` in `scripts/art/species/kit.ts`). The kit's `eye` adds it to the
outermost layer (an iris under its pupil, or a lid, passes `glint: false`), and the species with eyes of their
own (`eyeball` in `reef-sharks.ts`, the lemon shark's, the thresher's, the tarpon's and the stingray's, the
cuttlefish's and the octopus's) add it to their pupils. It is painted, as an illustrator paints it, rather
than a specular highlight: there in every view, at no runtime cost, 12 triangles an animal. The clownfish's
eyes sit on the side of its head (`theta` 1.14) with the pupil lying in the iris rather than standing out of
it: set higher and proud, the far eye showed over the top of the head in the close-up. The animals' light,
sheen and rim in the scene are the shaders' (`docs/ocean.md`).

The studio previews in
`docs/art-previews/` for these species are real-time renders of the actual
assets with the app's lighting; the sunfish is shown upright (in the island it
swims tilted onto its side, as sunfish often do, so its disc reads from above).

## Batch v3: reef animals

Three animals with body plans unlike any before, and their own habitats on the reef rather
than the open water (`docs/marine-navigation.md`, "Reef habitats"). Built the same way (one
design file each in `scripts/art/species/`, one skinned, vertex-colored draw call).

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Day octopus | A rounded head with raised pale eyes (dark slit pupils), a pinched neck and a soft, faceted mantle sac rising behind it; eight tapering, slightly flattened arms spreading from a webbed crown; mottled reddish brown with darker blotches and pale spots above, lighter beneath with pale sucker dots. Drawn 1.1 units across its arms | Each arm walks in its own rhythm (its own phase and vigor), reaching forward and pressing down, with a slow curl wave running out to the tip, mirrored left to right; the mantle rides up and down and breathes. Resting, the tips coil and the mantle settles; jetting, the arms stream together behind the mantle as it squeezes and lowers into the line of travel; gliding after it, they loosen and drift; turning, they lag behind the turn. 0.34 strides/s | 1,820 | 114,564 |
| Giant cuttlefish | A broad, flattened oval mantle edged all round by a thin, continuous fin skirt with a pale margin; a short head with large eyes and W-shaped pupils; eight short arms held together in a cone in front; warm tan with dark mottling, cream flecks and a pale belly. Drawn 0.85 units long | No tail: a wave ripples backward along the fin skirt on both sides (fourteen fin bones), gentler and slower while it hovers, the outer side working harder in a turn; the arms sway and the upper pair lifts while it hovers, closing together as it speeds up; the mantle breathes. A jet squeezes the mantle and folds the skirt down; the head and arms lead into turns. 0.95 waves/s | 1,752 | 101,844 |
| Giant moray | A long, muscular, laterally compressed body (heavier than a snake: a broad head with heavy cheeks, a deep jaw, a narrow tail) with a continuous fin along the back and beneath the tail; a gape held slightly open, its lips parting from upper and lower teeth over a dark mouth lining; small eyes high on the snout; dark olive-green and brown with mottling. Drawn 1.65 units long | Swimming, a traveling wave runs down the whole body, growing toward the tail (anguilliform, unlike a shark's stiff front). Resting in its den, the part out of the rock lies in a gentle S, swaying slowly, the head looking about and nodding as the mouth opens and closes with each breath (respiration, not a threat). Turns bend the whole body. 0.85 waves/s | 1,320 | 68,488 |

### Rigs

- **Day octopus:** `Root` at the crown, `Mantle` (scaled as it breathes and squeezes), and
  four bones down each arm (`ArmL1_1`–`ArmR4_4`). Each arm bone bends about its own axes,
  whichever way the arm points (a closed-form rotation in `marine-rigs.ts`), so a reach,
  a press and a curl read the same on every arm. Inputs beyond speed and turn: `rest`,
  `jet` and `ground` (walking on the bottom, or gliding off it).
- **Giant cuttlefish:** `Root`, `Mantle` (scaled), `Head`, seven fin bones a side along
  the skirt (`FinL1–7`, `FinR1–7`, each hinged along the mantle's edge there) and two bones
  for each pair of arms. Inputs: speed (hovering below cruise), turn, climb and `jet`.
- **Giant moray:** `Root`, `Head`, `Jaw` and a chain of eight body bones (`Body1–8`); the
  jaw opens about the corner of the mouth, and the lips are separate vertices so the mouth
  truly opens. Inputs: speed, turn and `rest`.

Tuning: `SWIM_RIGS` in `src/lib/marine-rigs.ts`: for the octopus `frequency`, `phases` and
`vigor` (per arm), `curl`, `curlLag`, `reach`, `press`, `coil`, `settle`, `breath`,
`mantle`, `bob`, `trail`, `squeeze`, `streamline` and `swirl`; for the cuttlefish
`frequency`, `waveLag`, `amplitude`, `hover`, `turnAsymmetry`, `sway`, `raise`, `trail`,
`breath`, `squeeze`, `fold`, `bob` and `pitch`; for the moray `joints`, `frequency`,
`wavelength`, `amplitude`, `headAmplitude`, `envelope`, `bend`, `drape`, `sway`, `look`,
`gape`, `breathRate` and `curve`. Their behavior (walks, jets, hovering, dens) and color
states are `REEF` in `src/lib/reef-life.ts`; their sizes `REEF_SIZE`. On the island, their
colors change with what they do (the octopus darker resting and wary, brighter jetting;
the cuttlefish bolder gliding and darker, high-contrast when startled) through a per-animal
tone in their material, not new vertex colors. Their tap targets are simple shapes
(`TAP_SHAPES` in `tap-target.ts`), never their arms or long bodies.

Previews: `docs/art-previews/day-octopus.png`, `giant-cuttlefish.png` and `giant-moray.png`
(the same studio framing as the others, walking, cruising and swimming).

## Batch v4: six more animals

Six animals chosen to be told apart at a glance by shape, swimming and numbers (the full
behavior is in `docs/marine-navigation.md`). Built the same way, one design file each in
`scripts/art/species/`; the fish reuse the sharks' lofted body (`shark.ts`, whose
`midlineFin` now takes a `chordPoints` count for a long-based fin such as the sail), the ray
the manta's airfoil sheet.

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Great barracuda | A long, slender silver torpedo with a pointed head and a jutting lower jaw lined with fangs; about twenty dark bars across the blue-gray back and black blotches low on the rear flanks; two small dorsal fins set far apart, small low pectorals and a forked tail with pale tips. Drawn 1.6 units long | Stiff and subcarangiform, the stroke in the rear third and the tail. Lurking, it hangs all but still (`hover`: an eighth of its stroke left), only the pectorals sculling; a dash beats hard. 0.82 beats/s | 4,336 | 188,396 |
| Sailfish | A long, slim body behind a spear of a bill; a huge sail of a first dorsal fin, taller than the body is deep, navy with black spots; long thin pelvic streamers; a keeled tail stock and a tall crescent tail; dark metallic blue above, silver below, rows of pale blue spots on the flanks. Drawn 2.2 units long | Near-thunniform: a stiff body, the stroke packed into the tail. The sail is a scaled bone (`Dorsal`): half raised cruising, fully raised in a display, folded flat into its groove for a dash. 0.95 beats/s | 4,836 | 216,852 |
| California sea lion | A sleek brown torpedo on a long, thick neck; a dog-like head with big dark eyes, small ear flaps, a black nose and long pale whiskers; long, broad, near-black fore flippers; short hind flippers trailing together, fanning to their toes. Drawn 1.35 units long | A new `pinniped` rig: bouts of one or two strokes of the fore flippers (raised and forward, then down and back until they press along the flanks), then a glide with them held there; the body heaves a little with each stroke, bends right round in turns, the head leads on its neck and looks about as it glides; the hind flippers trail and follow the curve. 0.8 strokes/s | 3,432 | 139,692 |
| Spotted eagle ray | A diamond of long, pointed, swept-back wings (a convex leading edge, a concave trailing edge), a domed head jutting ahead of them in a flat duck-bill snout, a very long whip of a tail; inky blue-black above with seventy-odd white spots and rings scattered at random, white below. Drawn 1.4 units across | The manta's rig (`manta`), quicker and deeper: steady wingbeats travel out to the tips, the tail trails its own slow wave and swings in turns. 0.5 beats/s | 3,612 | 177,780 |
| Golden jellyfish | A deep, rounded, translucent bell (per-vertex alpha, see below), golden amber richest over the crown, paler toward the scalloped margin; under it a stout column dividing into eight thick, frilly, three-winged oral arms, each ending in a short pale club. Drawn 0.48 units across | A new `jelly` rig: each pulse squeezes the bell quickly (`Rim` scaled most, `Bell` half as much) and relaxes it slowly, the arms swinging in and out behind it with a lag growing down each arm; the bell tilts into its drift and into turns and turns slowly about its axis. 0.9 pulses/s | 2,400 | 118,376 |
| Ocellaris clownfish | A small, deep, oval body with a blunt snout and big eyes; bright orange with three white bands edged in black (a head bar bowing back behind the eye, a middle bar bulging forward, a narrow tail bar); a notched dorsal fin, rounded anal fin and tail, and paddle pectorals, every fin rimmed in black. Drawn 0.46 units long | The sharks' rig with a new pectoral `row`: hovering, it rows with its pectorals, one after the other (sweeping back broadside and returning feathered), the tail all but still; darting, the whole deep body wags. 2.1 beats/s | 3,900 | 165,024 |

### Rigs and building blocks

- **Pectoral rowing** (`pectoral.row` on a shark rig): a fore-and-aft sweep with a feathering
  twist, the right fin half a stroke behind the left, stronger as a hovering fish's tail rests.
- **Hover** (`hover`): the share of the stroke a fish keeps at its slowest, so a lurking
  barracuda barely flickers while its pectorals scull harder.
- **Sail** (`sail: { folded, cruise }`): the `Dorsal` bone's height scales between folded (7%)
  and fully raised; `SwimDrive.sail` sets it, folding quickly (rate 3.5) and rising slowly (1.8).
- **Pinniped** (`PINNIPED_BONES`): the sharks' spine chain (`Head` at the neck's base), the fore
  flippers in two parts (`ForeL1` the arm, `ForeL2` the hand) and `HindL/R`. Its bouts of strokes
  and glides share the turtle's stepping (`stepBouts`). Inputs: speed, turn, curvature, climb.
- **Jelly** (`JELLY_BONES`): `Root`, the scaled `Bell` and `Rim`, and two bones down each of the
  eight arms (`Arm1A`, `Arm1B`, …; their directions `jellyArmAngle`). Its slow turn rides the
  rig's own slow phase (`spin`), never baked into the swim clip.
- **Translucency.** `MeshBuilder` takes an optional alpha per vertex (an `RGBA` color); any
  translucent vertex makes the GLB's colors RGBA and its material blended (`alphaMode: BLEND`),
  and three.js reads the alpha from the vertex colors. The jellyfish's triangles are ordered so
  that, drawn in index order through the translucent bell, the arms show, then its inside, then
  its outside.

Tuning: `SWIM_RIGS` in `src/lib/marine-rigs.ts` (for the pinniped `frequency`, `flap`, `sweep`,
`feather`, `wrist`, `glideSweep`, `glideDroop`, `bout`, `glide`, `pitch`, `bob`, `wave`, `bend`,
`head`, `lead`, `look`, `lookRate`, `rudder`, `splay`; for the jelly `frequency`, `squeeze`,
`stretch`, `contract`, `sway`, `lag`, `trail`, `tilt`, `spin`, `bob`). The clownfish's anemone is
not a glTF asset: `src/components/home/three/reef-anemone.tsx` builds it at runtime (a magenta
column under a crown of seventy round, finger-like tentacles, sand-colored with lime tips: about
2,000 triangles, 1,160 in lite), and sways the tentacles on the CPU.

Previews: `docs/art-previews/great-barracuda.png`, `sailfish.png`, `california-sea-lion.png`,
`spotted-eagle-ray.png`, `golden-jellyfish.png` and `clownfish.png` (the same studio framing), and
`island-batch-v4.png`: the six around a level 3 island as the app's camera sees them, eight
seconds apart (left: the eagle-ray squadron, the barracuda, the sailfish cruising, the jellyfish
swarm and the clownfish's anemone; right: the sailfish rolled into its display, the sea lions).

## Batch v5: the Open Ocean

The first animals of the archipelago's Open Ocean (`docs/archipelago.md`), chosen for the
deep blue around the islands. Built the same way, one design file each in
`scripts/art/species/`. The whales and the whitetip use the sharks' lofted body (`shark.ts`),
and the oceanic manta uses the reef manta's sheet: `reef-manta.ts` now exports `buildManta(look)`, a
`MantaLook` giving the markings, mouth and belly spots. The reef manta's model rebuilds byte for
byte. All are within the 5,000-triangle, 220 KB budget (`npm run verify:marine`).

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Humpback whale | A long, stout body with a broad, flat head; rows of knobs (tubercles) along the rostrum, a cluster on the chin; a long mouth line arching up and down to its corner; throat pleats from the chin to the navel; flippers a third of the body long, white, their leading edges scalloped with knobs; a small dorsal fin on a hump; broad flukes with a serrated trailing edge, white beneath with a black margin and blotches. Black above, pale below. Drawn 3.3 units long | The dolphin's `cetacean` rig, slow and deep: the flukes heave from far back, the long flippers stroke and bank in turns; it strokes in bouts of four beats, then glides about three with the stroke all but stilled (`glide`), its turns stiff (a small sideways bend). 0.3 beats/s | 4,850 | 195,272 |
| Sperm whale | An enormous, box-like head a third of the body long, squared off in front, the single blowhole at its front left; a narrow, white-lipped lower jaw set far back underneath; small eyes and short paddle flippers behind the mouth's corners; wrinkled, prune-like skin behind the head; a low hump and a row of knuckles to the tail; broad triangular flukes. Dark slate with a brownish cast, pale squid-sucker scars on the head. Drawn 3.1 units long | `cetacean`, slower still and from farther back, its head steady; five beats, then a glide of about three (`glide`). 0.26 beats/s | 4,800 | 186,672 |
| Oceanic whitetip shark | A stocky body behind a short, bluntly rounded snout; a very tall first dorsal fin with a broadly rounded top; enormous, long, broad pectoral fins with rounded tips; a heterocercal tail. Bronze-gray above, white below, every big fin tipped with mottled white. Drawn 2.3 units long | The great white's `shark` rig, slower, its pectorals held out and turning more. 0.46 beats/s | 3,768 | 152,812 |
| Leatherback turtle | A long, tapering, leathery carapace with seven ridges running its length to a point over the tail, dark and finely speckled white; a pale, mottled plastron; a small head with a notched upper jaw and the pink spot on its crown; enormous clawless front flippers, half the body long, their roots and shoulders under the shell's edge; small rear flippers webbed to the tail. Drawn 1.5 units long | The green turtle's `turtle` rig, deeper and slower: an ocean traveller that strokes almost without pause, in bouts of four to seven strokes with short glides, its head held still. 0.34 strokes/s | 2,680 | 130,644 |
| Oceanic manta ray | The reef manta's sheet, larger. On a jet-black back, bright white shoulder patches shaped like right triangles: their front edges run straight across behind the head and their inner edges along the spine, leaving a black "T", and they shade to gray toward the rear. Below: a black mouth and dark-gray chin, broad charcoal margins along the back and tips of the wings, dark spots low on the belly behind the gills. Drawn 2.6 units across | The reef manta's `manta` rig, slower. 0.25 beats/s | 3,608 | 157,280 |

The oceanic manta's shoulder patches are laid on the back as their own thin skin (like the
mouth and gill decals), following the sheet and its wing bones: painted into the sheet's vertex
colours, a straight diagonal edge falls between its vertices and turns into a staircase.

Previews: `docs/art-previews/humpback-whale.png`, `sperm-whale.png`, `oceanic-whitetip.png`,
`leatherback-turtle.png` and `oceanic-manta.png` (the same studio framing), and
`island-open-ocean.png`: the five around a level 4 island as the app's camera sees them, 22
seconds apart (left: the oceanic manta, the whitetip and the sperm whale; right: the humpback,
the sperm whale and the leatherback).

## Batch v6: the Kelp Forest

The first animals of the Kelp Forest's island (`docs/kelp-forest.md`). Built the same way, one
design file each in `scripts/art/species/`, all on the sharks' lofted body (`shark.ts`). The seal
and the otter use the sea lion's `pinniped` rig with a new `stroke`: `'hind'` (a true seal's lateral
sweeps of its rear body and hind flippers, fore flippers pressed to its flanks) and `'otter'`
(dorsoventral undulation and paddling hind feet, and a resting curl for floating on its back).
All are within the 5,000-triangle, 220 KB budget (`npm run verify:marine`).

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Harbor seal | A plump, spindle-shaped body; a big round head on a short neck, with a steep forehead over a short, blunt, dog-like muzzle, a V of nostrils on top, big dark eyes and beaded whiskers, and no ear flaps; short, stubby fore flippers with dark claws tucked in under the chest along the belly; broad, fan-shaped hind flippers held close together behind the hips in a shallow V. Silvery gray, darker along the back, dappled with dark spots of every size, a few ringed pale, sparser and paler toward the belly | `pinniped`, `stroke: 'hind'`: the rear body and hind flippers sweep from side to side, the flippers beating alternately; short bouts and long glides. 0.9 strokes/s | 4,162 | 188,992 |
| Sea otter | A long, supple body in dense, dark chocolate fur frosted with paler guard hairs; a broad, round, pale cream-gray head with a short, blunt muzzle, dark nose, long pale whiskers and small rounded ears; short forelegs with mitten paws; a short, flat, broad tail with a rounded end; big webbed hind feet | `pinniped`, `stroke: 'otter'`: the body waves up and down and the hind feet paddle in quick bouts. At rest (`pose.rest`) it curls belly-up: head and feet raised, paws on its chest, the stroke stilled (the motion rolls it onto its back). 1.15 strokes/s | 3,262 | 133,620 |
| Garibaldi | A deep, oval, compressed body (its depth nearly half its length) with a steep, rounded forehead and small mouth; one long dorsal fin, low in front and rising to a rounded soft rear; a rounded anal fin; a broad tail with rounded lobes and a shallow fork; paddle pectorals. Brilliant orange all over, fins included, a touch deeper on the back; large eyes ringed in orange, set on the side of the head | The sharks' `shark` rig as a hovering fish: rows with its pectorals, the body nearly still, darting with quick tail beats. 1.6 beats/s | 3,328 | 133,904 |
| Leafy seadragon | An S-shaped body in bony rings: a small, horse-like head bowed a little on an arched neck, a long tubular snout, a deep, pot-bellied trunk, and a long, thin, finless tail curling down; rounded, frond-like lobes on short spines from the head, back, belly and tail, largest over the back and belly; tiny see-through dorsal and pectoral fins. Yellow-ochre and olive with thin pale bands, rosy on the head, the leaves yellow-green | `shark`, almost stiff: the tiny fins flutter and the body barely bends. 1.4 beats/s | 3,768 | 153,380 |
| Orca | A robust body with a blunt, rounded head, the melon swelling over a short, broad snout, and no beak; a tall, triangular dorsal fin standing straight up; big, broad paddle flippers; a thick tail stock and broad flukes. Glossy black, with crisp white markings (a long oval patch above and behind each eye, sloping up toward its rear; the chin and throat; a band down the belly sweeping high up into a lobe on each flank behind the dorsal fin; the flukes' undersides) and a pale gray saddle behind the dorsal fin | The dolphin's `cetacean` rig, stronger and slower: powerful beats of the broad flukes, the dorsal fin steady; seven beats, then a short, shallower glide (`glide`). 0.48 beats/s | 4,314 | 165,928 |

The orca's white is crisp along every curve: the body's columns meet in a seam that follows the white's
edge (`ORCA.boundary` is the edge itself, its gap 0.025 radians), so the chin, belly band and flank lobe
change colour exactly there, and the eye patches are smooth oval decals laid on the skin. Painted into
the vertex colours with a soft boundary, the white stepped between vertices like a staircase, and an
early, pointed snout read as a dolphin's beak. The seal's spots are small decals thrown at random over its back and flanks (none crowding another), since
noise painted into the vertex colours fell between the vertices and blurred away.

Previews: `docs/art-previews/harbor-seal.png`, `sea-otter.png`, `garibaldi.png`,
`leafy-seadragon.png` and `orca.png` (the same studio framing), and `island-kelp-forest.png`: the
five at a level 3 Kelp Forest island as the app's camera sees them, 22 seconds apart.

## Batch v7: the Volcanic Pinnacle

The first animals of the Volcanic Pinnacle's island (`docs/volcanic-pinnacle.md`), all on the sharks'
lofted body (`shark.ts`) and `shark` rig. The four fish and sharks were drafted in parallel, each
from the field marks, a reference and an existing design as a template, then reviewed in studio
sheets and in the scene and refined; the iguana's legs are tubes along smooth paths (`tube()` in its
design file), its crest a row of conical spines. All are within the 5,000-triangle, 220 KB budget
(`npm run verify:marine`).

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Marine iguana | A short, blunt, box-like head with heavy jowls, crusted with pale salt and knobbly scales, small eyes in scaly lids; a thick neck and stout body; a long tail flattened side to side, more than half its length; a crest of spines from the nape (tallest there, pale-tipped) down the back and tail; short legs folded back along the flanks, long clawed toes trailing. Sooty black, mottled rust red and dull green on the flanks | `shark` as a lizard: the tail sweeps in waves that grow toward the tip, whose last third whips on `TailUpper` (`lobes` with a 0° angle flex it sideways, lagging the stroke); the head held steady (`headSteady`), the forelegs on the pectoral bones. 0.8 strokes/s | 4,400 | 180,152 |
| Galápagos shark | A classic requiem shark: streamlined, a broadly rounded snout, round eyes; a tall, slightly falcate first dorsal over the pectorals' free rear tips and a low interdorsal ridge; long, sickle-shaped pectorals; a heterocercal tail with a subterminal notch. Bronze-gray above, white below, a faint pale band on the flank; fin tips and rear margins dusky | Steady, confident tail beats, the front stiff. 0.55 beats/s | 4,196 | 167,356 |
| Pelagic thresher | A slim torpedo deepest over the pectorals (the body ends about halfway along it), a short conical snout and large round eyes set flush, a blue-gray iris round the pupil; long pectorals swept back, tapering to broad rounded tips; a slightly falcate first dorsal nearer the pectorals than the pelvics; big pelvic fins; the tail half its length: a scythe of an upper lobe, broad where it leaves the body, then a long, narrowing blade curving up to a notch and a small terminal lobe, above a short, falcate lower lobe. Metallic deep blue with a violet cast, a silvery sheen low on the flanks, a crisp white belly under the pectoral bases | A slim body carries a wave back into the long tail (1.4 body lengths), and the scythe of the upper lobe trails each stroke like a whip on `TailUpper` (0.14 rad, well behind the stroke), weighted in a ramp along it so it bends rather than hinges. 0.5 beats/s | 4,780 | 187,040 |
| Giant trevally | A deep, compressed jack with a steep, blunt forehead, a large eye set low and forward and a sloping mouth; a low spiny first dorsal; the second dorsal and anal fins each a tall sickle lobe on a long low base; long sickle pectorals; a very narrow tail stock keeled with a row of darker scutes; a deeply forked tail. Silver, dark slate above, finely speckled, the fins dusky, the tail darkest | A stiff body, quick strong beats in the tail stock and forked tail. 1.1 beats/s | 4,144 | 182,668 |
| King angelfish | A deep disc of a body, very compressed, with a steep forehead, a short snout, a small mouth and a spine at the corner of the gill cover; dorsal and anal fins sweeping back into long pointed streamers level with the tail tip; a rounded-square tail; long white pelvic fins. Slate navy with fine pale dots, one crisp white bar behind the head, the dorsal and anal fins edged in bright turquoise, a yellow-orange tail | `shark` as a hovering fish: rows with its pectorals, its dorsal swaying. 1.5 beats/s | 4,388 | 191,292 |

The angelfish's dorsal and anal fins are free outlines (`sailFin`, `leafFin` in its design file),
since a midline fin can't sweep back into streamers; its white bar is a decal ribbon, so its edges
are crisp. The thresher's whole caudal fin is one blade of its own, sliced by vertical chords (its
outline drops to the lower lobe's tip, back up to the fork and along the blade to its notch), and
its eyes are finer domes than the kit's, so they stay round up close. Its first draft, a narrow
strap of a tail that snaked like a whip behind straight, airplane-like pectorals, was redrawn
from the species' proportions.

Previews: `docs/art-previews/marine-iguana.png`, `galapagos-shark.png`, `thresher-shark.png`,
`giant-trevally.png` and `king-angelfish.png` (the same studio framing), and
`island-volcanic-pinnacle.png`: the island's animals at a level 4 island as the app's camera sees them.

The island's tuna school is not a glTF asset: each tuna is a low-poly mesh built at runtime
(`src/components/home/three/tuna-geometry.ts`, 167 triangles, or 83 in lite quality). It has a
spindle body, pointed snout, forked crescent tail, sickle fins and yellow finlets, metallic blue
above and silver below, and it swims in the vertex shader. `docs/art-previews/tuna.png` shows it
with the app's lighting; `docs/tuna-school.md` describes the school.

## Batch v8: the Mangroves & Seagrass

The first animals of the Mangroves & Seagrass island (`docs/mangroves.md`). Each was drafted in its
own design file over many rounds of studio renders (side, top, front, below, head close-ups and swim
strips), then reviewed against the species' real proportions and corrected. The sharks, the sawfish
and the tarpon are on the sharks' lofted body (`shark.ts`) and `shark` rig, the dugong on the
`cetacean` rig with its vertical fluke beat, and the stingray on the `manta` rig. All are within the
5,000-triangle, 220 KB budget (`npm run verify:marine`).

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Dugong | A plump spindle of a body with a narrower head; the muzzle bent sharply down into a broad, bristled disc whose lower lip hangs below the chin, crescent nostrils on top at the very front; small eyes well back; short, rounded paddle flippers far forward; broad, whale-like flukes swept to points with a notched, concave trailing edge; no dorsal fin. Warm slate grey-brown, paler and pinker below, softly mottled, with pale rake scars | `cetacean`: slow, deep beats of the flukes, the heavy body barely flexing, the flippers steering. 0.42 beats/s | 4,762 | 202,936 |
| Largetooth sawfish | A ray built like a shark: a long, flat saw (about a fifth of its length) set with evenly spaced peg teeth along both edges, rigid on the head bone; a flat, triangular head with small eyes and spiracles on top, the mouth and five gill slits underneath; broad, angular pectorals running on from the head; two tall dorsals of nearly equal size, the first rising in front of the pelvics; a shark-like tail with a distinct lower lobe. Olive grey-brown above, cream below, ivory teeth | `shark`: slow, sinuous sweeps of the tail, the head and saw held steady (`headSteady`). 0.42 beats/s | 4,444 | 185,720 |
| Lemon shark | A stocky requiem shark with a short, broad, flattened snout; two dorsal fins of nearly equal size, the second almost as tall as the first; broad, slightly falcate pectorals. Muted khaki yellow above, paler yellowish flanks, cream below, the fins a little darker | `shark`: easy, steady beats. 0.5 beats/s | 4,772 | 189,436 |
| Southern stingray | A rhomboid disc a little wider than long, with angular outer corners and a slightly pointed snout, domed over the body and thin at the margins; raised eyes close together with the spiracles behind them, a row of small tubercles down the back; the mouth, nostrils and gill slits on the white underside; small rounded pelvic lobes; a whip of a tail longer than the disc with a serrated spine near its root and low folds above and below. Muddy olive-brown, softly mottled | `manta` as a stingray: a gentle ripple running back across the disc's edges (a long `waveLag` and small `flap`), the tail trailing. 0.7 ripples/s | 4,220 | 177,512 |
| Tarpon | A deep, compressed, straight-backed body with a narrow tail stock; a large head with a jutting lower jaw at the level of the eye's lower edge, the long gape sloping down and back below the huge gold eye; a bony plate along the throat; enormous round-edged scales in staggered rows; a single dorsal whose last ray trails back in a long filament, a falcate anal fin, a deeply forked tail. Dark blue-green back, bright silver flanks, white belly | `shark`: strong, quick beats in the tail stock and forked tail, the filament fluttering on the dorsal bone. 0.8 beats/s | 4,080 | 211,844 |

Review notes. The lemon shark's first draft was too bright a yellow and too round in the head: it is
a muted khaki now, flatter-headed and slimmer. The sawfish's trunk was flattened a little and made
greyer, so it doesn't read as the lemon shark's colour. The stingray's first swim flapped like an
eagle ray's: its beat is softer and its wave slower across the disc, so its edges ripple. The dugong's
flukes were widened (about 29% of its length) and its skin folds made fainter. The tarpon's first
draft had its jaw low and its mouth curving up to the eye, a fish's smile: its lower jaw now sits high
and its gape slopes down and back, as a tarpon's does. The manatee swims as the dugong for now, with
the dugong's pointed flukes rather than its own rounded paddle of a tail.

Previews: `docs/art-previews/dugong.png`, `sawfish.png`, `lemon-shark.png`,
`southern-stingray.png` and `tarpon.png` (the same studio framing), and `island-mangroves.png`:
the island's animals at a level 4 island as the app's camera sees them.

## Batch v9: the Coral Reef and the Shipwreck

Six animals for Home's own island (`docs/coral-reef.md`), which until now swam as family models (or,
like the hawksbill, not at all), and five for the Shipwreck (`docs/shipwreck.md`). As before, each
was drafted in its own design file over many rounds of studio renders, then reviewed against the
species' real proportions and corrected. The sharks and fish are on the sharks' lofted body
(`shark.ts`) and `shark` rig, the three reef sharks sharing a crisp-edged fin lofter, eye and
nostril decals (`reef-sharks.ts`); the turtles share a scute-by-scute shell, head and flippers
(`hard-shell.ts`) on the `turtle` rig. All are within the 5,000-triangle, 220 KB budget
(`npm run verify:marine`).

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Grey reef shark | A sturdy requiem shark with a broadly rounded snout and big round eyes; a plain first dorsal over the pectorals' free tips; a broad, crisp black margin along the whole back edge of the tail; dusky tips under the pectorals and on the pelvics, second dorsal and anal fin. Cool slate grey, white below | `shark`: quick, easy beats. 0.6 beats/s | 3,924 | 160,144 |
| Blacktip reef shark | Smaller and slimmer, with a short, blunt snout; every fin tipped ink black, the first dorsal's black tip set off by a pale band, the tail's back edge black; a pale wedge along the flank above the pelvics. Sandy grey-brown, white below | `shark`: quicker, shallower beats with a little more roll. 0.8 beats/s | 3,924 | 159,968 |
| Whitetip reef shark | Slender and lithe, with a short, very blunt, flat snout, tubular flaps at the nostrils and a ridge over each eye; the first dorsal set well back, the second dorsal and anal fin nearly as big; bright white tips on the first dorsal and both tail lobes; a few dark spots. Warm brownish grey | `shark`: slow and sinuous, the head steady, still as it rests (`hover`). 0.7 beats/s | 3,768 | 157,408 |
| Hawksbill turtle | A narrow head drawn out into a sharp, hooked beak, two pairs of plates between the eyes; an oval shell of thick, overlapping scutes, its back edge serrated; amber and honey tortoiseshell streaked dark brown and black and flared with gold; dark, cream-edged scales on the head and long fore flippers, two claws on each | `turtle`: quicker strokes and shorter glides than the green turtle's. 0.47 strokes/s | 2,706 | 138,856 |
| Napoleon wrasse | A deep, compressed body under a bulging hump of a forehead; thick, fleshy lips the colour of its face; a long dorsal and anal fin darker at the base, a rounded tail; teal-green, a dark bar on every scale, wavy blue-green and yellow-green lines over the head, two dark lines back from each eye | `shark`: rows on its broad pectorals, the tail slow, hanging still at low effort. 0.6 beats/s | 4,324 | 203,308 |
| Bumphead parrotfish | A deep body behind a near-vertical, bulbous forehead; pale, knobbly fused tooth plates for a beak; big scales; dark green, the bump and face paler, flushing pink at the front | `shark`: rows on its pectorals, slow tail beats. 0.7 beats/s | 4,246 | 194,148 |
| Sand tiger shark | Bulky and a little humpbacked, with a conical, pointed snout and small eyes; ragged, needle-like teeth jutting from both jaws even with the mouth closed; two big dorsals of nearly the same size set far back, a large anal fin; a long upper tail lobe and a short lower one; bronze, with reddish-brown spots on its rear half | `shark`: slow sweeps, almost motionless at low effort (`hover`). 0.38 beats/s | 4,346 | 184,956 |
| Loggerhead turtle | A huge, broad, blocky head with massive jaws (a third of the shell's width, a little exaggerated to read from above); a reddish-brown, heart-shaped shell of five pairs of costal scutes, with a few pale barnacles; reddish-brown head and flippers edged in cream, yellowing below; short, thick fore flippers | `turtle`: slower, heavier strokes and longer glides. 0.37 strokes/s | 2,714 | 126,944 |
| Goliath grouper | Massive and thick, with a broad, flat-topped head, a wide mouth with a jutting lower jaw and small eyes; a low spiny dorsal, rounded soft fins and tail; olive-brown with faint darker bars and small dark spots over the head and fins | `shark`: slow, heavy beats, barely moving at low effort. 0.45 beats/s | 4,464 | 205,804 |
| Lionfish | Banded all over in maroon and cream, broad and thin bars; thirteen long, separate, banded pectoral rays a side spread into feathery fans over a rosy web; thirteen banded dorsal spines like a mane; tentacles over the eyes and tabs by the mouth; spotted soft fins | `shark`: hovers, the fans breathing slowly and the mane swaying. 0.5 beats/s | 3,421 | 202,248 |
| Batfish | The longfin batfish: a deep, compressed, silvery disc of a body with tall dorsal and anal fins swept back into a great diamond; a dark band through the eye and another behind the head; long yellow pelvic fins; a dark smudge at the front of the belly. Listed a few degrees so it shows from above | `shark`: gentle beats, gliding. 0.75 beats/s | 4,288 | 167,640 |

Review notes. The reef sharks first read alike from above: the grey reef is a cooler slate grey
now and the whitetip a warmer brown-grey. Their pelvic fins closed to a long needle that read as a
stray stick and are blunt now. The Napoleon wrasse's first lips were an orange duck's bill; they are
the colour of its face now, set back as a fleshy rim, and its body and fins are deeper. The
hawksbill's fore flippers were lengthened (a quarter) and its shell toned from orange to amber. The
batfish is drawn after the longfin batfish; the circular batfish in the catalog swims as it. Other
fellow species borrow these too: the potato cod, the giant grouper and the giant sea bass swim as the
goliath grouper, and the olive ridley turtle as the loggerhead.

Previews: `docs/art-previews/island-coral-reef.png` and `island-shipwreck.png`, each island's
animals as the app's camera sees them.

## Batch v10: bull shark, bull ray and cownose ray

Three animals that swam as a relative's model (the bull shark as the generic shark, the two rays as the
spotted eagle ray) now have their own. The bull shark is on the reef sharks' lofted body and crisp fin
lofter (`bull-shark.ts`, `shark.ts`, `reef-sharks.ts`); the two rays share a new lofter
(`eagle-rays.ts`: the spotted eagle ray's airfoil-sheet disc and head loft, with the planform, head,
snout notch, colours and markings given by a design) and each is a short design file (`bull-ray.ts`,
`cownose-ray.ts`). The spotted eagle ray's own file is untouched. After the fidelity pass (below) all
three have a per-species budget of 8,000 triangles and 340 KB in `scripts/verify-marine.mjs`
(`BUDGETS`); every other model keeps 5,000 / 220 KB.

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Bull shark | Very stout and humpbacked, with a very short, broad, blunt snout and small round eyes; a big, tall, triangular first dorsal over the pectorals' free tips, a low ridge to a small second dorsal; broad, triangular pectorals; warm grey above with a faint pale flank band, white below; dusky tips on the pectoral undersides, second dorsal, anal fin and lower tail lobe | `shark`: slow, powerful beats, the heavy body hardly bending. 0.42 beats/s | 5,840 | 135,876 (228,492 as built) |
| Bull ray | A broad, flattened-diamond disc with a nearly straight leading edge, sharp, swept tips and a concave rear edge; a short, blunt, duck-billed head with a bulging brow, set apart from the wings; olive-brown, paler along the midline, crossed by faint pale bars from the midline out over the wings; white below with dusky margins; a very long whip tail, tiny dorsal fin and a pale spine | `manta`: slow, deep wingbeats (0.36/s) with a lazy glide, always alone or with one other | 4,152 | 107,276 (181,412) |
| Cownose ray | A kite-shaped disc of long, pointed, swept-back wings with a concave rear edge; a broad, flat, projecting head whose snout is notched into two lobes (the cow nose), eyes out on its sides; plain golden brown above, no markings, white below; long thin tail, small dorsal fin, spine | `manta`: quick, whippy wingbeats of the pointed wings (0.68/s), flown as a school of three or four in loose formation | 3,940 | 98,812 (166,144) |

Review notes. The first renders of the rays had the same fan-shaped disc: the bull ray's was lengthened
and rounded (the tips only a little behind the middle of the disc) and the cownose's wings given
pointed, strongly swept tips, so they read apart from each other and from the spotted eagle ray, whose
wings are long and narrow, from above. Colour does the rest at island scale: the spotted eagle ray is
blue-black with white spots, the bull ray olive with pale bars, the cownose ray golden brown. The
bars were first bright white and are now faint and bluish, as in the photographs. The bull shark's
first dorsal was a thin spike and was widened into the broad triangle the species has. The hull
table (`marine-bodies.ts`) rows for the three were measured over the swimming stroke. Fellow species:
the bat ray still flies as the spotted eagle ray. `verify:marine` also failed before these animals on
five older hull rows (reef fish, California sea lion, golden jellyfish, harbor seal, leafy seadragon:
each a few hundredths short of what its clip reaches); those rows were widened to the measured reach.

Fidelity pass (side-by-side sheets of render against CC photographs, read in the studio: the sheets are in the
working notes, `sheet-bull-ray-1` to `-3`, `sheet-cownose-1`, `sheet-bull-shark-1` and `-2`).
- Bull shark: stouter through the shoulders and belly (girth profiles scaled by up to 7% above and 10%
  below), warmer tan-grey back (sampled from three photographs), larger and broader pectorals, a wider
  gape curling up toward the eyes with real teeth (15 broad upper and 14 narrow lower little pyramids),
  slightly larger eyes with a lid ring; 5,840 triangles (smoother rings and more columns).
- Bull ray: a flattened diamond about 1.9 times as wide as long (the first pass read as a dome, then as a
  lens, from above): a nearly straight, slightly bowed leading edge running back to sharp, swept tips just
  behind the middle of the disc, a concave rear edge, a wider, flatter, flaring head lobe with larger eye
  domes, seven curved pale bars that follow the wing, a bulging brow and spatulate bill, a layered eye
  (lid, iris, pupil), dark spiracle slits behind the eyes, a mouth and nostril slits under the head, and a
  taller, swept, pale tail spine with a second blade behind it.
- Cownose ray: a true kite (long falcate tips, strongly concave rear edge), a notch about twice as deep
  and wide, the same eye, spiracle, mouth and spine details, plain golden back kept.
- Swimming: `MantaRig` gained optional `bout` and `glide` (as the turtles'). The bull ray flies 3 to 4
  slow deep strokes, then glides 3 to 6 s; the cownose ray 4 to 8 quick strokes, then 1.2 to 2.6 s. The wave
  still travels outward (segment amplitudes 0.10 to 0.24 and 0.10 to 0.28 rad, lagging by 0.34 and 0.30
  rad per segment); other rays are unchanged.
- Hull rows for the three were widened to their measured reach (bull shark crest .62 and width .72, bull ray
  crest .27 and width .63, cownose ray crest .26 and width .58).

Previews: `docs/art-previews/bull-shark.png`, `bull-ray.png` and `cownose-ray.png` (studio renders of the
actual assets with the app's lighting: top, side, front, three-quarter, underside and head close-up) and
`island-batch-v10-bull.png` (the spotted eagle ray, bull ray, three cownose rays and the bull shark as
the island's camera sees them).

References used for proportions and pattern placement:
- [Florida Museum: whale shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/whale-shark/)
- [Florida Museum: tiger shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/tiger-shark/)
- [Florida Museum: white shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/white-shark/)
- [Manta Trust: reef manta ray](https://www.mantatrust.org/mobula-alfredi)
- [NOAA Fisheries: ocean sunfish](https://www.fisheries.noaa.gov/species/ocean-sunfish)
- [NOAA Fisheries: green turtle](https://www.fisheries.noaa.gov/species/green-turtle)
- [Florida Museum: scalloped hammerhead](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/sphyrna-lewini/)
- [NOAA Fisheries: common bottlenose dolphin](https://www.fisheries.noaa.gov/species/common-bottlenose-dolphin)
- [NOAA Fisheries: Atlantic bluefin tuna](https://www.fisheries.noaa.gov/species/atlantic-bluefin-tuna)
- [WoRMS: Octopus cyanea](https://www.marinespecies.org/aphia.php?p=taxlist&tName=Octopus%20cyanea)
- [WoRMS: Sepia apama](https://www.marinespecies.org/aphia.php?p=taxlist&tName=Sepia%20apama)
- [WoRMS: Gymnothorax javanicus](https://www.marinespecies.org/aphia.php?p=taxlist&tName=Gymnothorax%20javanicus)
- [Florida Museum: great barracuda](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/sphyraena-barracuda/)
- [NOAA Fisheries: Atlantic sailfish](https://www.fisheries.noaa.gov/species/atlantic-sailfish)
- [NOAA Fisheries: California sea lion](https://www.fisheries.noaa.gov/species/california-sea-lion)
- [Florida Museum: spotted eagle ray](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/aetobatus-narinari/)
- [WoRMS: Mastigias papua](https://www.marinespecies.org/aphia.php?p=taxdetails&id=135288)
- [WoRMS: Amphiprion ocellaris](https://www.marinespecies.org/aphia.php?p=taxdetails&id=278398)
- [NOAA Fisheries: humpback whale](https://www.fisheries.noaa.gov/species/humpback-whale)
- [NOAA Fisheries: sperm whale](https://www.fisheries.noaa.gov/species/sperm-whale)
- [NOAA Fisheries: oceanic whitetip shark](https://www.fisheries.noaa.gov/species/oceanic-whitetip-shark)
- [NOAA Fisheries: leatherback turtle](https://www.fisheries.noaa.gov/species/leatherback-turtle)
- [NOAA Fisheries: giant manta ray](https://www.fisheries.noaa.gov/species/giant-manta-ray)
- [NOAA Fisheries: harbor seal](https://www.fisheries.noaa.gov/species/harbor-seal)
- [U.S. Fish & Wildlife Service: southern sea otter](https://www.fws.gov/species/southern-sea-otter-enhydra-lutris-nereis)
- [WoRMS: Hypsypops rubicundus](https://www.marinespecies.org/aphia.php?p=taxlist&tName=Hypsypops%20rubicundus)
- [WoRMS: Phycodurus eques](https://www.marinespecies.org/aphia.php?p=taxlist&tName=Phycodurus%20eques)
- [NOAA Fisheries: killer whale](https://www.fisheries.noaa.gov/species/killer-whale)
- [Galápagos Conservancy: marine iguana](https://www.galapagos.org/about_galapagos/about-galapagos/biodiversity/reptiles/)
- [IUCN Red List: dugong](https://www.iucnredlist.org/species/6909/160756767)
- [Florida Museum: largetooth sawfish](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/pristis-pristis/)
- [Florida Museum: lemon shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/negaprion-brevirostris/)
- [Florida Museum: southern stingray](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/hypanus-americanus/)
- [Florida Museum: tarpon](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/megalops-atlanticus/)
- [Florida Museum: Galápagos shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/carcharhinus-galapagensis/)
- [IUCN Red List: pelagic thresher](https://www.iucnredlist.org/species/161597/68607857)
- [FishBase: Caranx ignobilis](https://www.fishbase.se/summary/Caranx-ignobilis.html)
- [FishBase: Holacanthus passer](https://www.fishbase.se/summary/Holacanthus-passer.html)

These simplified drafts still need human comparison against multiple views,
especially fin contours, mouth detail and individual marking variation, and the
swimming should be watched on physical hardware before release.
- [FishBase: grey reef shark](https://www.fishbase.se/summary/Carcharhinus-amblyrhynchos.html)
- [FishBase: blacktip reef shark](https://www.fishbase.se/summary/Carcharhinus-melanopterus.html)
- [FishBase: whitetip reef shark](https://www.fishbase.se/summary/Triaenodon-obesus.html)
- [NOAA Fisheries: hawksbill turtle](https://www.fisheries.noaa.gov/species/hawksbill-turtle)
- [FishBase: humphead wrasse](https://www.fishbase.se/summary/Cheilinus-undulatus.html)
- [FishBase: green humphead parrotfish](https://www.fishbase.se/summary/Bolbometopon-muricatum.html)
- [Florida Museum: sand tiger](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/carcharias-taurus/)
- [NOAA Fisheries: loggerhead turtle](https://www.fisheries.noaa.gov/species/loggerhead-turtle)
- [Florida Museum: goliath grouper](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/epinephelus-itajara/)
- [FishBase: red lionfish](https://www.fishbase.se/summary/Pterois-volitans.html)
- [FishBase: longfin batfish](https://www.fishbase.se/summary/Platax-teira.html)
- [FishBase: Aetomylaeus bovinus](https://www.fishbase.se/summary/Aetomylaeus-bovinus.html)
- [Florida Museum: bull shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/carcharhinus-leucas/)
- [Florida Museum: cownose ray](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/rhinoptera-bonasus/)

## Batch v10: carpet sharks

Three bottom-living carpet sharks, each its own design file in `scripts/art/species/` on the shark rig, with the pieces they
share (rounded fin outlines, barbels, the wobbegong's lacy beard of branching strands, spiracle slits, flat spots) in
`scripts/art/species/carpet-sharks.ts`. Built from the field marks in iNaturalist photos (the species photos and a contact
sheet of a dozen more of each, looked over by eye), Florida Museum, FishBase and WoRMS; references only, nothing copied.
They rest on the bottom for long spells (`pause` in `MOVEMENT`) and then move slowly; `STANCES` and `SPECIES_STANCES` keep them
close above the seabed, and the rig lies them down when they rest (see "Fidelity pass" below). These three have their own
budgets, 8,000 triangles and 340 KB (`BUDGETS` in `scripts/verify-marine.mjs`); every other model keeps 5,000 and 220 KB.

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Nurse shark | A thick, almost cylindrical, plain dark grey-brown body paler below with a very soft mottle; a flat, wedge-shaped head (from above the sides run straight in to a square-cut snout) with a small eye in a pale lid and a pale brow, a dark spiracle slit behind it, a pale-lipped mouth underneath with a fold running back from each corner and a short, thick, pale barbel at each nostril; five gill slits; broad-based pectorals and pelvics with a hollow rear edge and a pointed tip swept back toward the tail; two pointed, backswept dorsal fins, the second a little smaller, set far back, the first over the pelvic fins; a small anal fin; a long, tapering, ribbon-like tail (a third of the length, thick enough to read from above) sweeping up and back, with a small notch near its tip and almost no lower lobe, joined to the body without a gap | Slow and sinuous, nearly eel-like: an S-wave (0.8 body lengths) down most of the stout body behind a steady head (0.4 beats/s, the head following half the sway); lies on the sand for most of the time, the tail all but stopped, the pectorals laid flat and the head pumping at its gills | 5,788 | 134,500 |
| Zebra shark | A rounded, pale tan adult densely covered in small dark brown spots (clear of the ridge lines and the whole gill-slit band, smaller on the head and tail, and on the pectoral, pelvic and dorsal fins and the tail too), with five low sharp ridges, each with a thin pale line along its crest, running from behind the head onto the tail stock, a blunt, smoothly rounded snout (round from above and from the side) with a short barbel at each nostril, small eyes with a large dark spiracle behind each, lips; a big, rounded first dorsal (mottled), a smaller second one and a small anal fin; broad, rounded, wing-like pectorals; a very long, very flat tail, about half the length (a low, thin blade); every fin joins the body on a wide base set deep into it | One slow, wide wave down the long body and tail, reaching well forward along the slender body (0.36 beats/s, 0.95 body lengths); rests flat on the sand with its pectorals out, the tail barely stirring | 7,869 | 291,216 |
| Tasselled wobbegong | The flattest of the three: a very broad, flat, rounded head and trunk with big, rounded, elliptical pectoral and pelvic fins set close along the body so that with the head they make one rounded rug, ringed round the snout and the sides of the head (forward of the pectorals only) by a beard of thin, branching strands (a main strand with two or three side strands, each a flat ribbon narrowing to a pale point, in two ragged rows of different lengths, with tufts under the chin), a huge terminal mouth, small eyes close together on top and a spiracle behind each; a beige coat with a mosaic of darker beige and brown squares, rectangles and irregular polygons of mixed sizes and angles, many of them brown outlines round a beige centre, over soft darker-beige saddles; the mosaic covers the back, the tail stock, the tail and the fins; pale below | Lies on the sand like a rug, the fringe resting on it; moving, it undulates like an eel (the tightest wave, 0.34 beats/s) with the broad head still and the whole trunk swaying; the slowest of the three and the longest rests | 7,918 | 270,732 |

Review notes. Studio renders of the actual assets (the app's lighting, side, top, three-quarter and head close-ups, swim poses
and rest poses) were read against the iNaturalist photos: the nurse shark's rounded, blunt head and tiny eyes, its pointed,
backswept dorsals and thin, long upper tail lobe came from them (the first draft had round dorsals and a fan-shaped tail,
and a blunt, wide-flanged head that looked like a bulldozer; all were redrawn); the zebra shark's first draft had too few,
too small spots and a tall, flag-like tail, now a long, low blade with many round spots (seven triangles each, far
cheaper than the kit's spot, with four-sided ones reading as squares) and ridges sitting on the loft's columns so that each
is a real fold of the body; the wobbegong's tassels first came out as hair-thin needles (the blade's flat side was lying
along the surface normal, which at the head's edge points straight along the stem) and then as a regimented row of thorns.
At island scale (`docs/art-previews/island-carpet-sharks.png`, the app's camera: the three with a whitetip reef shark and a
lemon shark for scale) they tell apart by outline and colour: the nurse shark plain and rounded, the zebra shark pale and spotted
with its thread of a tail, the wobbegong a mottled rug with a shaggy edge.

Fidelity pass (round 9). Each was set beside iNaturalist photos at the same angle on one sheet and read
(sheets of render against photo, kept with the working notes: wobbegong top and three-quarter against two photos,
zebra shark top, side and three-quarter, nurse shark side, three-quarter and head). What changed and why:

- Wobbegong shape: the first pass looked like a slim fish with winglets. The head and trunk are broader and rounder (a
  half width of .15 of the body length at its widest), the pectorals and pelvics much bigger and swept back so that with the
  head they make one broad, rounded rug, as in the top photo.
- Wobbegong beard: the frilly rim of three-lobed flaps (read as a spiky collar) became a lacy beard of long, thin,
  branching ribbons (`frond` in carpet-sharks.ts: a flat strand narrowing to a point in three segments, with two or three side
  strands springing from it, bending a little toward the ground), two ragged rows down each flank, a longer row across the
  snout, and tufts under the chin: about 100 tufts, 5 triangles a strand.
- Wobbegong coat: a coat painted on the vertices cannot hold a thin line at this vertex spacing (camouflage pixels), and
  ring-with-dark-centre decals read as polka dots or leopard rings. The method is flipped: the ground is dark brown (darker
  in a few broad saddles) and the pale tone is geometry, many irregular five- to seven-sided tiles (`tile` for the body,
  `finTile` for the fins, which find a point on the fin's face again from the same plan) in slightly different tans, with small
  gaps so the dark ground shows through as the net, and the tiles inside the saddles darker.
- Wobbegong fins and beard: the fins are wide-based ellipses swept back and laid close along the body, with no straight
  cut-off edges, tiled like the body; the beard runs only along the snout and the sides of the head forward of the pectoral
  origin, shorter, with paler tips.
- Zebra shark: bolder, rounder spots (fewer, larger, none over the ridges or the gill-slit band, where a flat spot sank into the
  fold or broke into letter shapes), spots on the pectoral and pelvic fins and on both faces of the tail (`finTile`, `tailTile`),
  thinner tail stock, a bigger spiracle and eye, lips.
- Zebra shark, round 10 (owner's notes: rounder head and body, more and smaller spots, ridges as lines, a longer flatter tail, fins
  joined to the body). Head and trunk: every cross-section is now a true ellipse (the superellipse exponents were 2.1 to 2.8, which
  made flat sides and corners) and the snout an ellipse quarter in both plan and profile (`blunt()`), so it is a smooth blunt
  dome; the trunk is rounder (height about .8 of its width). Spots: 517 on the head and body (was 147), about 3.5 times as many,
  each about two thirds the old size (radius .0034 to .0066 against .0056 to .0086), laid out in half-offset rows spaced by distance
  round the body so they stay dense on the thin tail, five- or six-sided fans of 3 or 4 triangles (`speck`, `finSpeck`, `tailSpeck`,
  `midlineSpeck` in carpet-sharks.ts: no centre vertex), and 638 on the fins and tail (was 208), now on the dorsals too. Ridges: a
  slightly taller crest on the same columns (ridge height .0108), a paler crest tone with darker hollows between, and a thin pale
  ribbon along each of the five crests from behind the head to the tail stock. Tail: the trunk is shorter (the second dorsal and
  anal fin moved from s .575 and .605 to .47 and .5, the pelvics from .43 to .36, the first dorsal from .38 to .335; rig joints
  .24, .35, .47, .61, .82) and the tail blade starts at s .52: a very low, thin blade (about .06 high and .01 thick, from .1 high
  and .02 thick) rising slowly to its pointed tip, a little over 48 % of the length, on a laterally flattened stalk that runs
  inside it. Fins: dorsals, anal and pelvics set .02 to .03 deep into the body, the pectorals and pelvics with a flared root (the
  edges start forward of and behind the base and narrow into the fin over the first .04 of span) and thicker at the root, the
  fins' colour blended to the skin colour over the first third of their height or span so there is no colour seam. The hull's width
  row went from .54 to .58 (the thicker pectoral root). Sheets read: loop10/z/shots/sheet5.png (side, top, three-quarter against
  photos), sheet2/sheet3 (fin roots from top, below, front), sheet8 (head).
  Follow-up: from above the tail was a needle, so the blade is thicker side to side (about .027 across at its root, tapering to the
  tip; still the same height and length in side view); the needle at each pectoral and pelvic tip was the fin loft running its last
  `sink` of length at zero chord (the outline ended at the span, the loft at span + sink), so the paired fins' outlines now end at
  span + sink and the tips are rounded. 7,869 triangles, 291,216 bytes (sheet12, sheet13, zebra-preview.png).
- Nurse shark: smoother loft (62 rings), a paler lid and brow round the eye with the dark spiracle slit behind it, lips and
  mouth corners, short thick barbels like the photos'; plain skin (the freckles read as low-poly dots up close and were dropped),
  broad rounded pectorals; the trunk tapers from s .45 into a thick tail stock that runs inside the tail root (no step or cap), so that the tail is a long, low, tapering upper lobe a quarter
  of the length, with a small notch near the tip, joined to the body (the old broad fan left a gap seen from above).
- Resting: sharks rest by hovering above the bottom in the first pass. The shark rig now has `lie` (`SharkRig.lie`): as the
  effort falls below a walking pace the whole body sinks by `sink`, the pectorals lift to lie flat (`fins`) and the head pumps
  at the gills (`pump`, four beats a stroke). The sinks are computed from the hull so that the drawn body still clears the
  bottom under the worst case (the water too shallow for the stance's band): nurse .08, zebra .062, wobbegong .033 model units.
  Their hulls (`marine-bodies.ts`) were re-measured over the real stroke (verify:marine checks they hold the body), and the
  three stances' `band` over the bottom came down (.06, .04, .03 to .02, .015, .01), so at rest the belly, the pectorals and the
  wobbegong's fringe are within a few hundredths of the sand, instead of a body-depth above it. The pelvic fins' droop was
  halved so that they lie flat too.
- Wobbegong swimming: the whole trunk now sways (root amplitude doubled) so it moves like an eel, not like a shark with a
  stiff body.

Round 10 (owner's notes on the nurse shark and the wobbegong; the zebra shark's notes are in its own section). The reference
for the nurse shark is the photo the app itself shows (`app-nurse.jpg`; the owner's "photo from December 24th" could not be
identified), for the wobbegong the app's photo and two more from above and three-quarter. Sheets of render against photo were read
for each step.

- Nurse head: from above it is now a wedge, the sides running straight in from the gills to a snout cut off square (half width
  .018 at the tip against .08 at the gills; a small flat cap, `frontDome`, rather than a point), and from the side the snout is
  low and blunt (a boxier cross-section near the front).
- Nurse colour: darker and less olive, a grey-brown (back #665c4b, flank #766b57, belly #c3b9a0, against the olive #8a7a56 and
  #9d8c64), the fins darker, still paler below.
- Nurse fins: the pectorals and pelvics have a wide base, flush with the body, then a front edge sweeping back to a sharp tip and a
  hollow (falcate) rear edge, about a quarter shorter than the first try, lying lower and further back; both dorsals and the anal fin are pointed and swept back (`pointFin` in nurse-shark.ts).
- Nurse tail: the trunk is shorter (the dorsals, pelvics and anal fin moved forward a little, the body loft ends at .76 instead of
  .8) and the tail starts at .665, a long, slender upper lobe a third of the length, higher and steeper, still with the notch near
  its tip and no step at the join; seen from above it is a tapering ribbon (about .025 thick at the root), not a needle. The longer lever swings further, so the hull (`marine-bodies.ts`) grew from crest .38 and
  width .53 to .42 and .66.
- Wobbegong coat (shape, beard, fins and rig as before): the ground is beige and the pattern is darker beige and brown. The
  mosaic is fine and dense (about 1.7 times the patches of the first try at about two thirds of the size, with thin outlines); about
  45% of the patches are brown outlines round a beige centre (two `tile`s of the same shape, one inside the other), the rest solid
  brown or darker beige (half of those dropped to stay inside 8,000 triangles), four to six corners, stretched 0.6 to 1.9 times along or across the body; they are
  laid on the back, tail stock, fins (`finTile`) and both faces of the tail (`tailTile`), with soft darker-beige saddles on the
  ground itself and the beard following the head's colour. `finTile` and `tailTile` gained an optional last parameter (`lift`,
  default as before) so that an inner patch can sit above the outer one.

Frame cost (SwiftShader, the island card 390 x 420 at DPR 2, one of each driven by its rig, 90 frames; a relative cost only, as the
GPU is a software rasterizer): see the round's report. Triangles drawn for the three rose from 12,803 to about 19,600.

Previews: `docs/art-previews/nurse-shark.png`, `zebra-shark.png` and `tasselled-wobbegong.png` (three-quarter, top and side
views of the swimming pose) and `island-carpet-sharks.png`.

References: [Florida Museum: nurse shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/ginglymostoma-cirratum/),
[Florida Museum: zebra shark](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/stegostoma-tigrinum/),
[FishBase: tasselled wobbegong](https://www.fishbase.se/summary/Eucrossorhinus-dasypogon.html).

## Batch v11: open-ocean icons

Big, well-known animals that until now borrowed a relative's model (`RELATIVES` in `src/lib/swimming.ts`), each now its own
design file in `scripts/art/species/` on the lofting kits the others use. Each was built against high-resolution photos from
Wikimedia Commons, several angles of each (side, top, three-quarter, below), and read against them in two ways: a studio page
that renders the built GLB straight from fixed cameras (side, top, three-quarter and below, orthographic, so a profile can be
laid beside a photo taken from the side), and the app's own close-up (`/inspect?model=`), with the app's lighting and the
swimming rig. References only, nothing traced or copied.

| Species | Model | Motion | Triangles | GLB bytes |
| --- | --- | --- | ---: | ---: |
| Blue shark | The slimmest requiem shark: a long, slender body, deepest over the pectorals, behind a long, narrow, conical snout with big round eyes set well back from its tip; very long, narrow, scythe-shaped pectorals swept back along a curving line; a modest first dorsal set well back (behind the pectorals' free tips, nearer the pelvics); small second dorsal and anal fins facing each other far back; a long, narrow upper tail lobe rising at a low angle almost on the line of the back, notched near its tip, over a short, pointed lower lobe. Deep indigo above, brilliant blue on the flanks, a crisp white belly low down | A slow, sinuous wave that starts well forward and runs down the slender body (1.05 body lengths) to the long upper lobe, the head swinging a little with it, the pectorals held out still; cruises in long, meandering sweeps high in the water with now and then a short burst. 0.5 beats/s | 3,924 | 94,736 |
| Minke whale | The smallest rorqual, sleek and spindle-shaped: a sharply pointed, flat-topped head (a narrow V from above) with a single ridge down the rostrum ending at twin blowholes; a near-straight mouth line to below the eye; short pleats under the throat ending behind the flippers; short, slim, pointed flippers, dark at the root and tip and crossed by the minke's bright white band; a tall, hooked dorsal fin two thirds of the way back; a deep, narrow tail stock; broad flukes with pointed tips, a smooth trailing edge and a notch at the middle. Dark slate above, white below, the white reaching high on the flanks in two pale grey swaths, one behind the head and a higher one behind a dark patch over the flippers | The `cetacean` rig, brisker than the humpback's and driven from the slim tail stock, the head held level and the flippers all but still; travels alone in long, gently curving lines and surfaces briefly, rolling through without lifting its flukes. 0.42 beats/s | 3,624 | 90,248 |
| Short-finned pilot whale | A big, robust oceanic dolphin with no beak: a bulbous, rounded melon overhanging a short mouth; a low, very broad-based dorsal fin with a thick, convex leading edge and a tip hooked back, set well forward (a third of the way back); long, slender, sickle-shaped flippers; a long tail stock tapering concavely to small flukes with pointed tips and a notch. Glossy black, with a grey saddle behind the dorsal fin, a faint pale blaze rising behind the eye and a pale grey anchor patch on the chest running back along the belly | The `cetacean` rig, steady strong beats of the small flukes, the round head level and the long flippers trimming turns; travels as a close family pod (2 to 3, side by side), surfacing together and resting a while before diving. 0.55 beats/s | 3,594 | 84,444 |
| West Indian manatee | A huge, rotund sea cow, its back arching high over the middle; a small head set off by three folds of skin where there is no neck, ending in a big, blunt, square muzzle turned only a little down (less than the dugong's), its deep upper lip split down the middle, whiskered and edged by a crease, with a bristly pad beneath and two round nostrils on top at the very front; tiny lidded eyes; long, broad paddle flippers far forward; a great round, flat paddle of a tail. No dorsal fin. Wrinkled grey-brown skin, paler below, patched with green algae over the back and crossed by a boat propeller's pale parallel scars | The `cetacean` rig, slower than the dugong's: lazy up-and-down beats of the round paddle, the long flippers sculling and steering; drifts through the shallows, stopping for long spells to graze or rest near the bottom and rising now and then to breathe. 0.34 beats/s | 4,862 | 120,812 |
| Common dolphin | Slender and fast: a long, thin, dark beak set off by a crease from a low, gently sloping melon; a tall, falcate dorsal fin at mid-back; slim, pointed dark flippers; horizontal flukes with pointed tips and a notch. The hourglass: a dark slate cape dipping in a V below the dorsal fin, a tan-cream patch ahead of the V from behind the eye, a pale grey patch behind it running up toward the tail stock, a white belly, a dark patch round the eye with a stripe to the beak, a dark stripe from the jaw to the flipper, the lower jaw pale | The `cetacean` rig, quicker than the bottlenose's (0.9 beats/s); races in a tight pod of 2 to 3 abreast, breathing briefly and often, turning sharply and leaping (the dolphins' breach) | 3,694 | 86,764 |
| Basking shark | Huge and stout: a short, pointed conical snout riding high over an enormous mouth whose jaw line runs back almost to the gills; five enormous gill slits that all but ring the head, from near the back to the throat; small eyes; a big, tall triangular first dorsal fin; long, broad pectorals; small second dorsal, pelvic and anal fins; a keeled tail stock and a near-symmetric crescent tail, the upper lobe a little the longer. Grey-brown mottled with paler blotches, a little paler below, the snout paler and warmer | The `shark` rig at a filter-feeder's pace: long, lazy sweeps of the tail with the big head swinging a little, the tall dorsal flopping slightly; cruises slowly near the surface in long straight runs and wide turns. 0.36 beats/s | 3,788 | 94,776 |
| Spinner dolphin | Small and very slender: the longest, thinnest beak of the dolphins, tipped black, set off by a crease from a low melon; a small, erect, almost triangular dorsal fin at mid-back; slim, pointed dark flippers; horizontal flukes. Three-toned: a dark grey cape dipping a little under the fin, a paler grey band along the flanks, a white belly; dark stripes from the eye to the flipper and to the beak | The `cetacean` rig, the quickest of the dolphins' (0.95 beats/s); a pod of 2 to 3 swims close and in step, now and then one rolling right over (the spin it is named for, made underwater) and leaping | 3,694 | 86,096 |
| Great hammerhead | The biggest hammerhead: a T-shaped head blade a quarter of the body across, its front margin nearly straight and notched at the middle, its lobes squared off with the eyes at their tips; a powerful body; an immensely tall, strongly sickle-shaped first dorsal, taller than the body is deep; a sizeable second dorsal with a deeply concave rear margin over a notched anal fin; large, sickle-shaped pelvic fins; falcate pectorals; a long upper tail lobe. Grey above, white below | The scalloped hammerhead's `shark` rig, slower and stronger (0.45 beats/s), the hammer scanning wider; hunts alone low over the sand in long sweeps, turning tight and sudden | 4,180 | 99,924 |
| Shortfin mako | The fastest shark: a slender spindle with a long, sharply pointed conical snout; big black eyes; long gill slits; a first dorsal with a rounded apex just behind the pectorals; pectorals shorter than the head; tiny second dorsal and anal fins; a strongly keeled tail stock and a lunate tail. Metallic indigo-blue above, white below, split by a crisp line | A stiff, tuna-like stroke (0.78 beats/s): the body barely bends, the keeled tail beats quick and short, the head held almost still; fast straight runs in open water with sudden bursts | 3,580 | 88,460 |
| Silvertip shark | A big, powerful reef-wall requiem shark on the grey reef shark's plan but slimmer: a moderately long, broadly rounded snout; a large, broadly triangular first dorsal; a ridge along the back to the small second dorsal; long, narrow, sickle-shaped pectorals; a long upper tail lobe. Dark bronze-grey above, white below; brilliant white tips and rear margins on the first dorsal, the pectorals, the pelvics and both tail lobes | The grey reef shark's `shark` rig in a heavier body (0.55 beats/s); patrols the outer reef's drop-offs at mid-depth in long, confident passes | 4,286 | 103,508 |
| Olive ridley turtle | The smallest sea turtle: a nearly round, flat-topped carapace as wide as it is long, olive to grey-green, with six pairs of costal scutes; a medium, broadly triangular grey-olive head with pale scale margins; long, fairly slender front flippers with two claws; a pale cream plastron | The loggerhead's `turtle` flight in a lighter body (0.42 beats/s, shorter glides); flies steadily in long arcs in open water and comes up to breathe a little more often | 2,852 | 77,556 |
| Weedy seadragon | The leafy seadragon's slimmer, brighter cousin: a long S-shaped body in bony rings, a long tube snout, a deep-chested trunk and a long, thin, curled tail; only a few small oval leaves, each on a long thin stalk (a pair on the head, more on the back, belly and tail). Red to orange peppered with yellow spots, violet-blue bars across the chest; dark purple leaves with pale tips | The leafy seadragon's hover (see-through fins buzzing at 1.5 beats/s); drifts through the weed like a stray frond, barely moving | 4,108 | 100,472 |
| Giant sea bass | The giant of California's kelp: a deep, heavy, bass-shaped body narrower than the goliath grouper's, a big head with a large mouth, a low spiny front dorsal whose spines stand proud, a rounded soft dorsal and anal fin, rounded pectorals, a broad tail with a nearly straight, slightly concave edge. Dark grey, paler below, scattered with irregular black spots; dusky fins | The goliath's slow sweeps with the pectorals sculling (0.42 beats/s); hangs among the kelp stalks at mid-depth, then drifts on | 4,200 | 106,700 |
| Bat ray | California's eagle ray: a disc of broad, pointed, swept-back wings with blunter tips and a straighter rear edge than the spotted eagle ray's; a short, broad head raised well above the disc with bulging eyes and a blunt, fleshy snout (no duck bill); a long whip of a tail with a small dorsal fin at its base. Plain dark brown above, white below | The eagle ray's flight: bouts of two to four easy, rolling strokes, then a glide (0.42 beats/s); low over the sand and through the kelp | 2,928 | 77,408 |
| Silky shark | The slim, sleek requiem shark of the open ocean: a long, narrowly rounded snout, a smallish first dorsal with a rounded tip set well back, behind the pectorals' free rear tips; very long, narrow sickle pectorals; a tiny second dorsal with a long free rear tip and an interdorsal ridge; a long upper tail lobe. Metallic grey above, a faint pale flank band, white below | Quick, easy beats on a supple body (0.62 beats/s); long, sweeping passes out in the blue that swing in close and out again | 4,208 | 100,888 |
| Angelshark | A shark flattened like a ray: a broad, flat, rounded head with the mouth across its front, small eyes on top with large spiracles behind; great triangular pectoral wings with rounded corners, separate from the head; broad triangular pelvics right behind them; a slender tail with two small dorsals far back and a caudal whose lower lobe is the larger. Sandy grey-brown, mottled and finely speckled pale and dark; white below | The carpet sharks' bottom life: lies all but buried for long spells, then swims off low on slow sweeps of the slender tail, the wings held still (0.4 beats/s) | 4,424 | 126,168 |
| Queen angelfish | The king angelfish's Caribbean cousin, built the same way: an almost disc-shaped, very compressed body, dorsal and anal fins drawn out into long streamers past the tail, a rounded-square tail fan, rounded pectorals, long pelvics. Turquoise on the back washing to yellow-green and yellow below, a golden face with a blue muzzle, a dark crown ringed and speckled with electric blue on the forehead, an electric-blue eye ring and pectoral-base spot; the dorsal and anal fins edged in electric blue with golden streamers; tail, pectorals and pelvics bright yellow | The king angelfish's rowing: the pectorals sweep it along the coral (1.5 beats/s), turning on the spot to look, hanging a while | 4,102 | 99,532 |
| Emperor angelfish | Built like the king angelfish but with the dorsal and anal fins rounded behind instead of drawn into streamers: a deep, compressed disc, a short snout, a rounded-square tail. Royal blue ruled with many thin, parallel yellow stripes rising toward the tail; a black mask across the eye and a broad black band behind the gill cover, both edged in electric blue; a pale blue-white face and a yellow-green brow; the dorsal yellowing toward the rear; a yellow tail; a dark blue anal fin | The angelfishes' rowing (1.4 beats/s), close to the coral, turning on the spot to look | 5,524 | 151,668 |
| Moorish idol | A tall, very compressed disc behind a long tube of a snout; the dorsal's front spines drawn out into a long white streamer that arcs back past the tail; a tall, swept-back anal fin; a short tail fan. White washing to yellow over the upper flank, crossed by two broad black bands (the first through the eye, running on up the dorsal's leading edge; the second from the dorsal's rear down into the anal fin), a yellow snout with an orange saddle, a black tail rimmed white | Sculls along the reef face on its pectorals with easy tail beats (1.3 beats/s), the streamer swaying behind | 6,008 | 134,888 |
| French angelfish | The queen angelfish's build: a deep, compressed disc, dorsal and anal fins drawn into streamers, a rounded tail, rounded pectorals, long pelvics. Black, the head dark slate, the flank behind the head speckled with fine upright gold crescents (the scale rims), brightest mid-flank; a gold ring round the eye, a gold bar at the pectoral base, a pale chin, a yellow filament at the dorsal's tip, the tail rimmed pale | The angelfishes' rowing (1.5 beats/s), close to the coral, turning on the spot to look | 7,284 | 222,872 |
| Blue tang | The palette surgeonfish: an oval, compressed body a little over half as deep as long, a short rounded snout, a long low dorsal and anal fin running round to the tail stock, a truncate tail with pointed corners. Royal blue, paler below; the black palette from the eye back along the upper flank, looping round an oval blue patch behind the head; a yellow wedge from the tail stock into the yellow tail, edged black above and below; fins rimmed black; yellow pectorals | Rows briskly on its pectorals (2 beats/s), darting over the coral in quick runs and sharp turns with short hovers | 6,556 | 150,824 |
| Bluespotted ribbontail ray | The southern stingray's lofted disc made into an oval about as long as wide, rounded all round, gently domed and thin at the margin; big golden eyes on low raised orbits close behind the snout, the spiracles just behind; a tapering tail shorter than the disc. Golden tan above, scattered with about a hundred vivid blue spots, biggest mid-disc; a blue stripe down each side of the tail; white below | Ripples the edges of its disc (0.85 waves/s), gliding low over the sand between the coral heads and settling for long rests | 6,348 | 155,220 |
| Yellow boxfish | Drawn as the bright juvenile: a rigid carapace nearly as wide as deep, a flat back and near-square sides with rounded edges (squared-off sections), a blunt snout with a small pursed mouth low at its tip, big eyes set high, no pelvic fins, one small rounded dorsal and anal fin far back, small fluttering pectorals, a rounded tail fan on a short free tail stock. Bright yellow peppered with black spots of mixed sizes; a gold eye ring | Sculls on its little fins (2.6 beats/s) with the armoured body held stiff, only the tail stock waggling; bumbles slowly round the coral, hovering | 7,146 | 190,680 |
| Clown triggerfish | A deep diamond-oval compressed body, the belly deeper than the back; the eye high and far back; a small mouth in bright orange lips; the tall black trigger spine behind the head; the second dorsal and anal fins opposite each other far back, pale with an orange base; a fan of a tail banded black, pale and black. Black, with big white spots packed in staggered rows over the lower half down to the keel, a yellow saddle dotted black over the back, a pale bar on the snout, a yellow tail stock dotted black | Balistiform: the second dorsal and anal fins ripple together while the body stays stiff (2.2 beats/s); patrols its patch of reef at a steady glide | 7,268 | 181,660 |
| Porcupinefish | Drawn deflated, as divers usually meet it: a big, broad, blunt head with huge goggling eyes set high and back, fleshy pale lips round a wide beak of a mouth; the body tapering behind broad fan-shaped pectorals to a short tail stock; rounded dorsal and anal fins far back; a rounded tail fan; no pelvics. Tan above, white below, peppered all over with small black spots (fewer on the belly) | Sculls slowly on its pectorals, dorsal and anal fins (2.2 beats/s), the stiff body barely bending; drifts about the reef, turning on the spot | 7,114 | 189,364 |
| Stoplight parrotfish | Drawn as the terminal-phase male: a stout elongated oval with a blunt round head, two small pale beak plates low on the snout, the eye set high with a red iris; one long low dorsal fin edged pink, a shorter blue-violet anal fin, broad pectorals, small pelvics, a lunate tail with long lobes. Teal-green with every big scale edged darker, bluer on the face, paler and yellower below; pink-orange bands from the mouth to below the eye and along the gill cover, a yellow spot at the top of the gill cover, a yellow patch on the upper tail base; the tail green with an orange crescent inside a blue rim | Labriform: rows on its pectorals with the body barely bending (1.2 beats/s), kicking with the tail only to dash; roams the reef top from coral head to coral head | 5,158 | 136,356 |
| Oriental sweetlips | An oblong compressed grunt with a steep rounded forehead, a small mouth low on the snout with thick fleshy pale lips, a big eye ringed yellow; one long dorsal fin, low in front and taller behind; a squarish tail; bright yellow pelvic fins. White, banded lengthwise with six broad black stripes that converge toward the tail (the one that would cross the eye starts behind it); the back edged yellow; the fins yellow, blotched black | Hangs almost still under the coral on slow pectoral strokes (1.4 beats/s) and swims off with easy sweeps of the tail; drifts a little way and settles again | 4,858 | 117,128 |
| Starry pufferfish | Drawn as the adult, the biggest of the puffers: a long, heavy body with a broad, blunt, dog-like face, a small gold-ringed eye, a pale beak of fused teeth; rounded dorsal and anal fins far back; a rounded tail fan; no pelvics. Grey-beige, pinker below, covered all over with small black spots, a big black blotch round each pectoral's base | Sculls slowly on its dorsal, anal and pectoral fins (2 beats/s) with the body held stiff; cruises slowly over the sand between the coral | 7,410 | 223,460 |
| Queen triggerfish | A deep diamond-oval compressed body, the eye high and far back, a small mouth at the tip of a longish snout, a stout trigger spine; the second dorsal and anal fins far back, each drawn out in front into a long swept-back lobe; a lunate tail with long streamers. Olive-yellow above shading to violet-blue below, a yellow-orange face with two bright blue curved stripes, dark lines radiating from the eye, a blue band round the tail base, the fins edged bright blue | Balistiform, like the clown triggerfish (2 beats/s); glides over reef and sand, stopping to turn over the bottom | 6,104 | 138,832 |
| Masked butterflyfish | A tall, very thin oval disc with a short pointed snout; the soft dorsal and anal fins round off the outline behind; a short rounded tail. Golden yellow, crossed by thin orange-red vertical lines; a blue-grey teardrop mask round the eye; the dorsal, anal and tail fins with a dark line near the edge and a pale rim | Rows on its pectorals with short sculls of the tail (1.4 beats/s); drifts in and out of the shade under the coral, turning neatly on the spot | 6,420 | 149,640 |
| Sea goldie | The lyretail anthias drawn as the orange female of a shoal: a small, slender, compressed oval with a short pointed snout and terminal mouth, a big eye, one long dorsal fin, a rounded anal fin, long pelvic fins and a deeply forked lyre tail. Orange-gold, golden on the flank, the head pinker; a violet stripe from below the eye to the pectoral; a violet ring round the eye; the fins orange-yellow, the tail lobes and pelvic tips edged magenta | Quick tail beats (2.2/s); hovers off the reef face, darting up after plankton | 4,976 | 135,888 |
| Yellowhead jawfish | A small, elongated burrow-dweller: a blunt, rounded head with a big eye set far forward and a large mouth; a long body of nearly even depth; one long, low dorsal fin and a long anal fin reaching almost to a big rounded tail; slender pelvic fins under the throat. A golden head, a pearly pale blue-white body going lilac toward the tail, the fins translucent pale blue edged deeper blue | Rippling fins and quick sculls of the tail (1.8 beats/s); hovers just over its burrow and never strays far | 4,060 | 95,320 |

Review notes. Blue shark: the first draft (from the oceanic whitetip's lofting) had a tall, crescent tail with a big lower
lobe, a short snout with the eye near its tip, a first dorsal too far forward and a white belly showing as a broad band
along the flank; laid beside a straight side photo, the tail became a long, low blade with a small lower lobe, the snout
longer with the eye farther back, the dorsal smaller and farther back, the pelvic, second dorsal and anal fins moved back,
and the white kept to the underside. From above (against a top-down photo) the pectorals sweep back more than the whitetip's.

Minke whale: built against a side-profile plate and underwater photos (the white flipper band and the pale flank swaths
show best from below). The first draft was too stout (as deep as a humpback for its length), its flippers tiny and thin,
and its white kept low; the body was slimmed by about a sixth, the flippers made longer and broader and hung back, the band
kept to their middle (dark root and tip, as in the photos), the white raised up the flanks to the plate's pattern, and the
flukes made less hooked.

Short-finned pilot whale: built against a side-profile plate and photos of captive and wild animals. The first draft was a
cigar: too shallow for its length, the head an even dome, the tail tapering to a spike, the flippers short spikes and the
dorsal fin flat-topped. The body was deepened by a fifth with its fullest point under the dorsal fin, the head axis raised
so the melon bulges over a receding jaw, the tail stock narrowed concavely, the flippers lengthened, broadened and swept into
sickles, and the dorsal fin given a convex leading edge and a softer hook.

West Indian manatee: built on the dugong's body helpers (now exported from `dugong.ts`, its own model unchanged) against
underwater side, front and top photos from Florida springs and a photo of the paddle at the surface. The ring-shaped
nostrils read as a second pair of eyes from the side and were made solid dark holes set further onto the top of the muzzle;
the body's wrinkles first read as seams and were cut to two faint ones; the algae was strengthened, the flippers lengthened
and broadened, and the paddle's front edge carried further forward so the tail stock widens into it.

Common dolphin: built on the bottlenose's body plan, slimmed and given a longer beak and lower melon, against leaping side
profiles and an underwater photo. The hourglass first came out with stair-stepped edges, its blends narrower than one column
of the body mesh; they were widened to about a column, the V made a little broader, and the flippers given more chord.

Basking shark: built on the great white's plan against side plates and underwater photos (it used the generic shark model
before, with a stance of its own, now its model's). Its mouth is shown closed, as it cruises between bouts of feeding;
the open, gaping feeding mouth with its white gill rakers would need a mouth cavity and is left for later. The gill slits
first came out as broken dashes: `ctx.gills` draws six points a slit, whose chords cut under the skin on an arc this long,
so they are drawn with sixteen. The dorsal fin was enlarged and the colour warmed from grey-green to the photos' grey-brown.

Spinner dolphin: derived from the common dolphin's file (body plan, stripes and flukes), with a longer, thinner beak, a
smaller, more upright fin and the three-toned pattern, checked against underwater side and top photos from Hawaii and the
Red Sea. It rolls over now and then with the sea lion's barrel roll.

Great hammerhead: derived from the scalloped hammerhead's file and checked against it side by side, and against photos from
Bimini and an aquarium from above (the T of the head, the dorsal and the pelvic fins show best from above and below). The
head's front margin was straightened and its lobes squared, the first dorsal made a third taller and more sickle-shaped,
and the second dorsal and pelvic fins enlarged; the colour is greyer than the scalloped's bronze. Two scene tests that used
the great hammerhead as a stand-in for the scalloped's model now expect its own.

Shortfin mako: derived from the great white's file and checked against a side-on plate and photos from the side, below
and three-quarter. The first draft kept the great white's tail, which was a third too tall for the slim mako, and a body
too shallow; the tail was cut to three quarters, the body deepened a tenth and the dorsal lowered. It was drawn with the
generic shark model before; the silky shark still is, and takes its place in the swim-clearance survey of family species.

Silvertip shark: derived from the grey reef shark's file and checked against a side-on plate and photos from the side and
from below. Its body came out too stocky and was slimmed by an eighth; the white fin marks were too thin to read at island
size and were widened. It was drawn with the grey reef shark's model before.

Olive ridley turtle: derived from the loggerhead's file and checked against photos from above (swimming), underwater from
the side, and on the nesting beach. The shell became round and flatter with a sixth pair of costals, the head smaller and
triangular, the colours olive; the front flippers were lengthened after the first side-by-side. It joins the turtles that
are always heroes. It borrowed the loggerhead's model before.

Weedy seadragon: derived from the leafy seadragon's file and checked against aquarium and wild photos from the side and a
close view of the head. The first draft's trunk was too thin and its leaves were the leafy's stubby fronds; the trunk was
deepened and each leaf became one oval paddle on a long thin stalk, as the photos show. Its red back counts as vivid. It
borrowed the leafy seadragon's model before.

Giant sea bass: derived from the goliath grouper's file and checked against a side-on plate and kelp-forest photos of
both colour phases. The body was narrowed and its profile given a humped nape, the tail cut square and its stock
slimmed, the spiny dorsal given standing spines; the first draft's spots were too many, too even and too black, and its
soft fins too big. It borrowed the goliath grouper's model before.

Bat ray: derived from the spotted eagle ray's file and checked against photos from above, on the sand and swimming.
The wing tips were brought forward and the trailing edge straightened, so the disc reads broader and less swept than
the spotted eagle ray's; the duck bill became a short, rounded, raised head; the spots went. It borrowed the spotted
eagle ray's model before.

Silky shark: derived from the Galápagos shark's file and checked against a cut-out side view and open-water photos.
The first draft's dorsal stood too tall, too pointed and too far forward; it was lowered, rounded and moved behind the
pectorals' rear tips, the pectorals lengthened, the tail's lower lobe shortened and the back darkened. It was drawn
with the generic shark before, the last species that was.

Angelshark: built on the tasselled wobbegong's flat-shark design (no beard, no mosaic) and checked against a top-view
plate and photos on the sand. The first wings came out lens-shaped with a spike where the edges crossed at the tip; they
became broad triangles with rounded corners. The spots were cut down to fine speckles, mostly dark. It was drawn as the
southern stingray before.

Queen angelfish: derived from the king angelfish's file (the same genus and build) and checked against side views and a
close-up of the head. The first colours were too dull and its fins too dark a blue: the body was brightened to
turquoise over yellow, the fins given the body's colours with a wider electric-blue edge, and the eye ring and the spot at
the pectoral base added. A fine net of gold scale rims was tried, but the body's vertices are too sparse to hold it, so
it is a soft gold mottle instead. It was drawn with the generic reef fish before.

Emperor angelfish: derived from the king angelfish's file and checked against side views in an aquarium and on the reef.
The stripes, mask and band are ribbons laid on the body (vertex colour is far too coarse for twenty-odd stripes); the
first stripes were spaced as fractions of the body's depth, so they fanned into a point at the tail stock, and were
redrawn at a fixed spacing, parallel and rising toward the tail. The dorsal's yellow first came out as a noisy mottle
and became a smooth blue-to-yellow wash. It was drawn with the generic reef fish before.

Moorish idol: built on the angelfish file's sail fins and checked against aquarium side views and an open-water shot of
the streamer. The first bands were placed a little forward, which blacked out the face in front of the eye, and the anal
fin came out as a broad rounded lobe cut by the bands: the bands were moved back (the first now begins at the eye),
the anal fin redrawn as a black, swept-back point with a pale rim, and the first band carried on up the dorsal's leaning
front. The body's ring count was doubled (64) because the bands run across the rings and their edges were ragged at
32. It was drawn with the generic reef fish before.

French angelfish: derived from the queen angelfish's file and checked against a side view on the reef, a close-up of
the head and a fish from behind. The first gold scale rims were sparse, round dots, and the gold eye ring sat almost
flush with the head so it did not show: the rims became about 300 small upright crescents a side, staggered and fading
toward the belly and the tail, and the eye's layers were raised so the ring stands out. Its back measures warm brown
(#735e2a), just past the vivid line: from above the camera catches the gold eye rings and the yellow filament against
the black, so the cast counts it among the vivid animals. It was drawn with the generic reef fish before.

Blue tang: built on the angelfish file's fin helpers with its own oval body, checked against aquarium side views and a
close three-quarter view. The palette first came out stair-stepped, because vertex colours cannot hold a long, smooth
edge at this mesh density, even with the rings and columns doubled (which also broke the 8,000-triangle budget): its
two long edges and the blue oval are now ribbons laid over the vertex colours' soft edges, so they stay crisp on a
lighter mesh (48 rings). The first body was too slim and pointed and the tail too forked; both were filled out from
the photos. It was drawn with the generic reef fish before.

Bluespotted ribbontail ray: built from the southern stingray's file and checked against top and oblique views on the
sand and close-ups of the spots and eye. The stingray's planform points made a pointed diamond, so the disc's edges are
now half-ellipses; the first oval disc and tail were too long for the model's size check (the box's diagonal must stay
under 2) and were shortened. The spots are low domes laid on the disc: at two rings each they put the model over the
8,000-triangle budget, and at one ring their rims sank into the skin so only the tips showed, until the domes were
raised. It was drawn with the family manta model before.

Yellow boxfish: built on the blue tang's file with squared-off sections (the body's superellipse exponent raised over
the carapace) and checked against juvenile side and three-quarter views and a head-on view of the box. The first body
was too long and its spots stood in rows; it was made nearly cubic, the tail stock shortened, the fan joined to it, and
the spots scattered by a low-discrepancy sequence. On the squared sections even steps of angle bunch up at the corners
and left the mid-flank bare, so the spots are spaced by distance round the section. Its gold back counts as vivid. It
was drawn with the generic reef fish before.

Clown triggerfish: built on the blue tang's file and checked against side, three-quarter and below views. The white
spots are ribbons laid round each spot's centre, packed in rows spaced by distance round the section (spacing them by
angle crowded the rows on the deep belly). A ribbon is flat across, so on the tight curve toward the keel it sank in
the middle and showed as a ring; there the spots are the fan decal instead. The saddle's black dots are decals too: a
vertex-colour net came out blotchy at the mesh's resolution. The scene and swimming tests had used it (and the blue
tang) to stand for a generic reef fish; they use the titan and Picasso triggerfish now. It was drawn with the generic
reef fish before.

Porcupinefish: built on the yellow boxfish's file with round sections and checked against side, three-quarter and
head-on views. The first body had the eye too far forward on too small a head and the lips as a thin line; the eye
moved back and up on a broader, blunter head, and the lips are a pale patch round the tip of the snout under a dark
mouth line. Its spines lie folded flat and are not drawn; it is not drawn inflated. With it the family models fall to
30 catalogue species, so the cast-roles test's floor for them is now 20. It was drawn with the generic reef fish before.

Stoplight parrotfish: built on the bumphead parrotfish's file (its beak plates, scale arcs and fins) and checked
against a side view, a head-on view and a close view of the head in hand. The first body was too slender and too dark;
it was deepened by about a quarter and brightened, and the yellow at the tail base cut back to the upper half, as on
the fish. The initial phase (mottled, with a red belly) is not drawn. It was drawn with the generic reef fish before.

Oriental sweetlips: built on the stoplight parrotfish's file (its tube helper makes the lips) and checked against two
side views and a three-quarter view. The stripes are ribbons at fixed fractions of the body's depth, so they converge
toward the tail stock as on the fish. At first they were as wide as the white between them, cut off square, and the
one through the eye bridged over it; they are wider now, tapered at the front, and that one starts behind the eye.
The fins' black blotches are a pattern in the fins' vertex colours, so they come out soft. It was drawn with the
generic reef fish before.

Starry pufferfish: built on the porcupinefish's file, longer and slimmer with a narrower snout, and checked against
two side views and a close view of the head. The real fish's spots are so dense they nearly touch; the triangle
budget allows 280 a side (the body has fewer rings to make room), so the back is a darker grey-beige than the skin
between the spots really is, standing for their cover. A dot pattern in the tail's vertex colours came out as streaks
and was dropped for a plain dusky tail. It was drawn with the generic reef fish before.

Queen triggerfish: built on the clown triggerfish's file and checked against two side views and a three-quarter view.
The first tail was too thin a crescent and the colours dull beside the photos; the tail got more area, the face
stripes were widened and run back to the throat, and the colours brightened (with a BRIGHT grade). It was drawn with
the generic reef fish before.

Masked butterflyfish: built on the Moorish idol's file and checked against two side views and a three-quarter view.
The first mask was a thin slash in front of the eye; it was widened and centred on the eye, the body lines moved back
to the middle of the flank, and the dorsal and anal fins rounded so they finish the disc. It was drawn with the
generic reef fish before; the twenty-more-animals test now checks that it has its own model.

Sea goldie: built on the stoplight parrotfish's file and checked against three side views of females and males. The
first body was too long and tubular, with a thick tail stock; it was deepened about 25%, the tail moved up against the
stock, and the dorsal fin's front edge made to rise all the way to its tip (where it ran level, the fin folded over and
showed a black edge). The male's long third dorsal spine is left out, as the female is drawn. It was drawn with the
generic reef fish before.

Yellowhead jawfish: built on the sea goldie's file and checked against two side plates and a hovering shot. The first
body tapered into a thin tube with a pointed, dolphin-like snout and small fins; the body was made nearly even in
depth to a deep tail stock, the head blunted with the mouth tucked under it, and the dorsal, anal and tail fins
enlarged until they almost meet, as in the photos. Its pause runs every 10 s (the pause test needs hold + dash + 2 s
to fit inside it). It was drawn with the generic reef fish before.

## Batch v12: more reef models, a gaping basking shark

Nine more species leave the generic reef-fish model (the lingcod and mandarinfish are new species-level models, the
rest were drawn as the generic fish). Each is built on the shark-style loft kit and checked against Wikimedia Commons
photos. Triangle counts are under the 8000 / 340000 byte budgets.

| Species | Model | Motion | Triangles | GLB bytes |
|---|---|---|---|---|
| Bluestreak cleaner wrasse | `bluestreak-cleaner-wrasse` | quick, busy, short roam | 4040 | 95884 |
| Raccoon butterflyfish | `raccoon-butterflyfish` | pairs, reef-fish pace | 7352 | 166672 |
| Picasso triggerfish | `picasso-triggerfish` | reef-fish pace | 7480 | 167660 |
| Titan triggerfish | `titan-triggerfish` | reef-fish pace, large | 7512 | 165332 |
| Trumpetfish | `trumpetfish` | slow, drifting | 3844 | 92688 |
| Longnose hawkfish | `longnose-hawkfish` | perches, short darts | 5368 | 122840 |
| Pygmy sweeper | `pygmy-sweeper` | small shoal | 3924 | 92816 |
| Lingcod | `lingcod` | low, unhurried, long pauses | 6096 | 137284 |
| Mandarinfish | `mandarinfish` | shuffles and hovers low | 5768 | 135904 |

Review notes (all checked in the studio against photos; none watched in the running app):

- Cleaner wrasse: slim torpedo, yellow-white head fading to blue, black flank stripe, white belly. Dorsal is a little
  boxy and the tail blobby; the eye is small and dark.
- Raccoon butterflyfish: black mask, white forehead band, black bar behind it, olive upper flank, black spot on the
  soft fins. Bands are painted in the vertex colours so they are slightly soft-edged.
- Picasso triggerfish: orange saddle, black flank patch with three white stripes (ribbons, because the vertex paint was
  too coarse), blue eye lines. The head cone could be longer.
- Titan triggerfish: gold scales with a dark net, pale face, dark-bordered orange tail. The net is approximate and the
  real head is blunter.
- Trumpetfish: rod body, long tube snout, chin barbel, far-back small fins. Silhouette reads; colour is plain.
- Longnose hawkfish: red grid, pointed snout, tufted dorsal. Tail stock is a bit long and uniform.
- Pygmy sweeper: small compressed amber body, big golden eye, forked tail.
- Lingcod: references are mostly landed fish; one live photo was used. Big mouth, notched long dorsal, fan
  pectorals, mottled olive. The mottling is noise-based, not a copy of the real pattern.
- Mandarinfish: green head, blue body with wavy orange bands edged navy, tall first dorsal, fan pectorals. Bands are
  simplified to three per flank; real fish have a denser maze.

Basking shark's mouth: the head was reshaped (lower jaw dropped, front widened) and a large pale gape with a dark
rim and seven dark raker curtains is painted on the front. It has no jaw bone, so the mouth is open all the time, not
only when it cruises slowly near the surface; making it open and close would need a jaw bone in the rig. 5056 triangles.

Male sea goldie: not done. The model is one mesh per species, so a male would be a second model (magenta body, long
third dorsal spine, lyre tail lobes) with its own `SPECIES_MODELS` id and a per-shoal choice in the cast. The cast
cannot yet pick a model per individual.

Verification note: the full `npm run verify:marine` stops at thresher-shark on main for a reason unrelated to these
models; the new ones pass when run alone.

## Batch v13: the bottom-dwellers

Five more species leave the generic reef-fish model: the stonefish, leaf scorpionfish, giant frogfish, crocodilefish and
flying gurnard. Each is built on the shark-style loft kit (the shared lips and leaf-shaped fins are in
`scripts/art/species/bottom-kit.ts`) and checked in the studio against Wikimedia Commons photos (categories for each
species; shape, colour and markings only, nothing traced). All are `bottom` stances (`bottom(.03)` over the seabed) and
their motion is long stillness with short shuffles. Budgets: under 8000 triangles and 340000 bytes.

| Species | Model | Motion | Triangles | GLB bytes |
|---|---|---|---|---|
| Stonefish | `stonefish` | lies still 24 s of every 40, then shuffles | 6966 | 159020 |
| Leaf scorpionfish | `leaf-scorpionfish` | perches, rocks and drifts a short way | 5424 | 123784 |
| Giant frogfish | `giant-frogfish` | sits long, walks a short way | 5230 | 119680 |
| Crocodilefish | `crocodilefish` | lies flat, crawls on | 5776 | 130980 |
| Flying gurnard | `flying-gurnard` | walks slowly, stops often, wings held out | 6250 | 139744 |

Review notes (studio renders and the app's `/inspect` close-up; only the gurnard and the frogfish were seen on the island):

- Stonefish: heavy, lumpy body (a noise bulge along the back), dorsal spines of uneven height, mottled colour. The
  mouth is a thin dark line and barely reads; the colour is blotchy rather than lichen-like.
- Leaf scorpionfish: thin, deep body under a ragged crest of five overlapping dorsal lobes, which is what makes the
  leaf outline; yellow with brown blotches (the pink, white and black colour forms are not made). The crest is lobes, not
  one torn sail.
- Giant frogfish: round orange body, upturned mouth, lure on a stalk, hand-like pectorals. The lure is a plain bulb.
- Crocodilefish: flat, wide head with ridges, raised eyes with a fringe of short lappet flaps (they read a little like
  eyelashes), pectorals held out flat. The tail bars and the body bars are soft.
- Flying gurnard: boxy head, cheek spine, nape spike, and two big wings (a leaf-shaped fan each, rays as colour stripes,
  spots, blue rim). The wings barely flap: a burst check (`verify:marine`) fails if wings flap more than the tail sweeps,
  so their flap is almost nothing and they just sway with turns.
- The flying gurnard's, leaf scorpionfish's and giant frogfish's back colours are warm, so the frogfish and leaf
  scorpionfish now count as vivid backs (`marine-vividness.ts`).

## Batch v14: four more rays

Four ray species leave the generic manta stand-in: Munk's devil ray, the marbled ray, the giant guitarfish and the marbled
electric ray. Each follows an existing ray build (no new rig): the devil ray is the reef manta's winged sheet
(`buildManta`, `MantaLook`) with its own colours; the marbled ray and the electric ray are the southern stingray's
sheet with a round outline and a finer mesh to carry a marbled back; the guitarfish is the sawfish's shark-style
loft and rig with a wedge head in place of the saw. Checked in the studio against Wikimedia Commons photos (the
categories for each species or genus; shape, colour and markings only, nothing traced). Budgets: under 8000
triangles and 340000 bytes.

| Species | Model | Motion | Triangles | GLB bytes |
|---|---|---|---|---|
| Munk's devil ray | `munks-devil-ray` | quick wingbeats in open water, glides, leaps clear of the surface now and then (`manta-leap`) | 3092 | 82336 |
| Marbled ray | `marbled-ray` | ripples along the disc, glides low over the bottom, settles to rest | 6320 | 147632 |
| Giant guitarfish | `giant-guitarfish` | slow sweeps of the tail close over the sand, settles now and then | 4168 | 108604 |
| Marbled electric ray | `marbled-electric-ray` | lies still for long spells, paddles a short way | 5368 | 127956 |

The marbled ray, guitarfish and electric ray are `bottom` stances; the devil ray is `open`. The marbled ray and the
electric ray have `character` roles (not big, not in a group). The guitarfish is drawn as a shark would be
(`BODY_SHAPES` 'shark', as the sawfish is: a ray that swims with a shark's tail). `verify:marine` does not run on this
base past the thresher shark (fixed in PR #39), so these four were run through a copy of it limited to them.

Review notes (studio renders; the app's `/inspect` close-ups):

- Munk's devil ray: the manta's planform, so the silhouette is a manta's, not a mobula's narrower, more swept wing.
  Smoky purple-grey back darkening to the tips and rear edge, white belly with a narrow grey rim; the cephalic fins
  are small.
- Marbled ray: round disc, thick tail with a spine, fold under the tail; near-black back with a pale net. The net is
  vertex colour on the mesh, so its edges are stepped (a finer net needs a finer mesh, which costs triangles).
- Giant guitarfish: wedge head, two tall dorsals set far back, forked tail, pale spots over the back. The spots are
  flat decals. The pectoral fins are small tabs at the rear corners of the wedge, since the wedge itself is the body
  loft; they flap a little.
- Marbled electric ray: soft round disc, small eyes and large spiracles, short thick tail with two small dorsals and a
  paddle-like tail fin (its front edge is straight, so it reads a little like a paddle). The marbling is dark
  reticulation on tan, stepped as the marbled ray's is.

Previews: `docs/art-previews/munks-devil-ray.png`, `marbled-ray.png`, `giant-guitarfish.png` and `marbled-electric-ray.png`
(the same studio framing). All four load, animate and read as their species in `/inspect` (web). They were not looked for
on the island itself.

## Batch v15: the last five

The last five species drawn as the generic reef fish have models of their own, drawn as `docs/animal-models.md` says (traced from
openly licensed photographs of the living animals; measurements and colours only). No species in the catalogue is left on the
three family models, which stay for one added without art.

| Species | Model | Rig | Motion | Triangles | GLB bytes |
|---|---|---|---|---|---|
| Yellowfin tuna | `yellowfin-tuna` | `shark` | stiff body, quick beats of the tail alone | 3465 | 102964 |
| Dogtooth tuna | `dogtooth-tuna` | `shark` | easy passes along the wall, sudden bursts | 3416 | 103696 |
| Ribbon eel | `ribbon-eel` | `moray` | loops along close over the sand, stops often, jaws agape | 2401 | 81936 |
| Spotted garden eels | `garden-eel` | `jelly` | stay in place: each of the seven sways on its own two joints | 3652 | 111972 |
| Common seahorse | `common-seahorse` | `shark` | stays in place: its fins flutter, its head turns a little | 3992 | 140272 |

- The two tunas still swim as the school in the open sea (`SCHOOL_SPECIES`, `tuna-school.ts`): their models are for the close-up
  and "See in 3D". The school's own small fish (`tuna-geometry.ts`) took the yellowfin's yellow sickles and finlets and its band
  of gold, at the same number of triangles.
- The ribbon eel is a grown male (blue; the young are black, the females yellow). Its mouth is drawn open and the rig's jaw only
  opens it a little more with each breath.
- The garden eels are one model: seven eels on seven of the jellyfish rig's eight arms (hinged at the sand and half way up; no bell to
  pulse), on a patch of sand that fades out at its edge.
- The seahorse uses the shark rig's names for other parts: its dorsal fin is on `TailUpper` (which sweeps from side to side), the
  seagrass leaves on `Dorsal`, and the spine's bones run up its trunk from the foot of the stem to its head.
- The garden eels and the seahorse are the reef's own animals (`reef-life.ts`, `rooted`): see `docs/marine-navigation.md`.

## Batch v16: ten that borrowed a relative's body

Ten species drawn until now with a look-alike's model have their own, traced from openly licensed photographs as the last were
(`docs/animal-models.md`). What tells each from the animal it borrowed:

| Species | Model | Borrowed | Told by | Rig | Triangles | GLB bytes |
|---|---|---|---|---|---|---|
| Epaulette shark | `epaulette-shark` | whitetip reef shark | the white-ringed eyespot over each pectoral, dark spots, fins like legs | `shark` | 3898 | 121928 |
| Brownbanded bamboo shark | `brownbanded-bamboo-shark` | whitetip reef shark | broad faint bands, white barbels and gill slits, two equal dorsals | `shark` | 3898 | 120560 |
| Bowmouth guitarfish | `bowmouth-guitarfish` | southern stingray | the round shovel of a head, thorn ridges, tall dorsals, white spots | `shark` | 4836 | 147632 |
| Giant grouper | `giant-grouper` | goliath grouper | plain slate grey, golden fins crowded with black spots | `shark` | 3374 | 133260 |
| Potato cod | `potato-cod` | goliath grouper | pale grey with big, dark, ragged ovals; dark pectorals | `shark` | 3374 | 140108 |
| Chevron barracuda | `chevron-barracuda` | great barracuda | slimmer; eighteen even, bent bars, no blotches | `shark` | 3180 | 111344 |
| Circular batfish | `circular-batfish` | longfin batfish | rounder, shorter fins, yellow edged black; dark flecks, no blotch | `shark` | 3288 | 108172 |
| Green moray | `green-moray` | giant moray | one plain green, a small head, a hump running into a tall fin | `moray` | 2262 | 83584 |
| Wolf eel | `wolf-eel` | giant moray | a huge pale domed head, thick lips, round fans of pectorals, eyespots | `moray` | 2494 | 145160 |
| Banded sea krait | `banded-sea-krait` | (none: it was not on the islands) | black bands on sky blue, a black and yellow head, a paddle tail | `moray` | 2356 | 81808 |

- The green moray, the wolf eel and the krait share `eel-kit.ts` (the body with lips that open, the mouth, the eyes, the folds of fin).
- The epaulette shark walks: its pectorals row one after the other as it goes (the rig's `row`). Its pelvics have no bones of their own and
  stay still.
- The krait, a snake, is drawn a little stouter behind the head than life, or it would be a thread on the map. It breathes at the surface.
- The green moray and the wolf eel live in dens (`reef-life.ts`), and are drawn as long as the giant moray, whose dens they use.
- The longfin batfish's model (`batfish`) is no longer drawn for any species in the catalogue.

## Batch v17: the octopuses, cuttlefish and squid, and the nautilus

Nine cephalopods: six drawn until now as the day octopus or the giant cuttlefish, three that were not on the islands at all.

| Species | Model | Told by | Rig | Lives | Triangles | GLB bytes |
|---|---|---|---|---|---|---|
| Giant Pacific octopus | `giant-pacific-octopus` | a brick-red tent, wrinkled skin, a huge baggy mantle, horns, coiled arms | `octopus` | reef: walks | 4142 | 156672 |
| Blue-ringed octopus | `blue-ringed-octopus` | electric blue rings on ochre, a lemon of a mantle, short arms | `octopus` | reef: walks | 3840 | 157520 |
| Mimic octopus | `mimic-octopus` | very long arms banded brown and white, eyes on horned stalks | `octopus` | reef: walks | 3670 | 137812 |
| Coconut octopus | `coconut-octopus` | sitting in half a coconut; dark veins, blue-white suckers | `octopus` | reef: walks, never jets | 3864 | 158460 |
| Broadclub cuttlefish | `broadclub-cuttlefish` | zebra bars on buff, very broad drooping arms | `cuttlefish` | reef edge: hovers | 3632 | 127096 |
| Flamboyant cuttlefish | `flamboyant-cuttlefish` | purple, white and yellow, flaps, magenta arms; stands on two of them | `cuttlefish` | reef: walks | 3568 | 120256 |
| Bigfin reef squid | `bigfin-reef-squid` | one clear fin all round a glassy, wine-red bullet | `cuttlefish` | open water, in twos to fours | 3184 | 111284 |
| Bobtail squid | `bobtail-squid` | round, huge silver eyes, fins like ears, a net of green and blue | `cuttlefish` | open water, close over the bottom | 3380 | 146368 |
| Chambered nautilus | `chambered-nautilus` | a coiled, striped shell, a hood, many thin tentacles | `jelly` | open water, shell first | 3140 | 114060 |

- `cephalopod-kit.ts` has an octopus's parts (arms laid along a line, the skirt of web, the head and mantle, eyes, flaps of skin), `cuttle-kit.ts` a cuttlefish's or squid's.
- The nautilus's model faces the way it goes: its shell's back is at +Z and its tentacles trail. Its tentacles are on the jellyfish rig's arms; the bell, which is its
  shell, never squeezes. No clean side view of a living *Nautilus pompilius* was found among the open photographs, so its body is traced from a Palau nautilus
  (*N. belauensis*), and its stripes from *pompilius* shells.
- The flamboyant cuttlefish has the cuttlefish's rig and the octopus's way of life (`reef-life.ts`).

## Parts for swimming and for the special moves (December 2026)

Bones and rig settings added so that every animal swims as its body does and can make its own move ([animal-moves.md](animal-moves.md)):

- **Median fins.** Triggerfish, boxfish, puffers, the trumpetfish, the seadragons and the seahorse have bones along their back and belly fins (`fish.ts`), so a ripple
  runs along the fin while the tail is held still.
- **Disc rims.** The southern and marbled stingrays and the ribbontail have a ring of bones round the disc: the whole edge ripples. The electric ray has none, for it holds its disc stiff.
- **A trigger that locks.** The four triggerfish are modelled with their first dorsal spine half up (`ridge({ erect })` in `fish.ts`) on a bone of its own: the rig (`sail` in
  `src/lib/marine-rigs.ts`) keeps it folded, and snaps it up for *trigger-lock*.
- **Puffing up.** The porcupinefish and the starry puffer swell from the middle out (`puff` in the rig): how much wider and how much deeper they get.
- **Burrowing.** Garden eels shorten into the sand rather than sinking whole through it (`burrows`).

`scripts/art/motion/motion-view.ts` plays any act on any animal and lays it out as a strip of frames, between the surface and the bottom.
