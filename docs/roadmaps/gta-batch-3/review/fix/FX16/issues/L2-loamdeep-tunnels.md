Epic: FX16 wave 1
Depends on: none (new prefabs from issue P2 land in parallel: guard every new id with `getPrefab`)
Issue: L2 (Sonnet: needs taste; iterate on screenshots). Priority: MUST (D58).

(Read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first: environment and rules.)

## Goal
Loamdeep (the moles' town, one big interior) has a visible warm earth ceiling with roots hanging from it, and its entry tunnel is arched with timber props every few metres, lit by warm mole lamps in pools of light, with a woven runner on the floor. No black void above the walls, and no gaps where you see over a wall into the next hall.

## The finding (G6#15, editor's text; decision D58 row "Elevated undersides as black voids")
The tunnel is two vertical brown planes with no ceiling in view: black above the walls, and gaps where you see over a wall into the next hall. Lore: "warm, tidy... ceilings low for a gnome and just right for a mole". Fix: add a visible low ceiling (warm earth colour, roots hanging) and make the walls meet it. Arch the tunnel with timber props every few metres. Use more `mole-lamp-lit` with warm pools of light. Lay a woven runner on the floor. D58: "an emissive floor on underside materials (done in FX01: `undersideMat`), plus tunnel and deck lamps" - here: the Loamdeep ceiling, props and lamps.

The lead's before shot: `docs/roadmaps/gta-batch-3/review/shots/FX16/before/int-loamdeep.png` (read it): flat brown walls, a near-black ceiling, and on the right a gap showing a far hall.

## Read first
- `games/gnome-theft-auto/src/societies/loamdeep/interior.ts` (42 lines): the interior def (`theme: 'burrow'`, `kit.room({ theme: 'burrow' })`, size 104 x 90 x 4 m from `LOAMDEEP.size`).
- `games/gnome-theft-auto/src/societies/loamdeep/earth.ts` (219 lines): everything not a hall or tunnel is solid earth: invisible 2 m colliders, a dark "top" plane at floor level (y 0.03) over the solid, and earth faces (height h = 4) facing OUT of the solid into the open floor (FrontSide, so a camera standing inside the earth sees through them).
- `games/gnome-theft-auto/src/societies/config.ts` lines 139-200: `LOAMDEEP` (`halls`, `tunnels` rects; the entry tunnel is x -2..2, z 26..45; the exit door at (0, 44.6) facing north; `lamps` of the three lamp tunnels: the Lamplighter job owns those positions - do not put lamps exactly there). Read only.
- `games/gnome-theft-auto/src/societies/loamdeep/hallsWest.ts` and `hallsEast.ts`: hall dressing; the "Galleries: lamps" sections. You own both: add to them.
- `games/gnome-theft-auto/src/undersides.ts`: `undersideMat(color, params?)` - an emissive material for downward-facing surfaces (glow updated by day/night). Use it for the ceiling.
- `games/gnome-theft-auto/src/interiors/kit.ts` lines 90-180 (`room()`: the ceiling is a single plane at h with a 6 m lip, coloured from the theme's `ceiling` with 0.4 of its own colour as emissive; burrow theme ceiling 0x3a281c reads black) and `games/gnome-theft-auto/src/interiors/ceiling.ts` (the foot camera stays 0.3 m under the room's ceiling height: 3.7 m here).

## Prefabs you may use
Existing: `mole-lamp-lit`, `mole-lamp`, `tunnel-lamp`, `root-arch`, `root-bundle`, `timber-log`, `moss-rug`, `lamp-oil-barrel`, `root-crate`. New from P2 (guard with getPrefab): `timber-prop-arch` (two posts and a beam, about 2.9 wide x 2.95 tall at prefab scale; place with `size` so it spans a 4 m tunnel: `{ size: 3.9, solid: false }` - check its real proportions with `prefabBox('timber-prop-arch')` from `../../homes/pieces`), `hanging-roots` (roots that hang from a ceiling, about 0.95 tall at prefab scale: place with `y: 4 - height` so the clod touches the ceiling, `solid: false`), `woven-runner` (a flat rug 1.2 x 2.6, tint russet).

## Change (only `societies/loamdeep/interior.ts`, `earth.ts`, `hallsWest.ts`, `hallsEast.ts`, and tests next to them)
1. Ceiling: give the room a warm earth ceiling that reads (not black): in `interior.ts` call `kit.room({ theme: { ...<burrow colours>, ceiling: 0x6a4a32 } })` (copy the burrow theme's floor/wall/trim/light from `games/gnome-theft-auto/src/interiors/registry.ts`: `{ floor: 0x4a3324, wall: 0x5e4030, trim: 0x8d6e4a, ceiling: 0x3a281c, light: 0xffd59a }`) and/or add your own ceiling planes over every hall and tunnel rect just under the room ceiling (y = h - 0.02, facing down, `undersideMat(0x6a4a32)`), so the camera looking up always sees warm earth. Add roots: `hanging-roots` every 3-5 m along every tunnel and scattered in the halls (randomised with a seeded rnd like earth.ts's `rnd`, deterministic), plus a few `root-bundle`s.
2. Walls meet the ceiling: the earth faces are already h = 4 tall; make sure they visibly meet the ceiling (no gap, no black band; add a darker earth cornice strip along the top of each tunnel wall if it helps the read).
3. The gaps: find out with screenshots why the before shot shows a far hall over/through the right wall (likely the follow camera standing inside solid earth near the room's south edge, looking across the earth "top" planes, or an open seam). Fix it in the files you own: e.g. put the earth "top" planes at ceiling height instead of floor height (a lid over the solid earth, facing up AND a face down, earth colour, so from inside the earth nothing beyond shows), extend the entry tunnel's side walls south past the exit door to the room edge, or add back-faces where the camera can stand. Whatever you do must not hide the player: the camera follows behind the player and may stand inside the earth in narrow tunnels; it must still see the player and the tunnel ahead.
4. The entry tunnel (x -2..2, z 26..45): a `timber-prop-arch` every 3 m from z 43 to z 28 (yaw 0 so the beam spans x), the woven runner down the middle (`woven-runner` pieces end to end, z 27..44, `solid: false`), and warm lamps: a pair of `mole-lamp-lit` on the wall posts every 6 m at y 1.6 (alternating sides), so there are pools of warm light. Keep the exit door, its "Leave Loamdeep" spot and the arrival clear (nothing solid within 1.5 m of (0, 43)).
5. The galleries and rises (`westGallery`, `eastGallery`, `northWest`, `northEast`, `mothersNorth`, `westRise`, `eastRise`): `timber-prop-arch` every 5-6 m (turned to span the tunnel: yaw PI/2 for tunnels running along x), more `mole-lamp-lit` where there are none (not at the `LOAMDEEP.lamps` positions, which belong to the Lamplighter job), hanging roots.
6. Keep everything else in the halls (spots, signs, npcs, jobs). Nothing solid on any spot (`LOAMDEEP.spots`) or on the walking line of a tunnel (props are `solid: false`).
7. Tests: the existing `hallsEast.test.ts`, `hallsWest.test.ts`, `earth.test.ts`, `runtime.test.ts` keep passing; add a test that the entry tunnel has at least 5 timber props and at least 4 lit lamps (count kit puts by id: see how the existing hall tests count placements).

## Look and iterate
`node tools/gta-shots.mjs "http://localhost:5546/?interior=loamdeep" docs/roadmaps/gta-batch-3/review/shots/FX16/L2/ int-loamdeep:0,0,0 --size 960x600 --wait 10` (you arrive at the exit door in the entry tunnel, facing north) and once at `--size 390x844`. For other halls you cannot pick a spot inside an interior with `at`; the entry shot is the re-check. Iterate until the entry tunnel reads as a warm, propped, lamplit mole tunnel with a ceiling, no black void and no gap. Performance: lamps are `mole-lamp-lit` prefabs built with `lights: false` (no real point lights): fine.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/societies/loamdeep/ src/interiors/entryView.test.ts` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no error in your files.
- Screenshots as above.

## Out of scope
`moleman.ts` (issue L1), `door.ts` and `surface.ts` (issue L3), `societies/config.ts`, `interiors/*`, prefab files, every other file.
