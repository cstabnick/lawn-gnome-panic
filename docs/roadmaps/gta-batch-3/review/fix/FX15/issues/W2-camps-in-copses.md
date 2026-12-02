Epic: FX15 wave 3
Depends on: none
Worker: Sonnet (dressing + naming)

(Paste `_env.md` here.)

## Goal
The west's hunter camps sit in copses or hedge corners, not on open lawn (review G6#22, decision D16), and the camps'
names stop reusing names from elsewhere (review G6#27).

G6#27: "Teasel's Tent (hunter camp) vs Teasel Gimbal (Underspan welder), plus a Teasel on the court and a Teasel in
traffic. Old Burdock's Shack vs Burdock Flywheel (Underspan) vs Burdock Haybright (Unmown). Chicory Snips vs Chicory
Waymark vs Chicory Sprocket. Two camps both called 'Cutback Hide...' (`camp-north-2`, `camp-north-3`)." Fix: rename the
hunter camps' owners to fresh plant names (lore check), and rename `camp-north-2`.

## Read first
- `games/gnome-theft-auto/src/country/camps.ts` (yours): CAMPS (26 camps; the west ones are camp-west-1 The Thermos Stand (-1340, -740), camp-west-2 Teasel's Tent (-1340, 110), camp-west-3 Wet Boots Rack (-1340, 360); camp-north-1 Old Burdock's Shack (-1340, -1140), camp-north-2 Cutback Hide Social Club, camp-north-3 Cutback Hide).
- `games/gnome-theft-auto/src/country/campsBuild.ts` (yours): how each camp kind is built (static batch, fire light), `installCamps`.
- `games/gnome-theft-auto/src/country/camps.test.ts` (keep passing; it checks spots: dry open ground, 30 m+ from a road, clear of reserved sites).
- `docs/lore/entries/apocrypha/hunters-camps.md` (yours to update) and `docs/lore/rulings.md` (read only; the lead writes rulings). Search names with `npm run lore -- find <word>` before choosing a new one: it must not be used by any other gnome or place in `docs/lore` or `games/gnome-theft-auto/src` (grep both).
- `games/gnome-theft-auto/src/country/types.ts` CampDef (read only).

## Change
- `games/gnome-theft-auto/src/country/campsBuild.ts`: every camp in the west (the three camp-west-*, and camp-north-1 at x -1340) gets its own small setting: a copse (5-9 trees of mixed size, `broadleaf-tree`, `giant-oak`, `round-bush`, a fallen log) wrapped round its back and sides, or a hedge corner (two `hedgerow` runs meeting at a right angle with a tree in the corner), open toward its approach so the camp is visible and reachable. Do it generically (a per-camp `setting: 'copse' | 'hedge-corner'` chosen in code by id, or a new optional field you add in campsBuild only) so the other regions' camps can opt in later; apply it only to those four now. Add tree trunk colliders as small boxes.
- `games/gnome-theft-auto/src/country/camps.ts`: you may shift those four camps by up to 40 m to a hedge line or a natural corner if it reads better (keep camps.test.ts passing). Renames:
  - Teasel's Tent -> a fresh plant-name owner (e.g. "Sorrel's Tent"; check it is unused), and the lore line "Teasel counts" for the Thermos Stand becomes that owner too if it was about the same gnome.
  - Old Burdock's Shack -> a fresh plant-name owner.
  - camp-north-2 "Cutback Hide Social Club" -> a new name with no "Cutback" in it, in the same joke register (weather, socks, the HOA's quiet hours).
  - Any other camp whose owner name collides with a named gnome elsewhere (grep each camp's name against `games/gnome-theft-auto/src` and `docs/lore`): rename too, and list them.
  - Ids stay the same (saves use them).
- `docs/lore/entries/apocrypha/hunters-camps.md`: update the names (aliases list, sayings, the per-region list, positions if you moved camps). Then `npm run lore` (from the repo root) must pass.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/country` passes; `npm run lore` passes.
- `npx tsc --noEmit -p games/gnome-theft-auto` has no errors in your files.
- Shots (FX15/W2/): each of the four camps from its approach (stand ~15 m off on the open side facing the camp), and one 390x844. Before shots: none (the editor's `camp-tent` was Teasel's Tent from the open lawn).
- Report the old -> new names, and every position you moved, for the lead's ruling.

## Out of scope
`country/westCountry.ts` (another worker builds hedgerows and copses across the open country and keeps clear of your camps), `types.ts`, other country files, `docs/lore/rulings.md`.
