Epic: FX16 wave 1
Depends on: none (new prefabs from issue P2 land in parallel: guard every new id with `getPrefab`, as the file's `putIf` already does)
Issue: L1 (Sonnet: needs taste; iterate on screenshots)

(Read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first: environment and rules.)

## Goal
DJ Moleman's burrow is the warmest, cosiest reveal in the game: a snug round room about 8 m across, his decks and DJ Moleman himself at the middle of the north wall under a warm lamp, the walls full of his life (stacked records, a kettle, the supper his family keeps sending under a cloche, cables running up into the ceiling, a hat stand with no hats), and the "NOT THE TRANSMITTER" joke readable: a thin root with a big sign.

## The finding (G6#14, decision D19)
- Lore: "a snug round room... decks against the north wall". The game had an 18 x 14 m square brown box with a small desk far away, two speakers and a floor-to-ceiling black pole (the "NOT THE TRANSMITTER" joke, which reads as a render glitch because its sign is too small). DJ Moleman (0.8 m) is a dim silhouette behind the desk.
- D19 (final): about 8 m across and round, with curved wall segments or a ring of earth posts. The decks and Moleman at the middle of the north wall, under a warm lamp. Stacked records, a kettle, a supper plate under a cloche, cables into the ceiling, and a hat stand with no hats. The pole becomes a thin root with a large "NOT THE TRANSMITTER" sign. Reason: the brief asks for the moles to be "cute but misunderstood ... make DJ Moleman make an appearance". This should be the warmest reveal in the game.

## Already done by the lead
`games/gnome-theft-auto/src/societies/config.ts` `MOLEMAN_BURROW` now reads: `size: { w: 9, d: 9, h: 3.4 }`, `stairsBack: [0, 3.3]`, `arrive: [0, 2.2]`, `decks: [0, -2.4]`, `moleman: [0, -3.2]`. Do not edit config.ts; build to these numbers (local coordinates, room centre at 0,0; x -4.5..4.5, z -4.5..4.5; north is -z).

## Read first
- `games/gnome-theft-auto/src/societies/loamdeep/moleman.ts` (113 lines): the interior def you rewrite the `build` and `THEME` of.
- `games/gnome-theft-auto/src/societies/loamdeep/moleman.test.ts`: must keep passing (spots at decks+1.6 and stairsBack, spawn at arrive facing PI).
- `games/gnome-theft-auto/src/interiors/types.ts` lines 50-100: `InteriorKit` (`room`, `put(id, x, z, yaw, { solid, size, by, y, tint })`, `block(w, h, d, x, z, { y, color, solid, emissive })`, `sign(text, x, y, z, yaw, { w, h, bg, fg })`, `spot`, `spawn`). Signs wrap their words to the plate automatically.
- `games/gnome-theft-auto/src/interiors/kit.ts` lines 90-180 (`room`: floor, walls, ceiling with a lip, skirting; and the lights).
- `packages/prefabs/src/catalog/gta-loamdeep.ts`: the mole prefabs (`moleman-decks`, `dj-moleman`, `dug-speaker`, `root-crate`, `moss-rug`, `mole-lamp-lit`, `mole-lamp`, `root-arch`).

## Prefabs you may use
Existing: `moleman-decks`, `dj-moleman`, `dug-speaker`, `root-crate`, `moss-rug`, `mole-lamp-lit`, `mole-lamp`, `camp-tripod-kettle` (a kettle), `coat-rack` (the hat stand: no hats on it), `mole-table-round`, `mole-stool`, `cable-drum`, `shell-plate`, `pot-lid-shield`, `pendant-lamp`, `ammu-stage-turntable`. New from issue P2 (guard with getPrefab): `record-stack`, `supper-cloche`, `hanging-roots`. Check sizes with `prefabBox(id)` from `../../homes/pieces` if needed.

## Change (only `societies/loamdeep/moleman.ts` and `moleman.test.ts`)
1. Theme: warm, not black: floor packed earth 0x4a3324, wall 0x6a4630, trim brass 0xb08d3a, ceiling a warm dark earth 0x3a2818 (never black), light a warm amber 0xffc27a.
2. Round room: `kit.room()` makes the 9 x 9 square cell. Inside it, build the round wall as a ring of 20-24 curved earth wall segments (`kit.block`, each about 1.2 m wide, 0.4 deep, full height 3.4, colour varied a little between 0x5e3e2a and 0x6e4a32, yawed to face the centre: since `kit.block` has no yaw, rotate the returned mesh: `const m = kit.block(...); m.rotation.y = a;` and pass `solid: false`, then add your own colliders by placing a few `solid: true` invisible blocks in the four corners outside the ring (`kit.block(...).visible = false`) so the gnome cannot walk into the corners). Ring radius 4.0 m (so the room reads about 8 m across). Leave a gap in the ring at the south (z +4) for the way back up (stairsBack at (0, 3.3)). Add 6-8 timber/root posts (thin vertical `kit.block`s, root colour 0xd8c8a0 or dark wood) round the ring for rhythm, and roots poking out of the wall.
3. North wall: the decks (`moleman-decks`) at `decks`, facing south, DJ Moleman (`dj-moleman`, solid: false) at `moleman` behind them facing south, scaled so he reads (he is a small mole: keep his prefab size but make sure the decks do not hide his head: if they do, lower the decks with `size` or raise him on a low crate/platform `kit.block` behind the decks). A warm lamp right over him: `pendant-lamp` hanging from the ceiling (put it with `y` so its top touches 3.4) or two `mole-lamp-lit` on the wall either side at about 1.8 m, plus a warm glowing patch: a `kit.block` disc-ish slab on the ceiling with `emissive`. Two `dug-speaker`s either side of the decks at the ring wall (about x ±2.6, z -2.9).
4. Walls full of life (all against the ring, clear of the walking area between arrive (0, 2.2) and the listen spot (0, -0.8)): stacked records (`record-stack`, several piles, some on `root-crate`s), the kettle (`camp-tripod-kettle` small, by a stool) and a cup, the supper (`supper-cloche` on a `mole-table-round` with a stool, with a small sign "SUPPER (FROM MUM). STILL WARM. IT IS ALWAYS STILL WARM." in the game's voice), a hat stand with no hats (`coat-rack`) with a sign "HATS" and nothing on it, a `moss-rug` in front of the decks (solid: false), `hanging-roots` from the ceiling here and there (put with `y = 3.4 - height`, solid: false), and black cables: 3-4 thin dark `kit.block`s (0.05 thick) running from the decks up the north wall and across the ceiling into it.
5. NOT THE TRANSMITTER: a thin root (a pale `kit.block` 0.08 x 3.4 x 0.08, colour 0xd8c8a0, a slight lean is fine via rotation) standing near the east of the ring, with a BIG sign on it: `kit.sign('NOT THE TRANSMITTER', ...)` about 1.6 x 0.5 m at eye height (1.4), facing the room centre. Keep the existing wall signs ("THE FLOOR YOU ARE STANDING ON IS THE SPEAKER", "TO CRESS, FROM BELOW", the MOWER / KICK DRUM sign), moved onto the ring wall facing the centre, sized so they read (at least 1.2 m wide).
6. Keep the spots, `onEnter`, `LINES`, `say`, `hiddenDoor`, `ambience`, the `back-up` stairs spot and `kit.spawn(arrive[0], arrive[1], Math.PI)` exactly as now.
7. The camera: the interior camera stays 0.3 m under the ceiling (3.1 m) and may stand outside the ring behind the player (the south cut-away). Make sure the first view from the spawn shows Moleman, his decks and the lamp: shoot it and adjust. Nothing taller than 1.2 m within 3 m in front of the spawn (an existing test asserts that for every interior: `games/gnome-theft-auto/src/interiors/entryView.test.ts`; run it).
8. Test: extend `moleman.test.ts`: the room is 9 x 9; the decks and Moleman are within 1 m of x = 0 and north of z = -2; at least 16 wall segments within 0.5 m of radius 4.

## Look and iterate
`node tools/gta-shots.mjs "http://localhost:5546/?interior=moleman-burrow" docs/roadmaps/gta-batch-3/review/shots/FX16/L1/ int-moleman-burrow:0,0,0 --size 960x600 --wait 9` and the same with `--size 390x844` (name `int-moleman-burrow-phone`). Before you change anything shoot once (name `before`). Iterate until it is snug, round, warm, Moleman is clearly visible and lit, and the transmitter sign reads.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/societies/loamdeep/moleman.test.ts src/interiors/entryView.test.ts` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no error in `moleman.ts`.
- Screenshots as above.

## Out of scope
`societies/config.ts` (done), the other Loamdeep files (issue L2 owns interior.ts, hallsEast.ts, hallsWest.ts; issue L3 owns door.ts and surface.ts), `interiors/*`, prefabs, every other file.
