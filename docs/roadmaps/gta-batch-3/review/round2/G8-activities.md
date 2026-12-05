# G8 Activities and jobs: editorial review, round 2

Editor: R2-C (groups G7, G8, G9). Branch `review/R2-C` from `upstream/gta-batch-3b` (all fix epics and HB1–HB3 merged).
Method: read SOUL.md, the review README, decisions D26–D30, round-1 `G8-activities.md`, `fix-plan.md` (rows G8#1–#34
and the carried-over notes), and the results of FX03, FX18, FX12 (G8#22), FX08 (G8#25) and HB2 (golf). Checked the
claims in code and ran `economyCurve.test.ts` (it passes). Took shots with `tools/gta-touch-check.mjs` on :5533, using
each activity's own dev hook with no `at=` (which also checks G8#21): the court, golf, skate, Wool Run, chef, Gnomazon,
comedy, fire call and bin lift, at 390x844 / 844x390 (touch) and 960x600. Shots: `shots/R2-C/` (git-ignored, local).

Not done:
- Any shift, round, set or race played to the end.
- The mechanic hand-back (no URL reaches it).
- The farm.
- A real phone.
- Achievement toasts mid-shift.

## Verdict

The three blockers are gone:
- On a phone, each activity now has its own clean control set, with no stray Fire or Boost buttons and no overlaps in any
  touch check.
- The gnome holds a golf club, not a pistol, and nobody is armed on the comedy stage.
- The shift panel has its own slot, and the toasts sit under it.

The jobs now feel like being somewhere:
- The comedy shot shows the stage over the backs of the front row, with the "TONIGHT: YOU" poster in frame.
- Gnomazon shows the stations, the conveyor and the other associates behind a translucent shelf.
- The bin lift is a lower-third strip with the real arm in view.

Pay is now pinned in a test. Kippy, Sage and the hecklers are where the player can read them. The charm is intact.

What is left is small:
- The phone chef view looks into a dark void.
- The crosshair and the vehicle boost bar stay on screen in activities that have no use for them.
- Three D27 extras are only half there, because the static interior NPCs cannot react.

## Round-1 findings: status

| # | Status | Evidence |
|---|---|---|
| 1 | resolved | `port-court.png`, `port-golf.png`, `port-skate.png`, `port-wool.png`: only the activity's own buttons, and `overlaps: none` in every spec. |
| 2 | resolved | `port-golf.png`: the club is in both hands at address, with no gun and no weapon block. `desk-comedy.png`: no gun on stage. The swing was not watched (HB2 shots). |
| 3 | resolved | `desk-fire.png`: the call panel is in the top slot and the toast sits under it. `desk-binlift.png`: "First bin: 4 m". |
| 4 | resolved | `port-chef.png`: the strip reads `SAGE: "Quiet one. Learn the pass."` |
| 5 | partly | Gnomazon is right (`desk-gnz.png`: stations, conveyor and two associates in view). The bin lift is right (`desk-binlift.png`). The chef on a portrait phone frames a dark void (N1). |
| 6 | partly | `desk-comedy.png`: front-row backs, the stage, the poster in frame. The crowd cannot react (static NPCs), and on a portrait phone the front row falls out of frame (FX18's note). The heckler cuts were not shot. |
| 7 | resolved | `economyCurve.test.ts:140` pins every job except comedy at 18–40 Acorns a minute at level 1 (passes). |
| 8 | partly | `streetRace/session.ts:32` `STAKE_FIELD`: 1.8x payout, a 15-Acorn purse, faster rivals at 100 and 250. As proposed, but a won 250 race still nets +200 in 1–2 minutes (100–200 a minute, 4–8x a job), with no cap. See the decider list. |
| 9 | resolved | `port-chef.png`: "0/8" on the first shift, with the quiet-shift line. |
| 10 | resolved (claim) | `dewdrop/runtime.ts`: a wrecked ball stays wrecked until bought. Not played. |
| 11 | resolved | `desk-fire.png`: the shift opens with the Pumper on the road out, and the camera is outside the station. |
| 12 | resolved | `desk-binlift.png`: the bin stands on the kerb by the arm, with the strip below. `bins.test.ts` per FX18. |
| 13 | resolved (claim, test) | `ghost.test.ts`, `session.test.ts`. No trial driven. |
| 14 | resolved | `port-skate.png`: no key line on touch and no zero pill. |
| 15 | resolved | `port-golf.png`: Card and Quit sit in the strip, the club badge bottom-left, Swing on its own. |
| 16 | resolved (claim) | FX03: Space and L chips, and a first-time hint. |
| 17 | resolved | `desk-gnz.png`: about 40 px prefab icons, names under them, no wrong emoji. |
| 18 | resolved (claim, test) | `shiftCard.test.ts`. |
| 19 | resolved (claim) | Not re-shot (it needs an unlock mid-shift). |
| 20 | resolved | `economyCurve.test.ts:156` (XP a minute 25–80, spread ≤ 2x). |
| 21 | resolved | `?golf=1`, `?court=game`, `?skate=board`, `?comedyset` and `?chefshift` each worked alone in this pass. |
| 22 | resolved | `winter/types.ts` `WOOL_RUN`: summit start, 11 gates, z -1305 → -1045, `BLACK_DIAMOND_S` 36. A straight bomb reaches the finish in about 14 s, but each missed gate costs 3 s (`port-wool.png`). |
| 23 | resolved (claim) | FX18 mechanic tests. Not shot. |
| 24 | resolved (documentation) | FX18 result, "Online": every activity local with its reason; the 2v2 court first in the online backlog. The batch PR text must carry it. |
| 25 | resolved (cheaper option) | `jobs/workDefs.ts`: "Turfton Bin Depot (Mossy Wood edge, by the Compost Heap)". |
| 26 | resolved | `port-wool.png`: Hop and Exit only. |
| 27 | resolved | `desk-binlift.png`: Grab, a swing bar, Leave it. No diagram on desktop. |
| 28 | resolved (claim) | `chef/kitchenUi.ts` pass strip. Not seen (no ticket served in the shot). |
| 29 | partly | `desk-gnz.png`: totes on the conveyor. The associates do not react (static NPCs); quota reaction is a line only. |
| 30 | partly | Only the level-1 poster was seen (`desk-comedy.png`). The Cult Disappointment boo crowd is in code, unseen. |
| 31 | resolved | `packages/party/README.md` backlog rows. |
| 32 | resolved (claim) | The old jobs end on the shared shift card (FX18 `jobs` tests). |
| 33 | resolved | `port-court.png`: a slim score bar with QUIT inside, buttons in a bottom-right arc, the camera closer (players about 40 px tall). |
| 34 | resolved | `port-skate.png` (no zero pill), `desk-binlift.png` ("First bin: 4 m"), `desk-fire.png` (one Tank figure). |

Summary: 29 resolved, 5 partly (#5, #6, #8, #29, #30), 0 open, 0 regressed.

## New findings

### N1. On a portrait phone, the chef shift looks into a dark void — **polish**, *craft*
- **What:** at 390x844 with `?chefshift`, the fixed kitchen camera shows a brown-black floor with one pot on a dark box in
  the middle. Sage is cut in half at the left edge. The "THE BELL IS NOT A TOY" sign is half under the job header
  (`port-chef.png`). On desktop it is better but still thin (`desk-chef.png`). There is a grey-box hob and fryer on a
  dark floor. Sage and the bell sign are washed out behind the cream translucent header and ticket band, and the
  "Tap a ticket" box floats in mid-air.
- **Where:** `workplaces/chef/` kitchen camera (the fixed workstation view added for D27), and the header height in
  `kitchenUi.ts`.
- **Why:** D27's whole point was "a GTA job should feel like being somewhere". On a phone, the main play device, this is
  the least crafted frame in the jobs.
- **Fix:** a portrait camera preset. Pull back and up, aim at the hob and the pass between the header and the bottom
  sheet, and keep Sage fully in frame (or place her by the rail). Move the bell sign below the header's bottom edge, or
  shift the camera so the sign clears it. Re-shoot at 390x844 and 844x390.

### N2. The crosshair stays on screen in every holstered activity — **nit**, *craft*
- **What:** with the gun holstered, the aim cross still draws at the screen centre. It sits on the referee and players on
  the court (`port-court.png`), mid-fairway in golf (`port-golf.png`), on the ski run and skate park (`port-wool.png`,
  `port-skate.png`), and on the Pumper (`desk-fire.png`).
- **Where:** `hud.ts:1184` `.gta-cross` is never hidden. `activityHidesGun()` (FX03) already knows when.
- **Fix:** hide `.gta-cross` whenever the gun is hidden (activity, peaceful interior, emote).

### N3. Skateboard, skis and sled show the vehicle boost bar — **nit**, *craft*
- **What:** these rides have no Boost button (FX03 hid it), but the 140 px orange-to-blue boost bar still draws at the
  bottom centre. In portrait it lies across the rider's hat (`port-skate.png`, `port-wool.png`).
- **Where:** `hud.ts:2191` (`boostVal` is set for every vehicle).
- **Fix:** pass `boost: null` while `input.setActivity` is on for a ride. G7's N1 moves the bar for real vehicles.

### N4. The Wool Run pill is cut off under the minimap on a phone — **nit**, *craft*
- **What:** "86 km/h | 0:13.8 gates 11/1…" runs under the minimap at 390 wide (`port-wool.png`). The gate count is the
  part that gets cut.
- **Where:** `winter/runtime.ts` pill (activity slot).
- **Fix:** two short lines on narrow screens ("0:13.8 · 86 km/h" and "Gates 11/11"), or put it in the full-width slot
  under the top row, like the shift panel.

### N5. The comedy title has two colons — **nit**, *craft*
- **What:** "Tonight at Le Petit Groan: Hedges: What Is the Deal" (`desk-comedy.png`).
- **Fix:** "Tonight at Le Petit Groan · Hedges: What Is the Deal", or put the set title in quotes.

## Counts

Round 1: 29 resolved, 5 partly (#5, #6, #8, #29, #30), 0 open, 0 regressed.

New: 0 blockers, 1 polish (N1), 4 nits (N2–N5). All five are craft.

For the decider:
- **G8#8:** whether the street-race wager needs a cap. Proposed: one 250 race per meet per in-game day ("Sable does not
  race the same mug twice before supper"). The 1.8x payout and faster rivals still leave a won top stake at 4–8x a job's
  rate.
- **G8#6, #29:** interior NPCs cannot react (the crowd folding its arms, associates clapping). Should a small "react"
  handle on static interior NPCs go into round 3, or should the lines carry it?

Most important next: N1 (the phone chef view), N2 (the crosshair), then the G8#8 cap ruling.
