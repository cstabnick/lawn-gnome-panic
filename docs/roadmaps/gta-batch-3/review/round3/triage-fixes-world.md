# Round 3 world and story fixes (branch feat/gta-r3-world)

The round-3 review notes were not in this checkout (`review/round3/` did not exist); items were located from the round-2
notes (`../round2/G1-turfton.md`, `G2-pardonlin.md`) and the code.

## Fixed

| # | Item | Fix | Test |
|---|------|-----|------|
| 1 | G1: skyway column hides the Double Pot plates | `highways/colliders.ts`: a bent whose column would stand in front of a "DOUBLE POT · 2 FOR 1" plate (x 90, 150 on the z -69 face) slides on to the next clear mid-block sample | `highways/potPlates.test.ts` |
| 2 | G2: Wicket town-edge fence is a blank slab | `pardonlin/wickets.ts`: planks split into panels of at most 5 m, varying heights, thin posts between, a topiary at the foot of every bay (`euro-topiary-lollipop`) | `pardonlin/wickets.test.ts` |
| 3 | G2 #6: Opera forecourt bare from the road | `pardonlin/districts/leftBank.ts`: two plane trees, two `park-bench`es and a geranium bed on the Boulevard kerb | `pardonlin/districts/forecourt.test.ts` |
| 4 | G1: night tunnel lamps do not light the road | `city/megaBlock.ts tunnelLamps()`: a light pool under every lamp (was every second), larger radius, plus a centre lamp at each mouth | `city/tunnelLamps.test.ts` |
| 5 | Story: Peony calls Vesper "she" | `m47-hedgeworth-links.ts`: "His deck", "his letter", "He holds my mortgage" (lore: Vesper is he) | `cutscene/scenes/story/m47.vesper.test.ts` |

## Carried (not fixed in this pass)

- All round-3 nits.
- The open items not listed in the brief (including round-2 G2 N4, the race meet's board and regulars still on the Opera
  forecourt, and G2 #8, the plank fence closing the Basin/gd3 axes).
- Skyway column bents with posters (FX01 carry, "could").
