Epic: FX15 wave 3
Depends on: none (U1's `buildGrassField` is merged)
Worker: Sonnet (landscape dressing, taste)

(Paste `_env.md` here.)

## Goal
The open country between the west set pieces stops being hundreds of metres of identical mown lawn (review G6#22;
decision D16, should). "The wild should get wilder the further west you go." The user called the west "the wild" and
wants the world to feel hand crafted.

D16 (final), west of Trellisdown: hedgerows and dry-stone walls following the land; copses, stiles and field gates;
unmown field margins; a lone oak with a bench; a deer pond; (hunter camps into copses: another worker, W2); mow stripes
fading out west of x -1000.

## The ground (west-estates region, world coordinates)
- Region x -1400..-900, z -900..900. The west world edge has a board fence near x -1400.
- Roads (keep 4 m+ clear; use `roadDist(x, z)` from `src/living/place.ts`): `west-band` along x ~-950 (north-south, the whole region); `vineyard-lane` along z ~-31 from x -966 to -1400; `wicket-north-approach` along z ~-500 from x -950 to -1400; the Unmown road from (-950, -950) to (-1400, -1020).
- Reserved sites (keep 6 m+ clear; `reservedRects()` from `src/sites.ts` gives them all): vineyard x -1290..-990, z -280..-60; mansion (Brassknock) x -1210..-1090, z -10..90; cult-camp (Wader's Rest) x -1220..-1040, z -730..-550; mole-entrance (-1000, 300) 30 x 30; golf-yard (Hedgeworth) x -1360..-1000, z 410..974 (stay out of it entirely).
- Espalier End hamlet centre (-1080, -420), radius 75 (stay out).
- Hunter camps: `CAMPS` from `src/country/camps.ts` (read at build time; another worker may move the west ones by up to 40 m): keep 18 m clear of each.
- The deer herd `herd-west-estates` grazes round (-1290, -640) with a 45 m leash (`src/critters/countryside.ts`; D20: the deer stay as they are).

## Read first
- `games/gnome-theft-auto/src/country/westCountry.ts` (yours, a stub; keep the signature `buildWestCountry(scene: THREE.Scene, boxes: Box[]): void`).
- `games/gnome-theft-auto/src/living/hamletEspalier.ts` or `src/unmown/vignettes.ts`: examples of a pure plan + `placePieces` (culled batches, colliders).
- `games/gnome-theft-auto/src/unmown/tallGrass.ts`: `buildGrassField(scene, clumps, name)` and `GrassClump` (x, z, yaw, h, kind 0/1/2) for the unmown margins (same look as the Unmown's long grass, instanced, cheap).
- `games/gnome-theft-auto/src/landforms/westEstates.ts` (read only) and `src/terrainMesh.ts`: find where the "mow stripes" in this region come from (ground texture, paint, a decal?). Report what you find; do not edit those files.
- Prefabs: `hedgerow`, `hedge-wall`, `dry-stone-wall` / `drystone-wall` / `stone-wall`, `stone-stile`, `wicket-gate` / a field gate (add `field-gate` to `packages/prefabs/src/catalog/gta-wild-country.ts` if none fits: a five-bar wooden farm gate between two posts), `giant-oak`, `broadleaf-tree`, `round-bush`, `park-bench` / `log-bench`, `reed-clump`, `bulrush-clump`, `lily-pad`, `fallen-log`, `wildflower-patch`.

## Change
- `games/gnome-theft-auto/src/country/westCountry.ts`: `export function planWestCountry(): Piece[]` (pure, deterministic) and `buildWestCountry`:
  - Field boundaries: hedgerows and dry-stone walls in long, slightly wavering runs (not ruler-straight: follow the land, bend a little every 10-20 m), dividing the open ground into a handful of irregular fields; some runs of hedge, some of wall, the walls more to the west (wilder), a few gaps; their colliders as thin boxes.
  - A few stiles (`stone-stile`) and field gates where walls/hedges cross a likely walking line.
  - Copses: 4-6 copses of 6-15 trees with bushes and a log at their feet, in field corners and on rises.
  - Unmown field margins: strips 2-4 m wide of long grass along the inside of hedges and walls, via `buildGrassField` (heights 0.6-1.2 m here, not the Unmown's 1.2-2), plus wildflower patches; denser the further west.
  - A lone oak in the middle of one field with a bench under it facing a view (the vineyard hill or the sunset west).
  - The deer pond: a small irregular pond about 15-25 m across near the herd's range (outside its 45 m leash centre so the deer walk to it): a flat water-coloured disc on its own draw layer (`flatLayer(..., LAYER.area)` or similar, following `heightAt`) with reeds, bulrushes and lily pads round it and a muddy margin decal. It is scenery only (no swimming), so no water body is needed.
  - Keep all of it out of the roads, sites, hamlet, camps and the golf yard (above). Budget: GR9 allows at most +15% phone frame time in the region; batch everything with `placePieces`/`buildStaticCells`, keep piece counts in the low thousands.
- Mow stripes west of x -1000: if they come from something you cannot edit, report where (the lead decides); do not edit other files.
- `packages/prefabs/src/catalog/gta-wild-country.ts`: new prefabs, if any; `npx vitest run packages/prefabs`.
- `games/gnome-theft-auto/src/country/westCountry.test.ts` (new): the plan is deterministic, no piece within 4 m of a road, inside a reserved site, the hamlet circle, the golf yard, or 18 m of a camp.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/country/westCountry.test.ts src/country` passes; prefabs tests pass if you added any.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/W1/): `vine-far:-960,-170,-1.5708`, `deer:-1250,-640,-1.5708` (the pond), `west-fields:-1000,-850,-1.5708`, `west-south:-1000,250,-1.5708`, `oak:` at your lone oak, one 390x844. Compare with `FX15/before/vine-far.png`.

## Out of scope
`camps.ts`, `campsBuild.ts` (W2), every other country file, `landforms/*`, the ground paint.
