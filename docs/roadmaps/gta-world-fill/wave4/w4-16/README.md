# W4-16 killable talkers

Epic, three issues: (1) `src/ambientRespawn.ts` pure rule, kill/respawn in `ambientGnomes.ts`, `app.ts` hook (lead); (2) rule tests `src/ambientRespawn.test.ts` (haiku); (3) docs and ITEMS (lead). Audit: [audit.md](audit.md).

Interface (pasted into the test issue):
- `canRespawn({ now, diedAt, spot, player, inView }): boolean`
- `hitsStanding(x, y, z, gx, gz, feetY): boolean`
- constants `TALKER_RESPAWN_DELAY = 300` (s), `TALKER_RESPAWN_MIN_DIST = 30` (m)
