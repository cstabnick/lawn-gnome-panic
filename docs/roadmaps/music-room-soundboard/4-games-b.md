Epic: 1 Soundboard
Depends on: none
Also read, in full, before starting: docs/roadmaps/music-room-soundboard/_env.md (environment + contract) and docs/roadmaps/music-room-soundboard/_gamecat.md (the catalog rules and Done when).

## Goal
`games/music-room/src/soundboard/catalogGamesB.ts` exports `GAME_SOUNDS_B: readonly SoundboardSound[]` with every standalone one-shot sound effect of the games below, loaded lazily from each game's own audio module.

## Games and their modules (read each; all paths under games/)
- gnaft/src/audio.ts: startAudio(), sfx(name: SfxName) (skip setEngine / setRain)
- gnome-golf/src/audio.ts: startAudio(), sfx(name, volume?) (skip createAudioSystem)
- gnome-bowling/src/audio.ts: startAudio(), sfx(name), playAmbientSfx(kind, laneX, strength?) one-shots (use laneX 0). Skip announcer/speech and updateAmbientRoll.
- sample-3d/src/audio.ts: playSfx(name) (skip setEngineLevel)
- lawn-prix/src/audio.ts: createAudio(): RaceAudio (one-shot methods only)
- peak-climb/src/audio.ts: class SoundEngine (one-shot methods only)
- gnome-company/src/audio.ts: soundEngine (SoundEvent in src/shared/types.ts)
- incregnomtal/src/audio.ts: `audio` (LawnAudio instance) one-shot methods
- faster-than-lawn is NOT yours (another worker has it).

## Change
- games/music-room/src/soundboard/catalogGamesB.ts only: replace the stub. Keep the export name `GAME_SOUNDS_B`.

## Done when
See _gamecat.md.

## Out of scope
Every other file. Never edit the games you import from.
