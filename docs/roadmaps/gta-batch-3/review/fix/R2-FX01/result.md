# R2-FX01 result: ground paint soft edges

Branch `fix/R2-FX01`. Shots are git-ignored, under `review/shots/R2-FX01/` (`before/`, `N/`, `E/`, `C/`, `W/`, `final/`).

## How

- **Foundation:** the lead wrote this.
  - Every terrain chunk is now one mesh on one shared material (`textures.ts` `groundBlendMaterial`). It replaces one mesh and material per ground kind.
  - The shader reads the paint grid as an RGBA8 texture: base kind, overlay kind and overlay weight.
  - It reads the ground textures as one sRGB array texture.
  - It looks the grid up at a position warped by noise (±1.6 m at 7 m, plus ±0.5 m at 1.9 m), then blends the four nearest cells with clumpy per-kind noise. A weighted overlay is mixed on top.
- **Paint rules:** JS paint rules live in `src/paintRules/` and run after the kernel. They are `east` (moved from `terrainPaint.ts`), `north`, `coast` and `west`, and may repaint cells and lay an overlay.
  - `GROUND_BLEND` and `OVERLAY_SOLID` are exported, and the north rule exports its frost weight (`frostWeight`, `FROST_NOISE`).
  - The driving surface and the minimap take the overlay where its weight is at least 128.
- **Kernel:** it is unchanged, because the rules run after it. The raw-grid parity test still holds and no Wasm rebuild was needed.
- **Docs:** `docs/rendering.md` has the paragraph on the blend. `AGENT_INDEX.md` has the new row.

## Findings

| ID | Status | Evidence |
|---|---|---|
| G4 N2 + G5#3 + G6#11 rest (must): 2 m staircases | fixed | The shader blend applies to every region. Shots: `final/mitten`, `f1/pinfar`, `N/hairpin`, `C/a10-beachW`, `W/westfields`. No cell steps are visible at gnome height. `terrainPaint.test.ts` passes. |
| G4 N2 frost band (must): binary per cell | fixed | The band is now a meadow base with a snow overlay weighted by `frostWeight` (a smoothstep of the band strength minus patch noise at 11 m and 4 m). `paintRules/north.test.ts` checks for weights strictly between 40 and 215. The "mostly white" and kernel parity tests in `northHighlands.test.ts` pass. Shots: `final/mitten`, `N/mitten2`. |
| G4 N2 tarn shore (should) | fixed (paint) | A soft shingle band (gravel overlay 4-8 m, west to south-west) feathers into the snow. No rectangular ledge was found once the blend was in, so it was the hard paint cells; `water.ts` and the lay-by pad are unchanged. Shot: `N/tarnshore`, `N/tarnsw`. |
| G4#27 Brim Gap fill snow edge (should) | fixed | Steep gravel outside the rock sites gets a snow overlay that falls off with slope plus fbm at 8 m, so the snow line wavers. `fade` is not widened. Shot: `N/hairpin`. |
| G4#22 Capwood Run edge band (could) | fixed (code), not re-shot | `trackMesh.ts`: the dirt-track run-off fades over its outer half with a ragged edge (RGBA vertex alpha, `depthWrite` off). This also applies to Rutbottom. The `climb` shot was killed by the memory reaper. |
| G4#4 settling snow (could) | fixed (code), not seen | `terrainMesh.ts` reads `getWeather()`. While it snows, snow overlays thicken by up to +0.35 over 90 s and melt back over 240 s (`SNOW_SETTLE`). It was not checked in a browser. |
| G5 N1 + D68 Pinwheel crest (should) | fixed | `paintRules/east.ts` gives scoured snow: weight about 0.64 with lee and patch noise, feathered over 8-12 m into full snow. Bare dirt sits within 3 m of the plinths and 1.5 m of the cable trench, and there is no gravel. 180 tufts follow the crest. Lore line added, ruling R-281. Shots: `E/pinfar`, `E/pinwheel`, `E/crest2`, `E/pinfar-phone`. The lee drifts (could) were skipped because they would cover the trench, which runs north of each plinth. |
| G3 N2 coast strand (should) | fixed | `paintRules/coast.ts`: the sand line wanders (20-40 m wider), with a sandy-grass band of 12±5 m and grass islands; the town's |x| 460 sides are feathered too. There are 31 new dune stamps and marram along 340 < |x| < 1000 at about a third of the town's density. `coast.test.ts` passes. Shots: `C/a10-beachW`, `C/a11-headlandE`, `C/strandW`, `C/strandE`, `C/strandPhone`. |
| G6#22 west fields (should, paint) | fixed | West of x -1000 (feathered over 40 m), outside the sites, golf course and hamlet, the ground is meadow with straw tussock patches (0.3-0.72) and five worn dirt paths. The "stripes" in the west had no source; the mown look was plain lawn. Shot: `W/westfields`. |
| G6#23 croft (should, paint) | fixed | Inside the fence is meadow with straw at 0.6-0.9, with soil under the beds and a ragged fringe at the fence. The stripes were the region's `farm` texture. Shot: `W/croft2`. |
| G6#8 Wader's Rest (should, paint) | fixed | A moss reed bed with mud patches surrounds the camp. The spit is gravel with damp mud patches and a dry 12 m ring round the circle. The flat beige fan mesh in `societies/flock/build.ts` is removed, and its outline is now `societies/flock/spit.ts`. Shots: `W/waders`, `W/waderscircle`. |

Counts: 9 fixed, 2 fixed in code but not seen in a browser (G4#22, G4#4), 0 carried over.

## Checks

- **Passed:**
  - `npm run build -w games/gnome-theft-auto`.
  - `npm test` (vitest, 3 workers): 586 files pass. `layout.golden.test.ts` failed on the new coast dune heights; the golden was regenerated (`UPDATE_GOLDEN=1`) and now passes. The run hit the 590 s shell timeout after its summary.
  - `npm run lore`.
- **Not run:** smoke, `zfight`, `gta-perf` (GR9) and the combined final re-shoot. The dev server, the full test run and the re-shoot were stopped by the session's low-memory reaper, which says not to restart them unasked.
  - Several worker shots showed the game's "page stopped while Building the Yard (out of memory)" banner from an earlier load. This was while four workers were shooting at once.
  - These checks need a quiet machine: smoke, zfight at Mittenholt, the tarn, the Anthill, the crest, the strand and the croft, and perf at 390x844 `--cpu 4` at Beetle Market (-1733, 128), Capwood core (250, -1180) and the spawn.
  - For a before/after perf comparison, swap in the pre-epic `terrainMesh.ts` from `d2639007`, which still works with the current paint module.
- **Perf, expected:** the blended shader does one array-texture sample per pixel inside a kind and up to four plus an overlay at borders. Draw calls for the ground drop from one per kind per chunk to one per chunk.

## For CX1

No collision defects were found. No colliders were changed. The new dunes raise the ground by up to about 1.3 m under a few coast placements (the golden diff); they are placed by `heightAt`, so they follow it.
