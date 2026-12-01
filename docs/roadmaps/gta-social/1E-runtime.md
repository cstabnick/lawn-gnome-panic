Epic: 1 Social (GTA-style lock-on, compliment / taunt, hostile townsgnomes)
Depends on: none

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, bash). Game: games/gnome-theft-auto (Vite + TypeScript + three.js). `npm install` is already done.
- Four other workers are editing other files in src/social/ and src/npcs.ts of this same game at the same moment. Touch ONLY the files listed under Change. Every other file in src/social/ is a stub that already exports its final signature: import from it freely, never edit it.
- Do not commit, do not open a PR, do not start a dev server.
- Shared contract (already written, read-only): games/gnome-theft-auto/src/social/types.ts. It defines Temper, SocialAction, Provocation, ReactionKind, SocialMemory, SocialContext, freshMemory(), the SOCIAL tuning table and SOCIAL_ANIMS / PLAYER_ANIMS. Read it first.
- Tone (lore, Turfton setting of Gnome Theft Auto): a cheeky open-town crime parody among garden gnomes. Money is acorns. A gnome shot with a water gun "cracks" apart into clay shards; never "killed", no gore, no swearing, no real-world slurs. Police are the Hat Watch; the HOA is the villain bureaucracy. Insults are about hats, beards, paint, moss, lawns, mowers, garden-centre price tags, being a plastic gnome, etc.

## Goal
games/gnome-theft-auto/src/social/runtime.ts: the per-frame glue that makes the feature play. It locks onto a townsgnome, sends the player's compliment or taunt, shows speech bubbles for both sides, makes townsgnomes answer (and sometimes fight), and also makes townsgnomes respond on their own: when bumped into, when a gun goes off near them, when a gun is pointed at them, and with passing remarks. The app wiring (a few lines in app.ts) is done by the planner afterwards; you only fill runtime.ts.

## Read first
- games/gnome-theft-auto/src/social/runtime.ts: the stub (SocialDeps, SocialFrame, Social, createSocial). Keep the exported types and signature exactly.
- games/gnome-theft-auto/src/social/types.ts: SOCIAL, SOCIAL_ANIMS, PLAYER_ANIMS, the types.
- Signatures you call (other workers are filling these in now; the signatures are fixed):
  - './mood': `temperFor` (not needed), `reactTo(temper, action, mem, ctx, r?) => ReactionKind`, `provoke(temper, kind: Provocation, mem, ctx, r?) => ReactionKind | null`, `remarkFor(temper, mem, ctx, r?) => 'greet' | 'wary' | null`, `cool(mem, dt)`.
  - './lockOn': `pickLockTarget(cands: {id,x,z}[], view: {x,z,dirX,dirZ,aiming}, current: number | null) => number | null`.
  - './lines': `sayLine(key: LineKey) => string`; LineKey = SocialAction | ReactionKind | 'bump' | 'give-up' | 'swing' | 'aimed-at'.
  - './socialHud': `createSocialHud(ui) => { show(m: {x,y,name,hostile,onScreen} | null); take(): SocialAction | null; hide() }`.
  - Npcs (games/gnome-theft-auto/src/types.ts ~line 616): `list: Npc[]` (Npc has id, name, x, z, yaw, state: 'walk'|'idle'|'flee'|'ragdoll'|'hostile', quest?, calm?), and the optional `temperOf?(n)`, `memoryOf?(n)`, `react?(n, kind, px, pz)`, `onSwing?`, `setPlayerOnFoot?(onFoot)`. Call them with `?.`.
  - Player (types.ts ~line 446): x, y, z, yaw (facing: forward is (sin yaw, cos yaw)), health, hurt(amount).
- games/gnome-theft-auto/src/ambientGnomes.ts lines 354-400: `makeBubbleSprite(name, text): THREE.Sprite` (caller sets scale about 3.4 x 1.18, position, visibility; the texture is painted lazily).
- games/gnome-theft-auto/src/terrain.ts: `heightAt(x, z): number` (ground height).

## Change
Only games/gnome-theft-auto/src/social/runtime.ts (plus a new src/social/runtime.test.ts if feasible, see Done when). createSocial(deps):
1. const hud = createSocialHud(deps.ui). Bubbles: at most one per speaker (Map<'player' | npc id, { sprite, t, npc | null }>). say(speaker, name, text): remove the speaker's old bubble, `makeBubbleSprite(name, text)`, scale.set(3.4, 1.18, 1), add to deps.scene; every frame position it at (x, heightAt(x, z) + 2.2, z) of its npc (or the player at player.y + 2.2), remove after SOCIAL.bubbleSeconds (scene.remove, dispose (sprite.material as THREE.SpriteMaterial).map?.dispose() and the material). The player's bubble name is "You". Also remove an npc's bubble when it is 'ragdoll'.
2. deps.npcs.onSwing = (n) => { deps.player.hurt(SOCIAL.punchDamage); 30% chance say(n, sayLine('swing')); }.
3. update(f):
   - Cool every npc's memory: for n of npcs.list, cool(npcs.memoryOf?.(n), f.dt) when defined.
   - npcs.setPlayerOnFoot?.(!f.inVehicle).
   - Fight ends: keep a Set of ids that were 'hostile' last frame; an id no longer hostile whose npc is 'idle' or 'walk' and within 25 m of the player -> say(n, sayLine('give-up')) once.
   - If !f.canTalk or f.inVehicle: hud.hide(), target = null, step bubbles, return.
   - Lock-on: candidates = npcs.list with state 'walk' | 'idle' | 'hostile' -> {id, x, z}. aiming = f.aimT > 0.5. dir = aiming ? (f.aimDirX, f.aimDirZ) : (Math.sin(player.yaw), Math.cos(player.yaw)). id = pickLockTarget(cands, {x: player.x, z: player.z, dirX, dirZ, aiming}, target?.id ?? null). target = that npc or null.
   - Marker: project new THREE.Vector3(t.x, heightAt(t.x, t.z) + 1.55, t.z).project(deps.camera); onScreen = v.z < 1 && |v.x| <= 1 && |v.y| <= 1; x = (v.x + 1) / 2 * innerWidth; y = (1 - v.y) / 2 * innerHeight. hud.show({ x, y, name: t.name, hostile: t.state === 'hostile', onScreen }) or hud.show(null).
   - ctx: SocialContext = { armed: f.armed, heat: f.heat }.
   - Talking: action = hud.take(). If action and target and the talk cooldown (SOCIAL.talkCooldown) has passed: say('player', 'You', sayLine(action)); deps.playEmote(random PLAYER_ANIMS[action]); remember { npc: target, action, wasHostile: target.state === 'hostile', delay: 0.6 }. When the delay runs out (and the npc is not 'ragdoll'/'flee'): temper = npcs.temperOf?.(n) ?? 'normal', mem = npcs.memoryOf?.(n) ?? freshMemory(); kind = reactTo(temper, action, mem, ctx); npcs.react?.(n, kind, player.x, player.z); say(n, n.name, sayLine(kind)). Achievements: compliment answered 'thanks' or 'flattered' -> deps.increment('gta-smooth-talker'); taunt answered 'attack' -> deps.unlock('gta-fighting-words'); wasHostile and compliment answered anything but 'attack' or 'scared' -> deps.unlock('gta-peacemaker') and deps.toast(`${n.name} calms down.`, 2500).
   - Aimed at: when aiming && f.armed && target and target.id differs from the last aimed-at id: lastAimedId = target.id; r = provoke(temper, 'aimed-at', mem, ctx); if r: npcs.react?.(target, r, ...); say(target, target.name, sayLine(r === 'scared' ? 'aimed-at' : r)).
   - Bump: player speed = distance moved since last frame / f.dt (keep last player x/z). If speed > SOCIAL.bumpSpeed, for each npc in 'walk'/'idle' within SOCIAL.bumpReach of the player whose per-id bump cooldown (SOCIAL.bumpCooldown, Map<id, time>) has passed: r = provoke(temper, 'bump', ...); if r: react and say(n, n.name, sayLine(r === 'attack' ? 'attack' : 'bump')).
   - Shots: if f.shot, for each npc not 'ragdoll'/'flee' within SOCIAL.shotRange: r = provoke(temper, 'shot-near', ...); if r: react; say only for the first one that reacts (sayLine(r === 'scared' ? 'scared' : r)). Shots happen often, so limit this to once per 0.5 s.
   - Remarks: a timer; every 0.5 s, if SOCIAL.remarkCooldown has passed since the last remark, take the nearest npc in 'walk'/'idle' within SOCIAL.remarkRange that is not the target and has not remarked yet (Set of ids), and with Math.random() < SOCIAL.remarkChance: r = remarkFor(temper, mem, ctx); if r: npcs.react?.(n, r, ...); say(n, n.name, sayLine(r)); mark it and reset the cooldown.
   - Step bubbles.
4. The returned object exposes `get target()`.

## Contract
```ts
export interface SocialDeps { scene: THREE.Scene; camera: THREE.Camera; ui: HTMLElement; npcs: Npcs; player: Player; playEmote(id: string): void; toast(text: string, ms?: number): void; unlock(id: string): void; increment(id: string, by?: number): void }
export interface SocialFrame { dt: number; canTalk: boolean; aimT: number; aimDirX: number; aimDirZ: number; armed: boolean; shot: boolean; heat: number; inVehicle: boolean }
export interface Social { update(f: SocialFrame): void; readonly target: Npc | null }
export function createSocial(deps: SocialDeps): Social
```
Achievement ids (the planner adds them to the catalog): 'gta-smooth-talker' (counter), 'gta-fighting-words', 'gta-peacemaker'.

## Done when
- From the repo root: `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in runtime.ts.
- A vitest src/social/runtime.test.ts with a fake Npcs (plain object: list of two npcs, react/temperOf/memoryOf spies), a fake Player, a THREE.Scene and PerspectiveCamera, and `document.body` as ui if the vitest environment has a DOM (check games/gnome-theft-auto/vitest.config.ts; if there is no DOM, stub createSocialHud with vi.mock('./socialHud', ...)): with the player facing an npc 2 m ahead, update() locks it (social.target is that npc); a queued 'taunt' (make the mocked hud's take() return 'taunt' once) leads to npcs.react being called within 1 s of updates; canTalk false clears the target. Run with `cd games/gnome-theft-auto && npx vitest run src/social/runtime.test.ts`. Note: mood.ts / lines.ts may still be stubs while you work (reactTo returns 'shrug'): test that react is called, not which kind.

## Out of scope
app.ts, npcs.ts, types.ts, every other file in src/social/, packages/achievements.
