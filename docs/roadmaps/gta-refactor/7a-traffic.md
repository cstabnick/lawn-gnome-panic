# Issue 7A-7C: split createTraffic

Read `_common.md` first. Plan: review section "Epic 7" (7A, 7B, 7C) and 3.6.

## You own
`traffic/traffic.ts` and new files `traffic/paths.ts`, `traffic/driver.ts`, `traffic/population.ts`,
`traffic/trafficState.ts`.

## Change
1. **7A:** the pure module-level path geometry (before `createTraffic`) to `traffic/paths.ts`, re-exported from
   `traffic.ts`. Tests keep importing from `traffic.ts` (do not edit tests).
2. **Foundation:** inside `createTraffic`, gather the closure `let`/`const` state shared by the driver and population
   functions into one `TrafficState` object (interface in `traffic/trafficState.ts`); rewrite uses to `s.x`. Run tests.
3. **7B:** `drive`, `blockerAhead`, `advance`, `coneErrand` (and helpers only they use) to `traffic/driver.ts`, taking
   `s` (+ a deps object for scene/world/toast/audio callbacks).
4. **7C:** `materialize`, `dematerialize`, `updateGhosts`, `pickKind`, `spotFor` to `traffic/population.ts` the same way.
RNG: every `Math.random()` / seeded draw stays in the same order. `createTraffic`'s returned API is unchanged.
Stop at the last green step if a later one would change behaviour.

## Tests
`npx vitest run src/traffic --testTimeout=60000`
