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

| Where | What |
| --- | --- |
| `src/lib/swimming.ts` | Roles (`castRole`, `BIG_MODELS`, `TURTLE_MODELS`), the score and the rules (`castScore`, `CAST`), the opening cast (`startLineup`), a turn (`takeTurn`), keeping the lineup in step with the collection (`syncLineup`), timing (`TURNS`, `turnAfter`, `onIslandFor`) |
| `src/lib/marine-vividness.ts` | How colourful each model's back is (`BACK_SATURATION`), and which count as vivid (`isVivid`) |
| `src/components/home/sanctuary-scene.tsx` | Runs each island's turns on its own clock (`useLineups`) |
| `src/lib/reef-life.ts` | A reef animal's slow fade when it leaves (`LEAVE_FADE`), and the places its rocks stay laid out for (`placed`) |
| `src/lib/__tests__/cast-roles.test.ts` | The role table, and the vivid list checked against the art |
| `src/lib/__tests__/swimming.test.ts` | Fairness bounds, composition, the hero rule, determinism, small collections, timing |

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
| Hero | whale shark, tiger shark, great white, scalloped hammerhead, reef manta, oceanic manta, sailfish, humpback, sperm whale, orca, oceanic whitetip, galapagos, thresher, sawfish, lemon, sand tiger, bull shark, nurse shark, zebra shark; green, hawksbill, loggerhead and leatherback turtles; and in groups: bottlenose dolphin, California sea lion, spotted eagle ray, golden jellyfish, sea otter, giant trevally, tarpon, grey reef shark, bumphead parrotfish, cownose ray |
| Character | mola mola, day octopus, giant cuttlefish, giant moray, great barracuda, clownfish, harbor seal, garibaldi, leafy seadragon, marine iguana, king angelfish, dugong, southern stingray, blacktip and whitetip reef sharks, napoleon wrasse, goliath grouper, lionfish, batfish, bull ray, tasselled wobbegong |
| Generic | shark, manta, reef fish (every species drawn with them) |

A species that swims in a group is a hero on a borrowed model too. The chevron barracuda (schools) is
a hero, the great barracuda (hunts alone) a character. The circular batfish is a hero.

## Vivid backs

From above, the camera sees mostly an animal's back. `BACK_SATURATION` is the saturation of each
model's mean back colour: the average sRGB vertex colour of the faces turned up toward the camera
(normal y over 0.6), read from its GLB. A back above 0.35 counts as vivid: it pops out of the
blue-green water.

The vivid models are: garibaldi, golden jellyfish, hawksbill, thresher shark, clownfish, loggerhead,
leafy seadragon, day octopus, lemon shark, California sea lion, cownose ray, zebra shark, green turtle,
giant cuttlefish, sailfish, tasselled wobbegong and sand tiger. The family models carry no vertex
colours, so none of them is vivid.

The values were measured once and checked in. Measure them again whenever a model's art changes. The
measurement reads each `assets/models/marine/*.glb`, averages `COLOR_0` over vertices whose `NORMAL`
has y > 0.6, converts to sRGB and takes (max − min) / max. `cast-roles.test.ts` checks that every
measured id is a model with its art, and that every species model is measured.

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
| A hero, while fewer than 2 heroes are on | +2 (`hero`, `heroes`) |
| A vivid back | +2 (`vivid`) |
| Each turn waited since last on the island | +0.8 (`waited`) |

It also has rules, kept unless a species is due (see [Fairness](#fairness)). A candidate that breaks
one scores −∞:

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
  It also needs another hero to be waiting. Two exceptions: more than 4 heroes are on (after one was
  due), or nobody else could make way.
- First come the most over-represented: a second of a model, then the generic, then a third of the
  reef's own. Then anyone.
- Within each group, the longest on the island goes first. Among the opening cast, who all came
  together, the plainest goes first: a generic, then a character, then a hero, with vivid backs last.

### Who comes on

`takeTurn` goes down that list. It takes the first leaver for whom someone may come on by the rules,
and brings on the best of those waiting (`castScore`). If no pair keeps every rule, it takes the pair
that breaks the fewest. The newcomer swims in from the open sea in a free lane. The leaver holds its
lane while it swims off.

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

The rocks are laid out for every place taken over the scene's life, as a running maximum (`placed`).
When its animal leaves, an octopus's rock, a moray's dens or a clownfish pair's anemone stays put.
The next animal of that kind moves into the same place, and the other reef animals keep clear of it.
`counts` still reports the places taken now; `marine-arrival.test.ts` relies on it.

**Still to do:** `marine-swimmers.tsx` mounts `ReefRocks` and `ReefAnemones` from `motion.reef.counts`.
To keep them drawn, change it to read `motion.reef.placed` (one line, at the `const { morays,
octopuses, anemones } = …` before the return). That file belongs to another item in the same wave of
work, so the change waits for it. Until then, the rocks still unmount when the last animal of their kind
leaves, as before.

## Measured

These numbers come from the demo log's Home, its Coral Reef: 23 species that swim, 11 of them generic.
A scratch simulation took 30 turns at `turnAfter`'s times.

| | Before (fb227db) | After |
| --- | --- | --- |
| Opening cast | 7 models: two identical octopuses, 3 reef-bound | 8 different models: 1 generic, 4 heroes, 2 vivid (octopus, cuttlefish), 2 reef-bound |
| Turns with ≥ 6 models, ≤ 1 generic and ≥ 2 heroes | 3% | 100% (always 8 models, 3 or more heroes) |
| Turns 3–8 | 4–5 models, 4–6 identical reef fish | 8 models, at most 1 generic |
| First swap | 22.9 s | 66 s |
| Every species on the island | turn 15, 9.1 min | turn 18, 12.3 min (bound: 18 turns, 16.9 min) |
| Longest time away (120 turns) | 15 turns | 30 turns (bound: 33) |
| Hero departures (120 turns) | 31, with no rule for them | 39, all after 84 s or more on, all while a hero waited |

Across 400 seeded collections of 9 to 48 species, the turn bounds and the time bound held in every
one. Of the collections that allow the composition (7 placeable non-generic species, 8 models and 4
heroes), every one with more than 8 species met it in 90% of turns or more. On fb227db, 5 of 359 did.

Covering the whole collection takes longer than the round robin did, about 3 minutes on the demo
Home. The rules spend some turns on variety. And no generic follows another, so the ten generic reef
fish can only come on every other turn. Four turns near the end of the first round do swap one generic
fish for another, because those fish are due.

## Tuning

- Roles: `BIG_MODELS`, `TURTLE_MODELS`, `GROUP_SIZES` (marine-groups.ts).
- Vivid: `VIVID_SATURATION` and `BACK_SATURATION` (marine-vividness.ts).
- Weights and rules: `CAST`.
- Timing: `TURNS`.

Composition and fairness pull against each other. Tighter rules mean more turns where a due species
breaks one. `swimming.test.ts` checks both, over seeded collections and on the demo Home.
