# W3-1b: re-fit routes and fixtures to the smoothed ground

Goal: the tests that failed on `feat/gta-terrain-smooth` pass by re-fitting routes and fixtures, never by tuning the terrain. One epic, three parallel issues, split by file ownership.

| Issue | Owner files | Done when |
|---|---|---|
| A: mountain routes | `src/mountainRoutes/*` (tests only where a pinned shape is old) | `npx vitest run src/mountainRoutes` passes |
| B: Anthill road | `src/campus/mound.ts`, `src/campus/mound.test.ts` | mound.test and `src/landforms.test.ts` east-campus pass |
| C: fixtures | `src/coast/boardwalk.test.ts`, `src/flora/world.test.ts`, `src/settlements.test.ts` | those three pass |

Result: `result.md`.
