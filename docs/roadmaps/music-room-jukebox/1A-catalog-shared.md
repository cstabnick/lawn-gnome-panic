Epic: 1 Jukebox
Depends on: none

## Environment
Repo root: /Users/connor/Documents/lawn-gnome-panic/.claude/worktrees/music-room-jukebox (a git worktree; run everything
from there, never cd to another checkout). macOS, `node_modules` is installed. Other workers are editing other files in
`games/music-room/src/jukebox/` at the same time: touch only the file this issue owns. Do not edit any game other
than music-room, and do not edit `packages/music`. Do not commit.

## Goal
`SHARED_SONGS` lists every song a game plays from `@lawn/music`, each with a `load()` that returns a ready
`SongBuilder`.

## Read first
- `games/music-room/src/jukebox/types.ts`: the `JukeboxSong` type and `JUKEBOX_SEED`.
- `packages/music/src/index.ts`: every exported builder and its option types.
- For option types and id lists, the theme files those exports come from (e.g. `packages/music/src/themes/gnomeSetRadio.ts`
  for `GSR_TRACKS` / `GsrMusicOptions`, `themes/gnomomia.ts` for `GnomomiaThemeId`, `themes/clubGnome.ts`,
  `sectorThemes.ts` for `SECTOR_THEMES`, `themes/fcShared.ts`, `themes/dayg.ts`, `themes/undergroundSet.ts`,
  `themes/trickyBigBeat.ts`, `themes/gnomeFront.ts`). Read only the exported types/constants you need.

## Change
- `games/music-room/src/jukebox/catalogShared.ts`: replace the stub's empty array with the entries below. Keep the
  export `export const SHARED_SONGS: readonly JukeboxSong[]`.

Import the builders from `@lawn/music` inside `load()` with a dynamic import:
```ts
load: async () => {
  const m = await import('@lawn/music');
  return (T, keep, out) => m.buildGolfAmbient(T, keep, out, JUKEBOX_SEED);
},
```
(`SongBuilder` is `(T: Tone, keep: Keep, out: ToneNS.Volume) => void`.) A small helper to cut the repetition is welcome.
For builders with reactive options (hooks the game drives from gameplay), pass simple stand-ins that make the song
sound like a game in progress, for example the analyzer's choices in `packages/music/tools/analyze.mjs`:
- tricky: `{ air: () => T.now() % 6 > 4.8, hype: () => Math.min(1, T.now() / 40) }`
- gnome front battle/march: `{ lead: () => (T.now() % 40 > 20 ? 1 : 0), intensity: () => Math.min(1, T.now() / 25), combine: () => T.now() > 50 && T.now() < 60 }`
Required hook objects with only side-effect methods get no-op functions. Do not import anything from `games/*`.

Entries (id `<game>:<track>`, gameName, title; how each game calls it today):
- aether-board, "Aether Board": "Tricky Big Beat": `buildTrickyTrack(T, keep, out, seed, {...})`.
- club-gnome, "Club Gnome": one entry per `CLUB_GNOME_TRACKS` item (its title/name field; note = its area):
  `clubGnomeSong(seed, track.id)` returns a builder, or `buildClubGnomeTrack(T, keep, out, seed, id)`.
- dayg, "DAYG": "Mossgrave Score": `buildDaygScore(T, keep, out, seed, hooks)`; "Title Hymn" (note 'menu'):
  `buildDaygTitle(T, keep, out, seed)`. Check `DaygHooks` for what hooks needs.
- faster-than-lawn, "Faster Than Lawn": one entry per `SECTOR_THEMES` item (exploration):
  `buildSectorTrack(T, keep, out, seed, { theme, battle: () => false })`, plus one per theme with note 'battle' and
  `battle: () => true`.
- gnome-billiards, "Gnome Billiards": "Gnomecino Pool": `buildGnomecinoPool(T, keep, out, seed)`.
- gnome-blackjack, "Gnome Blackjack": "Blackjack Jazz": `buildBlackjackJazz(T, keep, out, seed)`.
- gnome-bowling, "Gnome Bowling": "Bowling Ambient": `buildBowlingAmbient(T, keep, out, seed)`.
- gnome-creator, "Gnome Creator": "Trance": `buildTranceTrack(T, keep, out, seed)`.
- gnome-front, "Gnome Front": "Fanfare March" (note 'menu'): `buildGnomeFrontMenu(T, keep, out, seed)`; "Battle":
  `buildGnomeFrontBattle(T, keep, out, seed, opts)`.
- gnome-golf, "Gnome Golf": "Golf Ambient": `buildGolfAmbient(T, keep, out, seed)`.
- gnome-sweet-gnome, "Gnome Sweet Gnome": "Garden Lullaby": `buildGardenLullaby(T, keep, out, seed)`.
- gnome-set-radio, "Gnom Set Radio": one entry per `GSR_TRACKS` item (its title). The game calls
  `buildGnomeSetRadioTrack(T, keep, out, id, 1, { ...GsrMusicOptions })`; give the options neutral values.
- gnomelock, "Gnomelock": "Twilight Nocturne" (note 'lobby'): `buildTwilightNocturne(T, keep, out, seed)`;
  "Battle March": `buildGnomeFrontTrack(T, keep, out, seed, opts)`.
- gnomes-of-gnomomia, "Gnomes of Gnomomia": one entry per `GnomomiaThemeId` value (title from the id, e.g.
  'Title', a zone name): `buildGnomomiaTheme(T, keep, out, id)`.
- nothing-left-to-collect, "Nothing Left to Collect": "Hold Music", "Synergy Loop", "Shellshore":
  `buildFcHoldMusic` / `buildFcSynergyLoop` / `buildFcShellshore` (check `FcMusicOptions` / `FcMusicHooks` in fcShared.ts).
- sample-3d, "Lawn Gnome Panic": "Jungle Run": `buildRunTrack(T, keep, out, seed)`; "Desert Sands":
  `buildDesertSands(T, keep, out, seed)`; "Menu Theme" (note 'menu'): `buildMenuTheme` (itself a SongBuilder).
- gnome-theft-auto, "Gnome Theft Auto": "DJ Moleman Set" (note 'Subsoil Radio'): `buildUndergroundSet(T, keep, out, seed)`.
- Also add, under gameName "Lawn Music Library" (game 'music'), any other exported `build*` song builder in
  `packages/music/src/index.ts` that no entry above uses (e.g. `buildMeadowWaltz`, `buildGnomeFanfare`,
  `buildAcousticJungle`, `buildAcousticMenuTheme`), each with the arguments its signature asks for.

Every `id` must be unique. Read each builder's real signature before calling it; the lines above are hints, the types win.

## Contract
```ts
export const SHARED_SONGS: readonly JukeboxSong[];
// JukeboxSong (games/music-room/src/jukebox/types.ts):
// { id: string; game: string; gameName: string; title: string; note?: string; load(): Promise<SongBuilder> }
```

## Done when
- `npx tsc --noEmit -p games/music-room` passes (other workers keep their stubs' signatures, so this compiles mid-epic).
- Every entry listed above exists, ids are unique, and no file outside `catalogShared.ts` changed.

## Out of scope
`catalogLocal.ts`, `render.ts`, `panel.ts`, `catalog.ts`, `main.ts`, `types.ts`, everything under `packages/` and other games.
