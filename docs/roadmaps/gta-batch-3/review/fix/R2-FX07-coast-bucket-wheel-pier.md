# R2-FX07 The coast: the bucket, the Spokewheel turned, the pier, the Queen and the stalls
Wave: 3 · Depends on: **CX1 merged** (the Spokewheel platform, G3 N1), R2-FX01 (the strand), R2-FX02 (sea, foam, wake) · Kind: Fix (region)
Items: 11 (must 1, should 4, could 6) · Findings: G3#5 + D63, G3 N10 + D61, G3#8, G3#9, G3#17 (b), G3#31, G3 N6, G3 N7, G3 N8, G3 N9, G3 N11 · Decisions: D14, D61, D63

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

The coast's landmark jokes read at a glance: Saltbucket is a giant sunk bucket (D63), the Spokewheel shows its face to the
promenade and the sea (D61), Long Spoon Pier reads as a spoon, the Bathtub Queen as a bathtub with sails. Then the small
things: the m43 bells, the stall keepers, the night lights, the names.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `coast/**` except `coast/dunes.ts` (R2-FX01's in wave 1)
- prefabs in `packages/prefabs/src/catalog/gta-coast.ts` (`giant-bucket-rim`, the spade, `spokewheel-stand` dressing, the
  Queen, stall pieces); keep CX1's platform deck as CX1 left it
- `quests/coastQuests.ts`; `quests/story/43-saltbucket-boardwalk.ts` (the three bells only; R2-FX08 owns every other row)
- `living/hamletDunelow.ts` (the hire sign), `boatTraffic.ts` (the patrol dinghy)
- `docs/lore` coast entries (`the-spokewheel.md`, `saltbucket.md`, `winkle-pennant.md`, ...)

### Items (11)

- **G3#5 + D63** (partly, spirit · **must**) The bucket still reads as a hoop over two kerbs
  - What: from the road (`a01-entr`, `h01-bucket-fromdunes`) the handle is a grey hoop whose ends hang 1–2 m over two low
    grey slabs; from the side (`h02-bucket-side`) the handle is a tall pole and the spade a red pole.
  - Fix: D63 as quoted: a continuous galvanised wall ~2–3 m proud of the sand with a rolled lip all round; the road passes
    through a cut in the wall; the handle's feet sit in lugs on the rim; the spade shows its blade and D-grip. One prefab
    change plus placement. Re-shoot `a01-entr`, `h01`, `h02-bucket-side`. The road cut must keep the road graph, traffic
    and the Dash clear (`parkedRoads` and race tests).
- **G3 N10 + D61** (polish, spirit · should) Yaw the Spokewheel about 45°
  - Fix: D61 as quoted. Yaw the whole stand group (stand, CX1's platform deck, bell, stool, fare tin, rope queue, Marram),
    `gondolaPos`, the ride camera and the set-down point, with the sign that turns the face towards the boardwalk entrance
    (0, 1072). The angle stays a pure function of `waveTime` (online sync unchanged); keep or add the test. Keep CX1's
    standing-height test passing in the new pose. Update the bell and platform coordinates in `the-spokewheel.md`.
    Re-shoot `a04-bwwest`, `c03-night-wheel`, `e01`–`e05`.
- **G3#8** (partly, craft · should) Long Spoon Pier reads as a railed walkway, not a spoon
  - What: from the beach the handle is a pale grey walkway on piles and the bowl cannot be told from it (`b01b-shipbeach`,
    `g01-ruth-bilge`, `a07-pierbeach`).
  - Fix: a bowl that reads from shore height: a raised, polished rim round the bowl with a visible dip, the handle
    tapering and thickening toward the bowl, a silver tone with a highlight line along the handle's edge; bunting or lamps
    along the rim (see N7).
- **G3#9** (partly, craft · should) The Queen's sails are edge-on and grey; the hull is a flat red slab
  - Fix: angle the sails so they show their face from the beach (moored, sails half-furled at an angle), cream canvas;
    give the hull the tub's rolled top rim visibly at shore height, and a second stripe or claw-foot details on the side.
    Moored only (R-185, GR10).
- **G3#17 (b)** (partly, craft · should) m43's three bells are not wired
  - Where: `ringSpokewheelBell(times = 1)` (`coast/spokewheel.ts:84`) is only called with no argument (`:210`, `:277`).
  - Fix: ring it three times at the m43 step that the scene and the brief call for (`quests/story/43-*.ts`), and test it.
- **G3#31** (partly, craft · could) The pier tour step says "Draw the Hat Watch patrol off", but no patrol appears
  - Fix: a Hat Watch dinghy that idles off the bowl during that step (`boatTraffic.ts`), or reword the step.
- **G3 N6** (nit · could) Stall keepers stand beside their booths (`coast/stalls.ts`)
  - Fix: each keeper inside the booth behind the counter, facing the promenade; counter wares ×1.5.
- **G3 N7** (nit · could) At night the stalls and the pier handle are dark
  - Fix: an emissive counter bulb or lit name board per stall (the night material from `coast/nightLights.ts`), low glows
    every 20 m along the handle and a ring of bulbs round the bowl lip. No real lights.
- **G3 N8** (nit · could) Winkle ×2 and Pennant on one beach
  - Fix: rename Winkle Pennant (`beachScenes.ts:36`) and her entry `winkle-pennant.md` (e.g. "Cockle ..."; run
    `npm run lore -- find <name>` first); optionally rename "Little Pip" at the carousel.
- **G3 N9** (nit · could) The treasure outro says "Under my own bed, the whole time"
  - Fix: "At the foot of my own bed, the whole time." (`coastQuests.ts` outro).
- **G3 N11** (nit · could) Dunelow has two deckchair hire signs 100 m apart
  - Fix: keep the beach stand; the village sign (`hamletDunelow.ts:169`) points to it: "DECKCHAIRS: ON THE BEACH. Falling
    over included."

### Decisions this epic applies (quoted from decisions.md)

- **D63 (decision):** "build the editor's recommended spec: a continuous galvanised wall about 2–3 m proud of the sand, with
  a rolled lip all round; the road passes through a cut in the wall; the handle's feet sit in lugs on the rim; the spade
  shows its blade and D-grip. Reason: canon 1. ... Fix round: one prefab change (`giant-bucket-rim` and the spade) plus
  placement. Re-shoot `a01-entr`, `h01`, `h02-bucket-side`."
- **D61 (decision):** "(b), about 45°. Pick the sign of the yaw that turns the face towards the boardwalk entrance (0,
  1072). ... Do it after G3 N1 (the solid platform blocker) [CX1], in the same epic, so the platform is fixed once in its
  new place. Yaw the whole stand group: the stand, platform, bell, stool, fare tin, rope queue and Marram. Yaw
  `gondolaPos` and the ride camera with them, and the set-down point. The angle stays a pure function of `waveTime`, so
  online sync does not change. Keep or add a test for it. Re-shoot `a04-bwwest` and `c03-night-wheel`. Update the bell and
  platform coordinates in `the-spokewheel.md` (GR1: positions follow the build) and run `npm run lore`."
- **D14:** the town's name is the object; dunes and sand under the boardwalk.

### Out of scope

- The platform's walkable deck and set-down height (CX1, G3 N1 and G3#17 (a)): consume them, do not redo them.
- The strand paint (R2-FX01), the sea, foam and wake (R2-FX02), the Dash (R2-FX06). Collision. Anything not listed.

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

- Build and game tests pass (incl. `boardwalk.test.ts`, the coast and tubing tests, `boatTraffic.test.ts`, CX1's
  coverage test and walk probe, the Spokewheel angle test); smoke clean.
- `node tools/quest-sim.mjs --headless --suite story` (row 43) and the coast quests in the quest sim pass;
  `node tools/quest-fuzz.mjs` clean on the coast quests.
- `npm run zfight -- <url>` clean at the bucket, the wheel, the pier bowl and the stalls (G3 still owes one).
- `npm test -w packages/prefabs`; `npm run lore`.
- GR9 perf on the boardwalk (390x844) before and after.
- Re-shoots into `review/shots/R2-FX07/` at 960x600, 390x844 and `?time=night` under the editors' names (`a01-entr`, `h01`,
  `h02-bucket-side`, `a04-bwwest`, `c03-night-wheel`, `e01`–`e05`, `b01b-shipbeach`, `g01-ruth-bilge`, `a07-pierbeach`,
  `c01-night-bw`, `c02-night-pier`, `b02-pickle`, `b04-office`).
- The must resolved; report in at most 30 lines.
