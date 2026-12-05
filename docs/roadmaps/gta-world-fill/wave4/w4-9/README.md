# W4-9: underglow redesign with real-time lights

Goal: underglow lights the ground with real three.js point lights from a fixed pool, lent to the cars nearest the camera.

| Epic | Issue | Owner | Files |
|---|---|---|---|
| 1 foundation | pool module, frame driver, wiring | lead | `src/lights/pool.ts`, `src/lights/underglowLights.ts`, `src/app.ts` |
| 1 | pool tests | haiku-worker | `src/lights/pool.test.ts` |
| 1 | look: halo and edge strips, lowrider-only pulse | Sonnet | `packages/glaze/src/fittings.ts`, `attach.ts`, `fittings.test.ts`, `src/vehicles.ts` |

Contract: `POOL_SIZE` per tier (min 1, low 2, medium 2, high 8), `FADE_RANGE` 45 m, light count constant (idle lights at intensity 0, since a changing light count recompiles every lit material). `?nolights` turns the pool off, `?glowlights=N` overrides the size. See `audit.md` (before) and `perf.md` (cost).
