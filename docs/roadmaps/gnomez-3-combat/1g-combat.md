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
`game/combat.ts` gets the weapon-system API: multi-target strikes with knockback direction and stagger, and a fighter that times moves to their animation (the blow lands at the clip's hit moment, not on the button press).

## Read first
- `games/gnomez-3/src/game/combat.ts`: the whole file. The bottom section "Weapon-system API" holds the stubs you fill: `Blow`, `StrikeHit`, `findTargets`, `strike`, `StartedMove`, `MoveFighter`, `createMoveFighter`.
- `games/gnomez-3/src/game/combat.test.ts`: existing tests (they must keep passing).
- `games/gnomez-3/src/combat/types.ts`: `ResolvedWeapon`, `ResolvedMove`, `Pick`.
- `games/gnomez-3/src/combat/picker.ts` (`createMovePicker(picker, rng).next(nowS): Pick`), `games/gnomez-3/src/combat/resolve.ts` (`resolveMove(w, pick): ResolvedMove`), `games/gnomez-3/src/combat/anims.ts` (`clipTiming(clipId): { durationS, hitAt }`). Other workers are implementing these now; call only these exported functions.

## Change
- `games/gnomez-3/src/game/combat.ts`:
  - KEEP the old API working unchanged for now (`Weapon`, `WEAPONS`, `findTarget`, `createFighter`/`Fighter.swing`, `applyBite`, `stampNoise`): the game still calls it until the wiring epic.
  - `attack(views, attackerUid, targetUid, weapon: Weapon | Blow, rng)`: accept either a Weapon name (as now) or a `Blow` object; with a Blow use its damage/noiseTiles/hitChance (a Blow never auto-hits; only the 'gun' Weapon does). Same return shape.
  - `findTargets(...)`: every living agent (same filter as findTarget) within range and cone, sorted nearest first, at most `max` (max <= 0 -> empty). `findTarget` may be rewritten to call it with max 1 (same results as before).
  - `strike(views, activeCount, attacker, m, rng)`: targets = findTargets(attacker.pos.x, attacker.pos.z, attacker.yaw, m.rangeM, m.arcRad, m.maxTargets, attacker.uid). No targets: stamp noise at the attacker's tile (`Math.floor(pos / 2)`) with radius m.noiseTiles and return []. Otherwise for each target call `attack(views, attacker.uid, t.uid, { damage: m.damage, noiseTiles: m.noiseTiles, hitChance: m.hitChance }, rng)` and build a StrikeHit: `dirX/dirZ` = unit vector attacker->target in scene metres (agent pos = `views.agX[slot] * 2`, `views.agY[slot] * 2`; if closer than 1e-3 use the attacker's forward `(sin yaw, cos yaw)`), `knockMps` = hit ? m.knockMps : 0, `staggerS` = hit ? m.staggerS : 0, `sub` = the attack result's targetSub, `kind` its targetKind.
  - `createMoveFighter(rng)`: holds a picker per weapon (rebuild with `createMovePicker(w.picker, rng)` when the key `w.def.id + '|' + w.attachments.map(a => a.id).join(',')` changes), `readyAt`, and one pending StartedMove.
    - `start(w, nowS)`: null if `nowS < readyAt`. Else `pick = picker.next(nowS)`, `move = resolveMove(w, pick)`, `{ durationS, hitAt } = clipTiming(move.move.clip)`; started = `{ move, startS: nowS, hitS: nowS + durationS * hitAt, endS: nowS + durationS }`; `readyAt = nowS + Math.max(move.cooldownS, durationS * 0.8)`; it becomes the pending move (replacing any older pending one); return it.
    - `due(nowS)`: if pending and `nowS >= pending.hitS`, return it once and clear pending; else null. `pending()`; `cancel()` clears pending (readyAt unchanged).
- `games/gnomez-3/src/game/combat.test.ts`: add tests (reuse the file's existing helpers for building KernelViews): findTargets order and max; strike hits up to maxTargets in a PI cone (targets behind the attacker), direction vectors are unit and point away from the attacker, misses give knock 0, empty strike stamps noise; attack with a Blow; createMoveFighter: start returns null during cooldown, due fires exactly once at hitS, cancel drops it, picker key change resets. In fighter tests build a ResolvedWeapon by hand (do not depend on catalog numbers) and stub nothing: `clipTiming` returns whatever the clip data is, so assert relative to the returned `hitS`/`endS`.

## Contract
```ts
export interface Blow { damage: number; noiseTiles: number; hitChance: number }
export interface StrikeHit extends Target { sub: number; hit: boolean; killed: boolean; dirX: number; dirZ: number; knockMps: number; staggerS: number }
export function findTargets(views, activeCount, px, pz, yaw, rangeM, arcRad, max, excludeUid?): Target[]
export function strike(views, activeCount, attacker: { uid: number; pos: { x: number; z: number }; yaw: number }, m: ResolvedMove, rng?): StrikeHit[]
export interface StartedMove { move: ResolvedMove; startS: number; hitS: number; endS: number }
export interface MoveFighter { start(w: ResolvedWeapon, nowS: number): StartedMove | null; due(nowS: number): StartedMove | null; pending(): StartedMove | null; cancel(): void }
export function createMoveFighter(rng?: () => number): MoveFighter
```
(Exactly as the stubs declare them.)

## Done when
- `cd games/gnomez-3 && npx vitest run src/game/combat.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
`net/seats.ts`, `play/main3d.ts`, everything under `src/combat/`, every other file.
