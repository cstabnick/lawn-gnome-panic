# Ramp regression: cause and fix

Failing test: `src/ramps.test.ts` "compost-heap clears a stunt jump in Casual" (air 0.30 s, 5.8 m) since W4-4 (`fc920cb3`).

## Bisect of the kink change (each reverted alone, ramps + kink tests)

| Reverted part | compost-heap | kink.test |
|---|---|---|
| none (current) | FAIL | pass |
| every frame -> only `wheels < 4` | pass | FAIL (4 kink cases) |
| rate 18 -> 12 | FAIL | pass |
| axle grades -> grade 0.1 s ahead | FAIL | FAIL |

Cause: the every-frame hug. With all four wheels on the ramp, the hug acts at the lip, where the ground drops away: it eases the launch vertical speed down toward the ground's before the wheels leave. The rate and the axle grades are not the cause.

## Fix

`SIM_HUG.maxRelGrounded = 1`: with 4 wheels grounded the hug only acts when the body's vertical speed is within 1 m/s of the ground's (airborne-wheel frames keep `maxRel = 3`). Tested window: 0.7 to 1.5 passes both suites, 2 and above fails compost-heap; 1 sits mid-range.

Result: `ramps.test.ts` all 37 stunt ramps pass (Arcade and Casual); `kink.test.ts` passes (the halved wheel lift holds).
