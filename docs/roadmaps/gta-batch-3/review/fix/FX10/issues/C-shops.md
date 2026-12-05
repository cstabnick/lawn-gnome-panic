Epic: FX10 wave 1 - C Shops where shops belong, homes elsewhere, and names that do not repeat (G2#13, G2#14)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first. It applies in full.

## Goal
The Left Bank has 133 antiques shops, 106 bistros and 62 bakeries among 854 buildings, shopfronts face backyards and
quiet side streets, and each shop type cycles through 1-3 names ("ANTIQUES (NEW STOCK: OLD)" 11 times on Teacup Row,
"STUDIO Noisy genius, 3rd floor" 10 times). After this issue the back and side rows are homes (doors, shutters,
balconies), shopfronts are rationed to the high streets (the Rue Haute, the Platz fronts, the Boulevard, the Rue Ouest,
Teacup Row, the market and lane mouths), and no shop name appears twice on one street.

## Read first
- `pardonlin/districts/oldTown.ts`: `HIGH_MIX`, `SIDE_MIX`, `BACK_MIX`, `ROWS`, `SHOP_NAMES` and the "Shop names over
  doors" loop (banners, capped at 46).
- `pardonlin/districts/leftBank.ts`: `PLAQUES`, `mixStreet`, `mixArt`, `yardMix` and the rows that use them; the
  "Shopfront plaques over doors" loop at the end (one in sixteen buildings).
- `pardonlin/districts/teacupQuays.ts` (`LANE_MIX`, `rows(...)` calls and their mixes, the banner loop near line 190)
  and `pardonlin/districts/teacupQuays.data.ts` (`BUILDING_BANNERS`: note it puts shop names on townhouses too).
- `eurokit/street.ts` (`planStreetRow` options: mix, seed, how tint/trim are picked: `EURO_WALL_TINTS`,
  `pickAvoiding`) and `eurokit/catalog.ts` (the 11 kit buildings: residential are `euro-townhouse-mansard`,
  `euro-townhouse-tall`, `euro-half-timbered`, `euro-apartment-block`).

## Change
- Mixes (only the mix constants and which mix a row uses):
  - Old Town: `SIDE_MIX` and `BACK_MIX` residential only. `HIGH_MIX` keeps its shops.
  - Left Bank: the Boulevard and the Rue Ouest keep shops (the Rue Ouest's spilling antiques are on the keep list), but
    fewer antiques: at most one antiques per four shopfronts, more homes between them. Cross streets, bridgeheads, the
    riverside atelier row and the backyards (`yardMix`) become residential, with at most one corner bakery or café per
    row (a corner building is fine). Keep the half-timbered ateliers on the riverside row (they are homes).
  - Teacup Row and the Quays: Teacup Row (`LANE_MIX`) keeps its cafés and shops; other quay and side rows residential
    except near Place du Pot and the market hall.
  - If `planStreetRow` lets you, vary tint and trim more per row (a row-level palette shift from the seed is enough).
    Do not change `eurokit/street.ts` itself.
- Names:
  - Old Town `SHOP_NAMES`, Left Bank `PLAQUES`, Teacup `BUILDING_BANNERS`: 8-12 names per shop type per district, all
    new lines in the sign voice (dry, short, a twist in the second clause; each joke once). Search the lore
    (`npm run lore -- find bakery`, `cheese`, `antiques`, `bistro`) and do not contradict it.
  - Only every second or third shop gets a joke name; the others get plain lettering in the Continental way
    ("BOULANGERIE", "FROMAGERIE", "PHARMACIE", "ANTIQUITÉS", "BISTRO", "CAFÉ", "ATELIER"). Plain words may repeat.
  - No joke name twice within 150 m: deal names from the pool in order per district, and skip one that was used within
    150 m (a small helper in each file is fine).
  - Homes get no shop banners. Teacup's `BUILDING_BANNERS` entries for townhouses become rare house plaques ("No. 9:
    BACK SOON" style, a few at most) or go.
- Keep every fixed point named at the top of `oldTown.ts` and every hand-placed building, prop and sign; change only
  the row mixes and the name tables and loops.

## Contract
- `planOldTown()`, `planLeftBank()`, `planTeacupQuays()` keep their signatures. The district plans stay valid for
  `pardonlin/layout.test.ts` and `pardonlin/districts/lanes.test.ts` (buildings change, which is expected).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin` passes (from the game folder;
  ignore `src/layout.golden.test.ts`).
- A small test `pardonlin/districts/shops.test.ts` (new): in each district, no joke banner or plaque text appears twice
  within 150 m; side and back rows (by the mixes you set) contain no shopfront kit ids; the Left Bank has fewer than 40
  antiques shops. Print (in your report) the before and after counts per district by building id.
- Shots: `ot3:-1440,-120,3.14` (a side street), `rueouest:-1660,-40,3.14`, `lb3:-1740,600,3.14`,
  `tq1:-1523,120,3.14` (desktop) and one at `--size 390x844`: homes on the side streets, shops on the high streets,
  names readable and not repeated in view.

## Out of scope
Everything except the mix constants, name tables and naming loops in `pardonlin/districts/oldTown.ts`,
`pardonlin/districts/leftBank.ts`, `pardonlin/districts/teacupQuays.ts`, `pardonlin/districts/teacupQuays.data.ts`,
and the new `pardonlin/districts/shops.test.ts`. Do not touch residents, vignettes, props or ground in those files
(other workers' changes may land there later), `lanes.ts`, `thymes.ts` or `gardens.ts`.
