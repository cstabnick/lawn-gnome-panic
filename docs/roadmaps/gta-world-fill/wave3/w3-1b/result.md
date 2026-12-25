# W3-1b result: routes and fixtures re-fitted to the smoothed ground

Terrain (noise, kernel, blur) is untouched by this task; only routes, data and fixtures moved.

## The two test-fitted terrain changes

- Observatory mound seed (`landscape.json`, 1240 changed to 23 in W3-1): reverted to 1240. It existed only to pass the Anthill road grade test. Roughness probe after the revert: 0.1785 (was 0.1784), creases 4538 (4523), slope p99 22.16 (22.18): smoothing is not worse. The Anthill road was then re-fitted instead (below).
- Octave rotation (0.28 / 0.96 in `fbm`, mirrored in the Wasm kernel): kept. Its purpose is independent of any test: Perlin noise is 0 on every lattice point, so nested octaves must sit on rotated, offset lattices or they line up. Only the exact angle is arbitrary, and changing it would re-roll the whole world and need a kernel rebuild with no gain; with the seed reverted and routes re-fitted, no test depends on it.

## The 13 tests (plus one that appeared when the seed was reverted)

| Test | Cause | Fix | Kind |
|---|---|---|---|
| hatbrim: Brim Gap Road radius and grade | hairpins fitted to the old Bobble dome (grade 0.199 vs 0.10, 16.6 m out of the ground) | `mountainRoutes/defs/brimGapRoad.ts` control points and lifts re-fitted, 6 hairpins (was 5), grade 0.095 | real requirement |
| hatbrim: Brim Gap Road leg spacing, cut and fill | same | same (legs 24.9 m, cut/fill 6.6 m) | real requirement |
| hatbrim: Hatband grade, radius, cut and fill | road moved, the road's cut overwrote the band start (7 m step, 0.41 grade) | `defs/hatband.ts` points and lifts re-fitted, grade 0.150; gates and passing place moved | real requirement |
| hatbrim: dirt bike rides the Hatband out and back (2) | same Hatband | same | real requirement |
| hatbrim: Brim Walk grade 1.25 and radius | blurred summit hump | passes with the 3 m cut/fill test fix | real requirement (no route change needed beyond below) |
| hatbrim: Brim Walk cut/fill on the Bobble dome | reference was raw land (125 m summit); the terrain blurs it to 121 m | test now compares against the land as the terrain builds it (`landAt`, same 4-pass blur); limits 3 m and 0.3 m unchanged; one control point (677,-1699) to (681,-1705) in `defs/brimWalk.ts` | old shape (reference ground) plus a small route move |
| spine: Keyhole arch meets the gorge rim (1.5014 vs 1.5) | rim is a smoothed-terrain height | `ARCH_SCALE` 2.1 to 2.22 in `spinePlan.ts`; tolerance and 8.5 m clearance unchanged | old shape (a pinned fit) |
| mound: Anthill road at most 16 degrees (19.1) | smoothed mound ground | `trail/anthill-road` points re-routed in `data/levels/east-campus.level.json`: wider eastern sweep, longer summit hairpin approach; steepest 2 m grade 0.356 to 0.271, length 785 m | real requirement |
| landforms: east-campus trails drivable (0.3556 vs 0.3) | same road (the summit hairpin) | same | real requirement |
| boardwalk: every deck above the ground (-2.55 vs -3.05) | smoothed sand under the Long Spoon spur rose to about -2.39 | `coast/config.ts` `deckY` -3.0 to -2.25 (pier and ship); m44, m45 cutscene constants and an s44 comment follow | real requirement |
| flora: no box on a mowable plant | a collider-less round-bush at (933,924) had a yard fence laid across it | `biomes.ts` returns `softPlants`, `world.ts` passes them to `settlements.ts`, which skips a fence segment over one; default plan unchanged | real requirement |
| settlements: pinned placement count 634 | count moves with the ground | pin updated 634 to 632 (confirmed by running with only the guard fix) | old shape |
| (timing) builds the height grid in reasonable time | flaked at 6.8-8.2 s only under full parallel load | none; passes alone | not a terrain issue |

Totals: 11 real requirements kept (route, road or placement moved), 3 old shapes (Keyhole arch pin, settlement count, Brim Walk reference ground).

## Scope note

The brief listed `src/campus/mound.ts`; it does not exist (the road is data in `east-campus.level.json`). The coast and flora fixes needed small source edits outside the listed files (`coast/config.ts`, the m44/m45 cutscene constants, `biomes.ts`, `world.ts`, `settlements.ts`); they are the minimum for the real requirement.

## Golden and what remains

`layout.golden.json` regenerated (`UPDATE_GOLDEN=1`), it passes. Build and `tsc --noEmit` pass.

Full suite: 6497 passed, 9 failed, all outside the 13 and outside the files this task may change. They are ground-height fallout of the smoothing, not checked against the pre-smoothing base (no clean base checkout was run):
- `paintRules/coast.test.ts`: first sand cell varies 24 m, needs 25 (x -900..-500).
- `raceTrack/capwoodRun.test.ts`: ford depth fraction 0.0357 vs 0.05.
- `quests/stages.test.ts`: `m43-tube-hut-dusk` (view blocked at 147.5,-4.4,1173.5), `m64a-bobble-summit` (blocked at 699,112,-1684).
- `cutscene/scenes/scenes.test.ts`: dew-run-intro (tanker hidden by terrain at 5,0.6,226), m37-snowdrop-slope-mid, m43-saltbucket-boardwalk-outro (target hidden at 147,-4.1,1172), diggs-medal-intro, all-hats-p2-gap (target hidden at 699,112,-1684, the Bobble summit).
They need camera and target heights re-fitted in their scenes and quest stages, a follow-up W3-1c.
