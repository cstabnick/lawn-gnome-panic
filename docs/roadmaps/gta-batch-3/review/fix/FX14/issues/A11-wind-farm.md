Epic: FX14 A (the east, parallel) · Issue A11: Pinwheel Ridge's signs on boards, lore texts, BIG RED, a cable trench and wind-bent grass (G5#23, G5#27, G5#28, G5#29 D22)
Depends on: none · Agent: Haiku · Dev port 5551

(The Environment section the lead gave you applies.)

## Goal
- G5#23: "text plates 1.4-2.4 m wide are hung at 1.0-1.9 m beside the 1 m `signpost` prefab ... They hover in the air above or in front of the post." Here: the three Pinwheel signs and the HOA stakes (`windFarm.ts` ~107-138). Fix: put every free-standing sign on a board with `signBoard` (see Environment), no `signpost` + floating plate.
- G5#28: use the lore texts: hut door "KNOCK TWICE. I CANNOT HEAR ONCE."; substation door "HIGH VOLTAGE. HIGHER WIND."; the HOA cable tag "PROPERTY OF THE ASSOCIATION" with "(IT IS MY CABLE. - R.C.)" scratched under it. Keep "HIGH WIND / HOLD ON TO EVERYTHING / INCLUDING OPINIONS" as an extra sign (the fence warning).
- G5#29 (D22): keep the name plates; swap BIG RED onto a red pinwheel. Colours cycle red, yellow, blue by index (index 0 red, 1 yellow, 2 blue, 3 red, 4 yellow, 5 blue, 6 red, ...); `NAMES[5]` 'BIG RED' sits on a blue one. New order: `['MARGARET', 'OLD SPIN', 'THE NEW ONE', 'BIG RED', 'SULKS', 'DOROTHY', 'LITTLE RED', 'WHIRLY BOB', 'SPARE', 'NO. 10 (SHY)']` (BIG RED index 3 red, LITTLE RED index 6 red).
- G5#27 (part): "Add a small cable trench line between the plinths and wind-bent grass."

## Read first
- `src/campus/windFarm.ts` (all of it). `src/homes/pieces.ts`: `signBoard`, `BOARD_FACES`, `textPlate`, `HomePiece`, `buildPieces`.
- `src/cull.ts` `buildStaticCells(placements, { lights: false, name })` with `StaticPrefabPlacement` from `@lawn/prefabs` (`{ id, x, y, z, yaw, rot?: [x, y, z] radians, scale?, tint? }`): how `src/rutbottom/index.ts` places many small props cheaply with a lean (`rot`).
- `packages/prefabs/src/catalog/gta-pinwheel-campus-props.ts`: `pinwheel-control-hut`, `pinwheel-substation` (find their door faces), `giant-pinwheel-mast` (another worker is restyling the mast right now but keeps its plinth: 2.0 x 0.5 x 2.0 at scale 1, front face at local z 1.0, top at y 0.5; the game uses scale 2, so the plinth's front face is 2.0 m out and 1.0 m tall).
- `grass-tuft` prefab (`packages/prefabs/src/catalog/gnaft.ts`): its size.
- Editor shot `r-track.png`.

## Change: `src/campus/windFarm.ts` and `src/campus/windFarm.test.ts` only
1. Signs: the track-bottom sign "PINWHEEL RIDGE / TURFTON'S LIGHTS / ARE UP HERE" (back face a second line in the voice, e.g. "MIND THE CABLE / IT IS NOT YOURS"), the fence warning "HIGH WIND / HOLD ON TO EVERYTHING / INCLUDING OPINIONS", and the three HOA tags as `signBoard`s (`board: 'garden-sign'` for the big ones; the HOA tags small: `scale` ~0.6, front "PROPERTY OF THE ASSOCIATION" with a smaller second plate below or a two-line text ending "(IT IS MY CABLE. - R.C.)"; `bg` 0xe8e8e8 for the HOA's grey). Drop those `signpost` pieces. Every sign's board rests on the ground at its spot (`signBoard` does that).
2. Door plates flush on the buildings (wall plates are fine as `textPlate`, 0.03 m in front of the door face): hut "KNOCK TWICE.\nI CANNOT HEAR ONCE." (replace "CONTROL HUT / KNOCK. LOUDLY. (WIND)"), substation "HIGH VOLTAGE.\nHIGHER WIND.". Measure the door faces from the prefabs (`prefabBox(id).max.z`).
3. Name plates: the new `NAMES` order; each plate flush on its mast's plinth front face (local z 2.0 + 0.03 at scale 2, centre 0.5 m up, h <= 0.6, w ~1.6), not floating above it.
4. Cable trench: a dark earth strip (decal: `flatLayer(new THREE.MeshLambertMaterial({ color: 0x4a3a2a }), LAYER.decal)` from `@lawn/depth`, draped on `heightAt`, ~0.5 m wide) running along the north side of the plinths from mast 1 to mast 10 and down to the substation, with a small marker post (`plot-stake` if `getPrefab('plot-stake')`, else skip) every ~30 m. One merged mesh.
5. Wind-bent grass: ~150 `grass-tuft`s on the crest and upper flanks inside `WIND_FARM.site` (deterministic positions: a seeded hash, not Math.random), each leaning ~0.25 rad away from the prevailing wind (from the south: lean toward -z, i.e. rot about x), scale 1.5-3, kept 3 m off the plinths, the track, the hut and substation; one `buildStaticCells` group.
6. `windFarm.test.ts`: assert the lore texts appear (collect plate text or export the sign texts), BIG RED's pinwheel is red, no `signpost` pieces remain, the tufts stay inside the site.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/windFarm.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Shots on port 5551: `track:855,-1285,3.14159` (the track-bottom sign, compare `r-track.png`), `hut:860,-1245,0`, `hoa:760,-1215,0`, `crest:850,-1190,3.14159`. Signs sit on boards on the ground; plates sit flush on the plinths.

## Out of scope
The prefab files (another worker restyles the mast and rotor), the terrain paint (another worker greens the crest), every other file.
