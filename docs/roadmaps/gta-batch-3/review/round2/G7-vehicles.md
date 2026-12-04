# G7 Vehicles and driving: editorial review, round 2

Editor: R2-C (groups G7, G8, G9). Branch `review/R2-C` from `upstream/gta-batch-3b` (all fix epics and HB1–HB3 merged).
Method: read SOUL.md, the review README, decisions GR1–GR10 and D31–D36, round-1 `G7-vehicles.md`, `fix-plan.md` (rows
G7#1–#26 and the carried-over notes), and the results of FX04, FX17, FX19 and HB3. Checked the claims in code, ran
`vitest` on `collide`, `camera.size`, `glazeCoverage`, `bodyRoll`, `handling`, `dealers/config` and `hud.fx19` (all
pass, 225 tests), and took shots with `tools/gta-touch-check.mjs` on :5533 (desktop 960x600 and 1280x800, touch
390x844 and 844x390). Shots: `shots/R2-C/` (git-ignored, local).

Not done: collision by hand (CX1 audits it), a real phone, listening to the horns and the chime (headless), a police
chase in the live game, body roll by eye, the forecourt walk-up.

## Verdict

Every must is done. The capsule collision is in and pinned by tests (L01 is finally fixed in code). The drive camera now
shows the road over the Combine in portrait. The Petit Pois's sunroof turns the clipping hat into a gag. Pay 'n' Glaze
dresses every vehicle the Forecourt sells. The garage now reads as hand-made from end to end.

What is left comes from the touch driving controls that landed in parallel (#400, Gas and Brake pedals). In portrait,
the drive cluster is now about 310 px tall. The bottom-centre boost bar sits on its top row, and a small car sits behind
the buttons.

## Round-1 findings: status

| # | Status | Evidence |
|---|---|---|
| 1 | resolved | `collide.ts` `vehicleCapsule` / `sweepCapsuleBoxes`; `collide.test.ts` (dirt bike through a 1.2 m gap, van along a wall within 0.15 m) passes. |
| 2 | resolved | `shots/R2-C/port-combine.png`: the road and the junction ahead show over the Combine at 390x844. `camera.size.test.ts` passes. |
| 3 | resolved | `glazeCoverage.test.ts` passes (every Forecourt kind gets a rig; undressed kinds get Repair only; loadouts survive a reload). Not re-shot. |
| 4 | resolved (claim, test) | FX17: `debris.test.ts` pins ≥ 3 loose parts per drivable ground prefab. Crashes not played by hand. |
| 5 | resolved (claim, test) | HB3 put pursuits on the Casual chassis; FX17 `pursuitRoute.ts` steers via the road graph. Not watched in a live chase. |
| 6 | resolved | `handling.test.ts` (no spin in Casual or Open World; Simcade 0–90 % under 6 s) passes. |
| 7 | resolved (test) | `bodyRoll.test.ts` passes (Deux-Pots ~9°, Wespa ~12.6°). Not seen in game. |
| 8 | resolved | New `PROFILES` rows; the "every kind a dealer sells has a profile" test passes. |
| 9 | resolved (not heard) | `audio.ts` `CONE_CHIME`, parp, hoot; `coneChime.test.ts`. |
| 10 | resolved | `dealers/config.test.ts` passes; the three E31 rides are in stock, in price order. |
| 11 | resolved | `desk-euro.png`, `port-euro.png`: the hat rides out through the sunroof on purpose. Tall hats in other closed cabs are ruled in R-259. The passenger is still a gap (N4). |
| 12 | resolved for the four | `driveGrips.test.ts` `NO_CONTROL` no longer lists them. The Taxi, the HOA van and the Snail-Coach still have no wheel (N3). |
| 13 | resolved | `glazePanelRepair.ts` `resprayQuote` = `max(90, repair + 40)`, tested. |
| 14 | open (carried, needs a ruling) | `vehicles.ts:450` `ARCADE_AIR.gravity` 30 vs sim 18.8. FX04 left it because `airtime.test.ts` and Dean's Leap pin the arcade feel. Listed for the decider. |
| 15 | resolved | `collideVehicles` uses `capsuleGap`; `bump.test.ts`. |
| 16 | open (could, carried) | `lockup/config.ts:11` ground capacity is still 5; no second lock-up. |
| 17 | resolved | `dealers/config.ts:58`: 600 Acorns, "All flame decals, no engine. No regrets." |
| 18 | resolved (text) | The achievement reads "Skim a fast mower 35 m …" (`catalog.ts:928`). |
| 19 | resolved | No "No UI yet" left in `src/`. |
| 20 | resolved (claim) | Explicit 120 s timeouts in both files. |
| 21 | resolved | The Handling tab icon is ⚙️. |
| 22 | resolved | `desk-euro.png`: the name pill is gone after 3 s; only the boost bar stays (but see N1 on phones). |
| 23 | resolved (claim) | FX19 shots `port-nearmiss2.png`, `land-nearmiss2.png`. Not re-shot. |
| 24 | resolved (claim) | FX17 `roundaboutIslands.ts` annulus, kerb and fillets. Not re-shot. FX17 notes straight paving edges at the Hatwheel (G2's ground). |
| 25 | resolved | The legend reads "Side-Valve Lock-Up (your vehicles)". |
| 26 | resolved (code) | `traffic.ts:554`: a parked Cone Van opens its hatch and chimes every 4 s within 45 m. |

Summary: 22 resolved, 0 partly, 2 open (#14 needs a ruling, #16 is a could), 0 regressed.

## New findings

### N1. Portrait phone: the boost bar sits on the Horn and Boost buttons — **polish**, *craft*
- **What:** at 390x844 in any vehicle, the bottom-centre boost bar (orange to blue, 140 px) is drawn across the top row
  of the drive cluster. It covers the labels "Horn" and "Boost" (`port-euro.png`, `port-combine.png`).
- **Where:** `hud.ts:192` (`.gta-bottom` at `bottom: sab + 275px` in portrait). The drive cluster in `input.ts` grew with
  the Gas and Brake pedals (#400, `.gta-low`), so its top row is now at about y 535–600.
- **Why:** the main driving buttons on a phone look broken and are harder to read. The touch check misses it, because
  the bar is not a button.
- **Fix:** place `.gta-bottom` from the measured cluster top, as the dock does with its ResizeObserver (FX19 W1). On touch,
  it could instead show boost as a fill ring on the Boost button and drop the bar. Extend `gta-touch-check` to treat
  `.gta-bottom` children as rects.

### N2. Portrait phone: a small car sits behind the touch buttons — **polish**, *craft*
- **What:** at 390x844 the chase camera puts the vehicle at about 60–70 % of the screen height. That is now inside the
  taller drive cluster. The Petit Pois is half hidden behind Exit, Horn, Boost and Handbrake (`port-euro.png`), and the
  Combine's cab sits under the same row (`port-combine.png`). G7#2 fixed the distance, not the vertical framing.
- **Where:** `camera.ts` `sizedView` (look height and pitch); the portrait cluster height in `input.ts`.
- **Why:** on a phone you drive by watching your own car. If you cannot see it, you cannot judge slides or contact.
- **Fix:** on a portrait touch screen, shift the framing up. Use a camera view offset (`camera.setViewOffset`) or a
  higher look point, so that the vehicle's base sits about 40 px above the cluster's top. Check the Petit Pois, the
  Wespa, the Combine and the Snail-Coach at 390x844.

### N3. The Taxi, the HOA van and the Snail-Coach still drive with hands on nothing — **nit**, *craft*
- **What:** `driveGrips.test.ts:18` `NO_CONTROL` still lists `snail-coach`, `hoa-van` and `taxi`. G7#12 named only four
  cabs, so these three were never in scope. The Taxi is the car the taxi job puts you in for whole shifts.
- **Fix:** do what FX17 did for the Crepe Van: a small wheel, a spoke and a column in the cab, plus grip entries.

### N4. The Petit Pois's passenger hat goes through the roof — **nit**, *craft*
- **What:** FX17's own note. The sunroof is over the driver only (x 0..0.30). A passenger at x -0.27 clips the roof slab
  and the pea pod. Online riders and quest passengers sit there.
- **Fix:** widen the sunroof to a two-seat opening (move the pod to the rear deck), or lower the passenger seat.

## Counts

Round 1: 22 resolved, 0 partly, 2 open, 0 regressed.

New: 0 blockers, 2 polish (N1, N2), 2 nits (N3, N4). All four are craft.

For the decider:
- **G7#14:** which airtime feel wins in arcade mode. Either keep 30 m/s² (snappy, pinned by `airtime.test.ts` and Dean's
  Leap) and accept the mismatch with sim, or move to ~20 and retune the ramp boosts and those tests.
- **G7#16:** whether a second ground lock-up (D34, could) goes into the next round.

Most important next: N2 (you cannot see your car on a portrait phone), N1 (the boost bar on the buttons), then the
G7#14 ruling.
