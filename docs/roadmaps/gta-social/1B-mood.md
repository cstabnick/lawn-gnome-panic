Epic: 1 Social (GTA-style lock-on, compliment / taunt, hostile townsgnomes)
Depends on: none

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, bash). Game: games/gnome-theft-auto (Vite + TypeScript + three.js). `npm install` is already done.
- Four other workers are editing other files in src/social/ and src/npcs.ts of this same game at the same moment. Touch ONLY the files listed under Change. Every other file in src/social/ is a stub that already exports its final signature: import from it freely, never edit it.
- Do not commit, do not open a PR, do not start a dev server.
- Shared contract (already written, read-only): games/gnome-theft-auto/src/social/types.ts. It defines Temper, SocialAction, Provocation, ReactionKind, SocialMemory, SocialContext, freshMemory(), the SOCIAL tuning table and SOCIAL_ANIMS / PLAYER_ANIMS. Read it first.
- Tone (lore, Turfton setting of Gnome Theft Auto): a cheeky open-town crime parody among garden gnomes. Money is acorns. A gnome shot with a water gun "cracks" apart into clay shards; never "killed", no gore, no swearing, no real-world slurs. Police are the Hat Watch; the HOA is the villain bureaucracy. Insults are about hats, beards, paint, moss, lawns, mowers, garden-centre price tags, being a plastic gnome, etc.

## Goal
Pure rules (no three.js, no DOM) for (1) a townsgnome's temper, (2) how it answers a compliment, a taunt, a provocation or a passer-by, and (3) which townsgnome the player locks onto. Fully unit-tested with injected random.

## Read first
- games/gnome-theft-auto/src/social/types.ts: all types and the SOCIAL tuning table (angerTaunt, angerProvoke, angerCompliment, angerCoolPerSecond, angerAttack, lock* and stick* values).
- games/gnome-theft-auto/src/social/mood.ts and src/social/lockOn.ts: the stubs you replace (keep every export signature exactly).
- games/gnome-theft-auto/src/anim/persona.ts lines 1-30: the Persona union ('plain' | 'swagger' | 'shuffle' | 'tiptoe' | 'sulk' | 'jaunty' | 'nervous' | 'proud' | 'sleepy' | 'pompous').

## Change
- src/social/mood.ts (all paths below under games/gnome-theft-auto/):
  - temperFor(trait, persona, r): trait 'grumpy' -> 'hothead' if persona is swagger, sulk or pompous, or r() < 0.3; else 'grumpy'. Otherwise persona nervous or tiptoe -> 'timid'. trait 'spectator' -> 'sweet' if r() < 0.6 else 'normal'. Else r() < 0.15 ? 'sweet' : r() < 0.25 ? 'timid' : 'normal' (one r() call per test is fine; be deterministic for a given r).
  - reactTo(temper, action, mem, ctx, r): first update mem: compliment -> compliments++, anger = max(0, anger - SOCIAL.angerCompliment); taunt -> taunts++, anger = min(1, anger + SOCIAL.angerTaunt * mul) where mul = hothead 1.6, grumpy 1.25, sweet 0.6, timid 1, normal 1. Then decide:
    - compliment: ctx.armed -> 'suspicious' (timid -> 'scared'). compliments > 4 -> 'suspicious'. grumpy/hothead: r() < 0.5 ? 'shrug' : 'thanks'. sweet: 'flattered'. else r() < 0.35 ? 'flattered' : 'thanks'.
    - taunt: timid -> anger >= 0.5 ? 'scared' : 'shrug'. ctx.armed -> 'scared' unless hothead (hothead armed: anger >= angerAttack ? 'attack' : 'insult-back'). anger >= SOCIAL.angerAttack -> 'attack'. hothead with anger >= 0.6 and r() < 0.5 -> 'attack'. sweet with taunts <= 1 -> 'shrug'. else 'insult-back'.
  - provoke(temper, kind, mem, ctx, r): anger += SOCIAL.angerProvoke * same mul (cap 1). 'aimed-at' -> hothead and anger >= 0.6 and r() < 0.25 ? 'attack' : 'scared'. 'shot-near' -> hothead and r() < 0.2 ? 'attack' : 'scared' (timid always 'scared'). 'bump' -> anger >= angerAttack and temper is not timid/sweet ? 'attack' : temper timid ? null : r() < 0.6 ? 'insult-back' : null.
  - remarkFor(temper, mem, ctx, r): mem.taunts > 0 or anger > 0.3 or ctx.heat >= 2 -> 'wary'; ctx.armed -> timid ? null : 'wary'; sweet -> 'greet'; grumpy/hothead -> r() < 0.5 ? 'wary' : null; else r() < 0.6 ? 'greet' : null.
  - cool(mem, dt): anger = max(0, anger - SOCIAL.angerCoolPerSecond * dt).
- src/social/lockOn.ts: pickLockTarget(cands, view, current). For each candidate: d = distance from (view.x, view.z); angle = absolute angle between (dirX, dirZ) and the direction to it (use Math.atan2 of cross and dot). range = aiming ? SOCIAL.lockRangeAim : SOCIAL.lockRangeNear; cone = aiming ? SOCIAL.lockConeAim : SOCIAL.lockConeNear. If current is among cands and d <= range * SOCIAL.stickRange and angle <= cone * SOCIAL.stickCone, return current. Else among those with d <= range, angle <= cone and d > 0.2: aiming -> smallest angle wins (ties: nearer); not aiming -> nearest wins. None -> null.
- src/social/mood.test.ts and src/social/lockOn.test.ts (new, vitest): cover every branch above with a fixed r (e.g. () => 0 and () => 0.99); anger caps at 1 and never goes below 0; a hothead taunted three times attacks; a sweet gnome complimented says 'flattered'; any compliment while armed is 'suspicious'; lock-on: aiming picks the smallest angle, near mode the nearest, a candidate behind the player is never picked, sticky keep works, empty list -> null.

## Contract
Keep these signatures exactly (other workers already call them):
```ts
export function temperFor(trait: string, persona: Persona, r: Rand = Math.random): Temper
export function reactTo(temper: Temper, action: SocialAction, mem: SocialMemory, ctx: SocialContext, r: Rand = Math.random): ReactionKind
export function provoke(temper: Temper, kind: Provocation, mem: SocialMemory, ctx: SocialContext, r: Rand = Math.random): ReactionKind | null
export function remarkFor(temper: Temper, mem: SocialMemory, ctx: SocialContext, r: Rand = Math.random): 'greet' | 'wary' | null
export function cool(mem: SocialMemory, dt: number): void
export interface LockCandidate { id: number; x: number; z: number }
export interface LockView { x: number; z: number; dirX: number; dirZ: number; aiming: boolean }
export function pickLockTarget(cands: readonly LockCandidate[], view: LockView, current: number | null): number | null
```
Import SOCIAL from './types'. mood.ts must not import three or anything that touches the DOM.

## Done when
- From the repo root: `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in your files.
- `cd games/gnome-theft-auto && npx vitest run src/social/mood.test.ts src/social/lockOn.test.ts` passes.

## Out of scope
types.ts (read only), lines.ts, socialHud.ts, runtime.ts, npcs.ts, everything outside src/social/.
