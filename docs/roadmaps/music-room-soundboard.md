# Music Room soundboard

Goal: a Gnome Soundboard in `games/music-room`: one tile per sound effect from every game (loaded lazily from the
game's own audio module, read-only), plus a "Campy Classics" set synthesized in the room. Presses can be relayed to the
online room (`{ k: 'sfx', id }` on `@lawn/mp`). Four achievements with cosmetic rewards.

| Epic | Done when | Issues |
|---|---|---|
| 0. Foundation (planner) | `types.ts`, stub catalogs and panel, `sfx` relay message in `config.ts`/`net.ts`, wiring and achievement calls in `main.ts`, catalog test | 0 (done directly) |
| 1. Soundboard | `npm run build -w games/music-room`, `npm test -w games/music-room`, `npm test -w packages/achievements` pass; every tile plays in a browser | 7 |

Issues (each file is the full text a worker got): `music-room-soundboard/_env.md` and `_gamecat.md` (shared rules),
`1-panel.md`, `2-campy.md`, `3-games-a.md`, `4-games-b.md`, `5-games-c.md`, `6-gta.md`, `7-achievements.md`.
