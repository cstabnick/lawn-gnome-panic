Epic: FX16 wave 1
Depends on: none (new prefabs from issue P2 land in parallel: guard every new id with `getPrefab`)
Issue: T1 (Sonnet: needs taste; iterate on screenshots)

(Read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first: environment and rules.)

## Goal
The Flock's Big Tent at Wader's Rest reads as a TENT from the inside: a centre pole, sloping canvas panels from the pole down to the walls, guy-rope shadows, reed mats instead of grey squares, a pink ribbon offering on the west side (the direction the Lady faces), a stack of tea cups and the "owed cups" tally board.

## The finding (G6#16, editor's text)
Inside, it is flat walls, a flat ceiling, eight grey floor mats and one shelf. Nothing says "tent", and there is no pink anywhere (the Lady's colour). Fix: add a centre pole and sloping canvas panels (angled blocks) from the pole to the walls, plus guy-rope shadows. Add a pink ribbon shrine facing west (lore: she faces west), a stack of tea cups and the "owed cups" tally board. Put reed mats instead of grey squares.

## Lore (must follow; GR10 keeps the gentle Flock)
- The tent is Mother Saxifrage's big grey canvas hall: the rules on the west wall, the tick-box on the north wall, the prophecy board on the south wall, the shrine against the south wall: "a small model of the Lady in white, because pink is for the Lady only and the model is not her". Keep the model white.
- Rule 3: "Pink is for the Lady only." So the one pink thing in the tent is HERS: a pink ribbon offering tied on a reed pole on the WEST side (the Standing Lady faces west), with a small sign in the voice, e.g. "THE LADY'S RIBBON. (IT IS HERS. WE ONLY KEEP IT DRY.)". Nothing else pink.
- Brother Crake "has owed the Flock nine cups since the thaw. They keep the count for him, kindly, on the rota." The tally board: "CUPS OWED" with "BROTHER CRAKE: |||| ||||" (nine) and a kind line, e.g. "(no hurry)".
- Reed tea: a wobble is a thought; a thought is a cup of reed tea. The cups stack by the urn.

## Read first
- `games/gnome-theft-auto/src/societies/flock/tent.ts` (105 lines): the interior (16 x 16 x 5 m, door at (0, -7.8) on the north wall facing south, shrine at (0, 6) south, mats in a ring of radius 4).
- `games/gnome-theft-auto/src/interiors/types.ts` lines 50-100: `InteriorKit` (`put(id, x, z, yaw, { solid, size, by, y, tint })`, `block(w, h, d, x, z, { y, color, solid, emissive })` returns the mesh, `sign(text, x, y, z, yaw, { w, h, bg, fg })`, `npc`).
- `games/gnome-theft-auto/src/interiors/kit.ts` lines 90-180: `room()` (walls 0.2 thick at ±w/2, ±d/2, a flat ceiling at h with an overhang lip, and the lights).

## Prefabs you may use
Existing: `lady-shrine`, `one-leg-stone`, `reed-tea-urn`, `rota-board`, `flock-banner`, `reed-tea-cup`, `reed-clump`, `notice-board`. New from P2 (guard with getPrefab): `reed-mat` (round woven mat 1.3 across, flat), `pink-ribbon-garland` (pink bow on a reed pole, 1.6 tall), `cup-stack` (stacked tea cups).

## Change (only `societies/flock/tent.ts`; add `tent.test.ts` next to it)
1. Centre pole: a timber pole (`kit.block(0.22, 5, 0.22, 0, 0, { color: 0x8a7257 })`, solid) at the room centre, with a small cap block on top.
2. Canvas roof: sloping canvas panels from the top of the pole (y 5) down to the top of the walls. Since the kit's walls are full height 5, first lower the look: build the slope as 8 panels (thin boxes `kit.block(…, { solid: false })` rotated with `mesh.rotation` after creation: `const p = kit.block(...); p.rotation.set(...)`), pale grey canvas 0xd9dcd6 alternating with a slightly darker 0xc9ccc6 for seams, each running from the pole top down to about y 3.2 at the walls, so the room reads as a tent cone. They must not block the camera's first view from the spawn too badly (the camera stays 0.3 m under the ceiling: 4.7 m; the panels near the walls are low, which is right for a tent). Add 4 darker canvas "seam" battens along the panel joins. Optionally a canvas skirt/valance block along the top of each wall.
3. Guy-rope shadows: thin dark diagonal lines on the canvas walls (flat thin boxes, 0.04 wide, colour 0x7d8288, angled, just inside each wall, `solid: false`), 2-3 per wall, as if the ropes outside cast shadows through the canvas.
4. Reed mats: replace the eight grey `PlaneGeometry` mats with eight `reed-mat` prefabs (`kit.put('reed-mat', x, 0... , { solid: false })`) in the same ring; keep the grey-plane fallback only if `getPrefab('reed-mat')` is missing.
5. The Lady's pink ribbon on the west side: `pink-ribbon-garland` at about (-6.6, 0) beside the rules board (move the rules board a little if needed so both read), facing east into the room, with the sign above. A `one-leg-stone` or a few `reed-clump`s at its foot.
6. Tea: `cup-stack` beside the `reed-tea-urn` (on a low `kit.block` table or the floor), and the tally board: `kit.sign('CUPS OWED\nBROTHER CRAKE: |||| ||||\n(no hurry)', ...)` about 1.4 x 0.9 on the east wall near the rota board.
7. Light: the canvas should glow a little (a tent lit by daylight through canvas): give the panels a small `emissive` (e.g. 0x1a1a18) so the roof is never dark grey.
8. Keep every existing sign, the shrine and model (white), the two residents, the urn, the rota board, the banners and the door exactly as they are (you may nudge positions by up to 1 m if a new piece needs room). Nothing taller than 1.2 m within 3 m in front of the spawn (1.5 m south of the door, facing south): `games/gnome-theft-auto/src/interiors/entryView.test.ts` asserts it; run it.
9. `tent.test.ts`: build the interior with `createKit` (see `games/gnome-theft-auto/src/societies/loamdeep/moleman.test.ts` for how: `interiorById(id)`, `createKit(placed)`, `placed.def.build(kit)`) and assert the spots and npcs still exist and there are at least 8 sloped panels (meshes whose rotation.x or rotation.z is non-zero) in `kit.group`.

## Look and iterate
`node tools/gta-shots.mjs "http://localhost:5546/?interior=flock-tent" docs/roadmaps/gta-batch-3/review/shots/FX16/T1/ int-flock-tent:0,0,0 --size 960x600 --wait 9` (once before, named `before`, then after each pass) and once with `--size 390x844`. Iterate until it plainly reads as the inside of a big grey tent with one pink thing in it.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/societies/flock/ src/interiors/entryView.test.ts` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no error in `tent.ts`.
- Screenshots as above.

## Out of scope
`societies/config.ts`, `societies/flock/build.ts` and every other flock file, prefab files, every other file. Lore files (the lead writes the ruling).
