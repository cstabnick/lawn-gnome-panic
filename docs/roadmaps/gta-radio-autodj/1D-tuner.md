Epic: 1 (auto-DJ engine, detune, song fx, tooling)
Depends on: none

(Read `docs/roadmaps/gta-radio-autodj/_env.md` first: environment and rules.)

## Goal
When the player is badly hurt, the radio sounds out of tune: an evocative, musical "losing the station" effect that
deepens smoothly with damage and is completely transparent (and cheap) at full health.

## Read first
- `games/gnome-theft-auto/src/radio/tuner.ts`: the stub (constants, `damageFor`, `Tuner`, `createTuner`) and its header.
- `packages/music/src/engine.ts` lines 330-420: the master chain the tuner's `out` feeds (song Volume -> panner -> lowpass -> glue compressor -> limiter).

## Change
- `src/radio/tuner.ts`:
  - `damageFor(health)`: 0 at `health >= DETUNE_START`, 1 at `health <= DETUNE_FULL`, smoothstep between; NaN -> 0.
  - `createTuner(T, keep, out)`: `input` (Volume 0 dB) -> chain -> `out`. All through `keep`. Layers, each scaled by damage `d` (set by `set(d, rampS)` with `rampTo`):
    1. **Wow and flutter (pitch)**: `T.Vibrato` (frequency 0.5 + 5·d Hz, depth 0.04 + 0.35·d, wet = min(1, d·2)) followed by a second slow `T.Vibrato` (0.13 Hz, depth 0.25·d) for drift off the station.
    2. **AM band**: a highpass rising 20 -> 450 Hz and a lowpass falling 20000 -> 2600 Hz (exponential feel: `lpHz = 20000 * (2600/20000) ** d`), Q 0.9, plus a mild `T.Distortion(0.25)` wet `0.35·d` for a cheap-speaker edge.
    3. **Static**: pink `T.Noise` -> bandpass 2.5 kHz Q 0.8 -> a gain gated by a random crackle: a `T.Loop` at '32n' that, with probability 0.15 + 0.5·d, sets the gain to a random 0.2..1 × (d · 0.12) for 10-40 ms. Plus a steady hiss under it at d · 0.02.
    4. **Heterodyne whistle** (d > 0.55): a sine at 2-5 kHz drifting slowly (an `LFO` on its frequency, 0.07 Hz, ±300 Hz), level (d - 0.55) · 0.02 (very faint).
    5. **Fades**: at d > 0.5 the music gain dips at random (every 3-8 s, down to 1 - 0.7·d for 0.2-0.8 s, ramped) like a weak signal.
  - Cost: the noise sources, whistle oscillator and loops are started only when `d` first goes above 0.01 and stopped again (after the ramp) when it returns to 0; at `d = 0` the Vibrato wet is 0 and filters are wide open. Every `set` is wrapped in try/catch; `set` with the same value is a no-op.
  - Loudness: the effect must not make the radio louder; keep the total within -1..-4 dB of the clean level at d = 1 (the band-limiting loses energy; do not add makeup above 0 dB).
- `src/radio/tuner.test.ts` (new): `damageFor` at 1, 0.4, 0.3, 0.05, 0, NaN; monotone non-increasing in health across 0..1.

## Contract
```ts
export const DETUNE_START = 0.4;
export const DETUNE_FULL = 0.05;
export function damageFor(health: number): number;
export interface Tuner { readonly input: ToneNS.Volume; set(damage: number, rampS?: number): void }
export function createTuner(T: Tone, keep: Keep, out: ToneNS.Volume): Tuner;
```
`player.ts` (another worker) wraps every radio song as `(T, keep, out) => { const tun = createTuner(T, keep, out); build(T, keep, tun.input) }` and calls `tun.set(d, 0.3)` when the smoothed damage moves.

## Done when
- `npx vitest run src/radio/tuner.test.ts` and `npx tsc --noEmit -p .` pass (in `games/gnome-theft-auto`).

## Out of scope
Every other file.
