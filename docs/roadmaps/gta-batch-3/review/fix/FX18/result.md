# FX18 result: jobs, activities and racing

Branch `fix/FX18` (from `gta-batch-3b`). Roadmap: `roadmap.md`; 12 worker issues (A-L) plus the lead's small fixes.
Shots: `docs/roadmaps/gta-batch-3/review/shots/FX18/` (git-ignored, local).

## Findings

| ID | Result | What landed | Evidence |
|---|---|---|---|
| G2#16 (D10) | fixed | Each meet has its own six cheers naming its own flagger (`streetRace/cast.ts`); Pardonlin's are Continental. Pardonlin's crowd (`crowdOnlyWhenRacing`) stands only while the book is open or a race from the Quai runs. | `meetScene.test.ts`; shot `lb1` |
| G3#27 (D15) | fixed (6 m short) | Tarmac pull-in pad with sand drift under the Saltbucket Lay-By (`meets.ts` pad, `meetScene.ts`, road and edge draw layers). `SALTBUCKET_DASH` continues down the coast spur and finishes at (0, 1066), the end of the road graph (the sign is at 1072; `streetTracks.test.ts` allows 6.5 m off-road). Lore entry and ruling R-271 updated. | `meets.test.ts`, `streetTracks.test.ts`, `npm run lore`; shots `sb`, `sb2` |
| G8#4 | fixed | Sage speaks in a strip under the kitchen header; the hidden toast is gone. | shot `chefD-4` |
| G8#5 (D27) | fixed | Chef: compact translucent panel, fixed camera on the pass and hob, bottom sheet on phones. Gnomazon: translucent bars and side panels over a fixed camera on station 1 and the conveyor, bottom sheet on phones. Bin lift: lower-third strip. | shots `chefD-4`, `gnzD-12`, `binLiftP-6` |
| G8#6 | fixed (partly verified) | Comedy wide shot over the front row with the poster in frame; a 1.5 s cut to each heckler; the first tomato of a set is followed in flight. Heads turning / arms folding not done (the seated crowd is a static interior NPC). | shots `comC-*`; cuts not shot |
| G8#7 | fixed | WORK_PAY: bin 8 a bin at level 1 (was 4), Gnomazon 5 a parcel (was 3), mechanic base 55 (was 40). `economyCurve.test.ts` pins the six workplace jobs: 20-25 Acorns a minute at level 1 (comedy about 12, exempt by design). | `economyCurve.test.ts` |
| G8#8 | fixed | A win pays back 1.8x the stake (the bookie's cut); a friendly win pays a 15 Acorn purse; a 100 stake brings pace x1.03, a 250 stake brings the meet's two fastest at pace x1.06, grip x1.03 (`STAKE_FIELD`, `rivalsForStake`). | `session.test.ts` |
| G8#9 | fixed | No rush until 8 career tickets; the first shift spaces tickets at 18 s with "Quiet one. Learn the pass." | `menu.test.ts` |
| G8#10 | fixed | A wrecked Dewdrop stays wrecked (saved) until bought at Hogweed's for 400 (lore R-227); a ball abandoned far away is fetched back free with a line; the buy spot refuses while the ball is whole. | `dewdrop/runtime.ts` |
| G8#12 | fixed | "Lift bin" only with the bin on the arm's side, within 3.5 m and level with the arm (`binOnArm`), else "Pull up with the bin on the kerb side"; the bin hops onto the claw and rides it; the dev hook parks correctly (the chassis was overwriting its pose). | `round.test.ts`, `bins.test.ts`; shot `binLift-9` |
| G8#13 | fixed | Time trials show `BEST 1:02.3 · GHOST −0.8` (green/red) instead of POS 1/1 (`RaceRunOpts.pill`, `ghostTimeAtGate`). | `ghost.test.ts`, `session.test.ts` |
| G8#17 | fixed | Shelf icons 44 px; the four wrong emoji fallbacks removed (name alone); hotkeys hidden on touch. | shot `gnzD-12` |
| G8#18 | fixed | Chef quit lines; the card wraps a quote only when it has no quote marks; title "Shift at <employer>". | `shiftCard.test.ts`; shots `chefQ-5`, `gnzQ-7` |
| G8#20 | fixed | Comedy XP 35 a set (was 70), mechanic 90 a car (was 60); XP a minute pinned 25-80 at level 1, spread at most 2x (now 42-51). | `economyCurve.test.ts` |
| G8#21 | fixed | `?golf`, `?court`, `?skate` place the player at their place unless `?at=`; `?comedyset` walks into Le Petit Groan unless `?interior=`; `?chefshift` enters the kitchen. | `app.ts` dev hooks |
| G8#23 | fixed (not shot) | The client walks to the car, reacts (cheer / shrug / facepalm by stars) with the brief's line in a bubble, and drives it off along the road for 10 s before despawn; a carjack during the drive-off is handled. No URL reaches the hand-back, so no shot. | `mechanic` tests |
| G8#24 (D28) | fixed (documentation) | See "Online" below. | this file |
| G8#27 (D27) | fixed | The lift's 2D diagram shows only on portrait phones; desktop and landscape get a strip with the swing/tilt bar while the 3D arm carries the action. | shot `binLift-6` |
| G8#28 (D27) | fixed | Diner pass strip: the plated dish's prefab icon slides off, the bell shakes, a customer reacts (12 lines by stars). | `kitchenUi.ts` |
| G8#29 (D27) | fixed (partly) | A tote slides along the conveyor for each new order; Kippy counts down the last 10 s; the quota is met with a line about the associates clapping (the associates are static interior NPCs, so they do not animate). | shot `gnzD-12` |
| G8#30 (D29) | fixed (partly verified) | The "TONIGHT:" poster grows with level (name from the player's gnome); at Cult Disappointment four gnomes come to boo and throw more tomatoes (capped). Only the level-1 poster was seen in a shot. | `show.test.ts`, `material.test.ts` |
| G8#31 | fixed | Backlog rows (later): gta-chef-rush, gta-pack-race, gta-gnomey-bird. | `packages/party/README.md` |
| G8#32 | fixed | Taxi, courier, pilot and boat end on the shared shift card when going off duty. | `jobs` tests |

## Orchestrator additions
- G8#33 court camera: pulled in about 20% (portrait (8, 14.5), landscape (6, 10.5)), tighter follow (`court/view.ts`).
- FX03 fishing: `setActivityOn('fishing')` and its own touch layout while the rod is out; touch check at 390x844 clean.
- HB2 culler check: the court render group was pruned exactly like golf (empty court under `?court=game`): fixed with the
  documented opt-out. Court life/build, skate, winter hill/pond and ice fishing are not affected (reasons in the L report).
- HB3 rivals: `raceAi.ts` steers with `steerForCurvature(pursuitCurvature(...))` and `throttleFor` (`exact: true`); the rival's
  racer corner model and rubber band are kept. Race quest-sim suites pass before and after (races 14/14, solver 2/2); a
  pace x1.06 rival test passes on both models.

## Online (D28: no new online activity in R1)
All local: golf (a shared round needs per-player ball relay and a merged card: a new system), the 2v2 court (a host-run
GJAM relay is a new system; **first item in the online backlog**), skate lines (solo score runs), every workplace job (chef,
mechanic, comedy, bin crew, fire, Gnomazon: single-player shift sims in DOM panels), the farm and the winter runs (solo
rides). Race modes already relay (SYS.race).

## Checks
- `npm run build -w games/gnome-theft-auto`: pass. `npm test -w games/gnome-theft-auto`: 570 files / 5938 tests pass.
- Race quest sims (`races.sim.test.ts` 14/14, `solvers/race.sim.test.ts` 2/2) pass after the rival and `pill` changes.
- `npm run lore`: pass (R-271 added). `bash tools/smoke.sh http://localhost:5518/ gta-gnomlet`: SMOKE OK.
- `npm run zfight` at the Saltbucket pad: "no three.js render seen" on three tries (two by the worker, one by the lead):
  recorded, moved on. The pad and drift sit on `LAYER.road` / `LAYER.edge` with lifts, and no flicker showed in shots.
- `gta-perf` not run: no density pass (the Pardonlin crowd now stands less often; the boo crowd is 4 gnomes indoors at
  level 5+).
- Touch check (fishing, 390x844): no overlaps.
- Re-shots (lead, port 5518): `chefD-4e` (hob, fryer, Sage behind a translucent rail, Sage's strip), `chefP-4` (bottom
  sheet), `gnzD-12`, `gnzP-12`, `binLift-6`, `binLiftP-6`, `comC-35`, `comP-20`; workers: Pardonlin `lb1`, Saltbucket
  `sb`/`sb2`, court, skate, winter.

## Carried over / known issues
- G3#27: the Dash ends 6 m short of the boardwalk sign (road graph ends at (0, 1060)); extend the spur road to reach it.
- G8#6 / #29: seated/static interior NPCs cannot animate reactions (no handle from the runtime).
- Comedy at 390x844: the front-row backs fall outside the narrow portrait view.
- Pre-existing: the 🔭 button overlaps Fire in the idle touch check (not this epic).
