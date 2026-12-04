# R2-FX09 Hygiene: the race-sim timeout, duplicate names, the Tuesdays, the lore's draft status
Wave: 4 · Depends on: every other R2 epic merged · Kind: Fix (hygiene)
Items: 8 (must 0, should 7, could 1) · Findings: carried FX22 (race sim timeout), G10 N1, G5 N2 + G6 N2, G10#27 (Old Burdock), G6 N3 + G12 N5 (D25), G12#16, carried FX24 (223 loose matches), name check · Decisions: D25, GR1

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

The last clean-up before round 3: the full suite stops timing out on the race sim, no two characters share a name, the
"Tuesday" gag is back to its planted uses, and the lore's status field says what the game really uses, with checks so
none of these comes back.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `questSim/solvers/race.sim.test.ts` (timeouts only)
- `quests/story/62-cams-cell.ts` (the guard's name only), `country/camps.ts` (two camp names), `court/life.ts` (Old Burdock)
- every source string containing "Tuesday" outside the allow-list below (string edits only, any file); a new test next to
  the strings' owner (e.g. `src/tuesday.test.ts`)
- `docs/lore/**` (status fields, `hunters-camps.md`, `rootwell-quad-students.md`, Figwort's entry, the two "1200×1200"
  lines if cheap, `README.md`), `docs/lore/rulings.md` (new rulings), `tools/lore.mjs` (checks)

### Items (8)

- **Carried FX22** (should) `race-fizz-cup-final` times out at 60 s in the full suite (passes alone)
  - Where: `questSim/solvers/race.sim.test.ts` ("the Fizz Cup Final is solved, or fails as a content problem", line 26).
  - Fix: give the race sim suite a longer timeout (e.g. 180 s on that `describe` or the two `it`s), not a global raise;
    comment why (full-suite load). Run the full suite twice to confirm.
- **G10 N1** (nit, craft · should) Two HOA heavies are both called Grommet
  - Where: `quests/chapter1.ts:85` "HOA Enforcer Grommet" (act I), `quests/story/62-cams-cell.ts:46` "Lockup Guard Grommet".
  - Fix: rename #62's guard (e.g. "Lockup Guard Shim"; check with `npm run lore -- find <name>`), and its hint if it names him.
- **G5 N2 + G6 N2** (nit, craft · should) Eyebright and Knapweed are both quad students and hunter camps
  - Where: `campus/life.ts:108,114` (FX14's students) and `country/camps.ts:24,66` ("Eyebright's Shack", "Knapweed's
    Tent", FX15's later rename).
  - Fix: rename the two camps to unused plant names (`npm run lore -- find <name>` first); update `hunters-camps.md` and
    record the change as a new ruling amending R-272.
- **G10#27 (Old Burdock)** (partly, craft · should) "Old Burdock" (court regular, `court/life.ts`) vs Head Ranger Burdock
  Haybright
  - Fix: rename the court regular (and his lore line if any).
- **G6 N3 + G12 N5** (nit, craft · should, D25) "Tuesday" as a throwaway gag
  - What: 65 "Tuesday" strings in 35 source files. D25: once per place, about three per region; the Flock's Tuesday rule
    is planted canon; Cam's betrayal code is the story's Tuesday.
  - Allow-list (keep): the Flock (`societies/flock/**`, R-235 (6) "no sitting on Tuesdays"); Cam's code and its echoes
    (#35 rows and stage, `m35-salvage-raid.ts`, Cam's "Sorry about the Tuesday." in `m62-cams-cell.ts:130`); the prologue's
    "Must be Tuesday" (`ch1.ts`); the folly's "built on Tuesday and ruined on Wednesday" (planted lore); at most one more
    per region, the best one (G6 N3 suggests the east's "IRRIGATED SINCE TUESDAY" sign stays).
  - Change: Espalier End's notice and bubble ("HEDGE MEDIATION: ONGOING", `living/hamletEspalier.ts:255,263`); the Unmown
    rules board ("The HOA may visit on the first of never", `unmown/station.ts:15`); Figwort's lore "since Tuesday"; act IV:
    Diggs "You are a Tuesday." (`m61-diggs-medal.ts:87`), Hector "It was ready on Tuesday." (`m63-four-taps.ts:179`),
    Saxifrage "Since Tuesday. So it is stood." → "Since the last sermon. So it is stood." (`m64-all-hats.ts:407`); then the
    rest of the 16 "since Tuesday" lines and the regional extras (coast, Pardonlin districts, radio, brands, roadside,
    mechanic briefs, city and society quests) down to the D25 budget, each to another day, a time ("since the last
    rain"), or no day. Keep the voice (GR10): change the day, not the joke.
  - Check: a test that lists every "Tuesday" in `src/**/*.ts` strings and fails on any not in a commented allow-list
    (file + reason), with a per-region count ≤ 3 outside the planted uses.
- **G12#16** (partly, craft · should, GR1) 367 lore entries the game uses are still `status: draft`
  - What: 367 entries with `games: gnome-theft-auto` are `draft`, against `docs/lore/README.md:42` ("not yet used by any
    game"); a sample of 8 found 7 in the code by name (`bracken-pell`, `chanterelle-stook`, `the-anthill`, `the-dewdrop`,
    `grand-platz`, ...). FX24 flipped only exact-id matches.
  - Fix: flip the entries that are plainly in the game to `canon`: the entry's id, title or primary name appears in the
    game's source (word-boundary match, case-insensitive, names of 2+ words or distinctive single names). Review the
    ambiguous ones by hand; leave real proposals as draft.
  - Check: add to `npm run lore` (or `npm run lore -- audit-status`, run by `npm run lore`) a report of draft entries whose
    title or id appears in a listed game's source; it fails on any such entry not in a short commented allow-list. Keep
    `npm run lore` fast (cache the source text once).
- **Carried FX24** (should, GR1) Re-audit the 223 entries flipped to canon on a loose match
  - Fix: with the same matcher, list canon entries whose only evidence was a loose match (FX24/I4's list); revert the
    false ones to draft. Record counts (flipped, reverted, left draft) in your report.
- **Name check** (could) A check that fails on a character name used twice
  - Fix: a test (or lore check) over named NPCs in the cast tables, quest targets and resident lists that fails when two
    different characters share a full name or a distinctive first name; allow-list deliberate repeats with a reason.
    G6 N2 asked for it; it would have caught Grommet, Eyebright and Knapweed.

### Decisions this epic applies

- **D25:** "Running gags repeated until they become tics ... a running gag appears once per place and about three times
  per region, except planted ladders." (G6 N3's reading; the Flock's Tuesday is planted canon.)
- **GR1:** the cast tables and the code are the fixed points for names, positions and small facts; every lore change gets
  a ruling; `npm run lore` must pass.

### Out of scope

- Any other edit in the files touched for strings. New lore content. Collision.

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

- `npm test -w games/gnome-theft-auto` passes in full twice in a row (the race sim no longer times out); build passes.
- `node tools/quest-sim.mjs --headless --suite story` and `node tools/quest-fuzz.mjs` green (row 62 rename, story lines).
- `CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts` still 0 faults (the m61/m63/m64 lines changed).
- `npm run lore` passes with the new status check; the Tuesday test and the name check (if done) pass; smoke clean.
- Report in at most 30 lines: the counts (Tuesdays before/after per region, entries flipped/reverted/left draft), the
  renames.
