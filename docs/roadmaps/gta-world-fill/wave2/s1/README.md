# S1: passenger-seat chase (Gnome Theft Auto)

Goal: a quest where an NPC drives, the player sits in seat 1 and shoots the cars chasing them. User words: "quests where we are being chased and I'm shooting as passenger would be cool."

## What the code already does (confirmed)
- Firing works from any seat: `app.ts` fires from `player.muzzle()` (seat-aware, `seatWorld(v, out, p.seat) + 0.8`) along `chase.aimDir`. Touch Fire shows in drive mode (`input.ts`), keys and mouse fire, the gamepad already maps fire.
- Gaps: (1) `hitTest` in `app.ts` hits any vehicle but a `driver === 'player'` one, so a seat-1 rider would shoot their own car; (2) the vehicle step in `app.ts` runs `stepVehicle` with the player's input for any `player.vehicle` that is not remote or the taxi; (3) movement input must not steer, and move keys become aim keys; (4) no objective seats the player; (5) the touch cluster shows gas/brake/horn/boost to a passenger.

## Shape
| Epic | Done when | Issues |
|---|---|---|
| Foundation (lead, done) | `passenger-shoot` type in `quests/types.ts`, stub runner + `Tally` contract, solver stub, registered in `quests.ts` and `solvers/index.ts` | 0 |
| S1 (one epic, all parallel) | build, quests tests, sim, smoke, 390x844 shot | 3 + lead wiring |

Issues: S1-1 runner + tests (Haiku); S1-2 chase quest + lore (Sonnet); S1-3 touch layout + keyboard aim (Haiku). The lead owns `app.ts` wiring (seat passthrough, no steering, own-car hit skip, gun held in the seat, key aim) and the sim solver.

## Contract (pasted into every issue)
`ObjectiveDef` kind `passenger-shoot` is in `src/quests/types.ts` (fields: text, driverName, driverWho, rideKind, start [x,z,yaw], route, speed, chaserKind, chasers, kills, range, endAt?, hint, banter?, onStart?, onEnd?). `src/quests/objectivesPassengerShoot.ts` exports `SHOOT_SEAT = 1`, `Tally`, `createTally(target, range)`, `passengerShootRun(obj, deps, changed, say): Run`. Keep those signatures.

## Issues
Full text of each issue is in the agent prompts of this run; summaries:

- S1-1 owns `quests/objectivesPassengerShoot.ts`, `quests/passengerShoot.test.ts`, and the `export` keyword on `expandRoadWaypoints` and `steerToward` in `quests/objectivesDrive.ts`. The runner makes the driver car (like `chaseFollowRun`), calls `deps.player.enter(car, 1)`, steers it along the looping route with `steerToward`, spawns `chasers` cars behind it that `driveToward` the car, credits a kill (`Tally.credit`) when a chaser is wrecked or its driver cracked within `range` of the player, replaces out-of-range wrecks, and ends on `kills`. Fails if the player leaves seat 1. Tests: seat, in-range shot counts, out-of-range does not, completes at the count.
- S1-2 owns a new `quests/passengerChaseQuests.ts` and its registration, lore entries, radio/comms line if the pattern needs one. One silly, character-led quest from named lore characters.
- S1-3 owns `input.ts` (a `setSeatShot(on)` mode: hide gas, brake, horn, boost, handbrake, radio; Fire and Reload stay at 44 px+) and `input.test.ts` additions.

## Status
See `../S1-TASKS.md`.
