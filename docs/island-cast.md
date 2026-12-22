# The island's cast

An island animates at most `MAX_ANIMATED` (8) of the diver's species at once. When the collection has
more, a casting director in `src/lib/swimming.ts` picks who opens the visit and who swaps at each turn.
It aims for three things:

- **A varied, vivid cast.** As many different-looking animals as the collection allows, at most one
  generic family animal, a few heroes (big animals and groups), and the colourful animals first.
- **No pops.** Swaps are slow and rare enough to read as animals coming and going. The first swap
  waits more than a minute. A reef animal fades out slowly, and its rock, den or anemone stays.
- **Everyone comes round.** Every logged species is on the island within a bounded number of turns,
  and comes back within a bounded number after it leaves.

Islands with 8 or fewer swimming species are unchanged: everyone swims, in collection order, and no
turns are taken. An empty island stays empty. Stored collection data is never touched, and every
species keeps its tap destination.

This replaces the round robin (a turn about every 40 s, everyone in order); `docs/marine-navigation.md`'s
Taking turns now points here for when a turn comes and who leaves and comes on.

| Where | What |
| --- | --- |
| `src/lib/swimming.ts` | Roles (`castRole`, `BIG_MODELS`, `TURTLE_MODELS`), body shapes (`BODY_SHAPES`), the score and the rules (`castScore`, `CAST`, `sizeUp`), the opening cast (`startLineup`), a turn (`takeTurn`), who comes on next (`comesNext`), keeping the lineup in step with the collection (`syncLineup`), timing (`TURNS`, `turnAfter`, `onIslandFor`) |
| `src/lib/marine-vividness.ts` | Each model's back colour (`BACK_COLOUR`), and which count as vivid (`colourStrength`, `WATER_HUES`, `isVivid`) |
| `src/components/home/sanctuary-scene.tsx` | Runs each island's turns on its own clock (`useLineups`) |
| `src/lib/reef-life.ts` | A reef animal's slow fade when it leaves (`LEAVE_FADE`), and the places its rocks stay laid out for (`placed`) |
| `src/lib/__tests__/cast-roles.test.ts` | The role and body-shape tables, the back colours measured again from the art, the vivid list |
| `src/lib/__tests__/swimming.test.ts` | Fairness bounds, composition, body shapes, vivid backs, the hero rule, determinism, small collections, timing |

## Roles

Each species on an island has one role, from the model it is drawn with and its species id
(`castRole(model, speciesId)`). The rules apply in this order:

1. **Generic.** Drawn with a family model: the shark, the manta, or the reef fish that every fish
   without its own art shares. This applies whatever the species' size or group (the family shark is
   big, and the pygmy sweeper swims in clouds, but both are generic).
2. **Hero.** Any of:
   - a big model: drawn 2 units long or more (`MARINE_SIZE`), or steered with a half-length of 1 or
     more (`MOVEMENT`);
   - one of the four sea turtles (the olive ridley borrows the loggerhead's model);
   - a species that swims in a group (`GROUP_SIZES`), such as a dolphin pod, an eagle-ray squadron or
     a bumphead herd.
3. **Character.** Everyone else: the octopus, the cuttlefish, the moray, the clownfish, the
   seadragon, the angelfish, the sunfish.

`BIG_MODELS` is a checked-in list, so the lineup needs neither three.js nor the swimming code.
`cast-roles.test.ts` checks it against `MARINE_SIZE` and `MOVEMENT`, so it fails if a model's size
changes.

The hero and character lists are judgement calls, recorded here for review:

| Role | Models (own species) |
| --- | --- |
| Hero | whale shark, tiger shark, great white, scalloped hammerhead, reef manta, oceanic manta, sailfish, humpback, sperm whale, orca, oceanic whitetip, galapagos, thresher, sawfish, lemon, sand tiger, bull shark, nurse shark, zebra shark, bowmouth guitarfish; green, hawksbill, loggerhead and leatherback turtles; and in groups: bottlenose dolphin, California sea lion, spotted eagle ray, golden jellyfish, sea otter, giant trevally, tarpon, grey reef shark, bumphead parrotfish, cownose ray, chevron barracuda, circular batfish |
| Character | mola mola, day octopus, giant Pacific, blue-ringed, mimic and coconut octopuses, giant, broadclub and flamboyant cuttlefish, bobtail squid, chambered nautilus, giant moray, great barracuda, clownfish, harbor seal, garibaldi, leafy seadragon, marine iguana, king angelfish, dugong, southern stingray, blacktip and whitetip reef sharks, napoleon wrasse, goliath grouper, lionfish, batfish, bull ray, tasselled wobbegong, ribbon eel, garden eels, common seahorse, epaulette and brownbanded bamboo sharks, giant grouper, potato cod, green moray, wolf eel, banded sea krait (and the two tunas, where there is no school) |
| Generic | shark, manta, reef fish (every species drawn with them) |

A species that swims in a group is a hero on a borrowed model too. The chevron barracuda (schools) is
a hero, the great barracuda (hunts alone) a character. The circular batfish is a hero.

### Body shapes

Different species can look alike from above: four sharks at once read as one animal four times. Each
model has a body shape as drawn (`BODY_SHAPES`), which the casting director keeps varied:

| Shape | Models |
| --- | --- |
| Shark | the family shark, and every shark model; the sawfish and the guitarfish (rays, with a shark's body) |
| Ray | the family manta, reef and oceanic mantas, spotted eagle, southern stingray (the angelshark borrows it), bull and cownose rays |
| Turtle | green, hawksbill, loggerhead, leatherback |
| Mammal | dolphin, sea lion, harbor seal, sea otter, dugong, humpback, sperm whale, orca |
| Cephalopod | day octopus, giant cuttlefish |
| Fish | the family reef fish and every other fish, the moray and the seadragon included |
| Jellyfish, iguana, snake | the golden jellyfish; the marine iguana; the banded sea krait |

`cast-roles.test.ts` checks the table against each species' family in the catalogue.

## Vivid backs

From above, the camera sees mostly an animal's back. `BACK_COLOUR` is each model's mean back colour: its painted skin over the faces
turned up (normal y over 0.6), by area. `npx tsx scripts/art/back-colour.ts` measures every model and writes the table: run it when a
model's art changes. A back is vivid when it pops out of the water:

- its colour is strong: `colourStrength`, the largest sRGB channel less the smallest, is at least 0.31
  (`VIVID_STRENGTH`). That is saturation times brightness, so a dark back has little however saturated;
- its hue is not the water's: outside 140° to 240° (`WATER_HUES`). Every palette's shallow, mid and deep
  water in `ocean.ts` lies between 167° (the kelp's green-teal) and 215° (the open ocean's blue).

The vivid models are the orange, gold and warm brown animals, 21 of them: garibaldi, yellow boxfish, sea goldie, the masked and raccoon butterflyfish,
leaf scorpionfish, seahorse, the two seadragons, giant frogfish, clownfish, golden jellyfish, sweetlips, pygmy sweeper, giant Pacific octopus, ribbon eel,
titan triggerfish, moorish idol, hawksbill, bamboo shark and loggerhead (the list is pinned in `cast-roles.test.ts`). The family models have no skin, so
none of them is vivid.

An earlier measure, saturation alone above 0.35, also counted dark or blue backs: the zebra shark
(#705c3e), the thresher (#303e71), the California sea lion, the cownose ray, the green turtle, the
sailfish, the tasselled wobbegong and the sand tiger. On a phone in blue-green water those read as dark
shapes, not colour. The list is a judgement call, here for the owner to review.

The colours were measured once and checked in. `cast-roles.test.ts` measures every GLB again and
fails if a back has changed by more than rounding, so a change of art shows up; it also checks that
every species model is measured and that the water's hues hold every palette.

## The opening cast

`startLineup` places a featured new species first (one arriving as a discovery). It then picks the rest
one at a time: whoever scores best against those already chosen (`castScore`). Ties go to the
collection order. The chosen species go on the island in collection order, a featured one not otherwise
cast taking the last places, as `pickSwimmers` does. `pickSwimmers` itself is unchanged.

`castScore` weighs (`CAST`):

| Weight | Value |
| --- | --- |
| A model not on the island yet | +3 (`fresh`) |
| A second of a model already on, or a second generic | −4 (`repeat`) |
| A body shape not on the island yet | +1 (`newShape`) |
| A third of a body shape (a third shark) | −2 (`thirdShape`) |
| A hero, while fewer than 2 heroes are on | +2 (`hero`, `heroes`) |
| A vivid back | +3 (`vivid`) |
| Each turn waited since last on the island | +0.8 (`waited`) |

The shape weights decide among the first heroes before the collection order does: on the demo Home the
reef manta and the dolphin pod open the visit, where four shark-shaped models did.

It also has rules, kept unless a species is due (see [Fairness](#fairness)). A candidate that breaks
one scores −∞:

- never two animals drawn with one species model, such as two identical octopuses (as a weight alone,
  −4 was outweighed by about five turns of waiting);
- one generic at a time;
- at most 4 heroes (`heroesMost`), so heroes take turns too;
- at most 2 of the reef's own animals (`reefBound`), since each needs a rock, den, anemone or stretch
  of reef edge;
- never a newcomer drawn just like the animal swimming off, nor a generic for a generic: swaps no one
  would notice;
- no species back within 3 turns of leaving (`rest`, or fewer when only a few are waiting).

## A turn

### Who leaves

`leavers` lists who may leave, in the order they would:

- A new discovery being shown (`keep`, the featured species) never leaves.
- A hero may leave only once it has been on the island at least `heroStay` × `every` seconds (84 s).
  This is counted in turns at their shortest (`onIslandFor`), so the long first turn of a visit counts.
  It also needs another hero who may come on at this turn (not only one waiting: when some species are
  due, only they may come). Two exceptions: more than 4 heroes are on (after one was due), or nobody
  else could make way.
- First come the most over-represented: a second of a model, then the generic, then a third of the
  reef's own, then a third of a body shape. Then anyone.
- Within each group, the longest on the island goes first. Among the opening cast, who all came
  together, the plainest goes first: a generic, then a character, then a hero, with vivid backs last.

### Who comes on

`takeTurn` goes down that list. It takes the first leaver for whom someone may come on by the rules,
and brings on the best of those waiting (`castScore`). A hero makes way only for another hero, so the
heroes on the island never dwindle while due characters come and go. If no pair keeps every rule, it
takes the pair that breaks the fewest. The newcomer swims in from the open sea in a free lane. The
leaver holds its lane while it swims off.

The scene asks who comes on next on every render, to load that model and work out its water ahead.
`comesNext` answers from what it worked out for the same lineup, collection and kept species (a lineup
is never changed, only replaced): 0.1 µs, against 16 to 25 µs for a turn on V8. The React Compiler
leaves `SanctuaryScene` as written, so nothing else memoizes it.

### Fairness

`spare` is the number of species beyond the island's 8 places (E − 8). Every species has a deadline:

- **First visit:** on the island within `spare` + 3 turns of the visit's start.
- **Return:** back within 2 × `spare` + 3 turns of leaving.

Before each turn, the waiting species are sorted by deadline. If bringing on anyone else would make one
of them late, only the earliest due are callable, as many as are due before the first who would
otherwise be late. The rules then weigh those down instead of excluding them. Earliest deadline first
keeps every bound whenever they can be kept at all. The time bound follows from the turn bound: within
the first turn plus (`spare` + 3) × `every` × 1.25 seconds.

## Timing

`TURNS` sets the timing:

- `every`: 42 s.
- `jitter`: 0.25.
- `first`: 1.45.
- `leave`: 30 s.
- `heroStay`: 2.

The first swap on each island comes `first` to `first` + 0.5 times `every` after the scene is on show:
61 to 82 s, at its own time on each island. It was 18 to 38 s; Home's came at 22.9 s. Later turns are 31.5
to 52.5 s apart. The scene's clock only runs while the scene is on show and no discovery moment is
playing, and a turn waits until the newcomer's model has loaded.

A leaving species keeps its lane for `leave` seconds. That is longer than any departure takes in
`marine-motion.ts` (`DEPART_LIMIT` + `DEPART_SINK`, 27 s). It is also shorter than the shortest turn,
so the lane is free again by the next one.

## Reef places

A reef animal whose turn ends fades out where it is over 3.9 s (`LEAVE_FADE`; a moray draws back into
its den). It was 2.2 s. The fade eases: about a third is gone in the first second and an eighth is left
for the last. `marine-arrival.test.ts` pins a reef leaver to under 0.7 opacity after one second and gone
within 4 s, so 3.9 s eased is the slowest it allows.

The rocks are laid out for every place taken now, and every place left by an animal whose turn ended
(`placed`). When its animal leaves, an octopus's rock, a moray's dens or a clownfish pair's anemone
stays put. The next animal of that kind moves into the same place, and the other reef animals keep
clear of it. A species deleted from the collection gives its place up (unless another needs it), so
deleting the last octopus still takes its rock away. A turn's end holds the place however it comes:
the fade done, an instant departure, or one still fading when its time to swim off is up (its island
out of view, so it never stepped). `counts` still reports the places taken now;
`marine-arrival.test.ts` relies on it.

`marine-swimmers.tsx` mounts `ReefRocks` and `ReefAnemones` from `motion.reef.placed` (wired at the
wave 1 merge, once the file's owner that wave had merged). `sanctuary-scene.test.js` pins it: an
octopus and eight heroes at level 2 (no hero has been on long enough to go at the first turn, so the
octopus makes way), fake timers advanced past `turnAfter(0, 0)` in one `act` (the great white comes
on) and then by `TURNS.leave` in another (the octopus has gone), and `rocks` still
`{ morays: 0, octopuses: 1 }`. Two `act`s, because the scene must render the octopus leaving before it
is gone: in one, the leaving render is skipped and it reads as a deletion. The test fails with the
scene reading `counts` and passes with `placed`, and the existing "Deleting the morays and the octopus
takes their rocks away" still passes (with a running maximum that kept deleted places too, it failed).

## Measured

These numbers come from the demo log's Home, its Coral Reef: 23 species that swim, 11 of them generic.
A scratch simulation took 30 turns at `turnAfter`'s times.

| | Before (fb227db) | After |
| --- | --- | --- |
| Opening cast | 7 models: two identical octopuses, 3 reef-bound | 8 different models: mimic octopus, flamboyant cuttlefish, oceanic whitetip, crocodilefish (the one generic), bumphead parrotfish, reef manta, whitetip reef shark, bottlenose dolphins. 4 heroes, 2 vivid, 2 reef-bound, 2 sharks, 5 body shapes |
| Turns with ≥ 6 models, ≤ 1 generic and ≥ 2 heroes | 3% | 100% (always 8 models and 4 heroes) |
| Turns 3–8 | 4–5 models, 4–6 identical reef fish | 8 models, at most 1 generic |
| First swap | 22.9 s | 66 s |
| Every species on the island | turn 15, 9.1 min | turn 18, 12.3 min (bound: 18 turns, 16.9 min) |
| Longest time away (120 turns) | 15 turns | 33 turns (bound: 33) |
| Hero departures (120 turns) | 31, with no rule for them | 43, all after 84 s or more on, each for another hero |
| Two octopuses at once (200 turns) | from the start | never |
| Three or more sharks on (200 turns) | — | 77 turns (123 before body shapes) |

Across 400 seeded collections of 9 to 48 species, the turn bounds and the time bound held in every
one. Of the collections that allow the composition (7 placeable non-generic species, 8 models and 4
heroes), every one with more than 8 species met it in 90% of turns or more, over visits of three turns
for each species. On fb227db, 5 of 359 did. Over 300 more collections of 9 to 68 species and 60 turns
each:

| | Before the review fixes | After |
| --- | --- | --- |
| Openings with more than 2 sharks | 69 of 300 | 2 |
| Openings with a ray or a mammal, where one is logged | 220 of 298 | 293 of 297 |
| Turns with a second of a species model on | 524 of 18,000 | 135, from 16 swaps where no swap kept every rule (14 of them because a species was due) |
| Turns with more than 2 sharks on | 4,928 | 2,801 |
| Body shapes on show, mean | 4.54 | 4.95 |

### Round the island

The opening cast above, with its turns, is what the carousel on the card is measured and pinned with
(`marine-motion.test.ts`, "the cast goes round the island as a carousel"; docs/marine-navigation.md,
"The cast on the card", has how each is counted and the demo lineup's figures). Recorded from the web
build's demo log and run as the card draws it 32 times (the turns 0 to 31.7 s later than logged, at
levels 1 and 5, 60 and 30 steps a second): the mean of the 32, the worst run in brackets.

| | Knots of 3 groups (worst run; level 1, level 5) | Overdraw at one depth | Empty quarter (worst run) |
| --- | --- | --- | --- |
| Wave 1 (0423ec4) | 16.2% (23.8; 12.5, 19.9) | 8.9% | 17.3% (24.0) |
| Wave 2 (5ccd47e) | 2.9% (9.3; 2.6, 3.2) | 4.1% | 10.8% (19.9) |
| The carousel | 2.3% (5.9; 3.2, 1.3) | 3.1% | 8.6% (14.9) |

Its herd of bumphead parrotfish and pod of dolphins are three bodies each, so any group passing close
to either with one more makes a knot; most of what is left is two groups crossing, going opposite ways
round, as a third passes. A newcomer joins the stretch of its own way round with most room, away from
the other groups (unless it has no water there: docs/marine-navigation.md has the one gap left), and
the dolphins no longer ride behind the whitetip reef shark while it rests (in
the test's four runs of this cast, knots in 6.6-6.9% of moments at level 1 against wave 2's 12%, and
2.4-2.6% at level 5 against 3.2-3.7%). Wave 2 had already spread this cast fairly well; over the 32
recorded runs the carousel is a little better on average and keeps its worst runs lower, but at level 1
it is no better than wave 2 (3.2% against 2.6%), however much better it does in the test's four runs.

Targets, plainly: knots in at most 3% of moments are met on average (2.3%) and at level 5, not at level 1
(3.2%; 6.6-6.9% in the test's runs) nor in the worst runs; overdraw at one depth in at most 2% is not met
(3.1%); an empty quarter in at most 10% is met on average (8.6%), not in the worst runs (14.9%) nor in
the test's runs at level 1 (10.1-10.7%, about a point worse than wave 2's). The test pins the mean of its
four runs: knots at most 10% at level 1 and 4.5% at level 5, an empty quarter at most 13% and 9%. On the
phone, one 90 s capture of this cast had a knot in 12% of frames, against 38% in one capture of wave 2
(and none in one of the carousel's first version): a single path each, an illustration, not a measure.

### On the phone's budget

The casting director draws nothing itself. Home's /perf report (web export, SwiftShader at 390×844,
four runs each, alternating with fb227db) showed no cost: frame time p50 52.5 ms on fb227db against
51.7 ms (p95 68.3 against 67.0), 27 to 29 draw calls against 31 to 32, and the first animal drawn at
6.04 s against 6.14 s. An earlier two-run comparison had suggested 5 ms more; four alternating runs
did not repeat it. A phone has not been measured.

Covering the whole collection takes longer than the round robin did, about 3 minutes on the demo
Home. The rules spend some turns on variety. And no generic follows another, so the ten generic reef
fish can only come on every other turn. Four turns near the end of the first round do swap one generic
fish for another, because those fish are due.

## Tuning

- Roles: `BIG_MODELS`, `TURTLE_MODELS`, `GROUP_SIZES` (marine-groups.ts).
- Body shapes: `BODY_SHAPES`.
- Vivid: `VIVID_STRENGTH`, `WATER_HUES` and `BACK_COLOUR` (marine-vividness.ts).
- Weights and rules: `CAST`.
- Timing: `TURNS`.

Composition and fairness pull against each other. Tighter rules mean more turns where a due species
breaks one. `swimming.test.ts` checks both, over seeded collections and on the demo Home.
