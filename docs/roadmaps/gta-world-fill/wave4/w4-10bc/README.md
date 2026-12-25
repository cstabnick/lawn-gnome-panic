# W4-10b / W4-10c: scene setup prelude and wiring

Goal: before a quest intro, a returning player (gap of 24 h or more, rule in `src/setup/rule.ts`) gets one establishing
shot and one or two caption lines, skippable with one tap, never twice a session, switchable off in Options.

| Issue | Owner | Files |
|---|---|---|
| Prelude + gate (`createSetupGate`, `buildSetupScript`, `gapHoursSince`) | lead | `src/setup/prelude.ts` |
| Option "Scene setup" | haiku | `src/setup/option.ts` |
| Tests: gate, prelude, option | haiku | `src/setup/prelude.test.ts`, `src/setup/option.test.ts` |
| Wiring: gap read before write, gate into quest intro | lead | `src/positionSave.ts`, `src/app.ts`, `src/quests/*` |

Gap: `gta-position-v1` field `t`, read in the app.ts position block before the first `writePosition`. No new save key.
Not done here: mid-quest arrivals, authored `setup` on the 15 tier-1 scenes (W4-10d).
