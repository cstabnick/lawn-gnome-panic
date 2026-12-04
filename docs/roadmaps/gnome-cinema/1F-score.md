Epic: 1 Trailer
Depends on: none
Port: none (no dev server needed)

## Environment
Read `docs/roadmaps/gnome-cinema/_common.md` first; it is part of this issue.

## Goal
`games/gnome-cinema/src/score.ts` plays the trailer's music, which is songs from Gnome Theft Auto's radio (the same
generated songs the GTA car radio plays), and synthesises its sound effects (explosions, gunshots, whooshes).

## Read first
- `games/gnome-cinema/src/config.ts`: `Score`, `MusicCue`, `RadioStation`, `SfxName`, `TIMELINE` (the three cues:
  blade "Thatch Attack", fpr "Cloverfield at Dusk", blade "Born to Be Mowed").
- `games/gnome-cinema/src/score.ts`: the stub.
- `games/music-room/src/jukebox/catalogLocal.ts`: precedent for importing the GTA radio songs from another game's
  source by relative path. Do the same.
- `games/gnome-theft-auto/src/radio/music/songs/index.ts` (`RADIO_SONGS: Record<'blade'|'fpr'|'beats'|'adagio',
  readonly SongSpec[]>`, each with `title`, `artist`) and `games/gnome-theft-auto/src/radio/music/build.ts`
  (`buildRadioSong(T, keep, out, spec, { offsetSeconds })`). Read only; never edit Gnome Theft Auto.
- `packages/music/src/engine.ts` around `playSong` (line ~420) and `setMusicVolume`, `setMuted`, `setMuteKey`.

## Change
- `games/gnome-cinema/src/score.ts`: keep `export function createScore(): Score`.
  - Imports: `import { playSong, stopSong, setMuted, setMuteKey, setMusicVolume } from '@lawn/music';`,
    `import { RADIO_SONGS } from '../../gnome-theft-auto/src/radio/music/songs/index';`,
    `import { buildRadioSong } from '../../gnome-theft-auto/src/radio/music/build';`.
  - Also `export function findSong(cue: MusicCue): { spec: SongSpec; index: number }` (pure; `SongSpec` type from
    `'../../gnome-theft-auto/src/radio/music/spec'`): the song in `RADIO_SONGS[cue.station]` whose title equals
    `cue.title`, else index 0 of that station.
  - `play(cue)`: `const { spec } = findSong(cue); playSong((T, keep, out) => buildRadioSong(T, keep, out, spec,
    { offsetSeconds: cue.offset ?? 0 }), { offsetSeconds: cue.offset ?? 0 });`.
  - `stop()`: `stopSong()`.
  - `setMuted(m)`: remember it, `setMuted(m)` from @lawn/music, and mute the sfx too. Call `setMuteKey('gnome-cinema-muted')`
    once in createScore so the choice persists, and read the initial state with a try/catch around
    `localStorage.getItem('gnome-cinema-muted') === '1'` (check what key format `setMuteKey` uses in engine.ts and match it).
    `setMusicVolume(0.9)` once.
  - `sfx(name)`: Web Audio, synthesised, no files. Lazily create one `AudioContext` on first call (try/catch; if it
    fails or is suspended, `resume()` and carry on silently). One `GainNode` master at 0.6. Sounds:
    - `boom`: white-noise buffer (1.5 s) through a lowpass sweeping 1800 -> 120 Hz, gain envelope 0 -> 1 in 5 ms ->
      0 over 1.4 s, plus a sine 60 -> 30 Hz thump for 0.5 s.
    - `shot`: noise 0.12 s through a bandpass 1500 Hz, sharp decay, plus a 0.05 s square click at 180 Hz.
    - `hit`: short metallic ping: two triangle oscillators 1900 and 2600 Hz, 0.15 s decay.
    - `whoosh`: noise through a bandpass sweeping 300 -> 2500 -> 400 Hz over 0.8 s, gain swelling in and out.
    - `chute`: a cloth "fwump": noise through lowpass 600 Hz, 0.25 s, fast attack, plus a sine 110 Hz 0.2 s.
    - `screech`: a sawtooth 900 Hz with vibrato (LFO 30 Hz, depth 60 Hz) through a bandpass 1200 Hz, 0.9 s.
    Every sfx call must be cheap and never throw (wrap in try/catch).
- `games/gnome-cinema/src/score.test.ts` (new, vitest, node): for every beat in `TIMELINE` with `music`, `findSong`
  returns a song whose `title` equals the cue's title (so a renamed song is caught), and an unknown title falls back to
  index 0. Import `findSong` from `./score` (the test must not touch Web Audio: keep all AudioContext use inside
  functions).

## Contract
`export function createScore(): Score` (Score exactly as in config.ts) and `export function findSong(cue: MusicCue)`.

## Done when
- `npx tsc --noEmit -p games/gnome-cinema` passes.
- `cd games/gnome-cinema && npx vitest run src/score.test.ts` passes.

## Out of scope
Every other file. Never edit anything under `games/gnome-theft-auto` or `packages/music`.
