Epic: 1 (auto-DJ engine, detune, song fx, tooling)
Depends on: none

(Read `docs/roadmaps/gta-radio-autodj/_env.md` first: environment and rules.)

## Goal
A command that renders Turfton FM songs (and DJ transitions) offline and reports their mix numbers, so songwriters
can check levels, balance and stereo without ears: `npm run radio:analyze -w games/gnome-theft-auto -- ...`.

## Read first
- `packages/music/tools/analyze.mjs`: the existing analyzer (esbuild bundles an entry into a browser IIFE, puppeteer-core drives headless Edge, `Tone.Offline` renders, `analyzeBuffer` measures, a table is printed). Copy its approach.
- `packages/music/src/analyze/dsp.ts`: `analyzeBuffer(...)` signature and the `SpectralBands`/warnings it returns; `encodeWav`.
- `games/gnome-theft-auto/src/radio/music/songs/index.ts` (`RADIO_SONGS`), `music/build.ts` (`buildRadioSong(T, keep, out, spec, opts)`), `dj/deck.ts` (`buildRadioDeck(T, keep, out, first, opts) => Deck` with `queue(next, tr)`), `dj/types.ts` (`Transition`).
- `games/gnome-theft-auto/package.json` (scripts).

## Change
- `games/gnome-theft-auto/tools/radio-analyze.mjs` (new): flags
  - `--station blade|fpr|beats|adagio` (all songs of a station), or `--songs blade:0,fpr:3` (station:index), default all four stations;
  - `--duration 40` seconds rendered per song, starting `--from 20` seconds in (skip the intro);
  - `--mix blade:0>blade:3:beatmatch` renders a transition: first song from 0 s, `deck.queue(next, { kind, bars: kind==='cut'?0:(kind==='beatmatch'?8:4), align: 'bar', throw: 0.5, accent: 'crash' })` called at 8 s, rendered 40 s total; reports levels in 2-second windows so a gap or a jump shows;
  - `--wav <dir>` also writes WAVs; `--json <file>` writes the report; `--no-fail`.
  - Inside the page: build like `playSong` does (a `T.Volume(-12)` -> `T.Limiter(-1)` -> destination as the master), call the builder, start the transport.
  - Output per song: station, title, peak dBFS, RMS dB, crest, LUFS-ish (if dsp has it), stereo correlation, the four spectral bands, and dsp's warnings. Then per station: median RMS and every song more than 2 dB away from it, flagged `LOUD`/`QUIET`. Exit 1 on clipping (peak > -0.3 dBFS) or a song > 3 dB from its station median, unless `--no-fail`.
  - esbuild must resolve the game's TS (`@lawn/music` workspace import, relative imports). If something in `src/radio` touches `window`/`localStorage` at import time, import only `music/*` and `dj/*` files.
- `games/gnome-theft-auto/package.json`: add script `"radio:analyze": "node tools/radio-analyze.mjs"`.
- `docs/demos.md` is NOT yours; instead put a short usage block at the top of the tool file.

## Done when
- `npm run radio:analyze -w games/gnome-theft-auto -- --songs blade:0,fpr:0 --duration 12 --no-fail` prints a table with numbers (other workers are changing build.ts and songFx.ts; if their mid-edit state breaks the bundle, retry a minute later and say so in your report).
- `npx tsc --noEmit -p .` still passes.

## Out of scope
Everything under `src/`. `packages/music` (read only).
