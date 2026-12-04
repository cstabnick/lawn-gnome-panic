# R2-FX01 Ground paint: soft edges, the scoured crest, the strand and the unmown west (foundation)
Wave: 1 · Depends on: — · Kind: Fix (shared render + paint)
Items: 11 (must 2, should 7, could 2) · Findings: G4 N2, G5#3, G6#11 (rest), G4#27, G4#22, G4#4, G5 N1, G3 N2, G6#8 (paint), G6#22 (paint), G6#23 (paint) · Decisions: D12, D16, D58, D68

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

The ground stops being pixel art. Paint kinds blend softly in the ground shader instead of switching per 2 m cell, the
frost band is a weight, and every region's edges (the north's snow, the east's dirt, the coast strand, the west's
fields) read as hand-painted. On top of that: D68's wind-scoured crest, a feathered strand behind Saltbucket, and the
paint half of the west's "unmown" items.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `terrainMesh.ts`, `textures.ts` (ground textures and the ground material only), `terrainPaint.ts` (incl.
  `eastGroundRules`, `finishPaint`) and `assembly/kernel.ts` (the Wasm paint mirror; sole owner this round)
- `landforms/northHighlands.ts` (`frostIsSnow`, snow paint), `landforms/theUnmown.ts` (paint only), the High Tarn's shore
  pad (`mountainRoutes/**` tarn/shore code only)
- `raceTrack/trackMesh.ts` (road-edge band only)
- `coast/dunes.ts` and the dune stamps in `south-shore.level.json`
- `campus/windFarm.ts` (crest tuft scatter only)
- `docs/lore` `pinwheel-ridge.md`

### Items (11)

- **G4 N2 + G5#3 + G6#11 rest** (polish, craft · **must**, GR8 foundation, D58) Paint edges are 2 m staircases everywhere
  - What: wherever two paint kinds meet the edge is a staircase: Mittenholt's green, the tarn shore, the Brim Gap fills,
    the Capwood floor (G4 N2); the Anthill's foot and summit and the Pinwheel flank (G5#3); every west edge outside the
    Unmown trails (G6#11). FX06's feather (`terrainPaint.ts:171`) only wobbles a border by one cell.
  - Fix: blend in the ground shader, not in the grid: sample the paint kind of the four nearest cells and mix their
    colours by the fractional position (or an alpha splat per kind), with a little noise in the weights. Keep the
    minimap's sampled colours and the Wasm mirror in parity (`landforms/northHighlands.test.ts` kernel parity,
    `terrainPaint.test.ts`). Must because three groups found it and every region uses it.
  - Re-check: `mitten.png`, `tarnnear.png`, `hairpin.png`, `gillford.png` (R2-B/g4); `mound.png`, `leapside.png`,
    `pinwheel.png`, `pinfar.png` (R2-B/g5); `croft.png`, `westfields.png` (R2-B/g6).
- **G4 N2 (frost band)** (polish, craft · **must**, D12) The frost band is a yes/no per cell
  - What: `frostIsSnow` (`landforms/northHighlands.ts:31`) is a binary per-cell choice, so D12's "patchy frost" band is
    pixel art. D12 asked for "an fbm-noised edge and a frost transition band".
  - Fix: make frost a snow *weight* 0..1 the shader blends (with the blend above). Keep the ≥ 70 % white test.
- **G4 N2 (tarn shore)** (polish, craft · should) The High Tarn's shore is a raised rectangular snow ledge
  - What: a right-angle snow ledge, then a square shingle cell (`tarnnear.png`).
  - Fix: find whether it is paint or a levelled pad; feather the pad's edge and round its corners; shingle as a soft band.
- **G4#27** (partly, craft · should, D58) The Brim Gap fills' snow edge is a saw-tooth
  - What: the lift-4 fill at (620, -1502) is dressed, but its snow edge is a row of triangles (`hairpin.png`). FX13 carried
    the snow-line wobble ("needs the region paint and the kernel").
  - Fix: after the blend, wobble the snow line with fbm over the batter; do not widen `fade` (FX13: breaks the Hatband
    drive-along).
- **G4#22** (partly, craft · could) The Capwood Run's dark road-edge band
  - Where: `raceTrack/trackMesh.ts` (unchanged since #372); `climb.png`.
  - Fix: fade the edge band into the verge colour over 1–2 m, or drop it where the verge is dirt.
- **G4#4** (open, spirit · could, D12) Falling snow never settles
  - Fix: only if the weight from the frost item makes it cheap: raise the snow weight a little during snowfall and let it
    melt back. Do not touch `weather/**` (R2-FX02 owns it this wave); read the weather state through its existing API.
- **G5 N1 + D68** (polish, spirit · should) Pinwheel Ridge: a wind-scoured snowy crest
  - What: FX14 painted the wind-farm site plus 10 m as grass (`terrainPaint.ts:119-120,155`); with FX12's white Rise it is a
    green rectangle with stepped edges on the white skyline (`pinfar.png`).
  - Decision: D68 (a), quoted below.
  - Fix: in `eastGroundRules` replace the crest's grass rule with scoured snow (snow blended thin with grass and earth),
    feathered over 8–12 m into the Rise's snow; bare ground or gravel only within ~3 m of each plinth and along the
    service track and the cable trench, never grey scree; scatter the existing bent-grass tufts along the crest
    (`campus/windFarm.ts`); could: lee-side drifts. One line in `pinwheel-ridge.md`. Re-shoot `pinfar.png`, `pinwheel.png`.
- **G3 N2** (polish, craft · should, D14) Outside the town the beach backs onto lawn along a ruler-straight seam
  - What: sand is painted for |x| ≤ 460 from z 1000; past that, a narrow sand strip with lawn behind it on a straight
    east–west line, and the minimap shows the hard band. No dunes or marram on the west strand (`a10-beachW`).
  - Fix: feather the sand edge with noise and widen it by 20–40 m in a wavy band; carry low dune stamps and marram tufts
    along the strand at a lower density (`coast/dunes.ts`, the level's stamps), as D14 specced for x −1000..1000.
  - Re-check: `a10-beachW`, `a11-headlandE` (R2-A/G3).
- **G6#22 (paint)** (partly, spirit · should, D16) The open west is still evenly mown lawn
  - What: the lone oak and bench stand in evenly mown lawn to the boundary fence (`westfields.png`, (-1150, 285)); the mow
    stripes west of x -1000 were carried by FX15 ("no stripe source in the west paint").
  - Fix: find the stripe source (ground material) and switch it off west of x -1000 except in gardens and the golf
    course; give the open fields a rough meadow paint with noise (tussock tone, worn paths). R2-FX05 adds the hedgerows,
    walls and copses in wave 2.
- **G6#23 (paint)** (partly, craft · should) Windfall Croft has crisp mow stripes inside the fence
  - Fix: long-grass paint inside the croft fence (no stripes), patchy at the fence line (`croft.png`, (100, 565)).
    R2-FX05 adds the run-down dressing.
- **G6#8 (paint)** (partly, craft · should, D16) Wader's Rest sits in mown lawn; the spit is a uniform beige plain
  - What: the field outside the reed wall is mown lawn to it (`waders.png`); inside, the ~100 m gravel spit is flat
    uniform beige (`waderscircle.png`).
  - Fix: wet reedbed paint (dark mud and reed green) outside the wall; break the spit with damp patches, darker gravel
    and puddle tones so only the circle's ground reads as "the only dry patch for a mile". R2-FX05 thickens the reeds.

### Decisions this epic applies (quoted from decisions.md)

- **D58 (grey stair-stepped rock on cuts):** "Rock paint only where the lore says rock (the Hatbrim, the Spine Cut, the
  Keyhole). Every other cut or fill is painted dirt or grass, with a wider batter. ... Smooth the stepped lips."
- **D12:** the Rise is white from the band road up; only Capwood and Mittenholt are thawed, each with a reason; an
  fbm-noised edge and a frost transition band; settling snow (#4) is a could.
- **D16:** the Unmown is unmown (must, done); the west should not be mown lawn between its set pieces (should).
- **D68 (decision):** "(a), a wind-scoured snowy crest. ... `terrainPaint.ts` `eastGroundRules`: replace the crest's grass
  rule with a scoured-snow paint (snow blended thin with grass and earth), feathered over 8–12 m into the Rise's full
  snow. No hard or stepped edge (the G4 round-2 N2 feather fix applies). Bare ground or gravel only within about 3 m of
  each mast plinth, and along the service track and the cable trench. Never grey scree (G5#27 stays fixed). Scatter the
  existing bent-grass tufts through the thin snow along the crest. No new prefab unless none fits. could: snow drifts
  banked on the lee (north) side of the plinths and the control hut, if the paint can do it. Add one line to
  `pinwheel-ridge.md` ('The wind keeps the crest scoured thin: snow in the lee, grass showing on the top.') and run
  `npm run lore`. Re-shoot `pinfar.png` and `pinwheel.png`."

### Out of scope

- Collision (CX1). Anything not listed, even in these files. Water, weather particles and the sky (R2-FX02).
- The minimap's region tints (R2-FX03 feathers them from the painted ground you leave in parity).
- West dressing objects (R2-FX05), the Pardonlin Left Bank rectangle (R2-FX04).

## Contracts this epic provides for later epics

- A soft paint blend every region gets for free; the blend's noise scale and the frost weight are exported so later
  paint rules use them. Document the blend in `docs/rendering.md` (one short paragraph).

## Risks and open questions (with the decision taken)

- The blend costs fragment time on every phone frame. Measure `gta-perf` at 390x844 at three spots (Pardonlin market,
  Capwood core, the spawn) before and after; ≤ +15% each. If over, blend two nearest kinds only, or lower noise taps.
- Kernel parity: the Wasm mirror must agree with the TS paint (tests exist); do the TS side first, then mirror.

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

- `npm run build -w games/gnome-theft-auto` and `npm test -w games/gnome-theft-auto` pass (incl. terrainPaint,
  northHighlands parity, trails tests).
- `bash tools/smoke.sh <url> #ui canvas` reports no console errors; `npm run zfight -- <url>` clean at Mittenholt, the
  tarn, the Anthill, the crest, the strand and the croft.
- GR9 perf numbers at the three spots, before and after, in your report and in `review/rounds.md`.
- `npm run lore` passes.
- Re-shoots with `node tools/gta-shots.mjs <url> docs/roadmaps/gta-batch-3/review/shots/R2-FX01/ <name>:<x>,<z>,<yaw>` at
  960x600 and `--size 390x844` under the editors' names; no visible stair edge at gnome height.
- Both musts resolved; the rest resolved or listed as deferred with the reason. Report in at most 30 lines.
