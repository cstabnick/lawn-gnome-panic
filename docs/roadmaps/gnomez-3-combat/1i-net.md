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
Online play carries the weapon system: a guest's attack names its weapon, attachments and the move it played; the host strikes with that move, applies knockback, and answers with every target hit. Guests can also pay crafting costs from their host-side bag.

## Read first
- `games/gnomez-3/src/net/protocol.ts` lines 120-170: `Action`, `ActionResult`, `EventWire`.
- `games/gnomez-3/src/net/seats.ts`: `Rec` (has `fighter: Fighter`), `doAttack` (~line 208), the action switch (~line 399), `onBite` (~line 436), and how `count`/`add` from '../game/inventory' are used with `ctxOf(s)`.
- `games/gnomez-3/src/net/api.ts` lines 20-40: `SeatEnv`.
- `games/gnomez-3/src/game/combat.ts` bottom section: `strike(views, activeCount, attacker, m, rng?)` returns `StrikeHit[]` (`uid, kind, sub, hit, killed, dirX, dirZ, knockMps, staggerS`). Another worker is implementing its body now; use only the signature.
- `games/gnomez-3/src/combat/resolve.ts`: `resolveById(id, attachments)`, `resolveMove(w, pick)`. `games/gnomez-3/src/combat/types.ts`: `WEAPON_IDS`, `ATTACHMENT_IDS`, `WeaponId`, `AttachmentId`, `ResolvedMove`.
- `games/gnomez-3/src/net/seats.test.ts` and `games/gnomez-3/src/net/host.test.ts`: existing tests, which must keep passing (update any that send the old attack action).

## Change
- `games/gnomez-3/src/net/protocol.ts`:
  - Replace the attack action with `{ k: 'attack'; weapon: WeaponId; attachments: AttachmentId[]; move: string; step: number; rare: boolean; finisher: boolean }` (the guest sends it when its local animation reaches the hit moment).
  - Add `{ k: 'spend'; mats: number; gear: number }` (crafting cost; the host takes it from the seat's bag, all or nothing).
  - `ActionResult.attack` keeps `hit, killed, targetKind, targetSub` (first target, or all false/0) and gains `hits?: HitWire[]` with `export interface HitWire { uid: number; hit: boolean; killed: boolean; kind: number; dirX: number; dirZ: number; knockMps: number; staggerS: number }`.
  - `EventWire` bite gains `zombie?: number` (the biter's uid, so the guest can play its lunge).
- `games/gnomez-3/src/net/api.ts` `SeatEnv`: add optional `knock?(uid: number, vx: number, vz: number, staggerS: number): void;` and `onStrike?(attacker: PlayerState, move: ResolvedMove, hits: StrikeHit[]): void;` (import the types).
- `games/gnomez-3/src/net/seats.ts`:
  - `doAttack`: weapon = `a.weapon` if in WEAPON_IDS else 'fist'; attachments = `a.attachments` filtered to ATTACHMENT_IDS, unique, at most 3. `w = resolveById(weapon, attachments)`, `m = resolveMove(w, { move: String(a.move), step: a.step | 0, rare: !!a.rare, finisher: !!a.finisher })`. Rate limit per Rec: field `nextAttackS` (replaces `fighter`): if `clock / 1000 < nextAttackS` return `{ ok: true, message: 'Too soon', attack: { hit: false, killed: false, targetKind: 0, targetSub: 0, hits: [] } }`; else `nextAttackS = clock / 1000 + m.cooldownS * 0.6`. `hits = strike(views, env.kernel().activeAgents, s.state, m)`. For each hit with knockMps > 0: `env.knock?.(h.uid, h.dirX * h.knockMps, h.dirZ * h.knockMps, h.staggerS)`. Then `env.onStrike?.(s.state, m, hits)`. Audio: 'hit' if any hit landed, else 'swing'. putDown counts every killed Hatless (kind 2). Message as now from the first hit. Return the hits as HitWire[].
  - Remove the `fighter` field and the `createFighter`/`Fighter` import if nothing else uses them.
  - New `doSpend`: both amounts integers 0..20 else fail('Bad cost.'); if `count(s.inv, 'mats', ctx) < mats || count(s.inv, 'gear', ctx) < gear` fail('Not enough scrap or gear.'); else remove them (use the inventory module's remove/take function — check its exports, e.g. `take` or `add(..., -n)`) and return ok. Wire it into the action switch.
  - `onBite`: push `{ k: 'bite', infected: res.infected, zombie: zombieUid }`.
- `games/gnomez-3/src/play/main3d.ts`: ONLY the one guest call `link.act({ k: 'attack', weapon })` (~line 928), so it type-checks against the new action: `link.act({ k: 'attack', weapon: weapon === 'tool' ? 'trowel' : 'fist', attachments: [], move: '', step: 0, rare: false, finisher: false })`. Touch nothing else in main3d.ts (a later epic rewires it).
- `games/gnomez-3/src/net/codec.ts` only if actions/events are encoded field-by-field there (check; if it is plain JSON, leave it).
- Tests in `games/gnomez-3/src/net/seats.test.ts`: attack with an unknown weapon falls back to fist; rate limit returns 'Too soon'; env.knock and env.onStrike are called for a hit (stub the env as the existing tests do); spend takes the cost or fails without taking anything.

## Contract
As above, verbatim. `HitWire` is exported from protocol.ts.

## Done when
- `cd games/gnomez-3 && npx vitest run src/net` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files, nor in play/main3d.ts.

## Out of scope
The rest of `play/main3d.ts`, `game/combat.ts`, `src/combat/*`, every other file.
