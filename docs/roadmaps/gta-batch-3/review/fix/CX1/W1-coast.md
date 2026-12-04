Epic: CX1 epic 1 (regions). Issue W1: the coast (south-shore).
Depends on: none (foundation committed).

Read `docs/roadmaps/gta-batch-3/review/fix/CX1/_common.md` first (environment, helpers, how to fix, checks).
Your id for report files: `w1`. Regions: `south-shore`.

## Goal
Nothing solid-looking on the coast (Saltbucket beach, dunes, boardwalk, pier, beach scenes) can be walked or driven
through. Coverage report for south-shore: 0 uncovered (bar requested allow entries).

## Files you own
`src/coast/**` (dunes.ts, beachScenes.ts, sign.ts, boardwalk.ts, deckKit.ts, stalls.ts, pier.ts, promenade.ts, ... and
their tests). Nothing else.

## Known uncovered (first audit, 348)
- `dune-fence:instances` (166): `dune-fence` x166 via `buildPrefabInstances` in `src/coast/dunes.ts` (~line 196). Thin
  fences: give each a collider (`propColliders` on its placement, or a thin box/rounds along it). Keep gaps in the fence
  line where paths cross (look at the placement loop).
- `coast-sign` (50): hand-built sign meshes (`src/coast/sign.ts`) and `home-plate` name plates on posts: posts get a
  small round collider; boards above 1.0 m need nothing.
- `beach-scene-*` (about 80 things: deck-chair, beach-umbrella, lifebuoy-post, wooden-post, pier-post, walnut-dinghy,
  rowing-boat, driftwood-pile, fishing-winch, hung-net, oar-pair, windbreak, groyne, bucket-and-spade, rock-pool,
  sandcastle, towel-line, wreck-rib, x-marker-post, saltcut-daymark, bird-gull, ...): `src/coast/beachScenes.ts`
  `buildBeachScenes(scene, _boxes)` ignores its boxes today. Use `placementOf` / `propColliders` per placed prefab.
  Judgement: a beach umbrella collides only on its pole (propColliders does that); a hung net, towel line, beach ball,
  bird-gull and bucket-and-spade are small or soft: request allow entries if they should stay walk-through; rock pools
  are walked into (allow).
- loose prefab groups at top level: deck-chair x8, park-bench x7, beach-umbrella x4, sandcastle x4, bucket-and-spade x4,
  windbreak, towel-line, beach-ball, ship-anchor, giant-spade, chalk-tour-board, wicket-sign, home-plate — find their
  builder in `src/coast/` (grep the id) and collide them the same way.
- `boardwalk-pierSkirt|7`, `boardwalk-step|7`, `boardwalk-silverX|8`, `giant-bucket-rim-arc` (2): pier skirts and steps
  are walk-on structure: the deck is walked on, stairs climbed; only add a collider where a wall stands at walk level.
  Request allow entries for the rest with a reason.
- Spokewheel (`src/coast/spokewheel.ts`): G3 finding 17 says the stand legs have no colliders (cars drive through):
  add four leg colliders.

Pre-existing test failures (not yours unless in the coast): stages canal-raft, chapel-van, long-shelf-steps,
rootwell-field-tower, m56-underspan-night, cafe-pardon-terrace; quests spot-in-collider at (1110,-276.5), (55,223),
(1265,-224), (-298,-132.5), (220,325), (198,337.5); easter egg acorn-farm-4.

## Done when
See _common.md "Checks", plus `npx vitest run src/coast/` passes.

## Out of scope
Every file outside `src/coast/`. The foundation files listed in _common.md.
