# FX08 roadmap: Turfton homes, flat 3B, the Bodega, the Underspan and street life

Brief: `../FX08-turfton-homes-streets.md`. Branch `fix/FX08`. Shared worker environment: `_env.md`. Issues: `I1.md` ..
`I6.md` (full text each; I3 is numbered for Saucer Court, there is no I7). At most 4 workers at once (account limits).

## Foundation (lead, before the workers)

- Six empty prefab catalogs registered in `packages/prefabs/src/catalog/index.ts`, one per issue, so no two workers edit
  the catalog index: `gta-turfton-homes.ts`, `gta-saucer-court-kit.ts`, `gta-bodega-shop.ts`,
  `gta-gutter-bowls-wall.ts`, `gta-underspan-strung.ts`.
- `tools/gta-shots.mjs --storage <file.json>`: localStorage entries written before the game loads (a save that owns
  flat 3B, a #21 choice), so interiors behind a lock can be shot.

## Shape

| Wave | Issues | Model | Done when |
|---|---|---|---|
| 1 | I1 flat 3B + W09 hammock, I2 Kerb Row / Patio Heights, I4 Bodega, I6 Underspan | Sonnet | tsc, own tests, prefabs test, shots |
| 2 | I5 Gutter Bowls wall (as soon as a slot freed), I3 Saucer Court (after I2: reuses `drainage-hole-window`) | Sonnet | same |
| lead | G1#27 ground-floor night glazing (`towers/facadeAtlas.ts`), G8#25 bin depot place text, lore R-263 | - | build, tests, lore |

Dependency: I3 after I2 (it reuses I2's prefabs). No other order.

| Finding | Issue |
|---|---|
| G1#6 homes (D8) | I2 (Kerb Row, Patio Heights), I3 (Saucer Court) |
| G1#15 Gutter Bowls wall | I5 |
| G1#18 W09 hammock (D6) | I1 |
| G1#19 flat 3B and Pip (D6) | I1 |
| G1#20 Bodega | I4 |
| G1#22 Underspan | I6 (+ lead: moved the dumbwaiter and the new workbench off the Dewdrop run / m10 camera) |
| G1#27 night glazing | lead |
| G1#28 flat 3B scale | I1 |
| G1#30 street life (D8) | I2 |
| G8#25 bin depot | lead |
| G10#6 / D5 key | I1 |
