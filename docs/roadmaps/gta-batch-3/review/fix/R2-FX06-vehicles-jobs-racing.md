# R2-FX06 Vehicles, jobs and racing: the wager cap, the meet off the forecourt, cabs, the chef's phone view
Wave: 2 · Depends on: R2-FX03 (portrait safe-area numbers) · Kind: Fix (systems content)
Items: 10 (must 0, should 6, could 4) · Findings: G8#8 + D66, G2 N4 + D62, G7#14 + D65, G8#5 + G8 N1, G8#6 + G8#29 (D67), G3#27, G7 N3, G7 N4, G8 N5, G8#30 · Decisions: D15, D27, D29, D62, D65, D66, D67

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

The big race stays a thrill and stops being a job (D66); the Opera forecourt belongs to the Opera (D62); the jump tests
cover Arcade as well as Casual (D65); the chef shift on a phone looks like a kitchen; the Dash reaches the sea; the
remaining cabs get wheels.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `streetRace/**` (session.ts, meets.ts, meetScene.ts, cast.ts, the offer menu), `raceTrack/defs/streets.ts`
  (`SALTBUCKET_DASH`)
- `workplaces/**` (chef camera and `kitchenUi.ts` header, comedy title and lines, gnomazon lines)
- `driveGrips.ts` (+ test), the cab prefabs of `taxi`, `hoa-van`, `snail-coach` and `petit-pois` (vehicle catalog file)
- `ramps.test.ts`, `RAMP_LAUNCH` (arcade boosts only), `vehicles.ts` landing heave (could only)
- `docs/lore` `pardonlin-boucle.md`, `sable-throttlewick.md` (positions and the cap line only)

### Items (10)

- **G8#8 + D66** (partly, craft · should) Cap the top stake: one 250 race per meet per in-game day
  - What: after FX18 (1.8x payout, 15-acorn purse, faster rivals at 100 and 250) a won 250 race still nets +200 in 1–2
    minutes, 4–8x a job (`streetRace/session.ts:32` `STAKE_FIELD`).
  - Fix: D66 (c), quoted below. In-memory state keyed by meet and in-game day (one 360 s cycle); no save key; online
    player races exempt; the bookie's in-voice refusal ("The big envelope is spoken for until tomorrow." at the Boucle;
    Turfton's in the Sable form); the 250 option shown greyed with "Tomorrow". Test `pickupPayout` and the offer gate
    together. Leave `STAKE_FIELD` as it is.
- **G2 N4 + D62** (polish, spirit · should) The race meet's board and regulars stand on the Opera forecourt
  - Where: `meetScene.ts:195-203` (`regulars` always built), the "LA BOUCLE DE PARDONLIN" board (`lb1`).
  - Fix: apply `crowdOnlyWhenRacing` (`meets.ts:25`) to the meet's board, vignettes and regulars too; Commissaire Fonce
    stays, at the Boulevard kerb at the forecourt's edge, off the portico axis, with a folding table and one small board
    (R2-FX04 keeps that ~4 x 3 m kerb spot clear while it dresses the forecourt). Extend `meetScene.test.ts`. Re-check `lb1`.
- **G7#14 + D65** (open, spirit · should test, could squash) Airtime: no gravity change
  - Fix: extend `ramps.test.ts` so every stunt ramp and Dean's Leap clears its designed gap in Arcade as well as Casual;
    if one fails in Arcade, tune that ramp's `RAMP_LAUNCH.arcadeBoost`, never the gravity. Could: an Arcade landing squash
    (feed landing `vy` into the body heave). Close G7#14 as "by design" in your report.
- **G8#5 + G8 N1** (partly + polish, craft · should, D27) On a portrait phone the chef shift looks into a dark void
  - What: at 390x844 with `?chefshift` the kitchen camera shows a dark floor and one pot; Sage is cut at the left edge; the
    "THE BELL IS NOT A TOY" sign is half under the job header (`port-chef.png`). Desktop: grey-box hob and fryer on a dark
    floor, Sage washed out behind the header, "Tap a ticket" floating (`desk-chef.png`).
  - Fix: a portrait camera preset: pull back and up, aim at the hob and the pass between the header and the bottom sheet,
    Sage fully in frame (or place her by the rail), the bell sign below the header's bottom edge; light the kitchen so it
    is not a void. Use R2-FX03's measured safe-area numbers. Re-shoot at 390x844 and 844x390.
- **G8#6 + G8#29** (partly, craft · should, D27, D67) Interior crowds cannot react: the lines carry it
  - Decision: D67 deferred the react handle (new system). "Where a line says the crowd reacts, it says so in the speaker's
    words ('They're folding their arms. That's a good sign, here.')".
  - Fix: audit comedy heckle/groan lines and Kippy's quota lines; reword the ones that describe a reaction nobody shows so
    the speaker carries it. Comedy on a portrait phone: keep the front row in frame (FX18 noted it falls out).
- **G3#27** (partly, spirit · should, D15) The Saltbucket Dash ends 36 m short of the deck
  - What: the Dash ends at (0, 1066), the end of the road graph, ~36 m short of the deck and 6 m short of the sign FX18
    aimed for (`f03-layby`).
  - Fix: move the finish gate onto the boardwalk entrance sign (0, 1072) or extend the spur to it; keep `race.sim` and the
    race e2e green.
- **G7 N3** (nit, craft · could) The Taxi, the HOA van and the Snail-Coach drive with hands on nothing
  - Fix: as FX17 did for the Crepe Van: a small wheel, spoke and column in each cab plus grip entries; remove them from
    `NO_CONTROL` (`driveGrips.test.ts:18`). The Taxi first (the taxi job's car).
- **G7 N4** (nit, craft · could) The Petit Pois's passenger hat goes through the roof
  - Fix: widen the sunroof to a two-seat opening (move the pod to the rear deck), or lower the passenger seat.
- **G8 N5** (nit, craft · could) "Tonight at Le Petit Groan: Hedges: What Is the Deal"
  - Fix: "Tonight at Le Petit Groan · Hedges: What Is the Deal" (`workplaces/comedy`).
- **G8#30** (partly, spirit · could, D29) The Cult Disappointment boo crowd is unseen
  - Fix: shoot a high-level set via the dev hook and fix anything that does not show.

### Decisions this epic applies (quoted from decisions.md)

- **D66 (decision):** "(c). The cap is per meet, so the three meets and the drive between them are the limit. When the cap
  is hit, the bookie says no in character and offers the 100 stake. The Boucle's bookie: 'The big envelope is spoken for
  until tomorrow.' Turfton's line takes the Sable form. The offer menu shows the 250 option greyed out with 'Tomorrow'
  (shown, not hidden, in GR5's spirit)." Fix round: "The state lives in memory, keyed by meet and in-game day. No save
  key: a reload resetting it is an acceptable leak. Online player races are exempt (no house money). Add a test for
  `pickupPayout` and the offer gate together. Leave `STAKE_FIELD` as FX18 set it."
- **D62 (the Opera forecourt):** "D10's aim stands: the forecourt belongs to the Opera. Apply `crowdOnlyWhenRacing` to
  the meet's board, vignettes and regulars as well. Commissaire Fonce stays, so the race can still be offered: she stands
  at the Boulevard kerb at the forecourt's edge, off the portico axis, with a folding table and one small board."
- **D65 (decision):** "(c). The values stay: `ARCADE_AIR.gravity` 30, `SIM_AIR.airGravity` 9 (18.8 total). ... should:
  extend `ramps.test.ts` so every stunt ramp, and Dean's Leap, still clears its designed gap in Arcade as well as Casual.
  If one fails in Arcade, tune that ramp's arcade launch through `RAMP_LAUNCH.arcadeBoost`, never the gravity. could: a
  landing squash for Arcade. Close G7#14 as 'by design'."
- **D67:** G7#16 (second lock-up) stays a could, not this round; G8#6/#29 react handle deferred, the lines carry it.
- **D27:** a job should feel like being somewhere: compact panels over a fixed workstation camera. **D15:** the Lay-By and
  the Dash reach the sea.

### Out of scope

- The forecourt's dressing (R2-FX04), ramp skins (R2-FX05), the HUD (R2-FX03), collision. G7#16 (deferred by D67).

## Rules for every R2 fix epic (from decisions.md and fix-plan-r2.md)

- Decisions are final for batch 3 (GR1–GR10, D1–D68). If a ruled fix proves impossible, take the ruling's fallback (or
  its cheaper option) and record it in `review/rounds.md` under "Round 2". Do not reopen the question.
- **Collision belongs to CX1** (running now). Do not add or change colliders, prefab footprints, `addRooftop` or
  walkable surfaces unless an item here says so. If you find a walk-through or standing-inside defect, list it in your
  report for CX1. When CX1 merges, rebase on it and keep its coverage test and walk probe green.
- **GR9 scope guard:** no new systems (the round-1 exceptions only: the `previously` field, the reward chip, scene
  weather, the Gnomlet `mount(root)` adapter, the ambient-gnome `y`/`surface` field, the vehicle capsule, quest-scoped
  stage sets, choice-gated outro steps). No new online modes. Density passes are measured with
  `node tools/gta-perf.mjs --cpu 4` at 390x844 at the densest spot, before and after, and may raise frame time there by
  at most 15%; otherwise instance, merge or cut until they fit. If the machine is loaded, say so with the numbers.
- **GR10 keep list:** the sign and dialogue voice, the HOA as the butt of the jokes, the gentle Flock, the kind moles,
  act IV's voices, Radio Adagio, the Spine Cut and the World's Edge, Casual handling and Casual-chassis traffic, the
  comms card on desktop, Gnomey Bird, the moored-only Bathtub Queen, "Tours at noon. Cargo at midnight." Rewrites add a
  clause; they do not replace a scene. Round 2 prefers **dressing what is there** over building more of it.
- **GR1 lore:** signature images change the game; positions, counts, colours and small facts change the lore. Every lore
  change gets a ruling appended to `docs/lore/rulings.md` (next free number on your branch; the orchestrator renumbers in
  merge order). `npm run lore` must pass.
- **D25:** a running gag appears once per place and about three times per region. Do not add a new "Tuesday", "41",
  "two hats" or "eleven" line; R2-FX09 audits them at the end.
- Priorities: **must** is done this round; **should** is done unless it blocks a must; **could** only if there is room.
  Bundle nits several to an issue.
- Edit only the files this brief owns. Hot files (`config.ts`, `app.ts`, save keys, the prefab catalog index,
  `rulings.md`, `AGENT_INDEX.md`) take small additive edits only; conflicts are resolved at merge.
- Prefab rule for every new object (`@lawn/prefabs`: reuse first, add a `PrefabDef` only if none fits), the z-fight rule
  for anything flat (`flatLayer(material, LAYER.<x>)`), mobile by default (390x844 and 844x390, 44 px targets), LF line
  endings. Workers (`haiku-worker`) never commit; the lead commits on its branch.
- Load: at most ~25 worker issues. If decompose finds more, do the musts first, commit a working state, and report the
  rest as deferred with the reason.

## Done when

- Build and game tests pass (incl. `ramps.test.ts`, `driveGrips.test.ts`, `session`/`meetScene` tests,
  `economyCurve.test.ts`, the race sim); smoke clean.
- `node tools/quest-sim.mjs --headless --suite story` still green (the meets appear in story rows);
  `node tools/gta-race-e2e.mjs` for the Dash if it runs on this machine.
- `node tools/gta-touch-check.mjs` at 390x844 and 844x390 for `?chefshift`, `?comedyset` and the meet offer menu: no
  overlaps. `npm test -w packages/prefabs` for the cab changes.
- Re-shoots into `review/shots/R2-FX06/`: `port-chef`, `desk-chef`, `desk-comedy`, `lb1`, `f03-layby`, `port-euro`
  (passenger).
- Report in at most 30 lines; list G7#16 and the react handle as deferred by D67.
