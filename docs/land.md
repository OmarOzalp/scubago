# How the islands are made

Every island's land is made ahead of time by a program (`scripts/art/land`) and shipped as a small file; the phone only reads it. (The water, the reef
crest and the seabed are [ocean.md](ocean.md)'s; what moves over and round the islands is [ambient-life.md](ambient-life.md)'s.)

    npm run build:land                      (all of them, a minute or so)
    npm run build:land -- --only=reef,plants

| File | What it does |
| --- | --- |
| `scripts/art/land/kit.ts` | Numbers that look random and never change, noise, and a mesh to add to |
| `plants.ts` | The plants every island is planted from, each made once: palms, broad-leaved trees, she-oaks, mangroves, cypresses, cactus, shrubs, grass |
| `corals.ts` | The reef's corals and the seagrass tufts |
| `built.ts` | What people built: planks, boxes, thatch, boats |
| `island.ts` | An island put together: ground from a height and a paint for every point, what is built, what grows, and the light on all of it |
| `light.ts` | How much of the sun and of the open sky reaches each point past everything in the way |
| `reef.ts`, `kelp.ts`, `volcanic.ts`, `mangrove.ts`, `wreck.ts`, `islets.ts` | The islands themselves. Each starts with what the place is meant to be |
| `src/lib/land-pack.ts` | The file format, written by the script and read by the app |
| `src/components/home/three/land/` | Reading it (`land-assets.ts`), the three materials (`land-material.ts`), drawing it (`island-land.tsx`, `reef-corals.tsx`) |

- **The shape is shared.** An island's outline (`src/lib/island-outline.ts`) is the one the animals steer round, so land and swimming never disagree.
- **Three materials, each one shader for every island:** the ground (sand, grass, soil and rock laid over each other by the shares its corners carry, with
  one small repeating tile for grain), what grows (instanced), and what is built.
- **Plants are drawn many times over.** One palm in memory, its places a short list (place, size, turn, colour). Each has a simpler stand-in (`far:`) for an
  island seen small on Home's card.
- **The light is worked out once.** Soft shadows and the shade under the trees are in the files, so a phone pays nothing for them.
- **What each level adds:** a coral garden from level 2 and 3, more trees, and the two islets at levels 5 and 6 (`islets.ts`).

Size: 1.1 MB for all five islands, their islets, plants and corals.

After changing one: run `build:land`, look at it on Home and zoomed in the explorer, then `npx jest src/lib/__tests__/land-pack.test.ts`,
`node scripts/make-island-pictures.mjs` (the pictures of the islands in the rewards and on share cards) and
`node scripts/make-starter-picture.mjs` (Home's picture before its 3D is ready).
