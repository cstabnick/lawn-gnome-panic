# G4 The north: editorial review, round 2

Editor: R2-B. Branch `review/R2-B` = `upstream/gta-batch-3b` (after FX01, FX03, FX06, FX12, FX13, FX19 and the hotfixes).
Checked against `review/G4-north.md`, the G4 rows of `fix-plan.md`, `fix/FX12/result.md`, `fix/FX13/result.md` and the
G4 rows of FX01/FX03/FX06/FX19. Dev server on :5532; screenshots under `review/shots/R2-B/g4/` (git-ignored; desktop
960x600, two at 390x844, two at `?time=night`). Collision was not reviewed (CX1 owns it). Not done: a real phone, a
timed Wool Run by hand, `npm run zfight` (the machine was loaded; FX12 and FX13 also could not run it here).

## Verdict

The north is now the place its name promises. Snowcap Rise is white from the band road up, Pail Pond reads as a giant
pail, the bears look like they are napping, and Capwood is a forest you walk into, not a lawn with toadstools. The
Keyhole is rock, the tarn is round, and the Great Ring glows softly at night. What is left is ground finish. The paint
is still drawn in hard 2 m cells, so every new edge (Mittenholt's green, the tarn shore, the frost band) is a staircase.
The Brim Gap fills still have a saw-tooth snow edge, and the Gill Ford still does not read as water. One new defect was
added: Capwood's spores and Hedgeworth's sprinklers use the same untextured square points that D58 removed from the
weather.

## Round-1 findings

| ID | Status | Evidence |
|---|---|---|
| G4#1 Rise is green | resolved | `pondroad.png`, `slopetop.png`, `tarn.png`: white from the band road up; `landforms/northHighlands.test.ts` (≥ 70 % white, kernel parity) |
| G4#2 how white (D12) | resolved | Capwood is a green thawed hollow (`capcore.png`, `ring.png`), Mittenholt's green is kept clear (`mitten.png`); R-250 |
| G4#3 snow particles as squares | resolved for snow | `weather/render.ts:113-119` round, alpha-tested, size-capped flakes. The same defect is back in two non-weather point clouds: see N1 |
| G4#4 snow never settles | open (could, carried) | No change in `weather/` or the ground material since FX12/FX13; both carried it. Low priority now that the Rise is white |
| G4#5 minimap green | resolved | Minimap white with a blue pond in `napbear.png`, `pondroad.png`; blue ellipse at the tarn (`tarnnear.png`) |
| G4#6 lodge sinks | resolved | `lodge.png`: lodge and porch on a level pad |
| G4#7 empty slope, ruler edge | resolved | `slopetop.png`: piste poles, snow fence, tow line, huts; no straight snow/grass edge |
| G4#8 Wool Run 18 s (D26) | resolved | `winter/runtime.test.ts` autopilot 38.6 s (35-45 asserted); the old course is the Nursery |
| G4#9 no run-out | resolved | snowplough brake in `runtime.ts`, bale and fence corral (`runtime.test.ts` stops by z -1030) |
| G4#10 plain shed, dark at night | resolved | `lodge.png`, `lodgenight.png`: windows all round, warm panes and a porch light at night. The sock: see N4 |
| G4#11 desktop key card on sleds (phone) | resolved | FX03: `.gta-vhint` hides in activity mode; `node tools/gta-touch-check.mjs` at `?winter=wool-run`, 390x844 and 844x390: buttons Exit/Hop, overlaps none (`shots/R2-B/touch/skiP.png`, `skiL.png`); no key card. The run pill: see N6 |
| G4#12 empty pond, pail does not read | resolved | `pondroad.png`: ribbed zinc rim, handle arching over, shanties clustered, flags |
| G4#13 dead-looking bear (D24) | resolved | `napbear.png`: curled on its side on a striped towel, "Zzz" over it |
| G4#14 Bear Deck | resolved | `deck.png`: plank deck with rail and steps, five bears in chairs, two parasols, sign set off to the side |
| G4#15 invisible mug | resolved | `snowcap.test.ts` (mug ×2.4); the mug bear at the lodge reads in `lodge.png` at 30 m only as a bear on a bench (fine) |
| G4#16 pines on the Capwood Run (blocker) | resolved | `scenery.test.ts` "stands no tree ... on a race road"; `climb.png`, `gillford.png`: road clear |
| G4#17 trombone climb (D13) | resolved | `capwoodRun.test.ts` (one hairpin, no straight > 120 m, cut ≤ 3 m); `climb.png`: one flowing dirt road over the snowfield, no scars |
| G4#18 lawn, not forest (D13) | resolved | `capcore.png`, `phonecap.png`: stems in clumps, giants overhead, logs and ferns, dark floor |
| G4#19 night glow balls | resolved | `ringnight.png`: faint glow under the caps, the Ring brightest; no opaque shells |
| G4#20 Great Ring blob | resolved | `ring.png`: lusher annulus with a ring of small pale toadstools round a light clearing |
| G4#21 Gill Ford rectangle | partly | `gillford.png`: from 25 m up the road the ford is a grey-green band across the dirt, read as a wet patch, not running water. FX13 said the same. See N3 |
| G4#22 road-edge seam | partly (carried) | `climb.png`: the dark edge band along the Capwood Run is still there; `raceTrack/trackMesh.ts` unchanged since #372 |
| G4#23 paddock clutter | resolved | `paddock.png`: bale walls along the grid, tyre piles |
| G4#24 caps "grey on top" | resolved | `capwood.md`:20 "Red on top, pink beneath"; R-264 lists red, orange, rust and brown |
| G4#25 Keyhole footbridge | resolved | `keyhole.png`: a dark stacked-rock arch spanning the gorge top |
| G4#26 High Tarn rectangle | resolved | `tarnnear.png`, minimap: round lake, shingle and boulders. Shore edge: see N2 |
| G4#27 Brim Gap raw walls | partly | `hairpin.png` (640, -1460 looking at the lift-4 fill at 620, -1502): the fill is dressed with boulders and a dry-stone wall, but its snow edge is a saw-tooth of triangles all along the batter. FX13 carried the snow-line wobble. See N2 |
| G4#28 bulldozed walk and summit | resolved | `hatbrim.geometry.test.ts`, round summit pad r 2.2, `beacon-stance` (FX13). Not re-shot |
| G4#29 lookout car park | resolved (code) | `hatbrimPads.ts:10` gravel, no lines; rail and telescope in `brimGapPlan.ts`. Both of my shots at the pad spawned inside the café or the cut face (`cafe.png`, `cafe2.png`), so no clean view |
| G4#30 two photographers | resolved | `forestPlan.ts` the Glow Jar; `forest.test.ts` (no tripod) |
| G4#31 gags too dense | resolved | grep: "two hats" once on a road sign (`brimGapPlan.ts:85`); "41" only on the sheep, the tarn tally and Velma's buns; mittens 9; camper "WENT FOR HELP. HELP WENT TOO." |
| G4#32 lore shops | resolved | `snowcap-rise.md` names the Top Hat; R-250 (5) |
| G4#33 "the"/"The" | resolved | `labelCase()` in `mapIcons.ts`; `hud.fx19.test.ts` |

Round 1: **29 resolved, 3 partly, 1 open, 0 regressed** (33 findings).

## New findings

### N1. Capwood's spores (and Hedgeworth's sprinklers) are hard square points again
- **What:** At night in Capwood, pale yellow squares 6-10 px wide hang in the air round the Great Ring, one of them
  over the top-left card (`ringnight.png`). They are the spore motes: a `THREE.PointsMaterial` with no map, so each
  point draws as a square. D58 fixed exactly this for snow and the blustery motes, but in `weather/render.ts` only.
  Hedgeworth's sprinkler spray has the same material (G6 N3 points here).
- **Where:** `capwood/forest.ts:293` (`sporeMat`); `golf/life.ts:314` (sprinkler spray). Grep: these are the only two
  untextured `PointsMaterial`s left in the world (the third is the getaway minigame).
- **Why:** Capwood at night is the region's most magical image after FX13, and square spores make it look broken. It
  is the same defect the editors raised in four groups.
- **Fix:** reuse the soft round flake texture and the size cap/near fade from `weather/render.ts` (export a
  `softPointsMaterial(color, size)` helper there) for both clouds. Additive spores can keep their blending.
- **Severity:** polish · **Type:** craft

### N2. Paint edges are still 2 m staircases in the north (frost band, tarn shore, Brim Gap fills)
- **What:** The new snow paint has hard cell edges wherever two kinds meet:
  - Mittenholt's green is a lime patch with stepped, Minecraft-like borders against the snow (`mitten.png`).
  - The tarn's shore is a raised rectangular snow ledge with a right-angle corner, then a square shingle cell
    (`tarnnear.png`).
  - The Brim Gap fill's snow edge is a row of saw-tooth triangles (`hairpin.png`).
  - The Capwood floor and the Fells' stepped rock show the same steps from the run (`gillford.png`, mountain
    behind).
  FX06's feather pass (`terrainPaint.ts:171`) wobbles borders by one cell, but it does not soften them, and
  `frostIsSnow` (`landforms/northHighlands.ts:31`) is a binary per-cell choice, so the "patchy frost" band is pixel art.
- **Why:** D12 asked for "an fbm-noised edge and a frost transition band". From gnome height the steps are the first
  thing you see at the hamlet and the tarn. It is the same defect as G5#3 (east) and G6#11 (trails), which only the
  trails solved (they got a ribbon).
- **Fix:** blend in the ground shader, not in the grid: sample the paint kind of the four nearest cells and mix their
  colours by the fractional position (or an alpha splat per kind), with a little noise in the weights. Then make the
  frost band a snow *weight* (0..1) rather than a yes/no per cell. This fixes every region at once; the owner is
  whoever owns `terrainMesh`/`textures` (GR8: one fix, shared code).
- **Severity:** polish · **Type:** craft

### N3. The Gill Ford still reads as a dirty patch on the road
- **What:** Coming down the run to the Gill Ford (`gillford.png`, 25 m before it), the ford is a flat grey-green band
  across the road with darker edges. No glint, no foam that reads at this distance, no visible flow. FX13 marked it
  partly for the same reason.
- **Where:** `capwood/run.ts` (ford sheet material and foam).
- **Why:** the ford is the run's one water feature and the point where the lore says you get wet. On the run you see it
  at speed, from exactly this distance.
- **Fix:** a lighter, more saturated water colour with a fresnel-like rim, a strip of white broken foam along the
  upstream edge, and a spray puff when a vehicle crosses (the bike already slows there). Two or three stones breaking
  the surface on the downstream side.
- **Severity:** polish · **Type:** craft

### N4. The lodge's sock reads as a candy-cane chimney
- **What:** From the slope (`lodge.png`, about 35 m) the red-and-white sock on the ridge is a striped pipe bent over
  at the top, beside a real chimney with smoke. The foot and toe don't read at that distance. FX12 flagged the same.
- **Where:** `woolly-sock-lodge` prefab (sock parts).
- **Why:** the sock is the lodge's whole joke ("Woolly Sock"); if it reads as a candy cane it is a Christmas prop.
- **Fix:** make the foot longer and fatter than the leg (a sock's foot is about 60 % of its length), give it a
  contrasting heel and toe colour (grey or blue), and hang it from a short line or peg so it droops like a sock drying,
  not standing up like a pipe.
- **Severity:** nit · **Type:** craft

### N5. The lodge's lit windows are flat yellow panels at noon
- **What:** In daylight the lodge's windows are saturated, unlit yellow rectangles (`lodge.png`). The `litWindow`
  panes are drawn at full colour in the day as well as at night.
- **Where:** `winter/slopeLife.ts` (`litWindow` panes over the prefab's windows).
- **Fix:** keep the pane dark glass in the day (as the prefab's own windows are), and fade the warm emissive in at
  dusk only.
- **Severity:** nit · **Type:** craft

### N6. Phone: the run's speed and gate line runs under the minimap
- **What:** On a Wool Run at 390x844 (`shots/R2-B/touch/skiP.png`) the run pill reads "82 km/h | 0:10.2 gates 8/1",
  and the gate total and the best time are cut off under the minimap. The touch check reports no overlaps because it
  only compares buttons. The buttons themselves (Exit, Hop) are clear in portrait and landscape.
- **Where:** `winter/runtime.ts:604-618` (`hud.setLine(parts.join(' | '))`); the winter HUD pill's position.
- **Why:** the gates and the time are the point of the run; on a phone the player can't see how many gates are left.
- **Fix:** on a narrow screen, wrap the line into two short rows ("82 km/h" / "0:10.2 · 8/11 · best 0:36.4") or place
  the pill in the activity slot under the top row, as FX03 did for golf.
- **Severity:** polish · **Type:** craft

## Counts

- Round 1: 29 resolved, 3 partly (#21, #22, #27), 1 open (#4, could), 0 regressed. #29 is resolved on code only.
- New: **0 blockers, 4 polish (N1, N2, N3, N6), 2 nits (N4, N5)**. All craft.
- Spirit questions for the decider: none.
- Shared owners: N1 and N2 are GR8 shared fixes (weather/points helper; terrain material).
