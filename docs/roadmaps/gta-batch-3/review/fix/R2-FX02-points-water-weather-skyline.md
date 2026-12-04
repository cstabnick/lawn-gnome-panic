# R2-FX02 Shared render: soft points, sea, foam, wake, ford, weather sky and the far skyline
Wave: 1 · Depends on: — · Kind: Fix (shared render)
Items: 9 (must 0, should 6, could 3) · Findings: G4 N1 (+G6#29 rest), G3#10 + G3 N4, G3#11, G3 N3, G4#21 + G4 N3, G9#26 (seen again by G1, G2), G3 N5, G6#26, G2 N7 · Decisions: D58

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

The last square points go, the sea looks like a sea from a boat as well as from the beach, the wake and the ford read
as water, rain never falls from a blue sky, and the far skyline stops showing ghost towers.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `weather/**` (render.ts, config.ts, the schedule and the weather toasts' trigger), `atmosphere.ts`
- `wake.ts`; `waterMesh.ts` and the `WATER` block of `config.ts` (bodies `water/saltwater`, the `saltcut` path)
- `cull.ts` and the far-skyline tower material (distance fog / LOD for towers only)
- `pardonlin/nightGlow.ts`
- `capwood/forest.ts` (`sporeMat` only), `golf/life.ts` (sprinkler spray material only), `capwood/run.ts` (the ford)
- Not `textures.ts` (R2-FX01 owns it this wave): water textures live in `waterMesh.ts`.

### Items (9)

- **G4 N1 + G6#29 rest** (polish, craft · should, D58) Capwood's spores and Hedgeworth's sprinklers are square points
  - Where: `capwood/forest.ts:293` (`sporeMat`), `golf/life.ts:314`; grep finds these two plus the getaway minigame.
  - Fix: export `softPointsMaterial(color, size, opts)` from `weather/render.ts` (the round flake texture, alpha test, size
    cap and near fade D58 gave the snow) and use it for both clouds; additive spores keep their blending. Add a test that
    no world `PointsMaterial` is created without a map (the minigame may be allow-listed with a reason).
  - Re-check: `ringnight.png` (R2-B/g4); the sprinkler at Hedgeworth.
- **G3#10 + G3 N4** (partly + polish, craft · should) Big beige patches on the sea out on the water
  - What: in every ski shot the sea is mottled with flat sand-coloured blotches 10–40 m across (`d01-ski-1..3`); from the
    beach it is fine. Probably the Saltwater's crest band tinted by the sky.
  - Fix: crests white or blue-white, at most ~3 m wide and broken, or driven by wave height instead of a static texture.
- **G3#11** (partly, craft · should) The shore foam is an even grey band by day
  - What: dark at night now, but by day a pale band of nearly constant width; the width noise in `waterMesh.ts:229` is
    about ±0.7 % of the body radius (`b01b`, `a07`, `a11`).
  - Fix: width noise in metres (±40–60 %), broken into patches, lighter and whiter at the wave line.
- **G3 N3** (polish, craft · should) The ski and tube wake is a trail of hard-edged squares
  - Where: `wake.ts` (shared with boats). Fix: a soft radial or V gradient per quad, alpha faded by age, overlapping
    quads blended into a ribbon. Re-check `d01-ski-1`, `d01-ski-2` (drive `?` the tow at the Last Tube as G3 did).
- **G4#21 + G4 N3** (partly + polish, craft · should) The Gill Ford still reads as a dirty patch
  - Where: `capwood/run.ts` (ford sheet and foam). Fix: lighter, more saturated water with a fresnel-like rim, broken white
    foam along the upstream edge, a spray puff when a vehicle crosses, two or three stones breaking the surface
    downstream. Re-check `gillford.png` (25 m up the road).
- **G9#26 regressed** (polish, craft · should) Rain streaks and "Overcast" toasts under a clear blue sky
  - What: G1 and G2 saw rain streaks in every daytime shot at the default start under a clear sky, and "Overcast. Perfect
    light for a getaway." toasts with a blue sky (`phone-teacup`, every G1 day shot). FX01 fixed it on its own shot only.
  - Fix: one source of truth: the sky's cloud cover and light follow the weather state from the first frame (no blue
    sky while it rains); the weather toast fires only on a real change, not at load. Add a test over the schedule's
    first state. Re-check any spawn shot at noon.
- **G3 N5** (nit, craft · could) The Saltcut's green water meets the sea in a hard rectangular seam
  - Fix: fade the ribbon's alpha over its last 30 m, or give the Saltcut the Saltwater colour from the bridge south.
- **G6#26** (open, carried, craft · could) Pale see-through towers hang in the sky over Windfall Croft
  - Fix: towers beyond the fog distance drawn opaque in the fog colour (or culled) instead of half-transparent; the
    carried note says "fog or tower materials". Re-check `croft.png` (R2-B/g6).
- **G2 N7** (nit, craft · could) Night window glow reads as flat paper up close
  - Where: `pardonlin/nightGlow.ts`. Fix: a soft vertical gradient or mullion cross on the glow, intensity below the lamp
    heads, or fade it within 6–8 m of the camera. Re-check `night-lane` (R2-A/G2).

### Decisions this epic applies

- **D58 (weather particles):** "Soft round sprites for snow. Leaf and petal sprites for blustery debris. Near-camera
  fade." The round-2 point clouds take the same fix, in shared code (GR8).

### Out of scope

- Ground paint (R2-FX01). Collision (CX1). Anything not listed.

## Contracts this epic provides for later epics

- `softPointsMaterial` in `weather/render.ts` for any later point cloud (R2-FX05 and R2-FX07 use it for any glow motes
  they add).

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

- Build and game tests pass; smoke clean; `npm run zfight -- <url>` clean at the ford, the Saltcut mouth and the shore.
- The new "no untextured points" test and the weather first-state test pass.
- Re-shoots into `review/shots/R2-FX02/` at 960x600 and 390x844 (night shots with `?time=night`) under the editors'
  names: `ringnight`, `d01-ski-1..3`, `b01b`, `a11-headlandE`, `gillford`, `croft`, `night-lane`, a noon spawn shot.
- Report in at most 30 lines: what landed per item, what was deferred and why.
