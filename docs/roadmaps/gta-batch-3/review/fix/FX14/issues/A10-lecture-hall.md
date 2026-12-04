Epic: FX14 A (the east, parallel) · Issue A10: Tilth Hall reads from the door (G5#11, the bench-row hand-off)
Depends on: none · Agent: Sonnet · Dev port 5550

(The Environment section the lead gave you applies.)

## Goal
- Editor (G5#11): "entering Tilth Hall you face a wall of dark brown tier slabs. Dr Furrow, the lectern and the 'THE PHYSICS OF GNOMES' board are hidden behind them (`int-lecture.png`)." Fix: "rake the tiers the other way (high at the door, low at the lectern), so you enter at the top and look down at the professor. Or put the door at the lectern end. Lighten the wood and add the board's light."
- Hand-off from FX02: "`campus/interiors.ts` scales the bench rows to 18 m wide (`size: 18`), so each row stands ~4 m tall right in front of the spawn. FX02's entry-view test (`interiors/entryView.test.ts`) exempts it for now; fix the benches and remove the exemption." The `lecture-bench-row` prefab is one row ~4 m wide x 0.92 m tall at scale 1 (life-size).
- The interior's joke (the same lecture on repeat) must be visible on entry: from the door you look down the raked hall at Dr Clod Furrow at the lectern and the lit board.

## Read first
- `src/campus/interiors.ts` (the `uni-lecture` defineInterior: room 24 x 18 x 7, door at local (0, 8.8), lectern at (0, -6), the tier blocks and `lecture-bench-row` puts, the professor NPC, the listen spot, the roof stairs at (-10, -7), the signs).
- `src/campus/types.ts` `ROOTWELL_ROOMS['uni-lecture']` (do not move the door, lectern or roofStairs: quests use them).
- `src/interiors/types.ts` (`InteriorKit`: `room`, `door`, `block`, `put`, `sign`, `npc`, `spot`, `stairsTo`, `window`), and `src/interiors/entryView.test.ts` (the entry-view check and its `EXEMPT` entry for `uni-lecture`).
- `packages/prefabs/src/catalog/gta-campus-props.ts` `lecture-bench-row` (read only).
- Editor shot `int-lecture.png`.

## Change: `src/campus/interiors.ts` (the `uni-lecture` block and LECTURE_THEME only) and `src/interiors/entryView.test.ts` (remove the `uni-lecture` exemption only)
1. Benches at life size: no `size: 18`. Each tier gets a row of real bench rows side by side (e.g. four at x -7.5, -3.5, 3.5, 7.5 at scale 1, so a central aisle ~3 m wide runs from the door down to the lectern), facing the lectern (yaw PI).
2. The rake reads from the door: the tiers rise toward the door (the back) in 3-4 steps, the top step at the door end, with the aisle stepping down the middle (blocks with a gap of 0.02+ between them so no faces are shared). The player enters at the top (door at z 8.8 is at floor level: give the entry a landing at the top tier's height with a step or two at the door if needed, or keep the tiers low enough, ~0.3 m per step, that the camera sees over them). From the door, the camera must see the lectern, Dr Furrow and the board.
3. Lighter wood: tier blocks and theme in a warm light oak (e.g. 0xa47b4f / 0xb88d5c) instead of 0x7a5230; the floor a little lighter.
4. The board's light: a lamp bar or two pendant lamps (`pendant-lamp` exists; or a glowing prefab lamp) over the "THE PHYSICS OF GNOMES" board so it is the brightest thing in the room; keep the board sign text.
5. Keep the professor, the listen spot, the roof stairs and their sign, the "LECTURE RECORDING" sign, the book-pile vignette (move it onto a real bench on the top row).
6. Remove `'uni-lecture'` from `EXEMPT` in `entryView.test.ts` (and its line in the doc comment) and make the test pass.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/interiors/entryView.test.ts src/campus/interiors.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Shots on port 5550 with `?interior=uni-lecture`: the entry view (`entry:1110,-125.5,3.14159` with that flag spawns you at the room's door) at 960x600 and `--size 390x844`: Dr Furrow, the lectern and the lit board are clearly visible over the benches. Compare with `int-lecture.png`. Iterate until it reads at a glance.

## Out of scope
The other rooms in interiors.ts, the roofs, every other file.
