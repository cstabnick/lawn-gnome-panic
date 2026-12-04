# R2-FX04 Pardonlin: backyards and courtyards, edges to the fronts, the Jardin canal, the Opera forecourt, the Platz at night
Wave: 2 · Depends on: R2-FX01 (soft paint), R2-FX02 (night glow) · Kind: Fix (region, density)
Items: 12 (must 0, should 8, could 4) · Findings: G2#2 + D60 + G2 N2, G2 N1, G2#3, G2#4 + G2#9 + D62, G2#8, G2#19, G2 N6 + D62, G2#25, G2 N3, G2#21, G2#14, G2#22 · Decisions: D9, D10, D11, D60, D62

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

Coordinates: round-1 and round-2 coordinates are world coordinates; `pardonlin.level.json` points are shifted by the
level origin (-1600, 100).

## Goal

The finishing pass on Pardonlin's ground plan (G2: "not another rebuild"): the last lawn goes from the paved core, the
blocks no lane cuts become lived-in courtyards and backyards with a glimpse through a gate, the Jardin's river becomes a
formal canal, the Opera forecourt lingers like Radio Adagio's home, and the Platz glows at night. Measured on a phone.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `pardonlin/**` (districts/**, `groundPlan.ts`, gardens, lights, residents and vignettes), except `pardonlin/nightGlow.ts`
  (R2-FX02 just changed it; read it, use it) and anything under `streetRace/**` (R2-FX06)
- `pardonlin.level.json`; `config.ts` `WATER.courses.thymes` (additive)
- the euro-* prefab catalog file in `packages/prefabs/src/catalog/` (a wall-gate, a washing line or a kit piece only if
  none fits)
- `docs/lore` Pardonlin entries (`pardonlin-left-bank.md`, `pardonlin-old-town.md`, `the-thymes.md`, `the-folly.md`, ...)

### Items (12)

- **G2#2 + D60 + G2 N2** (partly, spirit · should; N2 nit) The blocks no lane cuts become courtyards and backyards
  - What: FX09's eight lanes are the best new thing in the game; the blocks without one are still open lawn, e.g. the Left
    Bank block at (-1757, -157) (`block-lb`), which also shows a hard-edged two-tone grass rectangle (N2).
  - Decision: D60 (b), quoted below. D9's "1–3 lanes per block" is amended to "the eight lanes as built".
  - Fix: Old Town shared courtyards (gravel or worn setts, washing lines, benches, a pump or bird-bath, bicycles, pots, the
    laundry quarrel vignette); Left Bank walled backyards (3–5 yards per block by low stone walls or picket fences, a
    different owner's story each); a garden wall with a gate or arch wherever the street can see in, one gate ajar per
    block. At least one readable vignette per block. Remove or feather the N2 rectangle. Instance the walls and lines.
  - Re-check: `block-lb` and two more block interiors per district (new shots).
- **G2 N1** (polish, craft · should, D9) Lawn margins between the paving and the fronts
  - Where: `pardonlin/groundPlan.ts` (road-relative bands plus named patches; nothing fills to the fronts). Spots: Bean
    Tower setts vs the Rue Haute (`ot1`), the Platz's east façades (`platzqueue`, `ot2`), the Groan alley (`groan`), the
    Thymes Walk quay (`thymes`), the Wicket's town side (`welcome`), lane mouths (`lane-violons`, `lane-bouchons`).
  - Fix: a `fill-to-fronts` pass (extend each square, quay and courtyard patch to the nearest row or quay line, or a flag
    band along every row's front face); setts up to Le Petit Groan's door. Extend `groundPlan.test.ts`.
- **G2#3** (partly, spirit · should, D9) The Platz's west half and the spawn view are bare
  - What: the west half of the setts court is an empty sheet (`boules-back`, (-1545, -240) facing south); the spawn opens on
    15 m of bare gravel (`ot2`). Fix: a boules pitch with players and benches, plane trees in a ring, a café terrace; and
    dress the spawn's first view (a flower stall or a fountain edge), not more paving.
- **G2#4 + G2#9 + D62 (the Thymes)** (partly, should) The Jardin's river becomes a formal canal
  - What: in the Jardin the Thymes still reads as a flat teal strip at lawn level (`jardinfountain`); from the river side
    the Jardin reads as lawn and tree rows; the rill court and the rose walk (`gardens.ts:209`, `:259`) are not visible from
    the round-1 spot.
  - Fix: D62 as quoted: stone coping kerb at lawn level, dark wall face down to the water (D9 fallback technique), clipped
    turf to the coping, no railings, a low balustrade only where the parterre's axis meets the water, a line of stepping
    stones and the sign "THE STONES ARE FOR THE JARDIN". Open a view from the river to the rill court or the rose walk
    (a gap in the tree row, a gate). Update `the-thymes.md` ("low mossy bank").
- **G2#8** (partly, craft · should) Basin Quay: the plank fence ends both axes; lawn either side of the allée
  - Fix: replace the town fence at the end of both axes with a quay end (bollards, a lamp, a view over the water) and pave
    or gravel the quay either side of the allée (`basin`, `gd3`).
- **G2#19** (partly, craft · should) The Grand Platz is the darkest place in town at night
  - Fix: light pools under the Platz lamps (decal pools, no point lights), the bandstand's bulbs, lit windows round the
    square (use R2-FX02's `nightGlow`). Re-check `night-platz`.
- **G2 N6 + D62 (the forecourt)** (polish, craft · should) The Opera forecourt is paved but bare
  - Fix (D62, "dress rather than narrow"): café chairs facing the steps "for the interval", a short queue at the ticket
    kiosk, a poster column, music stands. Keep the **Boulevard kerb at the forecourt's west/south edge, off the portico
    axis, clear** (about 4 x 3 m): R2-FX06 stands Commissaire Fonce there with a folding table and one small board. Do not
    edit `streetRace/**`. Re-check `adagio-close`, `lb1`.
- **G2#25** (partly, craft · should, GR9) Phone perf of the densest districts
  - What: FX09/FX10 measured on a loaded machine; triangles rose 40–135% (market 760k → 1781k).
  - Fix: measure `gta-perf --cpu 4` at 390x844 at the Platz, the Beetle Market and the densest backyard block before and
    after this epic; instance or merge the new walls, lines and chairs; if the market is still heavy, merge its stall
    goods per stall. Record triangles and draw calls as well as frame time.
- **G2 N3** (nit, craft · could, GR1) The folly is still a post booth in text
  - Fix: "a nine-stone arch with one stone missing, two broken columns and a fallen drum", keeping "built on Tuesday and
    ruined on Wednesday" (planted lore, leave it), in `gardens.ts:449` and `the-folly.md:15`.
- **G2#21** (resolved, nit left · could) The Place du Pot plaque cannot be read from the road camera
  - Fix: a larger plate on the plinth's road face (`signBoard`, flush).
- **G2#14** (resolved, could, carried from FX10, D11) New kit pieces for the side rows
  - Fix: only if room: one or two kit variants (a bakery front, a shuttered workshop) so side rows repeat less.
- **G2#22** (resolved in code, could) The Grand Wicket's welcome board, stamp and kepi were never framed
  - Fix: re-shoot the board close (`wickets.ts:140-151`) and fix anything that does not read.

### Decisions this epic applies (quoted from decisions.md)

- **D60 (decision):** "(b). D9's '1–3 lanes per block' is amended to 'the eight lanes as built'. ... **Old Town:** shared
  courtyards. Gravel or worn setts, not lawn. Washing lines strung across, benches, a pump or a bird-bath, bicycles
  against the walls, pots on the steps, the laundry quarrel as a vignette (two lines, one sock, two claimants). **Left
  Bank:** walled backyards. Each block is split into 3–5 yards by low stone walls or picket fences. Every yard has a
  different owner's story: a vegetable plot in rows, an espaliered pear, a shed, a table laid for one, an easel, a
  hammock, a compost heap with a sign. Grass stays, but broken by beds and gravel paths. **The street edge:** where the
  gap between two rows lets the street see in, close it with a garden wall (1.6–2 m, bone stone, coping) and a gate or an
  arch. Leave one gate per block ajar so the player gets a glimpse of the yard from the pavement." Fix round: "Use
  existing `euro-*` backyard prefabs. Add a prefab only for something with no fit (a wall-gate, a washing line). No
  hand-built meshes. Remove or feather G2 N2's two-tone grass rectangle as part of this. At least one readable vignette per
  block (the storytelling AC). GR9 perf at the densest block, before and after. Instance the walls and the washing lines.
  Re-shoot `block-lb` and two more interiors per district."
- **D62 (the Thymes in the Jardin):** "a **formal canal**: a stone coping kerb at lawn level, with a dark wall face down
  to the water (the D9 fallback technique), clipped turf to the coping, and no railings. A low balustrade only where the
  parterre's main axis meets the water. Add a line of stepping stones and a small sign ('THE STONES ARE FOR THE
  JARDIN'). ... Update `the-thymes.md`'s 'low mossy bank' line to match."
- **D62 (the Opera forecourt):** "D10's aim stands: the forecourt belongs to the Opera. Apply `crowdOnlyWhenRacing` to
  the meet's board, vignettes and regulars as well [R2-FX06]. Commissaire Fonce stays ... she stands at the Boulevard
  kerb at the forecourt's edge, off the portico axis, with a folding table and one small board [R2-FX06]. For N6, dress
  rather than narrow: café chairs facing the steps 'for the interval', a short queue at the ticket kiosk, a poster
  column, music stands."
- **D9:** grass stays only in the Jardin, the gardens and the backyards. **D11:** Pardonlin is not an HOA town.

### Out of scope

- The race meet's board, regulars and Fonce (R2-FX06). Collision (CX1: new walls need colliders; list them for CX1 or, if
  CX1 has merged, follow its pattern and keep its coverage test green). Anything not listed.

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

- Build and game tests pass (incl. `groundPlan.test.ts`, `pardonlin` tests, `life.test.ts`); smoke clean.
- `npm run zfight -- <url>` clean at the new courtyards, the Jardin canal, the forecourt and the Basin.
- `npm test -w packages/prefabs` if a prefab was added; `npm run lore` passes.
- GR9 perf at the Platz, the Beetle Market and the densest block, before and after (frame time, triangles, draw calls)
  in the report and in `review/rounds.md`.
- Re-shoots into `review/shots/R2-FX04/` at 960x600, 390x844 and `?time=night` for `night-platz`, under the editors'
  names (`block-lb`, `ot1`, `ot2`, `platzqueue`, `groan`, `thymes`, `welcome`, `boules-back`, `jardinfountain`, `basin`,
  `gd3`, `adagio-close`, `lb1`, `night-platz`) plus the new block shots; touch check at 390x844 in a lane.
- Report in at most 30 lines.
