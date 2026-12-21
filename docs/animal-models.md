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

`npm run build:species -- --only=blue-tang`, then `node scripts/art/slim-marine.mjs --only=blue-tang` (which also puts the skin into the
model). `species/blue-tang.ts` and `species/blacktip-reef-shark.ts` are the examples to follow.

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
