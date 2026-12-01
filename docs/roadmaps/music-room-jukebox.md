# Music Room jukebox

Goal: the Music Room gets a jukebox that lists every song from every game, plays any of them in the room, and downloads
any of them as a WAV (the songs are synthesized and loop forever, so a download is a fixed-length offline render).

Foundation (planner, done before the epic): `games/music-room/src/jukebox/types.ts` (`JukeboxSong`, render lengths,
seed, mute key), stubs `catalogShared.ts`, `catalogLocal.ts`, `render.ts`, `panel.ts`, the merged list `catalog.ts`,
`createJukebox(ui, SONGS)` in `main.ts`, `@lawn/music` + `tone` deps, and `encodeWav` exported from `@lawn/music`.

| Epic | Done when | Issues |
|---|---|---|
| 1. Jukebox | `npm run build -w games/music-room` passes, the jukebox lists, plays and downloads songs, the jam still works | 4 |

Not included: songs that are not on Tone/`@lawn/music` or whose builder is not exported (gba-gjam's Web Audio beat
engine, gnaft's night music, paragnormal's horror builder is module-private). Adding them would mean editing those
games.

## Epic 1

Issues: 1A shared catalog (`catalogShared.ts`), 1B game-local catalog (`catalogLocal.ts`), 1C offline render
(`render.ts`), 1D the panel (`panel.ts`). Each owns exactly one file.

The full issue texts, as given to the `haiku-worker` runs:

- [1A-catalog-shared.md](music-room-jukebox/1A-catalog-shared.md)
- [1B-catalog-local.md](music-room-jukebox/1B-catalog-local.md)
- [1C-render.md](music-room-jukebox/1C-render.md)
- [1D-panel.md](music-room-jukebox/1D-panel.md)
