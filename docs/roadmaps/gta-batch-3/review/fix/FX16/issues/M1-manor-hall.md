Epic: FX16 wave 1
Depends on: none (new prefabs from issue P2 land in parallel: guard every new id with `getPrefab`, as the file's `putIf` already does)
Issue: M1 (Sonnet: needs taste; iterate on screenshots)

(Read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first: environment and rules.)

## Goal
Brassknock Manor's tasting hall (the inside of Turfton's oldest money, and the set of quest m50 "Trellisdown Tasting") looks expensive and slightly faded: brighter, with framed and curtained windows, a chandelier, a long table laid with thimble glasses and grape-dew bottles, a barrel rack, portraits large enough to read, and dust sheets over a few chairs (most rooms are shut).

## The finding (G6#17, editor's text)
A 26 x 16 m hall holds one rug, one table, two urns, one bookcase, two fireplaces and three bare window holes. The cream walls and ceiling of `HALL_THEME` render as brown-grey. Fix: brighten the light. Add window frames and curtains, a chandelier, a long table laid with thimble glasses and grape-dew bottles, and a barrel rack. Put up the promised portraits large enough to read. Add dust sheets over a few chairs.

## Read first
- `games/gnome-theft-auto/src/country/manorInterior.ts` (115 lines): the interior (26 x 16 x 6 m; back door at (0, 8) on the south wall, facing north; hearths on west/south/north walls; three windows on the north wall at x 3, 7, 11; three portraits as `kit.sign`; the footman; three shut doors on the east wall at x 12.85).
- `games/gnome-theft-auto/src/interiors/types.ts` lines 1-100: `InteriorTheme` (`floor`, `wall`, `trim`, `ceiling`, `light`), `InteriorKit` (`put(id, x, z, yaw, { solid, size, by, y, tint })`, `block`, `window(x, z, yaw, w, h, y)`, `sign`).
- `games/gnome-theft-auto/src/interiors/kit.ts` lines 90-180 and `games/gnome-theft-auto/src/interiors/runtime.ts` (search `theme.light` / `hemi`): how the room is lit (a hemisphere light coloured by `theme.light`, plus whatever else is there). Brighten through the theme and/or extra emissive/lamp pieces in THIS file only; do not edit the shared interior files.

## Prefabs you may use
Existing: `tasting-table`, `manor-urn`, `bookshelf`, `campfire`, `grape-dew-bottle`, `martini-glass` (stands in for a thimble glass if nothing better: check `grep -rn "thimble" packages/prefabs/src/catalog` for a thimble cup), `barrel`, `gta-dew-barrel`, `grape-crate`, `painting`, `framed-photograph`, `armchair`, `chair`, `side-table`, `round-rug`, `rug`, `pendant-lamp`, `lamp`, `cupboard`. New from P2 (guard with getPrefab): `chandelier` (about 1.1 wide, modelled on y = 0: place with `y` so its top hangs just under the 6 m ceiling), `window-curtains` (a pair of drawn-back curtains for a 1.6 x 1.9 window, rod at about 2.0; tint oxblood 0x6e1e2a), `dust-sheet-chair` (an armchair under a white dust sheet).

## Change (only `country/manorInterior.ts`; add `manorInterior.test.ts` next to it)
1. Light: the cream walls (0xeadcc2) and ceiling (0xf4ecdc) render brown-grey because the room is dim. Brighten: theme `light` to a brighter warm white (try 0xfff1d6), and add warm light sources that read: two `chandelier`s over the long table (x -4 and +4, z -1), wall sconces (`lamp` on small brackets or `pendant-lamp`) between the windows, and a soft emissive on the ceiling-facing pieces if needed. Tune with screenshots until the walls read cream.
2. Windows: the three north windows get proper frames (they already have kit frames; add a deeper stone/wood surround with `kit.block`s if it helps) and `window-curtains` on each (sized with `size` to fit 1.6 m windows; the curtains stand on the floor against the wall). Add matching windows on the south wall either side of the door (keep the door clear) if the room needs more light.
3. A long table laid for a tasting: keep `tasting-table` at (0, -1) and extend the setting: a row of 10-14 small glasses down its length and 4-6 `grape-dew-bottle`s (place on top with `y: tableTop`; compute `tableTop` with `new THREE.Box3().setFromObject(obj).max.y` as other files do), chairs either side (`chair`), some of them under `dust-sheet-chair` at the far ends instead.
4. A barrel rack against the west wall between hearths, or the south-west corner: 4-6 `barrel`/`gta-dew-barrel` on their sides on a low `kit.block` cradle, with a small sign in the voice (e.g. "GRAPE-DEW, LAID DOWN. DO NOT WAKE.").
5. Portraits large enough to read: the three portraits become `painting` prefabs (size about 1.6-2.2 m) hung on the walls (`put` with `y` about 2.2, `solid: false`) with their dry captions as `kit.sign` plates under them at least 1.6 x 0.5 m (keep the caption texts exactly: "THE FIRST BRASSKNOCK / WHO PLANTED A VINE", "THE SECOND BRASSKNOCK / WHO SIGNED THE CHARTER", "THE COUNTESS / WHO SMILES AT EVERYONE / THE SAME DISTANCE"). If `painting` cannot be scaled to read as a portrait, use a larger `kit.sign` frame with a dark gold border block behind it.
6. Dust sheets: 3-4 `dust-sheet-chair`s along the east wall by the shut doors and in a corner, plus one `dust-sheet-chair` on the far side of the table.
7. Keep the grape-dew spot, the footman and his line, the seven hearths, the shut-door spots and plates, the bookcase, and the door. Nothing taller than 1.2 m within 3 m in front of the spawn (1.5 m north of the door at (0, 8), facing north): `games/gnome-theft-auto/src/interiors/entryView.test.ts` asserts it; run it.
8. `manorInterior.test.ts`: build the interior with `createKit` (pattern: `games/gnome-theft-auto/src/societies/loamdeep/moleman.test.ts`; the interior id is `MANOR.interior` from `./types`, import `./manorInterior` for its side effect) and assert the spots still exist (grape-dew, three doors) and the footman npc exists.

## Look and iterate
`node tools/gta-shots.mjs "http://localhost:5546/?interior=brassknock-manor" docs/roadmaps/gta-batch-3/review/shots/FX16/M1/ int-brassknock-manor:0,0,0 --size 960x600 --wait 9` (once before, named `before`, then after each pass) and once with `--size 390x844`. Iterate until the hall looks expensive and slightly faded, and the walls read cream, not brown-grey.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/country/manorInterior.test.ts src/interiors/entryView.test.ts` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no error in `manorInterior.ts`.
- Screenshots as above.

## Out of scope
Every other file (`country/types.ts`, the manor's outside, `interiors/*`, prefabs).
