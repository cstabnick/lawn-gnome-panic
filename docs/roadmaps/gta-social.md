# Gnome Theft Auto: GTA-style ped talk and hostile townsgnomes

Goal: lock onto a townsgnome and compliment or taunt it (GTA IV/V "positive"/"negative" lines). Townsgnomes answer by
temper, remember, and may attack. Townsgnomes also respond to the player on their own: bumps, gunfire, a gun aimed at
them, passing remarks.

Foundation (planner): `src/social/types.ts` (contract + `SOCIAL` tuning), stubs for every `src/social/` module, the
`punch` clip (`anim/reactsB.ts`), keys 2 / 3 (`keys.ts`), `NpcState 'hostile'` and the optional social members on
`Npcs` (`types.ts`). After the epic: app wiring, achievements, lore ruling R-254.

| Epic | Done when | Issues |
|---|---|---|
| 1 Social | `npm run build -w games/gnome-theft-auto`, the game's tests, prefabs and achievements tests pass | 6 (all parallel) |

The full issues are in [gta-social/](gta-social/):

- [1A lines](gta-social/1A-lines.md): `social/lines.ts`, every line said.
- [1B mood](gta-social/1B-mood.md): `social/mood.ts`, `social/lockOn.ts`, pure rules.
- [1C npcs](gta-social/1C-npcs.md): `npcs.ts`, temper, memory, reactions, the hostile state.
- [1D hud](gta-social/1D-hud.md): `social/socialHud.ts`, marker and Compliment / Taunt buttons.
- [1E runtime](gta-social/1E-runtime.md): `social/runtime.ts`, the per-frame glue.
- [1F prefabs](gta-social/1F-prefabs.md): three reward prefabs.
