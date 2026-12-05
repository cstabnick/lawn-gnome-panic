Epic: FX15 wave 1 (the Unmown)
Depends on: none (foundation done)
Worker: Sonnet (dressing)

(Paste `_env.md` here.)

## Goal
Oldroot Wood becomes a wood, and the Wood Hide frames its cutest vignette (review G6#9; decision D16). Today 34 trees
stand over 220 x 300 m (one per 1,900 m²) and the Wood Hide at (-1700, -1330) "looks north into Oldroot Wood" at open
meadow 80 m away. Lore: "big trunks, logs, moss and ferns... the Unmown's quietest corner".

## Read first
- `games/gnome-theft-auto/src/unmown/vignettes.ts` (the file you change): `buildUnmownVignettes` builds the six story vignettes, Oldroot Wood (WOOD rect, 34 trunks, 40 logs/moss/ferns) and the Long Meadow scatter; `clearSpot`, `trailDist`, `placePieces`.
- `games/gnome-theft-auto/src/unmown/clearings.ts` (read only, the lead's contract): OLDROOT is now x -1800..-1540, z -1730..-1360 (the south edge pulled to -1360); CLEARINGS has the moved `fairy-ring` (-1695, -1400) and `ranger-hat` (-1622, -1366), LONG_MEADOW, MOWER_STRIPE. Another worker (U1) grows a tall-grass field everywhere outside OLDROOT and outside CLEARINGS, so you do not need to place meadow grass.
- `games/gnome-theft-auto/src/unmown/hides.ts` (read only): the Wood Hide now looks at (-1695, -1400), the fairy ring.
- `games/gnome-theft-auto/src/living/place.ts`: `placePieces(scene, boxes, pieces, name)` (culled batches; pieces with colliders push boxes), `Piece` fields (id, x, z, yaw, scale, lift, tint).

## Change (only `games/gnome-theft-auto/src/unmown/vignettes.ts`)
- Use OLDROOT and CLEARINGS from `./clearings` instead of the local WOOD and MEADOW rects and the hard-coded fairy-ring and hat spots.
- Fairy ring (vignette 6): move to the `fairy-ring` clearing (-1695, -1400): ten toadstools round the tiny chair, as now, in a sunlit clearing about 12 m across ringed by the biggest trunks.
- The ranger's lost hat (vignette 5): move to the `ranger-hat` spot (-1622, -1366), on a bramble at the wood's new south edge.
- Oldroot Wood: about three times the trunks (around 100; tune for perf - they are batched per cell; keep trunk colliders as now), denser near the middle, with two or three small clearings (one is the fairy ring). Mix `giant-oak`, `island-oak`, `broadleaf-tree` with some leaning or fallen ones, scales 1.2-2.
- Undergrowth between trunks (no colliders except logs if they already have them): `fern-clump`, `giant-fern`, `moss-clump`, `fallen-log`, `flowering-bush` (bramble), toadstools near logs; several hundred pieces, thicker at the wood's edges so the edge reads as an edge from the meadow.
- The Wood Hide's view: keep a corridor 8 m wide from the hide (-1700, -1330) to the fairy ring free of trunks and of anything taller than 0.6 m, so the window frames ferns, then the clearing with the ring.
- Keep the trail (`LOOP`, which passes through the wood's east side) clear as now (`clearSpot`).
- Long Meadow scatter: keep the wildflower patches (they show between the tall grass), drop the ankle-high `grass-tuft` pieces there (the field replaces them).
- Vignette check against the tall grass (D16): the HOA survey "swallowed by grass" stays where it is (the field grows round it); lift the hat so it sits on top of the tripod head and still shows (about 1.4 m). The mower's tall grass in front stays.
- Do not change `unmownPeople()` positions or `besideTrail`.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/unmown src/living` passes (or only fails in files another worker owns: say which).
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your file.
- Shots (FX15/U2/): `wood:-1700,-1338,3.1416` (from the hide: a wood edge, ferns, the clearing and the ring), `wood-in:-1680,-1480,3.1416` (inside: trunks, logs, ferns), `wood-edge:-1620,-1340,3.1416` (the hat on its bramble), plus one 390x844. Compare with `FX15/before/wood.png`.

## Out of scope
`tallGrass.ts`, `clearings.ts`, `hides.ts`, `marsh.ts`, `trails.ts`, `living/config.ts`, the ground paint.
