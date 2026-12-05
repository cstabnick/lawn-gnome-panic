# R2-FX06 roadmap: vehicles, jobs and racing

Brief: [../R2-FX06-vehicles-jobs-racing.md](../R2-FX06-vehicles-jobs-racing.md). One epic, 7 issues, run at most four at
a time (memory), one headless browser at a time (`fx06-shot.mjs` lock). Common environment: [_env.md](_env.md).

## Foundation (lead, before the issues)
- `streetRace/stakeCap.ts`: `createStakeCap`, `StakeCap`, `gameDay` (D66 state: in memory, per meet and in-game day).
- `streetRace/types.ts`: `MeetCast.bookie.capLine`, `StreetMeet.kerbTable` (D62).
- `streetRace/cast.ts`: each bookie's `capLine` (the Boucle's is D66's "The big envelope is spoken for until tomorrow.";
  Turfton's takes the Sable form, "does not race the same mug twice before supper").
- `raceTrack/defs/streets.ts`: the Saltbucket Dash finishes at the boardwalk sign (0, 1072) (G3#27).

## Issues

| Issue | Finding(s) | Worker | Files |
|---|---|---|---|
| [I1](I1-wager-cap.md) | G8#8 + D66 | haiku | streetRace/session.ts, index.ts, wagerPanel.ts (+ tests), stakeCap.test.ts |
| [I2](I2-meet-off-forecourt.md) | G2 N4 + D62 | sonnet | streetRace/meetScene.ts, meets.ts, meetScene.test.ts, meets.test.ts |
| [I3](I3-chef-phone-view.md) | G8#5 + G8 N1 | sonnet | workplaces/chef/runtime.ts, kitchen.ts, kitchenUi.ts |
| [I4](I4-comedy-staging.md) | G8 N5, G8#6 (phone), G8#30 | sonnet | workplaces/comedy/runtime.ts, stageUi.ts |
| [I5](I5-lines-carry-it.md) | G8#6 + G8#29 (D67) | sonnet | workplaces/comedy/material.ts, workplaces/gnomazon/packUi.ts, orders.ts |
| [I6](I6-ramps-arcade-test.md) | G7#14 + D65 | haiku | ramps.test.ts, (stunts.ts RAMP_LAUNCH only if needed) |
| [I7](I7-cab-wheels.md) | G7 N3, G7 N4 | sonnet | driveGrips.ts (+ test), gta-euro-hatch prefab or config.ts euro-hatch seat |

Waves: A = I1, I5, I6, I7 (no shots); B = I2, I3, I4 (shots through the lock).
Carried over before starting: the Arcade landing squash (D65 could): `vehicles.ts` is a hot file and the squash is
feel-only; the react handle (D67) and G7#16 (D67).
