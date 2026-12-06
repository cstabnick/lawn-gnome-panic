# W4-5 rest: pit station, queues, counter coat purchase

Code in `games/gnome-theft-auto/src/shops/`: `pitStation.ts`, `streetLife.ts`, `glazeCounter.ts` (tests beside them); wiring in `app.ts` after `setGlazeCounter`.

- Speedway Pit Glaze station: booth (counter, neon sign, crate, barrel) 9 m beside the Speedway bay (`SPEEDWAY_GLAZE`); talk spot via `addInteractSpot`; staff and quips are Pay 'n' Glaze's. The Speedway has no `sites.ts` slot, so the site is the `SPEEDWAY_GLAZE` anchor.
- Queues: Ammu 3 + 1 loiterer, Glaze 2 + a parked cone-van, via `createAmbientGnomes` and `createVehicle` (questOwned, never driven).
- Glaze counter: spot 'glaze-counter' calls `garages.openGlaze(v, true)`, the same function as the bay key, so spend, quip and achievements are shared. With no vehicle within 60 m Cass says to bring it round.
- Shots (390x844): `shots/`. Not tested on a real device or by clicking through the purchase in a browser.
