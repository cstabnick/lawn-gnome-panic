Epic: FX14 B (the east, placement; after epic A) · Issue B3: the Clod's entrance, dressed backs, warm windows and a lit clock (G5#8, G5#9, G5#13, G5#14, G5#23)
Depends on: epic A (the restyled `rootwell-grandstand`, `rootwell-dorm`, `rootwell-refectory`, `rootwell-plumbob-hall`, `rootwell-library`; new `clod-turnstile`, `rootwell-window-row`, `coal-chute`, `bike-shed` in `gta-east-kit.ts`) · Agent: Sonnet · Dev port 5563

(The Environment section the lead gave you applies.)

## Goal
- G5#8: "The Clod shows a 50 m blank black wall to the campus ... Its entrance is a small signpost in front of a black slab (`c-clod.png`, `c-park.png`)." Fix: "a lighter stone back with pilasters (now in the prefab), a 'THE CLOD' lettered fascia, a turnstile gate in the middle, fixture posters ('ROOTWELL v. THE ANTS: POSTPONED (RENT)') and a ticket hatch." G5#23 (here): the "THE CLOD" plate floats beside a 1 m `signpost` (buildings.ts ~75-78): replace it.
- G5#9: "seen from outside the campus (north, east), the halls show plain walls with no doors, bins, pipes, bike sheds or windows (`x-campusN.png`)." Fix: "Dress the backs with bins, a kitchen door at the Trencher (now in the prefab), a coal chute, ivy decals and window rows on the long faces."
- G5#13: "at night the halls show only a few faint windows ... (`n-quad.png`)." Fix: "warm windows in the dorm and the library, and a lit clock face on Plumbob Hall."
- G5#14: the Bedstraw door (fixed in the prefab); make sure the game's name plate beside it (0.25 m proud) does not overlap the new door surround.

## Read first
- `src/campus/buildings.ts` (all), `src/campus/types.ts` (`CAMPUS_BUILDINGS`: centre, yaw (front faces), w/d/h; the prefabs are half size, placed at `SCALE = 2`).
- The epic A prefab defs (read the parts, the reports are summarised by the lead below): `rootwell-grandstand` (back: `fascia` band, two `poster` panels, a recessed gateway, a ticket hatch), `rootwell-dorm` and `rootwell-library` front panes `name: 'window'`, `rootwell-plumbob-hall` `name: 'clock-face'`, and in `gta-east-kit.ts`: `clod-turnstile`, `rootwell-window-row` (flat-backed, panes named `window`), `coal-chute`, `bike-shed`. A part's world position = building transform (x, z, yaw) applied to `at` x 2.
- `src/homes/pieces.ts`: `textPlate`, `litWindow` / `updateHomeWindows` (litWindow makes one material per pane; for many panes make ONE litWindow, take its `.material`, and use it on a merged geometry of all panes of a building: one draw call), `buildPieces`. `src/coast/nightLights.ts` `nightGlowMat`.
- Prefabs that exist: `gta-wheelie-bin`, `euro-ivy-wall`, `dumpster`, `crate`, `barrel`, `bike-rack`.
- Editor shots `c-clod.png`, `c-park.png`, `x-campusN.png`, `n-quad.png`, `c-bedstraw.png`.

## Change: `src/campus/buildings.ts` (and `src/campus/buildings.test.ts`) only
1. The Clod's back (north stand, back facing north at about z -115.3): "THE CLOD" in big letters on the fascia (`textPlate` 0.02 m off the fascia face; dark ink on pale stone or gold on dark, read it from the prefab colours), the `clod-turnstile` standing in the recessed gateway, posters on the two poster panels: "ROOTWELL v. THE ANTS\nPOSTPONED (RENT)" and "HOME FIXTURES\nWHEN IT IS DRY\n(IT IS NEVER DRY)" (or better dry lines in the voice), a plate on the ticket hatch "TICKETS\nONE ACORN\nOR A GOOD EXCUSE". Remove the `signpost` + floating "THE CLOD" plate. The south stand's back faces the site edge: dress it lightly (posters only).
2. Backs: for every building whose back or side faces out of the campus (north row: Bedstraw, the Long Shelf, Plumbob Hall, Bodger's Shed; east: the Cloche, the Trencher's gap side, the Heap Barn; south row: Tilth Hall, the Crucible Block; the Clod), stand `rootwell-window-row`s along long blank faces (0.03 m off the wall, one or two rows by the building's height), a `coal-chute` at the foot of two halls, wheelie bins and a crate stack by the Trencher's kitchen door, `euro-ivy-wall` patches on two or three walls, a `bike-shed` behind Bedstraw House and behind the Long Shelf (on open ground, not on a door path). Read each footprint; nothing inside another building or on a door spot.
3. Night: one merged lit-window mesh per building over every `window` pane of `rootwell-dorm`, `rootwell-library` and the window rows (0.02 m in front of the glass); `nightGlowMat(0xfff1c0, 2.2)` disc 0.02 m in front of Plumbob Hall's `clock-face`, with the hands drawn dark on top (two thin boxes, 0.01 m in front).
4. Name plates: check every name plate still sits flush on its wall and clear of the new door surrounds and windows (the dorm's especially); move a plate sideways if it now overlaps.
5. `buildings.test.ts`: no `signpost` piece at the Clod; the Clod's fascia plate reads "THE CLOD"; every window-row piece stands within 0.2 m of its building's wall and outside every other footprint.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/campus/buildings.test.ts src/campus/campus.test.ts` passes; `npx tsc --noEmit -p games/gnome-theft-auto` clean in your file.
- Shots on port 5563: `clod:1040,-140,0`, `park:1030,-165,0.5`, `campusN:1140,-380,0`, `bedstraw:1030,-292,3.14159`, `trencher:1268,-200,3.14159`, `?time=night` `nquad:1080,-202,1.5708` and `nplumbob:1180,-250,3.14159`; one at `--size 390x844`. Compare with the editor's shots named above. With the server up: `npm run zfight -- "http://localhost:5563/?at=1030,-298,3.14159"` and `?at=1040,-125,0` clean.

## Out of scope
`grounds.ts`, `quad.ts`, `story.ts`, every prefab file (ask the lead in your report if a prefab needs a change), every other file.
