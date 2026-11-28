Epic: 1 (Hedge Protocol foundation fill)
Depends on: none

## Environment (same for every issue)
- Repo root: `C:\Users\cstab\Documents\gaming` (Git Bash). If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`.
- The game is `games/hedge-protocol`: Vite + TypeScript + three.js 0.187, an original top-down stealth game. The player's
  gnome sneaks into the New Neighbours' yard, held by a military gnome outfit called **the Neatline** (Commandant Sodwell),
  to stop the **Lawnstrider**, a two-legged walking lawn mower that can step over any fence.
- All shared types are in `games/hedge-protocol/src/types.ts`, tuning numbers in `src/config.ts`, grid helpers in
  `src/sim/grid.ts`, the cast in `src/cast.ts`, the cutscene format in `src/cutscene/script.ts`. Read them; do not edit
  them (the planner owns them). `src/app.ts` wires everything; do not edit it either.
- Every other module exists as a STUB with its final exported signature. Twelve other workers are filling the other
  stubs at the same time. Edit ONLY the files this issue lists. Keep every exported signature of your file exactly as the
  stub has it (you may add exports).
- Check your work with `npx tsc --noEmit -p games/hedge-protocol` from the repo root (safe while others edit). If it
  fails ONLY in a file you do not own, ignore that error and say so in your report. If your issue adds a test, run it
  with `npx vitest run <path>` from `games/hedge-protocol`. Do not run `vite build`, do not start a dev server, do not commit.
- Simulation files (`src/sim/*`) are pure: no three.js, no DOM, no `window`.
- Mobile matters: every UI target at least 44 px, works in a 390x844 portrait viewport, respects
  `env(safe-area-inset-*)`. UI modules append their own container to the `ui` element they are given; never restyle or
  hide `#ui` itself.
- All names, story and dialogue are original. Do not reference other video games or their characters.


## Goal
`games/hedge-protocol/src/audio.ts`: procedural WebAudio music loops and sound effects for a tense night-time stealth
game, plus spoken mutter voices, all on the shared volume sliders.

## Read first
- `games/hedge-protocol/src/audio.ts`: the stub (keep `Audio` and `createAudio`).
- `games/hedge-protocol/src/types.ts`: `MusicName`, `SfxName` (implement every name).
- `packages/mutter/README.md` (top 40 lines): `createMutter({ gain })`, `say(text, voice, { phone })` returns seconds, `unlock()`, `stop()`.
- `games/gnome-souls/src/audio.ts` lines 1-40: how `createVolumeStore()` from '@arcade/volume' and `volumeStore.effective('sounds' | 'music')` are used.

## Change
`games/hedge-protocol/src/audio.ts`:
- `export const volumeStore = createVolumeStore()`. One lazily created `AudioContext` (made in `unlock()`; every method
  is a no-op before it exists), a master gain, a music bus (0.3 × music volume) and an sfx bus (sounds volume). Update
  the gains when the store changes if it offers a subscribe method; otherwise read `effective()` when starting each sound.
- Voices: `createMutter({ gain: () => volumeStore.effective('sounds') })`; `say(text, voice, opts)` →
  `mutter.say(text, voice, { phone: opts?.phone })`; `stopVoice()` → `mutter.stop()`; `unlock()` also calls `mutter.unlock()`.
- `music(name)`: a step sequencer scheduled with a look-ahead timer (setInterval 25 ms, schedule 0.1 s ahead) playing
  short synthesized loops, crossfading 0.6 s between names; same name again does nothing; null fades out. Each loop is
  original and small (8-16 steps, 2-4 voices built from oscillators + filtered noise):
  - 'sneak' (~96 bpm): low pulsing bass on a minor key, soft hi-hat ticks, a sparse high plucked motif.
  - 'alert' (~150 bpm): driving bass ostinato, snare noise hits, stabbing minor chords.
  - 'evasion': the sneak bass at ~120 bpm with a tense held pad.
  - 'boss' (~140 bpm): heavy distorted (WaveShaper) bass riff, kick on every beat, metallic hits.
  - 'cutscene': slow pad chords and a low drone. 'tension': only a heartbeat-like low thump and a high whine.
  - 'title': slow brooding pad with a military snare roll every 4 bars. 'ending': warm major-key pad and a gentle melody.
- `sfx(name)`: short synthesized one-shots: 'suspicious' (rising two-note blip), 'alert' (sharp loud stab: a
  bright detuned saw chord with fast decay), 'bonk' (wooden knock: short sine pitch drop + click), 'pickup'
  (sparkly arpeggio), 'door' (low hydraulic hiss + clunk), 'locked' (two dull buzzes), 'throw' (whoosh: filtered
  noise sweep), 'land' (pebble clack), 'hurt' (crunchy ceramic chip), 'radio' (static burst + two beeps), 'radioEnd'
  (one beep + static tail), 'stomp' (deep boom with sub thump), 'sweep' (whirring blade swoosh), 'charge' (engine rev
  rising), 'vent' (steam hiss), 'bossHit' (metallic clang), 'unmask' (cloth whip + a little "boing" for the hat), 'splash'
  (noise burst through a lowpass), 'step' (soft tick), 'rev' (two-stroke engine revving: sawtooth with LFO), 'fail' (low
  descending tones), 'clear' (short triumphant arpeggio), 'select' (UI blip).
- No audio files.

## Contract
`interface Audio { unlock(): void; music(name: MusicName | null): void; sfx(name: SfxName): void; say(text: string, voice: VoiceSpec, opts?: { phone?: boolean }): number; stopVoice(): void }`,
`createAudio(): Audio`. Also export `volumeStore`.

## Done when
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.
- `createAudio()` can be called in node without throwing (no AudioContext created until `unlock()`): add
  `games/hedge-protocol/src/audio.test.ts` (vitest) that calls `createAudio()`, then `music('sneak')`, `sfx('alert')`,
  `say('hi', { hz: 90 })` before unlock without throwing. Run `npx vitest run src/audio.test.ts` from `games/hedge-protocol`.

## Out of scope
`src/app.ts`, `src/ui/*`, `src/cutscene/*`, `packages/*`.
