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
`createMovePicker` chooses a weapon's next move for each swing: weighted random, a shuffle bag, or combo steps.

## Read first
- `games/gnomez-3/src/combat/types.ts`: `MovePicker`, `PoolEntry`, `Pick` (exact semantics are in the doc comments).
- `games/gnomez-3/src/combat/picker.ts`: the stub you replace.

## Change
- `games/gnomez-3/src/combat/picker.ts`: implement `createMovePicker(picker: MovePicker, rng: () => number = Math.random): MovePickerState` (keep the `MovePickerState` interface as is):
  - Weighted draw helper: `r = rng() * total`, walk the pool subtracting weights. Entries with weight <= 0 are never picked.
  - `rare`: true when the picked entry's weight / pool total < 0.1.
  - **random**: weighted draw from `pool`. With `noRepeat` and 2+ entries of weight > 0, draw from the pool minus the previous move (re-normalised; `rare` is still measured against the full pool). `step` 0, `finisher` false.
  - **shuffle**: a bag holding every pool id once, in random order (Fisher-Yates with rng). Take from the bag; when empty, refill and reshuffle; if the first of the new bag equals the last move taken and the bag has 2+ ids, swap it with a later one. `rare` false, `step` 0, `finisher` false.
  - **combo**: keep `step` and `lastS`. On `next(nowS)`: if this is not the first call and `nowS - lastS > resetS`, step = 0. Draw from `steps[step]`. Return `{ move, step, rare, finisher: steps.length >= 2 && step === steps.length - 1 }`. Then step = (step + 1) % steps.length, lastS = nowS.
  - `reset()`: combo step 0 and "first call" again, shuffle bag emptied, noRepeat memory cleared.
- `games/gnomez-3/src/combat/picker.test.ts` (new, vitest): a seeded rng (e.g. mulberry32) and tests for: weights roughly respected over 10 000 draws (a 10/10/10/1 pool gives the last about 3%, and `rare` true only for it); noRepeat never repeats; shuffle gives every id once per bag and never the same id twice in a row across refills; combo walks 0,1,2,0 with `finisher` only on step 2, and resets to step 0 after a gap longer than `resetS`; reset() works.

## Contract
```ts
export interface MovePickerState { next(nowS: number): Pick; reset(): void }
export function createMovePicker(picker: MovePicker, rng?: () => number): MovePickerState
```
Pure: no DOM, no three.js, no imports besides `./types`.

## Done when
- `cd games/gnomez-3 && npx vitest run src/combat/picker.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
Every other file, especially `combat/types.ts`, `combat/resolve.ts`, `combat/catalog.ts`, `game/combat.ts`.
