Epic: FX14 B (the east, placement; after epic A) · Issue B5: the observatory lit and named, the rent pays off, the doors set in, signs on boards (G5#19, G5#21, G5#22, G5#23, G5#4 doors)
Depends on: epic A (restyled `anthill-observatory` with parts `slit` and `name-panel`; new `ant-door-open`, `ant-door-cut`, `sugar-cube` in `gta-anthill-field.ts`) · Agent: Sonnet · Dev port 5565

(The Environment section the lead gave you applies.)

## Goal
- G5#19 (game side): the dome "has no sign by the door, no slit glow ... lit at night". Name plate on the drum, the slit glowing at night, the forecourt lamps lit.
- G5#21: "Paying the rent changes nothing in the world. `sq-anthill-rent` ends 'The door is open. The lights are on.' But the north door stays shut, the 'SUGAR RENT OVERDUE (AGAIN)' post stays up, and there are no lights below." Fix: "after the quest, swap to an open door with a warm glow inside, remove the invoice, and put a 'PAID' stamp with a single dot (lore: 'the ants sign with a single dot')."
- G5#22: "Lore says students leave a sugar cube on the lowest step at night 'for the night shift': not in the world. Sextant's kit 'deck chair' is a bench. Her 'star charts' are `essay-page` props." Fix: "a cube on the south door's step (night only), a real deck chair, rolled charts (paper cylinders)."
- G5#23: "Plates float above signposts": the Anthill observatory sign, Dean's Leap, "THIS WAY DOWN", "LANDING: OPTIONAL", "LEVEL LINE: NEARLY" and the north door invoice all hang beside a 1 m `signpost`. Fix: boards (`signBoard`).
- G5#4 (doors): "The north door looks like a disc laid on the slope rather than set into it ... Sink the doors into a small cut with a lintel of packed earth."

## Read first
- `src/campus/observatory.ts` (all), `src/campus/types.ts` `OBSERVATORY` (runUp corridor and leapClear: keep them clear), `src/campus/questFlags.ts` (`questDone('sq-anthill-rent')`; `?questdone=sq-anthill-rent` forces it for shots), `src/quests/rootwellQuests.ts` (the rent quest's steps and text: the door "opens a crack" at step 2; Sextant "The lights are on below").
- The new/changed prefabs' parts in `packages/prefabs/src/catalog/gta-anthill-field.ts` (`anthill-observatory`: the `name-panel` and `slit` parts; `ant-door-open`, `ant-door-cut`, `sugar-cube`) and existing `deck-chair`, `rolled-chart`.
- `src/homes/pieces.ts` (`signBoard`, `buildPieces` returns the colliders; it adds a named group to the scene: find out how to get it back to toggle visibility, or build the swappable pieces with `buildPrefab` into your own group), `src/coast/nightLights.ts` (`nightGlowMat`, `lightPool`), `deps.timeLabel()` in `installObservatory` (night: 'Dusk', 'Neon Night', 'Dawn').
- Editor shots `a-obsdoor.png`, `a-ndoor.png`, `n-obs.png`.

## Change: `src/campus/observatory.ts` (and `src/campus/observatory.test.ts`) only
1. Signs: every `signpost` + `plateOn` becomes a `signBoard` on the ground at the same spot (garden-sign; scale it for the bigger texts; a second line on the back in the voice where it fits, e.g. Dean's Leap back "NOT A SHORTCUT\n(IT IS A LONGCUT)"). The survey vignette keeps its board and string. Keep every text.
2. The dome: "THE ANTHILL OBSERVATORY" plate on the `name-panel` (dark text on pale stone); a `nightGlowMat(0xffd27a, 2.0)` inset following the `slit` parts (0.02 m inside the slit's face) so the slit glows at night; heads and `lightPool`s for the four forecourt lamps.
3. The doors set in: an `ant-door-cut` at each of the three ant doors (same x, z, yaw; drop it into the slope like the door, `y` ~ -0.4 or what looks right), so each door sits in a cut with an earth lintel.
4. The rent (G5#21): build both states. Before: as now (north door shut, the invoice board, the unpaid notices). After `questDone('sq-anthill-rent')`: the north door swapped for `ant-door-open` (same spot), the invoice board and notices hidden, a small board "PAID" with a single big dot under it (two plates or one: "PAID\n•", stamped red 0xb02a2a on cream), a warm `lightPool` (amber 0xffb648) on the ground at the door and the `ant-door-open` glow. Check once a second in `installObservatory().update` and toggle the groups' `visible`. The colliders of the two states are the same (or none).
5. G5#22: a `sugar-cube` (scale ~0.6) on the south door's lowest step or doorstep, visible only at night; Sextant's vignette: the `bench` becomes a `deck-chair`, the three `essay-page`s become two or three `rolled-chart`s (with the stones kept on the flat one).
6. `observatory.test.ts`: no `signpost` piece remains; with `?questdone` simulated (call your toggle with done = true) the north door group shows `ant-door-open` and hides the invoice.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/observatory.test.ts src/campus/mound.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file.
- Shots on port 5565: `obsdoor:1238,158,1.5708`, `ndoor:1180,90,-2.36` (facing the north door; compare `a-ndoor.png`), the same with `?questdone=sq-anthill-rent` (open door, PAID board), `?time=night` `nobs:1225,135,0.9` (compare `n-obs.png`) and `?time=night` `sdoor:1236,262,3.14159` (the cube on the step), `signs:1238,190,3.14159`. Phone: one at `--size 390x844`.

## Out of scope
`src/campus/moundDressing.ts` (another worker dresses the flanks), the terrain and the road, `rootwellQuests.ts` (its text already says the door opens), every other file.
