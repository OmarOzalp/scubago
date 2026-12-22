# Island explorer

The diver's archipelago full screen: every island they have found, in one ocean, to sail
between, zoom in on and look around ([One ocean](#one-ocean)), and to meet the animals in the
water ([Meeting the animals](#meeting-the-animals)). It opens with a tap
anywhere on the Home card's island that isn't an animal (a tap on an animal still opens
its page: `HOME_TAP`), or from the card's expand button at its top right ("Explore your ocean": on a
phone a round 44 pt chip with the expand icon, on a website a small panel reading
"Explore"), once an animal swims there or small life lives on the reef, and closes with
✕. A screen reader has the whole island as one button ("Explore your islands") instead
of either. The one-time tip over the card says both ways in: "Tap an animal to meet it,
or the water to dive in." The card's tap is an invisible floor far below the seabed
(`TapAnywhere`), so any animal's tap target is hit first; a press that moves more than
`TAP_SLOP` is a drag or the page scrolling. The **Sites** tab opens the map of dive sites.
The islands, their animals and their behavior are Home's: the explorer draws the same
`SanctuaryScene`, with every island in it, its own camera, water that reaches past every
edge of the screen, and the reef's small life, too small for the card ([Macro life](#macro-life)). The route is
`src/app/(tabs)/explore.tsx`; the camera maths, the gestures and every tunable are in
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
| Meet an animal | Tap it, or just beside it: the view follows it with its card | Click it | Its picture in the island guide ("31 logged · 56 to find") |
| Call one in that waits its turn | | | Its picture in the guide's "Waiting their turn" row |
| Find the reef's small life | Tap its home (a sea fan, a starfish…) to zoom in on it, then tap the creature to meet it | Click | Its picture in the guide's "On the reef" row |

Explorer opens on the island selected on Home. With multiple islands, tap the map button or
**View all islands** in the illustrated island switcher for the whole archipelago. When the
camera settles, the switcher moves to the corner and names appear in the water beside the
islands, with logged and total species counts. Tap a name to sail there. A label without
enough room stays hidden. The switcher always lists all discovered islands.

The first three visits show a seven-second hint about meeting animals, zooming and dragging,
or finding small creatures on the reef. It steps aside for the overview, menus and encounter cards.

## Living ocean

Tap the sun or moon in the upper right of an island to open **Ocean settings**.
On the full map, open the island switcher and choose **Ocean settings**.
Day is the default. Pick **Sunset** or **Night** to see the light change without
moving the camera. **Follow local time** uses the device clock, with day starting
at 06:00, sunset at 17:00 and night at 20:00. It needs no location access.

**Ocean sounds** starts off. Each habitat has a bundled loop that plays while
Explorer is visible in the foreground. Zen Mode adds a second layer.
See [Zen Mode](zen-mode.md) for the recordings, credits and rebuild steps.

Plankton, bubbles, birds and butterflies use the water clock, so they stop with
Reduce Motion or a paused ocean. The particles share one draw across the map,
and flying wildlife shares another. At night the coast glows and the birds
and butterflies disappear. Lite mode skips flying wildlife and generates a
quarter of the particle samples. The quality governor can also reduce the
particle count and hide flying wildlife without rebuilding the scene.

## Meeting the animals

A tap on an animal in the explorer meets it: the view glides to it and follows it round its
island, and a card along the bottom shows it. The island guide, one line under the island's
name, shows everyone who lives there and calls in those waiting their turn.

**Animal encounters**

- Tapping a visible animal or choosing Follow in the guide invites a response. A manta can
  loop while feeding, a dolphin can porpoise and a school can scatter and regroup. Zoom in
  to meet the smaller reef animals, including the clam that closes its shell.
- Great whites, humpbacks, orcas, mantas and dolphins try their signature move first.
  A swimmer can spend up to four seconds lining up while its neighbours make room. A
  shallow shelf may require a shorter dip, and a manta can fit one loop instead of three.
  When the landing is blocked, the shark can skim the surface or the whale can arch its
  back. A missed breach leaves the signature available on the next eligible tap.
- Taking the camera back cancels preparation. A committed jump always lands. An animal
  already busy can keep going. Calling one in or arriving from Home only starts the follow.
- When the animal responds, its card names the behaviour for 3.6 seconds, then shows the
  sighting again. The same animal or school gets at least eight seconds of simulation time
  between responses. Pausing freezes that clock. With Reduce Motion on, the card still opens
  and the tap skips the animation.

**Following** (`follow` in `explorer-view.ts`, `FOLLOW`):

- The view springs to the animal, critically damped at 2.5/s: from anywhere on screen it is
  within 11% of the way in 1.5 s, never overshooting. It knows how fast its goal moves, so a
  lapping animal is kept up with rather than trailed.
- It keeps a fifth of the screen's shorter side of lead ahead of the animal, along its heading
  as the screen shows it. The animal swims into the middle of the screen rather than out of
  it, and the lead turns with it.
- A swimmer fills up to 28% of the width or 55% of the height clear of the controls
  and card, subject to zoom limits. The shot widens to 22% or 40% for a display and
  the lead eases away, keeping the launch and landing together. Fixed reef creatures
  keep their original close-up. On a short landscape screen the card uses a single row.
- A followed view may go as far as the water reaches (`waterLimit`), past where a finger may
  take it (`panLimit`). An animal at the edge of its water still comes to the middle. A finger
  landing there carries the view on from where it is, never jumping to the limit, and it
  eases back inside once the finger lifts. The wheel eases it back too, and so does a follow
  that ends on its own: the card closed (`unfollow`) or the animal gone from every island. A
  view already inside the limits is left where it is.
- What is drawn is set on whole pixels of the canvas (the camera tells it the canvas's pixels
  per point). Once the zoom has settled, the coast moves only by whole pixels, so it pans
  without shimmering. What is drawn is never more than half a pixel off the smooth path. Once
  all but there, the zoom is set exactly on its goal.
- While the animal sounds out (deep on a dive, faded), the view holds where it is.
- A finger, a pinch, the wheel or any button stops the follow at once. The card stays until
  it is closed.
- A double tap on the water zooms in, as ever. On or near an animal the taps meet it instead:
  the second tap's meet starts the follow again, which cancels the double tap's zoom, and the
  follow settles on the whole animal again.
- With Reduce Motion on, the view jumps to the animal once: no spring, no lead.
- **Frame rate.** Following draws at the quality governor's touch rate, as a finger does:
  every refresh while the phone has the headroom, and the paced 30 once the JS ladder takes
  its "steady 30" rung (`explorer-camera.tsx`). The swimming steps at the rate drawn.
- **Not a move.** `moving`, and the scene's `busy()`, stay false while following, so the
  idle warm-up of the other islands' programs carries on meanwhile.

**The pose board** (`createPoseBoard`). Each island's swimming (`MarineSwimmers`) answers on
it for where each of its species is now: the group's leader, or the tuna school's middle for
the tuna it shows. The world position is the island's place plus the pose and the dive's
height, the same sums as the "New" tag's. It also says how long the body is (`length`, for the
zoom) and how far it reaches along its heading and across (`halfLength`, `halfWidth`, for the
tap assist), whether it is in sight, whether it is still swimming in, and what it is (`kind`:
a swimmer, the school, or one of the reef's small creatures, `fixed`). The scene puts the reef's
small creatures on it too, each at home on its perch. The explorer reads the animal it follows
every frame into a pose it keeps.

**What a follow costs each frame.** The spring is one function writing into a kept result
(`springStep`); the zoom range and the water's box are worked out once for the screen as it is
(they change only at a resize); the water's limit is written into a kept object; and the island
the view is over (`nearestIsland`, asked on every frame any move takes) is found in one pass. The
view drawn is the one object made each frame, as with every move. With the review's script (Node,
5 islands, level 3) a step while following made 18.8 KB before and 3.3 KB after (at rest 91
bytes); most of what is left is the engine's own boxes for numbers.

**The meet card** (`meet-card.tsx`):

- The animal's drawing and name first.
- The first sighting date and the dive site when available.
- Its rarity and how often it has been logged as two small chips. "On its way" is a third
  chip while one called in swims to the island.
- Two buttons: Species page (`/species/<id>`) and See in 3D (`/inspect?species=<id>`, only for an
  animal with a model of its own: not a school's tuna, nor a small creature).
- A close button.
- Every target is 44 points or more. The card is announced as it opens.
- It is drawn over the water the same in both schemes, like everything over it.
- It reads the collection and changes nothing.
- While it is up, the zoom buttons sit above it and the hint steps aside.

An animal met while on show is featured at its island while the card is up, so its turn does
not end under the camera. One of the reef's small creatures (from the guide, or tapped up close)
is not followed: it stays at home, so the view eases to it once (`fixed`), zoomed in on it as on
an animal followed, and the card comes up.

While the view is on the animal met (following it, or waiting for one called in), the label and
the guide name its island: a follow takes the view out over its water, which may lie nearer the
next island's middle. Once a finger, the wheel or a button stops the follow (the card stays), or
the animal leaves, they name the island in view again, as the switcher's list does (the
explorer says which: `tracked`).

**The island guide** (`island-guide.tsx`):

- A chip under the island's name shows one line for the island in view, such as
  "31 logged · 56 to find". The first number matches Home, including species with an illustration
  only. The second counts the remaining species assigned to this island. Home includes Open Ocean
  and Black Sand Bay. In the demo, the hairy squat lobster is one of the 31 species logged.
- The chip opens rows of pictures with names:
  - **Swimming now:** tap one to follow it. The tuna the school shows are here too.
  - **Waiting their turn:** those swimming off at the end of their turn are among them (`waitingOf`).
    Tap one to call it in. It becomes the island's featured species (`useLineups` takes featured
    species per island), comes on at once, and the casting director's leavers pick who makes way.
    It is featured only once its model is loaded, so it swims in from beyond the view rather than
    fading in where it is. The follow waits (`follow(..., wait)`) until it is in sight in the view,
    or has arrived, and starts there. The card says "On its way" meanwhile. An open-water animal
    called in at the overview can take 20–30 s to arrive (its turn's leaver first swims off, then
    it swims in from beyond the view, the casting director's own pace), and the view waits where it
    is; the follow starting on arrival is what the plan asked for, so this is kept.
  - **On the reef:** the reef's small creatures. Tap one to be taken to it, zoomed in, with its card.
  - **In the field guide** opens the species page for an animal without a 3D model or reef perch.
- **Still to find**, under the rows: each area whose species live at the island, with its coloured
  dot and how many of its species are still to find ("Coral Reef 28", "Open Ocean 14", "Black Sand
  Bay 14" at Home's island; one area elsewhere). Each opens that area's set
  (`/rewards/collections/area-<area>`), whose still to find are those same species.
- A screen reader reaches every animal on the island through the guide, one button each.
- Island 0's discovery moments are featured exactly as before. The explorer has none of its
  own; Home has no guide.

**Taps that land** (`TapAnywhere`, `TAP_ASSIST`):

- The animals' own tap targets, at least 28 points across, are hit first.
- Wherever an animal is met rather than its page opened (the explorer, and Home's card with
  `HOME_TAP` 'card'), a tap that no target took is projected against every swimming animal on
  screen and in sight. Within 22 points of an animal's body it meets the nearest. The body is a
  capsule on screen (`tapBody`): along its length, as wide as it is (a manta's across its wings),
  so the reach is 22 points beside a long flank as ahead of a nose (as a circle as wide as the
  body is long, it reached 46 points beside a whale shark's flank). A near miss on a small fish
  meets the fish.
- The tuna school is left out (its own target is its whole spread), and so are the reef's small
  creatures (their own targets).
- Otherwise, on Home's card, the tap opens the explorer. In the explorer it does nothing of its
  own.
- Home's card as it ships (`HOME_TAP` 'page') has no assist: a tap on the water opens the island,
  however near an animal, as it did at the wave-3 merge.

**Home** (`HOME_TAP` in `src/app/(tabs)/index.tsx`):

- `'page'`, the default, is today's behaviour: a tap on an animal opens its species page, one
  tap away, and a tap on the water opens the explorer, however near an animal (no tap assist).
  The heaviest scene in the app is never opened by a tap on an animal.
- `'card'` shows a compact meet card over Home's island without leaving Home: one short row of
  the drawing, the name and the chips, and one of Follow in the water with Species page as a
  plain link beside it (no 3D button: the species page has the close-up). Follow in the water
  opens the explorer at that island with `?follow=<id>`: the animal is called in, kept on show
  and followed as it comes into view. The ask is taken once, by the open it came with (cleared
  from the route as it is taken): back from a page opened over the explorer, a closed card stays
  closed, and another animal met since is not replaced. A near miss meets the animal (the assist).
- `EXPO_PUBLIC_HOME_TAP=card` builds the other mode, for the owner to decide from captures of
  both.

### Measured

All runs used the harness on SwiftShader at 390×844, with the web canvas pinned at 1.25 and
the governor off, against the wave-3 merge (`f01a040`). They were measured as built after the
review's fixes, with the arms alternating within each round and `Math.random` seeded per round.
Each run's load is given.

**Explorer `/perf`**, three alternating rounds (the follow opened with `?follow=reef-manta`):

| Arm | Frame p50 (ms) | Frame mean (ms) | JS per frame, mean | Draw calls | Stalls over 250 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| W3 merge, at rest | 150.1 / 150.3 / 150.0 | 157.1 / 158.3 / 155.8 | 4.8 / 5.1 / 5.1 | 60–61 | 13 / 7 / 6 |
| This branch, at rest | 150.1 / 150.5 / 150.3 | 154.2 / 157.1 / 156.2 | 4.7 / 5.0 / 5.0 | 60 | 8 / 5 / 4 |
| This branch, following the reef manta | 98.6 / 95.8 / 96.1 | 99.2 / 97.9 / 103.3 | 3.6 / 3.3 / 3.7 | 20–21 | 3 / 4 / 2 |

- Loads were 1.3 / 1.0 / 2.1 for the merge, 1.1 / 1.0 / 1.7 for the branch at rest, and
  1.1 / 1.1 / 1.7 for the follow.
- At rest the branch matches the merge. The p50 means are 150.1 and 150.3 ms, and the frame
  means 157.1 and 155.8 ms.
- No program is added: both hold 20.
- Following, the JavaScript costs no more per frame than at rest. It costs less, because the
  zoomed-in view has fewer animals and islands to draw.
- SwiftShader is GPU-bound at rest and following alike. The follow asks for every frame, and the
  GPU draws one every 96–99 ms (p50).
- The smoothness of the path is pinned by `explorer-view.test.ts`. What is drawn stays within half a
  pixel of a smooth path at p95. Once the zoom has settled, the coast moves only by whole pixels.

**Home `/perf`**, five alternating rounds (loads 0.9–4.2; the branch ran first in rounds 4 and 5):
- The p50 means are 50.4 ms for the merge and 50.5 ms for the branch. The frame means are 54.3
  and 54.6 ms (+0.6%).
- JavaScript takes 1.98 and 1.94 ms a frame.
- Both have 28–29 draw calls, 63–65k triangles and 19 programs.
- Stalls over 250 ms in the whole session, from the start: 2/2/2/3/1 for the merge, and
  5/1/1/6/1 for the branch. The branch's two high counts came in its slowest-built sessions
  (round 4 at load 4.2). Its other three sessions had one stall each.
- As it ships, Home does nothing new per frame. The pose board is read only by a follow or by
  the tap assist, and Home as it ships has neither.

**The follow on real swimming.** A Node trace drives the explorer with the demo lineup swimming
as the scene steps it (`createSteadySteps`), following an animal for 20 s after 10 s of swimming,
on a 390×844 frame with frame times varied by ±10%. It ran at 60 and 30 frames a second (the
swimming at 60, or at 30 as on the JS ladder's steady-30 rung), at 1.25 and 3 pixels a point.
- What is drawn is never more than half a device pixel off the spring's own path (the same run,
  not snapped): at most 0.500 in every case. That half pixel is the snapping, and nothing else.
- Once the zoom has settled, a still coast moves by whole device pixels in every frame.
- Against a smooth path (each frame against a 9-frame quadratic fit in time), the whale shark and
  the oceanic whitetip stay within half a pixel at p95 (0.45–0.51). The grey reef shark does not:
  0.60 at 60 frames and 1.25 pixels, up to 1.9 at 30 frames and 3 pixels a point. Its own middle
  turns that sharply (p95 0.47–2.3 px off its own fit in the same runs). The follow holds the
  animal still on screen, so the coast carries its turns; the follow adds nothing of its own.

**The tap assist on Home's card** (the review's cast sim: the demo lineup and the school on the
390×362 card, 300 s at the 60 cadence, own targets as their ovals): the share of the card where a
tap that used to open the explorer meets an animal instead was 25.7% at level 1 (23.3% at level 5)
as built first. As it ships ('page') it is 0%, as at the wave-3 merge; with 'card' it is 17.3%
(15.9%), the capsule and the school's leaving out taking a third off.

In the browser, the review's 30 seeded taps on Home's card (390×844):
- At the wave-3 merge, 5 and then 2 of the 30 opened a species page (each on an animal's own
  target), and the rest opened the explorer.
- As it ships, 1 and 1 did, and every other tap opened the explorer. None of them came from a near
  miss: in 'page' mode there is no assist.
- As first built, 11 did, 4 of them the school's tuna.
- How many land on an animal's own target varies from run to run with where the cast is at each tap.

**Captures** at 390×844 (all in the item's scratch folder):
- `?follow=reef-manta`: the manta followed with its card up. The route's `follow` is cleared as it
  is taken. A finger stops the follow and the card stays; the label then names what is in view.
- The island guide's chip, then the guide open with its pictures drawn. It shows 30 here and 56 to
  find, with 33 buttons: every animal, plus the three areas still to find.
- A grey reef shark called in from the guide. The card says "On its way" until the follow begins,
  29.7 s later at the overview: its turn's leaver swims off first, then it swims in. That is
  wall-clock time on SwiftShader, whose frames are longer than the swimming's 50 ms step cap, so
  less swimming time than that went by.
- A Pikachu nudibranch met from the guide's reef row: the view is taken to it up close, with its
  card (no 3D button).
- Home in both `HOME_TAP` modes:
  - 'page' opens the species page.
  - 'card' shows the compact card over the island. It is 118 points tall, about 31% of the
    island's 362-point canvas. The first build's card covered 55–60%.

## One ocean

![The explorer on a phone: opened at the Coral Reef, sailed to the Kelp Forest, the whole archipelago, and opened at the Kelp Forest](art-previews/explorer-archipelago.png)

Every island found so far lies in one ocean, at its own place (`ISLAND_PLACES` in
`src/lib/archipelago.ts`), in a chain running north to south: the Kelp Forest 23 units north of
Home's Coral Reef, the Volcanic Pinnacle 11.5 north of it, between them, the Mangroves &
Seagrass 12 to the south and the Shipwreck 24 to the south, each a little to one side of the last. They are far enough apart that each
island's swimming area (at the last level) has water of its own, with nothing in it but the island,
its reef and its islets, and small cays and rocks stand on shoals out on the chain's flanks
([The cays between the islands](archipelago.md#the-cays-between-the-islands)). A chain suits a phone
held upright: all the way out it shows every island larger than a cluster would. Each island's animals swim around it as on Home (each island runs its own
simulation, in its own frame), and the water around each is its own: tropical turquoise
around the reef, cold green around the kelp, clear cobalt around the volcano, warm teal
around the mangroves, blending
across the open sea between them ([Island ocean](ocean.md#islands-in-one-ocean)).

- **Where it opens.** On the island chosen on Home (`/explore?island=kelp-forest`; Home's
  unless another is named), as the explorer would open on that island alone: its whole
  swimming area on screen (`islandView`), looked at where Home's card looks at it,
  `CARD_FOCUS_Z` (0.3 units) toward the viewer of its middle (`cardCamera` in
  `steering.ts`), the island as high above the middle of the picture as on the card. The
  pan limits and the whole ocean's view are centred there too. On a screen whose height sets
  the zoom (a computer's, a tablet's on its side) the opening zoom leaves `CARD_FOCUS_Z` more
  water up and down (`wholeZoom`), so the animals' whole frame is in view as they are seen,
  half a unit to spare each way. If the collection is still loading as it opens,
  it moves there once the islands are known, unless the view has already been moved
  (`open`). On a tall phone that view is tall enough to show the next island too.
- **From Home's card, without a jump.** The explorer fades in over Home (300 ms), but its
  picture is the whole screen and the card's is at the top of Home, so at its own view the
  island would drop down the screen as it fades in (about 125 points on a 390 × 844 phone
  under the demo banner) and change size. Home reads where the card is on the window as it is
  tapped (`getBoundingClientRect`, at once on a phone's new architecture and in a browser) and
  its camera's zoom (`cardZoom`), and `explorer-origin.ts` keeps them for that open. A kept
  explorer (its scene still mounted, drawn at once) then opens at the card's zoom with the
  island's middle just where the card had it (`cardEntryView`; the window's place less the
  demo banner above the explorer), holds it there through the fade (`enterHold`, 0.3 s) and
  only then eases to its own view; it is still the opening view all the while (no picture is
  taken of it mid-move). Built afresh, its kept picture of the opening view stands in first,
  and it opens on that view at once, as before; so does Reduce Motion, and a finger in the fade
  takes over where it is (`explorer-opening.test.ts`: on three phones, with and without the
  banner, at levels 1, 3 and 6, the island's middle in the explorer's first frame is within 4
  points of Home's last, 90 and more without it). The same screen measured again as the tab is
  shown changes nothing (`resize`): on the web it did, and clamped the view coming in from the
  card into the limits at once. Recorded on the web export (390 × 844, the demo log, opened a
  second time from the card's chip, 10 frames a second): the explorer's first frame has the
  island where and as big as the card's last, and it glides down to its own view over the next
  three.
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
screen. So there the zoom heads for life instead, toward the middle of the screen
(`lifeNear`, asked through `lookForLife`; zooming in by `f` about a point `f / (f − 1)` times
as far from the middle as the goal brings the goal to the middle):

- Of that island's own animals wholly on screen (each island's swimming says where its
  animals are drawn, at the water's level where they are seen, `animalsSeen`, each marked
  with its island; one deep in a dive does not count; another island's never lead it away),
  the one whose view, zoomed in toward it, has the most of them wholly in it; of those with
  as many, the nearest the spot. (The nearest animal alone was tried first: it is mostly the
  reef's octopus by the shore, and zooming about it was no better than about the middle.
  Zooming about the animal, so that it stayed where it was on screen, was tried next: it kept
  the most of them on screen, but the island still filled most of it.)
- With none on screen, the reef's edge nearest the spot: out from the island's middle
  through it, to `ring` (1.6 units) off the shore.
- Either way never so far that the island leaves the screen: no farther from the spot, each
  way, than `lifeReach` (0.8) of the zoomed view's shorter half (its half-width on a phone),
  and no farther from the island's middle than keeps the view over it, nearer it than any
  other island by `between` of the way (so the label still names it). Life farther off is
  headed toward, and the next press, over the water by then, zooms about the middle. Before
  this the zoom could follow a neighbour's eagle rays into the open water between two islands,
  the island gone and the label reading "Your archipelago".

Over the reef and its lagoon (where the small life is found), and over the open water, a
zoom goes where it is asked, as before. **−** zooms out about the middle as before. Never
while a finger is down: then it is the fingers' zoom. Pinch and the wheel are unchanged;
held still (Reduce Motion) it jumps.

Measured from the Coral Reef's island view on a 390 × 844 phone among all five islands'
places, the reef's eight animals and the volcano's four swimming, two presses of **+**, 40
trials 7 s apart (`zoom-life2.ts` in the fix's scratch): at level 1 at least two animals
wholly on screen in 30 of 40 (21 zooming about the middle; 2.5 on average against 1.8), the
reef's land on screen and its name on the label every time; at level 5, 27 of 40 (24; 2.4
against 2.1), every time again. Heading for the busiest view anywhere, with no reach and any
island's animals (as first built), had 28 of 40 at both levels but left the reef's land off
the screen 14 times and the label naming no island 22 times at level 1 (16 at level 5); with a
reach of 0.6, 23 and 28 of 40. On a 1280 × 800 screen at level 1, 20 of 40. Big bodies are
hard to have *wholly* on screen at that zoom (a whale shark is 2.8 units long, the screen 4.7
across).

### Its animals

Each island's animals swim as on Home, with three things of the explorer's own
(createMarineMotion's options, passed by `MarineSwimmers` from `SanctuaryScene`):

- **Its own frame** (`frameZ`, `explorerFrameZ`): the level's, never so tall that two
  neighbours' animals could share water. An animal is held out to `FRAME_HOLD` (1.13) of its
  frame at the farthest, and the islands lie 12.4 units apart up and down the chain, so frames
  up to (12.4 − 1) / 2.26 = 5.04 units high leave a unit of open sea between two neighbours'
  farthest water (`EXPLORER_WATERS`): the first two levels' own (4.73, 4.87), and 5.04 from the
  third on (the level's own would come within a unit from the third and share 0.43 units of
  water at the last, as the explorer did before). A taller frame (the last level's height at
  every level, first built) shared 0.43 units at every level and took the biggest bodies over
  the shallow saddle the bank then ran between two islands, where they clipped it. Every cay and
  rock of the bank lies outside every frame (`explorer-frame.test.ts`), and since the bank lost
  its platform and saddles, nothing of it lies in any island's water at all (below). The clear
  view the animals keep to is the frame's own oval (no haze to squeeze it:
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
among the archipelago's other islands, measured with the bank's old platform and saddles under
the water), six big bodies and eight
reef animals: at level 1, 37% and 64%, 29% and 56% (40%/67% and 32%/57% for the explorer as it
was at `0423ec4`); at level 5, 51% and 73%, 36% and 55% (41%/64%, 17%/36%); at level 6, 47% and
83%, 42% and 74% (33%/75%, 27%/58%). At 30 steps a second, 35%/61% and 30%/56% at level 1,
45%/72% and 36%/55% at level 5. From level 3 the frame is lower than the level's (5.04 against
5.49 at level 5), and the share near it grows with that; the level's own frame passed as the
explorer's (40%/70% and 23%/41% at level 5, 45%/81% and 33%/60% at 6) keeps nearer the old
figures, but clipped the bank's old saddle 20 times as often (below). The plan's 10% and 25% are
not met by any frame: the steering decides it (`marine-motion.ts`), and the deep water the big
bodies kept to lay near the frame's sides and corners, cut off up and down the chain by the
bank's old saddles (not measured again since they went).

**Clearance among the islands** (`SWIM_SCENE=explorer npm run verify:swim`): each island
among the other four, over their bank and open sea's floor, with the explorer's frame, focus
and a phone's opening view; the other islands' land and the bank's cays and rocks count as
land. The bank used to run a shallow platform round each island and a saddle up and down the
chain between them (0.2 to 1.3 units deep from 5 units out), inside every island's water: its
animals swam into it as into a wall, stranded on it for a fifth to a third of their time (a
whale shark 21%, a bull shark 31%), and the full sweep found clipped and on-land samples at
every rate (2 and 90 at 60 steps a second over 120 s of every model; the taller frame first
built, 92 and 139). Now the bank is only its cays and their rocks, each on a shoal of its own
out on the flanks between two islands, wholly outside every island's water as far as its
animals are ever held at the last level (`banks.ts`, `banks.test.ts`): each island's animals
roam water that holds nothing but their island, its reef and its islets. Over 90 s at levels
1, 3 and 6, every island comes out with nothing clipped and nothing on land at 60, 30 and 20
steps a second; the only bodies grazing the bottom are a nurse shark on the wreck at 60, and a
mola mola rolled on its side at the frame's edges at 30 and 20 (within half its margin). The
only stranded readings left are on the Coral Reef, in its own lagoon and over its crest; see
Known limitations.

The depth map (`depthGrid`, `seabed-depth.ts`) reaches past the whole bank (`bankBox`), not only 9 units
past the islands' middles: the water shader carries the map's edge texels on forever, so a cay's
shoal lying across that edge ran off the map as a straight pale band to the edge of the screen when
zoomed out (the cays are 11 to 15 units out). The map's edge is now open ocean for every set of islands
(`banks.test.ts`).

### Under the demo banner

The explorer is the window's size, not laid out by what is around it, so that its scene is
never resized by a tab bar or a page; but the demo log's banner lays every screen out below
it, and the explorer's bottom, with its zoom and locate buttons, ran off the screen by the
banner's height (81 pt on a phone, where it wraps; 53 on a laptop). The demo frame tells
screens its banner's measured height (`DemoBannerHeight` in `demo-banner.tsx`, 0 with no
banner; none while a banner is up but not measured yet), and the explorer takes it off the
window's (`useWindowSize`, which still gives 0 × 0 while a page opened at `/explore` hydrates,
and until the banner is measured, then the real size: so a page loaded straight into the demo
is sized once, not at the window's height and again a frame later). `explore-hydration.test.js`
renders that with react-dom's server render and hydrates it in a jsdom page: 0 × 0 in the
HTML, the window less the banner once hydrated, with no hydration mismatch. Measured on the web
export, `/explore` loaded directly with the banner: every control wholly on screen at
390 × 844 and 1280 × 800, the canvas 390 × 763 and 1280 × 747 (before: the locate button
off the bottom at both, the zoom-out button too on the phone).

**Drawing.** On the web, as on a phone, the canvas draws at the screen's own sharpness up to
2 pixels a point (1.5 on a touch screen's browser, until a phone browser's /perf run shows 2 is
affordable there), the quality governor stepping it down to 1.25 on a browser that cannot keep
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
| Pygmy seahorse | A sea fan | Holds a branch by its tail and sways with the fan, its red warts the fan's own polyps |
| Ornate ghost pipefish | A feather star on a rock | Hangs head-down beside it, drifting |
| Harlequin shrimp | A blue starfish | Waves its great petal claws |
| Peacock mantis shrimp | A burrow ringed with rubble | Comes out to look about for 7 s, then backs in for 6 |
| Caribbean spiny lobster | A rock ledge | Peers out from under it, sweeping its long antennae |
| Christmas tree worm | A coral head | Three pairs of little trees, each worm now and then snapping into its tube and unfurling again |
| Giant clam | A bed of coral rubble | Its mantle breathes; every half minute it half-closes, then opens |
| Varicose wart slug | A rock crusted with yellow and pink sponge | Crawls round the rock's top, slowest of all; draws in its horns when met |
| Banded coral shrimp | A dark crack between two rocks | Stands at its mouth, its long white feelers sweeping about |
| Hairy squat lobster | A barrel sponge | Clings to its side in the folds, its spotted arms held out |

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

**Drawing.** Each creature is a model of its own, traced from photographs and painted like every
other animal ([animal-models.md](animal-models.md)): 700 to 2,950 triangles, 13 files of 20 to 70 KB
(`assets/baked/macro`), drawn with the animals' own program, light and grade. A creature's model is
read only if it is logged, and only once the explorer is most of the way to where it shows
(`LOAD_FROM`), and it is let go, picture and all, when the explorer closes; until it is there its home
stands empty, and a creature that arrives late fades in. Their homes are built in code from a small
kit of tubes, lathes and lumpy blobs (`macro-shapes.ts`, `macro-homes.ts`), flat-shaded with one
color per face like the island's other low-poly props: about 6,250 triangles in 14 meshes for all
thirteen, and a creature adds one mesh. They take on the water like the reef's rocks and anemones;
the creatures take on less of it, so they stay bright. `macro-bodies.ts` stands each creature in its
home and moves it, cheaply, by a few of its bones: a head, a pair of feelers, a clam's valves, the
three ripples down each side of the Spanish dancer's mantle.

**On Home.** Logging a macro species shows "New on your reef: Pygmy Seahorse. Go full
screen and zoom in close to find it" where an arriving animal would swim in. A
collection of only small life still opens full screen (the button, or a tap on the
island), and the card says the creatures live on the reef, too small to see from there.

## Accessibility

- Every gesture has a button: zoom in, zoom out and show the whole ocean, each 44 pt
  with a label. Close is a labelled button too.
- Every animal on the island in view is a labelled button in the island guide ("Reef Manta
  Ray, swimming now. Follow it"; "Whale Shark, waiting its turn. Call it in"; "Pygmy Seahorse,
  on the reef. Zoom in on it"); the guide's chip says how many live there and how many are still
  to find, and each area still to find is a link that says how many ("14 still to find in the
  Open Ocean"). The meet card is announced as it
  opens, and its buttons (44 pt) say whose page or close-up they open.
- With Reduce Motion on, meeting an animal jumps the view to it once; nothing springs.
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

| `FOLLOW` | Default | What it does |
| --- | ---: | --- |
| `omega` | 2.5 | How quickly the view springs to an animal it follows (1/s, critically damped) |
| `lead` | 0.2 | How far ahead of it the view keeps, along its heading (share of the screen's shorter side) |
| `leadEase` | 1.5 | How quickly the lead turns with it (1/s) |
| `fill` | 0.45 | The zoom shows its body this share of the screen's width (within the zoom limits) |
| `wait` | 60 | How long a follow waits for an animal called in to come into view (s) |

`TAP_ASSIST` (22 pt): how near an animal's body on screen a tap that no target took may land and still meet it.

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
  reef); under the demo banner, the window less the banner; opened again from Home's card
  with its scene kept, starting where the card showed the island (`explore-screen.test.js`);
- a page loaded straight at `/explore` hydrating to the window less the banner, sized once
  (`explore-hydration.test.js`);
- following an animal lapping its island, on four screens and three bodies: within 15% of the
  screen of its place (the middle, less the lead) from 1.5 s on, the zoom at .45 of the width for
  its length; set on whole pixels, the coast moving by whole pixels once the zoom has settled and
  what is drawn half a pixel off a smooth path at p95; a finger, a pinch, a button, the wheel or
  the card's close stopping it at once; sounding out holding the view; Reduce Motion jumping
  once; one called in waited for, an eased move going on meanwhile, given up after `FOLLOW.wait`;
  a view followed to the edge of its water carried on by a finger without a jump and eased back
  inside, and so when the card closes or the animal is gone; a small creature (`fixed`) eased to
  once; the `tracked` listener through every start and end of a follow; the pose board, and the
  tap assist's nearest body as a capsule (beside a long flank as ahead of a nose; a manta across
  its wings) (`explorer-view.test.ts`);
- the camera drawing at the touch rate while it follows (every refresh, or the paced 30 on the
  steady-30 rung), following never moving nor busy (`explorer-camera.test.js`), and 20 s of the
  camera following an animal with the pacer mounted, never a frame doubled (`frame-pacer.test.js`);
- the meet card (name, rarity, times logged, its page, the close-up, close, 44 pt targets,
  announced), the island guide's chip and rows (follow one, call one in: featured at its island
  and waited for, a small creature eased to, an area's set still to find), `?follow=` (taken
  once: back from a page over the explorer, no card and nobody called in), the label naming the
  met island only while the view is on it, and the copy budget with the guide's line and a card
  counted on their own (`explore-screen.test.js`);
- the guide's counts against the lineup, `islandOf` and `residentsOf` (both of the island's
  species, area by area), every drawn animal once, one button per animal and per area, and a
  species called in on show within one transition (`DEPART_LIMIT` + 5 s) and kept there while
  featured (`island-guide.test.js`, `swimming.test.ts`);
- a tap on an animal (or a small creature up close) meeting it given a way to, its page without
  one; the pose board, the small creatures on it; an island's featured species coming on once its
  model is there; the explorer's catcher; Home's card as it ships, a near miss opening the island
  (`sanctuary-scene.test.js`); the tap assist's 22 points from a capsule, the school and small
  creatures left out (`tap-target.test.js`); Home's two `HOME_TAP` modes, 'card' compact
  (`home-screen.test.js`);
- what the screen shows, as an island's animals are told it, matching what the camera draws
  at every height from any island; the explorer's frame height at every level;
- zooming toward life: over the land, the island's own animal whose zoomed view holds the most
  of them, else the reef's edge, never farther than keeps the island on screen and named on
  the label; over the water, the spot asked; the + button and a double tap bringing it to the
  middle, never zooming out, nor while a finger is down;
- opening all the way out on a computer's or a landscape screen with the animals' whole frame
  in view, as they are seen.

```sh
npx jest src/lib/__tests__/explorer-frame.test.ts src/lib/__tests__/explorer-opening.test.ts src/lib/__tests__/archipelago.test.ts src/lib/__tests__/banks.test.ts
```

- no two islands' animals reaching the same water at any level, held as far out as they may
  be (`FRAME_HOLD`, read from `marine-motion.ts`), with a unit of open sea between, and no
  cay's sand or rock in a frame; the level's own frame would come within a unit from level 3;
- opened from Home's card, the island's middle in the first frame within 4 points of where it
  was on the window in Home's last, on three phones with and without the banner; held through
  the fade, then on the explorer's own view; straight there held still, unmeasured, or on
  the whole ocean; a finger in the fade taking over.

`SWIM_SCENE=explorer npm run verify:swim` (and with `SWIM_CADENCE=30` and `20`) sweeps the
explorer's swimming among the other islands (see [Its animals](#its-animals): it is not clean yet).

```sh
npx jest src/lib/__tests__/macro-life.test.ts src/components/home/__tests__/sanctuary-scene.test.js
```

- every macro species in the catalog having a creature, with a model of its own packed for the app
  (`marine-pack.test.ts`), each moving gently, answering an encounter and settling again
  (`encounters.test.ts`);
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
- The pygmy seahorse is a fingertip tall on a phone even all the way in: finding it is meant
  to take a moment.
- On the first island a palm frond hangs over part of the ornate ghost pipefish's
  feather star when zoomed all the way in; the pipefish itself stays in view.
- Opening an animal's page from the explorer pushes it above the explorer, and back
  returns to the explorer where it was.
- "Still to find" opens an area's set in the field guide (`/rewards/collections/area-<id>`),
  not the field guide's Animals tab filtered to the island: that tab has no area filter. So Home's
  island, whose species come from three areas, lists three sets to open.
- A species logged that nothing draws in the water (a few in the catalog: the hairy squat lobster...)
  is in neither of the guide's counts nor its rows.
- Back from a page opened over the explorer, the meet card is gone (it closes as the explorer is
  left), and the view opens afresh on the island.
- A species called back while it swims off at the end of its turn leaves at once and swims in
  afresh from the open sea (its lane is still its own: `syncLineup`).
- An animal met while swimming off is followed but not kept: it swims away, and the follow ends
  once it has gone.
- The bank's cays and rocks are kept out of every island's water rather than steered round
  (`banks.ts`): the rocks are not in what the steering avoids (`marine-motion.ts`), and a body
  held at its frame's bound rides over water too shallow for it (`HOLD_GIVE`, meant for an
  islet's shelf at the card's edge), which is why the frame stops growing up and down at 5.04.
  A bank shoal placed nearer an island would need both.
- On the Coral Reef some bodies still spend part of their time over water too shallow for them,
  in the reef's own lagoon and over its crest (`SWIM_SCENE=explorer npm run verify:swim`).
- At the Coral Reef's last two levels a body held at the top of its frame, which stops growing at 5.04 while the reef grows, turns with
  its nose toward the reef's wall and is drawn partly behind it about 4% of the time (bottom-dwellers 6%; 1.5-2% at levels 1 to 3:
  [marine-navigation.md](marine-navigation.md), the places too shallow judged where a body is drawn).
- The animals still spend more of their time along the frame's top and bottom than the
  plan's 10% (29–51% among the islands, more from level 5, where the frame is lower than the
  level's): see [Its animals](#its-animals).
- The first time the explorer opens (or after a phone short of memory let its scene go) it is
  built afresh, and its kept picture of the opening view stands in: the island still moves down
  the screen as that fades in. Opened again with its scene kept, it starts where the card showed it.
