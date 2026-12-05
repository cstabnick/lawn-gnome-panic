Epic: 1 Soundboard
Depends on: none
Also read, in full, before starting: docs/roadmaps/music-room-soundboard/_env.md (environment + contract) and docs/roadmaps/music-room-soundboard/_gamecat.md (the catalog rules and Done when).

## Goal
`games/music-room/src/soundboard/catalogGamesC.ts` exports `GAME_SOUNDS_C: readonly SoundboardSound[]` with every standalone one-shot sound effect of the games below, loaded lazily from each game's own audio module.

## Games and their modules (read each; all paths under games/)
- gnomelock/src/audio.ts: the `sfx` object
- gnome-souls/src/audio.ts: `sfx` (SoulsAudio instance) one-shot methods
- hedge-protocol/src/audio.ts: createAudio(): Audio (sfx only, no music)
- aether-board/src/audio.ts: createAudio(): Audio (it also plays songs: only call one-shot sfx methods; if creating it starts music, skip the game)
- gnome-front/src/audio.ts: initAudio(game) needs a Game: probably skip unless it has standalone one-shot helpers
- gnome-set-radio/src/audio/sfx.ts: createGsrSfx(volume: VolumeStore) (createVolumeStore from '@arcade/volume')
- gnomes-of-gnomomia/src/audio.ts: initAudio() listens to a bus; check for standalone helpers, else skip
- gnomylpics/src/hero/audio.ts: createJam(opts): check for one-shot hit sounds, else skip
- dayg/src/audio/ (find the module that plays EventSound names from eventSfx.ts)
- paragnormal/src/audio.ts, tribute-schedule/src/audio.ts: state-driven (updateAudio(state)); include only if standalone one-shots exist
- gba-gjam/src/audio.ts: class JamAudio (one-shot sfx only; skip the beat engine and the announcer)

## Change
- games/music-room/src/soundboard/catalogGamesC.ts only: replace the stub. Keep the export name `GAME_SOUNDS_C`.

## Done when
See _gamecat.md.

## Out of scope
Every other file. Never edit the games you import from.
