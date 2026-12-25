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
`game/arsenal.ts`: the player's weapons for one life (owned, equipped, attachments fitted and spare), crafting with a pay callback, and a localStorage mirror.

## Read first
- `games/gnomez-3/src/game/arsenal.ts`: the stub you replace (keep every export and signature).
- `games/gnomez-3/src/combat/types.ts`: `WeaponId`, `WEAPON_IDS`, `AttachmentId`, `ATTACHMENT_IDS`, `Cost`, `WeaponDef.recipe`, `AttachmentDef.recipe`.
- `games/gnomez-3/src/combat/catalog.ts` (exports `WEAPONS`, `ATTACHMENTS`; another worker is rewriting its numbers now, so tests must not depend on specific recipe values) and `games/gnomez-3/src/combat/resolve.ts` (`resolveById`, `attachProblem(id, current, add): string | null`; another worker is implementing it now — call it, do not re-implement its rules).

## Change
- `games/gnomez-3/src/game/arsenal.ts`:
  - `newArsenal()`: owned ['fist', 'trowel'], equipped 'trowel', fitted {}, spare [].
  - `equippedWeapon(a)`: `resolveById(a.equipped, a.fitted[a.equipped] ?? [])`; if equipped is not owned, resolve 'fist'.
  - `equip(a, id)`: true and set when owned, else false.
  - `cycleWeapon(a, dir)`: equip the next (dir 1) or previous owned weapon in WEAPON_IDS order, wrapping; return it.
  - `craftWeapon(a, id, pay)`: errors (strings shown to the player): owned -> 'You already have one.'; no recipe -> 'Cannot be made.'; `!pay(recipe)` -> 'Not enough scrap or gear.'. On success push to owned (keep WEAPON_IDS order) and return null. Do not equip automatically.
  - `craftAttachment(a, id, pay)`: `!pay(recipe)` -> 'Not enough scrap or gear.'; else push to spare, null. Several of one attachment may exist.
  - `fit(a, weapon, att)`: weapon not owned -> 'You do not have that.'; att not in spare -> 'Make one first.'; `attachProblem(weapon, a.fitted[weapon] ?? [], att)` non-null -> that string; else move one from spare to fitted[weapon], null.
  - `unfit(a, weapon, att)`: if fitted, move back to spare, true; else false.
  - `saveArsenal(a, store = localStorage when available)`: `store.setItem(ARSENAL_KEY, JSON.stringify(a))`, swallow errors. `loadArsenal(store)`: parse and VALIDATE (ids filtered to WEAPON_IDS / ATTACHMENT_IDS, 'fist' always in owned, equipped owned or 'fist', at most 3 fitted per weapon, spare at most 50), null when missing or unparsable. Get localStorage safely (`typeof localStorage !== 'undefined'`, try/catch).
- `games/gnomez-3/src/game/arsenal.test.ts` (new, vitest): every function above, with a fake pay (returns true/false and records costs) and an in-memory KeyValueStore; loadArsenal rejects junk and repairs bad fields. For `fit` use an attachment with no `fits` limit on the trowel ('grip-tape') so the test does not depend on the catalog's details beyond socket slots.

## Contract
Exactly the stub's exports: `ARSENAL_KEY`, `Arsenal`, `KeyValueStore`, `newArsenal`, `equippedWeapon`, `equip`, `cycleWeapon`, `craftWeapon`, `craftAttachment`, `fit`, `unfit`, `saveArsenal`, `loadArsenal`.

## Done when
- `cd games/gnomez-3 && npx vitest run src/game/arsenal.test.ts` passes (if it fails only because `attachProblem` is still a stub returning null, say so).
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
`src/combat/*`, `ui/arsenalPanel.ts` (another worker), every other file.
