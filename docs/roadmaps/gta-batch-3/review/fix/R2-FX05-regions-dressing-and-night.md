# R2-FX05 Regions: the Double Pot, Turfton details, the east at night, the lodge, the west's walls and fields
Wave: 2 · Depends on: R2-FX01 (soft paint, the west's paint half), R2-FX02 (soft points) · Kind: Fix (regions, dressing)
Items: 22 (must 0, should 12, could 10) · Findings: G1#10 + G1 N1, G1 N2, G1#16 + G1 N4, G1#18, G5 N3, G5#13 + G5 N4, G5#25, G5#24, G6 N1, G6#8 (reeds), G6#22 (dressing), G6#23 (dressing), G1 N3, G1 N5, G1 N6, G1 N8, G1#4, G1#5 (posters), G5 N5, G4 N4, G4 N5, G6 N4 · Decisions: D8, D16, D21

Inputs: the round-2 findings files `review/round2/G<n>-*.md` (full text of every item below), the round-1 files `review/G<n>-*.md` (for rows marked partly), `review/decisions.md`, `review/fix-plan-r2.md`, `AGENTS.md`, `SOUL.md`, the game's rows in `AGENT_INDEX.md`. Paths are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/` or `tools/`. Line numbers are from commit 3c09d9e3; confirm each before writing an issue. Editors' shots (local, git-ignored): `review/shots/R2-A/` (G1–G3), `review/shots/R2-B/` (G4–G6), `review/shots/R2-C/` (G7–G9), `review/shots/R2-D/` (G10–G12).

## Goal

Finish what round 1's fixes created or left half done in Turfton, the east, the north and the west: the Double Pot's
outer streets and its helipad, the park ramp and Dean's Leap, Rootwell at night, the lodge's sock, and the west's walls
and fields. Mostly dressing; no rebuilds.

## Scope

### Owned files (this epic may edit these, and only these, plus tests next to them)

- Turfton: `city/megaBlock.ts` (Double Pot foot, tunnel lamps), the towers' ground-floor dressing for the two Double Pot
  halves (`towers/**` dressing call sites only), `interiors/showcase/doublePot.ts` (roof arrival), `interiors/showcase/flat3b.ts`
  (sticky note), `districts.ts` (Gnorwin Clayfoot Park beds), `rampSkins.ts` (park and `deans` skins), `societies/underspan/build.ts`,
  `homes/townHomes.ts` (Kerb Row painter), `worldChanges/rows/saucerCourt.ts` (W09 hammock), skyway column dressing
- East: `campus/**` except `campus/windFarm.ts` (R2-FX01 changed its tufts in wave 1; you may read it)
- North: `winter/slopeLife.ts` (`litWindow`), the `woolly-sock-lodge` prefab
- West: `country/westCountry.ts`, `country/croft.ts`, `societies/loamdeep/moleman.ts`, the Wader's Rest reed dressing in
  `societies/flock/build.ts` (reeds only; the Standing Lady is R2-FX08's in wave 3), `unmown/marsh.ts` if the reed wall
  lives there
- Prefabs: `drystone-wall` (`packages/prefabs/src/catalog/gta-hamlet-kit.ts`), `woolly-sock-lodge`, `rootwell-grandstand`,
  and the hammock / flower-bed / trestle pieces if none fits
- Lore lines for these places (positions only, GR1)

### Items (22)

Turfton

- **G1#10 + G1 N1** (partly + polish high, craft · should, D8) The Double Pot's outer streets are 9 m blank pot walls with
  shop awnings sticking out over nothing
  - Where: `city/megaBlock.ts` (`OFF_FOOT = 0.66`, `FOOT_H = 9.3`), the towers' ground-floor awnings; shots `dpot-side.png`
    (140, -55, facing north), `dpot-side2.png` (146, -63). Along x 69, x 171 and z -69 / -111: 42 m of blank wall per side.
  - Fix: drop the awnings on the two pot halves (skip ground-floor dressing when the tower is a pot); give the foot street
    life that belongs to a pot: two or three drainage-hole shop windows per side (the hole-window prefab at ground scale,
    lit at night), a door with a beige THORNE canopy on the z -69 face, a terracotta "price sticker" sign ("DOUBLE POT · 2
    FOR 1"), planters along the foot. Or start the foot above the shop band (y ≈ 4.5) so the glazing shows under the pot.
    Lead picks one; both satisfy D8.
- **G1 N2** (polish, craft · should) The Thorne Helipad sits at the bottom of a slot between two pot walls
  - Where: `interiors/showcase/doublePot.ts` arrival (120, 9, -77.5); `i-roof.png`.
  - Fix (G1 left the choice to the fix round; take the cheaper unless it fails): dress the slab as a landing slot: wind sock
    on a pole, red edge lights, a "THORNE HELIPAD · HOVER WITH CONFIDENCE" plate, the arrival turned south to the slot's
    open end so the first view is the city, and the player placed standing at slab height (no fall pose). Fallback: move
    the pad and the arrival onto the east pot's roof inside its rim. Keep `entryView.test.ts` green; check #21's scenes
    still frame (read `quests/stages/` only; do not edit them).
- **G1#16 + G1 N4** (partly + polish, craft · should, D21) The park ramp still reads as dirt, not timber and turf
  - Where: `rampSkins.ts` park skin; ramp at (-42, 36); `ramp.png`. Fix: check the turf material is on the top face (it may
    be on the underside after the winding fix); a visible turf top with timber edge boards; no yellow hazard stripes in
    parks. Do not change the ramp's geometry or launch (R2-FX06's arcade test pins it).
- **G1#18** (partly, craft · should) The W09 hammock reads as a red table on legs
  - Fix: sag in the middle, rope ends to the posts, something in it (a blanket, a book) (`worldChanges/rows/saucerCourt.ts`;
    `w09-saucer.png`, `?worldchange=W09`).
- **G1 N3** (nit · could) The park's flower beds are flat pink mats (`districts.ts`, near (-42, 36..47))
  - Fix: a low timber or brick edge and a row of flower prefabs; keep `flatLayer`.
- **G1 N5** (nit · could) The Underspan's oil stains read as holes (`societies/underspan/build.ts`)
  - Fix: dark brown, 40–60 % opacity, soft irregular edge, fewer near paths.
- **G1 N6** (nit · could) The Kerb Row painter reads as a fallen gnome (`homes/townHomes.ts`)
  - Fix: kneeling (one knee down, torso upright), brush arm out, pot beside him.
- **G1 N8** (nit · could) The tunnel lamps do not light the road (`city/megaBlock.ts` `tunnel-lamp`; `n-tunnel.png`)
  - Fix: warm decal light pools under every second lamp (no point lights).
- **G1#4** (nit left · could) Flat 3B's right-wall sticky note sits under the HUD buttons on entry (`flat3b.ts`)
  - Fix: move it lower or to the facing wall.
- **G1#5 carried** (could) The skyway column posters (FX01 carried): a poster band on two or three columns.

East

- **G5 N3** (polish, craft · should, D21) Dean's Leap is a blank 6 m slab from the landing side
  - Where: `rampSkins.ts` `deans` end faces; `leapnorth.png` (1238, 100). Fix: open the underside under the lip: two
    timber trestles with cross-bracing instead of a solid end, plank ends on the lip face; hang the existing "LANDING:
    OPTIONAL" board on the trestle. Visual only: keep the ramp's surface and launch unchanged (R2-FX06 tests it in Arcade
    and Casual).
- **G5#13 + G5 N4** (partly, craft · should) Rootwell's quad is a black field at night
  - Fix: decal light pools under the quad lamps, lit path edges, more warm windows (`campus/quad.ts`, `campus/grounds.ts`);
    `nquad.png`.
- **G5#25** (partly, craft · should) The runway edge lights are pinpricks with no halo
  - Fix: a soft halo sprite per light (R2-FX02's `softPointsMaterial` or a billboard), brighter threshold lights
    (`campus/field.ts`; `nfield.png`).
- **G5#24** (partly, craft · should) The Rootwell Field apron is still a grey plain
  - Fix: scale up and group what is there (chocks, lines, carts), a second parked plane or a fuel bowser, painted stands and
    a windsock; break the concrete with patched slabs (`apron.png`, (1238, 500)).
- **G5 N5** (nit · could) The Clod's back is olive grey at noon (`rootwell-grandstand` back material)
  - Fix: warmer, lighter stone like the gate pillars, block lines, a lighter cornice.

North

- **G4 N4** (nit · could) The lodge's sock reads as a candy-cane chimney (`woolly-sock-lodge` prefab)
  - Fix: a foot longer and fatter than the leg (~60 % of the length), a contrasting heel and toe, hung from a short line or
    peg so it droops.
- **G4 N5** (nit · could) The lodge's lit windows are flat yellow at noon (`winter/slopeLife.ts` `litWindow`)
  - Fix: dark glass by day, the warm emissive fades in at dusk only.

West

- **G6 N1** (polish, craft · should) The west's dry-stone walls read as stacked painted boxes
  - Where: `drystone-wall` (`gta-hamlet-kit.ts:159-182`: eleven boxes, three tints in a regular pattern); ~970 pieces
    placed by `country/westCountry.ts`. Fix: stones of varied length and height (0.3–0.7 m), one warm-grey tint family with
    small variation (no blue, no near-black), a slight batter, a row of upright coping stones, a tuft of moss; keep the part
    count low and instanced; vary yaw and scale per placement so no two runs look the same. GR9 perf in the west fields.
- **G6#8 (reeds)** (partly, craft · should, D16) Wader's Rest's reed "wall" is one row of spaced tufts
  - Fix: a dense, layered reed bed (two or three ranks, varied heights) round the spit, with the gate inside the reeds,
    not in an open field; the circle reads as the only dry patch (R2-FX01 painted the wet ground). `waders.png`,
    `waderscircle.png`.
- **G6#22 (dressing)** (partly, spirit · should, D16) The open west between the set pieces is empty
  - Fix: on R2-FX01's meadow paint: hedgerows with gaps and field gates, a few copses, a field barn or hay ring, the new
    dry-stone walls along lanes; not a uniform scatter. GR9 perf at (-1150, 285).
- **G6#23 (dressing)** (partly, craft · should) Windfall Croft is not run-down
  - Fix: on R2-FX01's long-grass paint: a leaning gate, a broken pane, a sagging fence run, nettles by the shed
    (`country/croft.ts`; `croft.png`, (100, 565)).
- **G6 N4** (nit · could) Two signs in Moleman's burrow are cut by the round wall (`societies/loamdeep/moleman.ts`)
  - Fix: hang them on the segment faces (offset along each segment's normal) or between the root posts (`intmole.png`).

### Decisions this epic applies

- **D8:** City Hall and the Double Pot must read from the street (landmarks must); homes should read as a garden town.
- **D16:** the Unmown is unmown; the west should not be flat mown lawn between its set pieces; GR9 perf for density.
- **D21:** stunt ramps get a place-specific skin (timber and turf in the park; Dean's Leap a dean's plank ramp), not the
  neon kit look.

### Out of scope

- Ground paint (R2-FX01, done in wave 1), ramp geometry and launch (R2-FX06 tests), the Standing Lady (R2-FX08), story
  stages, collision (new solid dressing: list it for CX1 or follow CX1's pattern if it has merged). Anything not listed.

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

- Build and game tests pass (incl. `entryView.test.ts`, campus, westCountry, interiors tests); smoke clean.
- `npm run zfight -- <url>` clean at the Double Pot (G1 still owes one: run it on a quiet machine or say why not), the
  park, the apron, the croft and the west fields; `npm test -w packages/prefabs` passes.
- GR9 perf at the Double Pot block and at (-1150, 285) in the west, before and after.
- Re-shoots into `review/shots/R2-FX05/` at 960x600 and 390x844 (and `?time=night` for night items) under the editors'
  names: `dpot-side`, `dpot-side2`, `i-roof`, `ramp`, `w09-saucer`, `underspan`, `kerbrow`, `n-tunnel`, `leapnorth`,
  `nquad`, `nfield`, `apron`, `clodback`, `lodge`, `croft`, `espalier`, `westfields`, `waders`, `waderscircle`, `intmole`.
- Report in at most 30 lines.
