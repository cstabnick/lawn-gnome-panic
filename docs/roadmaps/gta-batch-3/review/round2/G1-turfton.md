# G1 Turfton: editorial review, round 2

Editor: R2-A (G1). Branch `review/R2-A` from `upstream/gta-batch-3b` (86f311df-era batch). Dev server `:5531`, headless
Edge, `tools/gta-shots.mjs` at 960x600 and 390x844, `tools/gta-touch-check.mjs` at 390x844 and 844x390, interiors via
`?interior=<id>` with a save that owns Flat 3B (`--storage`), world changes forced with `?worldchange=W02|W03|W09`,
night with `?time=night`. Shots: `shots/R2-A/G1/` (git-ignored; paths below are relative to that folder).
Not done: zfight (FX07/FX08 could not finish it either; still owed on a quiet machine), a real phone, story
playthroughs (#6/#7/#15/#21/#62), the W03 opening-day crowd and the W17 endings on screen (covered by tests only), the
Underspan manifesto boards close up. Collision not reviewed (CX1).

## Verdict

Round 1's three blockers are gone. City Hall is an upside-down terracotta pot with astroturf steps and reads as a joke
from the forecourt; the tunnel lanes are clear and lit; the roof lift no longer drops the camera in a kiosk. Founders'
Green has its condemned notices (with the nest), the estates go survey → build, the Gutter Bowls wall is a proper
mural with a stair, Kerb Row reads as glazed pots, the Bodega is a shop, and interiors have ceilings instead of sky.
This is a real step toward "hand crafted".

What is left is mostly what the fixes created: the Double Pot's new pot shells turned its four outer streets into blank
9 m terracotta walls, with the old towers' shop awnings still sticking out of them over nothing; and the helipad now
sits at the bottom of a slot between two leaning pot walls. Smaller: the park ramp still reads as a dirt wedge, the
hammock reads as a red table, the Underspan's oil stains read as holes.

## Round-1 findings

| # | Title | Status | Evidence |
|---|---|---|---|
| 1 | HOA cell and café table in the tunnel lanes | resolved | `dpot-tunnel.png` (lanes clear, lamps, portal plate); `stageSets.test.ts` road and window tests (FX05) |
| 2 | City Hall does not exist | resolved | `cityhall.png`, `cityhall-land.png` (844x390): tiered pot, CITY HALL plaque, astroturf steps, podium |
| 3 | Roof lift puts the camera in the kiosk | resolved | `i-roof.png` (pad ahead, no yellow screen); `entryView.test.ts`. See new #2 for what the arrival now shows |
| 4 | Interior wall signs float | resolved | `i-flat-w09.png`, `i-diggs.png`: signs on visible walls only. Nit left: Flat 3B's right-wall sticky note sits under the HUD buttons on entry (FX02 noted it) |
| 5 | Undersides render as black-green voids | resolved | `dpot-tunnel.png`, `dpot-far.png` (skyway underside grey), `underspan-span.png` (Span deck grey). Skyway column posters not done (FX01 carried, could) |
| 6 | Homes read as a European city (spirit) | resolved (per D8 a) | `kerbrow.png`, `kerbrow-phone.png` (terracotta / glaze-green / glaze-blue pots, hole windows), `saucer.png` (terracotta wings, hole windows), `dpot-far.png` (two pots). Downtown towers unchanged by ruling |
| 7 | Founders' Green named before #15 | resolved | `condemned.png` (CONDEMNED BY ORDER OF THORNE LAWN & ORDER, nest on the stake); `foundersGreenNames.test.ts` |
| 8 | Estates always up | resolved | `estates1.png` (survey: pegs, surveyor with tripod), `w02-estates.png` (build: hoarding, mud, frames, cones); `n-estates.png`; `estates.test.ts`. W17 endings not seen |
| 9 | Boulder, blank hoardings, box homes, forest floor | resolved (partly seen) | `w02-estates.png` (mud floor, frames). Show-home faces and outer joke boards not re-shot |
| 10 | Double Pot has no street presence | partly | Tunnel door done: `dpot-door.png` (canopy, THORNE EVEN-ESTATES sign, A-board, model display). Outer faces got worse: see new #1 |
| 11 | Sky or void above walk-ins | resolved | `i-flat-w09.png`, `i-diggs.png`, `i-bodega-phone.png`: ceiling, not sky. See new #7 on phones |
| 12 | Weapons in the flat | resolved | `i-bodega-phone.png` (Leave / Jump only, touch-check: no Guns/Aim/Fire); `i-flat-w09.png` (no Pistol in the HUD) |
| 13 | Street barks inside the flat | resolved | `i-flat-w09.png` (no bark); the same bark toasts outside in `w09-saucer.png`, as it should |
| 14 | Diggs: spawn faces a wardrobe | resolved | `i-diggs.png` (open room, sign over the bed) |
| 15 | Gutter Bowls blank wall | resolved | `gutter.png`: acorn-sun, GB, crown, "THE GUTTER BOWLS est. the day it rained", stair, benches, NO SKATING plate |
| 16 | Park ramp is a black wedge with cyan | partly | `ramp.png`: cyan gone, NO RAMPING sign there, but the ramp reads as a bare dirt wedge with yellow edge stripes, not timber with a turf top; the pink "flower bed" strips beside it read as flat pink mats (new #3) |
| 17 | Underspan / Saucer Court jokes unreadable | resolved (partly seen) | `saucer.png` (court plates readable at range), `underspan-span.png` ("THIS STRUCTURE IS NOT A STRUCTURE" readable). Manifesto boards not re-shot |
| 18 | W09 hammock floats on the façade | partly | `w09-saucer.png`: it now hangs between the washing-line posts, but from the courtyard it reads as a red table on legs (no sag, no rope ends, nothing in it) |
| 19 | Flat 3B ignores Pip | resolved | `i-flat-w09.png` (bedroll and toolbox by the door, left) |
| 20 | Bodega is a living room | resolved | `i-bodega-phone.png`: two stocked shelves, cooler, counter stand |
| 21 | Stage set coplanar with the façade | resolved | lockup-row removed (FX05; zfight at the door clean per FX05). Forecourt paving / Kilnside patches carried (could), not re-checked |
| 22 | Underspan raw site on sand | resolved | `underspan.png`, `underspan-span.png`: packed earth, festoon bulbs, tables. See new #5 |
| 23 | W03 crowd stands forever | resolved (test only) | `greenAndBarn.test.ts`; `w03-open.png` shows nothing wrong at Gnorwin Park, the bandstand not in frame |
| 24 | Decorate panel on a phone | resolved | `i-flat-decor-phone.png` (390x844): room top-down above a ~46% sheet, short labels inside the plan |
| 25 | Thorne Tower and Mulch Club black | resolved | `tower.png` (THORNE LAWN & ORDER band, revolving door, doormen, cubes); `mulch.png` (charcoal, not void; door face not in frame) |
| 26 | Site nights dark, square fireflies | resolved | `n-estates.png`: fireflies are small round points. Site lamps exist only in the build stage; not shot at night |
| 27 | Ground-floor glazing flat cyan at night | resolved | `n-tunnel.png`: warm panes, mullions, some dark |
| 28 | Flat 3B dressing oversized | resolved | `i-flat-w09.png`: small fanned letters, smaller crates |
| 29 | Lore drift | resolved | R-260..R-262, entries updated; `npm run lore` passes (856 entries) |
| 30 | Kerb Row and Patio Heights quiet | resolved | `kerbrow.png` (kerb painter, KERB ROW "kerbs: yes, row: ongoing" board), `patio.png`. See new #6 |

## New findings

### 1. The Double Pot's outer streets are now 9 m blank terracotta walls, with shop awnings sticking out over nothing
- **What:** FX07 wrapped each half in a `double-pot-foot` that stands 0.66 m outside the tower façade from the ground
  to y 9.3. It covers the ground-floor shop glazing and doors on all four outer faces, but the tower's own
  ground-floor awnings (teal and white, from `towers/` dressing) still stick out through it, so a row of awnings hangs
  over a windowless wall and casts shadows on it. The skyway column stands at the kerb in front of it. Along x 69,
  x 171 and z -69 / -111 the pavement is 42 m of blank wall per side.
- **Where:** `city/megaBlock.ts` (foot offset `OFF_FOOT = 0.66`, `FOOT_H = 9.3`), the towers' ground-floor awnings for the
  two halves. Shots `dpot-side.png` (140, -55, facing north), `dpot-side2.png` (146, -63).
- **Why:** it is the opposite of the fix's aim: the Double Pot now has street presence in the tunnel only, and the
  awnings floating out of a pot read as a modelling mistake at eye level, on the busiest downtown block.
- **Fix:** drop the awnings for the two Double Pot halves (or skip ground-floor dressing when the tower is a pot).
  Give the foot street life that belongs to a pot: two or three drainage-hole shop windows per side (the hole-window
  prefab at ground scale, lit at night), a door with a beige THORNE canopy on the z -69 face, a terracotta "price
  sticker" sign ("DOUBLE POT · 2 FOR 1"), planters along the foot. Alternatively, start the foot above the shop band
  (y ≈ 4.5) so the existing glazing and awnings stay visible under the pot.
- **Severity:** polish (high). **Type:** craft.

### 2. The Thorne Helipad sits at the bottom of a slot between two leaning pot walls
- **What:** the lift arrival is on the tunnel slab (y 9) between the two halves. Since FX07 the pot shells rise on
  both sides and lean outward toward 3 m at the rim, so from the pad the player sees a narrow sky-slot between two
  sheer terracotta walls with drainage holes. Nothing about it says "rooftop" or "helipad": no view out, no wind sock,
  no sense of height. The arrival pose also shows the gnome with both arms out (mid-fall).
- **Where:** `interiors/showcase/doublePot.ts` arrival (120, 9, -77.5); `city/megaBlock.ts` shells. Shot `i-roof.png`.
- **Why:** #21 and the helipad are a story set piece ("the penthouse viewing", the roof). A helicopter could not land
  here, and the player does not feel high up.
- **Fix:** either move the helipad and the lift arrival onto the roof of the east pot (inside its rim, with the rim as
  a parapet and the city view over it), or keep the slab and dress it as a "landing slot": H marking already there,
  add a wind sock on a pole, red edge lights, a "THORNE HELIPAD · HOVER WITH CONFIDENCE" plate, and turn the
  arrival to face south out of the slot's open end so the first view is the city. Land the player standing (no fall
  pose) by placing them at slab height.
- **Severity:** polish. **Type:** craft.

### 3. Gnorwin Clayfoot Park's flower-bed strips are flat pink mats
- **What:** the beds next to the park ramp are flat `#d94e7a` rectangles with no flowers, no edging and no texture.
  From the path they read as pink carpets on the lawn. FX04 shortened one to stop the z-fight; the look did not change.
- **Where:** `districts.ts` park beds near (-42, 36..47). Shot `ramp.png`.
- **Why:** this is the park #15 celebrates; flat colour slabs look unfinished next to the new ramp skin and signs.
- **Fix:** replace each strip with a planted bed: a low timber or brick edge and a row of flower prefabs (the
  park-flowers / tulip props), or at least a petal texture and a soil border. Keep it on `flatLayer`.
- **Severity:** nit. **Type:** craft.

### 4. The park ramp still reads as dirt, not timber and turf
- **What:** the `park-fountain` ramp's top face renders brown with blue specks and yellow edge stripes. At the default
  follow camera it reads as a dirt or rubber wedge, not "timber with a turf top" (FX04's description).
- **Where:** `rampSkins.ts` park skin; ramp at (-42, 36). Shot `ramp.png`.
- **Why:** part of G1#16 that did not land: the park ramp should look like the council built it, not like a stunt prop.
- **Fix:** check that the turf material is on the top face (it may be on the underside after the winding fix), and
  lift the green: a visible turf top with timber edge boards; drop the yellow hazard stripes in parks.
- **Severity:** polish. **Type:** craft.

### 5. The Underspan's oil stains read as holes in the ground
- **What:** the oil-stain decals on the new packed-earth ground are near-black, hard-edged ellipses. At the follow
  camera they read as pits or missing ground, one right under the player at (590, -26).
- **Where:** `societies/underspan/build.ts` stain decals. Shots `underspan.png`, `underspan-span.png`.
- **Why:** a small thing that undermines a fix that otherwise works (packed earth, bulbs, tables).
- **Fix:** make the stains dark brown with 40-60% opacity and a soft radial edge, irregular rather than elliptical,
  and fewer of them near paths.
- **Severity:** nit. **Type:** craft.

### 6. The kerb painter reads as a fallen gnome from the street
- **What:** the new Kerb Row painter is crouched so low that, from the road, he reads as a gnome lying on his side
  with his hat on the pavement.
- **Where:** `homes/townHomes.ts` (Kerb Row painter). Shots `kerbrow.png` (left of centre), `kerbrow-phone.png`.
- **Why:** a "dead gnome on the kerb" is the wrong joke; the painter is the street's best new detail.
- **Fix:** a kneeling pose (one knee down, torso upright) with the brush arm out and the paint pot beside him, so his
  silhouette is upright from the road.
- **Severity:** nit. **Type:** craft.

### 7. On a portrait phone, interiors spend the top third of the screen on a flat ceiling
- **What:** FX02's 6 m ceiling overhang replaced the sky band, but in portrait the follow camera shows a flat beige
  ceiling across the top ~30% of the screen (the HUD buttons sit on it).
- **Where:** `interiors/runtime.ts` / `kit.ts` ceiling; `?interior=bodega` at 390x844. Shot `i-bodega-phone.png`.
- **Why:** on the phone the room itself gets less than half the screen.
- **Fix:** in portrait, pitch the interior camera down a little more (or pull it closer) so the floor and props fill
  the frame; or give the ceiling a beam or light-fitting texture so it reads as a room.
- **Severity:** nit. **Type:** craft.

### 8. The tunnel's lamps do not light the road
- **What:** at night the Double Pot tunnel's two rows of lamps glow, but the carriageway under them is near-black; the
  only light on the road comes from the shopfronts.
- **Where:** `city/megaBlock.ts` `tunnel-lamp` row. Shot `n-tunnel.png`.
- **Why:** a lit tunnel should look lit; the player drives through it in the dark.
- **Fix:** add warm light pools on the road under every second lamp (the decal-pool approach FX07 used for the site
  flood lamps; no point lights).
- **Severity:** nit. **Type:** craft.

## Counts

- Round 1 (30): **27 resolved** (#9, #17, #23 only partly seen or by test), **3 partly** (#10, #16, #18), **0 open,
  0 regressed**.
- New: **0 blockers, 3 polish (#1, #2, #4), 5 nits (#3, #5, #6, #7, #8)**. All craft.
- Spirit questions for the decider: none new. (#2 has a design choice, pad on the pot roof vs dressing the slot; the
  fix round can pick.)
- Cross-group note (G9): every daytime shot this round has rain streaks under a clear blue sky at the default start
  (G9#26 was marked fixed by FX01).
