Epic: 1 (weapon system modules)
Depends on: none

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- Other workers are editing OTHER files of this game at the same time. Touch only the files listed under Change. If the type-check fails in a file you do not own, ignore it and say so in your report.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.
- This issue also edits the shared achievements catalog. Check: `npm test -w packages/achievements`.

## Goal
Three GnomeZ 3 combat achievements with cosmetic rewards, and hooks for the game to call.

## Read first
- `packages/achievements/src/catalog.ts`: the '---- GnomeZ 3 ----' block (e.g. 'gz3-alpha-down', ~line 2700): copy its shape.
- `games/gnomez-3/src/game/achievements.ts`: `Gz3Achievements` interface and `createGz3Achievements`.
- `games/gnomez-3/src/game/achievements.test.ts`: how the tracker is faked.

## Change
- `packages/achievements/src/catalog.ts`, in the GnomeZ 3 block, add:
  - `gz3-finisher` title 'Last Word', description 'Land a combo finisher on the Hatless.', reward `{ slot: 'hand', prefabId: 'acorn-club', label: 'Acorn Club' }`.
  - `gz3-rare-move` title 'Once in a Blue Moss', description 'Pull off a rare move.', reward `{ slot: 'neck', prefabId: 'gz3-lucky-nail', label: 'Lucky Nail', exclusive: true }`.
  - `gz3-kitted` title 'Fully Kitted', description 'Fill every socket on one weapon.', reward `{ slot: 'back', prefabId: 'gz3-tool-roll', label: 'Tool Roll', exclusive: true }`.
  (The prefabs gz3-lucky-nail and gz3-tool-roll are being added by another worker right now. If the achievements test checks that reward prefabs exist and fails ONLY for those two ids, report it; do not add the prefabs yourself.)
- `games/gnomez-3/src/game/achievements.ts`: add to `Gz3Achievements` and implement: `finisher(): void` (gz3-finisher), `rareMove(): void` (gz3-rare-move), `kitted(filled: number, sockets: number): void` (unlock gz3-kitted when sockets > 0 and filled >= sockets).
- `games/gnomez-3/src/game/achievements.test.ts`: tests for the three.

## Done when
- `npm test -w packages/achievements` passes (or fails only for the two missing reward prefabs, reported).
- `cd games/gnomez-3 && npx vitest run src/game/achievements.test.ts` passes.

## Out of scope
Every other file.
