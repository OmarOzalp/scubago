# Clear water round every island in the explorer

## Why

In the explorer, every island's animals keep running into the shallow bank between the islands. They graze it, get stranded in
water too shallow for their bodies, and bunch up and stall against its ragged edge. On Home's card there is only one island, so
there is no bank, and none of this happens there.

Baseline (`verify-swim`, 90 s, levels 1, 3 and 6, 60 steps a second):

| | Clipped | On land | Grazing | Stranded (too shallow for its body) |
| --- | ---: | ---: | ---: | --- |
| Home's card (reef, kelp) | 0 | 0 | 0 | only the sunfish, which floats at the surface |
| Explorer (all five islands) | 1 | 18 | ~15 | most big species, 5–32% of the time (whale shark 21%, bull shark 31%, devil ray 28%, sand tiger 22%) |

The grazes all fall at the top and bottom of the islands (z ≈ ±3.5–5.7), where the bank's saddles and sandbars run through each
island's roaming area. The "on land" samples fall at the corners of the roaming areas, where the cays' sandy shoals reach in.

## Goal

Each island's animals get a roaming area that holds only their own island, its reef and its islets, as on Home's card. Nothing
else in that area should stop them.

- **Goal:** explorer sweeps show the same as Home's card: 0 clipped, 0 on land, about 0 grazing, and only the sunfish stranded.
- **Non-goal:** how the animals swim (gait, turning, erratic motion). That is the next project.
- **Non-goal:** the roaming area's height, which stops growing at level 3. Measure it once the bank is out of the way, and take
  it up separately if animals still bunch at the edge.
- **Anti-goal:** the drawn seabed and the steering disagreeing, so a body is drawn inside sand it thinks it is clear of.

## Approaches

1. **Deep water round each island, with the bank kept out of the roaming areas (picked).** Inside every roaming area the seabed
   is the island's own. The drawn seabed and the steering both read `bankDepth`, so they stay in step.
2. **Space the islands farther apart, so the bank's saddles sit between the roaming areas.** I rendered this at 16 units apart
   instead of 12.4. Each island's platform still sits inside its own roaming area, and almost nothing of the saddles survives.
   Keeping them would take about 20 units apart, plus changes to the explorer's camera, zoom-out and water-mesh limit. Not worth
   it.
3. **Keep the bank, and let animals swim over it at its depth.** Rejected earlier: whales and whale sharks would skim 1 m flats
   near the surface, deep passes would be impossible there, and big bodies could clip the sand.

## What changes

The roaming areas nearly touch: about one unit of sea between neighbours at the last level. The bank's broad platform round each
island and its saddles all lie inside them. So keeping the bank out of the animals' water means:

- **No platform, saddle or sandbars.** These only ever sat in the animals' water, so they go. `bankDepth` gets simpler, not
  bigger.
- **Cays and rocks stay, out on the flanks.** They move to the sides of the chain, each on its own sandy shoal. They are placed so
  their whole shoal, not just their centre, lies outside every island's roaming area at the last level (the explorer frame,
  held out to 1.13), plus a body's margin.
- **The look from above.** The turquoise saddles joining the islands down the middle of the chain go. Each island sits in its
  own water (its own shelf, then deep blue), with cays and rocks off to the sides. Top-down render, today against this design:
  `/private/tmp/claude-501/s/560907551764/scratchpad/bankmap/bank-options.png` (left: today; middle: this design; right:
  approach 2).
- **Re-bake.** `banks.ts` feeds the ocean version digest, so the ocean packs and seabed bakes are re-baked (`npm run
  bake:oceans`, `npm run bake:seabed`).
- **Docs.** Rewrite "The bank between the islands" in `docs/archipelago.md`, and the bank lines in `docs/ocean.md` and the
  explorer docs. Update the comment on `explorerFrameZ` that mentions the saddle.

## How it is checked

- `verify-swim --scene explorer` on all five islands, all six levels, at 60, 30 and 20 steps a second: 0 clipped, 0 on land,
  grazing and stranding as on Home's card.
- The jest suite. Rewrite `banks.test.ts` to test that no bank stands in any roaming area and that the cays and rocks keep clear;
  check `coast-sway` (cays still drawn), the seabed-bake and ocean-version tests (fresh bakes), and the explorer-frame tests.
- A top-down render, and a look at the explorer in the browser at levels 3 and 6.

## Left to the builder

The margin round each roaming area, and how the cays and rocks are spread along the flanks (they still come from the seeded hash,
the same every time).
