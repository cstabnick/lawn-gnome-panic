# R2-T5b: finish the generic procedural package

Goal: `@lawn/procedural` is the only signal, blend and spring implementation; GTA only converts its world objects to
plain numbers at one seam and writes poses to three.js.

Decompose verdict: one epic, but the whole change is about 120 lines across 7 small files that all touch one seam type
(`WorldSignals` / `toSignals`), so issues would share files and the interface was the work. The lead did it directly
(tightly coupled files, a contract that is the whole job) instead of paying for workers that would collide.

| Step | Files | Done when |
|---|---|---|
| Seam | `anim/procedural/layer.ts` (`WorldSignals`, `toSignals`), `enter.ts` (`solveEnterSignals` on plain `Signals`; `solveEnter(world)` wraps it), `animator.ts` (`toSignals` before `layer.update`), `mount.ts`, `player.ts` (renamed type) | no `as` casts in `anim/procedural` |
| Seat weight | `anim/seatWeight.ts` calls `seatLean`; `rideAuto.ts`, `player.ts` use `resetSeatWeight` | `seatWeight.test.ts` unchanged and green |
| Pose math | `animator.ts` `applyPose` blends with `applyBlend`; arm clamp and rotation writes stay | `armClear.test.ts` unchanged and green |
| Generic proof | `packages/procedural/src/generic.test.ts` (fake rig, no engine, no game name) | `npm test -w packages/procedural` |
| Docs | `packages/procedural/README.md` | contract lists signals, layer spec, blend, springs, what the game provides |

Note: the GTA-side object type is kept as `WorldSignals` (game objects, the input to `toSignals`), because the unchanged
tests (`mount.test.ts`, `layer.test.ts`) pass a `target` object to `solveEnter`. It is not a second signal type for the
package: the layer, the animator and the solver all take the package `Signals`.
