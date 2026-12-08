Epic: 1 (auto-DJ engine, detune, song fx, tooling)
Depends on: none

(Read `docs/roadmaps/gta-radio-autodj/_env.md` first: environment and rules.)

## Goal
Turfton FM songs get a palette of tasteful, well-gain-staged per-song effects (`SongSpec.fx`) and livelier drums
(`SongSpec.fills`, `SongSpec.ghost`), so songwriters can make each track sound distinct and produced, not bland. This is
game music people will hear for many hours: effects must flatter the mix (no level jumps, no mud, no harsh highs, mono-safe low end).

## Read first
- `games/gnome-theft-auto/src/radio/music/spec.ts`: `SongFx`, `fills`, `ghost` (the contract and what each knob should sound like).
- `games/gnome-theft-auto/src/radio/music/songFx.ts`: the stub `makeSongInserts` and the wiring diagram in its header.
- `games/gnome-theft-auto/src/radio/music/build.ts`: how the inserts are wired (`ins.chord`, `ins.lead`, `ins.leadSend`, `ins.bass`, `ins.drums`, `ins.master`). Another worker is refactoring build.ts right now; do not edit it.
- `games/gnome-theft-auto/src/radio/music/compose.ts`: `compose()`, the drum section (search `fill` and `kick`), `Ev`, `push`, `human`.
- `packages/music/src/mix.ts`: house style for effect returns (high-pass everything before modulation/space).

## Change
- `src/radio/music/songFx.ts`: implement `makeSongInserts(T, keep, fx, bpm)`. Every node through `keep`. Synced times in seconds from `bpm` (a quarter = 60/bpm), not notation. One insert per bus, chaining only the effects the song asks for, with **level compensation** so turning an effect on does not make the song louder or quieter (aim within ±1 dB; e.g. saturation followed by a makeup Gain below 1):
  - `master`: `tape` -> `T.Chebyshev(2)` or a soft `T.Distortion` (oversample '2x') blended wet = 0.15 + 0.5·tape, plus a gentle high-shelf cut (`T.EQ3` high -1.5·tape·4 dB) for tape roll-off; `width` -> a mid/side widener (`T.StereoWidener`, width 0.5 + 0.35·width) **after** splitting at ~200 Hz with `T.MultibandSplit` or a crossover so the low end stays mono.
  - `chord`: `chorus` (`T.Chorus` 1.5 Hz, delay 3.5 ms, depth 0.6, wet = chorus, `.start()`), `phaser` (`T.Phaser` freq 0.25 Hz, octaves 3, baseFrequency 400, wet = phaser), `tremolo` (`T.Tremolo` at the synced rate, depth 0.45, `.start()`), `sweepBars` (`T.AutoFilter` frequency = 1 / (sweepBars · barSeconds), baseFrequency 300, octaves 4, wet 0.6, `.start()`; bar = 4 beats).
  - `lead`: `leadDouble` -> a parallel copy through `T.PitchShift({ pitch: 0.12, windowSize: 0.03 })` or a 12-18 ms `T.Delay` with a slow `T.LFO` on its delay, mixed at `leadDouble · 0.6`; `pingPong` -> `leadSend` = a `T.PingPongDelay` at a dotted eighth (0.75 · quarter), feedback 0.35, high-passed 300 Hz in and lowpassed 3500 Hz out, return gain `pingPong · 0.5` into `master.input`.
  - `bass`: `bassDrive` -> `T.Distortion(0.2 + 0.5·bassDrive)` in parallel with the clean bass (wet blend 0.3·bassDrive... tune by ear-equivalent: keep the fundamental clean, add upper harmonics), then a lowpass at 2.5 kHz.
  - `drums`: `crush` -> `T.BitCrusher(bits 12 - 6·crush)` wet = 0.3 + 0.5·crush, plus a lowpass that drops to 7 kHz at crush 1; `drumRoom` -> a parallel short `T.Reverb({ decay: 0.6, preDelay: 0.008 })` high-passed at 400 Hz, send `drumRoom · 0.5`.
  - Missing fields add no nodes; `fx` undefined returns pass-throughs (today's behaviour).
- `src/radio/music/compose.ts`:
  - `fills: true`: in the last bar of a part, when the **next** part's energy is higher (or the next part follows a breakdown), write a real fill over the last beat (4/4) or last two eighths (3/4): a snare run in sixteenths with rising velocity 0.45 -> 0.95, and a kick on the next downbeat accent (vel 1). Before a part with `brk`, drop the drums (kick, snare, hats) for the last beat instead (the "stop" before the breakdown). Keep the existing `fill` behaviour for songs without `fills`.
  - `ghost` (0..1): extra soft snare hits (vel 0.12-0.22) on off sixteenths that have no snare, with probability `ghost · 0.35` per slot (seeded rnd, deterministic), and soft hats (vel 0.15-0.3) on empty sixteenths with probability `ghost · 0.25`, only when the part energy >= 0.35 and not in a breakdown.
  - Songs without `fills`/`ghost` must compose **exactly** the same events as before (the deterministic broadcast depends on it): use a separate rng (e.g. `mulberry32(seed ^ 0x9e3779b9)`) for ghost/fill randomness, never the main `rnd`.
  - `checkSpec`: refuse fx values outside 0..1, `sweepBars` outside 4..32, `ghost` outside 0..1, and `fills` with `kit: 'none'`.
- `src/radio/music/compose.test.ts`: add tests: (a) a spec without fills/ghost composes identical events to a snapshot taken by composing the same spec with `fills: false, ghost: 0` (shape equality); (b) `fills: true` adds snare events in the last beat of a bar before a rising part; (c) `ghost: 0.6` adds soft snare events (vel < 0.25) and none in breakdown bars; (d) checkSpec rejects out-of-range fx. Keep every existing test passing.

## Contract
```ts
// songFx.ts (unchanged signatures)
export interface Insert { readonly input: ToneNS.InputNode; readonly output: ToneNS.ToneAudioNode }
export interface SongInserts { chord: Insert; lead: Insert; bass: Insert; drums: Insert; master: Insert; leadSend: ToneNS.InputNode | null }
export function thru(T: Tone, keep: Keep): Insert;
export function makeSongInserts(T: Tone, keep: Keep, fx: SongFx | undefined, bpm: number): SongInserts;
```
`SongFx`, `fills`, `ghost` in spec.ts are fixed; do not rename or add fields.

## Done when
- `npx vitest run src/radio/music` passes; `npx tsc --noEmit -p .` passes (in `games/gnome-theft-auto`).
- Your report lists each effect's chain and its level compensation.

## Out of scope
`music/build.ts`, `music/spec.ts`, `songs/*`, `dj/*`, `player.ts`, `tuner.ts`, `packages/music`.
