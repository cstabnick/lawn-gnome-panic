# FX08 result: Turfton homes, flat 3B, the Bodega, the Underspan and street life

Branch `fix/FX08`. Roadmap and issues: `roadmap.md`, `_env.md`, `I1.md` .. `I6.md` (6 issues, all Sonnet, at most 4 at
once; I3 after I2). Shots are local only, in `docs/roadmaps/gta-batch-3/review/shots/FX08/` (git-ignored; the lead's
re-shoots at the top level, each worker's iterations in `I1/` .. `I6/`).

Foundation (lead): one empty prefab catalog per issue registered in `catalog/index.ts`; `tools/gta-shots.mjs --storage
<file.json>` writes localStorage before the game loads (a save that owns flat 3B, a #21 choice) so locked interiors can
be shot. Note: `gta-shots` ignores the yaw inside an interior (I1 used a scratch script for its interior angles).

| Finding | Status | Evidence |
|---|---|---|
| G1#6 (should, D8) homes read as a European city | fixed (homes, option a) | New prefabs `pot-rim-cornice`, `drainage-hole-window` (`gta-turfton-homes.ts`), `saucer-rim-roof-edge`, `watering-can-water-tank` (`gta-saucer-court-kit.ts`). Kerb Row: terracotta / deep-glaze green / glaze blue with a pot-rim cornice and a drainage-hole window each; the Mayor's villa terracotta-red with a gold rim; 404 cream glaze. Saucer Court: terracotta and cream-glaze wings, saucer rim on every wing roof, a watering-can tank on the north wing, five drainage-hole windows, planters on the courtyard faces. Shots `kerbrow.png` (compare G1/`kerbrow.png`), I2/`patio.png`, `saucer-stair.png`, I3/`saucer-street.png`, I3/`saucer-night.png`. Downtown towers and the Double Pot unchanged (D8 / FX07). The Saucer Court ground floor still shows the euro block's wide glazing (softened by planters, not replaced). |
| G1#15 (should) Gutter Bowls blank wall | fixed | South wall (x -46..-18): coloured backdrops with a big acorn on a sun, the GB tag, a crown and "THE GUTTER BOWLS / est. the day it rained"; a walkable 8-step stair (`gutter-wall-stair`) with handrails at x -32; "NO SKATING ON THE WALL (SKATE IN THE WALL)"; two benches with three seated spectators and a board. Shot I5/`skate.png` (compare G1/`skate.png`), I5/`skate-night.png`, I5/`skate-m.png`. Climb not tried in play (colliders step 0.25 m < the 0.35 m step limit). |
| G1#18 (should, D6) W09 hammock floats on the façade | fixed | `fennel-hammock` now hangs between the posts of the west courtyard washing line (21, 88); no balcony. Shot I1/`w09-saucer-close.png`. The hammock's own pillow and bowl ride up with it. |
| G1#19 (should, D6) flat 3B ignores Pip | fixed | With W09 (or `?worldchange=W09`): `camp-bedroll` by the door, Pip's toolbox, two `cocoa-mug`s, a bell, the note "I PAY IN FIXING THINGS — P."; fixed dressing outside the decorate layout. No later row moves Pip out (he cooks in flat 3B in #68), so it stays; comment in `flat3b.ts`. Shot I1/`i-flat-w09-key.png`, I1/`i-flat-w09-close.png`. |
| G10#6 / D5 key (must, split from FX05) | fixed | `keyHangs()`: `m21-penthouse-viewing` done and `choiceOf(...) === 'A'` (or `?key=1`): `glaze-key-hook-board` + `penthouse-key` by the door, plate "PENTHOUSE KEY (BEIGE). DO NOT USE." Shot I1/`i-flat-w09-key.png` (save `I1/save-key.json`). |
| G1#20 (should) Bodega is a living room | fixed | New `shop-shelf-stocked` x2 replace the bookshelves (price tags "3 ACORNS", "ASK JOHN"), `acorn-cola-cooler` carrying the LUKEWARM AS ADVERTISED sticker (south-wall sign removed), `lottery-card-stand` on the counter, `newspaper-rack` with "THE TATTLER / SHOP STILL OPEN, JOHN DENIES IT". Sales floor: the pencil became `levelright-long-level` (2 m) + "CALIBRATED TO THORNE" (one line in `interiors/showcase/doublePot.ts`, not an owned file). Shot I4/`i-bodega.png`; the dpot level is not clearly in I4/`i-dpot.png` (interior camera angle fixed). |
| G1#22 (should) Underspan raw site on sand | fixed | Packed-earth ground over the site (`LAYER.area`) with oil stains and sawdust (`LAYER.decal`); ~45 batched warm `festoon-bulb`s on 8 sagging cables; 3 `pulley-line`s with buckets; two `umbrella-glider`s on ropes; `hand-dumbwaiter` at the Roost's north edge (lead moved it and the new workbench off the Dewdrop run and the m10 camera: stages/scenes/questSim tests); `altitude-record-board`; `bench-tools` on every table. Hung from the Roost, tower tops and shed: the Span deck itself lies outside the site rectangle (x ≥ 605.5). Shots `underspan-in.png`, `underspan-road.png`, `n-underspan.png`, I6/`under.png`, I6/`night-in.png`. |
| G1#27 (could) ground-floor glazing flat cyan at night | fixed | `towers/facadeAtlas.ts`: shop windows split into three panes by dark mullions, about half lit warm `#ffd9a0` (some dimmed); lobby glass four bays, two lit warm (one dimmer), two faint; darker mullions. One atlas tile, so the pattern repeats per tile, not per block. Shot `n-tunnel.png` (compare G1/`n-tunnel.png`). |
| G1#28 (could) flat 3B dressing oversized | fixed | Seven small fanned letters plus one opened note; moving crates about 0.6 m. Shot I1/`i-flat-empty.png`, I1/`i-flat-w09-key.png`. |
| G1#30 (should, D8) quiet streets | fixed | Kerb Row at S = 1.3 (frame moved to z 138.6 so the stoop line and door spot stay); a crouched kerb painter with paint pot, `kerb-paintbrush` and a fresh white stripe (decal) that stops at his brush. Patio Heights: a press photographer across from the villa gate (tripod, stool, flask, "PRESS / DAY 41 OF THE RIBBON"); a beige HOA inspector crouched at Reginald's square with calipers ("LAWN: 0.25 IN. OVER (MEASURED TWICE)"). Shots `kerbrow.png`, I2/`painter.png`, I2/`photog.png`, I2/`hoa.png`, I2/`patio.png`. |
| G8#25 (could) bin round starts in "Mossy Wood" | fixed (cheaper option) | The depot is on the Mossy Wood edge in the lore; the job place text now says so: "Turfton Bin Depot (Mossy Wood edge, by the Compost Heap)" (`jobs/workDefs.ts`, one line, like the fire station's "(Mossy Wood edge)"). No new district (the banner is the biome toast in `app.ts`, not `districts.ts`). |

Lore: ruling R-263 (FX08; orchestrator renumbers), lines in `saucer-court.md`, `kerb-row.md`, `patio-heights.md`,
`bodega-and-sons.md`, `the-gutter-bowls.md`, `the-underspan.md`. D8's "pots in Continental hats" was already R-261 (FX07).

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: first full run 7 failures in 4 files, all from the Underspan's new colliders
  (dumbwaiter at (570.5, -30.8) and a workbench at (566.5, -12) blocked the Dewdrop run in `m56-underspan-night`,
  `sq-dewdrop-3` gate0, and the m10 / m33 / m56 scene paths) plus the golden layout. Moved both to the Roost's north
  edge; those files re-run alone: pass. `layout.golden.json` regenerated (deliberate: homes, Saucer Court, skate
  wall, Underspan). Final full run: 564 files pass, 5840 tests.
- `npm test -w packages/prefabs`: pass. `npm run lore`: pass. `bash tools/smoke.sh http://localhost:5508/ gta-gnomlet`:
  SMOKE OK.
- zfight: not completed. The whole-world scans that ran (`tools/zfight.mjs ... --wait 40000`) list 51-78 pairs, every
  one shown in the tail in other places (boardwalk, fringe billboards, terrain/flora, the Thorne revolving door); the
  orchestrator stopped the run before the full list could be filtered for FX08 pieces. I5's own run at the Gutter
  Bowls found no pair in its pieces. Re-check on a quiet machine: `npm run zfight -- "<url>?offline&no-intro&at=<spot>"`
  at `-90,118,0` (Kerb Row), `91,-125,3.1416` (Patio Heights), `30,92,3.1416` (Saucer Court), `570,-15,1.5708`
  (Underspan), `-32,114,3.1416` (Gutter Bowls wall). New flat pieces use `flatLayer` (kerb stripe, packed earth,
  stains, mural decals); cornices, rims and windows stand 0.02-0.05 m proud.
- Perf (GR9): not measured (the loaded machine could not fit base and branch `gta-perf` routes). Density added is
  small: ~45 bulbs batched as static prefab cells, a few props per home, two benches and three figures at the skate
  wall. Measure with `node tools/gta-perf.mjs --cpu 4` at the Underspan and Kerb Row before merge.

## Not done / notes

- No finding carried over. Partly-seen: the Double Pot sales-floor level (not clearly in the fixed interior angle),
  the Saucer Court rim (roofs are above the ground camera), phone-size shots of the interiors with W09 and the key.
- The Saucer Court and Kerb Row keep the Continental shapes (D8 option a); the ground-floor glass of the euro
  apartment block still reads as shopfronts from the courtyard.
