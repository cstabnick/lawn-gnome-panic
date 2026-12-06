# R2-FX07 result: the coast (bucket, wheel, pier, Queen, stalls)

Branch `feat/gta-r2-fx07` off `gta-next` 35d574b0. All 11 findings were still open at the start (none touched by FX01, FX02, FX03 or CX1; checked in the code).

| Item | Priority | Status | What |
|---|---|---|---|
| G3#5 + D63 bucket | must | **fixed** | `giant-bucket-rim-arc` is now a continuous galvanised wall (12 plates from below the sand to a pale rolled lip, rib bands, lug ears with rings at the middle), 144 degrees per arc, so the 12 m north and south gaps are the road cuts. `coast/dunes.ts` placement: level wall, about 4 m shows, arcs' colliders keep the spur path (`|x| < 5`) clear (`dunes.test.ts` green). The spade's blade is 0.42 tall with a ridge, the shaft thicker and the D-grip a ring with a cross-bar. Shots `shots/R2-FX07/a01-entr.png`, `h02-bucket-side.png` (before in `before/`). The wall still reads lower than 2-3 m from the road; the handle is unchanged. |
| G3 N10 + D61 yaw the wheel | should | **carried over** | Not started: it moves the stand, CX1's deck, the ride camera and set-down together and needs its own pass and re-shoots. |
| G3#8 pier reads as a spoon | should | **carried over** | `pier.ts` already has the silver plate, raised bowl lip and dish decal; the taper and edge highlight were not done. |
| G3#9 Queen's sails and hull | should | **carried over** | `pirateShip.ts` untouched. |
| G3#17 (b) three bells | should | **fixed** | `topOfTurnBells()`: three rings at the top of the turn while m43 is the active quest (lore habit: three when Marram has spotted a barge); test in `spokewheel.test.ts`. |
| G3#31 Hat Watch patrol | could | **fixed (reworded)** | Step now "Wave off the Hat Watch nosing about Bilge's gangplank"; no dinghy added (`boatTraffic.ts` untouched). |
| G3 N6 stall keepers | could | **carried over** | |
| G3 N7 night lights on stalls and pier | could | **carried over** | |
| G3 N8 two Winkles | could | **fixed** | Renamed Cockle Pennant (lore entry moved to `cockle-pennant.md`, INDEX and links updated, R-287). |
| G3 N9 "Under my own bed" | could | **fixed** | "At the foot of my own bed, the whole time." |
| G3 N11 two hire signs | could | **fixed** | Village board: "DECKCHAIRS: ON THE BEACH / Falling over included". |

Counts: 11 open at start; 6 fixed (1 must, 1 should, 4 could); 5 carried over (3 should: wheel yaw, pier, Queen; 2 could: stalls, night lights).

Prefab change note: `giant-bucket-rim-arc` is capped at 40 parts by `packages/prefabs` (now 34). Lore: R-287 (the orchestrator renumbers).
