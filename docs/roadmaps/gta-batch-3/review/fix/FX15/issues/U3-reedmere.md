Epic: FX15 wave 1 (the Unmown)
Depends on: none (foundation done: the Reedmere Hide has moved to the shore)
Worker: Sonnet (dressing)

(Paste `_env.md` here.)

## Goal
Reedmere reads as a reedy marsh and its hide looks over water (review G6#10). The editor found the hide 55 m from the
water with its window framing a trail and lawn, and the marsh "a flat water plane with sparse reeds".

## Already done by the lead (do not redo)
- The Reedmere Hide moved to the north shore: `UNMOWN_HIDES[0]` in `src/living/config.ts` is now (-1070, -1597), and
  `src/unmown/hides.ts` aims its slot at (-1160, -1665), north-west over the water. The site marker moved in
  `src/data/levels/the-unmown.level.json`. `src/unmown/marsh.ts` `HIDE` now reads `UNMOWN_HIDES[0]`.
- Another worker (U1) grows a tall-grass field round the marsh (not on water or within 2 m of the water rectangle, not
  within 9 m of the hide, not on the trail or boardwalk). You own the reeds and the water's edge.

## Read first
- `games/gnome-theft-auto/src/unmown/marsh.ts` (yours): `planReeds` (170 clumps in a ring 8 m inside to 6 m outside the water edge), `buildReedmere` (boardwalk, platform, reeds via `buildStaticCells`).
- `games/gnome-theft-auto/src/unmown/clearings.ts` (read only): MARSH_WATER x -1260..-1040, z -1705..-1605; CLEARINGS `birdwatchers` (-1180, -1590).
- `games/gnome-theft-auto/src/unmown/trails.ts` (read only): REEDMERE_BOARDWALK trail polyline [(-1300,-1460), (-1200,-1520), (-1100,-1560), (-1000,-1520), (-900,-1560)], 3 m wide.
- `packages/prefabs/src/catalog/gta-preserve-trail.ts` (`reed-clump`, `bulrush-clump`, `marsh-boardwalk-deck`), `lily-pad` (grep the catalog), `packages/prefabs/src/catalog/gta-wild-reedmere.ts` (yours, empty).

## Change
- `games/gnome-theft-auto/src/unmown/marsh.ts`:
  - Densify the reeds: a continuous band 3-6 deep along the water's edge (both just inside and just outside), about three times today's count at the edge, thinner further out; a few reed islands in the open water; keep the boardwalk (`distToBoardwalk` >= 3) and the birdwatchers' clearing clear.
  - The hide's view: no reed taller than 0.8 m in a corridor 10 m wide from the hide (UNMOWN_HIDES[0]) toward (-1160, -1665) for the first 25 m; reeds frame it on both sides (so the window looks through a gap in the reeds at open water).
  - A way to the hide: a duckboard spur (`marsh-boardwalk-deck` pieces laid on the ground, following `heightAt`, with walkable rooftops like the boardwalk's if the deck sits above the ground, or flat on the ground with no rooftop if it sits within 0.15 m) from the REEDMERE_BOARDWALK trail to the hide's back door (the hide's back is the side away from the water, local -z of its yaw; its door gap is in the back wall). Or a mown gravel/earth path ribbon on a draw layer if decks look wrong. Check with a shot that the player reaches the door.
  - Lily pads (`lily-pad` prefab) in clusters on the water near the reeds (at the water surface: `waterAt(x, z)?.surface` from `src/terrain.ts`), several clusters in view of the hide.
  - A heron standing in the shallows in view of the hide (and one more somewhere along the boardwalk). If no prefab fits (check the catalog for a heron; `stone-heron` is a garden ornament, fine only if it reads as a live bird), add `grey-heron` to `gta-wild-reedmere.ts` (a grey bird about 0.9 m tall, long neck in an S, dagger bill, long legs, a black crest stripe; parts as in neighbouring catalogs), and run `npx vitest run packages/prefabs`.
- `packages/prefabs/src/catalog/gta-wild-reedmere.ts`: any new prefab.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/unmown src/living src/sites.test.ts` passes (failures only in files another worker owns are fine: say which); `npx vitest run packages/prefabs` passes if you added a prefab.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/U3/): `reedmere-hide:-1068,-1595,-2.2` (from inside the hide: water, reeds framing it, lily pads, the heron), `boardwalk:-1100,-1580,3.1416` (a reedy marsh), `hide-path:-1040,-1560,-2.5` (the way to the hide), one 390x844. Compare with `FX15/before/reedmere-hide.png`, `boardwalk.png`.

## Out of scope
`hides.ts`, `living/config.ts`, `vignettes.ts`, `tallGrass.ts`, `clearings.ts`, `trails.ts`, the level JSON.
