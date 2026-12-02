Epic: FX18 Jobs and racing · Issue D: the Saltbucket Dash reaches the sea
Depends on: none · Worker: Sonnet (route + lore) · Port: 5587

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
The Saltbucket Dash really "runs from here to the sea": it continues past its current end (150, 975) down the coast spur and
finishes at the boardwalk entrance sign at (0, 1072). The lore records where the meet is and where the Dash ends.

## Decision (final, D15 b)
Keep the meet's position (975, 140) (it is "on the band road out to the coast"); extend `SALTBUCKET_DASH` down the coast spur
to finish at the boardwalk entrance sign (0, 1072); update the lore coordinates. (Another worker lays the tarmac pull-in at
the meet; not you.)

## Change
- raceTrack/defs/streets.ts `SALTBUCKET_DASH` (around line 89): its control points end `[320, 992], [250, 984], [150, 975]`.
  Extend them along the real road from (150, 975) to the coast spur and down to finish at (0, 1072). Find the road: the world's
  roads are in `world.roads` built by the world/city code; search for the coast spur / boardwalk (e.g. `grep -rn "1072" src/`,
  `src/coast/`, the boardwalk entrance sign) and follow the road's centre line with control points every 50-100 m, so the
  track stays on tarmac (barrierOffset 6, width 10). Check other track defs in streets.ts for how routes follow roads.
  The finish must sit on the road at the sign, not in the sand or the sea.
- raceTrack/streetTracks.test.ts: its length band for 'saltbucket-dash' is [1500, 2200] m; update it to the new length band
  and keep every other test there passing (it likely checks that a street route stays on roads: make the extension pass it).
- Anything else that pins the Dash end (search `saltbucket-dash` and `150, 975` under src/, e.g. quests/streetRaces.ts or the
  race-quest sim plans in src/questSim/plans.ts): update it if it is a coordinate of the end; if it is in a file outside your
  list, report it instead of editing.
- docs/lore/entries/apocrypha/saltbucket-lay-by.md: say where the Lay-By is (east of the band road, south of the anthill
  roundabout, about (975, 140), with a tarmac pull-in and sand drift on it) and where the Dash ends (the boardwalk entrance
  sign at Saltbucket, (0, 1072)). Keep the voice and the rest.
- docs/lore/rulings.md: append one ruling at the end, numbered R-266 (the next free number on this branch), in the same format
  as the last ones (read R-263..R-265): "The Saltbucket Dash finishes at the boardwalk entrance sign (0, 1072); the Lay-By
  keeps its place on the band road with a tarmac pull-in (D15)." Link it from the entry's `sources` if that is the pattern.

## Files you own
raceTrack/defs/streets.ts (SALTBUCKET_DASH only), raceTrack/streetTracks.test.ts, docs/lore/entries/apocrypha/saltbucket-lay-by.md,
docs/lore/rulings.md (append only).

## Done when
- `npx tsc --noEmit -p .` clean; `npx vitest run src/raceTrack` passes; from the repo root `npm run lore` passes.
- Shot (port 5587): `?at=0,1060,3.14` style shot `end:0,1060,0` and `end2:60,1030,-1` show the road to the sign; optionally
  a time trial start `?racetrial=saltbucket-dash` if such a dev flag exists (search app.ts / streetRace for one; do not add one).

## Out of scope
streetRace/** (other workers), quests/objectivesRace.ts, raceTrack/raceAi.ts.
