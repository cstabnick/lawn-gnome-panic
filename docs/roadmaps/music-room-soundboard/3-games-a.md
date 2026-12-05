Epic: 1 Soundboard
Depends on: none
Also read, in full, before starting: docs/roadmaps/music-room-soundboard/_env.md (environment + contract) and docs/roadmaps/music-room-soundboard/_gamecat.md (the catalog rules and Done when).

## Goal
`games/music-room/src/soundboard/catalogGamesA.ts` exports `GAME_SOUNDS_A: readonly SoundboardSound[]` with every standalone one-shot sound effect of the games below, loaded lazily from each game's own audio module.

## Games and their modules (read each; all paths under games/)
- faster-than-lawn/src/audio.ts: playSfx(name: SfxName) (SfxName in src/config.ts)
- sample-dodge/src/audio.ts: playSfx(name)
- gnome-sweet-gnome/src/audio.ts: playSfx(name, pitch?) and playMatch(cascade)
- cooking-gnoma/src/sfx.ts: unlockAudio(), sfx(kind)
- giant-pup/src/audio.ts: unlockAudio(), play(sfx: Sfx)
- snigms/src/audio.ts: createSfx(): Sfx (create once, cache)
- nothing-left-to-collect/src/sfx.ts: createSfx() (it uses @lawn/mutter voices; include plain effects, skip speech)
- gnome-billiards/src/sfx.ts: the `sfx` object
- gnome-blackjack/src/slots/audio.ts: the `slotSfx` object

## Change
- games/music-room/src/soundboard/catalogGamesA.ts only: replace the stub. Keep the export name `GAME_SOUNDS_A`.

## Done when
See _gamecat.md.

## Out of scope
Every other file. Never edit the games you import from.
