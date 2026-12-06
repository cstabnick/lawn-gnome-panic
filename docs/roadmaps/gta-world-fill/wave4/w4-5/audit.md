# W4-5 audit: the shops (read-only findings, written before the changes)

## Ammu-Gnation (`src/gunStore.ts`, `src/gunShop.ts`)
- Where: Turfton east edge, centre (200, -30), prefab `gta-ammu-gnation` at scale 3, front faces -x (the road at x = 180).
- Entry: not a door and not a menu from the map. A world counter prompt ("Shop mods at Ammu-Gnation", `gunStore.prompt`) within 2.4 prefab units of the serve point; E opens the sheet and the camera cuts (`chase.showroom`) to a back-room stage at (4000, 900) built from `ammu-stage-*` prefabs. The player stays at the counter; the "warp" is that camera cut. No interior pocket, no door.
- Staff: none. The only voice is a toast when the Hat Watch is on you ("Not with the Hat Watch on your tail, pal").
- Street: a canvas name plate on the prefab front and a map blip. No window, no street life, nothing by time of day.
- Says to the world: nothing; it never reads weather, events or stolen cars.

## Pay 'n' Glaze (`src/glazeShop.ts`, `src/glazeBay.ts`, `src/garages.ts`)
- Where: Turfton (90, 150), drive-through prefab `gta-pay-n-glaze` (open along z, side walls collide via `glazeShopColliders`). A second station, `Speedway Pit Glaze`, is in the Speedway pit lane (no walk-in building; out of W4-5 scope).
- Entry: drive into the bay (or press T near it) and `garages.openGlaze(vehicle)`; the sheet opens at once and the car is shown on a showroom stage at (4000, 0). No walk-in, no door.
- Staff: none in the shop. Chrome-Knuckle Cass (lore `chrome-knuckle-cass`) exists only in the mechanic job (`workplaces/mechanic`) and a cutscene.
- Street: the neon roller sign of the prefab, nothing else.
- Says to the world: nothing.

## Other gun shops
Only Ammu-Gnation exists (the Pocket Kit is a tool roll with no location). There is no second gun shop to treat.

## Plan
- Each shop gets a walk-in interior (`defineInterior`, door pose on the street, exit back through it), a named staff gnome, a front (sign, window card by day and night, street life) and world-reacting lines. Menus and prices are untouched.
- Ammu's world counter prompt is retired; the sheet opens from the counter inside the interior. Glaze's bay stays the way to paint a car; the interior is the shop's lounge and counter with Cass.
