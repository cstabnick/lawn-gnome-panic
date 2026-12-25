Epic: 1 (auto-DJ engine, detune, song fx, tooling)
Depends on: none (the deck, planner and tuner are stubs with final signatures; other workers fill them in parallel)

(Read `docs/roadmaps/gta-radio-autodj/_env.md` first: environment and rules.)

## Goal
The radio player drives the auto-DJ (queues the next song from the broadcast clock so songs blend into each other
instead of restarting) and the low-health detune (every radio song goes through the tuner).

## Read first
- `games/gnome-theft-auto/src/radio/player.ts`: `ensureStream`, `syncLive`, `advance`, `update`, `stop`, `tuneTo`, `cycle`, and the stubbed `setHealth` / `detune` near the end.
- `games/gnome-theft-auto/src/radio/broadcast.ts`: `liveAt` (trackKey is `${station}:${songSeed}` for normal stations) and the new `nextSlot(station, nowSec)`.
- `games/gnome-theft-auto/src/radio/dj/types.ts` (`Deck`, `Transition`), `dj/profile.ts` (`profileSong`, `planTransition`, `leadSeconds`), `dj/deck.ts` (`buildRadioDeck`).
- `games/gnome-theft-auto/src/radio/tuner.ts` (`createTuner`, `damageFor`) and `src/radio/prefs.ts` (`getRadioDetune`, event `gta:radio-detune`).

## Change
- `src/radio/player.ts` only:
  - **Tuner on every song.** A helper `withTuner(build: SongBuilder): SongBuilder` that returns `(T, keep, out) => { const tun = createTuner(T, keep, out); tuner = tun; tun.set(detuneNow, 0); build(T, keep, tun.input); }`. Use it for both `playSong` calls in `ensureStream` (the `under` set too). `SongBuilder` type is exported by `@lawn/music`. Clear `tuner = null` wherever `stopSong()` is called.
  - **Detune.** `setHealth(h)`: `detuneTarget = getRadioDetune() ? damageFor(h) : 0`. In `update(dt)`: move `detuneNow` toward the target at 0.6/s (up) and 1.5/s (down); when `|detuneNow - lastSent| > 0.02` (or it reaches 0 exactly) call `tuner?.set(detuneNow, 0.3)` and remember `lastSent`. The `detune` getter returns `activeTrackKey ? detuneNow : 0`. Listen for `gta:radio-detune` and recompute nothing else (the next setHealth picks it up).
  - **Deck.** In `ensureStream` for stations other than `under`: `deck = null; const token = ++deckToken; playSong(withTuner((T, keep, out) => { const d = buildRadioDeck(T, keep, out, spec, { offsetSeconds: songOffsetSec }); if (token === deckToken) deck = d; }), { offsetSeconds: songOffsetSec })`. Set `deck = null; queuedKey = null` wherever the stream stops or restarts (`syncLive(null)`, `stop`, `silent()` when it stops the song, `tuneTo`, `cycle`).
  - **Queueing (in `update`, after the bulletin early-return)**: when `activeSt` is a non-`under` station, `deck` is set, `!deck.mixing`, `queuedKey === null`, `current` is not a bulletin and no bulletin is pending:
    - `const next = nextSlot(activeSt)`; skip unless `next.segment.kind === 'song'` (a song followed by talk just keeps playing muffled under the talk, as today).
    - `nextSpec = RADIO_SONGS[activeSt][next.songIndex]`; skip if it is `deck.current` (same song) — then also set `queuedKey = next.trackKey` so the stream is not restarted.
    - `afterTalk = current.kind !== 'song'`; `const a = profileSong(deck.current), b = profileSong(nextSpec)`; `tr = planTransition(a, b, mulberry32(next.songSeed), { afterTalk })` (`mulberry32` from `../core/math`); cache `tr` per `next.trackKey` so it is planned once.
    - When `remaining <= leadSeconds(a, tr)`: `if (deck.queue(nextSpec, tr) >= 0) { queuedKey = next.trackKey; if (!afterTalk && inVehicle) hooks.onMix?.(tr.kind); }`.
  - In `ensureStream`, before anything else: `if (trackKey === queuedKey) { activeTrackKey = trackKey; queuedKey = null; return; }` (the deck is already playing that song: never restart it).
  - Credits and muffle stay as they are (the song credit shows when the broadcast segment changes; talk stays muffled).
  - Keep the `Radio` interface and `RadioHooks` exactly as they are (they already have `setHealth`, `detune`, `onMix`).

## Contract
Uses (do not change): `buildRadioDeck(T, keep, out, first, opts?) => Deck`; `Deck.queue(next, tr) => number` (-1 = refused); `Deck.current`, `Deck.mixing`; `profileSong(spec)`, `planTransition(a, b, rng, { afterTalk })`, `leadSeconds(a, tr)`; `nextSlot(station, nowSec?) => LiveSlot`; `createTuner(T, keep, out) => { input, set(d, rampS) }`; `damageFor(health)`; `getRadioDetune()`.

## Done when
- `npx tsc --noEmit -p .` passes and `npx vitest run src/radio src/appWiring.test.ts` passes (in `games/gnome-theft-auto`).
- Your report walks through these timelines and what the code does in each: song -> song; song -> talk -> song; tuning to another station mid-blend; leaving the car mid-blend (keepPlaying) and coming back; the `under` station (no deck, tuner only).

## Out of scope
Every other file (deck.ts, profile.ts, tuner.ts, build.ts, broadcast.ts are owned by others or fixed).
