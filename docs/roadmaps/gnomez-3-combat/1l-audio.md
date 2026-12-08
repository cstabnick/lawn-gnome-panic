Epic: 1 (weapon system modules)
Depends on: none

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- Other workers are editing OTHER files of this game at the same time. Touch only the files listed under Change. If the type-check fails in a file you do not own, ignore it and say so in your report.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.

## Goal
Weightier combat sound: a heavy hit, a heavy whoosh, a finisher sting and a hurt grunt-thud, as new audio event kinds.

## Read first
- `games/gnomez-3/src/audio/types.ts`: `AudioEventKind`.
- `games/gnomez-3/src/audio/index.ts` lines ~280-320: `event(kind, arg)` switch; 'swing'/'hit' play `renderAttack` and call `music.fight()`.
- `games/gnomez-3/src/audio/synth.ts`: `renderAttack`, `noise`, `blip`, `mix`, `normalise`, `rng`.
- `games/gnomez-3/src/audio/eventSfx.ts`: check whether it maps AudioEventKind exhaustively (if a Record over the union, add entries).

## Change
- `games/gnomez-3/src/audio/types.ts`: add `'hit-heavy' | 'swing-heavy' | 'finisher' | 'hurt-hit'` to `AudioEventKind`.
- `games/gnomez-3/src/audio/synth.ts`: `renderHeavySwing(sr)` (longer 0.24 s, lower-pass ~900 Hz whoosh), `renderHeavyHit(sr)` (deep thud: blip 160->45 Hz 0.18 s + crunchy noise burst + the whoosh), `renderFinisher(sr)` (heavy hit plus a short bright ring: two blips ~880 and ~1320 Hz decaying over 0.35 s, mixed lower), `renderHurtHit(sr)` (a soft body thud 0.12 s, 200->90 Hz, plus a little noise). Same style as renderAttack; deterministic seeds.
- `games/gnomez-3/src/audio/index.ts`: cases for the four kinds, each cached with `buffer('<key>', ...)` like 'atk', played on `g.sfx` at about 0.8 (finisher 0.9, hurt-hit 0.7); hit-heavy and finisher also call `music.fight()`; hurt-hit too.
- `games/gnomez-3/src/audio/eventSfx.ts`: only if needed for exhaustiveness.
- Tests: in `games/gnomez-3/src/audio/eventSynth.test.ts` or a new `games/gnomez-3/src/audio/combatSynth.test.ts`: each new render returns a non-empty Float32Array within -1..1, deterministic across two calls, heavy hit longer than renderAttack(true).

## Contract
`AudioEventKind` gains exactly 'hit-heavy', 'swing-heavy', 'finisher', 'hurt-hit'.

## Done when
- `cd games/gnomez-3 && npx vitest run src/audio` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
Every file outside `games/gnomez-3/src/audio/`.
