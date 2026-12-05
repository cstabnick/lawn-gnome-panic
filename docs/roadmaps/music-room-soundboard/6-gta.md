Epic: 1 Soundboard
Depends on: none
Also read, in full, before starting: docs/roadmaps/music-room-soundboard/_env.md (environment + contract) and docs/roadmaps/music-room-soundboard/_gamecat.md (the catalog rules and Done when).

## Goal
`games/music-room/src/soundboard/catalogGta.ts` exports `GTA_SOUNDS: readonly SoundboardSound[]` with Gnome Theft Auto's one-shot sound effects (group 'gnome-theft-auto', groupName 'Gnome Theft Auto').

## Where the sounds are (all under games/gnome-theft-auto/src/)
- sound/index.ts re-exports `play2d(id, opts?)` (centred one-shot), `registerSound`, `ALL_SOUNDS` (from sound/ids.ts: the built-in world sound ids with info; read ids.ts for the shape and which are loops). play2d creates its own AudioContext lazily (sound/bus.ts `ensure()`). Import `play2d` and `ALL_SOUNDS` from sound/bus.ts and sound/ids.ts directly rather than sound/index.ts if index.ts pulls in heavy game modules; check what tsc accepts.
- Extra registries that call registerSound for more ids: fishing/sounds.ts registerFishSounds, golf/sounds.ts registerGolfSounds, workplaces/sounds.ts registerWorkSounds (WORK_SOUND_IDS), workplaces/sounds3.ts registerJobs3Sounds (JOBS3_SOUND_IDS), skyTraffic/sounds.ts registerSkySounds (SKY_SOUNDS), outskirts/sounds.ts registerTownSounds (PW_SOUND_IDS), hunting/sounds.ts registerHuntSounds (HUNT_SOUND_IDS), sports/sounds.ts registerSportsSounds, country/sounds.ts registerCountrySounds, flora/sounds.ts registerMowSounds (MOW_SOUND_IDS). Include the ones whose ids are exported or readable; inside load() call the matching register function once (cache a flag) before play2d.
- audio.ts: `unlockAudio()`, `play(s: Sfx)` one-shots (the Sfx union in that file), `playConeChime()`, `playHorn(kind, horn?)` (VehicleKind from types.ts; one tile per vehicle kind is plenty). Skip setSkid / engines.
- gunSounds.ts: `playGunShot(gun, sound)`: one tile per gun kind with its default sound, if easy.
- Skip: birding (needs species data), pardonlin and living (spatial, state-driven), radio, ambience/loops.
- Because there are many sounds, use sub-titles: title like 'Pistol', 'Cone chime', 'Fish splash'; a short prefix like 'Work: hammer' is fine for registry groups. Keep ids `gnome-theft-auto:<sound id>` unique (the catalog test checks).
- Lazy imports only: `import('../../../gnome-theft-auto/src/sound/bus')` etc. Type-only static imports are fine; but to list ids at module-eval time you may statically import ONLY the const id arrays from files that have no side effects and import nothing heavy (check their imports first, e.g. sound/ids.ts, workplaces/sounds.ts's WORK_SOUND_IDS). If such a file imports a lot, hard-code the ids instead (copy the string list) with a comment naming the source.

## Change
- games/music-room/src/soundboard/catalogGta.ts only.

## Done when
See _gamecat.md (tsc on music-room clean for your file, `npm test -w games/music-room` passes).

## Out of scope
Every other file. Never edit games/gnome-theft-auto.
