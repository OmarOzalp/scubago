# Island explorer

The diver's archipelago full screen: every island they have found, in one ocean, to sail
between, zoom in on and look around ([One ocean](#one-ocean)). It opens with a tap
anywhere on the Home card's island that isn't an animal (a tap on an animal still opens
its page), or from the card's expand button at its top right ("Explore your ocean": on a
phone a round 44 pt chip with the expand icon, on a website a small panel reading
"Explore"), once an animal swims there or small life lives on the reef, and closes with
✕. A screen reader has the whole island as one button ("Explore your islands") instead
of either. The one-time tip over the card says both ways in: "Tap an animal to meet it,
or the water to dive in." The card's tap is an invisible floor far below the seabed
(`TapAnywhere`), so any animal's tap target is hit first; a press that moves more than
`TAP_SLOP` is a drag or the page scrolling, not a tap. (It is not the **Explore** tab, which is the map of dive sites.)
The islands, their animals and their behavior are Home's: the explorer draws the same
`SanctuaryScene`, with every island in it, its own camera, water that reaches past every
edge of the screen, and the reef's small life, too small for the card ([Macro life](#macro-life)). The route is
`src/app/explore.tsx`; the camera maths, the gestures and every tunable are in
`src/lib/explorer-view.ts` (`EXPLORER`); the camera itself is
`src/components/home/three/explorer-camera.tsx`.

## Using it

| To | Touch | Mouse (web) | Buttons |
| --- | --- | --- | --- |
| Look closer or farther | Pinch, about the fingers, to any zoom in between | Wheel (or a trackpad pinch), about the pointer | **+** and **−** (1.6× a press; **+** over the island's land heads for its animals: [Zooming toward life](#zooming-toward-life)) |
| Look closer at a spot | Double tap with one finger (2×; on the island's land, toward its animals) | Double click | |
| Look around | Drag (let go fast to glide on), with one finger or several | Drag | |
| See the whole ocean again | Double tap when all the way in | | **⌖** "Show the whole ocean" |
| Go to another island | Drag across the water to it | Drag | Its name under the label ("Kelp Forest. Sail there") |
| Revisit a discovery | Tap the animal | Click it | |
| Find the reef's small life | Tap its home (a sea fan, a starfish…) to zoom in on it, then tap the creature | Click | |

It opens all the way out: the whole ocean and every animal in view, the water filling
the screen. Pinch in from there to see the smaller things, and back out: between all
the way out and all the way in, the zoom is wherever the fingers leave it. Pinched past
either end, it stretches a little and springs back. A hint
("Pinch or double-tap to look closer · drag to look around") shows for five seconds,
with a second line when small creatures live on the reef ("2 small creatures live on
the reef: zoom in close to find them").

## One ocean

![The explorer on a phone: opened at the Coral Reef, sailed to the Kelp Forest, the whole archipelago, and opened at the Kelp Forest](art-previews/explorer-archipelago.png)

Every island found so far lies in one ocean, at its own place (`ISLAND_PLACES` in
`src/lib/archipelago.ts`), in a chain running north to south: the Kelp Forest 23 units north of
Home's Coral Reef, the Volcanic Pinnacle 11.5 north of it, between them, the Mangroves &
Seagrass 12 to the south and the Shipwreck 24 to the south, each a little to one side of the last. They are far enough apart that each
island's swimming area (at the last level) has water of its own, and they stand together on one
shallow bank, with sandbars and small cays between them and the deep blue off its edges
([The bank between the islands](archipelago.md#the-bank-between-the-islands)). A chain suits a phone
held upright: all the way out it shows every island larger than a cluster would. Each island's animals swim around it as on Home (each island runs its own
simulation, in its own frame), and the water around each is its own: tropical turquoise
around the reef, cold green around the kelp, clear cobalt around the volcano, warm teal
around the mangroves, blending
across the open sea between them ([Island ocean](ocean.md#islands-in-one-ocean)).

- **Where it opens.** On the island chosen on Home (`/explore?island=kelp-forest`; Home's
  unless another is named), as the explorer would open on that island alone: its whole
  swimming area on screen (`islandView`), looked at where Home's card looks at it,
  `CARD_FOCUS_Z` (0.3 units) toward the viewer of its middle (`cardCamera` in
  `steering.ts`), so as the explorer fades in over the card the island stays where it
  was above the middle of the picture: within a point of it on phones at every level
  (`explorer-opening.test.ts`; it used to drop 7 to 10 points). The pan limits and the
  whole ocean's view are centred there too. If the collection is still loading as it opens,
  it moves there once the islands are known, unless the view has already been moved
  (`open`). On a tall phone that view is tall enough to show the next island too.
- **Getting between them.** Drag across the water, or press an island's name under the
  label (one button per island, with its area's coloured dot) to sail there (`visit`).
  The middle of the view may go anywhere between the islands, and around each as far as
  it could around an island alone (`panLimit`).
- **The label** names the island the view is over (`nearestIsland`, heard through
  `near`), or "Your archipelago" in the open sea between two (nearer one than the other
  by less than `between`, 30%, of the way across). Screen readers hear it change; the
  island's button is marked selected.
- **All the way out** (and **⌖**) shows every island's swimming area at once. Pulled back
  that far, the sea is seen as from high above: the waves' glints gather into drifting wind
  patches and whitecaps fleck the deep water (`uOceanCalm`, between the zooms in `CALM` in
  `explorer-camera.tsx`, relative to all the way out), and closing in on an island brings the
  waves back ([The sea from high above](archipelago.md#the-sea-from-high-above)).

With Home's island alone, the explorer is as it is over that island among others: the same
zoom range, limits and opening view.

## How it works

**The view.** A view is the point on the water in the middle of the screen (x, z) and
the zoom, in screen points per world unit. The camera keeps Home's angle (from 12 units
up and 6 toward the viewer, looking 0.15 below the water's level: `cardCamera`) and moves
over that point. Looking down at an
angle foreshortens the water's depth, so a drag up the screen covers
`depthStretch` (about 1.115) times the water a drag sideways does; the gestures use it
so the water under the fingers stays under them.

**All the way out, and in.** All the way out is where it opens: the swimming area and
`frame` (0.6 units) of water around it in view, so every animal is on screen, whatever
the island's level. All the way in, the screen's shorter side spans `closest` (1.1
units): close enough to find the reef's small life, a nudibranch a sixth of a phone's
width.

| Screen | Level | Zoom range (pt/unit) | Water across × deep, all the way out |
| --- | ---: | --- | --- |
| Phone, 390 × 844 | 1 | 35 – 355 (10×) | 11 × 26.5 units |
| Phone, 390 × 844 | 6 | 30 – 355 (11.8×) | 13 × 31.3 units |
| Tablet, 1180 × 820 | 6 | 79 – 745 (9.4×) | 14.9 × 11.5 units |
| Laptop, 1440 × 900 | 1 | 102 – 818 (8×) | 14.1 × 9.8 units |

The Home card shows the island at 31 pt per unit (`SCENE_CAMERA`), so a phone opens
about as the card frames it, taller, and zooms in about ten times.

**Water to every edge.** A tall phone all the way out sees far more depth than the
Home card's water covers (it stops at `OCEAN.waterExtent`, 8.6 units, which the card's
view never reaches past, and fades its top and bottom into the card). So in the
explorer the water reaches `reach` (18 units) each way from every island's middle, the
deep floor under it, and there is no haze: open water runs to every edge of the
screen at every zoom, and the view never goes past it. A wider screen (a tablet on its side, a
laptop) all the way out over several islands sees farther across than that, so there the water
reaches as far across as it does, and `spare` (10%) more for a pinch to stretch past it, never
farther than `farthest` (48 units; `waterReach`). The Home card's own water is unchanged.

**How far across.** Around an island, the middle of the view may roam until the view's
edges are `margin` (2 units) past the swimming area, or at the water's edge if that is
nearer (`panLimit`): an animal at the edge of its range is in full view, and a phone
zoomed in a little can move up and down as well as across. With more than one island,
it may also go anywhere between them.

**The fingers.** The explorer follows the fingers themselves, from the first touch
(`touch`, every time any finger moves, lands or lifts), rather than waiting for a
pinch or a drag to be recognized and then catching up in a jump:

- Their middle drags the water and their spread zooms about it. The new view is found
  in one go, keeping the water that was under their middle under it at the new zoom,
  and only then kept inside the limits (`followFingers`), so the limits of the old zoom
  never stop a move the new one allows.
- The fingers' moves are followed when the camera next draws, all together. On the web
  each finger's move comes as an event of its own: followed one finger at a time, a
  pinch near the edge could zoom out halfway, meet the edge's limit there (it draws in
  as the view zooms out), and leave the water slipping under the fingers. Phones send
  every finger's move at once.
- When a finger lands or lifts, the fingers' middle jumps, so the view stays exactly
  where it is and carries on from there.
- Pinched past all the way in or out, the zoom stretches on (`stretchZoom`), giving less
  the farther the fingers go, to `stretch` (1.25×) at most; out past all the way out,
  never so far that the water stops filling the screen. When the fingers lift it eases
  back to the limit, about where they were. A finger landing as it springs back catches
  it there, and the fingers carry on from that zoom without a jump.
- A double tap is two quick taps with one finger (each down no longer than `tapTime`,
  300 ms, moving no farther than `tapSlop`, 10 pt, the second within `tapGap`, 300 ms,
  and `tapNear`, 40 pt, of the first). The explorer tells it apart from the other
  touches itself. A tap gesture from the gesture library counted any touch under half a
  second as a tap, pinches included, however far the fingers moved: two quick pinches
  to zoom out were a double tap, and zoomed back in twice as close.
- Fingers closer together than `pinchFloor` (12 pt from their middle) only drag: real
  fingers are never much closer, and at that size a wobble would snap the zoom.
- Let go of a single finger moving fast (over `flick`, 250 pt/s, measured over its last
  `sample` 100 ms, and only if it hadn't stopped) and the view glides on at that speed
  (at most `topSpeed`, 2,500 pt/s) and slows (`friction`). Nothing glides after a
  pinch, or after a touch the system takes away.

A drag and a pinch gesture are still attached, but only to claim the touch once it
moves or spreads, so that looking around never also taps an animal. There is no tap
gesture.

**Tap targets.** Slender animals have invisible tap targets at least 28 pt across
(`MIN_TAP`, see [island navigation](marine-navigation.md#a-growing-ocean)). In the
explorer they keep that size on screen at any zoom (`tapScaleAt`), so close up they hug
the body instead of covering its neighbours. The explorer tells them its zoom only when
a move ends (the fingers lift, an eased move settles; the mouse wheel as it turns), so
the island is never re-drawn by React in the middle of a pinch, which on a phone would
stall it. A press that moves more than `TAP_SLOP` (8 px) is a drag, not a tap.

**Buttons and taps.** Buttons and double taps ease to their goal (`ease`, the zoom eased
in log space so it feels even); a finger coming down stops any glide or eased move
where it is. The mouse wheel zooms at once, about the pointer (`zoomAt`).

### Zooming toward life

**+** zooms in about the middle of the screen, and a double tap about its spot; but when
that spot is over an island's dry land (the explorer opens with the middle of the screen on
the island), zooming there gave the palms and the lagoon while the animals swam off the
screen. So there the zoom heads for life instead, bringing it to the middle of the screen
(`lifeNear`, asked through `lookForLife`; zooming in by `f` about a point `f / (f − 1)` times
as far from the middle as the life brings the life to the middle):

- Of the animals wholly on screen (each island's swimming says where its animals are drawn,
  at the water's level where they are seen, `animalsSeen`; one deep in a dive does not
  count), the one whose view, zoomed in with it in the middle, has the most of them wholly
  in it; of those with as many, the nearest the spot. (The nearest animal alone was tried
  first: it is mostly the reef's octopus by the shore, and zooming about it was no better
  than about the middle. Zooming about the animal, so that it stayed where it was on screen,
  was tried next: it kept the most of them on screen, but the island still filled most of it.)
- With none on screen, the reef's edge nearest the spot: out from the island's middle
  through it, to `ring` (1.6 units) off the shore.

Over the reef and its lagoon (where the small life is found), and over the open water, a
zoom goes where it is asked, as before. **−** zooms out about the middle as before. Never
while a finger is down: then it is the fingers' zoom. Pinch and the wheel are unchanged;
held still (Reduce Motion) it jumps.

Measured from the Coral Reef's island view on a 390 × 844 phone, two presses of **+**, 40
trials 7 s apart (`zoom-life.ts` in the review's scratch): with the demo log's cast at level
1, at least two animals wholly on screen in 39 of 40 trials (17 before; 3.5 on average, 1.6
before); at level 5, 39 of 40 (24; 3.4 against 2.1); with a cast of six big bodies and two
turtles and rays, 16 of 40 at level 1 (none before; 1.3 on average against 0.13) and 21 of
40 at level 5 (7; 1.6 against 0.75). Big bodies are hard to have *wholly* on screen at that
zoom (a whale shark is 2.8 units long, the screen 4.7 across).

### Its animals

Each island's animals swim as on Home, with three things of the explorer's own
(createMarineMotion's options, passed by `MarineSwimmers` from `SanctuaryScene`):

- **A taller frame** (`frameZ`, `explorerFrameZ`): the explorer has no haze, so the frame
  the animals keep to may be taller than the card's, whose top and bottom fade into it:
  1.3 times the level's, but never taller than the last level's, which keeps every island's
  water its own. The islands lie 12.4 units apart up and down the chain, and two last-level
  frames reach 11.35 of that; every cay and rock of the bank lies outside every frame (0.23
  units at the nearest). At every level that is the last level's height: the first level's
  frame is a fifth taller, the last's unchanged. At 1.3 times unclamped, neighbours' frames
  would meet from the second level and take in cays from the fourth (`explorer-frame.test.ts`).
  The clear view the animals keep to is the frame's own oval (no haze to squeeze it:
  [The clear view](marine-navigation.md#the-clear-view)).
- **Centred on the island** (`focus` 0), as its camera is, rather than where the card's camera
  shows the swimming.
- **What its camera shows** (`view`: `shows` in `ExplorerScene`, `shownWater` and
  `islandShown`, one object written over): a newcomer swims in from out of the screen as it is
  now, along the nearest way round with somewhere out of sight; with nowhere (the whole
  archipelago in view) it rises into view where it lives, out of the deep. Before, the explorer's
  newcomers started just past the *card's* view, which in the explorer is on screen: in the
  3-island overview and from the neighbouring island all six measured popped in at full
  opacity in plain view; now none do (a copy of the review's `camera/arrive.ts`).

How much of their visible time the animals spend along the frame's straight top and bottom
edges, and in its outer tenth (a copy of the review's `camera/edge.ts`, 240 s, the Coral Reef
alone): at level 1, 11% and 38% for six big bodies, 12% and 29% for eight reef animals
(26–32% and 48–54% before); at level 5, 20% and 42%, 9% and 31% (14–25%, 36–52%). Among
the archipelago's other islands (their bank under the water) the big bodies keep nearer the
frame: 26% and 51% at level 1, 39% and 68% at level 5 (40%/67% and 41%/64% before). The
plan's 10% and 25% are not met: the steering decides it (`marine-motion.ts`), and the deep
water the big bodies keep to lies near the frame's sides and corners, cut off up and down
the chain by the bank.

**Clearance among the islands** (`SWIM_SCENE=explorer npm run verify:swim`): each island
among the other four, over their bank and open sea's floor, with the explorer's frame, focus
and a phone's opening view; the other islands' land and the bank's cays and rocks count as
land. It does not come out clean, before or after this frame: the bank's shallow saddle runs
up and down the chain from each island's platform (0.2 to 1.3 units deep from 5 units out),
where the biggest bodies held at the frame's bound (1.13 of it) ride over water too shallow
for them, and bodies held at its sides reach the bank's rocks. The full sweep (120 s of
every model, about 1.1 million samples) finds 92 samples clipped and 139 on land at 60 steps
a second, 84 and 140 at 30, 81 and 156 at 20; with the explorer as it was, 46 and 137 at
60. In one-minute sweeps: 36 clipped and 53 on land as it was (the level's frame), 65 and 67
with the taller frame, 27 and 44 with the level's frame passed as the explorer's own. At
most 0.5 units deep. The fix is the steering's (keeping a body out of water too shallow for it at the
frame's bound, and the bank's rocks in what it steers round); see Known limitations.

### Under the demo banner

The explorer is the window's size, not laid out by what is around it, so that its scene is
never resized by a tab bar or a page; but the demo log's banner lays every screen out below
it, and the explorer's bottom, with its zoom and locate buttons, ran off the screen by the
banner's height (81 pt on a phone, where it wraps; 53 on a laptop). The demo frame tells
screens its banner's measured height (`DemoBannerHeight` in `demo-banner.tsx`, 0 with no
banner), and the explorer takes it off the window's (`useWindowSize`, which still gives
0 × 0 while a page opened at `/explore` hydrates, then the real size). Measured on the web
export, `/explore` loaded directly with the banner: every control wholly on screen at
390 × 844 and 1280 × 800, the canvas 390 × 763 and 1280 × 747 (before: the locate button
off the bottom at both, the zoom-out button too on the phone).

**Drawing.** On the web, as on a phone, the canvas draws at the screen's own sharpness up to
2 pixels a point, the quality governor stepping it down to 1.25 on a browser that cannot keep
up (`webDpr` in `scene-canvas.tsx`; it was a fixed 1.25, soft on a phone's browser:
[island-performance.md](island-performance.md#the-web-canvas-at-the-screens-sharpness-december-2026)).
The canvas draws continuously while the animals swim. When they are still
(Reduce Motion, or still loading) the island draws only on demand, so the camera asks
for a frame on every move, and keeps asking while a glide or an eased move settles.
Home's own island pauses while the explorer is open (its screen loses focus). The
explorer's larger water is about 8,700 vertices against the card's 2,058, and its
seabed 3,264 against 2,880 (2,400 round the other islands); with the Kelp Forest too, about 14,900
and 9,200; with the Volcanic Pinnacle as well, 15,600 and 10,500; with the Mangroves & Seagrass,
19,200 and 13,400; with all five islands, 22,300 and 16,000 (the seabed finer over the bank). The
wider water of a tablet on its side, with all five, is about 46,200 and 22,500; of a 1920 × 1080
screen, 55,200 and 25,000 (it reaches `farthest` there, with no room to spare for a pinch).

**Only what's in view.** Off screen, animals rest (`view-cull.ts`, `onScreen`: a point's place on
screen as the camera last drew, with a margin):

- An animal more than a body length past the screen's edge isn't drawn and its skeleton isn't posed
  (`AnimatedMarine`); its swimming goes on, so it is where it should be when it comes back.
- An island none of whose water is on screen (its swimming area and 2 units around it) stops its
  simulation altogether (`MarineSwimmers`): its animals and school wait where they are, and its kelp
  stops hearing about them. Zoomed in on the Kelp Forest, the reef's animals cost nothing.
- The kelp is culled with the rest of the scene (its bounds padded a unit for the sway).

Measured in the web harness with four animals at each island: all the way out, 6 of 8 drawn (the
others diving); zoomed in on the Kelp Forest, 3; on the reef, 2. The Home card is unchanged, but for
an animal waiting out of frame to arrive, which now rests until it swims in.

## Macro life

The reef's small life: every macro species in the catalog has a creature that lives in
a home of its own on the shelf, near the beach where the water is shallow enough to
see it. Like the island's animals, only the diver's logged species are there. They
are too small for the Home card, so they are drawn only in the explorer
(`src/lib/macro-life.ts`, `src/components/home/three/macro-life.tsx`).

| Species | Home | What it does |
| --- | --- | --- |
| Anna's chromodoris | A low rock grown with an orange sponge | Crawls slowly round the rock's top, its gills swaying |
| Pikachu nudibranch | A rock tufted with hydroids | Crawls round the rock's top the other way |
| Spanish dancer | A sandy patch scattered with coral rubble | Crawls a slow loop, the frilled edge of its mantle rippling |
| Pygmy seahorse | A sea fan | Sways with the fan; pinker than the fan, and only just findable |
| Ornate ghost pipefish | A feather star on a rock | Hangs head-down beside it, drifting |
| Harlequin shrimp | A blue starfish | Waves its great petal claws |
| Peacock mantis shrimp | A burrow ringed with rubble | Comes out to look about for 7 s, then backs in for 6 |
| Caribbean spiny lobster | A rock ledge | Peers out from under it, sweeping its long antennae |
| Christmas tree worm | A coral head | Seven worms, each now and then snapping into its tube and unfurling again |
| Giant clam | A bed of coral rubble | Its mantle breathes; every half minute it half-closes, then opens |

**Where.** Each home is at a fixed angle around the island and reach out on the shelf
(`HOMES`), moving out as the island grows. Every home stays clear of the corals, the
reef rock and every moray den (and the moray resting half out of it, along the coast),
octopus rock and anemone, even if all of them are on the island at once, and clear of
the islets and of each other at every level. The
camera side of the island is the most crowded, so the homes there sit nearer the
beach.

**When.** Homes show at every zoom, as a hint of where to look. The creatures fade in as
the explorer zooms from `MACRO.appear` (100 pt per unit) to `MACRO.clear` (150): on a
phone, three presses of **+** or two double taps. The thresholds are in screen terms, so
a creature is the same size on screen whenever it appears, on any device.

**Tapping.** From farther out, a tap on a home eases the view over to it and in, to 240
pt per unit, with the creature in the middle. Once the creatures are in view, a tap on
one (or its home) opens its page. Tap targets keep at least 28 pt on screen.

**Drawing.** The creatures and their homes are built in code from a small kit of tubes,
lathes and lumpy blobs (`macro-shapes.ts`, `macro-creatures.ts`), flat-shaded with one
color per face like the island's other low-poly props. They take on the water like the
reef's rocks and anemones; the creatures take on less of it, so they stay bright. All
ten together are about 10,700 triangles (6,900 in the lite quality for software
renderers) in at most 35 meshes, drawn only in the explorer. Their motion is cheap: parts
turning or sliding, and a few hundred vertices on the Spanish dancer's mantle.

**On Home.** Logging a macro species shows "New on your reef: Pygmy Seahorse. Go full
screen and zoom in close to find it" where an arriving animal would swim in. A
collection of only small life still opens full screen (the button, or a tap on the
island), and the card says the creatures live on the reef, too small to see from there.

## Accessibility

- Every gesture has a button: zoom in, zoom out and show the whole ocean, each 44 pt
  with a label. Close is a labelled button too.
- With Reduce Motion on, the animals hold still as they do on Home, buttons and double
  taps jump to their goal instead of sweeping, nothing glides, and the hint disappears
  instead of fading.
- The scene is one labelled image for screen readers, as on Home; its description adds
  how to look closer and around, and how many small creatures live on the reef.
- The reef's small life holds still with Reduce Motion, like the animals, in a pose
  that shows every creature: the mantis shrimp out of its burrow, the worms out of their
  tubes, the clam open.

## Tuning

| `EXPLORER` | Default | What it does |
| --- | ---: | --- |
| `reach` | 18 | How far the explorer's water reaches from the island's middle (units, each way) |
| `spare`, `farthest` | 1.1, 48 | On a wide screen, the water reaches as far as the view does all the way out, this much more (×), up to `farthest` (units) |
| `edge` | 0.3 | How close the water's own edge may come to the screen's (units) |
| `frame` | 0.6 | Water around the swimming area all the way out (units) |
| `margin` | 2 | How far past the swimming area the view may roam (units, up to the water's edge) |
| `closest` | 1.1 | Water the shorter side spans all the way in (units); lower to zoom closer |
| `step`, `doubleTap` | 1.6, 2 | Zoom per button press, and per double tap (×) |
| `ring` | 1.6 | Over an island's land with no animal on screen, a zoom heads for the reef's edge this far off the shore (units) |
| `stretch` | 1.25 | How far past the zoom limits a pinch stretches before springing back (×, at most) |
| `tapTime`, `tapSlop` | 300, 10 | A tap: one finger, down at most this long (ms), moving at most this far (pt) |
| `tapGap`, `tapNear` | 300, 40 | A double tap: the second tap within this long (ms) and this far (pt) of the first |
| `ease` | 6 | How quickly a button's or double tap's move settles (1/s) |
| `friction` | 4.5 | How quickly a glide slows (1/s) |
| `flick`, `topSpeed` | 250, 2500 | Slowest release that glides, and the fastest glide (pt/s) |
| `sample` | 100 | How far back the release speed is measured (ms) |
| `pinchFloor` | 12 | Fingers closer than this (pt from their middle) only drag |

## Verifying

```sh
npx jest src/lib/__tests__/explorer-view.test.ts src/components/home/__tests__/explore-screen.test.js
```

The tests cover:

- opening all the way out with the whole swimming area in view and water to every edge,
  on phones (levels 1 and 6, tall and short), tablets and laptops;
- panning and zooming about a point, and the limits;
- one finger keeping the water under it, move by move;
- two fingers zooming with their spread and keeping the water between them as they
  move; fingers almost together only dragging;
- fingers moved one at a time, as the web sends them, counting as one move, so a limit
  met halfway (near the edge) holds nothing back;
- a finger landing or lifting never moving the view, and no glide after a pinch;
- quick pinches in a row never counting as a double tap, however quick, while two quick
  one-finger taps do, about that spot; a finger that drags or lingers, taps too far apart
  in time or place, or a tap then a pinch, doing nothing;
- pinching past either limit stretching with more and more resistance, about the
  fingers, and springing back as they lift; a finger landing as it springs back carrying
  on without a jump; Reduce Motion going straight back;
- a fast release gliding (no faster than the top speed); a slow one, one that stopped
  first, or a cancelled one staying put;
- 400 random multi-finger sessions (drags, pinches, twists, fingers landing and lifting)
  on three screens: after every touch, the water under the fingers is still under them
  unless the water's edge stopped it, the zoom is exactly their spread's (stretched past
  the limits), nothing moved when a finger landed or lifted, and every touch ends back
  inside the limits;
- tap targets hearing the zoom only when a pinch ends;
- buttons and double taps easing in and back out, the wheel, and showing the whole ocean;
- focusing on a spot (a reef creature's home tapped from afar): easing over and in, never
  back out, within the limits;
- every move heard (for on-demand drawing), and Reduce Motion jumping instead of sweeping;
- the screen: starting all the way out, the buttons, tap targets following the zoom,
  closing, no tap gesture attached, and the hint (with its line about small life on the
  reef); under the demo banner, the window less the banner;
- what the screen shows, as an island's animals are told it, matching what the camera draws
  at every height from any island; the explorer's frame height at every level;
- zooming toward life: over the land, the animal whose zoomed view holds the most of them,
  else the reef's edge; over the water, the spot asked; the + button and a double tap bringing
  it to the middle, never zooming out, nor while a finger is down.

```sh
npx jest src/lib/__tests__/explorer-frame.test.ts src/lib/__tests__/explorer-opening.test.ts src/lib/__tests__/archipelago.test.ts src/lib/__tests__/banks.test.ts
```

- no two islands' explorer frames meeting at any level, with a unit of open sea between,
  and no cay's sand or rock in one; 1.3 times unclamped would fail both;
- opened from Home's card, the island within 4 points of where it was on the card above the
  picture's middle, on three phones at every level.

`SWIM_SCENE=explorer npm run verify:swim` (and with `SWIM_CADENCE=30` and `20`) sweeps the
explorer's swimming among the other islands (see [Its animals](#its-animals): it is not clean yet).

```sh
npx jest src/lib/__tests__/macro-life.test.ts src/components/home/__tests__/sanctuary-scene.test.js
```

- every macro species in the catalog having a creature;
- every home in the water on the shelf, clear of the reef's props, the islets and each
  other at all six levels, moving out as the island grows;
- the creatures coming into view only as the explorer zooms in close;
- only logged macro species on the reef, only in the explorer, each opening its page,
  and a tap from afar looking closer.

`npm run verify:ocean` checks the Home card's water (still 2,058 vertices) and that the widest
water a wide screen draws stays within 16-bit indices, and
`npm run verify:underwater` the 28 pt tap minimum at levels 1 and 6.

## Known limitations

- Far out, the open water is the same deep blue all the way to the edge: there is
  nothing out there yet, and no animal swims from one island to another.
- Islands not yet found aren't there at all, not even as a silhouette on the horizon.
- Home's island stays mounted, paused, while the explorer is open, so two GL contexts
  are alive at once.
- The reef's animals pay the small life no attention: a crawling octopus may pass over
  a nudibranch's rock, drawn above it.
- The pygmy seahorse is about 32 pt tall on a phone all the way in: finding it is meant
  to take a moment.
- On the first island a palm frond hangs over part of the ornate ghost pipefish's
  feather star when zoomed all the way in; the pipefish itself stays in view.
- Opening an animal's page from the explorer pushes it above the explorer, and back
  returns to the explorer where it was.
- Among the archipelago's islands the biggest bodies now and then graze or dip into the
  bank's shallow saddle at the frame's top and bottom, and a body held at the frame's side
  can pass through one of the bank's rocks (`SWIM_SCENE=explorer npm run verify:swim`; it
  did before the taller frame too, at the higher levels). The steering's to fix
  (`marine-motion.ts`): a body held at its frame's bound rides over water too shallow for
  it (`HOLD_GIVE`, meant for an islet's shelf at the card's edge), and the rocks are not in
  what it steers round. Capping the explorer's oval at the frame, and not riding over
  shallows in the explorer, were tried and each removed only some of it.
- The animals still spend more of their time along the frame's top and bottom than the
  plan's 10% (11–20% on the Coral Reef alone, more among the islands): see [Its animals](#its-animals).
- The fade from Home keeps the island at the same height above the middle of the picture,
  but the explorer's picture is the whole screen and the card's is at the top of Home, so
  the island still moves down the screen as the explorer fades in.
