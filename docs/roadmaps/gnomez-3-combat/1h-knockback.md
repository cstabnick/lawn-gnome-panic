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
Knockback and stagger in the simulation: hit agents near the player slide back and stop for a moment; the player can be shoved too.

## Read first
- `games/gnomez-3/src/near/near.ts`: `interface Near` (~line 40), `createNearTier` (~line 263): `scan` creates Near records, `substep` steers/moves them (`nr.pause` already freezes steering and blocks bites), `blocked(x, z, env)` tests walls, the return object at the end.
- `games/gnomez-3/src/near/near.test.ts`: how tests build views and players.
- `games/gnomez-3/src/game/types.ts` lines 60-85: `PlayerState`, `newPlayer`.
- `games/gnomez-3/src/game/move.ts`: `stepMove`, step "9. Integrate" at the end.

## Change
- `games/gnomez-3/src/near/near.ts`:
  - `Near` gets `kx: number; kz: number` (knock velocity, m/s), 0 when created in `scan`.
  - New method on the object `createNearTier()` returns (add it to the return type too): `knock(uid: number, vx: number, vz: number, staggerS: number): boolean`. If `uid` is promoted: `nr.kx += vx; nr.kz += vz`, clamp the knock speed to 12 m/s, `nr.pause = Math.max(nr.pause, staggerS)`, return true. Else false (the caller may then nudge the kernel agent itself; not your concern).
  - In `substep`, after the agent's own movement (`nr.x += nr.vx * STEP` ...) and before the repel check: if `|k| > 0`: `const nx = nr.x + nr.kx * STEP, nz = nr.z + nr.kz * STEP`; if `env && blocked(nx, nz, env)` set kx = kz = 0, else move there. Then decay `k *= Math.exp(-KNOCK_DECAY * STEP)` with `const KNOCK_DECAY = 7`; below 0.05 m/s set to 0. Also, while knocked (|k| > 0.5), skip setting `nr.yaw` from velocity so the agent keeps facing the attacker.
- `games/gnomez-3/src/game/types.ts`: `PlayerState` gets OPTIONAL fields `knockX?: number; knockZ?: number` (m/s, a shove that decays; stepMove owns them). Do not change `newPlayer`'s signature (you may init them to 0).
- `games/gnomez-3/src/game/move.ts`:
  - `export function knockPlayer(p: PlayerState, vx: number, vz: number): void` adds to knockX/knockZ, clamped to 10 m/s.
  - In `stepMove` step 9, after `p.pos.x/z += p.vel * dt` and before `p.pos.y` is set: add `knockX * dt`, `knockZ * dt` to pos, then decay by `Math.exp(-8 * dt)`, zero below 0.05.
- Tests: in `games/gnomez-3/src/near/near.test.ts` add: a promoted zombie knocked with (6, 0, 0.5) moves +x further than an unknocked one over 0.3 s, stops steering for 0.5 s (no bite inside its pause), and its knock decays to 0; knock on an unknown uid returns false; a knock into a blocking box (env.boxes) does not pass through it. In `games/gnomez-3/src/game/move.test.ts` add: knockPlayer moves the player and decays; no knock = old behaviour.

## Contract
```ts
// near.ts, on the createNearTier() result:
knock(uid: number, vx: number, vz: number, staggerS: number): boolean;
// move.ts
export function knockPlayer(p: PlayerState, vx: number, vz: number): void;
// types.ts PlayerState
knockX?: number; knockZ?: number;
```

## Done when
- `cd games/gnomez-3 && npx vitest run src/near/near.test.ts src/game/move.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
`game/combat.ts`, `net/*`, `play/main3d.ts`, every other file.
