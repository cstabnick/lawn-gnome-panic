Epic: FX14 B (the east, placement; after epic A) · Issue B4: the sugar store points the way; a giant cheque (G5#15, G5#17)
Depends on: epic A (prefab `presentation-cheque` in `gta-campus-props.ts`) · Agent: Haiku · Dev port 5564

(The Environment section the lead gave you applies.)

## Goal
- G5#15: "The sugar store (sacks, cubes, ant line) is tucked in the 19 m gap between the Trencher's back wall and the Cloche, with its sign on the Trencher's back wall. From the quad nothing points to it. Walking round the Trencher's south end, I faced a brown wall (`c-sugar.png`)." Fix: "a small 'SUGAR STORE (ANTS ONLY) →' finger sign at the Trencher's south-east corner, and the ant line continuing out of the gap toward the Anthill so it leads the eye."
- G5#17: "the giant HOA cheque is a 0.9 x 0.5 m plate on a table." Fix: "make the cheque a 2.4 x 1.1 m presentation cheque leaning on the table." (The lodge's plate is already fixed by the lead: its role now reads "RESIDENCE AND APOLOGIES".)

## Read first
- `src/campus/story.ts` (all; section 2 "The sugar store" at (1271, -216): the sacks, the spilled cubes, the 12-ant line walking south, the wall sign on the Trencher's back wall; section 6 "The Dean's grant": the table at (1068.5, -255) and the 0.9 x 0.5 plate on it).
- `src/campus/types.ts` (`CAMPUS_BUILDINGS`: the Trencher x 1245, z -215, yaw W, w 30, d 24 -> footprint x 1233..1257, z -230..-200; the Cloche at x 1285; `OBSERVATORY` (the Anthill's north door at (1172, 82)) and `CAMPUS.site` (south edge z -50)).
- `src/homes/pieces.ts` `signBoard` (see Environment), `buildPieces`, `HomePiece`.
- `packages/prefabs/src/catalog/gta-campus-props.ts` `presentation-cheque` (its face part `cheque-face`: size and local position).

## Change: `src/campus/story.ts` only
1. Finger sign: a small `signBoard` (`board: 'garden-sign'`, `scale` ~0.7, tint a weathered wood 0x8a6a45) at about (1259, -197), facing the way you come round the Trencher's south end from the quad (yaw so its front faces south-west, toward (1240, -185)), front "SUGAR STORE\n(ANTS ONLY) →", back "THIS WAY TO\nTHE QUAD ←". Check the arrow points into the gap (north-east of the sign) as seen from the front; if not, swap the arrow.
2. The ant line leads the eye: after the existing 12 ants, a worn ant trail (a thin dark-earth decal strip, `flatLayer(new THREE.MeshBasicMaterial({ color: 0x5b4632 }), LAYER.decal)`, 0.3 m wide, draped on `heightAt` + 0.03) from the spill out of the gap's south end and on south-west across the open ground to the campus's south edge (z -52) toward the Anthill's north door (it may bend round buildings: keep it 2 m off every footprint and off door paths), with groups of 3-4 `rootwell-ant`s (size 0.35) every ~8 m along it, as static `piece`s (batched), not `loose` meshes. Some carry a sugar cube (`sugar-cube` if `getPrefab('sugar-cube')`, size 0.12, on top of the ant).
3. The cheque: remove the 0.9 x 0.5 plate; stand a `presentation-cheque` (scale 1: 2.4 x 1.1 m) leaning against the table's west side, facing west (toward the path), and print "PAY ROOTWELL UNIVERSITY\nONE GRANT\n— V. THORNE, HOA" on its `cheque-face` with `textPlate` (w ~2.2, h ~0.9, bg the face colour, 0.01 m in front of the face, tilted to the same lean: set the plate's `rotation.x`). If the prefab is missing (getPrefab), keep the old plate.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/story.test.ts src/campus/campus.test.ts` passes (add a check that the finger sign's text exists); `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file.
- Shots on port 5564: `sugar:1240,-190,0.9` (coming round the Trencher's south end; compare `c-sugar.png`), `trail:1250,-120,0.3`, `cheque:1062,-255,1.5708`.

## Out of scope
Every other file.
