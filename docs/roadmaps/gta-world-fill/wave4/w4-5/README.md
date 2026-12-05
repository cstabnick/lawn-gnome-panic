# W4-5 shops

Audit: `audit.md`. Code: `games/gnome-theft-auto/src/shops/` (`types.ts`, `staff.ts`, `fronts.ts`, `interiors.ts`, tests beside them).

Shape (one epic, three parallel issues): staff + lore (Sonnet), street fronts + test (Haiku), interiors + wiring + tests (lead).

- Removed: the Ammu-Gnation world counter prompt (`gunStore.prompt` is now always null; `openAtCounter` is called from the counter spot inside the interior).
- Staff: Corporal Hollis Pegg (new, lore entry), Chrome-Knuckle Cass (existing canon).
- World lines read `ShopWorld` (night, heat, stolen car near, weather, running street events), supplied by `app.ts` through `setShopWorld`.
- Not done: Speedway Pit Glaze, opening the paint sheet from inside the Glaze lounge, a queue gnome or van.
- Shots (390x844): `shots/`.
