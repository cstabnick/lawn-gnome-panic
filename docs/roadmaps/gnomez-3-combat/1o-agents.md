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
Agents (gnomes, goblins, the Hatless, animals) visibly react: a hit flinches or staggers them, heavy hits knock them down, a Hatless lunges when it bites, and a brief white flash shows the hit.

## Read first
- `games/gnomez-3/src/view/agents.ts`: the whole file. `Body` (object/animate/dispose), `fullBody(model)` (a @lawn/gnome model; `animate` calls `model.update`), `lodBody`, `animalBody`, `Rec`, the returned object of `createAgentsView`.
- `games/gnomez-3/src/view/animPlayer.ts`: `createAnimPlayer(rig)` -> `{ play(clip, {speed}), update(dt), playing(), progress(), stop() }`; call `update(dt)` right AFTER `model.update`. Another worker is implementing it now; use only this interface.
- `games/gnomez-3/src/combat/types.ts`: `ReactionId` = 'react-flinch' | 'react-stagger' | 'react-knockdown' | 'zombie-lunge' | 'zombie-swipe'.

## Change
- `games/gnomez-3/src/view/agents.ts`:
  - `Body` gets an optional `react?(r: ReactionId, dirX: number, dirZ: number): void`.
  - `fullBody`: create an anim player on the model; `animate` calls `player.update(dt)` after `model.update`; `react` plays the clip (speed 1) and starts a 0.12 s hit flash for the three 'react-*' reactions (not for zombie-*): traverse the model's meshes ONCE at build and collect their materials that have an `emissive` colour; on flash set emissive to white scaled by the remaining flash fraction and restore the original emissive after. IMPORTANT: agent gnome materials may be shared between agents (see `agentLooks.ts`): if they are shared, clone the materials of that body once on its first flash and dispose the clones in `dispose`. Check `makeAgentGnome`/`disposeAgentGnome` in `view/agentLooks.ts` to decide.
  - `lodBody` and `animalBody`: `react` does a cheap version: a 0.25 s tilt back away from (dirX, dirZ) (rotate the object/inner about the axis perpendicular to the dir, max 0.5 rad, eased out) — knockdown tilts 1.2 rad over 0.6 s.
  - Rec gets `pending?: { r: ReactionId; dirX: number; dirZ: number }` so a reaction requested for an agent with no body yet is dropped (do not queue).
  - The returned object gains `react(uid: number, r: ReactionId, dirX: number, dirZ: number): void` (no-op for unknown uids or no body). Also, if `r` is a react-* and `(dirX, dirZ)` is non-zero, turn the record's `yaw` to face the hit's source (`Math.atan2(-dirX, -dirZ)`) so it flinches facing the attacker.
- `games/gnomez-3/src/view/agents.test.ts`: add tests: react on a full-tier agent calls through without throwing and its arms/rig change after an update; react on an unknown uid is a no-op; LOD/animal bodies tilt and return to 0. Use the file's existing helpers to make snaps.

## Contract
```ts
// createAgentsView(...) return type gains:
react(uid: number, r: ReactionId, dirX: number, dirZ: number): void;
```

## Done when
- `cd games/gnomez-3 && npx vitest run src/view/agents.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
`view/animPlayer.ts`, `view/agentLooks.ts` (read only), `play/main3d.ts`, every other file.
