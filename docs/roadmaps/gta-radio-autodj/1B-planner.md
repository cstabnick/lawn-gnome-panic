Epic: 1 (auto-DJ engine, detune, song fx, tooling)
Depends on: none

(Read `docs/roadmaps/gta-radio-autodj/_env.md` first: environment and rules.)

## Goal
The auto-DJ's brain: `dj/profile.ts` characterizes a song and picks a fitting transition between two songs, pure and tested.

## Read first
- `games/gnome-theft-auto/src/radio/dj/types.ts`: `TrackProfile`, `Transition`, `PlanOpts`, `TransitionKind` (read every doc comment).
- `games/gnome-theft-auto/src/radio/dj/profile.ts`: the stub you fill in.
- `games/gnome-theft-auto/src/radio/music/spec.ts`: `SongSpec` (bpm, tonic MIDI 43..57, mode, meter, form[].e, kit).
- `games/gnome-theft-auto/src/radio/music/compose.ts`: `compose(spec, titleSeed(spec.title))` returns `{ energy: number[] }` per bar (and `bars`).

## Change
- `src/radio/dj/profile.ts`:
  - `profileSong(spec)`: bpm, meter, `bars = form.length * 4`, `barSeconds = 60 / bpm * meter`, `drums = kit !== 'none'`, `energyIn = form[0].e`, `energyOut = form[last].e`, `introBars` = the first bar index whose `compose(...).energy[bar] >= 0.45` (or `bars` if never), memoized by title in a `Map`.
  - Camelot key: major-ish modes (`ionian`, `lydian`, `mixolydian`) are letter `'B'` with pitch class `pc = tonic % 12`; minor-ish (`aeolian`, `dorian`, `phrygian`, `harmonic`) are `'A'` and use their relative major `pc = (tonic + 3) % 12`. `num = ((pc * 7) % 12 + 7) % 12 + 1` (C major = 8B, G major = 9B, A minor = 8A, E minor = 9A).
  - `keyDistance(a, b)`: wheel distance `d = min(|a.num-b.num|, 12-|a.num-b.num|)`; same letter -> `d`; different letter -> `d + 1` (so relative major/minor = 1).
  - `planTransition(a, b, rng, opts)`: deterministic for a given rng. `r = |a.bpm - b.bpm| / a.bpm`, `k = keyDistance`. Rules, first match wins, with the rng choosing among listed options:
    1. `opts.afterTalk` -> `{ kind: 'dropIn', bars: 1, align: 'bar', throw: 0, accent: b.drums && b.energyIn >= 0.45 ? 'crash' : 'none' }`.
    2. meters differ -> 60% `echoOut` (bars 2, align 'bar', throw 0.5..0.7 from rng, accent 'none'), 40% `crossfade` if either song has no drums (bars 4, align 'bar') else `echoOut`.
    3. both drums, `r <= 0.06`, `k <= 1` -> 70% `beatmatch` (bars 8, align 'phrase', accent 'none' or 30% 'sweep'), 30% `filterSwap` (bars 4, phrase, throw 0.3).
    4. both drums, `r <= 0.08`, `k <= 2` -> `filterSwap` (bars 4, phrase, throw 0.35..0.55).
    5. a.energyOut >= 0.6 and b.energyIn >= 0.45 and b.drums -> `cut` (bars 0, phrase, accent 50% 'crash', 50% 'riser').
    6. either has no drums and `r <= 0.12` -> `crossfade` (bars 4 if both drumless else 2, align 'bar', accent 'none').
    7. otherwise -> `echoOut` (bars 2, align 'bar', throw 0.45..0.65, accent b.drums ? 'crash' : 'none').
  - Keep `leadSeconds` as it is.
- `src/radio/dj/profile.test.ts` (new): Camelot numbers for C major/G major/A minor/E minor; keyDistance (same 0, relative 1, neighbour 1, far); every rule above with hand-made specs; determinism (same rng seed -> same plan); across every pair of real songs from `RADIO_SONGS` (`src/radio/music/songs/index.ts`) on one station, `planTransition` returns a valid kind with `bars >= 0` and `throw` in 0..1, and the beats station uses at least 3 different kinds across all its pairs (use `mulberry32` from `@lawn/music` for rng).

## Contract
```ts
export function profileSong(spec: SongSpec): TrackProfile;
export function keyDistance(a: TrackProfile['key'], b: TrackProfile['key']): number;
export function planTransition(a: TrackProfile, b: TrackProfile, rng: () => number, opts?: PlanOpts): Transition;
export function leadSeconds(a: TrackProfile, t: Transition): number;
```

## Done when
- `npx vitest run src/radio/dj/profile.test.ts` passes; `npx tsc --noEmit -p .` passes (in `games/gnome-theft-auto`).

## Out of scope
Every other file. Do not edit `dj/types.ts`.
