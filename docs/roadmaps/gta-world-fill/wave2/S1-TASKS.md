# S1: passenger-seat chase (task rows, written before the lead starts)

User words: "having quests where we are being chased and I'm shooting as passenger would be cool."

| Task | Owner | Files it owns | Done when | Status |
|---|---|---|---|---|
| S1-1: a "shoot from the passenger seat" objective (player in seat 1 of a moving car, aims and fires the existing gun, the NPC driver keeps driving a route) | Sonnet lead, Haiku workers | `src/quests/objectives*.ts` (new objective kind `passenger-shoot`), `src/mount.ts` (seat 1 occupancy), `src/gunHold.ts` (use only), new test files | a quest can start the objective with the player in seat 1; firing from seat 1 hits a target; test covers the seat and the kill | done: objective, runner, tally tests, app seat wiring (no steering, own-car skip, gun held in seat, camera holds look); firing itself is the existing gun, not re-tested with real bullets |
| S1-2: a chase quest using it (enemy cars chase; the player shoots; the chase ends by stop or by a kill) | Sonnet lead | `src/quests/` (one new quest file under `story/` or `sideQuests`), the quest's lore entry | the quest runs start to finish in the quest sim (`npm run quest-sim:suites` or the equivalent) | done: sq-change-for-a-twenty runs start to finish in the quest sim (bot wrecks chasers by marking them exploded, not real bullets) |
| S1-3: touch and keyboard controls for the seat shot (aim, fire), and controller where supported | Sonnet lead | the existing touch HUD only (use `src/ui/`) | aim and fire work on 390x844 with touch; no hover-only UI; 44 px targets | partial: touch cluster shows only Fire and Reload (gas, brake, horn, boost, radio hidden), checked at 390x844; keyboard move keys and left stick turn the aim, mouse and right stick look as before; the Exit button is still drawn but does nothing in the seat; no real device |

Checks: `npm run build -w games/gnome-theft-auto`; the touched test files; `npx tsc --noEmit -p .`; a smoke run; a screenshot of the seat shot at 390x844.
