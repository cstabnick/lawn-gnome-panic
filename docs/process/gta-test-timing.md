# GTA test timing (measured 2026-12-05 on the integration branch)

- Full run before the change: 404.7 s, 620 files. It included the 19 manual quest-sim files (`*.sim.test.ts`), which
  the sim config documents as a manual tool, and they were the source of the sim timeouts (`race-fizz-cup-final`,
  `race-snail-endurance`, `sr-ring-road`).
- Default run after excluding `*.sim.test.ts` from `vitest.config.ts` (commit `d0f08283`): 200.4 s, 598 files, all
  passing. Run the sims with `npm run quest-sim:suites`.
- Slowest files now (sum of per-file wall time 1,274 s across parallel workers): `traffic.corners.test.ts` (87 s),
  `parkedRoads.test.ts` (59 s), `fringe/lots.test.ts` (36 s), `canalCruise.test.ts` (34 s), `collisionWalk.test.ts` (33 s),
  `layout.golden.test.ts` (33 s), `collisionCoverage.test.ts` (32 s), `highways/deck.test.ts` (31 s), `fringe/ground.test.ts` (31 s).
- Main cause: each file builds the 1,800 m world in its first test (see the comment in `vitest.config.ts`). The whole
  world build is the cost, not the assertions.
- Not done yet: sharing one built world across files (a vitest global setup or a cache), and splitting the heaviest
  files by region. Both would cut the run further; neither changes what is tested.
