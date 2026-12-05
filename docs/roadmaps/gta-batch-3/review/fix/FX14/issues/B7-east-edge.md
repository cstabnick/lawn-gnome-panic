Epic: FX14 B (the east, placement; after epic A) · Issue B7: Rootwell Field Station (D17) and the Dust Flats' edge (G5#6, G5#5)
Depends on: epic A (prefabs in `gta-east-field-kit.ts`: `field-station-hut`, `weather-mast`, `rain-gauge`, `soil-core-rack`, `plot-stake`; the ragged sand/grass paint from the terrain worker) · Agent: Sonnet · Dev port 5567

(The Environment section the lead gave you applies.)

## Goal
- G5#6, decision D17: "R-177 and the lore say 'Rootwell reaches the east edge (Rootwell Field Station)'. The `rootwell-field-station` slot (1600, -300, 240x300) and the band from x 1400 to the fence at 1795 are bare mown grass to a wooden fence (`x-fstation.png`, `x-edge.png`)." Decision: "build a small station: a hut and a weather mast; rain gauges and a soil-core rack; a student asleep in a deck chair; one sign; test plots with labelled stakes and two bee boxes across the empty band." Reason: "a named place in canon ... it fills a dead zone."
- G5#5: "The Dust Flats end at the east-band road in a ruler-straight seam (x ~900) ... no scrub, no transition, and no change in planting (`x-flats.png` (850,60 facing E))." Fix: "a 40-80 m ecotone: irregular blend of the paint (the terrain worker did the paint), sparse dry grass, a few cacti giving way to hedges, and an 'ROOTWELL: IRRIGATED SINCE TUESDAY'-type sign."

## Read first
- `src/campus/eastEdge.ts` (your file: a stub `buildEastEdge(scene, boxes)`, already called from `buildRootwell` in `campus/index.ts`).
- `src/campus/types.ts` `FIELD_STATION` (site x 1480..1720, z -450..-150; hut (1585, -300) yaw -PI/2 (door faces west); mast (1596, -318); plots grid at (1612, -340): 4 x 3 plots of 8 x 6 m with 2 m paths; sleeper (1578, -292); sign (1560, -296); beeBoxes (1660, -262), (1664, -260)). The ground there is gentle (-1..5 m), rising toward the east fence (x 1795). You may adjust these spots by a few metres if the ground needs it (say so in the report; the lead updates types.ts).
- `src/campus/index.ts` (`installRootwell`'s parts list: you add one part for the sleeper there) and `src/campus/types.ts` `RootwellPart`.
- `src/ambientGnomes.ts` (`createAmbientGnomes(scene, defs)`, `AmbientGnomeDef` with `idle`; 'sleep-seated' and 'sleep' idles exist in `src/anim/types.ts`), `src/homes/pieces.ts` (`signBoard`, `buildPieces`), `src/cull.ts` (`buildStaticCells`), the `strip`/decal helpers in `src/campus/observatory.ts` (copy the pattern for tilled-earth plots: `flatLayer(..., LAYER.decal)` draped on `heightAt`).
- Existing prefabs: `deck-chair`, `bee-hive`, `garden-sign`, `barrel-cactus`, `grass-tuft`, `euro-box-hedge`, `hedgerow`, `watering-can`-like props (search the catalog).
- The Dust Flats edge: the east-band road (`src/config.ts` `HIGHWAYS`, x ~945-950 there); probe the ground paint with `paintAt(x, z)` from `src/terrainPaint.ts` along z -150..250, x 820..960 to see where the terrain worker's ragged seam now runs.
- Editor shots `x-fstation.png`, `x-edge.png`, `x-flats.png`.

## Change: `src/campus/eastEdge.ts`, a new `src/campus/eastEdge.test.ts`, and one line in `src/campus/index.ts` (add `installEastEdge(deps)` to the parts list)
1. The field station: the hut at `FIELD_STATION.hut`; the weather mast; three or four rain gauges in a row on the grass; the soil-core rack beside the hut; a deck chair at `sleeper` with a sleeping student, **Figwort** (ambient gnome, idle 'sleep-seated' or 'sleep', seated on the chair; a cap pulled down; bubble "Zzz. Recording. Zzz."), a clipboard or mug beside the chair; ONE sign (`signBoard`) at `sign` facing west: front "ROOTWELL FIELD STATION\nEXPERIMENTS IN PROGRESS", back "PLEASE DO NOT\nWAKE THE EXPERIMENT"; the 12 test plots as tilled-earth decals (alternating a few tints: bare earth, seedling green, one gone to weeds) with a `plot-stake` at each plot's corner whose label reads a plot name in the voice (tiny `textPlate` on the stake's `label` face: "CONTROL", "CONTROL (AGAIN)", "DO NOT WATER", "WATERED (BY ACCIDENT)", "MOSS (VOLUNTEER)", "PLOT 7", ... 12 short ones); the two bee boxes (`bee-hive`) at `beeBoxes` with a few flowers round them; a wheelbarrow or watering can if one exists. Colliders for the hut, mast and hives only.
2. The rest of the band to the fence (x 1400..1795 round the station): sparse life so it is not dead: a few more stakes in a long line (a "transect"), a second small plot group or a wildflower strip, a bench facing the view. Keep it light.
3. The Dust Flats edge (west of the road, x ~840..945, z ~-150..250, outside the campus site and off every road and the Anthill road (6 m)): sparse dry grass tufts (`grass-tuft` tinted straw 0xc8b46a) through the transition band, `barrel-cactus` on the sand side thinning toward the grass, a few low hedges (`euro-box-hedge`) on the grass side near the road, and one sign by the road (a `signBoard` facing the road traffic heading east, e.g. at (935, 40)): front "ROOTWELL\nIRRIGATED SINCE TUESDAY", back "THE DUST FLATS\nIRRIGATED NEVER". Deterministic positions (seeded hash).
4. `installEastEdge(deps): RootwellPart` creates Figwort (createAmbientGnomes) and updates it.
5. `eastEdge.test.ts`: everything of the station inside `FIELD_STATION.site`; 12 plots and stakes; the edge props off the road (6 m) and outside the campus site; exactly one field-station sign.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/eastEdge.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Shots on port 5567: `fstation:1540,-300,1.5708` (compare `x-fstation.png`), `plots:1600,-370,0.4`, `edge:1700,-250,1.5708` (compare `x-edge.png`), `flats:850,60,1.5708` (compare `x-flats.png`), one at `--size 390x844`.

## Out of scope
The terrain paint (done by the terrain worker), `grounds.ts`, every other file.
