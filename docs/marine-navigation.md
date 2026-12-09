# Island navigation

How the animals around the island decide where to swim: finding their way around
each other, keeping clear of the island and islets, and turning and banking
smoothly; swimming in small groups; the dolphins' leaps; the ocean widening as
the island levels up; and the reef's own animals, which keep to the reef rather than
the open water ([Reef habitats](#reef-habitats)). Everything lives in
`src/lib/marine-motion.ts` and, for the reef, `src/lib/reef-life.ts`; the islands'
shapes and the shore-distance field are in `src/lib/island-outline.ts` (each island's own: a
simulation is told which, `shape`, and steers its animals around that one), the groups in
`src/lib/marine-groups.ts`, the leap's curves in `src/lib/breach.ts` and the ocean's
growth in `src/lib/steering.ts`. Swimming gait (tail beats, wing and flipper strokes)
is separate, in `src/lib/marine-rigs.ts`.

## How it works

The school is one small simulation, stepped at a fixed 60 Hz with interpolated
poses, so a 20 fps simulator and a 60 fps phone move animals identically. Each
step, every animal blends a few influences into one desired direction, and all
of them decide from the same snapshot:

- **Going round (the base path).** Every animal circles the whole island, all the
  way round and on round again, in a lane of its own: its own distance offshore,
  following the coast's shape there (the shore-distance field's line it is on), never
  turning back. Some go round one way and some the other (`direction`, by lane: about
  two in three one way). Its lane is a share of the way across its
  species' range (`islandClearance + roam`, the outer end farther out as the ocean
  grows), so reef fish swim close in, the sharks farther out and the biggest animals
  farthest out of all. An island's species, lanes 0, 1, 2 and on, are spread across
  their ranges by the golden ratio (the first in the middle, the next two near either
  end, each new one between those already there), and each drifts gently in and out
  of its lane (`LANE.drift` of the range over `roamPeriod`). Where the water is
  narrower than the range (the frame, or a lagoon), the lanes squeeze into what there
  is, each keeping its share. It eases into its lane briskly going out and gently
  coming in, so it never overshoots or steers so steeply that it would not go on round;
  whatever else it makes room for, at least a quarter of its course is onward round the
  island (`ONWARD`), and a little of it round the island's middle (`ONWARD_ROUND`), so a
  bay between an islet's shelf and the island's is cut across rather than doubled back
  out of.
- **Lanes (animal avoidance).** When two animals will come alongside within about
  14 s and there isn't room for both (mostly two going round opposite ways, meeting
  head on), they move into lanes a body-width apart,
  measured in distance offshore. They do it gradually, well before they meet, and
  drift back afterward. Passing side by side replaces slowing down behind or
  swerving at the last moment. Each pair keeps its sides for the whole encounter:
  the sides that move the heavier of the two less (so a turtle in a lane close in,
  with no room to go farther in, passes a whale shark on the outside), or, where
  that is the same either way or one of them leads a group (its followers trail a
  big move across), the one heading farther out takes the outside. The move is shared by
  *heft* (footprint area ÷ turn rate), so smaller, nimbler animals make most of
  the room: a great white does about 80% of the moving around a whale shark, and a
  whale shark barely moves for a turtle.
- **Close calls.** Anything the lanes do not settle, such as an animal cutting
  across, gets a short look-ahead (3 s) sidestep toward the same side as its lane.
  An animal catching up with one it cannot pass eases to that one's pace, then
  passes where the water widens.
- **Depth, sparingly.** Only where the water is too narrow to pass side by side,
  the animal that already swims higher rises up to 0.16 and the other sinks up to
  0.1, eased over a couple of seconds. A manta glides over a whale shark; a turtle
  passes above it.
- **Island and islets.** A shore-distance field (a coarse grid, looked up
  bilinearly) gives each animal its distance to shore and the direction away
  from it. Steering is predictive: from three points along its course, the
  animal estimates how soon it would reach its clearance line. It turns to run
  along the coast, harder the sooner that would be. Swimming parallel to the shore,
  however close, triggers nothing, so there is no clamping or bouncing. Islets
  blend into the field with a smooth minimum, which fills the narrow channels
  (animals go around the outside). Because islets are small sandbars without a
  wet-sand fringe, animals may pass them a little closer: their footprint plus 0.25.
- **The clear view.** Animals keep to a soft oval fitted to what the card shows clear of its haze, not to the
  frame's straight edges (see [The clear view](#the-clear-view)). Their lanes reach `LANE.edge` (0.88) of it,
  by angle round the island, and a pull straight in grows from there: never along its edge, so they swing round
  in ovals instead of sliding along a line that isn't there. The frame, a rounded rectangle matching the view
  (`WORLD` at the first level, wider at higher ones: see [A growing ocean](#a-growing-ocean)), is now only the
  last resort (`FRAME_HOLD`).
- **What the camera sees.** The camera looks down at an angle, so an animal a
  meter below the beach appears about 0.4 units closer to the viewer than it
  is. The island and the frame are judged at that apparent position, which is
  what stops animals slipping visually under the island's far (north) shore. The card's camera looks a little
  toward the viewer of the island's middle (see [The card's framing](#the-cards-framing)).
- **Never stuck.** A body's water is only the water that joins the open sea; pressed against its edge, it slides
  along it; and a stall watchdog frees one that stalls all the same (see [Stalls](#stalls)).
- **Meanders.** Some species wander rather than hold a line: `weave` swings the
  roaming course gently either way over `weavePeriod`, so the hammerhead and the
  dolphin swim in curving arcs. The island, the frame and the other animals are
  weighed after it, so a meander never takes an animal closer to anything.
- **Dives.** Every open-water animal stays in sight: its dives are deep passes, a darker, bluer body
  under the others, and only the sounders sound out of sight, one group at a time, on every second
  cycle (see [Dives, deep passes and breaths](#dives-deep-passes-and-breaths)). A pass counts for the
  others as an animal in sight; one out of sight is passed over, and the others start making room
  about 6 s before it comes back. The renderer runs the dive cycle on the school's clock, so the two
  always agree.
- **Breathing.** Air-breathers (`breathe`: the dolphins, whales, seals, sea lions, the dugong, the
  tarpon, the iguana and, since steady-cast, the turtles) come up to the surface now and then: the
  dolphin rises for 3.2 s at a shallow angle, stays up for 1.8 s with its middle 0.2 below the calm
  surface (its dorsal fin breaks the surface and its back just stays under), then sinks back for
  3.2 s. Breaths keep time with the dive cycle, and one is skipped unless the animal stays up in the
  water for all of it, so it never rises next to a dive. Each breath leaves a ring on the water. The
  rise is smooth (no jumps), and `pitch` tips its body up and down with it. Now and then a breath
  becomes a leap clear of the water (see [Leaps](#leaps)).
- **Groups.** Dolphins come as pods, and a few other species in pairs or small shoals
  (see [Groups](#groups)). The species' own animal leads and steers for the group,
  with a footprint wide enough for all of it; the others follow in loose places of
  their own.
- **The tuna school.** A school of tuna swims with the animals, stepped in the same
  loop (see `tuna-school.md`). The large animals do not steer around it: the fish make
  room for them. The great white is the exception. Near the school, now and then (one
  encounter in five, decided when the encounter begins) it turns in and charges
  through it, then slows back to its cruise and rests at least 50 s before it can
  charge again. While charging, it still avoids the island, the frame and the other
  animals, but it leaves its lane; where the coast is in its way it slides along it
  toward the school, not on round the island the way it usually goes (which slid a
  charge past a bend off the other way: 2 charges in 43 ended 4 units or more from
  the school without panicking it, none in 50 since).

**Turning and banking.** The desired direction is smoothed (about 0.5 s), then
the heading follows it through a rate-limited, nearly critically damped turn: the
turn rate eases toward `turnEase × error` and never exceeds `turnRate`. Turns
build, hold and settle without overshoot or jitter. A big course change ahead
slows the animal by up to 30%, which tightens the turn. A half turn keeps to the
side with more room (checked one turning circle out), and switches only if that
side becomes blocked. Roll follows the turn rate (`bank`, capped at `bankMax`,
eased at `bankEase`), around any resting `tilt` (the sunfish swims on its side, its keel toward the open sea whichever way round
it goes, `tiltOf`). With no room left under it (`LEVEL_ROOM`) it keeps level as it turns: banked, a wide body's lower wingtip would
touch the bottom.

**Readable banking** (`roll()`, `BANK`). A body leans into the turn it is easing into about a second ahead (`BANK.lead`), not the
one it is in, so it leans as it begins a turn rather than after. A fish or a shark (a `shark` rig in `marine-rigs.ts`) turning at
all leans enough to read on a phone: `BANK.floor` (0.13 rad), never past its own `bankMax`, at a turn of `BANK.floorTurn`
(0.15 rad/s) or more, or `BANK.slowTurn` (0.4) of its top turn rate for a slow turner like the whale shark. The bank follows a
spring a little under critical damping (`BANK.damping` 0.7, at `BANK.rate` × `bankEase`), so it settles without a wobble, and never
passes `bankMax`; the whole change in a step, the spring's and the hold at `bankMax` together, is `BANK_SLEW` (0.8 rad/s) at most,
also where the room to the bottom shrinks and the bank comes back within it. Leaps, a floater's roll onto its back and a sailfish's
display roll as before. Two intended changes came with it: a passing pair parts in depth a little sooner (the squeeze reads from
half a unit wider apart), and whether a barrel roll has room is judged with the body level, whatever its bank then, since the roll
turns it through every angle. On the Coral Reef at level 3 the grey reef shark leans 6–7° half the time (3° before), the great white
about 7° (3°) and the whale shark about 4° (1°), at 60, 30 and 20 steps a second.

## The card's framing

The card's camera keeps its one angle and looks `CARD_FOCUS_Z` (0.3) units toward the viewer of the island's middle: from
(0, 12, 6.3) at (0, -0.15, 0.3) (`cardCamera` in `src/lib/steering.ts`). The animals swim a little below the beach and appear
shifted toward the viewer, so the ring of deep water they swim in sat low on the card, its near side in the bottom haze; looking a
little nearer puts the island a little higher on the card and the ring in the clear middle. `SceneCamera`'s `fit()` is the one place
that poses the card (again at its first frame, after the canvas's own `onCreated`); /inspect and the explorer keep their own
cameras. `viewHeight` and `viewBounds` take the focus (the card's unless told), so what the code thinks the card shows is what it
shows (`card-framing.test.ts`). The value balances the band of water at least 0.6 deep between the reef's wall and where the haze
begins (with the haze from 0.70) on the far and near sides at levels 1 and 5: about 1.2 units on each at level 1, 1.9 at level 5.
(The review script that first suggested 0.6 judged the view at the swimming level from the animals' apparent places, counting the
slant twice; judged where they are, the balance is at about 0.3.)

## The clear view

What the animals keep to is a soft oval (`CLEAR_VIEW`, `clear` and `ovalEdge` in `createMarineMotion`):

- **Up and down the view** it reaches to where the card's haze would take `CLEAR_VIEW.past` (0.04) more than its start
  (`OCEAN.edgeFade.start`, read when the motion is made, so it follows the haze: with the haze from 0.70 and animals taking 0.6 of it,
  an animal at the oval's edge takes under 5%), and never lower than the frame (with the haze starting at 0.58, the lanes at the
  frame's height are already at its start). It is centred where the camera shows the swimming (about 0.32 toward the viewer). Its
  height is the view's, the same for every body: a big body's wider ocean (`factor`, shelf-water.ts) widens its frame, not the clear
  view. (The plan had the lanes at 0.82 of it: at 0.88 the thresher, which keeps out in the blue, still swims deeper than the
  Galapagos shark, at the 0.58 haze and at 0.70, and the haze is no nearer.)
- **At the sides**, where there is no haze, its lanes reach `CLEAR_VIEW.sides` (0.9) of the frame.
- **Lanes** reach `LANE.edge` (0.88) of it, by angle round the island; a pull straight in grows from there (from `CLEAR_VIEW.pull`,
  0.8, at the least), firmer at its edge and past it.
- **Giving way.** Where the water a body fits in leaves it less than `CLEAR_VIEW.need` (0.35 units) of lane inside the oval (the
  biggest bodies on the Coral Reef's first levels, whose deep water starts near the oval's edge), the oval gives way for that body
  there, as far out as it needs and no farther than its lane went before (`LANE.frameEdge`, 0.92 of the frame), nor up or down the
  view into the haze: a band where the haze would take `CLEAR_VIEW.cap` (0.06) more than its start, its lane `CLEAR_VIEW.short` (0.03
  of the clear view's height) short of it, and the pull back in firm there whatever its lane. The band is up and down the view only,
  the haze's own shape: an oval cap also cut the corners, which have no haze, squeezed the whale shark against its shallows and split
  a hammerhead pair. Passing another, the outer of the two may swing out as far as a body may give way, for the pass (`wide`).
- **The frame** is the level's own whatever the haze (`worldFor`), centred with the clear view (`World.cz`): only the last resort,
  what the motion reports (`ocean.world`) and every hold is judged in. Each animal's own frame (where a follower keeps its place and
  turns back, and a lane gives way) is never lower than its clear view: with the haze from 0.70 the clear view reaches past the
  level's frame up and down the view (4.90 against 4.73 at level 1), and a hammerhead pair split apart when a follower's place was
  clamped inside a frame its leader's lane reached past. The tuna school's is the level's frame widened as its water asks, about the
  island's middle as on base (centred with the animals', a split of the school left its tap target off its middle more often than
  tuna-school.test allows, on the merge with look-pass). With the haze from 0.70 its middle is never in the haze (3 seeds × 300 s with
  the demo log's animals; at most 0.67 of the view's half-height from its middle at levels 1 and 5, 0.65 on base). With the haze from
  0.58 it is in the far haze 17% of the time at level 5 (10% on base) and the near haze 0.5% (9%).
- **In the explorer** (`frameZ`) it is the frame's own oval: no haze to keep out of, no band. Several islands in one ocean (`world`,
  until the explorer passes `frameZ`) keep the frame and view centred on the island, as the explorer's camera is.

Measured with the review simulation (`sim2.ts`), haze from 0.70, 300 s, at 60 and 30 steps a second, three lineups on the Coral Reef:
the six big bodies from the start (reef manta, whitetip reef shark, whale shark, oceanic whitetip, grey reef shark, green turtle), a
second (manta, reef fish, whale shark, garibaldi, green turtle), and the demo log's Home with its turns (the manta and the whitetip
reef shark join late in it, at 236 s and 271 s, so their shares are of a minute or less).

*Time seen in its own haze above 10% (of the time seen), by side.* At most 3.5% on any side, lineup, level and cadence: the near side
at level 1 was 11–12% on base, 22% with the second lineup, 3.4% in the demo, and 17.5% with the clear view as first made (the oval
as tall as a body's widened ocean, its give-way reaching 0.92 of a frame grown with the haze). A jest regression (`marine-motion.test.ts`,
the first lineup at level 1, 60 and 30 steps a second) holds it under 10%.

*Time within 0.07 of the level's frame, per species (base → now; 60 / 30 steps a second where they differ).*

| Species | Six big, L1 | Six big, L5 | Second, L1 | Second, L5 | Demo, L1 | Demo, L5 |
| --- | --- | --- | --- | --- | --- | --- |
| reef manta | 79% → 76 / 70% | 63 / 65% → 56% | 77% → 76% | 70% → 58% | 71 / 78% → 66% | 68% → 74 / 85% |
| whale shark | 79% → 51 / 47% | 67 / 66% → 25 / 30% | 71% → 54% | 63% → 33% | 63% → 42% | 52% → 33 / 31% |
| oceanic whitetip | 68% → 39 / 41% | 62% → 56% | | | 64% → 50% | 62% → 44% |
| green turtle | 61% → 62 / 61% | 62% → 52% | 59% → 52% | 62% → 69 / 68% | | |
| whitetip reef shark | 33% → 24 / 23% | 23 / 24% → 18 / 17% | | | 44 / 37% → 87 / 93% | 0% → 0% |
| grey reef shark | 32% → 40 / 37% | 36 / 37% → 37 / 39% | | | 25 / 26% → 26% | 35 / 34% → 20 / 24% |

Heading along the frame on the near side, level 1: 61–62% → 53–55% (six big), 62% → 45% (second), 46% → 39% (demo); level 5,
54–55% → 27%, 46% → 29% and 28% → 12–14%. With the haze from 0.70 the clear view reaches past the level's frame up and down the
view (its lanes, at 0.88 of it, are at 0.91 of the frame there), so on the far and near sides "within 0.07 of the frame" partly
measures a body using the clear water the later haze leaves: the grey reef shark's rise at level 1 and the green turtle's with the
second lineup at level 5 are that, out of the haze. The plan's targets (each species within 0.07 of the frame under 15% of the time,
along the frame under 15% per side) are not met, and at the Coral Reef's first level they cannot be while the animals keep to their
water: even the nearest lane a body may take (its island clearance and 0.2 out from the water it fits in) lies past 0.93 of the frame
for 58% of the way round for the manta (73% of the near side), 42% for the green turtle, 32% for the whale shark, 28% for the
whitetip reef shark and 21% for the oceanic whitetip (38%, 24%, 11%, 14% and 9% at level 5). The acceptance wants restating, against
the time a body could be clear of the frame, or against the haze. A smaller `CLEAR_VIEW.need` (0.2) and wider sides (0.95) were
tried: neither moved these shares beyond the runs' noise. The manta's and the whitetip reef shark's regressions in the demo lineup
are of their first minute or less after joining (the manta at level 5 swims in against its way round and turns about once it has
arrived, a smooth half turn of about 9 s); with them on the island from the start they are at or under base. What changed for the
worse: the whale shark is near the edge of its water (its shallows) 17–18% of the time at level 1 (8% on base), and the big bodies
turn at more than 0.7 of their top rate more often (11–24%, 6–15% on base), swinging round their oval rather than running straight
along the frame.

## Stalls

An animal never beats its tail in place against nothing:

- **One sea** (`seaWater`). A body's water is only the water that joins the open sea round the island by a way at least three cells
  (0.75 units) wide: a flood fill from the field grid's edge, which is the same far out whatever the level or frame, so the water
  found is too. Lagoon pockets and dead-end channels behind the reef's crest count as too shallow (the reef fish and the garibaldi lose
  some of the Coral Reef's lagoon), and every leader starts inside its water, as it will judge it, at least `START_FREE` (0.1) clear of
  its edge.
- **Sliding** (`WALL_SLIDE`, 0.15). Pressed against the edge of its water, where every step into it is taken back (`leaveShallows`),
  what of its way points into the edge is taken out, and so is what of its way on round does, before the `ONWARD` floor: it slides
  along it. Where the water is narrower than its clearance from the shore (`PINCH`), the middle of it is as clear as it keeps, so the
  two sides never take turns turning it back and forth.
- **The watchdog** (`STALL`, `watch()`). On the fixed step: an animal that over the last 2 s (smoothed) has got less than 0.3 of the
  way its swimming should take it, or over the last 10 s back and forth, swimming at more than half its cruise, steers for the deep
  side of its water for 4 s; not yet moving freely then, it turns about and goes round the other way in a smooth half turn
  (`turnAbout`, also on the motion for a scene to ask for). Both are counted in the performance report ("animals unstuck") and shown
  by `inspect()` (`stall`).
- **After a charge** through the tuna school, the pull of the clear view leaves the great white to run its line, as the frame did.
- **Every rest ends.** A pause's hold, dash and the two seconds they ease out over end before the next pause comes round
  (`hold + dash + 2 < every`, checked for every species): the goliath grouper, wobbegong, nurse shark and lionfish used to rest again
  before they had moved on.

`lanes.ts` (48 scenes each for the reef fish, the garibaldi and the southern stingray) and `stucksweep.ts` (every island at levels 1
and 5) find no stalls at 60, 30 and 20 steps a second (9 stalled scenes before); the watchdog steers an animal for deeper water once
or twice in the whole sweep (90 scenes of 180 s) and never turns one about, and never fires in the standard scenes of
`marine-motion.test.ts`. (They judge a stall against the pace the animal swims at, `inspect().speed`: its pose's pace is now what it
covers. The one 20-second window under 0.15 units they still find, a great white at the Mangroves, is a charge through the tuna
school and back, 7 units swum.)

With the haze from 0.70 and the clear view's band (after the review fixes), the same sweeps find no stalls at 60, 30 and 20 steps a
second (at 20, the great white's charge at the Mangroves again), and the watchdog steers one animal for deeper water once in the
whole sweep at 60, never at 30 or 20, and turns none about. The sweep's time within 0.07 of the frame is highest for the wobbegong
(51%; 60% on base), the leatherback (41–42%; 63%), the humpback (40%; 62%), the southern stingray (33%), the nurse shark (30%; 45%),
the mantas (20–29%; 31–35%), the goliath grouper (28%; 42%) and the mola (22–23%; 40%): the plan's 20% is not met for them, for the
reason in "The clear view" (their water lies near the frame), and the wobbegong is a bottom-dweller lying on its reef there for long
spells.

## The pose

`pose.speed` and `pose.pace` are what the animal really covers over the ground each step, after the land, its water and its frame
have had their say (`travel`, smoothed over a fifth of a second), not the pace it was asked to swim at: held at the edge of its water,
it slows its stroke. A free cruiser's pace is its swimming pace to within 0.05; held against a wall of shallows across its way, an
animal's pace is under 0.25 whenever what it covers has been under a tenth of its swimming pace for a second. Two fields for the rigs, interpolated like the rest:
`thrust`, how hard it is speeding up or easing off toward the pace it aims for (a share of its cruise, -1 to 2), and `intent`, the
turn it is setting itself to make (-0.8 to 0.8 rad). Both are the same at 20 and 60 fps and at 30 steps a second. And `moment`,
the moment it is playing (`'patrol'`, `'circle'`, `'turnabout'`; see Moments), not one of its numbers: not enumerable.

## The explorer's options

`createMarineMotion(…, { frameZ, view, focus })`, all off unless passed (Home passes none):

- `frameZ`: the explorer's taller frame (its half-height); the clear view is fitted to it, centred on the island.
- `view(y)`: what the explorer's camera shows at a world height, in the island's own frame (`ShownView`). Arrivals and departures are
  judged against it, where the body really is: a newcomer starts out of it, along the nearest way round with somewhere out of sight
  within 20 units of its place; with nowhere (the whole archipelago in view), it rises into view where it lives, out of the deep, over
  `EMERGE_SECONDS` (3), instead of swimming in in plain sight.
- `focus`: where the camera looks along z when there is no `view` (the card's, `CARD_FOCUS_Z`).

A body's water is the same whatever the frame (`marine-view.test.ts`, each motion made from fresh modules so neither finds the
other's water cached). With the explorer's frame (the last level's height) at the Coral Reef's first level, its animals spend 11%
(the big bodies) and 12% (the reef's) of their visible time on the frame's straight top and bottom edges (30–31% before) and 38% and
29% in its outer tenth (68% and 51% before), at 60 and 30 steps a second. That is short of the plan's 10% and 25%: the deep water the
big bodies and the reef's rays and turtles keep to lies near the frame's sides and corners at the first level (the spotted eagle ray
26% and 59%, the reef manta 20% and 58%). Holding a body's give-way to the oval itself in the explorer brought it only to 8% and 12%,
35% and 26%, so it is not done; the test holds them under 13% and 40%, so wave 2 starts from what is measured. The explorer's own
camera (explorer-lands-on-life) is where to look again.

## Depth

Animals swim in the water over the seabed under them, never in it. Where in that water, and how the
steering keeps them to places with room for them, is in `src/lib/seabed.ts` (the bottom),
`src/lib/marine-bodies.ts` (the bodies and where each lives) and the height code of
`src/lib/marine-motion.ts` (`swimHeight`, `settleHeight`).

**The bottom.** One function, `createSeabedField`, gives the seabed for the depth map the water and
seabed are drawn from (`ocean-mesh.ts` asks it) and for the animals above it, so what they swim over is
what is drawn. `createSeabed(level, shape, world)` bakes it for one island's animals once per island and
level: a grid every .1 unit with the beach, shelf, the Coral Reef's lagoon and crest (`seabedProfile`), the
bank between the islands in the explorer (`world`: all the islands and which this is), and the things standing
on it, as domes (the Coral Reef's coral heads, showpiece corals, reef rock, dens and anemones; the Shipwreck's
steamer). `floor()` is everything; `ground()` is the bare seabed, which the reef's own animals (octopus, cuttlefish,
moray, clownfish) live in and against. Looking a height up is a bilinear read of the grid, never a profile.

**The bodies.** Each model's reach from its middle is a *hull* (`HULLS`): how far its body hangs below, how far
its fins or wings, nose and tail do (a shark's tail hangs lower than its nose), how high its back or dorsal fin
reaches, and half its span and length, measured from the shipped models over a swimming stroke at cruise and in
gentle turns and climbs, rounded up. `npm run verify:marine` checks that no model has grown past its hull. Seven
points of a hull (keel, nose, tail, both sides halfway out, both fin tips), turned as the animal is drawn (roll,
then pitch, then heading), must each be at least a *margin* (`marginOf`: .03 plus .03 of its half length, so a
whale shark keeps .14 and a clownfish .04) above the seabed under it.

**Where each lives** (`STANCES`, and `stanceOf` for species that share a family model):

| Stance | Who | Swims at |
| --- | --- | --- |
| `bottom` | rays, stingrays, sawfish, guitarfish, wobbegong, zebra and nurse sharks, whitetip reef shark, groupers, lionfish, batfish, leafy seadragon, dugong, and the bottom-living fish (frogfish, stonefish, eels, jawfish, lingcod, mandarinfish) | `band` units above the lowest its body may be (.03–.12), following the bottom |
| `reef` | reef fish, angelfish, parrotfish and wrasse, turtles, trevally, barracuda, eagle rays, grey and blacktip reef sharks, lemon and sand tiger sharks, tarpon, seals, sea lions, otters, jellyfish, the iguana | `band` of the way up the water between the lowest it may be and just under the surface: .3 for the low ones (the garibaldi, the angelfish) to .9 for the jellyfish and 1 for the iguana, which swims at the surface |
| `open` | whale shark, great white, tiger, hammerhead, thresher and Galápagos sharks, mantas, mola, whales, orca, sailfish, dolphins, whitetip, leatherback | .3 (whale shark, whales) to .75 (the dolphin and the sailfish): the deeper ones deep, off the reef |

Air-breathers still come up to breathe and the dolphin still leaps: those start from wherever its depth is.

**Its height.** Each step, `survey` finds the lowest its middle may be here (`lowestMiddle`: every hull point above
the bottom under it by the margin, at its heading, pitch and roll), the same a second and a half and two and a half
seconds ahead along its way (so it climbs a slope in good time), and the highest (its back just under the surface).
It aims at its place between them (`swimHeight`), over the *envelope* of the lowest: it rises with the bottom at
once and sinks back only at .3 units/s, so it never zigzags with broken ground (and the look-ahead never lifts
it above where its back stays under the surface: the steering is what turns it from a shoal ahead). Its height eases to that as it
always did, and is never below the lowest, whatever a breath, a plunge or a dive do (`settleHeight`). Where the
water is too shallow for it (the lowest above the highest) it rides the lowest, with its back out of the water,
and the steering keeps it from such places. Its pitch follows the slope it swims along (`slope`, the climb of its
height, as the angle of its path, a little over half of it, up to .3 rad), and a breath or a dive tips it as they
always did. What is published each frame is checked once more against the bottom under where it is drawn, with
the dive's sinking added: the interpolation between two steps, the surge rocking a seadragon, none of it can
put a body below the seabed, and a body that has a tail or fin over the dry sand is nudged out along the shore.

**Where it fits** (the steering). A body too big for the water at a place (`tooShallow`: it could not swim there
along the coast, going either way, or turned either way off the coast by up to .45 rad (three headings for a small body, up to nine for the widest: close
enough that a wingtip is within about the bottom grid's own reach of its place at one of them, so a wall is not stepped over
between two), with the whole of its hull above the bottom and no more than the top fifth of its back out of the water) is *shore* to it. The island's steering field for that animal (`avoidShallows`) is the
land's distance blended with the distance to those places, which count `offset` units nearer than they are (its
island clearance and .05, less the room it keeps from them, `shallowClearOf`: .1 for a fish, up to .5 for a whale), so everything
that follows the coast follows the lagoon, the crest and the shelf as well: roaming at its distance offshore,
the predictive turning away, lanes measured offshore, the U-turn's room, followers' clearance, leaps. A whale shark
at the Coral Reef keeps beyond the reef; a clownfish keeps to the lagoon. It starts at the first water with the
room its band asks for (with no part of its body on the dry sand), or where there is most, and its band reaches
no farther than the water does (a lagoon narrower than the band puts it in the middle of the lagoon). A body taller than the deepest water there is (the sunfish, on its side) fits where the water is deepest and no
more, with whatever of it stands out of the water standing out.

**The biggest animals and the Coral Reef's shelf.** The Coral Reef's crest comes almost to the
edge of the frame, and a whale shark, a manta or a leatherback needs a unit of deep water beyond the slope outside it for its
wingtips (the hulls' `wing` and `width`). So the reef's outer slope, which ran down gently to a floor out past the frame, falls away as a steep wall just past
the coral (`OCEAN.reefCrest`: `wall`, shelf reach 1.96 to 2.16, to a floor `drop`, .6, deeper than any other island's, in
`src/lib/ocean.ts`; the island, the beach, the lagoon, the crest and its shoulder are as they were): the water just outside
the crest is deep enough for the biggest bodies from about the edge of the frame, not past it. At the last two levels it runs on
round the islets' reefs, which reach out toward the edge of the picture: from right at their crest's outer edge, more steeply
(`isletWall`, 1.84 to 1.96 of an islet's own measure), turning into the main island's wall where the two reefs meet
(`wallMeasure`, `Near.islet`: over half a unit of how much nearer the islet's shore is), so there is no seam. The wall is in the one depth
field the water is drawn from and the animals swim over (`seabed-lattice.ts` has rings of its own on it, at fixed values of the
reef's measure of distance, so each is at one height round the island; from the wall out, they are at fixed values of the wall's
own measure, found along each ray where it last reaches their value, so they run round the islets' reefs as the wall does, and
the main island's rings that reach out over an islet's lagoon and crest are kept as they were inside the wall, the wall's top on
the straight run from them as before, so those are drawn just as they were), so what a body avoids is what is drawn. (The seabed is
drawn without depth testing, so its triangles are drawn farthest from the camera first, `farthestFirst` in ocean-mesh.ts: a wall
that steep hides the floor beyond the crest, and drawn the other way round that floor would be painted over the crest; and what
the depth map, which is read from above, makes of a wall, is made deeper blue the deeper it really is, so that it reads as water.) With the
view zoomed out a tenth (`VIEW_ZOOM`, [A growing ocean](#a-growing-ocean)), what is left is a ring of deep water round the island,
inside the frame, all the way round for every body at the first four levels (narrowest, .16 units to spare, for the humpback, the
leatherback, the sunfish and the oceanic manta in the south at level 1), which each of them goes round in like any other animal:

- the places too shallow for it are held to exactly (`leaveShallows`: a step that takes it into them is taken back, so that it moves
  no faster than it swims: heading into the edge of its water it is turned aside, heading along it, it slides), and every body is
  held to the frame's bounds the same way (1.13 of the usual frame, or 1.09 of its own ocean, `factor` times the usual where its
  water asks for more room, `src/lib/shelf-water.ts`, at most 1.15; a pod's follower, which swings a little wide of its leader, 1.11);
- the water it keeps to is the places too shallow for it *opened* by `SPECK` (.25 units): a thin streak of them (where the coast's
  direction turns between two of the field's cells, a body heading along it swings its tail over a slope at one and not the next) is no
  shore, so what the steering follows is the water's shape, not its specks;
- held at the frame's bound with no water it fits in short of it (`HOLD_GIVE`: within .02 of its bound), it is no longer turned out of
  the shallows: it goes on round along the frame, riding over them, rather than leave the view or turn back, and keeps level while it
  has no room under it (`LEVEL_ROOM`: tipped, a long body's nose would stand out of the water, banked, a wingtip would touch the bottom);
- the places too shallow for it are judged under its body at whatever depth it is (`own`): a water's fields are judged for a body at
  the usual depth, seen `SHALLOWS_SHIFT` (.4) nearer the viewer than the bottom under it, and one swimming nearer the surface is seen
  less far from it, so it would otherwise keep a third of a unit too near the shallows on the far side of the island;
- an open-water animal riding with more of its back out of the water than is natural heads out to sea as hard as it can
  (`RIDING_OUT`), the frame's bound still holding it: its water's field is a quarter-unit grid, and where that water is a strip along the
  edge of the view its edge can be a little inside the place where the body clears the bottom;
- its ocean is widened (`factor`) until all but a twentieth of the directions round the island have a stretch of its water in them
  (`CUT`), so that where the deep water round an islet's reef is narrow, in a few directions only, the frame does not hold it off it.

The steering's shore field (`createShoreField`) reaches out past the frame's bound at the last level (8.5 units each way, on cells
13/72 of a unit, as before): it stopped at 6.5, and out past that, where the biggest bodies go round the islets' reefs at levels
5 and 6, its direction was wrong, and with it the side a body's fins were judged on. At the last two levels the deep water round
the islets' reefs is narrowest at the bottom of the view below the southwest islet, where the frame comes within a little more than
a span of two units of its wall: there the humpback and the leatherback ride over the top of the wall for a few seconds of each lap
(in the sweep at level 6, under 5% of the time for each of the widest bodies; at level 5 about none). The tuna school
asks for less (`SCHOOL_SHELF`, a pass a unit wide in an ocean 1.1 times the usual, and its fish are kept out of water too shallow for
them). At the Coral Reef every large animal is in view (inside the camera's picture, on a phone's canvas) all the time, at every level
(`npm run verify:swim` reports the share out of view and in water too shallow for the body, per animal).

**The bottom, as the grid has it and as it is drawn.** The baked grid (`Seabed.floor`, `solid`, `ground`) holds the highest the
drawing is within a tenth of a unit of each point, so what is read between its points is never lower than the drawing: a body
that clears it clears the seabed. Over a steep slope that is a good deal higher than the drawing (the Coral Reef's outer wall
drops about two units in a third of one), which is right for a body that must not touch it and wrong for one that lies on it.
So the reef's own animals (the octopus, the cuttlefish, the moray) and the tuna school's fish, which are smaller than the grid's
reach, read and clear the bottom exactly as it is drawn (`Seabed.exact`: the very triangles of the water's seabed, found in a
grid of lists).

**Diving.** A dive never sinks an animal into the seabed: it sinks as far as the water under it leaves it (drawn, less half its margin, since what is drawn is not where the last step put it)
(`sink`, from `room`, easing as the bottom rises under it); a sound-out fades out of sight where it is when there is no more
room, in the same time. How far a deep pass may sink for what is drawn of it (`reach`) is in
[Dives, deep passes and breaths](#dives-deep-passes-and-breaths).

## Dives, deep passes and breaths

The cast stays on stage (plan item steady-cast): every open-water animal is in sight nearly all the time, its dives are passes
under the others, and the few that go out of sight do it one at a time, right after a breath, and come back up near where they
went down. The dive itself is `src/lib/ocean-depth.ts`; deciding, judging and breathing are in `src/lib/marine-motion.ts`.

- **The cycle.** 80 s (`DIVE_CYCLE`). An animal is up in the water for 0.8 of it with two species on the island and 0.65 with
  eight (`sampleDive`'s share, following the number of species as it eases, so no dive jumps as one joins). Each lane's cycle is
  offset by its number's binary digits reversed behind the point (`laneOffset`: 0, .5, .25, .75, .125, ...), so lanes 0 to 7 go
  down exactly an eighth of the cycle (10 s) apart, each new lane in the middle of the widest gap. (The golden ratio put lanes 0
  and 5, and 2 and 7, under a tenth of the cycle apart; with the old 38 s cycle up only 35% of the time with eight species, groups
  of three to five went down within two seconds and came back as a clump.)
- **Deep passes.** The rest of each cycle an animal passes deep: down to half a dive (`PASS.depth`, 0.83 units) over 5 s, along
  there, and back up, drawn all the while (its `fade` is 0, its opacity never under `PASS.opacity`, 0.85): a darker, bluer body
  under the others (the water's own tint by depth), tapped on its body as ever. It counts for the others' lanes as an animal in
  sight. Breaths, leaps, pauses, barrel rolls and the great white's charges wait for it as for a dive (their checks read how deep
  it is, not how much of it is seen).
- **Where a pass is drawn.** Sunk, a body is drawn nearer the viewer (`apparentShift`: half a unit for every unit down): on the
  island's far side toward the island, on its near side toward the bottom of the view. Its apparent shift follows the pass, so its
  island, frame and clear-view checks, its lanes and the reef's view of it all see where it is drawn. How far it may sink
  (`reach`, `viewReach`, looked at every 3 steps while a dive is due) keeps what is drawn of it no nearer the shore than its island
  clearance, no nearer the shallows it keeps off than its swimming does, over water no shallower than half a unit (the reef's
  crest, drawn where it is), inside its clear view (outside it, it does not sink at all), and no farther out in the level's frame
  than 0.93 of it (`REACH.frame`), unless its swimming has it there already: a pass never draws a big body out against the frame.
  All of it is judged from where the body is drawn at its swimming height, not where the pass has it now (the shallows check took
  the place the pass already had it, so its reach shrank as it sank). The bottom of a pass still rises and falls as the body swims
  on, by about half a unit at level 1 and a third at level 5 (the median pass), because the room it has under it changes along the
  way: the shore, the water's depth, its clear view, the frame and the bodies over and under it. In the explorer, whose frame has no haze at its edges, it also sinks no farther into the
  frame's outer tenth than its swimming takes it (`REACH.edge`). Where there is less room the whole pass is shallower, and it rises
  back no quicker than half a unit a second. It never sinks down into another animal drawn under it on screen (it stays
  `UNDER_CLEAR`, 0.35, above it), and one passing under another it overlaps keeps 0.35 below it until past (`holdUnder`): a pass
  goes under the others or over them, never through, and far enough apart to be drawn one over the other. `swim-depth.test.ts`
  checks the drawn place of every pass on every island at every level. Big bodies at level 1 (the scratch simulation of six of
  them, 300 s) are drawn on the frame's edge (over 0.93 of it) as often as they swim there, a pass adding nothing: the manta
  67% of the time (76% and 70% at 60 and 30 steps a second in wave 1's 0423ec4), the green turtle 60% (61–62%), the oceanic
  whitetip 41% (39–41%), the grey reef shark 41–42% (37–40%), the whale shark 54% (47–51%), the whitetip reef shark 31% (23–24%),
  the near arc 67.8–68.0% (67.3–67.5%). The whale shark and the whitetip reef shark swim out to the frame more than in 0423ec4
  because every animal now counts for the others' lanes all the time (half of them used to be faded out of them) and the passer
  swings wide; with the cast's spacing off (see [The cast on the card](#the-cast-on-the-card)) the whitetip is there 38% of the
  time. The same holds in the explorer (1200 s): its big bodies swim at its top or bottom edge 14.4–14.8% of the time and in its
  outer tenth 39.7–40.9% (0423ec4: 13.4% and 38.9%), the same where they are drawn; spread round their island as on Home they
  would be at 13.7–14.0% and 38.8–39.1%, but over the four minutes `marine-view.test.ts` pins (13% and 40%) they swam the edges
  more (14–16%), so the explorer's islands keep their own pace.
- **Sound-outs.** A sounder (`Movement.sounds`: the humpback, sperm whale, orca, dolphins, sea lion, harbor seal, dugong and the
  four turtles) sounds out on every second cycle instead of passing: from 0.825 of the way through the cycle (`SOUND`, the same
  however crowded), 14 s down out of sight. Lanes 0 to 3 sound out on even cycles and 4 to 7 on odd ones (`soundingCycle`), which
  spreads an island's sound-outs round the two; as its cycle begins a group decides (`decideSound`, on the steps, so the same at
  any frame rate) and never sounds out within 2 s of another group's sound-out decided before it, in the scene's first 30 s, or
  while arriving or leaving (`SOUNDING`). Turns are fair: no one share of the cycle spreads eight lanes' sound-outs evenly over
  the two cycles (lanes 0 and 7 begin theirs 10 s apart, the others 20 s), so a group that gave up its last sound-out for another's
  goes first the next time the two would meet, and the other skips that cycle. Two sounders that close take turns, each sounding
  out once every four cycles (320 s), instead of lane 7 never sounding out at all. A sound-out lasts the rest of its cycle from
  `SOUND.start` (`SOUND.seconds` follows from it). Below a pass's depth it eases to half its cruise, so it comes back up within about 2.5
  units of where it went down (1.5 to 2.4 in the sims, against 4 to 8 for the old dives). A pod's members go down 1.4 s apart
  (`DIVE_STAGGER`), so no more than two of them go out of sight, or come back, in any two seconds.
- **Breaths.** An air-breather's breaths keep time with its dive cycle (`breathCycle`, `BREATHS`): as many a cycle as fit `every`
  apart (one at least), the first 2 s into it, those that would meet a pass or a sound-out skipped. A sounder's last breath before
  a sound-out ends as it goes down (a pod's members one after another, `stagger` apart; never a leap on that breath). So every
  breather comes up at least once in every two minutes it is not sounding out. The turtles breathe now, once a dive cycle (80 s:
  any `every` from 40 to 80 s fits one breath a cycle), and on a sounding cycle again just before going down: the green turtle
  rising over 3.4 s, 2.6 s up with its middle 0.12 below the surface; the hawksbill and the loggerhead the same; the leatherback
  rising over 4 s. (Their `every`, 50 to 70 s, is how often they would like to breathe; the cycle rounds it to one breath.)
- **Rings.** Each breath leaves one ring of foam on the water as it first comes 0.85 of the way up (`BREATH_RING`), sized by the
  body (0.3 for the smallest to 0.65 from a whale's half length). `MarineSplashes` draws them with the leaps' splashes from one
  pool of 12 (`SPLASH_POOL`, each kept `SPLASH_LIFE`, 1.1 s): a new splash takes a spent place, and with none spent a breath's
  ring is left out rather than overwrite a leap's splash still on the water. Lite draws the rings without droplets; with reduced
  motion the simulation is still and none come.
- **The renderer** (`animated-marine.tsx`) fades a body by its dive's `fade`. In the explorer, on an island off the focus
  (`IslandFocusContext`, island-focus.ts), a deep pass fades the body out going down and it is not drawn at the bottom, as the old
  dives were, easing over a second as the focus moves: that island's animals are small at the edge of the view. Home's one island
  is always in focus. A body passing deep under another that is drawn over it on screen (the pose's `covered`: their footprints
  overlap) rests its swimming strokes until it is out from under (its rig and clip are not stepped), and on the lite tier it is
  faded out the same way and not drawn while covered: it is mostly hidden there, and an emulated or weak GPU is spared a skinned
  body. Its rig's sinking speed comes from its dive's height the frame before, so each body asks the motion for its dive once a
  frame, and the dive it gets is the one the motion made for that call (nothing more is made for it).

Measured with a scratch simulation of the demo log's Home (its eight species, the tuna school and its turns, 300 s, 4 samples a
second; levels 1 and 5, at 60 and 30 steps a second), before (fb227db, and wave 1's 0423ec4) and after:

| | fb227db | 0423ec4 | Now |
| --- | ---: | ---: | ---: |
| Open-water animals in sight (opacity over 0.5) | 53% | 52–53% | 100% |
| Changes to who is in sight and in view a minute, turns aside | 26 | 26–27 | 0.2 |
| Samples with 2 or fewer animals in sight | 14–19% | 13–20% | 0% |
| Most animals fading out, or back, within 2 s (turns aside) | – | 5 | 0 (out), 1 (back) |
| Widest arc round the island with nobody in sight: median, and share over 180° | – | 176–183°, 49–52% | 88–92°, 0% |
| Samples with at most 2 pairs of footprints overlapping on the card | 59–68% | 61–73% | 12–31% |
| … pairs of different species only | 92–93% | 90–94% | 75–83% |
| … of different species within 0.3 of each other's depth | 98–99% | 98–99% | 99–100% |
| Samples with 4 or more animals each within a body length of another | 18–25% | 21–23% | 45–54% |
| … 4 or more different species among them | – | 0.1–5% | 0.3–4% |

### The cast on the card

Keeping every animal in sight puts about twice as many bodies on the card as the dives left (ten at level 1, on a ring of deep
water some 28 units round), so the cast has to keep apart where it is drawn rather than by going out of sight. It goes round as a
carousel: those going one way round are a ring, the others a second ring going the other way, and each ring keeps its groups spread
along it while the two pass through each other.

- **Spread round the island** (`SPACING`, in steer(), on Home's card). Every group's leader going the same way round as others
  eases its pace toward the middle of the free water between the one ahead of it and the one behind (nose to tail along the way
  round, a group's tail its last follower's): up to 39% slower, or up to 25% quicker but never past the top of its own cruising
  pace (its swing and surge), in full where the free water on one side is one and a half times the other's, eased over half a
  second. Those going the other way round pass through quickly and are left out, and everyone keeps the pace they have while a
  leap is under way (its room was judged with them going on as they were). One still swimming in to its place counts already.
  Its strength was chosen against the tests that pin how the swimming looks as well (the grey reef shark's lean, the dolphins'
  leaps clear of every other body, their leaps on a busy surface, the tuna school's tap target stretched by the great white's
  charges): these are single runs, and settings a little either side failed one of them by a hair. At 40% slower the great white
  met the school half as often as on wave 1 (1.25 charges into a panic in four minutes over 16 seeds, against 2.06); at 39% it is
  2.00, every seed stretching it. The explorer's islands keep their own pace (see
  [Where a pass is drawn](#dives-deep-passes-and-breaths)).
- **A newcomer joins its ring where it has room** (`freeAngle`, `CAROUSEL`: `join`, `apart`). It arrives at the middle of the widest
  stretch free of those going its way round (of those, the one farthest from everyone else), not merely the point farthest from
  everyone: that could be right behind one of its own ring, the two then riding nose to tail for a lap. And it never arrives within
  0.6 rad (about 34°) of another group, whichever way round that one goes (where no angle is so far from every group, as far from all
  of them as it can): a silky shark joining 26° from the bumphead herd fell in with it and rode along for 110 s, a knot in 20% of that
  run's moments. One gap is left. Where the angle chosen has no water the newcomer fits in well inside the frame (`makeLeader`; most
  often a big body on the near side of the card), it is moved a twelfth of the way round from there, whatever is there: in one run of
  the 32 below (the demo lineup at level 1, 30 steps a second, the turns 23.1 s late) that put a silky shark 18° from the herd, and
  the two rode together for 70 s, a knot in 27.5% of that run's moments. Moving it to freeAngle's next best angle instead mended that
  run (8.6%) but bunched the demo Home's arrivals, which are all added this way (over the runs measured, knots at level 5 rose from 1.3%
  to 5.3% of moments and empty quarters at level 1 from 6.9% to 11.4%), so the move is as it was.
- **A brief pass past one resting** (`CAROUSEL`: `zone`, `wait`, `quicker`, `limit`). A leader pressed up behind the one ahead in its
  ring (within a unit of it, nose to tail, for 8 seconds while easing off all it may) passes it if the one ahead stops to rest now and
  then (`Movement.pause`) and it is quicker by nature (`paceOf`: its cruise less the time it spends stopped in its pauses, 1.15 times
  the other's or more): the two leave each other out of their spacing, the passer quickening and the other easing off, until the
  passer is a unit clear ahead (30 s at most). Before, a quick one caught behind a whitetip reef shark resting on the bottom (14 s of
  every 26) rode nose to tail behind it for half a minute or more, and every animal crossing the pair made a knot of three groups; the
  wave-2 phone capture shows the dolphins and the whitetip reef shark so for 45 s. One held up behind a quicker one that has only
  paused keeps back, and the other moves on (an earlier try let either pass, and a bumphead herd spent 30 s overtaking a green turtle
  at its own pace). Passing any slower one was tried too: two going side by side across the ring's water leave no room for those
  coming the other way round, and in the pod test's scene (a dolphin pod crossing a whale shark, a tiger shark, a reef manta and a
  mola going the other way, `marine-groups.test.ts`) the pod's members met them at their depth 0.9% of the time over 16 seeds, five
  seeds over the test's 1%, against 0.2% and none without the passes. Passing sooner (3 s) took the oceanic whitetip out along the
  frame on Home's first level (52% of the time beyond .93 of it, against 41%).
- **Moving on through a crowd** (`CAROUSEL`: `reach`, `full`, `crowd`). Where a leader's stretch of the ring (50° either way, everyone
  there counted whichever way round they go, and the tuna school) is more crowded than an even spread, it quickens by up to 60% of its
  spacing's quickening, in full at three times the even share. It quickens the less the more it is making room for another in its
  lane (`busy`): hurried through a crossing, the two have no time to part in depth. Without that, in the pod test's scene (16 seeds)
  the pod's members met others at their depth twice as often as on wave 2, mostly the dolphins through the whale shark (0.42% of the
  time on average and 0.78% at worst, against 0.2% and 0.4% with it, and wave 2's 0.2% and 0.3%). It never slows in the empty
  stretches for it: slowing took the lean out of the grey reef shark's turns (a slower body banks less on the same curve; its median
  bank fell to 5.6°, under the test's 6°). The reef's own animals are not counted: the open water pays them no attention
  (`reef-life.test.ts` pins that it moves exactly as it would without them). The hunt is left alone: a great white hunting the school
  keeps its own pace, its stalking deciding it, and so does any leader within 50° of the hunter or of the school it hunts. Hurried
  past the hunt, the whale shark and the tiger shark kept the great white from the school: over 48 seeds of the tuna test's scene,
  1.79 charges into a panic in four minutes, and 47 seeds stretching the tap target. Left alone, 1.94 and all 48, as on wave 2
  (wave 1: 2.19 and 46).
- **Part in depth where they cross** (`PART`, `part`). As two groups' animals' footprints, where each is drawn, come within 0.6
  of each other, the higher rises up to 0.2 and the lower sinks up to 0.35, so one is drawn passing over the other, never through
  it at its depth; a deep pass keeps `UNDER_CLEAR` (0.35) from the body over or under it the same way. Parting by the hulls as drawn,
  a second ahead of a crossing, the higher rising more where the lower is held by the bottom, and wider passing lanes in shallow
  water were all tried and measured no better (overdraw at one depth 11.0% and 4.0% on the two lineups below, against 11.4% and
  4.1%, over the probe's first runs), so the parting is as it was.

**Measured** (a scratch probe: every drawn body projected through the card's camera, four times a second over five minutes, after the
first ten seconds). A *knot* is four or more bodies of three or more groups, each within a body length of another on the card (centre
to centre, their two hulls' half lengths); *overdraw* is two groups' footprint ellipses on the card overlapping by more than 30% of the
smaller, at one depth (within 0.3); an *empty quarter* is one of the card's four quarters round the island's middle (split by its
diagonals) holding no group while another holds four or more (every group by its leader, each reef animal, and the school). One run is
one path of a chaotic scene: a turn a few seconds earlier or later moves a run's figures by several points, and a single run flatters
or condemns any setting. So each lineup is run 32 times, its turns 0, 2.3, 5.1, 8.7, 13.3, 17.9, 23.1 or 31.7 s later than logged, at
levels 1 and 5 and at 60 and 30 steps a second, and the table gives the mean of the 32 with the worst run in brackets. The *demo
lineup* is the one the older tests use (two octopuses, a cuttlefish, an oceanic whitetip, a crocodilefish, a grey reef shark, a whale
shark and three bumphead parrotfish, with eight turns); the *demo Home* is the demo log's own opening cast and turns as the web build
took them (recorded from it, each animal joining as its model loads).

| | Knots (worst run; level 1, level 5) | Overdraw at one depth (open water only) | Empty quarter (worst run) | Widest empty arc, median |
| --- | --- | --- | --- | --- |
| Demo lineup, wave 1 (0423ec4) | 5.7% (10.0; 6.8, 4.7) | 23.8% (10.7%) | 19.3% (27.7) | 164° |
| Demo lineup, wave 2 (5ccd47e) | 6.0% (14.0; 8.7, 3.3) | 12.7% (5.8%) | 6.7% (13.7) | 92° |
| Demo lineup, the carousel | 4.5% (27.5; 7.0, 2.0) | 12.2% (5.3%) | 5.5% (10.8) | 89° |
| Demo Home, wave 1 | 16.2% (23.8; 12.5, 19.9) | 8.9% (8.9%) | 17.3% (24.0) | 132° |
| Demo Home, wave 2 | 2.9% (9.3; 2.6, 3.2) | 4.1% (4.0%) | 10.8% (19.9) | 94° |
| Demo Home, the carousel | 2.3% (5.9; 3.2, 1.3) | 3.1% (3.0%) | 8.6% (14.9) | 93° |

The test's run of the demo Home's cast ("the cast goes round the island as a carousel", below: four runs at each level and cadence)
gives knots in 6.6–6.9% of moments at level 1 and 2.4–2.6% at level 5, against wave 2's 11.9–12.3% and 3.2–3.7% and wave 1's 16–17%
at both, and an empty quarter in 10.1–10.7% and 5.7–6.0%, against wave 2's 9.1–10.3% and 5.2–5.4% and wave 1's 13–14% and 19–21%.
The different-species pairs at one depth (at most two in 95% of samples or more, pinned below) are at most two in 98.6% of samples or
more in every run, and four or more different species are bunched in 0.7% (demo lineup) and 0.1% (demo Home) of samples, against wave
1's 2.4% and 4.3%. A looser count, any four bodies within a body length of each other whoever they are (a group's own members
included), is no lower than wave 2's: 56% of samples at level 1 on the demo lineup against 54%.

Against the plan's targets, plainly:
- *Knots in at most 3% of moments*: met on the demo Home on average (2.3%) and at level 5 on both lineups. Not met at level 1 (3.2% on
  the demo Home, 7.0% on the demo lineup, 6.6–6.9% on the test's cast), nor in the worst runs (the 27.5% is the newcomer moved off its
  angle, under "A newcomer joins its ring" above). At level 1 on the demo lineup the carousel is about wave 1's (6.8%) and a little
  better than wave 2's (8.7%); on the test's cast it is half wave 2's.
- *Overdraw at one depth in at most 2% of moments*: not met anywhere (3.1% on the demo Home; 12.2% on the demo lineup, 5.3% in its
  open water). What is left is crossings where the water is too shallow to part in depth (the bumphead herd and the whale shark on the
  reef's narrow first-level ring, the dolphins over the flats) and, on the demo lineup, the reef's own octopus and cuttlefish over each
  other on the reef flat (3–11% of samples by seed: `reef-life.ts` keeps an octopus clear of morays and other octopuses but not of a
  hovering cuttlefish).
- *An empty quarter in at most 10% of moments*: met on average on both lineups (5.5% and 8.6%), not in their worst runs (10.8% and
  14.9%), and not on the test's cast at level 1 (10.1–10.7%, about a point worse than wave 2 there). Counted on any 90° arc rather
  than the card's four quarters it is 40% (demo lineup) and 52% (demo Home), against wave 2's 45% and 52%; a perfectly even carousel
  of this cast (two rings of two and four, two reef animals and the school) still has such an arc about half the time, so the quarters
  are the measure.

On the phone (the web build at 390×844, the demo log, one frame a second for 90 s, every body's place read from the simulation), one
capture of each, a single path apiece and so only an illustration: wave 2 had a knot in 38% of frames (its dolphins riding behind the
whitetip reef shark for 45 s while others crossed them), two groups drawn through each other at one depth in 13% and an empty quarter
in 23%. The carousel had a knot in 12% (from 70 to 78 s the oceanic whitetip crossing the dolphins as they came up behind the whitetip
reef shark resting on the bottom), two groups drawn through each other at one depth in 4% and an empty quarter in 14%; the widest
empty arc a median of 113°, as on wave 2. Its first version, before the waits for `busy` and the hunt and the join's clearance, had
no knot in its one capture: how far apart single captures fall.

The carousel changes paces along the ring, never lanes, and it leaves where the big bodies swim as wave 2 had them. On Home's first
level (the six big bodies alone, five minutes at 60 steps a second), the share of the time each spends beyond 0.93 of the frame is
wave 2's to within a point (reef manta 67%, whitetip reef shark 31%, whale shark 54%, oceanic whitetip 41%, grey reef shark 41%, green
turtle 59%; wave 1 76%, 24%, 51%, 39%, 40% and 62%), and on the card's right arc 49.5% of samples, as on wave 2, against wave 1's
40.8%. The explorer keeps its own pace, so its big bodies' edges are wave 2's exactly. Wave 1 most likely had them farther in because
its divers went out of sight, and so out of the lane negotiations: with every animal kept in sight, the outer of a passing pair swings
out toward the frame more often. Winning that back is a matter of lanes, not of the carousel's paces, and is left to later work.

The tests that guard the cast (`marine-motion.test.ts`): "the cast keeps apart on the card" pins different species overlapping
at one depth at most two pairs at a time in 95% of samples or more, and four or more different species bunched no more often than
0423ec4 plus five points (10% at level 1, 5% at level 5), on the demo lineup; "the cast goes round the island as a carousel" runs
the demo Home's opening cast and turns four times at each of levels 1 and 5 and 60 and 30 steps a second (the opening cast coming on
0, 0.15, 0.3 or 0.45 s apart, the turns 0, 6.5, 13 or 19.5 s late) and pins the mean of the four: knots at most 10% at level 1 and
4.5% at level 5 (wave 2 fails the first), an empty quarter at most 13% and 9% (wave 2's and a margin).

## Groups

A species that swims in a group is still one species: one discovery, one of the
animated species (`MAX_ANIMATED`), one tap destination (every member opens its page)
and one slot in the dive schedule. Its extra members come from a budget of their own
(`GROUP_BUDGET`: 4 extra animals, 3 where the GPU is emulated; 6 before every animal stayed in sight), given to the dolphins'
pods first, then the sea lions, a jellyfish swarm (alone, a jellyfish is hardly one),
hammerheads and lemon sharks, eagle rays, trevally packs and tarpon, barracuda schools and shoals. Each visit picks the group sizes
afresh within each species' range (`GROUP_SIZES` in `src/lib/marine-groups.ts`):

| Species | Animals | Why |
| --- | ---: | --- |
| Bottlenose and spinner dolphins | 2–3 | Dolphins travel in pods |
| Scalloped hammerhead | 2–3 | They school (famously at the Volcanic Pinnacle's seamounts); great hammerheads are solitary and stay alone |
| Chevron barracuda | 3–5 | Tornado schools (drawn with the great barracuda's model; great barracuda hunt alone) |
| Giant trevally | 3–5 | They hunt in packs, in tight formation (their own model and style) |
| Bumphead parrotfish | 2–3 | Herds |
| Raccoon butterflyfish | 2 | They go about in pairs |
| California sea lion | 2–3 | They play in small groups |
| Spotted eagle ray | 3–4 | They fly in squadrons |
| Tarpon | 2–4 | Small groups that roll up together to gulp air (their own model and style) |
| Lemon shark | 1–2 | Usually alone, now and then two patrolling the shallows together |
| Golden jellyfish | 4–6 | They drift in swarms (millions, in Palau's Jellyfish Lake) |

Clownfish always come as a pair, but on the reef (see [Reef habitats](#reef-habitats)),
outside this budget. Munk's devil rays school too, but share the family ray model, and
a second squadron of wide rays would crowd the ring of water at low levels.

**How a group swims** (`GROUP_STYLES`, per model). The leader roams, passes others in
lanes and avoids the island exactly as a lone animal does, but with its footprint and
island clearance widened to take in its followers' places, and it keeps its whole group
inside the frame: the other large animals make room for the group as one, and it keeps
clear of the island and the frame as one. (The tuna school sees each member on its own.) Each follower keeps a place
beside and behind the leader (`places`): it swims the leader's course, turning as the
leader turns plus a correction toward its place, and catches up or drops back by pace.
It keeps its own clearance from the island, islets and frame, and room from its group
and the other animals at its depth, sidestepping rather than turning back. Places
wander a little (`wander`, over `wanderPeriod`), so no two members move alike; each
member has its own tail phase and depth (`depthSpread`).

- **Trading places.** Now and then (`swapEvery`) two members trade places, or a pair's
  follower crosses to the leader's other side, over `swapTime` seconds; the one
  dropping back passes beneath (`dip`). A member crowding one ahead of it in the group
  also slips beneath it. A larger animal of another species in its way, it passes over if it is the higher
  and beneath if it is the lower, by the depth `FOLLOWER_CLEAR` asks between them as they are in the water now
  (a body's stance is not its species' usual depth), starting while the two are still a unit and a half apart,
  as a change of depth is slow.
- **Along the shore.** A place that would put a follower inside its island clearance
  moves out to the clearance, and the group then swings its places to the open side.
- **Breathing.** Members breathe one after another, `stagger` seconds apart (2.4 s for
  dolphins), those before a sound-out too, and a third member now and then stays under for a
  breath (`skip`).
- **Dives.** The group passes deep and sounds out on its leader's cycle, each member 1.4 s
  after the one before (`DIVE_STAGGER`), so a pod sinks one by one and never three of it go out
  of sight within two seconds.

| | Dolphin pod | Hammerhead school | Reef-fish shoal |
| --- | --- | --- | --- |
| `places` (across, behind) | (0.62, 0.55), (−0.6, 1.15) | (1.05, 1.25), (−1.1, 2.1) | (0.34, 0.4), (−0.32, 0.55), (0.1, 0.92), (−0.38, 1.08) |
| `wander` / `wanderPeriod` | 0.16 / 13 s | 0.35 / 27 s | 0.14 / 7 s |
| `swapEvery` / `swapTime` | 38 s / 4.5 s | 80 s / 7 s | 16 s / 2.6 s |
| `dip` / `depthSpread` | 0.32 / 0.08 | 0.38 / 0.16 | 0.16 / 0.07 |
| `stagger` / `skip` | 2.4 s / 0.4 | – | – |

| | Sea lions | Eagle-ray squadron | Barracuda school | Jellyfish swarm |
| --- | --- | --- | --- | --- |
| `places` (across, behind) | (0.5, 0.45), (−0.48, 0.95) | (0.85, 0.62), (−0.85, 0.62), (0, 1.25) | (0.3, 0.35), (−0.3, 0.5), (0.05, 0.9), (−0.35, 1.05) | (0.5, 0.25), (−0.42, 0.45), (0.18, 0.85), (−0.6, 1.0), (0.55, 1.2) |
| `wander` / `wanderPeriod` | 0.22 / 8 s | 0.07 / 17 s | 0.1 / 12 s | 0.2 / 11 s |
| `swapEvery` / `swapTime` | 18 s / 3 s | never (they hold formation) | 30 s / 4 s | never |
| `dip` / `depthSpread` | 0.3 / 0.09 | 0.2 / 0.07 | 0.14 / 0.06 | 0.08 / 0.1 |
| `stagger` / `skip` | 1.6 s / 0.3 | – | – | – |

To add a group species, give it a range in `GROUP_SIZES`; its model needs a style in
`GROUP_STYLES` (with at least as many places as its largest group has followers).

## Leaps

Now and then a dolphin's breath becomes a leap clear of the water. Everything to tune
is `DOLPHIN_BREACH` in `src/lib/breach.ts`.

- **Rare, and decided once.** As each breath begins, the dolphin rolls once for it
  (`chance`, 0.3): a deterministic roll on the fixed simulation clock, never per frame,
  so any frame rate gives the same leaps and the same visit replays them. Each member of
  a pod rolls for its own breaths; the followers leap more often than the leader (half
  the chance for the leader, which steers for them all, and correspondingly more for the
  others), so the pod's breaths still average `chance`. A breath that rolls a leap also needs no dive near,
  nobody in its pod already leaping (one leap per pod at a time) and the pod's
  `cooldown` (60 s) since its last leap; then, within the breath's first `window`
  seconds (2.5, checked ten times a second), no other large animal close by (`crowd`)
  and a heading it can turn onto (up to about 50°) along which all of it fits: the end
  of the run-up, the arc and the plunge after it clear of the island and islets
  (`islandMargin` beyond its clearance), inside the frame (`frameEdge`), in the clear
  middle of the view short of the haze at the top and bottom (`view`), and clear of
  every other animal at each point of the leap when it gets there (`animalGap`, or
  `podGap` for its own pod). Otherwise it is an ordinary breath. A leap is never forced.
- **The run-up** (`build`, 1.6 s). It turns onto that heading (twice as nimbly as it
  usually turns), speeds up to the leap's speed, dips a little, then sweeps steeply up
  to the surface (from wherever its breath has brought it, with no jump). At `lock` (70%
  of the way) it checks the room once more. Clear, it commits: from here the arc always
  completes. Otherwise it blends into its ordinary breath over `settle` seconds.
- **The arc** (`air`, 1.05 s). A ballistic flight with its heading fixed, `length` (1.3)
  over the water with its apex `apex` (0.6) above the calm surface: it leaves the
  water at about 60°. The body follows its path (nose up out of the water, level at the
  apex, nose first back in), its tail beat stills, it stretches out and its flippers
  fold in (the rig's `air` input).
- **The plunge** (`reentry`, 2.8 s). It dives in at the speed it fell, carries on below
  its usual depth, and eases back up while slowing to its cruise; its heading frees up
  gradually. The stages meet with matching heights and vertical speeds, so there is no
  kink anywhere.
- **In a pod**, the other members keep their own pace and course while one leaps (they
  do not chase it), and it rejoins them after.
- **Water color.** The underwater tint and the waves' refraction are measured per
  vertex from the moving surface, so a body out of the water is drawn clear, and the
  tint comes back gradually along the body as it re-enters, with no pop at the water
  line; the full-quality surface layer is drawn over just the part still under it.
- **Splashes.** Leaving the water and plunging back leave a splash each (the plunge's
  stronger): a ring of foam spreading on the moving surface and thinning away, and in
  full quality a few droplets thrown up and out, all gone in about a second
  (`src/components/home/three/marine-splashes.tsx`, one pooled instanced mesh each for
  rings and droplets, not drawn while the water is calm).
- **Tapping.** A leaping dolphin is tapped on its body as always; slender animals get an
  invisible tap target over the body that moves, pitches and leaps with them.

To see leaps without waiting, set `EXPO_PUBLIC_DOLPHIN_LEAPS=1` (restart Metro with
`--clear`): every breath with room for one becomes a leap (the cooldown still holds).

## Moments

Now and then one animal on the island does something you can read at a glance, so the island stops reading as a conveyor
belt and rewards watching (`src/lib/moments.ts` says what is played and when; the director is `direct` in `marine-motion.ts`).

**Off unless asked for (`moments: true`), for now.** Played on Home's card as they are, the moments broke what the card's cast is
held to, so neither the card nor the explorer plays them yet; `moments.test.ts` and the measurements below ask for them. With them on:

- `marine-motion.test.ts`'s turns: a feeding circle (a full turn in 8 s) turns a manta, and a turnabout's tight half turn any
  animal, quicker than its species' top turn rate, which every turn on the card is held to (a turnabout at the species' own rate
  has room too seldom for moments 25 to 45 s apart: gaps of 50 to 75 s);
- its carousel test: a quarter of the island empty while another held four or more in 13.7 to 14.8% of level 1's samples, against
  13% at most; and its going-round test: one animal went back against its way round for 3 to 4 s, against 2 at most;
- `swim-depth.test.ts`: after the oceanic whitetip turned about, the grey reef shark, deep on a pass, was squeezed onto the inside
  lane meeting it head on and drawn over the reef's crest (.44 deep against .45; with moments off never, over six seeds). Giving a
  far-side deep pass the outside lane cleared it, but drew a dolphin just past its clear view with moments off, so it is not kept;
- the cast-spacing probe's knots on screen (below): 4.4 to 6.0% against wave 3's 2.3 to 4.5%, the turnabouts' share of it.

What is left before the card plays them: a circle at the species' turn rate (a manta's takes about 21 s, a wider circle), a
turnabout at it with a looser room check (motion-core's half turn already finds its room as it goes), and the carousel's spread kept
with them. Each was measured below with them on.

- **A patrol.** A reef shark (grey, blacktip, whitetip, Galapagos, lemon, bull, the silky), the tiger shark, the great white, the
  hammerhead or the barracuda swings in to the reef wall and runs along it: its lane is pinned to its line (`PATROL.off`, .05 units
  outside the nearest its lane may be) for 15 to 20 s, easing in and out over 2 s either side, at .8 of its cruise, with none of its
  usual meander. It holds that line more firmly than it keeps its lane (`PATROL.hold`, `PATROL.swing`), keeps the inside of anyone
  passing it and leaves them all the room-making (`PATROL.heft`). Its line is no nearer than that: any nearer, its look ahead round the
  coast's bends holds it off the line (at .1 inside its `low`, it held within .2 of it for only 10 to 19 s of a patrol).
- **A feeding circle.** A reef or oceanic manta, or the whale shark, slows to .4 of its cruise (the whale shark .45) and turns one
  flat full circle, in 8 to 8.5 s (the whale shark, long and reluctant to turn, in 14), to the side with the open water, then swims
  on the way it was going. It turns a full turn whatever it would steer for; there is no pitch loop, so its body stays level in the
  water and its hull's place under the surface is as it always is. Its radius is its pace over its turn rate (about .17 units for a
  reef manta): the plan's "at least 1.6 times its half length" cannot go with a slowed, 8 s circle (1.1 units at a manta's .13
  units/s would take 53 s) nor with the water a manta keeps to, a band about .4 units wide between its island clearance and its
  clear view. The pose shows `moment: 'circle'`, which the manta's rig reads to unfurl its cephalic lobes (swim-with-intent).
- **A turnabout.** A lone animal (a body .4 units or more from its middle to its nose: a small reef fish's half turn reads as nothing
  on the card) swings round in a tight half turn, at 2.5 times its turn rate and .75 of its speed (motion-core's `turnAbout`, to the
  side its room check chose), and goes round the island the other way, for a full lap at least before it may turn about again. It is
  the one time an animal heads back the way it came on purpose; the tests of going round leave its half turn out (see Verifying).

**One at a time, on the simulation's clock.** Each island (each `createMarineMotion`) plays one moment at a time. The first is due
10 to 20 s in and each next one 25 to 35 s after the last began, where in each range by `variation` (never `Math.random`: the same
seed replays the same moments at any frame rate). Once one is due the director looks for an animal to play it every .5 s: for 5 to
12 s past due (`MOMENTS.patience`, a new length for each moment, by `variation`), and no later than 40 s after the last began, only for
the kind played least so far that an animal on the island plays (patrols and circles have room less often than turnabouts; without
this the island played little else), then for any. With a fixed 10 s of patience and a 38 s cap, a demo island whose patrollers
seldom had room fell back to a turnabout 37 to 39 s after the last moment every time, a beat you could set a clock by; now the
fallback comes 30 to 40 s after it, wherever the patience ends. Each is room-checked, so one can come a little later than due. A
candidate is a settled leader (not arriving, leaving, leaping, after the school, stalled, turning half round, passing another in the
carousel, pausing or up for a breath), in sight (its dive's opacity .85 or more now, halfway through and at the end) and inside its
clear view (`MOMENTS.inside`); the one that played one longest ago first and, of those, the biggest (a whale shark's or an oceanic
whitetip's turnabout before a reef fish's, wherever both fit). A moment ends early if its
animal leaves, leaps, stalls or goes after the school. `pose.moment` names it (a leader's and its followers'); it is kept out of the
pose's numbers (not enumerable), so whatever walks a pose's values sees numbers only. `perfReport` counts them (`moments played:
patrol`, and so on).

**Room checks** (each like `leapFits`, against where things are and will be):

| Kind | It plays only where |
| --- | --- |
| Patrol | it swims `PATROL.inward` (.1) or more outside its line now, its body fits the water along its line all along its run (6 points following the coast its way round, each .08 units inside its water, its clear view and the frame), and it stays up in the water all the while (no deeper than `MOMENTS.sunk` of a dive, looked at every 2 s) |
| Circle | at 12 points round the circle (on the open side first, then the other) it keeps to its water, its island clearance, its clear view (.05 past its edge at most: the biggest bodies' lanes run along it) and the frame; and nobody else, going on round the island as they are (at their angular speed now, looked at 5 times over the circle's time), comes within the circle, the two bodies' reach and its room of its middle |
| Turnabout | a full lap its way round since it last turned about; nobody within two body lengths ahead of it in its new direction (across its path, both widths and .3); its tight half turn's circle, at its far side and halfway round, keeps to its water, its island clearance, its clear view (.05 past its edge) and the frame; no group going the new way round within `CAROUSEL.apart` of it round the island (as for a newcomer); and it goes the busier way round, or the two ways are even (counting bodies) |

**The explorer.** The explorer's islands, seen whole from farther off in a frame of their own, keep to their ovals better without
them. Measured over the explorer's tallest frame
(`marine-view.test.ts`'s big cast at level 1, 240 s, five seeds; `w16/w4/showpieces/sim/mview.ts`), the moments drew the big bodies
toward its top and bottom edges: 12.3 to 12.7% of their time there without moments, 12.6 to 16.1% with them (three of five seeds past
the test's .13; the reef cast 10.8 to 12.7% against 11.9%). Reduced Motion plays none: a still scene is not stepped.

**What they did** with them on (the demo log's Home, its turns as the app makes them, 300 s; `w16/w4/showpieces/sim/moments-sim.ts`):

| Scene | Played | Kinds | Started in sight, inside the clear view | Seen 70% of each or more | Start to start |
| --- | --- | --- | --- | --- | --- |
| Level 1, 60 steps a second | 7 | 7 turnabouts | 7 of 7 | 7 of 7 | 38.5 to 44.5 s |
| Level 1, 30 steps a second | 7 | 7 turnabouts | 7 of 7 (the first right at its edge) | 7 of 7 | 38 to 44.5 s |
| Level 1, 20 steps a second | 7 | 2 patrols, a circle, 4 turnabouts | 7 of 7 | 7 of 7 | 28 to 62.5 s |
| Level 5, 60 and 20 steps a second | 8 | 3 patrols, 5 turnabouts | 8 of 8 | 8 of 8 | 32 to 40.5 s |
| Level 5, 30 steps a second | 7 | 2 patrols, 5 turnabouts | 7 of 7 | 7 of 7 | 36.5 to 50 s |

In that cast the patrollers are the grey reef shark and, later, the silky shark, and a patrol only plays up in the water
(at level 1 the grey reef shark is often on a deep pass when it would have room); the whale shark is the only circler until it
leaves at 236 s (the reef manta joins then), and a circle by so big a body has open water round it only now and then. Most of
the turnabouts are the reef fish's (21 of 33 over the six runs; the rest the oceanic whitetip's and the grey reef and silky
sharks': the biggest that fits goes first, but the sharks seldom have the room a turnabout needs). A cast of lone sharks, mantas
and a turtle (`moments.test.ts`) plays all three kinds. The moments keep the cast's other measures where they were: no animal's
own haze over 10% of its time in any arc; the same share of time at the frame's edge in each arc within a few points (level 1's
near arc 40.0% against 46.2% without them, level 5's right arc 29.5% against 31.1%); about ten animals in view (9.99 to 10.06)
and never two or fewer.

**Moments and the carousel.** A moment is the one time an animal leaves its place in the carousel (CAROUSEL), so each is
judged against it. Wave 3's cast-spacing probe (`w16/w3/csfix/sweep2.sh`: the demo lineup and the web-recorded one, 8 turn offsets,
levels 1 and 5, 60 and 30 steps a second, 32 runs a lineup) found the first cut's moments knotting the cast on screen (knots 8.9%
and 5.4% against wave 3's 4.5% and 2.3%): by kind, patrols not at all, a circle just after it ended (those behind it had closed in
while it all but stopped), a turnabout everywhere after it (into the other way's stream beside one of them, leaving one way
crowded). Hence a circle's room judged by where the others go round the island, a circler that keeps its place in the others'
spacing, and a turnabout only into room in the other way's stream and from the busier way round (Room checks, above). With those,
moments on (as measured before they were turned off by default), against wave 3's merge (`w16/w4/showpieces/sw/table-final2.txt`):

| Lineup | Knots | Overdraw at one depth | Empty quarter (fixed) | Worst run's one-depth overlap of 2 or fewer | 4-species clumps (max) |
| --- | --- | --- | --- | --- | --- |
| Demo | 6.0% (4.5%) | 10.8% (12.2%) | 4.2% (5.5%) | 97.9% (98.6%) | 1.6% (.7%), max 5.1% (12.0%) |
| Web | 4.4% (2.3%) | 3.7% (3.1%) | 7.3% (8.6%) | 97.8% (98.7%) | .1% (.1%), max 1.4% (.5%) |

What is left is the turnabouts': without them the web lineup's knots are 2.3%. Over 16 seeds the carousel test's own measure held
(one-depth overlap of 2 or fewer 99.3 to 100% of samples on average, 4-species clumps at most 2.8%), but at its own seed its
empty-quarter bound did not (see "Off unless asked for", above). With moments off, the probe matches wave 3's runs exactly.

A forced patrol held within .2 of its line for 12.2 to 21.6 s of its 19 to 24 s (32 patrols by six patrollers at level 1 and 5); a
forced circle turned 357 to 358 degrees in 8.4 to 9.1 s for a manta and 14.3 to 14.5 s for the whale shark.

## A growing ocean

As the island levels up, the ocean around it widens and the camera pulls back to
match (`OCEAN_GROWTH` in `src/lib/steering.ts`), so a growing collection gets more
room. Animals keep their size; only the space and the view grow.

| Level | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ocean and view scale | 1 | 1.03 | 1.07 | 1.11 | 1.16 | 1.2 |
| Frame (half-sizes) | 5.39 × 4.73 | 5.55 × 4.87 | 5.77 × 5.06 | 5.98 × 5.25 | 6.25 × 5.49 | 6.47 × 5.68 |
| Extra roaming room (units) | 0 | 0.08 | 0.18 | 0.28 | 0.4 | 0.5 |

(The open water's animals keep to this frame centred where the card shows the swimming, about 0.32 toward the viewer, and never
lower than their clear view: with the haze from 0.70 that is 4.90 × the scale, a little taller than the table's. The debug overlay
still draws the table's, centred on the island.)

**The zoom.** Every level's view is a tenth wider than it was (`VIEW_ZOOM`, 1.1, in `src/lib/steering.ts`), uniformly, on every
island: the island sits a tenth smaller on screen, and the frame (`WORLD`), the camera's span (`VIEW_SPAN`, which `SceneCamera`,
`viewHeight` and `viewBounds` use), the slender animals' least tap target (`MIN_TAP`), how far the explorer's water reaches
(`EXPLORER.reach`) and the gaps between the explorer's islands (`ISLAND_PLACES`) all come from it, so the camera and the animals'
frame always agree. It is what gives the biggest bodies a ring of deep water all the way round the Coral Reef (above).

- **What grows.** The frame animals keep to (`worldFor(level)`), the outer edge of every
  species' roaming band and of the tuna school's (`roamFor(level)`), where leaps may
  happen, and the camera's view (`oceanScale(level)`, applied by `SceneCamera`). The
  seabed, water and depth map already reach well past the widest view, so no geometry
  changes and the water's cost is the same at every level.
- **Smoothly.** A new level reshapes the island at once (it grows 2.5% per level, and
  islets rise from the water at levels 5 and 6; animals near the shore ease out of the way), while
  the frame, the roaming room and the camera ease to the new level's together, over
  about 3 s. Nobody is moved or restarted: the scene keeps its animals.
- **Taps stay easy.** Pulling back makes everything smaller on screen, so a slender
  animal's invisible tap target grows with the scale: at least 28 pt across on a phone
  at every level (`MIN_TAP` in `src/components/home/three/tap-target.ts`).

## Arrivals

A species logged for the first time swims in from beyond the edge of the view when My Home next
opens, in its own way (`arrive()` and `ARRIVAL_PACE` in `src/lib/marine-motion.ts`). Until its turn
it waits out of sight, invisible and ignored by the others. The tuna school can do the same
(`holdSchool()`), and the reef's animals arrive on the reef instead ([Arriving](#arriving)). The
whole sequence, with the level-up banner and islets rising, is in
[discovery-moments.md](discovery-moments.md).

### Taking turns

An island animates at most `MAX_ANIMATED` (8) of its species. With more in the collection they take turns, one at a time, and
nobody else is moved or restarted: the scene keeps one simulation for its whole life (`src/components/home/three/marine-swimmers.tsx`;
a level change still goes through `setLevel`).

- **When and who.** The casting director decides (`src/lib/swimming.ts`, `docs/island-cast.md`): the first turn a minute or more
  into a visit, then about every 42 s (`TURNS`), each island on its own clock, never while a discovery moment plays
  (`moments.busy`), never while the scene is not on show, and not until the newcomer's model has loaded (it is fetched ahead). Who
  leaves and who comes on is chosen for a varied, vivid cast in which every logged species still comes round (roles, body shapes,
  heroes staying longer, fairness in turns and in time). A species leaving keeps its lane for `leave` (30) seconds.
- **Leaving** (`depart()` in `src/lib/marine-motion.ts`). It swims out to sea, away from the island and on from its way round,
  past the edge of the view, its group with it, fading out past 1.1 of the frame (`DEPART_FADE`), and is gone once out of sight
  (or at once if it is down on a dive); it is passed over by the others as it goes. The reef's own animals fade out where they are
  (`reef-life.ts`, `LEAVE_FADE`).
- **Coming on** (`add()`). It arrives from the open sea as a new discovery does (`arrive()`), in its own way and with its group,
  at the middle of the widest stretch free of those going its way round, away from every other group (`freeAngle`: its place in the carousel, see
  [The cast on the card](#the-cast-on-the-card)), and joins its lane. Those going its way round make room for it while it swims in. A reef animal arrives on the reef in its own way. The dives' staggering
  eases to the new number of species, so no animal's dive jumps.

## Reef habitats

Each species has a habitat (`habitat` in `MOVEMENT`): `open-water` (the default: every
animal above, steered here), or one of the reef's own. The reef's animals have their own
simulation, `src/lib/reef-life.ts`, which `createMarineMotion` runs beside the open
water's in the same fixed 60 Hz steps:

| Species (model) | Habitat | Where | How it moves |
| --- | --- | --- | --- |
| Day octopus (`day-octopus`) | `seabed` | Its patch of the sandy shelf beside its rock | Walks a short way, pauses, rests coiled by its rock; now and then a short jet |
| Giant cuttlefish (`giant-cuttlefish`) | `reef-edge` | Its stretch of the reef edge, where the bottom drops away, higher in the water | Hovers, glides to a new spot, rises and sinks; a rare jet |
| Giant moray (`giant-moray`) | `crevice` | Its den in the rocks, head out; now and then its other den nearby | Lies still breathing, slides out, swims along the shelf, goes in head first |
| Ocellaris clownfish (`clownfish`) | `anemone` | A pair over their anemone on the shelf | Hover rowing with their pectorals, dart about in short hops, now and then one ventures out and darts back; duck down into the tentacles when a big animal comes close |

**Kept apart from the open water.** The open-water animals, their groups, the dolphins'
leaps and the tuna school never see the reef's animals: they are not among the animals
the steering, the school's neighbors or a leap's room check look at, and they don't count
toward the open water's dive staggering or starting places. With or without reef animals,
the open water's animals and the school move exactly the same (a test checks it). The reef's
animals do notice the open water's large animals passing over them, as the camera sees them
(each animal's apparent footprint, see `ReefVisitor` and `REEF_THREAT`): sharks most, then
the dolphin, while big animals that eat neither barely count.

**Anchors and zones, no pathfinding.** The places are found once per level from the island's
outline and the seabed's profile (`reefRocks()`): each moray's two dens, facing each other
along the coast (`MORAY_DENS`), each octopus's rock (`OCTOPUS_ROCKS`) and each clownfish pair's
anemone (`ANEMONES`, at 70° and 195°, reach 0.7: the open stretches of shelf clear of the corals,
rocks and dens at every level); each cuttlefish has a stretch of reef edge (`CUTTLEFISH_REEFS`).
The anemone counts as a rock for the octopus, which walks round it. They are given as an angle around the island and a
*reach*, the seabed's own distance from the shore (`seabedProfile` in `src/lib/ocean.ts`: the
beach slopes down to the flat shelf by 0.62, and the reef edge drops away past 0.78). All are
clear of the corals and the reef rock (`SEABED_PROPS` in `island-outline.ts`, which the
environment places too), of the islets at levels 5 and 6, and of each other. An animal picks
a target inside its zone, checks the way there for room in a few places, and steers for it;
a den's mouth is aimed so that a moray coming straight out stays on the shelf. As the island
grows with the level, the rocks move out with it and so does everyone on them.

**Clear of the island, as the camera sees it.** Like the open water's, the reef's animals keep
their distance from the beach at their apparent place (the octopus's every arm: `clear` 0.62),
so nothing slips under the sand layers. Zones use the seabed's exact distance from the shore
(`shore()` on the shore field, with the islets as they are), and heights follow the bottom.

**Drawn as part of the bottom.** The seabed is drawn behind everything, so the octopus, the
moray and their rocks are set back in depth by `FLOOR_BIAS` (one unit, see `ReefLook` in
`underwater-material.ts`): an open-water animal passing over them is drawn above them, as it
is above the seabed, while they still hide each other properly and the island's beach still
covers anything behind it. The cuttlefish, which hovers higher than the open water's animals
swim, is drawn where it is. The part of a moray inside its den is cut away in the shader
(`setHide`), where the den's boulder covers the seam; its mouth is placed far enough inside the
boulder (`REEF_ROCK`) to hide the cut. Color states are a per-animal tone (`setTone`:
brightness, saturation and contrast about its own average shade). These animals use their own
program (`-reef` in the cache key); the open water's programs are untouched.

### The octopus

It rests 9–20 s beside its rock (`rest`), arms coiled and colors muted, then makes an outing of
two to four walks (`legs`) to spots on its own side of the rock (`spread` 0.5 rad, `reach`
0.5–0.98), walking at 0.075 units/s, sometimes pausing (`pause`), and walks home. At the start
of a walk, if its last jet was at least 30 s ago (`jet.cooldown`) and there is room behind it,
it may jet instead (`jet.chance` 0.4): it lines up, draws water into its mantle, pushes off
mantle first with its arms trailing (0.6 s, `jet.speed` scaled to the distance, 0.4–0.65
units), glides as its arms loosen (1.8 s), and settles back to the bottom. A jet that would
carry it off its patch stops short. A large shark close above (`wary`) makes it go still, press
flat and darken until it has passed. Its tones: walking `1, 1, 1.05`, resting `0.82, 0.85, 1.1`
(darker, muted), wary `0.7, 0.78, 1.15`, jetting `1.15, 1.18, 1` (brighter).

### The cuttlefish

It hovers 4–9 s (`hover`), looking about, its fin skirt rippling gently, then glides 0.35–1.3
units to a new spot on its stretch of reef edge (`cruise` 0.13 units/s), rising or sinking within
its band (`height`, world y −0.72 to −0.42, at least `floor` 0.16 above the bottom). A predator
close by (`startle`: a shark or the dolphin within 0.3, apparent gap) makes it swing round to face
it, flash darker and bolder (`0.82, 1.1, 1.65`), and jet backward away from it (0.55 s at up to
0.6 units/s, then a 1.4 s glide), choosing the nearest direction that leaves it room over its reef
edge; no more than once every 75 s (`jet.cooldown`). Unprompted jets come every 120–240 s
(`jet.every`). Gliding, its pattern is a little bolder (`1, 1.05, 1.22`); hovering, calm.

### The moray

It lies in its den with half its body inside (`inside` 0.5) and its head out in a gentle S,
breathing (the mouth opening and closing), looking about and sliding a touch in and out, for
35–80 s (`den`). Then, with a 30% chance (`move`), it moves: it slides out along the mouth
(0.16 units/s, `slide`), swims along the shelf toward its other den (0.2 units/s, keeping to
`reach` 0.88), swings out in front of the den's mouth to come in straight, goes in head first,
turns round out of sight (1.5–3 s) and comes out again to rest facing the way it came. A large
animal (half-length 0.9 or more) passing within 0.15 of its head (`retreat`) sends it back into
its den (`hidden` 0.82: only its head showing) until the water has been clear for 3 s.

### The clownfish

A pair (the second has a follower's lane, `followerLane(lane, 1)`, and opens the same page) live
over one anemone (`REEF_ANEMONE`: tentacles reaching 0.46 from its middle, their tips 0.17 off the
bottom), drawn by `reef-anemone.tsx` with its tentacles swaying in the swell. They hover 0.5–2.2 s
(`hover`) 0.2–0.32 above the bottom, rowing in place and turning to look about, then dart 0.08–0.3
to a new spot over the anemone (`dart` 0.34 units/s, `turnRate` 3.2 rad/s: a quick turn, a dash and
a hard stop), never more than 0.36 from its middle (`radius`). The first picks the spots; the
second keeps 0.1–0.2 from the first's next spot (`mate`). Now and then (`venture.chance` 0.12) the
first darts a little way out (0.7) and the next dart brings it back. A large animal (half-length
0.6 or more) within 0.45 of the anemone (`wary`, apparent gap) sends both down into the tentacles
(`nestle`, 0.1 off the bottom, near the middle) until the water has been clear for 2 s. Sharks,
sea lions, dolphins and the barracuda are alarming to the reef (`REEF_THREAT`); the clownfish
hide from anything big enough, as they would in their anemone.

### Arriving

A new reef discovery arrives the reef's way, not from beyond the view: the octopus edges out
from beside its rock as it fades in, arms first; the cuttlefish glides in from the deep side of
its reef edge, rising and fading in; the moray comes out of its den head first; the clownfish
pair dart in over their anemone from a little way off. With reduced motion or a paused scene it
is simply there.

### Tuning

All in `REEF` (`src/lib/reef-life.ts`). Places: `MORAY_DENS`, `OCTOPUS_ROCKS`, `CUTTLEFISH_REEFS`,
`ANEMONES`, `REEF_ROCK` and `REEF_ANEMONE` in the same file. How alarming each open-water species is: `REEF_THREAT`. Sizes in
the scene: `REEF_SIZE`. The arms', fin skirt's and body's motion: `SWIM_RIGS` in
`src/lib/marine-rigs.ts`. A third octopus or a second moray takes the next place in the list
(three rocks, two pairs of dens); only two species share the moray's model, so two pairs are
enough, and a fourth octopus shares the first's rock, resting on its other side.

## Species settings

All in `MOVEMENT` (`src/lib/marine-motion.ts`). Distances are world units: the
island is about 4.3 across, and a whale shark is 3 long.

| | Whale shark | Great white | Tiger shark | Hammerhead | Reef manta | Ocean sunfish | Green turtle | Dolphin |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `cruise` (units/s) | 0.27 | 0.50 | 0.41 | 0.43 | 0.33 | 0.23 | 0.37 | 0.47 |
| `surge` | 0 | 0.2 | 0 | 0.08 | 0 | 0 | 0 | 0.3 |
| `turnRate` (rad/s) | 0.17 | 0.50 | 0.38 | 0.52 | 0.30 | 0.16 | 0.40 | 0.62 |
| `turnEase` (1/s) | 0.25 | 0.70 | 0.50 | 0.82 | 0.45 | 0.25 | 0.55 | 0.9 |
| `bank` / `bankMax` | 0.35 / 0.09 | 0.42 / 0.20 | 0.50 / 0.20 | 0.62 / 0.24 | 1.9 / 0.38 | 0.25 / 0.07 | 0.6 / 0.14 | 0.75 / 0.30 |
| `halfLength` × `halfWidth` | 1.4 × 0.6 | 1.15 × 0.45 | 1.1 × 0.42 | 1.05 × 0.36 | 0.7 × 1.0 | 0.8 × 0.95 | 0.55 × 0.6 | 0.8 × 0.26 |
| `personalSpace` | 0.2 | 0.3 | 0.25 | 0.25 | 0.25 | 0.2 | 0.2 | 0.25 |
| `avoidance` | 0.35 | 0.9 | 0.8 | 0.85 | 0.8 | 0.5 | 1.0 | 1.0 |
| `islandClearance` | 1.3 | 0.95 | 0.85 | 1.0 | 1.2 | 1.25 | 0.9 | 0.85 |
| usual distance offshore | 1.7–2.25 | 1.35–2.05 | 1.05–1.65 | 1.25–2.0 | 1.4–2.0 | 1.55–2.1 | 1.1–1.35 | 0.95–1.75 |
| `depth` / `bob` | −0.18 / 0.065 | −0.08 / 0.03 | −0.04 / 0.04 | −0.10 / 0.05 | +0.06 / 0.09 | −0.12 / 0.085 | +0.12 / 0.06 | +0.16 / 0.10 |
| `weave` (rad, over s) | – | – | – | 0.26, 13 | – | – | – | 0.2, 9 |

The two newest species, in short:

- **Scalloped hammerhead:** more active than the whale shark and less forceful than the
  great white. It cruises at medium speed and turns in the tightest circles of the
  sharks (its turns also build fastest), with a moderate bank. It keeps to mid-water
  and comes a little closer to shore than the whale shark, meandering in smooth
  arcs rather than patrolling a line.
- **Bottlenose dolphin:** medium-fast with short bursts (`surge`), the most agile
  turner, with gentle banks. It swims highest and rises and falls the most, comes
  up to breathe, and pitches with its climbs (`pitch` 1.3, where the others use
  0.35). As a small, nimble animal it makes most of the room when passing others.

The preferred depths are layered: the dolphin shallowest, the hammerhead in
mid-water, and the whale shark deepest and farthest out, so the busiest scenes stay
readable.

The six newest (batch v4), each told apart by how it moves as much as by its shape:

| | Great barracuda | Sailfish | California sea lion | Spotted eagle ray | Golden jellyfish |
| --- | ---: | ---: | ---: | ---: | ---: |
| `cruise` (units/s) | 0.34 | 0.55 | 0.46 | 0.36 | 0.08 |
| `surge` | 0 | 0.15 | 0.25 | 0 | 0 |
| `turnRate` / `turnEase` | 0.45 / 0.6 | 0.5 / 0.65 | 0.75 / 1.0 | 0.34 / 0.5 | 0.14 / 0.3 |
| `bank` / `bankMax` | 0.4 / 0.14 | 0.55 / 0.22 | 0.9 / 0.45 | 1.4 / 0.32 | 0 / 0 |
| `halfLength` × `halfWidth` | 0.8 × 0.13 | 1.1 × 0.18 | 0.7 × 0.3 | 0.5 × 0.7 | 0.25 × 0.25 |
| `islandClearance` / `roam` | 0.8 / 0.1–0.75 | 1.05 / 0.35–1.1 | 0.8 / 0–0.8 | 1.0 / 0.15–0.9 | 0.7 / 0–0.75 |
| `depth` / `bob` | −0.04 / 0.025 | +0.12 / 0.03 | +0.15 / 0.09 | −0.02 / 0.07 | +0.2 / 0.05 |
| `weave` (rad, over s) | – | – | 0.3, 7 | – | 0.45, 23 |
| Group | alone | alone | 2–3 | 3–4 | 4–6 |
| Special | `pause` (lurk, dash) | `pause` (sail display, dash) | `breathe`, `barrel` | – | – |

- **Pauses** (`pause`): every `every` seconds it slows to `slow` of its cruise for `hold`
  seconds, then dashes at `burst` times its cruise for `dash` seconds (a group pauses on its
  leader's clock; never while arriving, hunting, leaping or on a dive). The **great barracuda**
  hangs almost motionless for 7 s of every 24 (`slow` 0.07, its rig's `hover` stilling the
  tail), then shoots off at 2.6× for 1.4 s. The **sailfish** slows to 0.42 for 4.5 s of every
  32 with its sail fully raised (`MarinePose.sail` 1) and rolls 0.5 rad onto its side to show
  it, alternating sides, then folds the sail flat (0) and bursts away at 2.3× for 2.2 s.
- **Barrel rolls** (`barrel`): the **sea lion** rolls a full turn about its length over 1.5 s,
  in about four of every ten 16 s windows, never while breathing, leaping or diving (the roll is
  added to its bank and interpolated the short way, so it ends where it began). It also comes up
  to breathe every 30 s (`breathe`), and twists through the tightest turns of all, its whole
  body bending.
- The **spotted eagle rays** fly a steady, deep-banked course in formation; the **jellyfish**
  drift slowly just under the surface on meandering courses, their bells pulsing; the
  **clownfish** never leave the reef (above).

Their depths layer too: the jellyfish just under the surface, the sailfish and sea lions high,
the eagle rays and barracuda in mid-water.

The Open Ocean's five (see `docs/archipelago.md`) keep well out from the island, in the deep
blue around it: the largest clearances and roams of any animals here.

| | Humpback whale | Sperm whale | Oceanic whitetip | Leatherback turtle | Oceanic manta |
| --- | ---: | ---: | ---: | ---: | ---: |
| `cruise` (units/s) | 0.3 | 0.26 | 0.38 | 0.4 | 0.3 |
| `turnRate` / `turnEase` | 0.2 / 0.3 | 0.15 / 0.25 | 0.36 / 0.45 | 0.3 / 0.42 | 0.25 / 0.4 |
| `bank` / `bankMax` | 0.55 / 0.2 | 0.3 / 0.08 | 0.45 / 0.16 | 0.5 / 0.12 | 1.7 / 0.34 |
| `halfLength` × `halfWidth` | 1.55 × 0.75 | 1.5 × 0.35 | 1.05 × 0.55 | 0.7 × 0.8 | 0.83 × 1.18 |
| `islandClearance` / `roam` | 1.45 / 0.45–1.05 | 1.5 / 0.5–1.1 | 1.15 / 0.4–1.15 | 1.2 / 0.4–1.1 | 1.35 / 0.3–1.0 |
| `depth` / `bob` | −0.14 / 0.07 | −0.2 / 0.05 | +0.06 / 0.035 | −0.03 / 0.07 | −0.04 / 0.085 |
| Special | `breathe` every 30 s, `lazyRoll` | `breathe` every 34 s, holding 3.2 s | `weave`, `surge` | – | – |

- The **humpback** sweeps through wide arcs, banked on its long white flippers, now and then
  rolling lazily onto one side, and comes up to breathe (2 s at the surface) every 30 s.
- The **sperm whale** is the least inclined to turn of all (`turnRate` 0.15, `patrol` 0.5,
  holding a line), swims deepest, and rests at the surface longest at each breath (3.2 s, every
  34 s). Breaths keep time with the dive cycle: two a cycle, and a third before each sound-out, so
  alone each breathes about 19 times in ten minutes, every half minute or so.
- The **oceanic whitetip** cruises slowly and persistently high in the water, meandering
  (`weave` 0.16 rad over 17 s), its great pectorals held out. It shadows the tuna school, which
  keeps clear of it and startles when it comes close (`SCHOOL_REACTIONS`: threat 0.55).
- The **leatherback** strokes steadily along long, gently curving lines, farther out and deeper
  than the green turtle; its rig strokes deeper and slower, gliding longer.
- The **oceanic manta** flies like the reef manta, slower and statelier (its rig beats 0.25 times
  a second), farther out.

None of them is a danger to the reef's animals but the whitetip (`REEF_THREAT` 0.9); the whales
and the manta make the tuna flow wide around them (`gap` 0.45 and 0.25).

The Kelp Forest's five (see `docs/kelp-forest.md`) live at its island, among the kelp: the seal,
the otters, the garibaldi and the seadragon close in, the orcas patrolling outside it.

| | Harbor seal | Sea otter | Garibaldi | Leafy seadragon | Orca |
| --- | ---: | ---: | ---: | ---: | ---: |
| `cruise` (units/s) | 0.36 | 0.3 | 0.14 | 0.04 | 0.5 |
| `turnRate` / `turnEase` | 0.62 / 0.85 | 0.7 / 0.9 | 1.2 / 1.2 | 0.2 / 0.35 | 0.42 / 0.65 |
| `bank` / `bankMax` | 0.85 / 0.4 | 0.7 / 0.35 | 0.3 / 0.15 | 0.2 / 0.1 | 0.5 / 0.22 |
| `halfLength` × `halfWidth` | 0.65 × 0.22 | 0.5 × 0.2 | 0.25 × 0.1 | 0.28 × 0.1 | 1.15 × 0.45 |
| `islandClearance` / `roam` | 0.75 / 0–0.9 | 0.6 / 0–0.7 | 0.55 / 0–0.35 | 0.55 / 0–0.4 | 1.25 / 0.35–1.1 |
| `depth` / `bob` | +0.02 / 0.08 | −0.06 / 0.06 | +0.2 / 0.03 | +0.2 / 0.03 | −0.06 / 0.06 |
| Special | `breathe` every 36 s, `weave` | `breathe.float`, rafts of 2–3 | `pause`, `sway` 0.05 | `sway` 0.07 | `breathe` every 30 s, pods of 2–4, `patrol` 0.5 |

- The **harbor seal** glides in long, banking arcs in mid-water through the kelp, weaving, and
  comes up to breathe (2.4 s at the surface) every 36 s or so.
- The **sea otters** float on their backs at the surface for their whole stretch up between
  dives (`breathe.float`: the breath lasts as long as the time between dives, rather than a short
  one on a timer); floating, each is rolled belly-up (`bank` π), slowed and curled into its rest
  pose (`pose.rest`). Then they roll over and dive to forage, and come back up to float again. A
  raft keeps close, side by side (`GROUP_STYLE`).
- The **garibaldi** hovers by the rocks, darting a little way and hanging again (`pause`), and the
  **leafy seadragon** hardly travels at all; both keep near the shore, and both rock back and
  forth with the kelp's surge (`sway`: their drawn place swings along the current with the
  kelp's period, `KELP.surge`, without changing where they steer).
- The **orcas** hold a line outside the kelp (`patrol` 0.5) in a loose, staggered pod, surfacing
  one after another to breathe every 30 s.

The orca is as great a danger to the reef's animals as any (`REEF_THREAT` 1) and startles the
tuna (threat 0.7); the seal and the otter are lesser ones (0.65 and 0.55), the garibaldi and the
seadragon hardly any. Every animal swimming through the kelp pushes it aside
(`docs/kelp-forest.md`).

How these map to the usual names: `cruise` is cruise speed, and `turnRate` and
`turnEase` are turn speed. `halfLength`/`halfWidth` are the body radius, as an
ellipse, because these animals are long or wide. `personalSpace` is the avoidance
radius beyond the body, `avoidance` is avoidance strength, and `depth` is
preferred depth. `bob`/`bobPeriod` set depth variation and vertical drift, and
`bank` sets banking. Animation frequency and amplitude are `SWIM_RIGS` in
`src/lib/marine-rigs.ts`.

Clearance is measured from the animal's center to the dry-sand line (at its
apparent position). It must stay above the footprint half-width plus about 0.1
for the wet-sand fringe, or fins will slip under the beach. Lanes never go closer
than the clearance plus 0.2, which is why the manta's and turtle's usual ranges
start above their bands.

## Tuning quick reference

| To get… | Change | Notes |
| --- | --- | --- |
| Animals farther apart | raise `personalSpace` (0.1–0.2 at a time) | Wider lanes also mean more passes overlap in depth where the water is narrow |
| Animals closer together | lower `personalSpace` | Keep it at 0.15 or more, or fins will touch |
| Large animals farther offshore | raise `islandClearance`, or both `roam` values | Keep `islandClearance + roam[1]` under about 2.6, or the frame caps it |
| Smaller animals nearer shore | lower `roam` (and `islandClearance`, down to half-width + 0.25) | e.g. the turtle's `[0, .45]` |
| Faster turning | raise `turnRate` (top rate) and `turnEase` (responsiveness) together | The current ratio, `turnEase` ≈ 1.4 × `turnRate`, keeps turns building and settling gently |
| Slower, wider turning | lower `turnRate`; lower `turnEase` for lazier arcs | Below about 0.15 rad/s, an animal struggles around level 6 islets |
| Stronger avoidance | raise `avoidance`, or `LANE_LOOKAHEAD` (earlier lane changes) | Heft decides who yields; raise a species' `turnRate` to make it yield more |
| Weaker avoidance | lower `avoidance` | The whale shark's 0.35 already reads as unbothered |
| More banking | raise `bank` (roll per rad/s of turn) and `bankMax` | The manta uses 1.9 / 0.38 |
| Less banking | lower `bankMax` | 0.07–0.09 reads as nearly level (sunfish, whale shark) |
| More depth separation | raise the 0.16 / −0.1 lift in `steer()` | Keep it small, so depth stays a last resort |
| Lanes nearer the middle of each range, or spread wider | `LANE.least` / `LANE.most` (shares of the range), `LANE.drift` | `LANE.edge` is how far out in the clear view a lane may run (0.88 of it) |
| Animals farther from the top and bottom haze | lower `CLEAR_VIEW.past`, or `LANE.edge` | It follows `OCEAN.edgeFade.start`; the biggest bodies give way where their water needs (`CLEAR_VIEW.need`) |
| The biggest bodies giving way less far toward the haze | lower `CLEAR_VIEW.cap`, or raise `CLEAR_VIEW.short` | A band up and down the view only: the corners and sides have no haze. Below about 0.04 the Coral Reef's manta and whale shark are squeezed against their shallows |
| The island higher or lower on the card | `CARD_FOCUS_Z` (0.3–0.7) | Re-check the far and near bands with the framing script, and re-make the starter picture |
| A stalled animal freed sooner or later | `STALL.window`, `ratio`, `push`, `long` | Steps of a fixed length: the same at any cadence |
| Leaning into turns | `BANK.floor`, `floorTurn`, `lead`, `BANK_SLEW` | A species' `bankMax` still caps it |
| Turns more or less often | The casting director's timing (`TURNS` in `src/lib/swimming.ts`) | See `docs/island-cast.md` |
| The cast spread more evenly round the island (Home's card) | `SPACING`, and `CAROUSEL.crowd`, `reach`, `full` | Run the cast probe, the grey reef shark's lean and the tuna test's scene over 16 seeds or more: slowing anyone in the empty stretches takes the lean out of its turns, and the great white stays out of it |
| A quick one passing one resting in its ring sooner or later | `CAROUSEL.wait`, `zone`, `quicker` | Sooner (3 s) took the oceanic whitetip along the frame's edge; later leaves it riding nose to tail. Passing any slower one crowds the ring's water: run the pod test's scene over 16 seeds |
| Curvier, wandering paths | raise `weave` (0.15–0.35 rad) or lower `weavePeriod` | Above about 0.4 an animal starts to look lost |
| More or fewer breaths | change `breathe.every` (s between breaths) | As many a dive cycle as fit that far apart, one at least; those that would meet a pass or sound-out are skipped |
| Longer or shorter spells up in the water | `DIVE_CYCLE`, and the share in `sampleDive` (.8 − .15 × crowding) | Every animal stays in sight through a pass whatever the share |
| Deeper or shallower passes | `PASS.depth` (share of a dive), `PASS.opacity` | Deeper draws a passer farther toward the viewer: `viewReach` caps it where there is less room |
| Who sounds out, and how | `Movement.sounds`, `SOUND` (start, seconds), `SOUNDING` (first, gap, slow) | Longer sound-outs come up farther from where they went down; keep two of them apart |
| Bigger or smaller breath rings | `BREATH_RING` | One ring a breath, from the pool of `SPLASH_POOL` |
| A higher or lower breath | change `breathe.clearance` (its middle below the calm surface) | Below about 0.15 the dolphin's back breaks the surface; above 0.3 its fin stays under |
| More or less pitch with climbs | `pitch` (rad per unit/s of rise) | Capped at 0.22 rad either way |
| More or fewer leaps | `DOLPHIN_BREACH.chance` (per breath), `cooldown` (s per pod) | A leap also needs room; crowded, low-level scenes leap least |
| A higher, longer or slower leap | `apex`, `length`, `air` | The launch angle is atan(4 × apex / length): keep it between about 35° and 65° |
| Leaps nearer the island or the view's edges | lower `islandMargin`, raise `frameEdge` or `view` | Above `view` 0.6 the leap reaches the haze at the top and bottom |
| Bigger or smaller groups | `GROUP_SIZES` (per species), `GROUP_BUDGET` (extra animals in all) | A model's style needs a place for each follower |
| Longer or shorter lurks and displays | a species' `pause` (`every`, `hold`, `slow`, `burst`, `dash`, `roll`) | Keep `hold + dash + 2` under `every` (a test checks it) |
| More or fewer barrel rolls | `barrel.every` (and the 0.6 chance in `barrel()`) | `time` below about 1.2 s reads as a twitch |
| Looser or tighter groups | a style's `places` and `wander` | Places closer than about 0.55 across make dolphins touch |
| More or less place trading | `swapEvery`, `swapTime`, `dip` | 0 `swapEvery` means never |
| More or less room at higher levels | `OCEAN_GROWTH.scale` and `.roam` | Keep level 6 at about 1.2 or less, so the island stays readable |
| Faster or slower level change | `OCEAN_GROWTH.ease` (1/s) | The camera and the space share it |

## Debug overlay

Set `EXPO_PUBLIC_MARINE_DEBUG=1` and restart Metro with `--clear`. The island then
shows:

- each species' clearance line (cyan), and for leapers the nearest a leap may come to
  the island (magenta);
- the frame at the current level (white), easing as the ocean grows, about the middle
  of the card's view of the swimming; the clear view's oval and the band up and down the
  view a lane gives way to, short of the haze (mint); and the camera's view on the water
  (light blue), which widens with it;
- for each animal, its footprint (white), desired direction (yellow), animal
  avoidance (red) and island avoidance (green);
- for each group, its center and the ring its members swim within (lilac), and each
  follower's place with a line to it (violet);
- for a leap, its arc through the air at its true height (magenta) and where it lands
  (white cross).

It is drawn on top of everything and loaded only when switched on
(`src/components/home/three/marine-debug.tsx`).

To watch all eight species together without logging them, set
`EXPO_PUBLIC_ISLAND_SHOWCASE=1` (restart Metro with `--clear`). They swim as visitors in
place of the collection (a development aid: without it, an island with nothing logged has an
empty ocean), and each can be tapped for its close-up. Both flags can be combined.

## Cost

The simulation costs about 20 µs per frame for 2 animals and 70 µs for 8, measured
in Node. A phone's JavaScript engine is several times slower, which is still well
under a millisecond. The shore field is built once per level, in about 10 ms.
Navigation adds no draw calls or triangles. The tuna school adds about 26 µs per frame
with 2 animals (42 µs with 6), and one instanced draw call. See
`island-performance.md`.

Going round the island costs no more than the old wandering did: measured in Node over the four scenes of eight species
(groups at their largest) at the Coral Reef's first level, interleaved with the version before and the best of eight runs, the
scene with the tuna school takes 175 µs a step against 214 before, and the four together 639 µs against 652 (one group-heavy
scene a little more, 153 against 134: its followers meet more of the others as everyone circles). Taking turns costs nothing
while nobody is leaving; a leaver is checked against the view each step until it is gone.

The clear view, the stall watchdog, sliding along the edge of the water, the honest pose and the banking spring cost nothing
measurable: the demo log's Home (its lineup, the tuna school and its turns, 300 s), interleaved with the version before (the median
of five bests of three runs), takes 138 µs a sixtieth of a second at level 1 against 137, and 102 against 103 at level 5 (80
against 79, and 58 against 59, at 30 steps a second). Two lookups of the frame each step gave way to cheaper ones of the oval. The review's fixes (the
haze band, each animal's frame no lower than its clear view, a charge sliding toward the school) add a few operations per animal and
step: interleaved with base and the version before them (best of three runs of 300 s, twice, at 60 steps a second, on a machine
running other tests), 118–119 µs at level 1 against 111–114 on base and 110–114 before, and 92–100 against 93–94 and 94–95 at level 5.

Keeping every animal in sight (see [Dives, deep passes and breaths](#dives-deep-passes-and-breaths)) costs on both sides. The
simulation: the demo log's Home (as above, best of three runs of 300 s, interleaved) takes about 160 µs a step at level 1 against
113–125 before, and 124 against 103–104 at level 5, because every animal now counts for the others all the time (half of them
used to be out of the lanes, faded) and a pass's reach and holds are looked after; each animal's dive and presence are worked out
once a step for all that ask. Keeping the cast apart on the card (spreading round the island and parting in depth) costs
little beside that, within the noise of the measurement (best of three, two rounds alternating): 166–177 µs a step at level 1
against 153–169 before it (136–149 in wave 1), and 121 against 121–143 at level 5 (99–107).

The renderer draws about twice the animals on Home: at a sampled frame 10–11 against wave 1's 6, as many draw calls and
triangles (27–29 and 84–88k, against 29 and 92k at that frame), every one of them skinned. On the software renderer (390 × 844,
quality governor off, three runs alternating with wave 1's merge and the branch before the review's fixes; built before the
cast's spacing was settled, which draws the same) Home's frames take a
mean of 65.4–70.8 ms against 55.8–57.9 (wave 1) and 65.8–67.9 (before the fixes), a median of 66.6–66.9 ms against 50.4–54.9 and
66.6–66.7. Taken apart part by part (island-performance.md, "Cost of the full cast"), the cost was not the bodies' skinning,
shading or transparency but their triangles: the software renderer sets up and rasterizes each one at every sample, and a body on
the card has over ten to a pixel. On the web each animal on the card is now drawn with 40% of its triangles (three/card-lod.ts; the
explorer and the close-up keep them all), and a phone's browser draws the card at wave 1's 1.25 pixels a point: Home's frame is back
to wave 1's with every animal drawn (three rounds alternating with wave 1's merge, the same load in each: a mean of 52.8 ms against
56.3 and a median of 50.0 against 53.7, at or below wave 1's in every round; on a phone's browser 52.8 against 57.9), so on the web no
trade between the cast and the frame is left to make. The phone app draws every animal with all its triangles; what the full cast
costs a phone's GPU is for a /perf run on a device (island-performance.md, "Cost of the full cast", "Open"). A pass covered by
another body on screen still rests its rig and clip (the processor's share), and on the lite tier, which emulated and weak GPUs
and the quality governor's lower rungs use, it is not drawn while covered. The explorer, whose islands out of focus hide their deep passes, is as quick as wave 1's (a
median of 165.5–165.6 ms against 166.0–167.2, two runs each) with as many triangles (294k against 294k). The breaths' rings share
the leaps' two instanced draws, drawn only while one is on the water. Each body now asks the motion for its dive once a frame (it
asked twice), and the dive it gets is made for that call, not copied again.

The reef's simulation costs about 2–3 µs per step for an octopus or a cuttlefish and 1 µs for a
moray (Node), plus the open water's animals as visitors; its rocks are found once per level and
count. Each reef animal is one skinned draw call (1,320–1,820 triangles), and the rocks are one
more (20 triangles a boulder). On the software renderer, three reef animals cost the same as
three open-water species (18.4–20.6 ms against 19.3–21.6 ms a frame); a page of eight with three
of them came to 29.7–31.8 ms against 25.6–29.3 ms for eight open-water species in full quality,
because reef animals never dive out of sight and so are always drawn, and 17.2 ms against 17.0 in
lite.

Groups and leaps, measured the same way with the eight species and the tuna school
(simulation), and on the software renderer the simulators use (a 390 × 363 canvas,
median over 20 s of the scene, so animals on a dive are included as they come and go):

| | Simulation (µs per frame) | Frame on the software renderer (ms) |
| --- | ---: | ---: |
| Eight species, alone | 94 | 28.9 full, 14.8 lite |
| With the lite budget of group members (3) | 122 | 17.2 lite |
| With the full budget of group members (6) | 140 | 35.1 full |

A group member costs less to simulate than a species' own animal (it follows rather than
plans its route), but it is one more animated model to draw and skin, which is why lite
quality allows half as many. Leaps cost nothing measurable: a room check about ten times
a second while a breath that rolled a leap waits for room. Splashes draw nothing while
the water is calm, then one instanced draw call for their rings (and one for droplets in
full quality). The ocean's growth adds no geometry: the same water and seabed at every
level.

## Verifying

```sh
npx jest src/lib/__tests__/marine-motion.test.ts src/lib/__tests__/breach.test.ts \
  src/lib/__tests__/marine-groups.test.ts src/lib/__tests__/ocean-growth.test.ts \
  src/lib/__tests__/reef-life.test.ts src/lib/__tests__/marine-view.test.ts \
  src/lib/__tests__/card-framing.test.ts src/lib/__tests__/water-cells.test.ts \
  src/lib/__tests__/moments.test.ts
```

The tests cover:

- staying in view and clear of the island and islets, for 1–8 animals at levels 1
  and 6;
- going round: on the Coral Reef at levels 1 and 6 and on two other islands, every animal
  completes a lap within four minutes, going round at no less than half its cruising pace,
  never back against its way round for more than two seconds, some one way and some the other;
- turn-rate and roll limits;
- pause and background frames;
- each species' personality and distance offshore;
- 20 vs 60 fps equivalence;
- no animal swimming in place: the old stalls (the demo log's reef fish, a garibaldi at levels 1–3, a southern stingray at 5–6, a
  reef fish at 6), at 60 and 30 steps a second, never under 0.15 units in 20 s at over half their cruise;
- the moments (`moments.test.ts`, asking for them): off unless asked for; the same ones at 20 and 60 fps and with the same seed; at 60, 30 and 20 steps a second one at a
  time, 25 s apart at least and 50 at most (80% of gaps 45 or less), more than one kind in each run and all three over the three; none with `moments: false` or while still; the
  pose's `moment`; the room checks turning down every cramped case (someone ahead of a turnabout, a body inside a circle either side,
  a patrol along where the shark already swims); a patrol within .2 of its line for 12 s or more at level 1 (60 steps a second) and
  level 5 (30); a circle of 330 to 390 degrees, within 10 s for a manta; a turnabout swimming a full lap the other way, never back
  for more than 2 s, before it may turn again;
- every pause ending before the next; the pose's speed being what the animal covers, and its thrust and intent the same at any
  frame rate and cadence; a grey reef shark, a great white and a whale shark leaning visibly into their turns at 60 and 30;
- the water: only what joins the open sea, every leader starting in it on every island at every level (`water-cells.test.ts`), and
  the same whatever the frame (`marine-view.test.ts`);
- the card's framing (`card-framing.test.ts`) and the explorer's options (`marine-view.test.ts`: its taller frame, arrivals against
  its own view, rising into view where nowhere is out of sight);
- the biggest bodies out of the card's haze: on the Coral Reef at level 1, with the haze from 0.70, the six big bodies spend under a
  tenth of the time they are seen in their own haze on every side, at 60 and 30 steps a second;
- a great white passing a whale shark;
- nimbler animals making more room;
- the preview pair never meeting at the same depth, and a crowd of eight rarely clashing, and the eight species together:
  judged where each is drawn and how deep, a deep pass included (it is in sight);
- the dolphin breathing: brief, just below the surface, and never next to a dive;
- leaps (`breach.test.ts`): one smooth arc, rare and decided once (the same leaps at 20
  and 60 fps), only with room (island, frame, the clear view, other animals, no dive),
  always completing once airborne, one per pod at a time with the cooldown between, the
  body's pitch through the arc, and the two splashes;
- groups (`marine-groups.test.ts`): sizes and the budget, one species with lanes of its
  own, pods holding together without jumps or clashes, followers' island clearance and
  frame, staggered breaths, and pods passing other animals;
- the growing ocean (`ocean-growth.test.ts`): the scale at every level, animals and the
  school in view and off the island at all six levels, a level change easing without
  moving anyone, and animals using the extra room.
- turns: see `docs/island-cast.md` (the casting director: `swimming.test.ts`, `marine-arrival.test.ts`).
- dives (`ocean-depth.test.ts`): lanes an exact eighth apart; for 2 to 8 lanes over ten minutes, no non-sounder ever fainter than
  0.85, sounders at most one out of sight at a time and none back within 4 s of another, and no opacity jump as a species joins;
  sound-outs on every second cycle, a whole dive down. In `marine-motion.test.ts`: every turtle breathing at least twice in four
  minutes, every breather at least once in two minutes of not sounding out, one ring a breath, the same at 20 and 60 fps;
  sound-outs one at a time, none in the first 30 s, each coming up within 2.5 units. In `swim-depth.test.ts`: a deep pass drawn
  where the swimming keeps the animal on every island at every level. In `breach.test.ts`: a leap's re-entry splash never dropped
  from the pool however many breaths ring round it.

- the reef (`reef-life.test.ts`): the open water's animals and the school moving exactly as
  they would without reef animals; each reef animal keeping to its habitat at levels 1 and 6
  (on the shelf, over the reef edge, at its dens, clear of the beach as seen, on the bottom);
  the rocks clear of the props, the islets and each other at every level; the octopus's walks,
  rests and jets, and its wariness of a large shark (not of a dolphin); the cuttlefish hovering,
  gliding and jetting away from a predator; the moray's den, its move to its other den, its
  body entering the rock right at the mouth, and retreating from a large animal (not a turtle);
  the three arrivals; and a level change moving the rocks and the animals out together.

- depth (`swim-depth.test.ts`, `seabed.test.ts`, `marine-bodies.test.ts`): no body ever below the seabed as it is drawn, grazing
  it or inside an island, for every model on every island; animals at the depth they live at (bottom-dwellers near the bottom,
  the big open-water animals in deeper water); and, on the Coral Reef, the biggest animals in view and in water deep enough for
  them. `npm run verify:swim` is the exhaustive version: every model, in scenes of eight, on every island at every level, for
  minutes at a time (split it by island and level to use more than one core), reporting clips, bodies in the island's dry land,
  where animals swim by how they live in the water, and the share out of view or in water too shallow for the body.

`npm run verify:underwater` checks that slender animals' tap targets are at least 28 pt
across at levels 1 and 6, on the body, and follow it when it pitches and leaps, that the
reef's animals have their simple tap shapes (never every arm) at the same minimum, and that
their own program sets them back in depth, cuts the den and holds per-animal colors without
touching the open water's programs.

## Known limitations

- On the Coral Reef's first levels the biggest bodies' deep water starts near the clear view's edge, so the view gives way for them
  there (never into the haze) and they spend a quarter to three quarters of their time within 0.07 of the frame: for the reef manta
  at level 1, even its nearest lane lies past 0.93 of the frame for 58% of the way round ("The clear view"). The plan's per-species
  frame target cannot be met there without taking them over their shallows; it wants restating.
- After a charge through the tuna school a great white may swing round in one loop before it goes on round.

- With six to eight large animals, the water ring (about 2.5 units wide on the
  sides) is too narrow for every pass to go side by side. Some passes overlap with
  one animal clearly above the other. Since every animal stays in sight through its dives, the
  card shows more overlapping bodies than when dives hid a third to a half of them (see
  [Dives, deep passes and breaths](#dives-deep-passes-and-breaths)): the plan's overlap target is
  not met.
- At level 6, a whale shark rounding the southwest islet can swing briefly toward
  the bottom haze, because there is little room between that islet and the view's
  corner.
- At the Coral Reef's last level the frame comes within a little more than a span of two units of the southwest islet's wall at
  the bottom of the view: the humpback and the leatherback ride over the top of the wall there for a few seconds of each lap
  (under 5% of the time in the sweep).
- The slowest swimmers (the goliath grouper, the lionfish) take more than four minutes over a lap, and the leafy seadragon hardly
  goes anywhere.
- In crowded scenes an animal may make a small (4–8°) corrective S-curve every
  half minute or so while lanes settle.
- Leaps need a stretch of open water in the clear part of the view, so they stay rare.
  In simulation (30 visits of 20 minutes each, at levels 1, 3 and 6), a lone dolphin
  leaps about every 6 minutes and a pod on its own about every 7 or 8; a pod with two to
  four other large animals about every 13, and a lone dolphin among four others about
  every 20 (measured with the old dive cycle). Breaths keep time with the dive cycle, and
  `chance` of them (not the one before a sound-out) roll a leap; in company only about a third of the rolls find room, and in a pod more
  than half of the run-ups are called off at the last check, mostly because a podmate
  has come into the path. Raise `chance` for more, or set `EXPO_PUBLIC_DOLPHIN_LEAPS=1`
  to review them.
- A follower swims behind its leader's turn, so while the leader turns its heading lags
  a little, as a real pod's does; right after a leap, the group takes a few seconds to
  settle back into its places.
- The reef's animals hold their own places, so an open-water animal may pass over a resting
  octopus or a moray's den (drawn above them), and the octopus's arms may reach under its own
  rock while it rests. The moray's den cut is judged along its body as if it were straight, which
  the den's boulder covers for its resting curve. The mouths of a moray's two dens are 1.1–1.6
  body lengths apart (the second pair, for a second moray species, the closer), so it is fully
  out between them only briefly.
- The day octopus model stands in for the other octopuses and the giant cuttlefish for the
  broadclub and flamboyant cuttlefish, with the day octopus's and giant cuttlefish's colors.
- The sailfish's sail stands up from its back, so seen from almost overhead it shows best when
  the fish crosses the view or rolls it into sight in a display; heading straight toward or away
  from the camera it is mostly the long dark body and bill. Chevron barracuda borrow the great
  barracuda's bars and blotches.
- The jellyfish pass deep on the island's dive schedule like every open-water species (in sight),
  though the real ones keep near the surface; their swarm is drawn from the shared group budget,
  so with several other groups logged it may be only two or three.
- A sound-out is given up for a deep pass when another group's comes within two seconds of it: lanes 0 and 7, whose sound-outs
  fall 10 s apart, are the one pair that meet that way, and when both are sounders lane 7 passes deep instead.
- The sim's step costs more now that every animal counts for the others all the time (see [Cost](#cost)).
