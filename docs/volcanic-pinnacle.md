# The Volcanic Pinnacle

The archipelago's third island (`docs/archipelago.md`): a young lava cone rising steeply out of
clear, current-swept blue water, like the Galápagos' Bartolomé and Fernandina. It rises the first
time the diver logs a Volcanic Pinnacle species; from then on Home's area pills switch to it, and
in the explorer it lies to the north of the reef, between it and the Kelp Forest, in the same ocean
(`docs/island-explorer.md#one-ocean`). Its own animals (the five below, and the scalloped
hammerheads and spotted eagle rays, which live here) swim here; everything else swims at its own
area's island or at Home's.

![The Volcanic Pinnacle with its animals](art-previews/island-volcanic-pinnacle.png)

## The island

How it is made: [land.md](land.md) (`scripts/art/land/volcanic.ts`). What is there:

- A young cone of black basalt and rust-red cinder standing steeply out of the water, like Bartolomé or Fernandina: the smallest island of the archipelago and
  the tallest (`OUTLINES.volcanic` in island-outline.ts, `CONE`).
- A crater with a lake of lava that spills down a gully to the sea, glowing at night; older flows lie black and ropy beside it.
- The south side greening over with tree cactus and palo santo; columns of basalt stepping down into the water on the east; two coves of black sand.
- Steam rising from the vent (`volcano-air.tsx`): one instanced mesh, on the island's water clock, so it stills when the scene does.
- The level 5 and 6 islets as low lava rocks.

## The water

The Volcanic Pinnacle's palette (`OCEAN.palettes.volcanic` in `src/lib/ocean.ts`) is clear and
blue: bright blue-teal shallows over the dark bottom, deepening fast to cobalt, over black sand.
Its `clarity` makes the water clearer than the tropics': things are seen deeper (`visibility`),
the seabed shows farther (`seabed`), and the surface is more transparent (`opacity`). The card
behind the scene is a pale blue to match (`WATER.volcanic`).

**Fusiliers.** Once a species swims at the island, clouds of silver-blue fusiliers mill over the
drop along its walls, and scatter for an open-water animal swimming through (docs/ambient-life.md).

**The current.** Faint lines of foam sweep past the island (`CURRENT`), bending round it as a stream
bends round a stone (the streamlines of flow past a circle), dashes of foam drifting downstream
along them. They ride the waves (the same `oceanWave` as the water, flat in lite quality), run on
the island's water clock and fade toward the view's hazy edges. In the one ocean, the water blends from
the reef's turquoise to this cobalt across the sea between them (`docs/ocean.md`).

## Its animals

| Species | Swims | Movement |
| --- | --- | --- |
| Marine iguana | Swims like a crocodile: legs folded back along its flanks, the long, flattened tail sweeping it along in waves that grow toward the whip of its tip (`TailUpper`), the head held steady | Close to the shore and high in the water; comes up to breathe and lingers at the surface, hangs still now and then, drifting with the swell |
| Galápagos shark | Steady, confident beats of the tail, the stiff front carrying the tall dorsal fin level | Patrols the island's drop-offs, swinging out and back |
| Pelagic thresher | Slow, deep strokes: the slim body held nearly still, the great scythe of the tail sweeping in one smooth arc behind, trailing a little | Long, wide arcs out in the blue and deeper down |
| Giant trevally | A stiff-bodied jack: quick, strong beats packed into the narrow tail stock and the forked tail | A hunting pack of three to five in tight formation (`GROUP_STYLES`), cutting across, easing off, then charging in a burst |
| King angelfish | Rows slowly on its pectorals, the tall disc of a body tilting and turning on the spot | Keeps to the rocks in the shallows, hangs a while and swims on; rocks with the surge |

And the scalloped hammerheads, which school here: two or three swimming loosely together
(`GROUP_SIZES`), each still its own animal; and the spotted eagle rays, a squadron in formation.

The models and rigs are in `docs/marine-species-art.md` (batch v7); their settings in
`src/lib/marine-motion.ts`, `marine-rigs.ts` and `marine-groups.ts`. The chevron barracuda swims as
the great barracuda; the marbled ray, the dogtooth tuna and the chambered nautilus as their
family's model or not yet at all.

Tests: `src/lib/__tests__/volcanic-animals.test.ts` (the island and its residents, the iguana's tail
and the thresher's, the hammerhead school and the trevally pack, who keeps to the shore, who keeps
out in the blue).

## Known limitations

- From the explorer's top-down view the cone's height reads from its shading and the summit's
  shift on screen; from low angles it reads best.
- The iguanas swim but never haul out to bask on the rocks.
