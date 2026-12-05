# R-2 decomposition: procedural layer, reactive entry, passenger weight, arm check

Foundation (lead, done before the epic): `src/anim/procedural/layer.ts` (`ProceduralSignals`, `ProceduralLayer`, `createProceduralLayer`),
`src/anim/procedural/enter.ts` (`solveEnter`, `createEnterLayer`, `nearArm`), `animator.playLayer`, `mount.ts` (`mountSignals`, `MountPose.signals`, `MountPose.last`),
`player.drawMount` plays the layer, `player.endMount`.

R2-T1 finding: NPC cars carry no passengers. `grep -rn -i "passenger\|seat: *[1-9]\|seat > 0\|seats" src/traffic*.ts src/ambientGnomes.ts src/npcs.ts src/police*.ts`
finds nothing; `traffic.ts` seeds one `v.rider` (the driver, seat 0) and feeds `rideInfo.speed` to `createRideAnimator().update`, which already applies the
seat-weight lean. The rider animator is seat-agnostic (`seat > 0` picks `passengerAnim` and the same lean runs), so a test pins that.

| Epic 1 (all parallel, disjoint files) | Owner | Files | Done when |
|---|---|---|---|
| E1-A layer + passenger tests | haiku-worker | `src/anim/procedural/layer.test.ts`, `src/anim/seatWeight.test.ts` | `npx vitest run src/anim` passes |
| E1-B entry tests | haiku-worker | `src/mount.test.ts` | `npx vitest run src/mount` passes |
| E1-C arm shots (R2-T4) and an entry shot | Sonnet general-purpose | `docs/roadmaps/gta-rig-seated-weight/shots/*`, `src/anim/armClear.ts` only if an arm still clips | six poses before/after viewed with Read |

Lead: R2 status column, build, full tests, smoke, commit.
