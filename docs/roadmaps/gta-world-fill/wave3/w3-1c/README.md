# W3-1c: re-fit the last 9 failures on the smoothed ground

Goal: after merging `feat/gta-terrain-refit` (W3-1 + W3-1b), the full suite has 9 failures. Confirm which the ground causes (all of them, see result.md), re-fit fixtures to the new ground, never tune terrain.

| Epic | Done when | Issues |
|---|---|---|
| 1 | the 4 test files pass; full `npm test -w games/gnome-theft-auto` passes | A: `src/cutscene/scenes/*` (5 scenes). B: stage spots, Capwood ford, coast sand rule |
