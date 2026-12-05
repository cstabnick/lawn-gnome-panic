Epic: FX18 Jobs and racing · Issue B: wagers that fit the economy, and a time-trial HUD with a target
Depends on: none · Worker: Sonnet (careful) · Port: none needed (5584 if you want a shot)

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
A street-race wager no longer pays five to eight times a job; free races are worth finishing; a big stake brings the
meet's best drivers; time trials show the best time and the gap to the ghost instead of "POS 1/1".

## Findings
- G8#8: `streetRace/session.ts` `pickupPayout(wager, place)` returns `2 * wager` on a win, 0 otherwise; WAGERS are
  [0, 25, 100, 250] (types.ts). At 250 a 1-2 minute race nets +250. Rivals rubber-band.
  Fix (decided): the bookie takes a cut: a win pays back `Math.round(1.8 * wager)` (net +0.8x); a 0-stake (friendly) win pays a
  small purse of 15 Acorns (paid through `q.economy.earn(15, 'Street race purse')`, reported in `RaceResult.won`); and the
  rival pace rises with the stake: in `start()`, for a pickup, build the rivals from `s.rivals` (the meet's roster, 3 with
  `pace`, `grip`, `aggression` fields, type RaceRival in quests/types.ts) as: stake 0 or 25: as given; stake 100: each pace
  x1.03; stake 250: the two fastest by pace only ("the meet's best two"), each pace x1.06 and grip x1.03. Put these numbers in
  one exported const (e.g. `STAKE_FIELD`) at the top of session.ts with a comment. Update `pickupPayout` and its tests in
  session.test.ts; add a test for the stake field selection (export a pure helper `rivalsForStake(roster, wager)`).
  Check `streetRace/index.ts` announce(): it toasts `+${r.won} Acorns` on a win with a stake; with the purse a friendly win
  should also mention the purse; index.ts is owned by another worker, so do NOT edit it: instead make sure `RaceResult.won`
  carries the purse, and mention in your report the one-line change index.ts needs (the lead will do it).
  Also check streetRace/save.ts `recordWin`/net winnings use (stake not counted) still makes sense; adjust only in session.ts.
- G8#13: a trial uses the race HUD pill `POS p/n LAP l/L time` (quests/objectivesRace.ts drawHud, ~line 380-405), which
  reads POS 1/1 alone and shows no target. Fix: for `kind: 'trial'` show `BEST 1:02.3 · GHOST −0.8` instead of POS
  (keep LAP/CP and the clock), the ghost gap in green when ahead (negative) and red when behind; no best yet: `BEST --`, no
  ghost: leave the GHOST part out.
  Contract: add to `RaceRunOpts` in objectivesRace.ts an optional
  `pill?: () => string | null` : when it returns a string, drawHud uses it in place of the `POS p/n` part (the string is
  trusted HTML made by session.ts; keep it short). Nothing else changes in objectivesRace.ts (quests use raceRun too: with no
  `pill` the HUD is exactly as before).
  In session.ts (trial): best = `deps.store.data().best[trackId]`; the ghost gap = the player's race time at the last gate
  passed minus the ghost's time at that same gate. The ghost (`GhostTrace`, ghost.ts) is samples of (t, x, y, z, yaw) at 5 Hz:
  find the ghost's time at a gate as the time of the sample nearest the gate's position (track.gates()[i] has x, z), or
  better, interpolate between the two nearest samples. Detect "passed a gate" from the tick: `RaceTick.dist` grows; gates
  are along the track (`track.gates()`, `track.locate(x, z, r)` gives `s`), so precompute each gate's `s` and the player's
  race distance at it. Keep it simple and test the pure part (e.g. `ghostTimeAtGate(trace, gate)` in ghost.ts with a test
  in ghost.test.ts, and a `trialPill(best, gap)` formatter).

## Files you own
streetRace/session.ts, streetRace/session.test.ts, streetRace/ghost.ts, streetRace/ghost.test.ts,
quests/objectivesRace.ts (only the `pill` option and its use in drawHud).

## Done when
- `npx tsc --noEmit -p .` clean for your files; `npx vitest run src/streetRace src/quests` passes.
- The quest race sims still pass (raceRun is shared): `cd games/gnome-theft-auto && npx vitest run --config vitest.sim.config.ts src/questSim/races.sim.test.ts`
  (slow; run it alone; if it times out, rerun once and report).

## Out of scope
streetRace/index.ts, meets.ts, meetScene.ts, cast.ts, types.ts (another worker), raceTrack/raceAi.ts (another worker).
