# Rig epic R-2: passenger weight, procedural animation layer, reactive vehicle entry

Source: user request (rigging and weight; general procedural animation; getting into a vehicle reacts to the world).
Tracker rows: REQUEST-TRACKER.md rows 3, 4, 5.

| Task | Request words | Owner | Files it owns | Done when | Status |
|---|---|---|---|---|---|
| R2-T1 | "when characters stop they move forward a little but remain seated" (passengers too) | Sonnet lead, Haiku workers | `src/anim/seatWeight.ts` (use), `src/traffic.ts` (pass passenger speed), `src/anim/rideAuto.ts` | a passenger in an NPC car leans on braking and settles; test in `seatWeight.test.ts` | done (no passengers exist in NPC cars; driver lean already applied; seat-agnostic path pinned by a test) |
| R2-T2 | "a more general animation system so certain animations can be procedural" | Sonnet lead | new `src/anim/procedural/` (layer that takes world signals and returns a pose; keyframe rows keep working) | one layer type exists, animator can blend it in and out; unit tests | done |
| R2-T3 | "getting into a vehicle should react to the world, not be static" | Sonnet lead | `src/mount.ts` (phases read the door and the vehicle's motion), `src/anim/procedural/enter.ts` | the enter sequence reads the door position and the vehicle's speed/lean (hand to the door handle, body reacts to a moving vehicle, settle into the seat); test in `mount.test.ts` | done |
| R2-T4 | "the arms on characters often are going into their body" | Sonnet lead | `src/anim/armClear.ts` (check only) | visual pass: screenshots of the 6 most-used arm poses before/after saved under `docs/roadmaps/gta-rig-seated-weight/shots/` and looked at with Read | done (six poses before/after in shots/, no clipping after the clamp, armClear unchanged) |

Checks: `npm run build -w games/gnome-theft-auto`; `npx vitest run src/anim src/mount` from `games/gnome-theft-auto`; smoke on a port the lead picks; screenshots for R2-T4 and one for R2-T3.

## R2-T5: make the procedural layer a shared package (added by the orchestrator, after R2-T2 was scoped)
User request: "make sure this is generic and can be adopted for other games as well."

| Task | Request words | Owner | Files it owns | Done when | Status |
|---|---|---|---|---|---|
| R2-T5 | "generic and can be adopted for other games" | Sonnet lead, Haiku workers | new `packages/procedural/` (`@lawn/procedural`), `src/anim/procedural/*` in GTA becomes a thin adapter | (a) `packages/procedural` has no imports from `games/` and no game names; it depends on nothing but `three` types if needed; (b) its own README with the contract and a 20-line adoption example; (c) `npm test -w packages/procedural` passes; (d) GTA imports `@lawn/procedural` and its existing `anim/procedural` tests pass unchanged; (e) a second tiny consumer check: a test that uses the package with a fake rig and no GTA code | partial: done and checked; GTA keeps its own typed `ProceduralSignals` (a `target` object) and casts to the package `Signals` at the seam, and GTA `stepSeatWeight` keeps its own decel smoothing instead of calling `seatLean` |

Rules for R2-T5: the package takes plain numbers and a generic pose shape (`{ [part]: [x, y, z] }`), not GTA types; signals are an open record of numbers and vectors; no `config.ts` imports; keep the keyframe `AnimPose` type compatible by structure, not by import.

## R2-T5b: finish the generic package (follow-up to R2-T5, which is partial)
Gaps left by R2-T5 (reported by its lead): (1) GTA's `ProceduralSignals` still has a typed `target: {x,y,z}` and casts to the package's signals at the seam; the package signals must be the only signal type, with GTA adapting its own object to plain numbers before the call; (2) `stepSeatWeight` in `anim/seatWeight.ts` does its own smoothing and must call the package `seatLean`; (3) the arm-clamp part of `applyPose` is GTA-specific and stays, but the blend and pose math must come from the package.

| Task | Owner | Files | Done when | Status |
|---|---|---|---|---|
| R2-T5b | Sonnet lead | `packages/procedural/src/*`, `games/gnome-theft-auto/src/anim/procedural/*`, `src/anim/seatWeight.ts` | no cast at the GTA seam; `seatWeight` uses `seatLean`; `npm test -w packages/procedural` and `npx vitest run src/anim src/mount` pass; the package still has no `games/` import | done: `WorldSignals` is the game-side input to the one `toSignals` seam, the layer takes package `Signals`, no casts; `stepSeatWeight` calls `seatLean`; `applyPose` blends with `applyBlend`; `generic.test.ts` added; README updated. See `r5b/README.md` |
