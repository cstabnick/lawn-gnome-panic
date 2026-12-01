Epic: 1 Jukebox
Depends on: none

## Environment
Repo root: /Users/connor/Documents/lawn-gnome-panic/.claude/worktrees/music-room-jukebox (a git worktree; run everything
from there, never cd to another checkout). macOS, `node_modules` is installed. Other workers are editing other files in
`games/music-room/src/jukebox/` at the same time: touch only the file this issue owns. You may IMPORT from other games'
source files, but never edit them. Do not commit.

## Goal
`LOCAL_SONGS` lists the songs that live in a game's own source rather than in `@lawn/music`: Gnomokemon's tracks and
every Gnome Theft Auto radio song.

## Read first
- `games/music-room/src/jukebox/types.ts`: `JukeboxSong`.
- `games/gnomeokemon/src/music/tracks.ts`: exported builders (all `(T, keep, out) => void`, already `SongBuilder`s):
  `buildGnomokemonLawnTrack`, `buildGnomokemonDesertTrack`, `buildGnomokemonMenuTrack`, `buildGnomokemonGradingTrack`,
  `buildGnomokemonTranceLawn`, `buildGnomokemonTranceDesert`, `buildGnomokemonTranceDepths`, `buildGnomokemonTranceKiln`,
  `buildGnomokemonTranceOcean`, `buildGnomokemonOceanBossa`, `buildGnomokemonNightNocturne`, `buildGnomokemonFrostTrack`.
  Its only imports are `tone` types and `@lawn/music`, so importing it is safe.
- `games/gnome-theft-auto/src/radio/music/songs/index.ts`: `RADIO_SONGS: Record<RadioStation, readonly SongSpec[]>`
  (stations 'blade' | 'fpr' | 'beats' | 'adagio'); each `SongSpec` has a `title` (check `spec.ts` for an artist field).
- `games/gnome-theft-auto/src/radio/music/build.ts`: `buildRadioSong(T, keep, out, spec, opts?)`.
- `games/gnome-theft-auto/src/radio/content.ts` and `adagioStation.ts`: ONLY to read the stations' display names
  (e.g. what 'fpr' is called). Do not import these two files (they pull in game code).

## Change
- `games/music-room/src/jukebox/catalogLocal.ts`: keep `export const LOCAL_SONGS: readonly JukeboxSong[]` and fill it:
  - game 'gnomeokemon', gameName 'Gnomokemon': one entry per builder above, with readable titles ('Lawn', 'Desert',
    'Menu', 'Grading', 'Lawn (Trance)', ..., 'Ocean Bossa', 'Night Nocturne', 'Frost'). `load` dynamically imports
    `../../../gnomeokemon/src/music/tracks` and returns the builder.
  - game 'gnome-theft-auto', gameName 'Gnome Theft Auto': one entry per song in every station of `RADIO_SONGS`.
    Import `RADIO_SONGS` statically (plain data: `import { RADIO_SONGS } from '../../../gnome-theft-auto/src/radio/music/songs/index'`)
    so titles are known up front. id `gnome-theft-auto:<station>-<index>`, title the song title (put the artist in
    `note` if SongSpec has one), note e.g. `Turfton FM: <Station display name>`. `load` dynamically imports
    `../../../gnome-theft-auto/src/radio/music/build` and returns `(T, keep, out) => m.buildRadioSong(T, keep, out, spec)`.
  - Optional, only if trivially safe: if `games/gnome-theft-auto/src/cutscene/cueAudio.ts` exports story-theme
    builders AND its imports are only `tone`, `@lawn/music` or type-only, add them too; otherwise skip it and say so
    in your report. Never import a file that imports `three`, DOM UI or game state.
- Relative path check: from `games/music-room/src/jukebox/`, `../../../` is `games/`.

## Contract
```ts
export const LOCAL_SONGS: readonly JukeboxSong[];
// JukeboxSong: { id: string; game: string; gameName: string; title: string; note?: string; load(): Promise<SongBuilder> }
```

## Done when
- `npx tsc --noEmit -p games/music-room` passes (other workers keep their stubs' signatures).
- `npx vite build games/music-room --outDir "$TMPDIR/jukebox-1b-build" --emptyOutDir` succeeds (proves Vite resolves
  the cross-game imports); delete that folder afterwards.
- Ids unique; only `catalogLocal.ts` changed.

## Out of scope
`catalogShared.ts`, `render.ts`, `panel.ts`, `catalog.ts`, `main.ts`, `types.ts`, all other games' files (read/import only).
