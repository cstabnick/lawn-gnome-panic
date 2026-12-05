# R2-T5: `@lawn/procedural`

Goal: the procedural animation layer and the seat-weight spring become a generic shared package; GTA is a thin adapter.

| Epic | Done when | Issues |
|---|---|---|
| 1. Package and adapter | `npm test -w packages/procedural`, GTA build, `tsc`, `vitest run src/anim src/mount` pass; no `games/` or game names in `packages/procedural/src` | 1 |

Decomposition note: the whole change is about 150 lines of code already decided verbatim (generic types, spring, blend,
layer, a three-file GTA adapter, README, tests). Writing it as issues would cost the same tokens as the code, so the
lead wrote it as one foundation commit (no worker issues). Contract:

- `Pose<P extends string> = Partial<Record<P, [n, n, n]>> & { lift?: number }`; `Signals = Record<string, number | number[]>`.
- `createProceduralLayer({ id, parts, rest?, update(dt, signals, state) })`; no signals returns a copy of `rest`.
- `stepSpring(state, target, dt, { rate, damping, max })`; `seatLean(state, decel, dt, { fullDecel, maxLean })`.
- `blendPose(from, to, k)`, `applyBlend(weight, layer, rest)`, `lerp`.
- GTA keeps `createProceduralLayer`, `ProceduralSignals`, `stepSeatWeight` exports; `animator.applyPose` stays in GTA
  and uses the package `lerp`. `ProceduralSignals.target` is a `{x,y,z}` object, so GTA casts to `Signals` at the seam.
