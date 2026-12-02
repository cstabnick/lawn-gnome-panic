Epic: FX10 wave 2 - G The Grand Wicket's customs gnome and welcome, and proper allotment sheds and folly (G2#22, G2#24, G2#27)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first. It applies in full.

## Goal
Arriving in Pardonlin is a gap in a plank fence with an empty customs hut (the hat-and-stamp prop was "left for a later
pass"). In the Little Gardens, 19 shed slots are yellow post kiosks (`euro-post-booth`), the Jardin's "Romantic Ruin"
folly is a post booth with two ivy walls, and Wilhelmina Marrow stands waist-deep inside a raised bed. After this issue:
a customs gnome stands at the Grand Wicket's hut, stamping hats ("Purpose of visit? Lunch?"), with a hat and a stamp on
the counter; a "PARDONLIN. Pardon?" welcome board stands on the town side; a short queue of two small cars and a few
travellers with suitcases waits at the boom on the Trellisdown side. The allotments have real tinted sheds, the folly is
broken columns and an arch, and Wilhelmina stands on the path facing her marrow.

## Read first
- `pardonlin/wickets.ts` (all: fence at x -1397, gaps at z -500, -30, 1000; customs hut 'customs-hut' at (-1385, gap +
  10) yaw PI, a ~3.2 m booth, front on +z with a raised boom; the Grand Wicket luggage vignette and the "left for a later
  pass" comment), `pardonlin/wicketFolk.ts` (your stub), `pardonlin/crowd.ts` (bake the travellers),
  `pardonlin/town.ts` `buildSignText` (for the welcome board text on a 'euro-poster-board' or a free plaque you stand on
  posts).
- Prefabs to reuse: 'customs-hut', 'lost-suitcase', 'gta-euro-hatch' and 'gta-deux-pots' (small Continental cars, as
  props: build them with `buildPrefab`, not as vehicles), 'top-hat-cafe' or any hat prop, 'pl-hat-stand'; there is no
  rubber stamp prefab: add `pl-customs-stamp` to `gta-pardonlin-sheds.ts` (yours alone).
- `pardonlin/districts/gardens.ts`: the folly ("The folly: a post-booth, two stretches of ivy wall, a statue with no
  head", around line 418), the allotment shed slot (`kind === 1` -> 'euro-post-booth', around line 517), Wilhelmina
  Marrow (resident id 'pl-marrow', "The marrow war", around line 560) and the beds ('allotment-bed', about 2 x 4 m?:
  read its prefab), and its residents list.
- Prefab 'garden-shed' (`grep -rn "id: 'garden-shed'" packages/prefabs/src/catalog/`): check its size against the slot.

## Change
- `pardonlin/wicketFolk.ts` `WICKET_RESIDENTS`: the customs officer at the Grand Wicket, standing at the hut's open side
  facing the road (work out the spot from the hut's yaw and size so he is not inside its collider), name **Ferdinand
  Cachet** (a new name: the lore has no customs officer; report it), idle 'take-notes' or a stamping-like row, bubble
  e.g. "Purpose of visit? Lunch? Good. Hat, please. Stamp. Stamp again. Welcome to Pardonlin." (<= 90 chars). Two
  travellers in the queue may talk too (one line each).
- `pardonlin/wickets.ts`: replace the "left for a later pass" comment with the hat and the stamp on the hut's counter
  (a hat prop and `pl-customs-stamp`, lifted to the counter height of 'customs-hut'), the welcome board on the town side
  (on the town side, x about -1405, beside the road, its face turned east so a gnome driving west into town reads it
  just after the gate), text "PARDONLIN.\nPardon?" and a small
  second line "Please queue to enter. Please queue to leave.", and the queue at the boom on the Trellisdown side
  (x > -1397): two parked small cars on the road's south verge (clear of the lanes: z beyond -30 + 4.0, not solid, or
  solid only if they are fully off the road), travellers (a baked crowd of 4-5 with suitcases) in a line towards the hut.
  Keep the existing luggage vignette and cone. Each new prop placed once, merged with `buildStaticPrefabs` where several.
- `packages/prefabs/src/catalog/gta-pardonlin-sheds.ts` (yours): `pl-allotment-shed` (a small timber lean-to shed,
  ~1.6 x 1.4 m, 2.2 m, tint for the boards, trim for the roof felt, a door with a padlock, a water butt; or skip it and
  use 'garden-shed' tinted if that fits the slot) and `pl-folly` (a romantic ruin: three broken columns of different
  heights, a round arch with a missing stone, a fallen column drum, ivy; ~4 x 3 m; sign stays "Built last Tuesday.
  Ruined Wednesday."), and `pl-customs-stamp` (a wooden-handled rubber stamp and an ink pad).
- `pardonlin/districts/gardens.ts`: only the shed slot (`euro-post-booth` -> the shed, tinted per plot from a small
  palette of faded greens, blues and reds), the folly (post booth and ivy walls -> `pl-folly`, collider resized), and
  Wilhelmina's resident position (about 1 m onto the path beside the bed, facing the marrow). Nothing else in that file.

## Contract
- `buildWickets(scene, boxes)` keeps its signature; `WICKET_RESIDENTS` keeps its name and type.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin` passes (from the game folder);
  `npm test -w packages/prefabs` passes.
- Shots (desktop and one `--size 390x844`): `wicket:-1360,-30,-1.57` (arriving), `wicketin:-1415,-30,1.57` (the
  welcome board from the town side), `hut:-1380,-24,3.14`, `gd2:-1451,640,3.14`, `folly:-1712,-690,-2.7`,
  `marrow:-1455,682,-1.57` (find Wilhelmina's real spot first). No post kiosks among the vegetables; the folly reads
  as a ruin; the customs gnome stands outside the hut wall.

## Out of scope
Everything except `pardonlin/wickets.ts`, `pardonlin/wicketFolk.ts`, the three named parts of
`pardonlin/districts/gardens.ts`, and `packages/prefabs/src/catalog/gta-pardonlin-sheds.ts`.
