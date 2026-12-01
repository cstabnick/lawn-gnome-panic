Epic: 1 Social (GTA-style lock-on, compliment / taunt, hostile townsgnomes)
Depends on: none

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, bash). Game: games/gnome-theft-auto (Vite + TypeScript + three.js). `npm install` is already done.
- Four other workers are editing other files in src/social/ and src/npcs.ts of this same game at the same moment. Touch ONLY the files listed under Change. Every other file in src/social/ is a stub that already exports its final signature: import from it freely, never edit it.
- Do not commit, do not open a PR, do not start a dev server.
- Shared contract (already written, read-only): games/gnome-theft-auto/src/social/types.ts. It defines Temper, SocialAction, Provocation, ReactionKind, SocialMemory, SocialContext, freshMemory(), the SOCIAL tuning table and SOCIAL_ANIMS / PLAYER_ANIMS. Read it first.
- Tone (lore, Turfton setting of Gnome Theft Auto): a cheeky open-town crime parody among garden gnomes. Money is acorns. A gnome shot with a water gun "cracks" apart into clay shards; never "killed", no gore, no swearing, no real-world slurs. Police are the Hat Watch; the HOA is the villain bureaucracy. Insults are about hats, beards, paint, moss, lawns, mowers, garden-centre price tags, being a plastic gnome, etc.

## Goal
Townsgnomes (games/gnome-theft-auto/src/npcs.ts) carry a temper and a memory of the player, act out social reactions (face the player, play a clip, flee, or turn hostile), and a hostile townsgnome runs at the player and throws punches until it gives up.

## Read first
- games/gnome-theft-auto/src/social/types.ts: Temper, ReactionKind, SocialMemory, freshMemory, SOCIAL (hostileSeconds, chaseSpeedMul, giveUpDistance, swingReach, swingEvery), SOCIAL_ANIMS.
- games/gnome-theft-auto/src/types.ts lines 595-670: NpcState now includes 'hostile'; the Npcs interface ends with the new optional members temperOf, memoryOf, react, onSwing, setPlayerOnFoot (already added; read their doc comments, they are the spec).
- games/gnome-theft-auto/src/npcs.ts: the whole file (755 lines). Key places: interface Aux and freshAux (top), startFlee, knockNpc, tickRagdoll (get-up branch), tick() (the state machine: flee / walk / idle branches and the animate block at the end), the npcs object (update, crack, reactToHorn as a pattern for a reaction).
- games/gnome-theft-auto/src/social/mood.ts: `temperFor(trait: string, persona: Persona, r?)` (a stub now; another worker fills it in, signature fixed).

## Change
Only games/gnome-theft-auto/src/npcs.ts:
1. Aux gets: `temper: Temper; mem: SocialMemory; hostileT: number; swingT: number; hitT: number`. freshAux sets temper = temperFor(trait, persona) (compute persona first, it already is), mem = freshMemory(), the three timers 0. crack() re-rolls temper and resets mem and timers for the recycled gnome.
2. Module state in createNpcs: `let playerX = 0, playerZ = 0, playerOnFoot = true;` update() stores its playerX/playerZ args there at the start.
3. Add to the npcs object (types already declared on Npcs):
   - temperOf(n) => getAux(n).temper; memoryOf(n) => getAux(n).mem; onSwing: null; setPlayerOnFoot(on) => playerOnFoot = on.
   - react(n, kind, px, pz): return if n.state === 'ragdoll'. If (n.quest || n.calm) and kind is 'attack' or 'scared', use 'shrug'. If kind === 'scared': startFlee(n, a, px, pz); a.hostileT = 0; return. Face the player: n.yaw = yawToward(n.x, n.z, px, pz). Play `rnd(SOCIAL_ANIMS[kind])` with a.anim.play(id, { loop: false }) (cancel the current one first with a.anim.cancel(n.model)). If kind === 'attack': n.state = 'hostile'; a.hostileT = SOCIAL.hostileSeconds; a.swingT = 0.6; a.hitT = 0. Otherwise: if n.state === 'hostile' the fight is over (a.hostileT = 0); n.state = 'idle'; a.idle = Math.max(a.idle, 2.5).
4. In tick(), a new branch `else if (n.state === 'hostile')` before the idle else:
   - a.hostileT -= dt. d = distance to (playerX, playerZ). If a.hostileT <= 0 or d > SOCIAL.giveUpDistance or !playerOnFoot: endHostile(n, a): n.state = 'idle'; a.idle = 2.5; a.hostileT = 0; a.mem.anger = Math.min(a.mem.anger, 0.4); a.anim.play(angerFor(), { loop: false }).
   - else if d > SOCIAL.swingReach * 0.9: moving toward the player with moveAlong(n, world, dt, Math.atan2(playerX - n.x, playerZ - n.z), PEDESTRIANS.fleeSpeed * SOCIAL.chaseSpeedMul); set moving/speed like the flee branch.
   - else: face the player (n.yaw = yawToward(...)), a.swingT -= dt; when a.swingT <= 0: a.swingT = SOCIAL.swingEvery; a.anim.play('punch', { loop: false }); a.hitT = 0.25. When a.hitT > 0, count it down; when it crosses 0 and d <= SOCIAL.swingReach * 1.3, call npcs.onSwing?.(n).
   - Do NOT run the "scaringVehicle -> startFlee" check for hostile gnomes (they are fearless while hostile); startFlee itself must set a.hostileT = 0 (a flee always ends the fight).
5. tickRagdoll get-up: if a.hostileT > 0 and !n.calm, go back to n.state = 'hostile' (play 'get-up' first, as the idle branch does) instead of the idle/flee choice.
6. Every place that keeps or skips gnomes by state must treat 'hostile' like 'flee' (never recycled, never trimmed, never moved by the crowd cap or the keep-out purge): the recycle check in tick(), the trim filter in update(), the purge loop. reactToHorn and cheerAt skip hostile gnomes.
7. Imports to add: `import { SOCIAL, SOCIAL_ANIMS, freshMemory, type ReactionKind, type SocialMemory, type Temper } from './social/types';` and `import { temperFor } from './social/mood';`. 'punch' is a valid animation id (src/anim/reactsB.ts).
8. Optional but welcome: while hostile and moving, the animate block may play the 'mood-angry' overlay; skip it if it complicates the animator.

## Contract
Npcs members (already in types.ts, do not edit types.ts):
```ts
temperOf?(n: Npc): Temper;
memoryOf?(n: Npc): SocialMemory;
react?(n: Npc, kind: ReactionKind, px: number, pz: number): void;
onSwing?: ((n: Npc) => void) | null;
setPlayerOnFoot?(onFoot: boolean): void;
```
createNpcs keeps its signature. All existing behaviour (flee, ragdoll, horn, cheer, keep-out, crowd cap) stays as is.

## Done when
- From the repo root: `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in npcs.ts.
- `cd games/gnome-theft-auto && npx vitest run src/crowds.test.ts src/outskirts/sights.test.ts src/anim` passes.
- New test games/gnome-theft-auto/src/npcs.social.test.ts (vitest; copy how src/crowds.test.ts builds a scene/world/fx and calls createNpcs): spawnNamed-free check with a normal pedestrian: after react(n, 'attack', px, pz) its state is 'hostile'; after update() calls with the player far beyond SOCIAL.giveUpDistance it returns to 'idle'; with the player within reach, onSwing fires within ~2 s of updates; react(n, 'thanks', ...) on a hostile gnome ends the fight; a quest gnome (spawnNamed) given 'attack' does not turn hostile. If building npcs in a test proves impossible, say so in your report instead.

## Out of scope
types.ts, everything under src/social/, app.ts, police.ts, anim files.
