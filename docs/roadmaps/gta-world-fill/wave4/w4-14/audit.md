# W4-14 audit: bikes and open ground in Pardonlin

Taken before any change, from `npx vitest run src/pardonlin/openAreas.probe.test.ts --silent=false` (with `AUDIT_BASE=1`
for the town before the planting).

## (a) Cyclists

- 7 cyclists, all in `src/pardonlin/life.ts`: each rides in along a street to the Hatwheel, round it 1-3 times and out
  along another (`buildRide`, `ringSpokes`, `CYCLE_OFFSET` 4.3 m from the road centre line).
- None in `src/ambientGnomes.ts`, `src/traffic*.ts`, `pardonlin/crowd.ts` (a baked, standing crowd) or
  `pardonlin/townsfolk.ts` (gnomes at windows and doors). No cyclist rode any street but the eight that meet the Hatwheel.
- Parked bikes: 500 `euro-bike-rack` props in the plans already, but none planned per shop front.

## (b) Open ground

An open area is an empty circle wider than 12 m (radius over 6 m), clear of every building footprint, solid prop, tree
(crown 2.5 m), road edge, footpath edge, the river (12.5 m from its centre line) and water. `openAreas.ts` measures it
on a 2 m grid over the whole town strip (x -1795..-1400, z -900..1100).

- Before: 1089 open areas (radius capped at 24 m for the count; the biggest hold circles of 100 m or more). About
  319,000 m2 of grid cells had an empty circle wider than 12 m.
- By district (where the circle centre fell, rough): the Jardin and the Basin 343, the Left Bank 271, no district 254,
  Teacup Row and the Quays 144, the Old Town 77.
- "No district": the town strip had gaps no district owned (z -540..-460 either side of the Quays, z -52..-8 round the
  Hatwheel, the Left Bank's south end, the far corners of the Basin). They are now the `FILL_STRIPS` in `layout.ts`.
  The districts themselves (`DISTRICTS`) are unchanged, so signs, townsfolk and talkers do not move.
- Most of the open ground was the outer ring of the Left Bank, the Jardin's outskirts and the south end: grass the
  biome scatter does not plant in town (`biomes.ts` allows trees only in the Jardin, the south and along the quays).

## (c) Bike prefabs

- `push-mower-bike` (`packages/prefabs/src/catalog/lawn-prix.ts`): what the existing cyclists ride. Reused for all 47.
- `bike-rack`, `euro-bike-rack` (three hoops and a leaning bicycle), `bike-shed`, `dirt-mower-bike`. `euro-bike-rack` is
  the one the shop fronts get.
- No new prefab was needed.

## After

- 0 open areas over 12 m (`openAreas.test.ts`).
- 47 cyclists: 7 ring riders and 40 street riders on the right-hand cycle lane of every Pardonlin road, both ways, cut
  where a road crosses the Thymes.
- 3652 planted pieces (`fill.data.ts`): 2313 plane-tree groves (tree and, on half, a bench), and 1339 flower-bed
  courts, bike courts (three racks, a tree and a bench), fountain squares and box-hedge parterres.
- A bike rack at every shop front (`SHOPFRONT_IDS`): beside the door, or against the side wall where a footpath runs
  past the front.
