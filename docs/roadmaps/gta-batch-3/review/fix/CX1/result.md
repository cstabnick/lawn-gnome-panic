# CX1 result: collision audit of every new area (L126)

User: "make sure that collision and such work in all the new areas. I don't want to walk through objects."

## What was built

- **`src/solidProps.ts`**: a prop's collider is built from its own geometry. The collider covers what a 1 m gnome's body touches: every triangle between 0.15 and 1.0 m above its base, projected onto the ground and rasterised, with enclosed holes filled and open gaps kept (arches, gateways). The result is merged to at most 6 rectangles, or one disc. A rectangle that fills the whole band gets the prop's full height. A quarter-turned prop gets boxes; any other angle gets rows of round colliders.
  - Every static placement goes through `cull.ts buildStaticCells`. At the end of `buildWorld` (`endPropSolids`), each solid-looking placement that the builders left uncovered gets its collider.
  - Some things are skipped:
    - Mowable plants (flora THE GUARD).
    - `WALK_THROUGH` prefabs: reeds, tall grass, weeds, ferns.
    - `KEEP_CLEAR` spots (`src/solidClear.ts`, 36 lines), where a stage mark, a cutscene walk or a quest spot needs the space.
  - Builders call `propColliders` and `placementOf` for props they place by hand.
  - `?solids=0` turns the pass off, for perf comparison only.
- **`src/collisionCoverage.test.ts`** (with `testing/collisionAudit.ts`, `auditWorld.ts` and `collisionAllow.ts`):
  - Lists every solid-looking thing in the built world: static prefab placements, single prefab groups, instanced prefabs, and hand-built meshes split into connected islands.
  - Skips draped ground sheets: roads, decals, ice.
  - Fails unless world.boxes covers at least 60% of each thing's body-band footprint, or a commented allow line says why not.
  - `COLLISION_REPORT=<file>` writes the full list by region and owner.
- **`src/collisionWalk.test.ts`**: the real `player.updateFoot` walks at covered things from four sides, and a ride-on mower capsule (`sweepCapsuleBoxes`) drives at them. Neither may reach the covered footprint. 664 things, 2,180 walks and 893 drives: 0 failures.
- **`src/interiors/collision.test.ts`**: the same audit run on all 21 registered interiors. It also checks that the spawn and every spot are clear.

## Numbers

| | Before | After |
|---|---|---|
| Colliders in world.boxes | 14,405 | 53,870 |
| Solid-looking things without a collider (>= 50% cover; first audit) | 7,959 | 0 |
| Allowed through, each with a reason | n/a | 639: 489 are trees, where the trunk is solid and the branch skirt is brushed past; 150 others across 45 allow and keep-clear lines |

## Per region

| Region | Found uncovered (first audit) | Fixed | Allowed through (why) |
|---|---|---|---|
| Pardonlin (districts, quays, wickets, roundabout islands) | 2,657 (lamp posts, box hedges, railings, troughs, café chairs, queue posts, quay walls) | All by the automatic pass and `pardonlin/quay.ts`. Quay walls have their real height, a water face and a walkable top, and the stairs keep one collider per 0.28 m step. Wicket travellers, sign and suitcases, plus the islands' monument, plinth and signs, are in `wickets.ts` and `roundaboutIslands.ts`. | 14 low quay pieces where the street is within a step of their top; the Hatwheel island suitcase, which is a step on the raised island |
| The coast (Saltbucket, dunes, boardwalk, pier, beach scenes) | 538 | All 166 dune fences, every beach-scene prop, sign posts (`signPostBoxes`), loose benches, chairs and umbrella poles, pirate-ship rope posts, and the giant spade | Boardwalk stair and skirt, the sunk giant-bucket rim. Hung nets, towel lines and gulls get no collider from their geometry. |
| **The Spokewheel boarding platform (G3 N1, round-2 blocker)** | It was a 0.72 m block with no collider. Marram, players and riders who had been set down stood inside it, with only their hats showing. | The stand prefab's deck is now 0.29 m (one step), with a box the gnome steps onto, and its four posts are solid. Riders are set down on top of it (`spokewheelDeckY`), and Marram stands on it (`life.ts`). Tested in `spokewheel.test.ts`. Shot: `shots/CX1/spokewheel-platform.png` | n/a |
| The north (Snowcap, Capwood, Pail Pond, the High Tarn, Pinwheel Ridge, Frostbite) | 983 (snow pines, toadstools, rocks) | Automatic pass; the pinwheel mast plinth; the Birdbath rim (rows of rounds); kiln-shrine snow mounds; the perimeter fence corners | Trees (trunk only); the cable-trench strip; two rim gaps and the ley ramp used by tundra and kiln scenes |
| The east (Rootwell, the Anthill, Rootwell Field) | 517 | Automatic pass, including FX14's bins, coal chutes and bike sheds, which block no door or path. Also mound rocks and grit heaps, sign stakes, the Clod stand faces and the hat pole. | Ant-path ribbons, skid decals, tie-down ropes, and 2 keep-clear spots (anthill-rent visit, field-tower mark) |
| The west and wild (Trellisdown, vineyard and manor, Windfall Croft, Hedgeworth, Wader's Rest, Loamdeep, the Unmown, hunter camps, west country) | 738 + 1,159 (Unmown) | Automatic pass (giant oaks, logs, toadstools, waymarkers, hides). Also the Burrow Door skirt ring, porch cheeks, lamp and spade; the espalier washing lines; the rose arches, with posts only so they stay walkable; the press-house front walls; the vineyard sign; and fallen logs. | Tall grass, reeds, weeds and ferns (`WALK_THROUGH`, FX11/13/15 rulings); the Underspan chute |
| Turfton additions (Founders' Green, the Underspan, Drainpipe Court, building sites, the Double Pot) | 44 at first (the 487 turned out to be old Turfton) | ~400 mushroom street lamps get a round (it drops when a lamp is knocked over). Also amphitheatre tiers 2 and 3, park bushes, the velvet rope, the sandwich board, greenhouse and warm-light poles, culvert wing walls (now turned with their portal), and skyway-site cones, planks and signs. | Amphitheatre tiers 0 and 1 (stage marks stand on them); the downtown culvert bollards; 13 lamps and poles kept clear for stage walks; skyway decks, rails and barriers; crack dressing on viaducts; bridges and the wharf (parapets collide) |
| Interiors | n/a (not built with the world) | 12 interiors fixed: chairs, lamps, boards, book piles, tables, a cello, rope posts, ring posts, and idle Burrowfolk bodies. The townhouse spawn moved out of Reginald, and a cocktail table was removed from the comedy club stair landing. | Wall signs; manor curtains; Loamdeep walkers (they move); the dig faces, which have dig spots in front of them |

## Fixed, partly, carried over

- L126 collision audit: **fixed**. The coverage test passes with the allow list above, the walk probe passes, and the interior audit passes.
- G3 N1 Spokewheel platform: **fixed**. Shot: `docs/roadmaps/gta-batch-3/review/shots/CX1/spokewheel-platform.png`.
- G3 #17 Spokewheel leg colliders: **fixed**. They were already present; the platform posts are new.
- **Carried over**: the stage and cutscene spots that now need `KEEP_CLEAR` would be better with their marks moved a little off the props. That work is in quest and cutscene files, so it is left to the story owners (FX22 and later).

## Checks

- The coverage, walk-probe and interior collision tests pass.
- `npm test -w games/gnome-theft-auto`: 6,173 tests pass. The one failure, `races.sim` `race-fizz-cup-final`, was a 60 s timeout under load; rerun alone, the file passed 14/14.
- `npm test -w packages/prefabs` passes (the spokewheel-stand prefab changed).
- `layout.golden.json` was regenerated on purpose, as this brief agreed (colliders added).
- `bash tools/smoke.sh http://localhost:5526/ gta-gnomlet`: SMOKE OK.
- `npm run zfight`: "no three.js render seen", twice. Recorded here and skipped; the only scenery change is the thinner platform deck.
- `npm run quest-sim`: exit 0. The only finding is the known `nc-party` (no relay server in the headless sim).
- `npm run quest-fuzz`: exit 0, 332 runs, 1 bug: `m68-lights-out` sink-vehicle, "Granny did not board at (-142, 62)". It is not caused by CX1: it reproduces with the automatic pass off, and with the only two new colliders near that spot (street lamps at (-137.5, 52.5) and (-137.5, 67.5)) removed. Left for the story owners.
- `npm run build -w games/gnome-theft-auto` passes.
- `node tools/gta-perf.mjs` (phone viewport, default route): the machine is loaded and the numbers are noisy.
  - With the pass on: 8.2-10.6 ms per leg.
  - With `?solids=0` on a later run: 10.9-19.6 ms per leg (slower, so this is load, not the colliders). No regression is visible.
  - World build: 11.0 s on, 10.6 s off (+4%).
  - Two other runs failed: `--cpu 4` timed out loading, and one later run hit a puppeteer protocol timeout. Recorded here and moved on.
- The collision grid (`collide.ts`, 32 m cells) indexes every new collider. Colliders went from 14.4k to 53.9k, at most 6 rectangles per prop.

## Notable decisions

- Solidity comes from the geometry a gnome's body touches, not from the prefab `footprint` field. The pass then handles benches, troughs, railings and hedges without per-instance work. It also keeps arches and gateways open, because only their posts reach the band.
- Trees are covered only at the trunk (489 allowed). A full branch-skirt collider would have made forests impassable walls.
- Where a stage mark, cutscene walk or quest spot stands on a prop, the prop stays walk-through at that spot only (`KEEP_CLEAR`). This avoided editing quest and cutscene files, which FX22 and the story epics own.
- `layout.golden.json` was regenerated because the colliders are a deliberate layout change.
