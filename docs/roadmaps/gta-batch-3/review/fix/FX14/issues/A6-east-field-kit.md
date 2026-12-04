Epic: FX14 A (the east, parallel) · Issue A6: the field station, apron and Dirt Bowl kit (G5#6 D17, G5#24, G5#30-#34 kit)
Depends on: none · Agent: Sonnet · No dev server needed

(The Environment section the lead gave you applies.)

## Goal
New prefabs that epic B places:
- Rootwell Field Station (decision D17): "a hut and a weather mast; rain gauges and a soil-core rack; a student asleep in a deck chair (`deck-chair` exists); one sign; test plots with labelled stakes and two bee boxes (`bee-hive` exists)".
- Rootwell Field's apron (G5#24): "no tie-downs, chocks, painted taxi lines, cones, tool carts, hangar clutter ... wheel chocks and tie-down ropes at each plane spot, a tool cart, a fuel bowser by the hangar".
- The Rutbottom Dirt Bowl (G5#30-#34): "Mark each lip with a tyre-wall face"; "scattered clods"; "Break the bale rows with tyre walls, sponsor boards and marshal posts"; "at Cowpat Corner a cow-pat"; "a timber gate frame with the 'RUTBOTTOM DIRT BOWL' board on it and a ticket barrel".

## Read first
- `packages/prefabs/src/catalog/gta-east-field-kit.ts` (your file: an empty array `GTA_EAST_FIELD_KIT`, already registered).
- `packages/prefabs/src/types.ts` (shapes, `footprint`, `name`, `glow`, `tint`/`trim`), `palette.ts`, `docs/roadmaps/prefab-library/_common.md` (rules and examine voice; ignore its worktree path).
- Style examples: `gta-anthill-field.ts` (`fuel-cart`, `windsock-mast`), `gta-race-track.ts` (`speedway-tyre-stack`, `speedway-banner`).
- Search first so you do not duplicate: `grep -n "id: '" packages/prefabs/src/catalog/*.ts | grep -i -E "chock|bowser|tool-cart|tyre|tire|marshal|gauge|stake|hut|mast|clod|pat|barrel"`.

## Change: `packages/prefabs/src/catalog/gta-east-field-kit.ts` only
All life-size metres (give each a `footprint`), front +z, standing on y 0, centred, category 'prop', uses ['place'], tags including 'gta' and 'rootwell' (or 'rutbottom'), 5-6 examine lines each in the voice. Max 40 parts each.
Field station:
1. `field-station-hut`: a small timber field hut ~4 x 3 x 3 m (w x h x d): plank walls, a pent roof, a door on +z with a step, a window with a dark pane named `name: 'window'`, a rain barrel at one corner, a clipboard hook. Weathered green or cream paint (`tint`, default 0x7d9a6a).
2. `weather-mast`: a 6 m galvanised lattice or pole mast on a guyed base with three-cup anemometer, a wind vane with an arrow, a white Stevenson screen box on legs at its foot.
3. `rain-gauge`: a 0.35 m copper funnel cylinder on a short stake (0.8 m total).
4. `soil-core-rack`: a wooden A-frame rack ~1.6 m wide holding eight clear tubes of layered soil (bands of brown, dark brown, sand) with paper tags.
5. `plot-stake`: a 0.7 m wooden stake with a white label tag (`name: 'label'`, face +z ~0.2 x 0.12).
Apron:
6. `wheel-chocks`: a pair of yellow wedge chocks (each ~0.35 long) joined by a rope.
7. `tie-down-peg`: a steel ground peg with a ring and a coil of rope.
8. `aero-tool-cart`: a red rolling tool cart ~0.9 x 1.0 x 0.5 with three drawers, a wrench on top.
9. `fuel-bowser`: a small aviation fuel bowser trailer ~4 m long: a white or red tank, two wheels, a towbar, a hose reel at the back, an "AVGAS"-style band (blank, `name: 'band'`).
Dirt Bowl:
10. `tyre-wall`: a wall of tyres ~4 m long x 1.2 m tall x 0.7 deep (two staggered rows of tyres lying in stacks), `tint` the tyre colour (default black 0x1d1d1d) and `trim` a painted band colour (default white) on the top tyres.
11. `marshal-post`: a marshal's post: a 1.2 m timber platform/box with a hand rail, a flag pole holder with a yellow flag, a stool.
12. `cow-pat`: a flat brown cow pat ~0.9 m across, 0.08 tall (two or three squashed dark brown balls).
13. `mud-clod`: a lumpy clod of mud ~0.35 m (two squashed balls, wet dark brown).
14. `rutbottom-gate-frame`: a rough timber gate frame over a 6 m lane: two 4.5 m posts (x +-3.6) with a crossbeam and knee braces, a blank board hung under the crossbeam (~6.2 x 1.2 at y ~3.7, both faces at z +-0.08, named `name: 'board'`) for the game's "RUTBOTTOM DIRT BOWL" text, a string of three small flags.
15. `ticket-barrel`: a barrel with a slotted lid, a cash tin on top and a tiny striped umbrella or flag.

## Done when
- `npm test -w packages/prefabs` passes for every test naming these ids; `npx tsc --noEmit -p packages/prefabs` clean in your file.
- Read the file top to bottom once. In your report list every id with its overall size (w x h x d) and the `name`d parts and where they are, so the epic B workers can place them.

## Out of scope
Every other catalog file, `src/**`.
