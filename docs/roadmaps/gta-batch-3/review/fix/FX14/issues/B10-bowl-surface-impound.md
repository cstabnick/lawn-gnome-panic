Epic: FX14 B (the east, placement; after epic A) · Issue B10: the Dirt Bowl's surface (ruts, mud, clods, lip lines) and the Impound (G5#31, G5#30 lip line, G5#33)
Depends on: epic A (prefab `mud-clod` in `gta-east-field-kit.ts`; the retuned jumps) · Agent: Sonnet · Dev port 5570

(The Environment section the lead gave you applies.)

## Goal
- G5#31: "The track surface is a smooth brown ribbon: one flat brown with no ruts, tyre lines, puddles, darker wet patches in the dips or loose clods (`bike-5`, `bike-7`)." Lore: "rough on purpose", "mud in the hat". Fix: "rut decals along the racing line, darker mud in Mudguard Dip with a splash effect, scattered clods."
- G5#30 (line): "a painted white lip line" across the road at each jump's lip.
- G5#33: "The Impound has no tape and no taped rides. Lore (rutbottom-impound.md) and m42 banter ('Taped up like a parcel') describe six Carburettor rides taped in the pits with beige HOA tape reading 'IMPOUNDED. DO NOT TOUCH. THIS MEANS YOU.' The world has none of it. m42's objective spawns one plain lowrider." Fix: "while m42 is open, place six lowriders in the pits wrapped in beige tape bands (box strips) with the tape text. The quest car is one of them. After m42, the tape is gone and one strip hangs on Clary's tower as the winner's scarf."

## Read first
- `src/rutbottom/index.ts` (all: `createRutbottom`, the surface via `buildDirtTrackSurface`, the pit lane ribbon with `drapedRibbon`, `update(dt, px, pz, night)`), `src/raceTrack/trackMesh.ts` (`buildDirtTrackSurface`: how the road surface is built and at what height; your decals must sit on the road surface on `LAYER.decal`, not on the terrain under it if they differ), `src/terrainMesh.ts` `drapedRibbon`.
- `src/raceTrack/tracks.ts` (`TRACKS.rutbottom`: `frame(s, lat)`, `sampleAt(s)` with its road height, `length()`), `src/raceTrack/defs/rutbottom.ts` (jumps' `s`; Mudguard Dip is the control point (1228, -705)); the plan worker exports `jumpLips()` from `src/rutbottom/plan.ts` right now (fall back to `T.def.jumps` if it is not there yet).
- `src/quests/story/42-rutbottom-impound.ts` (read only: the quest id `m42-rutbottom-impound`; objective 0 is the race, objective 1 the steal-deliver that spawns a real lowrider at `[PITS.minX + 14, PITS.maxZ - 24, -PI/2]` = (1018, -609) facing west); `src/quests/stages/story/s42-rutbottom-impound.ts` (read only: the stage's picture of the impound); `src/campus/questFlags.ts` (`questDone(id)`, `questStep(id)`: the objective index while active; `?questdone=m42-rutbottom-impound` forces done for shots).
- `src/config.ts` `VEHICLES.lowrider` (its prefab id and scale: build a static, non-drivable copy with `buildPrefab(VEHICLES.lowrider.prefab, { lights: false, scale: VEHICLES.lowrider.scale })`), `src/rutbottom/spots.ts` (`PITS`, `STARTER_TOWER` (1124, -526)).
- Is there a splash / particle helper already? `grep -rln "splash" games/gnome-theft-auto/src --include=*.ts | head`. Use an existing one only; no new particle system.
- Editor shots `bike-hump.png` and the review text above.

## Change: `src/rutbottom/index.ts` (and a new `src/rutbottom/surface.test.ts` or additions to `plan.test.ts`'s createRutbottom block; nothing else)
1. Ruts: two darker parallel rut ribbons along the racing line (lat about -1.2 and +1.2, 0.35 m wide, broken into 20-40 m runs with gaps, wobbling a little), plus fainter tyre lines elsewhere; a merged mesh per colour on `LAYER.decal`, following the road surface.
2. Mud: a darker wet patch (and one or two puddle sheens: a glossy dark decal) in Mudguard Dip and the other low points of the lap; if a splash helper exists, fire it when the player drives through the dip fast (cooldown); otherwise skip the splash and say so.
3. Clods: 150-250 `mud-clod`s scattered on the shoulders and run-off (not on the road's centre 6 m), more on the outside of corners, deterministic, in the static cells.
4. Lip lines: a painted white line across the road at each jump's lip (0.4 m wide, full road width, on the decal layer), so the jump is visible from the approach.
5. The Impound (G5#33): six static lowriders in two rows of three in the pits inside x 1010..1032, z -616..-600, facing west (yaw -PI/2), one slot exactly at (1018, -609) (the quest car's spawn); each wrapped in beige tape bands (thin boxes ~0.12 m wide round the body, 0xd9c9a3, three or four bands each, one diagonal) with small tape-text plates "IMPOUNDED. DO NOT TOUCH. THIS MEANS YOU." on the sides, a chain-link pen or bollards round them is optional. Visibility: shown while `!questDone('m42-rutbottom-impound')`; the slot at (1018, -609) hides while `questStep('m42-rutbottom-impound') >= 1` (the quest's real car stands there then). After the quest is done: all six and their tape gone, and one beige tape strip hangs from the starter's tower rail like a scarf (a thin draped box chain, 2-3 m). Check once a second in `update`. Give the static cars colliders only while shown (or none: say which), and make sure a collider never sits on the quest spawn while the quest car is out.
6. Tests: the decal meshes exist with names (`rutbottom-ruts`, `rutbottom-mud`, `rutbottom-lips`); six impound cars before m42, none after (simulate with a stubbed `localStorage`), the tower scarf after.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/rutbottom src/raceTrack` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file.
- Shots on port 5570: `straight:1100,-543,1.5708` (the start straight, ruts and the hump's lip line ahead), `dip:1228,-690,3.14159` (Mudguard Dip), `impound:1004,-608,1.5708` (the taped rides), the same with `?questdone=m42-rutbottom-impound` (empty), `tower:1124,-540,0` (the scarf, with the questdone flag), and one at `--size 390x844`. With the server up: `npm run zfight -- "http://localhost:5570/?at=1100,-543,1.5708"` clean.

## Out of scope
`src/rutbottom/plan.ts` (another worker), the quest and stage files (read only), `src/raceTrack/*` (read only), every other file.
