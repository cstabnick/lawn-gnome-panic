# R2-FX03 Phone driving camera, drive cluster, HUD, map, Gnomlet and UI sound
Wave: 1 · Depends on: — · Kind: Fix (UI and camera)
Items: 17 (must 1, should 7, could 9) · Findings: G7 N2, G7 N1, G4 N6 + G8 N4, G9#2 + G9 N1, G9#15, G2 N5, G9 N2, G9#24, G8 N2, G8 N3, G9 N3, G9 N4, G9#21, G9#7, G1 N7, G6 cross note, G2 cross note · Decisions: D37, D39, D40, D58

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

On a portrait phone you can see your own car above the buttons, and nothing on the HUD sits on anything else: the boost
bar, the crosshair, the run pill, speech bubbles and toasts each have their place. The big map reads as a hand-drawn
chart, the minimap is calm downtown, the Gnomlet uses its height, and footsteps and UI sounds go where they belong.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- `hud.ts` (sole owner this round), `ui/layers.ts`, `ui/dock.ts`, `bubbleClamp.ts`, `mapIcons.ts`, `bigMapView.ts`
- `camera.ts` (the drive `sizedView` framing and the interior branch), `input.ts` (read the cluster's measured rect;
  no control changes)
- `birding/scopeUi.ts`, `birding.ts` (arrow visibility only)
- `gnomlet/**`, `options.ts`, `sound/**` (ui.ts, watchLife.ts)
- `winter/runtime.ts` (the run pill only)
- the interior definitions: one additive `floor` field (`interiors/kit.ts` type + each interior's data)
- `tools/gta-touch-check.mjs`
- `quests/**` toast trigger for "A contract is waiting" only (one call site)

### Items (17)

- **G7 N2** (polish, craft · **must**) Portrait phone: a small car sits behind the touch buttons
  - What: at 390x844 the chase camera puts the vehicle at 60–70 % of the screen height, inside the drive cluster that grew
    to ~310 px with the Gas and Brake pedals (#400). The Petit Pois is half hidden behind Exit, Horn, Boost and Handbrake
    (`port-euro.png`), the Combine's cab under the same row (`port-combine.png`).
  - Where: `camera.ts` `sizedView` (look height, pitch); the portrait cluster height in `input.ts`.
  - Fix: on a portrait touch screen shift the framing up (`camera.setViewOffset` or a higher look point) so the vehicle's
    base sits ~40 px above the cluster's measured top. Check the Petit Pois, the Wespa, the Combine and the Snail-Coach.
    Must: the editor's top item; on a phone you drive by watching your car. Keep `camera.size.test.ts` green; add a
    portrait framing test (projected base y < cluster top).
- **G7 N1** (polish, craft · should) Portrait: the boost bar sits on Horn and Boost
  - Where: `hud.ts:192` (`.gta-bottom` at `bottom: sab + 275px`). Fix: place `.gta-bottom` from the measured cluster top
    (ResizeObserver, as the dock does, FX19 W1), or on touch show boost as a fill ring on the Boost button and drop the
    bar. Extend `gta-touch-check` to treat `.gta-bottom` children as rects (it missed this).
- **G4 N6 + G8 N4** (polish + nit, craft · should) The Wool Run pill runs under the minimap on a phone
  - Where: `winter/runtime.ts:604-618` (`hud.setLine(parts.join(' | '))`). Fix: two short rows on narrow screens ("82 km/h"
    / "0:10.2 · 8/11 · best 0:36.4"), or the full-width activity slot under the top row as golf does.
    Re-check `shots/R2-B/touch/skiP.png`, `port-wool.png`.
- **G9#2 + G9 N1** (partly + polish, craft · should) Big map: badges over names; straight-edged region wedges
  - Where: `hud.ts` `drawBig`, `layoutMapLabels`, the region tint behind `paintedGroundImage`.
  - Fix: add the drawn badge rects to `layoutMapLabels` as obstacles (a name moves or is skipped); draw region tints from
    the painted ground with a soft 2–3 px edge instead of sector polygons (or round and feather the polygons). Keep the
    region names. Re-check `desk-map.png`, `port-map.png`.
- **G9#15** (partly, craft · should) The minimap carries ~14 badges downtown at the spawn
  - Where: `minimapPlaces` caps places (`hud.ts:668`), quest-giver and living pins have no cap (`hud.ts:1375`).
  - Fix: cap non-objective pins to the nearest 3 and fade the rest, as places do. Re-check `port-heat.png`.
- **G2 N5** (polish, craft · should, D58) On the phone, toasts cover the speech bubble
  - Where: `bubbleClamp.ts hudCorners()` avoids only the top corners. Fix: add the toast stack's measured rect to the
    rects the clamp keeps clear of (or push bubbles below it on phones); extend `bubbleClamp.test.ts`.
    Re-check `phone-market` (R2-A/G2).
- **G9 N2** (polish, craft · should, D37) The Gnomlet's pinned row eats the tablet's height
  - Where: `gnomlet/gnomlet.ts` (the pinned dock). Fix: hide the pinned row on the home screen (the HUD shows the pins
    outside the tablet) or fold it into the header as small icons; in landscape use more tiles per row.
    Re-check `land-gnomlet.png`, `desk-gnomlet.png`; touch check: no overlaps.
- **G9#24** (partly, craft · should) Footsteps call every interior "wood" and pavements "grass"
  - Where: `sound/watchLife.ts:88` `stepSurface`. Fix: an additive `floor: 'wood' | 'stone' | 'earth' | 'concrete'` on each
    interior def (Moleman burrow earth, Gnomazon FC-1 concrete, the Bodega and the clubhouse as they are), read by
    `stepSurface`; on the ground, paved paint kinds and Pardonlin's paved decals map to stone. Add a test per mapping.
- **G8 N2** (nit, craft · could) The crosshair stays on screen in holstered activities
  - Fix: hide `.gta-cross` (`hud.ts:1184`) whenever the gun is hidden (`activityHidesGun()`, peaceful interior, emote).
- **G8 N3** (nit, craft · could) Skateboard, skis and sled show the vehicle boost bar
  - Fix: `boost: null` while `input.setActivity` is on for a ride (`hud.ts:2191`).
- **G9 N3** (nit, craft · could, D39) The bird-call arrow floats over activities
  - Fix: hide it while activity mode is on and during workplace panels, as under the map (`birding/scopeUi.ts`).
- **G9 N4** (nit, craft · could, D40) UI sounds go to the World slider
  - Fix: route `sound/ui.ts` (tablet tok, tap tick, call ring, Gnomey Bird) to the player SFX bus, as D40 said; or name
    them in the slider note.
- **G9#21** (partly, craft · could) The Sound note draws after the bird toggles in Options
  - Fix: move the note under its section heading (`options.ts`).
- **G9#7** (resolved claim, nit · could) The Exchange's empty Active and Open tabs read only "None right now."
  - Fix: `kitEmpty` with an action ("Ask Pip for work" / open the Jobs app), like the other empty states.
- **G1 N7** (nit, craft · could) Portrait interiors spend the top third of the screen on a flat ceiling
  - Fix: in portrait, pitch the interior camera down a little more or pull it closer so the floor fills the frame
    (`camera.ts` interior branch). Re-check `?interior=bodega` at 390x844 (`i-bodega-phone.png`).
- **G6 cross note** (nit, craft · could) First interior entry stacks two achievement toasts over the Gnomlet buttons
  (desktop, `intmole.png`, `intloam.png`, `inttent.png`)
  - Fix: toasts start below the top-right button row on desktop (`ui/layers.ts` slot), as FX19 did on phones.
- **G2 cross note** (polish, craft · could) "A contract is waiting at Pip Potsworth." sits at the top of every shot
  - Fix: toast it once per new contract (and on the Gnomlet badge), not on every region load.

### Decisions this epic applies

- **D37:** the Gnomlet is a tablet; apps open inside it. **D39:** the birding pill and its arrow stay off the big map,
  the tablet and cutscenes. **D40:** the UI sounds are on the player SFX path. **D58 (speech bubbles):** "Clamp bubbles to
  the safe area, cap their scale (smaller on phones), keep them clear of the HUD corners."

### Out of scope

- Control changes to the drive cluster itself (#400 stays). Activity HUDs owned by their epics (golf, court, skate stay as
  FX03 left them). The chef camera (R2-FX06). Collision. Anything not listed.

## Contracts this epic provides for later epics

- The measured cluster top (one exported getter) and the portrait framing offset; R2-FX06 uses the same safe-area numbers
  for the chef's portrait camera.
- The interior `floor` field; new interiors set it.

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

- Build and game tests pass (incl. `hud.fx19.test.ts`, `camera.size.test.ts`, `bubbleClamp.test.ts`, `gnomlet/kit.test.ts`,
  the new framing, floor and pin-cap tests); smoke clean.
- `node tools/gta-touch-check.mjs` at 390x844 and 844x390 reports no overlaps, with `.gta-bottom` now counted, for: a
  vehicle (Petit Pois, Combine), the Wool Run, the court, golf, skate, the big map, the Gnomlet home, the Exchange.
- Re-shoots into `review/shots/R2-FX03/` under the editors' names (`port-euro`, `port-combine`, `port-wool`, `port-map`,
  `desk-map`, `port-heat`, `land-gnomlet`, `desk-gnomlet`, `phone-market`, `i-bodega-phone`).
- The must resolved; the rest resolved or deferred with the reason. Sound items are not heard headless: say so in the
  report. Report in at most 30 lines.
