# FX18 Jobs, activities and racing: roadmap

Brief: `../FX18-jobs-activities-racing.md`. Branch `fix/FX18` (from `gta-batch-3b`). Lead port 5518; worker ports 5581-5589.
Environment for every issue: `env.md`.

## Goal
Jobs feel like being somewhere (D27); jobs pay on one curve; wagers and trials make sense; shifts end the same way; the
meets have their own crowds (D10); the Lay-By and the Dash reach the sea (D15). Plus the orchestrator's follow-ups: fishing's
touch activity mode and the court camera (FX03), activity views the culler may prune (HB2), race rivals on the shared NPC
model (HB3).

## Foundation (lead, before the issues)
- `jobs/workDefs.ts` WORK_PAY: garbage 8 a bin at level 1 (was 4), Gnomazon 5 a parcel (was 3), mechanic base 55 (was 40) and
  XP 90 (was 60), comedy XP 35 (was 70) (G8#7, G8#20).
- `streetRace/types.ts`: `StreetMeet.crowdOnlyWhenRacing?`, `StreetMeet.pad?`, `MeetCast.cheers?` (contracts for issue A).
- `activityMode.ts`: `'fishing'` added to `ActivityKey` (issue L).

## Lead's own small fixes
- G8#10 Dewdrop (`dewdrop/runtime.ts`): a wrecked ball stays wrecked (saved) until bought at the workshop; a ball lost far
  away is fetched back free with a line; the buy spot refuses while the ball is whole.
- G8#21 dev hooks (`app.ts`): `?golf`, `?court`, `?skate` put the player at their place unless `?at=`; `?comedyset` walks into
  Le Petit Groan unless `?interior=`. (`?chefshift` enters the kitchen: issue E.)
- G8#31 party backlog rows (`packages/party/README.md`): chef rush, pack race, Gnomey Bird, all "later".
- G8#24 / D28: documented in `result.md` (every activity local, with its reason; 2v2 court first in the online backlog).

## Shape

One epic, 12 issues, all parallel (disjoint files), run at most 4 at a time (account limits).

| Issue | File | Findings | Worker |
|---|---|---|---|
| A | `A-meets.md` | G2#16 (D10), G3#27 pull-in (D15) | Sonnet |
| B | `B-wagers-trials.md` | G8#8, G8#13 | Sonnet |
| C | `C-rivals.md` | HB3 rivals on npcChassis | Sonnet |
| D | `D-dash.md` | G3#27 Dash + lore (D15) | Sonnet |
| E | `E-chef.md` | G8#4, #5 chef, #9, #18 chef, #28 | Sonnet |
| F | `F-gnomazon.md` | G8#5 Gnomazon, #17, #29 | Sonnet |
| G | `G-binlift.md` | G8#12, #5 lift, #27 | Sonnet |
| H | `H-comedy.md` | G8#6, #30 (D29) | Sonnet |
| I | `I-mechanic-client.md` | G8#23 | Sonnet |
| J | `J-shiftcard.md` | G8#32, #18 (card title and quotes) | Haiku |
| K | `K-economy-test.md` | G8#7, #20 (pins) | Haiku |
| L | `L-activity-views.md` | HB2 cull audit, FX03 fishing touch mode, G8#33 court camera | Sonnet |

Done when: `npm run build -w games/gnome-theft-auto`, `npm test -w games/gnome-theft-auto`, the race quest-sim suites, smoke,
zfight at the Saltbucket pad, re-shots of every finding's spot (`review/shots/FX18/`), `npm run lore`.
