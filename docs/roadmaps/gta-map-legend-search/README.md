# GTA map: legend toggles and search

Goal: on the Gnome Theft Auto big map (`games/gnome-theft-auto/src/hud.ts`, `drawBig`, legend chips) each legend entry hides or
shows its markers, and a search box above the map finds places, quests, homes, shops and vehicles by name.

| Epic | Done when | Issues |
|---|---|---|
| 0 Foundation (lead) | `mapLegend.ts` / `mapSearch.ts` stubs with final signatures | written by the lead |
| 1 Build | helpers and tests pass; hud.ts wired; build green | 3 parallel: A mapLegend + test (haiku), B mapSearch + test (haiku), C hud wiring and layout (Sonnet) |

Contract (see the stubs): legend key = `legendKeyOf(blip)` (`'route'` for the route line); `filterBlips(blips, hiddenSet)`;
`toggleHidden(set, key)`; `searchBlips(blips, query, {max, kindName, skip})` returns `MapSearchHit[]` (index, blip, name, rank).
Hidden state lives in memory in hud.ts (default: none hidden); no new save key.

Ownership: A owns `mapLegend.ts` and `mapLegend.test.ts`. B owns `mapSearch.ts` and `mapSearch.test.ts`. C owns `hud.ts` only.
Each issue is the agent prompt of its run; the contract above and the stubs are the shared interface.
