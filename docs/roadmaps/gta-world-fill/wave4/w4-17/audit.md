# W4-17 audit: brand iconography for shops, fuel and food

Facts only. Coordinates are world metres (region origin added). Game: `games/gnome-theft-auto`.

## A. Brands that exist

Two different things carry the word "brand":

1. `src/brands.ts` (Turfton billboard and mower brands, `BrandId`, colours as 0xRRGGBB numbers, slogan, rival): buck-iron,
   razor-back, husky-blade, black-dew, stink-gro, pure-loam, acorn-cola, dandelion-fizz, chirp-and-crumb, clay-mart,
   thorne-lawn, pay-n-glaze, kiln-shield, snail-mail, ammu-gnation (and pigeon-drop, used by the east billboard).
   Placements are `BILLBOARDS` (e.g. `east-black-dew` at 232,18). Tests: `src/brands.test.ts`.
2. `src/brands/types.ts` (new, W4-17): the shop/fuel/food sign brands. `src/brands/table.ts` is its data.

Named shops and where their name is painted today:

| Name | Where | File:line |
|---|---|---|
| Ammu-Gnation | Turfton east edge; sign `AMMU-GNATION\nTHE GUN IS FREE` | `src/shops/fronts.ts:11`, `src/gunStore.ts:88-101` |
| Pay 'n' Glaze | `PAY_N_GLAZE` block in Turfton; sign `PAY 'N' GLAZE\nNEW COAT, WHO DIS?` | `src/shops/fronts.ts:18`, `src/config.ts:160,730` |
| Bodega & Sons | Turfton block (-90, 90); storefront dressing | `src/config.ts:153,728`, `src/districts.ts:270-288` |
| Twine's General | Pebblewick (648.5, 80) | `src/outskirts/town.ts:217` |
| The Dry Spoon (diner) | Pebblewick (648.5, 97) | `src/outskirts/town.ts:218` |
| Ratchet's Mower and Dew | Pebblewick (648, 58) | `src/outskirts/town.ts:219` |
| Route South Acorn Diner | Cloverfield, road `south`, (9, 252) | `src/jobs/workDefs.ts:29-31`, `src/quests/stages/cloverfield.ts:61-71` |
| Cafe Pardon / Teacup Row | Pardonlin | `src/pardonlin/districts/teacupQuays.ts:42-43,170-199` |
| Hedgeworth clubhouse | West Estates golf-yard; plate `HEDGEWORTH LINKS` | `src/golf/clubhouse.ts:99` |
| Boardwalk stalls (six kiosks) | Saltbucket Shore | `src/coast/stalls.ts` |

Signs come from three unrelated systems: a canvas plate per shop (`src/shops/fronts.ts:138-156`, wooden-wall-sign prefab with
painted text), a name dealer for Pardonlin (`teacupQuays.data.ts:8-60`: plain names BOULANGERIE, CAFE, PHARMACIE, and jokes
dealt every 2nd/3rd shop) and the eurokit blank sign faces (`src/eurokit/signs.ts`, `@lawn/signs`). None uses a logo.

## B. Food shops, cafes, bakeries and how the sign is placed

| Business | Region / district | Sign now |
|---|---|---|
| Route South Acorn Diner | cloverfield-farms, `south` road (9, 252) | hand-painted verge sign (quest stage text only; no sign mesh found in src) |
| The Dry Spoon | dust-flats, Pebblewick Main St (648.5, 97) | keeper entry in `outskirts/town.ts:218`; building prefab name only |
| Corner cafe (`euro-corner-cafe`) | Pardonlin, Teacup Row (-1532, 140) | dealt banner text, `teacupQuays.ts:199`, jokes `teacupQuays.data.ts:47` |
| Bakery (`euro-bakery`, Brigitte Levain) | Pardonlin, Teacup Row (-1515.2, 130) | dealt banner, `teacupQuays.data.ts:9,48` |
| Bistros (`euro-bistro`) | Pardonlin (`teacupQuays.ts:51,78,170`) | dealt banner, `teacupQuays.data.ts:46` |
| Bodega & Sons | Turfton (-90, 90) | storefront dressing; no logo plate |
| Hedgeworth clubhouse terrace | west-estates golf-yard (-1180, 692) | the course plate only |
| Boardwalk kiosks | south-shore (0, 1115) | name boards, `coast/stalls.ts` |

Eurokit catalog: `src/eurokit/catalog.ts:36-37` (`euro-corner-cafe`, `euro-bakery`, plus `euro-bistro` and chemist/cheese/
antiques shopfronts) feeds Pardonlin only. Turfton has no cafe, bakery or burger building today.

## C. Fuel stations, regions without fuel or food, free sites

Fuel today: no station anywhere. Only a fuel bowser on the Rootwell Field apron (`src/campus/field.ts:310`, (1245, 677)),
three fuel cans in Trellisdown (`src/country/trellisLife.ts:72-76`) and the Black Dew billboard `east-black-dew` (232, 18).
Ratchet's Mower and Dew (Pebblewick) is a dew (fuel) and mower workshop but has no pump canopy.

Roads per outer region (ids from `src/data/levels/*.level.json` `paths`, kind road; world mid-points):

| Region | Roads (mid-point) | Fuel | Food |
|---|---|---|---|
| cloverfield-farms | `south` (10,390), `south-outer` (-10,760), `ring-se` (320,250) | none | Acorn Diner on `south` |
| dust-flats | `east` (374,70), `east-outer` (760,50), `ring-ne` (250,-230) | none (Ratchet's Mower and Dew is not a pump) | Pebblewick |
| mossy-wood | `west` (-400,0), `west-outer` (-720,-30), `ring-sw` (-200,290) | none | none |
| frostbite-fells | `north` (0,-400), `north-outer` (30,-760), `ring-nw` (-260,-320) | none | none |
| north-highlands | `north-band` (-480,-960), `north-band-east` (400,-1330), `unmown-road` (-1150,-980) | none | Woolly Sock Lodge only |
| east-campus | `east-band-south` (950,400), `east-band-north` (950,-850), `runway-spur` (1080,560) | airfield bowser | none |
| south-shore | `south-band` (-300,1000), `south-band-east` (800,1000), `harbour-road` (-1180,996), `coast-spur` (0,1060) | none | boardwalk kiosks |
| west-estates | `west-band-south` (-950,500), `west-band-north` (-950,-500), `vineyard-lane` (-1150,-30) | none | clubhouse terrace |
| the-unmown | `unmown-lane` (-1480,-1060) | none | none |
| tallgrass-commons | `commons-spur` (-735,240) | none | none |
| loch-moss | `loch-spur` (-710,-280) | none | Eelwick (no named shop) |
| pardonlin | `pl-*` lanes | none | cafes, bakery (Section B) |

Outer regions with a road but neither fuel nor food: mossy-wood, frostbite-fells, the-unmown, tallgrass-commons, east-campus (apart
from the bowser). Fuel is missing in all 12 regions; the busiest candidates are the highways out of town: `east-outer`,
`south`, `west-outer`, `north-outer`, `south-band`, `west-band-south`, `east-band-south`.

Free slot sites (`src/sites.ts` `SITE_IDS`, the slot markers in the region documents): every slot has an owning epic in its
`data.epic` (E08, E10, E11, E12, E13, E14, E15, E16, E17, E19, E25, E30, E31, W3-3). The nearest to a road are `home-NN`
(12 x 12, E10 homes) and `bin-depot` / `fire-station` / `gnomazon-fc` (24..40 wide, E25). A fuel station needs about 24 x 14
with a canopy and one pump island. Result: no free site fits, and none may be borrowed (homes belong to E10, buildings to E25).

Proposal: add new `slot` markers (kind `building`, `flat: true`, 14 x 10, `epic: 'W4-17'`) to the level JSON, one per fuel
station, 20 m off the road centre line on the quiet side, and add each id to `SITE_IDS` in `src/sites.ts` (the sites test
checks both lists). Suggested ids and spots, from the road list above: `fuel-south` (cloverfield `south` near (30, 480)),
`fuel-east-outer` (dust-flats `east-outer` near (680, 70)), `fuel-west-outer` (mossy-wood `west-outer` near (-640, -50)),
`fuel-north-outer` (frostbite `north-outer` near (20, -700)), `fuel-south-band` (south-shore `south-band` near (-420, 1020)),
`fuel-west-band` (west-estates `west-band-south` near (-930, 420)). Place a Dustpan Dew Stop on the outer ones and keep Black
Dew and Sprig & Dew for the highways inside the ring road. If W4-17 only uses a pole sign and not a building, no slot is needed:
a roadside pylon needs only a point 6 m beside a road (`BrandSignPlacement.road`).

## D. What the placement step must know

- Do not import `./brands` from `src/brands/`; the old `src/brands.ts` shares the name. Use `./brands/table`.
- A brand appears at most 3 times per district (types.ts `BrandSignPlacement.district`).
- Lore words: gnomes say "dew", never "petrol" (`docs/lore/entries/fescue/black-dew.md`).
- Existing named shops (Section A) keep their names: the table reuses the lore names and adds six new ones (lore under
  `docs/lore/entries/apocrypha/`: hat-trick-burgers, grounds-keeper-coffee, poultice-and-pestle, spoke-and-spade,
  sprig-and-dew, dustpan-dew-stop).
