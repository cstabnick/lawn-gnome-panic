# Gnomeplex Cinema roadmap

Goal: a cinema reachable from Club Gnome (like the Music Hall opens the Music Room) that plays a fast-paced, in-engine
trailer for Gnome Theft Auto: a skydive with the parachute opening as the plane explodes, a high-speed gun chase, calm
moments, fake rave reviews over the picture, "Powered by gnomeAI" at the end, scored with GTA radio songs.

Foundation (planner): the game scaffold, `src/config.ts` (all contracts + the timeline), `director.ts`, `stage.ts`,
`sets.ts`, `main.ts`, stubs, `snap.mjs`; Club Gnome's GNOMEPLEX building and spot in Links Park; docs and lore (R-279).

| Epic | Done when | Issues |
|---|---|---|
| 1 Trailer | `npm run build -w games/gnome-cinema`, `npm test -w games/gnome-cinema`, prefabs/achievements tests, smoke | 8, all parallel |

Issues (full text, one file each; `_common.md` is part of every issue):

- [1A fx](gnome-cinema/1A-fx.md): `src/fx.ts`
- [1B sky](gnome-cinema/1B-sky.md): `src/shots/sky.ts`
- [1C chase](gnome-cinema/1C-chase.md): `src/shots/chase.ts`
- [1D calm](gnome-cinema/1D-calm.md): `src/shots/calm.ts`
- [1E overlay](gnome-cinema/1E-overlay.md): `src/overlay.ts`
- [1F score](gnome-cinema/1F-score.md): `src/score.ts`
- [1G lobby](gnome-cinema/1G-lobby.md): `src/lobby.ts`
- [1H catalogs](gnome-cinema/1H-catalogs.md): prefabs `usher-cap`, `popcorn-bucket`, `film-reel-pack`; three achievements

Online: no (a film to watch alone). Party slice: no (no verb). Mobile: yes.
