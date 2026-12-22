# The Shipwreck

The archipelago's fifth island (`docs/archipelago.md`): a low crescent of white sand dunes, with
an old steamer wrecked in its bight, in gin-clear water over white sand. It rises the first time
the diver logs a Shipwreck species; from then on Home's area pills switch to it, and in the explorer
it lies at the chain's southern end, beyond the Mangroves & Seagrass, in the same ocean
(`docs/island-explorer.md#one-ocean`). Its own animals (the five below, and the great barracuda,
the giant grouper, the green moray and the circular batfish) swim here.

![The Shipwreck with its animals](art-previews/island-shipwreck.png)

## The island

How it is made: [land.md](land.md) (`scripts/art/land/wreck.ts`). What is there:

- A low crescent of white dunes round a bight on its south side (`OUTLINES.wreck` in island-outline.ts), with marram grass, shrubs and a few palms.
- On its northern point a small red-and-white lighthouse with the keeper's cottage beside it. At night its beam goes round (docs/ambient-life.md).
- **The wreck.** An old steamer run aground in the bight (`WRECK` in `src/lib/wreck.ts`): her bow up on the sand, her back broken, her stern under the clear
  water with weed and coral on her, her boiler, plates and anchor lying about her. What stands above the water is drawn with the island; what lies under it is
  drawn like the reef's rocks (behind any animal over it), taking on the water's colour.
- From level 5 the islets rise as little cays of sand with grass and a palm.

## The water

The Shipwreck's palette (`OCEAN.palettes.wreck` in `src/lib/ocean.ts`) is the clearest of all:
bright aquamarine shallows over white sand deepening to sapphire, so the wreck and the animals round
her show a long way down. The card behind the scene is a pale aqua to match (`WATER.wreck`). It is
the ocean's fifth water, so the region maps carry it on their second map (`OCEAN_REGIONS`,
`docs/ocean.md`).

## Its animals

| Species | Swims | Movement |
| --- | --- | --- |
| Sand tiger shark | Slow sweeps of the tail, almost motionless at rest | Hangs almost still in mid-water by the wreck, then drifts on |
| Loggerhead turtle | Slow, heavy strokes of its short fore flippers, long glides | Swims heavily and steadily round the wreck and out over the sand |
| Goliath grouper | Slow, heavy beats | Hangs by the wreck, barely moving, and turns slowly to watch |
| Lionfish | Hovers, its fans breathing slowly | Hovers by the wreck with its fins spread, edging along now and then |
| Batfish | Gentle beats, gliding | A school of three to five gliding round the wreck together |

The models and rigs are in `docs/marine-species-art.md` (batch v9); their settings in
`src/lib/marine-motion.ts`, `marine-rigs.ts` and `marine-groups.ts`.

Tests: `src/lib/__tests__/shipwreck.test.ts` (the island and its residents, the crescent and where
the wreck lies in it, and how its animals swim). `npm run verify:ocean` checks the Shipwreck's water
is its own.

## Known limitations

- The wreck is scenery: the animals don't shelter inside her or keep to her, only round the cay.
- Nothing grows on the wreck as the levels go up.
