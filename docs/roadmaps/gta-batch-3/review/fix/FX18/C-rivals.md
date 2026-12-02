Epic: FX18 Jobs and racing · Issue C: race rivals drive on the shared NPC model
Depends on: none · Worker: Sonnet (careful tuning) · Port: none

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
Race rivals (Speedway races, quest races, street pickup races) steer and hold speed with the shared NPC driving model in
`npcChassis.ts` (HB3), like traffic, police and scripted drivers, and still race at a racer's pace, with the quest-sim race
budgets passing.

## Background (confirmed in the code)
- `raceTrack/raceAi.ts` `driveRival()` (around lines 239-388) still uses the old steering: an aim point ahead on the line
  (`track.frame(spot.s + ahead, st.curLat)`), `steer = clamp(-angleDiff(atan2(aim.x - v.x, aim.z - v.z), v.yaw) * 2.4)`, and a
  bang-bang throttle (`1` below target - 0.5, `-0.6` above target + 1, else 0.3), then `stepNpcCar(v, { throttle, steer, lift: 0 }, dt, world)`.
  Its target speed: `min(v.spec.maxSpeed * def.pace, cornerSpeed(track, spot.s, v.speed, def.grip))` with a rubber band
  (gap > 60 m: x0.9; < -60: x1.06), a cap of maxSpeed * 1.06, mistakes (x1.1) and a block speed behind traffic.
- `npcChassis.ts` (read it) exports `pursuitCurvature(v, ax, az)`, `steerForCurvature(v, kappa)`, `speedForCurvature(v, kappa)`,
  `approachSpeed(cornerSpeed, dist)`, `throttleFor(v, target)`, `driveToward(...)`, and `NpcCommand { throttle, steer, lift, exact? }`.
  `exact: true` means the command was made for the model the car drives on now (no extra steer limit/lag/lift in stepNpcCar).
  `NPC_DRIVE.latAccel` (3.4 m/s^2) is a gnome-on-a-mower pace for traffic: rivals are racers and must NOT be capped by it.

## Change (raceTrack/raceAi.ts only)
- Steering: keep the racing line / weave / avoidance logic that picks the aim point, then steer with
  `steerForCurvature(v, pursuitCurvature(v, aim.x, aim.z))` (clamped -1..1).
- Speed: keep the rival's own corner model (`cornerSpeed` with `def.grip`, the racer's pace) and the rubber band, mistakes,
  block speed; but drive the throttle with `throttleFor(v, target)` instead of the bang-bang, and send `exact: true`.
  If the chassis brakes too late for the rival's corners, add a small rival-only brake look-ahead (approachSpeed-like with
  a racer's deceleration, a constant at the top of the file) rather than using NPC_DRIVE.latAccel.
- Keep the finisher stop, the hold, the wreck/stolen recovery, back-on-line and stuck logic as they are. Keep exported
  signatures (`spawnRival`, `resetRival`, `driveRival`, `removeRival`, `Rival`, `RivalCtx`) unchanged. Update the header
  comment (it still says "arcade vehicles (stepVehicle)").
- Tune constants (aim distance, a racer's brake decel) until the budgets below pass. Another worker raises rival `pace` with
  the street-race stake (x1.03 at 100, x1.06 and the two fastest at 250, in streetRace/session.ts); make sure a pace of
  def.pace * 1.06 still drives cleanly (no spinning out): add a raceAi test that drives a rival with pace * 1.06 round a
  track (look at raceAi.test.ts for how rivals are driven in tests) and checks it finishes / does not leave the track.

## Done when
- `npx tsc --noEmit -p .` clean for raceAi.ts; `npx vitest run src/raceTrack` passes.
- Quest-sim race budgets pass (slow; run each alone; if one times out, rerun it once alone):
  `cd games/gnome-theft-auto && npx vitest run --config vitest.sim.config.ts src/questSim/races.sim.test.ts` and
  `npx vitest run --config vitest.sim.config.ts src/questSim/solvers/race.sim.test.ts`. Report the numbers before/after
  if the suite prints them (run it once before your change to have a baseline).
- `npx vitest run src/npcChassis.test.ts` still passes (you do not edit npcChassis.ts).

## Out of scope
npcChassis.ts (shared; if it truly needs a change, stop and report), quests/objectivesRace.ts and streetRace/** (other workers).
