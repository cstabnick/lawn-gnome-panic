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
Attachments fold into a weapon's numbers and move list, and a picked move becomes final numbers.

## Read first
- `games/gnomez-3/src/combat/types.ts`: `WeaponDef`, `AttachmentDef`, `StatMods`, `ResolvedWeapon`, `ResolvedMove`, `MovePicker`, `Pick`.
- `games/gnomez-3/src/combat/resolve.ts`: the stub you replace (keep `resolveById` as it is).
- `games/gnomez-3/src/combat/catalog.ts`: only to see the export names `WEAPONS` and `ATTACHMENTS` (another worker is rewriting its data now; do not depend on its values).

## Change
- `games/gnomez-3/src/combat/resolve.ts`:
  - `resolveWeapon(def, attachments)`: start from the def's numbers; for each attachment multiply/add its mods: `damage *= damageMul`, `rangeM += rangeAdd`, `cooldownS *= cooldownMul`, `knockMps *= knockMul`, `noiseTiles *= noiseMul` (then `Math.round`, at least 1), `hitChance += hitChanceAdd` (clamp 0.05..1), `staggerAdd += staggerAdd`. Missing mods mean 1 for multipliers and 0 for additions. `moves`: the def's moves plus each attachment's `addMoves` (an id already present is skipped). Apply `heavyFx`: copy each move with `heavy: true` and set its `fx` to the last attachment's `heavyFx` that has one. Do not mutate the def or the attachments (copy objects/arrays). `picker`: a deep copy of `def.picker` with each `addPool` entry merged: random -> push to `pool`; shuffle -> push `entry.move` to `pool`; combo -> push to `steps[step]` (`step` -1 = last step; an index out of range = last step). Skip an entry whose move is not in `moves`.
  - `resolveMove(w, pick)`: `move = w.moves[pick.move]` (unknown id: the first move of `w.def.moves`). `damage = Math.round(w.damage * move.damageMul)`, `rangeM = w.rangeM * move.rangeMul`, `arcRad = move.arcRad`, `knockMps = w.knockMps * move.knockMul`, `staggerS = move.staggerS + w.staggerAdd`, `cooldownS = w.cooldownS * move.cooldownMul`, `noiseTiles = w.noiseTiles` (heavy moves: `Math.round(w.noiseTiles * 1.5)`), `hitChance = w.hitChance` (finisher: +0.1, clamp 1), `maxTargets = move.maxTargets`, and `step`, `rare`, `finisher` from the pick.
  - `attachProblem(id, current, add)`: return a short player-facing reason or null. Reasons, checked in order: weapon has no sockets ("Fists take no attachments."); already fitted ("Already fitted."); `fits` present and does not include id ("Does not fit the <weapon name>."); the weapon has no socket of the attachment's slot ("No <slot> socket."); the slot is taken by another fitted attachment ("The <slot> socket is taken."). Read defs from `WEAPONS` / `ATTACHMENTS`.
- `games/gnomez-3/src/combat/resolve.test.ts` (new, vitest): build your OWN WeaponDef / AttachmentDef fixtures in the test (do not use catalog values for numbers) and test the mods, addMoves + addPool into each picker kind, heavyFx, no mutation, resolveMove numbers including finisher and heavy. For attachProblem use the real catalog only for the "no sockets" case with 'fist' (fists have `sockets: []`).

## Contract
```ts
export function resolveWeapon(def: WeaponDef, attachments: AttachmentDef[]): ResolvedWeapon
export function resolveById(id: WeaponId, attachments: readonly AttachmentId[]): ResolvedWeapon
export function resolveMove(w: ResolvedWeapon, pick: Pick): ResolvedMove
export function attachProblem(id: WeaponId, current: readonly AttachmentId[], add: AttachmentId): string | null
```

## Done when
- `cd games/gnomez-3 && npx vitest run src/combat/resolve.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
`combat/catalog.ts`, `combat/picker.ts`, `combat/types.ts` and every other file.
