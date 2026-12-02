# FX14 result (R1 fix round): the east

Branch `fix/FX14` (rebased onto `upstream/gta-batch-3b` mid-epic). Plan: [roadmap.md](roadmap.md) (lead foundation,
epic A: 11 issues, epic B: 11 issues; Sonnet for taste, Haiku for mechanical). A usage limit cut off 12 workers half-way;
each was resumed from its own transcript after the rebase (at most 4 at a time). Shots: `review/shots/FX14/` (git-ignored,
local; dev server port 5514) and the workers' own under `%TEMP%\fx14-*`. Compare with the editors' `review/shots/G5/`.

## Shared pieces added

- `campus/questFlags.ts`: `questDone(id)`, `questStep(id)` read the quest save (no app.ts wiring); `?questdone=a,b`
  forces them for shots. Drives the Anthill's paid door and the Impound.
- `campus/quad.ts`, `campus/moundDressing.ts`, `campus/eastEdge.ts` (with `installEastEdge`), `campus/carPark.ts`
  (`CAMPUS_PARKED`, pushed into `world.parked` by one line in `world.ts`), `rutbottom/surface.ts`, `rutbottom/impound.ts`.
- `campus/types.ts`: `QUAD_SPOTS`, `FIELD_STATION`; the Dean's lodge role "residence and apologies" (G5#17).
- Prefab catalogs `gta-east-kit.ts` (12: gate arch and leaf, turnstile, window row, coal chute, bike shed, croquet set,
  rolling hoop, fallen bicycle) and `gta-east-field-kit.ts` (15: field-station hut, weather mast, rain gauge, soil-core
  rack, plot stake, wheel chocks, tie-down peg, tool cart, fuel bowser, tyre wall, marshal post, cow pat, mud clod, Dirt
  Bowl gate frame, ticket barrel); `gta-anthill-field.ts` gains `ant-door-open`, `ant-door-cut`, `ant-vent-hole`,
  `grit-heap`, `sugar-cube`; `presentation-cheque` in `gta-campus-props.ts`.
- Night light reuses FX11's `coast/nightLights.ts` (`nightGlowMat`, `lightPool`), stepped every frame by the coast.
- Terrain: a JS paint post-pass `eastGroundRules` in `terrainPaint.ts` (the Dust Flats seam, the Pinwheel crest); the
  Anthill summit stamps and a re-graded `trail/anthill-road` in `east-campus.level.json`. Kernel unchanged (no wasm
  rebuild). `layout.golden.json` regenerated on purpose (terrain, jumps, colliders, parked cars).

## Per finding

| ID | Status | What landed | Evidence |
|---|---|---|---|
| G5#1 hand-off (stepped tier) | fixed | Gauss stamp + flatten outer 42 -> 75: the summit eases into a rounded shoulder (worst 3 m drop 11.3 m -> 4.3 m); the road re-graded (max 11.8 deg, limit 16); m46 cameras and the `deans-leap-runup` stage camera raised. | `mound.test.ts`, `terrainPaint.test.ts`, m46 scene tests, `stages.test.ts`; `a-obsdoor` |
| G5#4 | fixed | Six ant paths spiralling to the doors plus the sugar-store trail, 17 vents with grit heaps, 173 ants, 16 dropped cubes, 160 tufts, 26 rocks (static cells, not solid); the doors set into `ant-door-cut`s. The path strips are subtle (colour untuned). | `moundDressing.test.ts`; worker shots `fx14-b6/ndoor`, `east` |
| G5#5 | fixed | Ragged sand/grass band (noise ~26 + 12 m, dirt step); marram tufts, barrel cacti thinning into hedges, tumbleweed; sign "ROOTWELL / IRRIGATED SINCE TUESDAY" (back "THE DUST FLATS / IRRIGATED NEVER") at (902, 35). | `terrainPaint.test.ts`, `eastEdge.test.ts`; `x-flats` |
| G5#6 (D17) | fixed | Field Station built: hut, weather mast, 4 rain gauges, soil-core rack, Figwort asleep in a deck chair, one sign, 12 labelled plots, 2 bee boxes with flowers, a transect, a bench. | `eastEdge.test.ts`; `x-fstation` |
| G5#7 | fixed | Planted diagonal avenues, two giant shade oaks, a reading lawn, croquet, a hoop game, a fallen bicycle; 11 named students in groups at `QUAD_SPOTS`; the mower keeps to a north strip. | `quad.test.ts`, `life.test.ts`; `c-quadw` |
| G5#8 | fixed | The grandstand's back in pale stone with pilasters, cornice, gateway with turnstile, "THE CLOD" fascia, four posters, two ticket hatches; the signpost plate gone. In north light it still reads darkish. | `buildings.test.ts`; `c-clod` |
| G5#9 | fixed | Railings round the whole site with side gates south, east and north; window rows, coal chutes, bike sheds, bins, crates and ivy on the backs; the Trencher's kitchen door. New back props have no colliders. | `grounds.test.ts`, `buildings.test.ts`; worker `fx14-b3/campusN` |
| G5#10 | fixed | Wrought-iron arch lettered ROOTWELL UNIVERSITY, carved stone plates, gate leaves open, setts inside the gate. | `grounds.test.ts`; `c-gate` |
| G5#11 + bench hand-off | fixed | Life-size bench rows either side of a central aisle on three low tiers rising to the door, lighter oak, a lit board; `uni-lecture` removed from the entry-view exemption. | `entryView.test.ts`; worker `fx14-A10/entry` |
| G5#12 (D23) | fixed | `bellPause`: every walker stops 2 s, faces the statue and bows; the paper planes hold. | `life.test.ts` |
| G5#13 | partly | Lamp heads and light pools on the ring, the drive and eight new diagonal lamps; lit windows on the dorm, library and every window row (one material); Plumbob's clock glows. In `n-quad` the clock and lamp heads read, but the pools and windows are faint: raise the pool peak and window brightness next round. | worker `fx14-b3/nplumbob`; `n-quad` |
| G5#14 | fixed | Dorm door proud of the plinth, own surround and step, opaque fanlight. | worker `fx14-A3/bedstraw` |
| G5#15 | fixed | Finger sign "SUGAR STORE (ANTS ONLY)" at the Trencher's south-east corner; a worn trail with ant groups out through the south gate toward the Anthill. | `story.test.ts`; worker `fx14-b4/sugar3`, `trail` |
| G5#16 | fixed | Five parked cars, the Dean's Deux-Pots in the painted DEAN bay. | `carPark.test.ts` |
| G5#17 | fixed | Lodge plate "RESIDENCE AND APOLOGIES"; a 2.4 x 1.1 m presentation cheque by the Dean's table. | worker `fx14-b4/cheque` |
| G5#18 | fixed | A low brass sundial on a pedestal; the plumb bob gold and ~4x. | worker `fx14-A4/bob3`, `close` |
| G5#19 | fixed | Verdigris hemisphere, open slit (glows at night), telescope out of it, pale drum, door canopy, name plate. | `a-obsdoor`; worker `fx14-b5/nobs` |
| G5#21 | fixed | After `sq-anthill-rent`: `ant-door-open` with amber glow and light pool, invoice and notices hidden, "PAID ●" board. | `observatory.test.ts`; worker `fx14-b5/ndoor-paid` |
| G5#22 | fixed | Sugar cube on the south door's step at night; Sextant's deck chair and rolled charts; lore's ramp height set to the build's 6 m (R-267). | `observatory.test.ts` |
| G5#23 | fixed | Every signpost + floating plate in field.ts, observatory.ts, windFarm.ts and the Clod replaced by `signBoard`s on the ground (backs printed); `heightAt` everywhere. | tests in `field`, `observatory`, `windFarm`, `buildings` |
| G5#24 | fixed | Yellow parking boxes, chocks and tie-downs at each spot, tool cart, fuel bowser ("AVGAS (PROBABLY)"), cones, oil stains, hangar clutter, a student pushing a plane's tail. | `field.test.ts`; `f-apron` |
| G5#25 | partly | Bigger edge-light heads with halos, glowing cab panes with a controller, a rotating beacon, a hangar lamp. In `n-field` the edge lights are still small dots and the halos barely show; cab, controller and beacon not confirmed in a shot. | `field.test.ts`; worker `fx14-b11/nfield` |
| G5#26 (must) | fixed | Four folded triangular sails, tint and white alternating, big brass pin cap. | prefab tests; `pinup-*` |
| G5#27 | fixed | White masts with red bands on pale stepped plinths; the crest and flanks grass (dirt where steep), no snow or gravel; a cable trench with red marker stakes between the masts; ~150 wind-bent tufts. | `terrainPaint.test.ts`, `windFarm.test.ts` |
| G5#28 | fixed | Lore sign texts on the hut, substation, HOA tags; "HOLD ON TO EVERYTHING" kept; Ragwort "she" in every prefab. | `windFarm.test.ts` |
| G5#29 (D22) | fixed | Plates kept, BIG RED on a red pinwheel, lore changed (R-266). | `windFarm.test.ts` |
| G5#30 | fixed | Clary's Hump rise 1.8 / up 6.5, Teasel's Table 1.9 / 7 (0.83 s and 0.88 s of air at full Knobbly speed; the editor's 2.5-3 m gave 1.1-1.2 s), whoops 0.5; tyre walls, white lip lines and named boards at each lip. | `rutbottomAir.test.ts`, `plan.test.ts`, `surface.test.ts` |
| G5#31 | fixed | Ruts, tyre lines, mud and puddles in the dips, 200 clods; bale rows broken by tyre walls, sponsor boards and marshal posts. No splash effect (no helper exists; skipped). | `surface.test.ts`, `plan.test.ts`; worker `fx14-b10` straight |
| G5#32 | fixed | A board at every named corner; cow pats at Cowpat Corner. | `plan.test.ts` |
| G5#33 | fixed | Six taped lowriders in the pits before m42 (the quest car's slot hides from its steal step), all gone after, a tape scarf on Clary's tower. | `surface.test.ts` |
| G5#34 | fixed | Timber gate frame with the name board, ticket barrel; the Carburettors' camp (caravans, trailer, tent, washing line, campfire). The POI already existed (`rutbottom/index.ts` blip). | `plan.test.ts`; `b-gate` |
| G5#35 | fixed | A plain `tin-pail` (scale 4.5) and a hose reel replace Pay 'n' Glaze's pink bucket; chalkboard "BIKE WASH / the bucket is the wash". | `plan.test.ts` |

Counts: 29 fixed, 2 partly (G5#13, G5#25), 0 carried over.

## Checks

- `npm run build -w games/gnome-theft-auto`: OK.
- `npm test -w games/gnome-theft-auto`: 555 files, 5757 tests pass (exit 0), after regenerating `layout.golden.json` and
  fixing the `deans-leap-runup` stage camera (blocked by the new shoulder).
- `npm test -w packages/prefabs`: 4380 pass. `npm run lore`: OK (rulings R-266..R-270 after the rebase; FX09 took
  R-251..254; two new entries `rootwell-field-station`, `rootwell-quad-students`).
- `npm run cutscene-report -w games/gnome-theft-auto`: 355 pass.
- `bash tools/smoke.sh http://localhost:5514/ gta-gnomlet`: SMOKE OK.
- `npm run zfight` (Bedstraw door, the gate): failed twice with a puppeteer protocol error on the loaded machine; skipped. New flat things use `flatLayer` (ruts, mud, lip lines, plots, trench, paths, pools, DEAN paint).
- Perf (GR9, `tools/gta-perf.mjs`): not run (the machine was saturated; the before/after would not be comparable). Density added: the quad (~40 trees, ~30 props), the mound flanks (~416 small props in static cells), 200 clods, ~150 ridge tufts; all batched. Re-measure the quad and the mound on a quiet machine before merge.
- Re-shoots (`shots/FX14/`): pinup-far, c-clod, c-gate, c-quadw, a-obsdoor, b-gate, f-apron, x-fstation, n-quad, n-field. pinup-close caught the loading screen.

## Decisions taken by the lead

- Jumps: lower rises than the editor asked, because the measured airtime is the stated target (0.6-1 s).
- A north side gate added to the railings (toward Rutbottom), beyond the two the editor asked for.
- Ivy as leaf decals (the `euro-ivy-wall` prefab is a freestanding wall). Bins, chutes and sheds on the backs are not solid.
- Hand-offs: the s42 stage's impound marks (1013..1029, -680..-690) do not match where the Impound now stands (x 1010..1032,
  z -616..-600, round the quest car's spawn); the stage file is FX23's. The real quest lowrider is not taped (quest file).

## Carried over / not seen

- G5#13, G5#25: night brightness (lamp pools, windows, runway halos) needs a stronger pass; the cab, controller and beacon are not confirmed in a shot.
- No splash effect in Mudguard Dip (no particle helper; GR9).
