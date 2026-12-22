# Species plates

Every species in the catalogue has a plate, as in an old field guide: a tinted print of the very animal that swims round the island. The test for every plate is
the one a diver would apply: **can you tell what animal it is without reading the label?**

## How a plate is made

    npm run build:plates                                          (all of them, about three minutes)
    node scripts/art/build-plates.mjs --only=reef-manta --out=dir (a few, somewhere else, to look at)

The script opens each species' own model (`assets/models/marine` and `macro`, [animal-models.md](animal-models.md)) in a browser and prints it:

| File | What it does |
| --- | --- |
| `scripts/art/plates/poses.mjs` | How each animal is posed: from its side as fish are drawn, from above for rays, turtles and the flat sharks, turned a little for whales and seals, in the middle of a stroke for eels and the sea krait (`wave`) |
| `scripts/art/plates/plate-view.ts` | The print: soft daylight, a thin sepia line round the animal and wherever one part lies over another, the colours warmed a little, a fine grain. Hands back the picture and its outline |
| `scripts/art/build-plates.mjs` | Runs it for each species and writes `assets/plates/<id>.webp` (720 wide, clear behind, about 18 KB) and `src/lib/plate-files.ts` (the list of them, and their outlines) |

Run it after a model changes, and look at the plate small as well as large: at card size is where look-alikes blur. A new pose is one line in `poses.mjs`.

## In the app

`SpeciesArt` (`src/components/species-art.tsx`) draws a species at the width it is asked for, in a 200 by 128 box:

- **Seen:** its print.
- **Still to find:** its outline in pencil, gone over twice as a hand does, straight on the page (`PLATE_OUTLINES`).
- **A species a diver added themselves** has no model, so it gets its group's drawing (a generic shark, ray, reef fish) from `src/lib/species-art.ts`.

`Plate` (`src/components/journal/plate.tsx`) is the sheet it is printed on, with its number in the guide and its name in Latin. `InkIn` takes a new animal from
pencil to ink. The medals (`src/components/rewards/emblem.tsx`) fit an animal to the medal by where it is on its plate (`src/lib/plate-bounds.ts`).

The prints are inked for pale paper, so a plate stays pale at night too.
