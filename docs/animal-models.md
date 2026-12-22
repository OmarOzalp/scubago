# How the animals are made

Every species' model is drawn by a program (`scripts/art/species/<name>.ts`), from measurements read off photographs of the living animal.
The aim is **likeness**: someone who knows the animal names it at a glance, from its outline, its face and its markings, before reading
its label. (The older history, batch by batch, is in `docs/marine-species-art.md`.)

## The pieces

| File | What it does |
| --- | --- |
| `species/sheet.ts` | The skin: one picture per animal, its cells (the flank, each fin, the eye) painted a texel at a time and packed together. |
| `species/draw.ts` | Drawing in the side view: `traced`, `area`, `stroke`, `disc`, `lay`, `mottle`, `scattered`, `scales`, `rays`. |
| `species/fish.ts` | A body from its back's and belly's outlines; fins as sheets (`ridge`, `tail`, `pair`) or thick (`blade`, `wings`, `forked`); `eye`. |
| `species/traced-shark.ts` | A whole shark from traced parts. |
| `species/shark.ts`, `species/kit.ts` | The loft and the airfoil fin under them, and the vertex-by-vertex `MeshBuilder` for anything else. |
| `src/lib/marine-skin.ts`, `three/marine-colors.ts` | Reading the skin back in the app. |

`species/blue-tang.ts` and `species/blacktip-reef-shark.ts` are the examples to follow.

From a design to the app, four steps, each for one animal with `-- --only=blue-tang` or for all of them without:

1. `npm run build:species`: draws the model (`assets/models/marine/<name>.glb`).
2. `node scripts/art/slim-marine.mjs`: fewer bytes, and the skin put into the model.
3. `npm run build:marine`: packs it for the phone (`assets/baked/marine/<name>.bin`, about a third of the size: `src/lib/marine-pack.ts`) and writes the app's
   list of them (`three/marine-files.ts`). The app ships only the packed files; the GLBs stay in the repository to build from.
4. `npm run build:plates`: prints its plate for the field guide ([species-plates.md](species-plates.md)).

Then `npm run verify:marine`, which strokes every model through its swim and measures it.

## The reef's small creatures

The thirteen macro species (`src/lib/macro-life.ts`: the slugs, the shrimps, the pygmy seahorse, the giant clam...) are drawn the same way, in a
folder of their own, `assets/models/macro`. They have no swimming rig: a design names the few bones it needs, and `src/components/home/three/macro-bodies.ts`
moves those in the island explorer and stands the creature in its home.

- Each has its closer look too (`/inspect`, `three/macro-close-up.tsx`): standing on the stage's sand, moving as it does at home, and every so often answering as
  it would a diver who came near.
- `species/macro-kit.ts`: tubes along a line (bodies, legs, feelers, shells), little domes (warts, tubercles, eyes), fins and fringes whose edge is painted
  rather than modelled (hairs, thorns, a pipefish's lace), all painted on the one skin. `species/slug-kit.ts`: a sea slug's mantle, horns and gills.
- `npx tsx scripts/art/build-macro.ts --only=giant-clam`, `node scripts/art/slim-marine.mjs --dir=macro --only=giant-clam`, then `npm run build:marine`,
  which packs both folders for the app and writes its lists (`marine-files.ts`, `macro-files.ts`).
- Under 3,000 triangles. They are seen small and from above on the island, and large on their plates (`npm run build:plates` prints both folders). An animal known by where
  it sits brings a little of that with it: a sprig of the seahorse's fan, the worms' brain coral.

## Drawing one

1. **Find a side view.** A clean photograph of the animal from its side, whole, in its usual adult colours. Photographs are for measuring
   only: nothing of them goes into the app.
2. **Trace it.** Lay a grid over it and read off the outlines of the back and the belly *without* the fins, the fins' free edges, the eye, the mouth,
   the gill cover and every marking. `traced({ snout, end, tilt, level })` turns those readings into places on the model, so the numbers in
   the file are the numbers on the photograph.
3. **Give it thickness** from a view from above or ahead (`thick` is half the width; `waist` is how high it is widest).
4. **Paint it** at each point of the side view (`paint(x, y, up)`), light to dark, lowest layer first, with `lay` for anything with an edge.
   Colours are the animal's own in full light: the scene adds the shade.
5. **Put it beside the photograph** from the side, three-quarters, above and ahead, and fix what differs, the largest thing first: outline, then
   where the eye and mouth sit, then the fins, then the markings.

What gives a model away, and what to do instead:

- **Lips as tubes, beaks, a ball for a head.** A closed mouth is a thin dark line and a small step in the outline, no more. Lips that really
  stand out (a sweetlips', a napoleon wrasse's) are a swelling of the body's own outline.
- **An eye like a button.** Read its size and place off the photograph; most are nearer the snout and higher than one expects. Its rings
  are the animal's own (a bright iris, a dark one, a stripe through it).
- **Every fin a paddle.** Fins have a front ray, a free edge with a shape of its own, and rays; spines stand proud of the edge between them.
- **A tail stuck on a stump.** The body narrows into the tail stock and the tail grows out of it.
- **Muddy colour.** Paint the colour the flash shows.
- **Sameness.** Two species of one family share nothing until the photographs say they do.

## Limits

- One mesh, one material, one skin. Under 5,000 triangles (most need 2,000 to 3,500), the finished file under 160 KB.
- Bones, their names and their joints stay as `src/lib/marine-rigs.ts` has them: every bone of the species' rig must be there and move something. A
  joint is a place along the body from the snout (0) to the tail's end (1), so the model is one unit long, snout to tail.
- The model stays inside its hull (`src/lib/marine-bodies.ts`), which `npm run verify:marine` measures over its strokes. A truer shape that is
  larger needs its hull's numbers raised with it.
- Nothing is copied from a photograph but measurements and colours read by eye.
