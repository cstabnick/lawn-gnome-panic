Epic: R2-FX06 (one epic). Issue I6: every stunt ramp clears its jump in Arcade as well as Casual (test). Worker: haiku.
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/R2-FX06/_env.md` first (worktree, commands). No screenshots.

## Goal
Ruling D65: the airtime values stay (`ARCADE_AIR.gravity` 30 in `vehicles.ts`, `SIM_AIR.airGravity` 9 in `simdrive.ts`).
Add a test to `ramps.test.ts` that every stunt ramp in `STUNT_RAMPS` (`stunts.ts`, 13 ramps including Dean's Leap) still
gives a qualifying stunt jump in Arcade and in Casual. A jump qualifies when `evaluateStuntJump(airTime, dist, 0, true)
.qualifies` (air time >= 0.65 s and distance >= 12 m, `stunts.ts`). If a ramp fails in Arcade, the only allowed fix is
raising `RAMP_LAUNCH.arcadeBoost` (`stunts.ts`, now 1.4); never change any gravity. Report every ramp's air time and
distance in both modes (a `console.log` table in the test is fine).

## Read first
- `stunts.ts`: `STUNT_RAMPS`, `RAMP_LAUNCH`, `evaluateStuntJump`, and around line 248 how the arcade launch works:
  `v.vy = Math.abs(v.speed) * Math.sin(rampSlope(ramp)) * RAMP_LAUNCH.arcadeBoost` when a car leaves the lip.
- `ramps.ts`: `rampSlope`, `attachRampGround`, `rampContactAt`.
- `airtime.test.ts`: how a Casual (sim chassis) car is driven off a ramp (`createSimDrive`, `attachRampGround`,
  `stepChassis`, `fakeVehicle`, the `vi.mock('./audio')`, the `location` stub, the dynamic `await import`). Copy that
  pattern; it measures air time from the first frame with no grounded wheels.
- `campus/mound.test.ts` lines 120-170: an Arcade launch computed off a lip (vy from the slope x arcadeBoost, then
  `ARCADE_AIR.gravity`, forward speed flat, landing when y <= `heightAt`). Copy that pattern for Arcade.
- `ramps.test.ts` (the file you extend).

## Change
- `ramps.test.ts`: a new `describe('every stunt ramp clears its jump (D65)')` with, for each ramp in `STUNT_RAMPS`:
  - **Arcade**: launch off the lip at 22 m/s (a car at full Arcade speed on a run-up; most vehicles' `maxSpeed` is 22-30)
    with vy = 22 * sin(rampSlope(ramp)) * RAMP_LAUNCH.arcadeBoost from the lip height (`heightAt(lip) + ramp.height`),
    gravity `ARCADE_AIR.gravity`, forward along (sin yaw, cos yaw); expect `evaluateStuntJump(air, dist, 0, true)
    .qualifies` to be true.
  - **Casual**: the sim chassis (`createSimDrive` with `VEHICLES['zero-turn']`, the same as airtime.test.ts) placed 8 m
    before the ramp's entry on its axis at 18 m/s, throttle 0.6, `attachRampGround`; expect the longest airborne spell
    to qualify the same way (air >= 0.65 s and the distance covered in it >= 12 m). If the terrain beyond a ramp makes
    Casual land early for a reason that is not the gravity, report it rather than loosening the test.
  - Use `it.each` or a loop of `it(...)` so a failure names the ramp.
- `stunts.ts`: only if an Arcade case fails: raise `RAMP_LAUNCH.arcadeBoost` to the smallest value (2 decimals) that makes
  all pass, and update its comment with why. Then also run `npx vitest run src/campus/mound.test.ts src/stunts.test.ts`.

## Done when
- `npx vitest run src/ramps.test.ts src/airtime.test.ts` passes (from `games/gnome-theft-auto`).
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Report the table of air time and distance per ramp per mode, and whether arcadeBoost changed.

## Out of scope
`vehicles.ts`, `simdrive.ts` (no gravity changes), the ramp skins, everything else.
