Epic: 1 (auto-DJ engine, detune, song fx, tooling)
Depends on: none

(Read `docs/roadmaps/gta-radio-autodj/_env.md` first: environment and rules.)

## Goal
Turfton FM songs can play back to back on one Tone transport with a real DJ transition between them: `music/build.ts`
exposes each song as a self-contained, disposable *channel* scheduled in transport **ticks**, and `dj/deck.ts` runs a
live deck that queues the next song and performs the six transition kinds.

## Read first
- `games/gnome-theft-auto/src/radio/dj/types.ts`: `Deck`, `DeckOpts`, `Transition`, `TransitionKind` (the contract; read the doc comments for what each kind sounds like).
- `games/gnome-theft-auto/src/radio/dj/deck.ts`: the stub you replace.
- `games/gnome-theft-auto/src/radio/music/build.ts`: `buildSong` (lines ~50-180): the bus layout, the songFx inserts (`ins.*`), `schedule()`, the level Part, the start state.
- `packages/music/src/engine.ts` lines 330-470: `playSong` tears everything down via `keep` and starts the transport at `offsetSeconds`; there is only ONE transport.
- `packages/music/src/themes/undergroundSet.ts` header comment: how the Subsoil set blends (percussion first, bass swap in one bar at the midpoint, harmony through its own filter, echo send up while a layer leaves). Use the same craft.

## Change
- `src/radio/music/build.ts`:
  - Add and export `createSongChannel(T, out, spec, opts?)` (Contract). It builds one song exactly as `buildSong` does today (same voices, same sends, same songFx inserts and wiring, same level Part, crash, riser, texture), but:
    - it keeps **its own** disposables list (do not use the global `keep`), so `dispose()` frees just this song;
    - it ends in a channel strip: song mix -> `masterLp` (the existing opening filter) -> `hp` (highpass, 10 Hz) -> `lp` (lowpass, 20000 Hz) -> `fader` (Gain 1) -> `out`; plus `throwSend` (Gain 0) tapped after `lp`, feeding a deck-supplied target (see `connectThrow`);
    - the bass bus gets an extra `bassKill` Gain (1) right before the duck (for the bass swap);
    - every Part (layers, levels) uses **tick** times: `const PPQ = T.getTransport().PPQ` (192), `sixT = PPQ / 4`, `barT = sixT * grid`, event time `` `${Math.round(ev.bar * barT + ev.pos * sixT + swingTicks)}i` ``, `part.loopEnd = \`${loopT}i\``. `start(atTick, fromTick)` calls `part.start(\`${atTick}i\`, \`${fromTick}i\`)` on every Part/Loop, `stop(atTick)` calls `part.stop(\`${atTick}i\`)`;
    - rampTo times stay in seconds: bar seconds = `barT` ticks at the *current* tempo (`T.getTransport().bpm.value`), read inside the callback;
    - the echo time: pass `echoTime` to `createFx` as seconds computed from the song's own bpm (`8n` = 30/bpm, `8n.` = 45/bpm, `4n` = 60/bpm, `4n.` = 90/bpm), not notation, so it does not change with the transport tempo;
    - `opts.intro` (default true when the song starts at its top) keeps today's "master lowpass opens from 500 Hz over two bars" at start time.
  - Keep `buildRadioSong(T, keep, out, spec, opts)` with the **same signature and behaviour** (games/gnome-cinema and games/music-room import it): set the transport bpm to `spec.bpm`, `const ch = createSongChannel(T, out, spec, { intro: (opts.offsetSeconds ?? 0) < barSeconds })`, `keep(ch)` (it has `dispose`), `ch.start(0, 0)`. Parts loop, and playSong starts the transport at `offsetSeconds`, so the offset still lands right.
- `src/radio/dj/deck.ts`: replace the stub with the real deck (Contract). Behaviour:
  - Construction: transport bpm = first.bpm; one deck-level throw bus (a `FeedbackDelay` at 3/8 of a bar of the outgoing tempo in seconds, feedback 0.55, into a `Reverb` decay 4, both high-passed at 250 Hz, into `out`), first song channel `start(0, 0)` with `intro` like buildRadioSong. `keep()` a single object whose `dispose()` disposes every live channel and the throw bus.
  - `queue(next, tr)`: if mixing return -1. Work out the start tick: the outgoing song's next bar line (`align: 'bar'`) or next 4-bar line (`'phrase'`) measured from that channel's own start tick/from tick (never rely on `nextSubdivision('1m')`: the time signature differs per song). Create the incoming channel now (`intro: false`, fader 0 or 1 per kind), `start(startTick, 0)`. Schedule the transition with `transport.scheduleOnce((time) => ..., \`${startTick}i\`)` and do all ramps from `time`. Return seconds until `startTick` (`(startTick - transport.ticks) / PPQ * 60 / bpm`).
  - Overlapping kinds (crossfade, beatmatch, filterSwap, dropIn) glide the tempo: `transport.bpm.rampTo(next.bpm, blendSeconds, time)`. Non-overlapping kinds (cut, echoOut) set `transport.bpm.setValueAtTime(next.bpm, time)`.
  - cut: outgoing `stop(startTick)`, fader 0 at `time`; incoming fader 1; accent `crash` = a short white-noise crash (high-passed 3.5 kHz, 1.2 s decay) at `time`; `riser` = a noise riser over the bar before (bandpass sweep 500 -> 5000 Hz).
  - crossfade: equal-power (`Math.cos`/`Math.sin` curve, or `T.CrossFade`) over `bars`.
  - beatmatch: over `bars`: incoming `hp` sweeps 400 Hz -> 10 Hz over the first 60%, incoming fader 0 -> 1 over the first 40%; `bassKill` swap: incoming 0 -> 1 and outgoing 1 -> 0 inside **one bar at the midpoint**; outgoing `lp` 20000 -> 800 Hz over the last 40% then fader to 0; outgoing `stop` at the end tick.
  - filterSwap: outgoing `hp` 10 -> 1200 Hz over `bars` with `throwSend` up to `tr.throw` in the last bar; incoming `lp` 300 -> 20000 Hz; bass swap at the midpoint.
  - echoOut: outgoing `throwSend` -> `tr.throw` one bar before `startTick` (connect it to the throw bus), its dry fader -> 0 at `time` and `stop(startTick)`; the tail rings on; incoming starts at `time` at full level.
  - dropIn: incoming starts at full level on `startTick`; outgoing fades over one bar and stops.
  - After the outgoing channel's end tick, dispose it about 6 s later (`setTimeout`, guarded by try/catch and by a `disposed` flag set when the deck itself is disposed). Then `current = next`, `mixing = false`.
  - Call `opts.onSwitch?.(next, tr.kind)` at `startTick`.
  - Everything in try/catch: a failed transition falls back to a cut.

## Contract
From `dj/types.ts` (do not change): `Deck`, `DeckOpts`, `Transition`, `TransitionKind`.
```ts
// dj/deck.ts
export function buildRadioDeck(T: Tone, keep: Keep, out: ToneNS.Volume, first: SongSpec, opts?: DeckOpts): Deck;

// music/build.ts
export interface SongChannel {
  readonly spec: SongSpec;
  readonly fader: ToneNS.Gain;
  readonly hp: ToneNS.Filter;
  readonly lp: ToneNS.Filter;
  readonly bassKill: ToneNS.Gain;
  readonly throwSend: ToneNS.Gain;
  /** Ticks in one bar and in one loop of the song. */
  readonly barTicks: number;
  readonly loopTicks: number;
  /** The transport tick the song's bar 0 lines up with (set by start: atTick - fromTick). */
  readonly originTick: number;
  connectThrow(dest: ToneNS.InputNode): void;
  start(atTick: number, fromTick: number): void;
  stop(atTick: number): void;
  dispose(): void;
}
export function createSongChannel(T: Tone, out: ToneNS.InputNode, spec: SongSpec, opts?: { intro?: boolean }): SongChannel;
export function buildRadioSong(T: Tone, keep: Keep, out: ToneNS.Volume, spec: SongSpec, opts?: BuildOpts): void; // unchanged
```
`makeSongInserts` (music/songFx.ts) is being filled in by another worker right now; keep calling it exactly as build.ts does now, with your channel's own keep function.

## Done when
- `npx tsc --noEmit -p .` passes in `games/gnome-theft-auto`.
- `npx vitest run src/radio` passes.
- `cd ../gnome-cinema && npx tsc --noEmit -p .` and `cd ../music-room && npx tsc --noEmit -p .` pass (they import buildRadioSong).
- A short note in your report on how you checked tick scheduling (e.g. a tiny vitest for a pure helper you export such as `nextAlignTick(originTick, barTicks, nowTick, align)`; put it in `src/radio/dj/deck.test.ts`).

## Out of scope
`dj/profile.ts`, `dj/types.ts`, `music/songFx.ts`, `music/compose.ts`, `music/spec.ts`, `player.ts`, `tuner.ts`, `songs/*`. Do not touch `packages/music`.
