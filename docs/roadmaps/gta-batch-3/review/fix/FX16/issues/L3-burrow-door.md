Epic: FX16 wave 1
Depends on: none
Issue: L3 (Sonnet: needs taste; iterate on screenshots)

(Read `docs/roadmaps/gta-batch-3/review/fix/FX16/issues/_env.md` first: environment and rules.)

## Goal
The Burrow Door (the moles' front door on the surface, east face of a grassy mound at (-1000, 300)) looks dug-in and lived-in: the timber porch sits INTO the mound with earth cheeks either side, stones and roots ring the door, the dome has tufts and flowers, there is a tiny mole-height letterbox and a boot scraper, and a trail of molehills runs off north toward the golf course ("the mole by the ninth green").

## The finding (G6#21, editor's text)
The door frame is a square timber box that sticks out of the side of a smooth, low-poly dome. Its side faces show, and nothing (grass, stones, roots) blends the joint. The mound itself is a bare green dome on a flat lawn. Fix: sink the porch into the mound (or add earth cheeks either side), and ring the door with stones and roots. Add tufts and flowers on the dome, a tiny mole-height letterbox, a boot scraper and molehills trailing off toward the golf course.

## Read first
- `games/gnome-theft-auto/src/societies/loamdeep/door.ts` (122 lines): `buildBurrowDoor(scene, boxes)`; the mound is the `burrow-mound` prefab at (mx, mz) yaw E sunk 0.3, the door is `burrow-door-round` at (-994.6, ground, 300) yaw E. Everything static goes in `statics` → `buildStaticCells`.
- `games/gnome-theft-auto/src/societies/config.ts` lines 107-125: `BURROW_DOOR` (`mound { x: -1000, z: 300, r: 5.5, h: 2.6 }`, `door { x: -993.5, z: 300 }`, `molehills`, `nubbin`). Read only: do not edit config.ts; put new coordinates as constants in door.ts.
- `packages/prefabs/src/catalog/gta-loamdeep.ts`: the `burrow-mound` and `burrow-door-round` prefabs (find them with grep): learn the mound's shape and where the door's porch box sits relative to it. Do NOT edit the prefab file; dress around it in door.ts.
- `games/gnome-theft-auto/src/societies/loamdeep/surface.ts`: Nubbin and the peeking mole (read only unless you need to move the peeking molehill; you own it too).

## Prefabs you may use
`stone-chunk`, `stepping-stone`, `stone-cairn`, `grass-tuft`, `wildflower-patch`, `flower-bed`, `fern-clump`, `mole-hill`, `timber-log`, `root-bundle`, `mailbox` (already the LOAMDEEP POST), `marram-grass`, `ornamental-grass`, `deku-root-pillar` (check it looks like a root first), `rolled-doormat-pack`. For the boot scraper and the tiny letterbox, if no prefab fits, build them from existing ones (a `mailbox` scaled to 0.35 m tall on its own short post reads as a mole-height letterbox; objects must be prefabs, not hand-built meshes, so for the boot scraper use a small flat `stepping-stone` beside a `rolled-doormat-pack`, or skip the scraper and say so). Check how big each prefab is with `prefabBox(id)` from `../../homes/pieces`.

## Change (only `societies/loamdeep/door.ts`, `societies/loamdeep/surface.ts`, and a new `door.test.ts` next to them if useful; `door.test.ts` exists: keep it passing)
1. Earth cheeks: two mound-coloured earth shoulders either side of the porch that hide its side faces: e.g. two `burrow-mound` prefabs scaled down (about 0.35-0.45 of the mound) placed just north and south of the porch, pushed into the main mound, or smooth dome meshes (architecture is allowed for ground shapes: a half-sphere `MeshLambertMaterial` in the mound's grass colour, read the colour from the prefab file) so the porch looks set INTO the hill. Optionally a low earth lip over the porch top.
2. Stones and roots round the door: an arc of 7-11 `stone-chunk`s (varied scale and yaw, sunk a little) round the door frame at ground level, and 3-5 pale roots curling out of the mound beside and above the door (`root-bundle` or thin root prefabs).
3. Tufts and flowers on the dome: 10-16 `grass-tuft` / `wildflower-patch` / `fern-clump` set ON the mound surface (compute y from a dome profile: for a point at distance d from the mound centre, `y = ground + h * sqrt(max(0, 1 - (d/r)^2)) - 0.3` sink; check the mound prefab's real height and radius and match them), more at the base where it meets the lawn so the join blends.
4. A tiny mole-height letterbox by the door (separate from the LOAMDEEP POST mailbox, which stays): about 0.35 m tall, with a little plate "LETTERS (SMALL)" or similar in the voice. A boot scraper (or the doormat roll) by the step with a plate "SCRAPE BOOTS. MOLES: SCRAPE PAWS. GNOMES: SCRAPE BOTH, TO BE SAFE." if it fits.
5. Molehills trailing off: 8-12 extra `mole-hill`s in a wandering line from the mound north-west toward Hedgeworth Links' east fence (the course's east fence is at x about -1001, z 410..974: head from (-1003, 292) toward (-1006, 400), spacing 6-10 m, slight zig-zag), no colliders. Keep the existing five molehills.
6. Keep every existing sign, plate, the post box, the lamp, the picnic and the spade vignette, Nubbin and the colliders. The door spot (x -993.5) must stay reachable: nothing solid within 1.2 m of (-993.5, 300) and the path east of the door clear. Nothing you add is solid except the letterbox post if you want (push a small `Box` into `boxes`).

## Look and iterate
`node tools/gta-shots.mjs http://localhost:5546/ docs/roadmaps/gta-batch-3/review/shots/FX16/L3/ burrow:-982,302,-1.5708 burrow-close:-988,300,-1.5708 burrow-side:-992,312,-2.6 trail:-1000,330,3.1416 --size 960x600 --wait 8`, once before you start (name them `before-...`), then after each pass. Iterate until the porch looks dug into the mound, the joint is blended and the dome has life.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/societies/loamdeep/` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no error in your files.
- Screenshots as above.

## Out of scope
`societies/config.ts`, prefab files, `moleman.ts` (issue L1), `interior.ts`, `hallsEast.ts`, `hallsWest.ts` (issue L2), every other file.
