Epic: 1 Soundboard
Depends on: none
Also read: docs/roadmaps/music-room-soundboard/_env.md (environment + contract).

## Goal
The soundboard's "Campy Classics": about 24 cheesy, over-the-top sound effects synthesized with the Web Audio API (no samples, no libraries) in `games/music-room/src/soundboard/campy.ts`, listed in `catalogCampy.ts`.

## Read first
- games/music-room/src/soundboard/catalogCampy.ts (stub) and types.ts.
- games/music-room/src/audio.ts: style reference for Web Audio voices (AudioContext, gain envelopes, shared noise buffer, compressor).

## Change
- NEW games/music-room/src/soundboard/campy.ts:
  - Its own lazily created `AudioContext` + master `GainNode` (0.8) → `DynamicsCompressorNode` → destination, and one cached 2 s white-noise `AudioBuffer`. `function ensure()` creates it, and resumes it when suspended (`ctx.resume().catch(() => {})`).
  - `export type CampyId = typeof CAMPY_IDS[number]` with `export const CAMPY_IDS = [...] as const` (list below).
  - `export function playCampy(id: CampyId): void`: never throws (try/catch); schedules nodes at `ctx.currentTime` and stops every source (`osc.stop(t + dur)`), so nothing loops forever. Longest sound ≤ 4 s.
  - Use envelopes (`gain.setValueAtTime(0.0001, t)`, `exponentialRampToValueAtTime`), `frequency.setValueAtTime` / `linearRampToValueAtTime` / `exponentialRampToValueAtTime` for slides, `BiquadFilterNode` for colour, an LFO (`OscillatorNode` → `GainNode` → `osc.frequency`) for vibrato.
- games/music-room/src/soundboard/catalogCampy.ts: replace the stub. `CAMPY_SOUNDS` = one entry per id, in the list order, `group: CAMPY_GROUP`, `groupName: 'Campy Classics'`, `id: 'campy:<id>'`, the title and icon below, `load: () => Promise.resolve(() => playCampy(id))`. Static import of `./campy` is fine (it is this game's own code).

## The sounds (id, title, icon, recipe hint)
1. sad-trombone, Sad Trombone, 🎺: four descending sawtooth notes (Bb3 A3 Ab3 G3, last one long with wide vibrato), lowpass ~1200 Hz.
2. rimshot, Ba-Dum-Tss, 🥁: two tom thumps (sine pitch drops) then a noise-hat crash with long highpass tail.
3. slide-whistle-up, Slide Whistle Up, ⬆️: sine 400→1800 Hz glide over 0.6 s with light vibrato.
4. slide-whistle-down, Slide Whistle Down, ⬇️: sine 1800→350 Hz.
5. boing, Boing, 🌀: triangle 120 Hz with a fast vibrato LFO whose depth decays, pitch bend up then down.
6. kazoo-fanfare, Kazoo Fanfare, 🎉: buzzy kazoo (sawtooth through bandpass ~1000 Hz Q 3 + slight noise) playing a short "ta-ta-ta-taaa" (G4 G4 G4 C5).
7. duck-quack, Duck Call, 🦆: two nasal quacks (sawtooth ~420 Hz through bandpass 1300 Hz Q 6, pitch drop at the end).
8. air-horn, Air Horn, 📯: three bursts of detuned square/sawtooth chord (~466+ 554 Hz) with a rough envelope.
9. wolf-whistle, Wolf Whistle, 😙: sine up-sweep then a rise-and-fall second sweep.
10. crickets, Awkward Crickets, 🦗: ~3 s of chirps (high sine ~4.5 kHz pulsed in groups of 3, amplitude-modulated).
11. dun-dun-dunn, Dun Dun DUNNN, 😱: three brass-ish stabs (C3 D#3, then a long low F#2 with tremolo), sawtooth + lowpass.
12. ta-da, Ta-Da!, ✨: two-note bright chord stab (triad on C5 then triad on G5, held).
13. cuckoo, Cuckoo Clock, 🕰️: "cu-ckoo" twice (sine pair E5→C5 with soft attack).
14. squeaky-toy, Squeaky Toy, 🧸: two quick squeezes (square ~1400 Hz through bandpass, pitch up-and-back).
15. whoopee, Whoopee Cushion, 💨: low sawtooth ~90 Hz with fast random-ish frequency wobble (LFO 25 Hz), bandpass, 0.8 s, fading.
16. drumroll, Drumroll Please, 🥁: 2 s of fast noise-snare hits (every ~40 ms, crescendo) ending in a cymbal crash.
17. applause, Applause, 👏: ~2.5 s of many short bandpassed noise claps at random times, swelling then fading.
18. record-scratch, Record Scratch, 💿: noise through a bandpass whose frequency sweeps quickly down-up-down.
19. wrong-buzzer, Wrong Answer, ❌: low square ~110 Hz + 116 Hz, 0.8 s.
20. ding-ding, Correct!, 🔔: three bright bell dings (sine + 2.76× partial, exponential decay) rising.
21. harp-gliss, Dream Sequence, 🌈: fast up-and-down harp gliss (plucked triangle notes on a major pentatonic over 2 octaves, ~25 ms apart).
22. spooky-theremin, Spooky Theremin, 👻: sine with slow wide vibrato wandering between ~500 and 900 Hz for 2.5 s.
23. banana-slip, Banana Slip, 🍌: slide whistle up, then a fast fall and a thud (sine 150→40 Hz + noise).
24. gnome-giggle, Gnome Giggle, 🍄: "hoo-hoo-hoo" — 4 short voiced syllables (sawtooth ~300 Hz descending, through two bandpass formants ~400 Hz and ~800 Hz).

## Done when
- `npx tsc --noEmit -p games/music-room` has no error in campy.ts / catalogCampy.ts.
- `npm test -w games/music-room` passes.
- Every source node you create is stopped (search your file: each `createOscillator` / `createBufferSource` has a matching `.stop(`).

## Out of scope
audio.ts, panel.ts, main.ts, every other catalog.
