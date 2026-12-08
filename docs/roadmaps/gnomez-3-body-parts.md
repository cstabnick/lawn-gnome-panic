# GnomeZ 3: body-part health

Goal: every agent in GnomeZ 3 (the Hatless, gnomes, goblins, animals and the player) has health per body part,
always on. Main parts (head, torso, left/right arm, left/right leg) take blows: arms, legs and torso bleed more, the
head takes bonus damage. Special parts (hands, eyes, mouth, ears) are caught by blows to their parent part, take
damage +- bounded noise, can be out for a while or lost for good, and punish the owner: no talking when deaf or when
the mouth is hurt (a pulled tooth numbs it for a while), weaker blows with hurt arms/hands, slower with hurt legs,
darker sight with hurt eyes. The kernel simulates it for every agent; the player shares the same planes.

Contract: `games/gnomez-3/src/game/bodyParts.ts` (part ids, plane layout, tuning `BODY`). Kernel: `assembly/body.ts`.
TS twin: `src/game/body.ts`. Memory: 16 u8 planes of 262144 at `AG_BODY = 0x5B00000` (end 0x5F00000).
Streaming: the agent record byte 51 (written 255 and never read before) now carries `255 ^ lostMask`, so lost
parts survive a trip out of the window; wounds and bleeding heal off-window.

| Epic | Done when | Issues |
|---|---|---|
| 0 Foundation (planner) | contract, stubs, plane, `KernelViews.body`, `YouWire.body?`, achievement hook stubs; tsc + check:wasm pass | - |
| 1 Body parts | build, all gnomez-3 tests, `npm run build:wasm`, smoke, sim lab in range | 9 (A-I), all parallel |

Online: guests' agents live on the host, so blows and bites on them go through the same code (`src/net/seats.ts`
calls `strike` / `applyBite`); the guest gets its own body planes in `YouWire.body` for its HUD, talk gate and speed.
Mobile: the body HUD is a tap target (44 px), no keys needed.

## Shared rules (pasted into A and C)

~~~~text
Planes per agent slot s (values u8): 0 HEAD, 1 TORSO, 2 ARM_L, 3 ARM_R, 4 LEG_L, 5 LEG_R (main: 0..100),
6 HAND_L, 7 HAND_R, 8 EYE_L, 9 EYE_R, 10 MOUTH, 11 EAR_L, 12 EAR_R (special: 0..100, or 255 = LOST for good),
13 BLEED (0..255), 14 AILMENT (bit 1 = toothache), 15 reserved (0).
"rand" = one draw in [0,1): kernel randF() from ./rng, TS the rng argument. Draw order below is part of the contract.
Rounding: kernel <i32>Mathf.round(x), TS Math.round(x).

INIT: planes 0..12 = 100; 13, 14, 15 = 0.

HIT(dmg, part):
 1. if dmg <= 0: return 0 (no draws, nothing changes; TS: { hpDamage: 0, part: -1, bleedAdded: 0, specials: [] }).
 2. if part == PART_RANDOM (-1): r = floor(rand * 100) (kernel: randInt(100)); walk BODY.hitWeights
    [10, 34, 14, 14, 14, 14] cumulatively; part = first index with r < running sum.
 3. main plane[part] = max(0, plane[part] - dmg).
 4. add = round(dmg * bleedMul[part]) with bleedMul [0.15, 0.45, 0.4, 0.4, 0.4, 0.4]; BLEED = min(255, BLEED + add).
 5. specials: part HEAD -> for p in [EYE_L, EYE_R, MOUTH, EAR_L, EAR_R] in that order: if rand < 0.35: SPECIAL(p, dmg, true).
    part ARM_L -> if rand < 0.6: SPECIAL(HAND_L, dmg, true). part ARM_R -> same with HAND_R. Others: none.
 6. return max(1, round(dmg * hpMul[part])) with hpMul [1.6, 1.0, 0.7, 0.7, 0.7, 0.7]  (the hp damage).

SPECIAL(p, base, canLose):
 v = plane[p]; if v == 255: return (no draw).
 bound = min(12, base * 0.5); noise = (rand * 2 - 1) * bound;
 d = max(0, round(base * 0.8 + noise)); nv = max(0, v - d);
 plane[p] = (nv == 0 && canLose && d >= 20) ? 255 : nv.        (TS: record { part: p, damage: d, lost })

BLAST(strength): s = clamp(round(strength), 0, 100); if s == 0 return 0.
 SPECIAL(EAR_L, s * 1.25, false); SPECIAL(EAR_R, s * 1.25, false); SPECIAL(EYE_L, s * 0.3, false); SPECIAL(EYE_R, s * 0.3, false);
 d = round(s * 0.4); return d > 0 ? HIT(d, PART_RANDOM) : 0.
 (TS result: specials = the blast's specials then the hit's; part = the hit's part or -1; hpDamage = the hit's.)

BANDAGE: BLEED = 0.
MEDS: BLEED = max(0, BLEED - 128); each main part = min(100, v + 20).
DENTIST: had = AILMENT & 1; AILMENT &= ~1; if MOUTH != 255: MOUTH = 5; return had != 0.
LOST MASK: bit (p - 6) set for each p in 6..12 whose value is 255. RESTORE(mask): INIT, then those parts = 255.

PENALTIES (a lost special counts as 0):
 hear  = max(EAR_L, EAR_R) >= 30
 speak = MOUTH != 255 && MOUTH >= 40 && hear
 sight = max(0.15, (max(EYE_L, EYE_R) * 0.75 + min(EYE_L, EYE_R) * 0.25) / 100)
 move  = m = 0.35 + 0.65 * (LEG_L + LEG_R) / 200; if min(LEG_L, LEG_R) == 0: m *= 0.6; max(0.25, m)
 strike: side(arm, hand) = arm / 100 * (hand == 255 ? 0.3 : 0.5 + 0.5 * hand / 100);
         sL = side(ARM_L, HAND_L), sR = side(ARM_R, HAND_R); max(0.25, max(sL, sR) * 0.85 + min(sL, sR) * 0.15)

KERNEL TICK only (assembly/body.ts bodyTick(i, tick, human, hunger); returns hp lost):
 if ((tick + i) & 7) == 0 and BLEED > 0: loss = BLEED >> 3; BLEED = max(0, BLEED - (1 + (BLEED >> 3))).  (tuned at the end of the epic; was ceil(BLEED/32) with slower clotting, which halved the kernel's human population)
 if ((tick + i) % 8) == 0:   (tuned at the end: the kernel runs at 1 Hz, so 32 made a chipped part take ~50 min to settle)
   each main part < 100: +1. Each special not 255 and < 100: +1, except MOUTH while toothache.
   if human: if no toothache: rand < 0.0025 * (hunger < 30 ? 3 : 1) -> set toothache.
             if toothache and MOUTH != 255 and MOUTH > 30: MOUTH -= 1.
 return loss (0 if nothing bled).
~~~~

## Epic 1 issues

Common environment for every issue (pasted into each):

~~~~text
Repo root: C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\starfish. Game: games/gnomez-3. Git Bash: if node is not
found, export PATH="/c/Program Files/nodejs:$PATH". Dependencies are installed.
Other workers are editing other files of games/gnomez-3 at the same time: change only the files your issue lists.
Never run `npm run build:wasm`, `npm run build` or `vite build` (they write shared outputs), never start a dev server,
never commit. Type-check: `cd games/gnomez-3 && npx tsc --noEmit -p .` (errors in files you do not own may appear
while others work; yours must have none). Tests: `cd games/gnomez-3 && npx vitest run <file>`.
Contract file (read it, do not edit it): games/gnomez-3/src/game/bodyParts.ts. The shared rules are in
docs/roadmaps/gnomez-3-body-parts.md under "Shared rules".
~~~~

### A. Kernel body rules

~~~~text
Epic: 1 Body parts. Depends on: none.
Goal: assembly/body.ts does what its doc comments and the Shared rules say (it is stubs now).
Read first: games/gnomez-3/assembly/body.ts (stubs, constants), assembly/rng.ts (randF, randInt), assembly/citronella.ts
(how a hook module reads planes with load/store), docs/roadmaps/gnomez-3-body-parts.md "Shared rules",
src/sim/kernelTestUtil.ts (how tests instantiate the kernel).
Change:
- games/gnomez-3/assembly/body.ts: fill every function. Keep every exported name, signature and every const name/value
  (src/game/body.test.ts compares them with bodyParts.ts). AssemblyScript: i32/f32 math, <i32>Mathf.round(x), no
  allocation, no arrays (use if/else or a small switch for hitWeights/hpMul/bleedMul). bodyHit with PART_RANDOM
  uses randInt(100). Write one private function special(i, p, base: f32, canLose: bool): void.
- games/gnomez-3/src/sim/body.kernel.test.ts (new): instantiate the kernel (kernelTestUtil.instantiate), and through
  its exports (bodyInit, bodyHit, bodyBlast, bodyMeds, bodyBandage, bodyDentist, bodyBleed, hasToothache, canHear,
  canSpeak, sightMul, moveMul, strikeMul, bodyLostMask, bodyRestore, getBodyPtr; add them to a local interface)
  check on slot 5: init gives 100s; bodyHit(5, 40, 0) returns 64 and HEAD = 60; bodyHit(5, 40, 1) adds bleed 18;
  bodyRestore(5, 0b0000100) makes EYE_L 255 and bodyLostMask returns 4; legs at 0 give moveMul 0.25 (floor);
  bodyBandage zeroes bleed. Read planes via new Uint8Array(memory.buffer, getBodyPtr(), 16 * 262144).
  This test can only pass after the planner rebuilds the wasm (src/wasm/simBytes.ts) at the end of the epic; write it so
  it would pass then. Do not run build:wasm yourself.
Done when:
- cd games/gnomez-3 && npm run check:wasm prints "check:wasm ok".
Out of scope: assembly/sim.ts (another worker wires the kernel), everything under src/ except the new test file.
~~~~

### B. Kernel wiring

~~~~text
Epic: 1 Body parts. Depends on: none (body.ts functions exist as stubs with final signatures; they return neutral values).
Goal: every agent-on-agent blow in the kernel goes through bodyHit, bleeding/healing ticks for humans and animals,
penalties slow, weaken, blind and silence wounded agents, and lost parts survive streaming.
Read first: games/gnomez-3/assembly/body.ts (the API: bodyInit, bodyHit(i, dmg, part): i32 hp damage, bodyBlast,
bodyTick(i, tick, human, hunger): i32 hp lost, bodyMeds, bodyBandage, bodyDentist, bodyBleed, hasToothache, canHear,
canSpeak, sightMul, moveMul, strikeMul, bodyLostMask, bodyRestore; PART_RANDOM = -1), games/gnomez-3/assembly/sim.ts.
Change (games/gnomez-3/assembly/sim.ts only; import what you use from './body' next to the other hook imports, the
re-export line `export { getBodyPtr, ... } from './body'` already exists, keep it):
1. spawnAgent: call bodyInit(slot) after the stores. grep allocAgentSlot( and make sure every other path that creates
   an agent also calls bodyInit (or bodyRestore on import, step 3).
2. Damage: every place where one agent lowers another's AG_HP by a blow (grep "AG_HP + <usize>" minus; sites near the
   human-vs-Hatless fight `const dmg = 24 + ((gear * 3) >> 2)`, caravan raid, human-vs-human fight, animal/hunt sites,
   Hatless bite on prey in stepZombie, the watchtower volley `45 + indTower * 10`, the -10/-10 brawl) uses
   `const hpDmg = bodyHit(victim, dmg, PART_RANDOM)` and subtracts hpDmg instead of dmg. Where the attacker is a human
   or a Hatless, first scale its dmg: `dmg = <i32>(<f32>dmg * strikeMul(attacker))`. Towers: no strikeMul.
   Hunger/thirst/infection hp changes stay as they are.
3. Streaming: in the agent export (`store<u8>(r + 51, 255)`) write `<u8>(255 ^ bodyLostMask(<i32>u))` instead (use the
   slot variable there). In the agent import, after the agent's planes are stored, call
   `bodyRestore(slot, (255 ^ <i32>load<u8>(r + 51)) & 127)`. Update the record layout comment above AGENT_REC_BYTES:
   "51 u8 255 ^ lost-parts mask (255 = nothing lost)". Do not change AGENT_REC_BYTES.
4. stepHuman: right after the hunger/thirst block: `hp -= bodyTick(i, tick, true, hunger);`. In the existing
   `if (hp < 45 && meds > 0)` block also call bodyMeds(i). Then, only for ctrlOf(i) == 0 (kernel-run gnomes, not the
   player): if meds > 0 && bodyBleed(i) >= 48 -> meds--, bodyMeds(i); if ((tick + i) & 31) == 0 && hasToothache(i)
   && meds > 0 && randF() < 0.25 -> meds--, bodyDentist(i). These must sit before the `if (hp <= 0)` death check and
   before the ctrlOf(i) != 0 early store/return, so the player bleeds too.
   stepAnimal: `hp -= bodyTick(i, tick, false, 100);` where it loads hp, before its death check. stepZombie: no tick.
5. Penalties: (a) where stepHuman, stepZombie and stepAnimal store the final velocity (AG_VX / AG_VY), multiply vx and
   vy by moveMul(i). (b) stepHuman: where it decides how far it notices a Hatless (the radius or squared radius it
   compares the nearest Hatless distance against), multiply that radius by sightMul(i) (squared radius by its square).
   (c) talking: the two recruit conditions that call policyAllowsRecruit(...) also need canSpeak of both gnomes
   (`canSpeak(a) && canSpeak(b)` with the two agent indices used there); grep for agent-to-agent trade / barter /
   gift between two agents and gate it the same way. (d) Gunshot: in the human-vs-human fight, when the attacker's
   gear > 60 and randF() < 0.25, the victim also takes `bodyBlast(victim, 30)` hp damage.
Done when:
- cd games/gnomez-3 && npm run check:wasm prints "check:wasm ok".
- Every grep hit of `AG_HP + <usize>` with a minus from a blow goes through bodyHit (list them in your report).
Out of scope: assembly/body.ts (another worker fills it; do not edit), every file under src/.
~~~~

### C. TS body rules

~~~~text
Epic: 1 Body parts. Depends on: none.
Goal: games/gnomez-3/src/game/body.ts does what its doc comments and the Shared rules say (stubs now), with tests.
Read first: games/gnomez-3/src/game/body.ts (stubs, exact signatures), src/game/bodyParts.ts (BODY, part ids,
bodyIndex), docs/roadmaps/gnomez-3-body-parts.md "Shared rules", games/gnomez-3/src/sim/kernelLayout.test.ts (how
it reads assembly source as text with readFileSync + regex), games/gnomez-3/assembly/body.ts (its consts).
Change:
- games/gnomez-3/src/game/body.ts: fill every function; keep every exported name and signature. Use BODY and the
  PART_* constants from bodyParts.ts, never repeat the numbers. Index planes with bodyIndex(plane, slot). Do not tick
  (no bleeding over time here). bodyHit/bodyBlast follow HIT/SPECIAL/BLAST exactly, drawing from `rng` in the same
  order. readBody returns the 16 plane values. The *Of(vals) functions take the 16 values; the (body, slot) penalty
  functions call them on the agent's values (do not allocate a 16-array per call in hot paths: read the planes into
  a module-level reusable array).
- games/gnomez-3/src/game/body.test.ts (new): body = new Uint8Array(16 * 262144). Cover: init; head hit 40 with a
  scripted rng (array of values returned in turn) gives hpDamage 64, HEAD 60, bleed 6; torso 40 gives bleed 18, no
  specials drawn; noise bound (dmg 40 -> special damage within 32 +- 12); lose rule (needs d >= 20 and reaching 0);
  blast never loses a part; bandage/meds/dentist; hear/speak/sight/move/strike values for a few set-ups including
  floors; lostMask. Plus a parity test: read games/gnomez-3/assembly/body.ts as text and check that each const
  (HIT_W_HEAD/TORSO/LIMB, HP_MUL_*, BLEED_MUL_*, SPECIAL_*, LOSE_AT, BLAST_*, BLEED_SHIFT, CLOT_SHIFT, HEAL_EVERY,
  TOOTHACHE_*, DENTIST_MOUTH, MEDS_*, SPEAK_MIN, HEAR_MIN, *_FLOOR, AG_BODY) equals the matching BODY value /
  constant in bodyParts.ts.
Done when:
- cd games/gnomez-3 && npx vitest run src/game/body.test.ts passes; tsc shows no errors in body.ts / body.test.ts.
Out of scope: bodyParts.ts and assembly/ (read only), every other file.
~~~~

### D. Player combat through the body

~~~~text
Epic: 1 Body parts. Depends on: none (src/game/body.ts has final signatures; stub bodies return neutral values).
Goal: the player's blows, Hatless bites on players, and blasts use the body model.
Read first: games/gnomez-3/src/game/combat.ts, src/game/combat.test.ts, src/game/body.ts (bodyHit(body, slot, dmg,
part = PART_RANDOM, rng) -> BodyHitResult { hpDamage, part, bleedAdded, specials: {part, damage, lost}[] },
bodyBlast(body, slot, strength, rng), strikeMul(body, slot)), src/game/bodyParts.ts, src/sim/kernelStream.ts
(KernelViews.body: Uint8Array of 16 * 262144, index bodyIndex(plane, slot)).
Change:
- games/gnomez-3/src/game/combat.ts:
  - attack(): on a hit, `const b = bodyHit(views.body, s, Math.round(blow.damage), PART_RANDOM, rng)`; hp =
    max(0, hp - b.hpDamage). Keep the first rng() draw as the hit roll (as now). Add `body: BodyHitResult | null` to
    its return value (null on a miss).
  - strike(): before building the blow, find the attacker's slot (slotOf(views, attacker.uid)); if >= 0 multiply
    m.damage by strikeMul(views.body, slot). StrikeHit gets `body: BodyHitResult | null`.
  - applyBite(): damage goes through bodyHit(views.body, ps, BITE or ALPHA damage, PART_RANDOM, rng); hp -=
    hpDamage. Return { hp, infected, body: BodyHitResult }. Keep infection rolls after the body draws.
  - new export `blastAt(views: KernelViews, activeCount: number, tx: number, ty: number, radiusTiles: number,
    strength: number, rng = Math.random): number`: every agent i < activeCount with agKind 1..3 and agHp > 0 within
    radiusTiles of (tx, ty) (agX/agY are window tiles) gets bodyBlast(views.body, i, strength * (1 - d / radiusTiles),
    rng) and agHp -= hpDamage (floor 0; same kind-zeroing rule as attack() when a non-human reaches 0). The player
    (ctrl 2) is included. Returns how many agents it touched. Stamps noise radius 8 at (tx, ty).
- games/gnomez-3/src/game/combat.test.ts: add `body: new Uint8Array(16 * 262144)` to the views fixture and call
  bodyInit for used slots; make existing expectations deterministic (a constant rng of 0.2 hits and rolls the torso,
  hpMul 1.0, so old hp numbers hold). Add tests: a head hit (scripted rng) does more hp damage than the blow;
  strikeMul from a broken arm lowers strike damage; blastAt hurts ears of agents in radius and not outside it.
Done when:
- cd games/gnomez-3 && npx vitest run src/game/combat.test.ts passes (it runs against the body.ts stub now and the
  real one later; write assertions that hold for the real rules in docs/roadmaps/gnomez-3-body-parts.md and, where a
  stub would break them, guard with a check that bodyHit is implemented: e.g. skip body-specific assertions when
  bodyHit(...).specials is always empty and hpDamage === dmg on a head hit. Say which ones in your report).
- tsc shows no errors in combat.ts / combat.test.ts.
Out of scope: src/game/body.ts (another worker), src/net/seats.ts, src/play/main3d.ts (they call strike/applyBite;
adding fields to the results is compatible).
~~~~

### E. Care items: bandage, meds, pliers

~~~~text
Epic: 1 Body parts. Depends on: none.
Goal: the player can stop bleeding (bandage), patch up (meds) and pull a bad tooth (pliers: then cannot talk for a while).
Read first: games/gnomez-3/src/game/inventory.ts (ItemId, ITEM_INFO, use()), src/game/inventory.test.ts,
src/game/search.ts (loot tables: `{ item: 'meds', min, max, chance }` rows per room), src/game/body.ts (bodyBandage,
bodyMeds, bodyDentist, hasToothache, bleedOf), src/game/bodyParts.ts.
Change:
- games/gnomez-3/src/game/inventory.ts: ItemId gains 'bandage' | 'pliers'. ITEM_INFO:
  bandage: { name: 'Bandage', kg: 0.1, max: 8, prefab: 'rag', about: 'Binds a wound. Stops bleeding.' }
  pliers: { name: 'Pliers', kg: 0.3, max: 1, prefab: 'gz3-tooth-pliers', about: 'For a bad tooth. You will not talk for a while after.' }
  Neither is a KERNEL_ITEM. use():
  - 'bandage': if bleedOf(views.body, slot) === 0 -> fail('not bleeding'); remove 1; bodyBandage; ok('You bind the wound. The bleeding stops.')
  - 'pliers' (not used up): if !hasToothache -> fail('no bad tooth'); bodyDentist; ok('You pull the bad tooth. Your mouth is numb: no talking for a while.')
  - 'meds': treats what there is: infection (as now: cure when < MEDS_TOO_LATE, else that part fails as now) and/or
    wounds (bleedOf > 0 or any main part < 100 -> bodyMeds). If neither infection nor wounds: fail('nothing to treat').
    One meds used either way; messages: infection cured -> the current text; wounds only -> 'The meds dull the pain. Wounds close a little.'
- games/gnomez-3/src/game/search.ts: add a 'bandage' row (min 1, max 2, chance 0.3) to every room table that has a
  'meds' row, and a 'pliers' row (min 1, max 1, chance 0.05) to the shed / workshop / tool-ish rooms (pick by name).
- games/gnomez-3/src/game/inventory.test.ts: views fixture gains `body: new Uint8Array(16 * 262144)` (bodyInit the
  player slot); update the 'no infection' expectation to the new rules; add tests for bandage, pliers, meds on wounds.
  (body.ts is a stub while you work: assert on the result strings and item counts, and on planes only where the stub
  would also pass, or guard as "if implemented"; say which in your report.)
Done when:
- cd games/gnomez-3 && npx vitest run src/game/inventory.test.ts src/game/search.test.ts passes; tsc shows no errors in your files.
Out of scope: src/ui/inventoryPanel.ts (it lists ITEM_INFO by itself), src/play/main3d.ts, packages/ (another worker adds the gz3-tooth-pliers prefab).
~~~~

### F. Body HUD

~~~~text
Epic: 1 Body parts. Depends on: none.
Goal: a small paper-doll HUD shows the player's parts, bleeding, ailments and losses, plus a sight vignette.
Read first: games/gnomez-3/src/ui/hud3d.ts (style, where it sits on screen, how it appends to `ui`), src/game/body.ts
(readBody output = 16 values; sightOf/hearOf/speakOf/moveOf(vals)), src/game/bodyParts.ts (planes, PART_NAMES,
PART_LOST, AIL_TOOTHACHE, PLANE_BLEED, PLANE_AILMENT).
Change:
- games/gnomez-3/src/ui/bodyHud.ts (new):
  export interface BodyHud { update(vals: ArrayLike<number> | null): void; dispose(): void }
  export function createBodyHud(ui: HTMLElement): BodyHud
  export function bodyLines(vals: ArrayLike<number>): string[]
  - Append your own root div (id 'gz3-body') to `ui`; never restyle or hide `ui`. A compact gnome silhouette
    (divs or inline SVG, about 56x84 px) with head, torso, arms, legs, hands, eyes, mouth, ears coloured green (100)
    -> amber -> red (0), grey with a small x when lost (255). A red drop when bleeding (> 0), pulsing when >= 48.
  - Tap/click on the doll (button, at least 44 px target) toggles a list of bodyLines next to it.
  - bodyLines: human-readable states, e.g. 'Bleeding' / 'Bleeding badly' (>= 48), 'Deaf' (!hearOf), 'Cannot speak'
    (hearOf but !speakOf), 'Toothache', 'Left eye gone' (any lost special: '<PART_NAMES> gone'), 'Half blind'
    (sightOf < 0.6), 'Limping' (moveOf < 0.8), 'Broken <part>' for a main limb at 0. Empty when healthy.
  - A full-screen sight vignette div (position fixed, inset 0, pointer-events none, radial-gradient dark edges) with
    opacity 1 - sightOf(vals); hidden when vals is null.
  - update(null) hides everything (dead, watch mode). Place it so it does not overlap the hud3d bars, compass or the
    action buttons at a 390x844 portrait and a 844x390 landscape phone screen, with safe-area insets.
- games/gnomez-3/src/ui/bodyHud.test.ts (new, vitest; check whether other ui tests use a DOM environment comment and
  follow them, or test only bodyLines): bodyLines for healthy, bleeding, deaf, lost eye, toothache.
  (body.ts *Of functions are stubs while you work; write expectations for the real rules and guard with
  "if implemented" checks where the stub would fail; say which in your report.)
Done when:
- cd games/gnomez-3 && npx vitest run src/ui/bodyHud.test.ts passes; tsc shows no errors in your files.
Out of scope: src/play/main3d.ts (another worker mounts it), hud3d.ts.
~~~~

### G. Wiring: speed, talk gate, HUD, crashes, debug hooks

~~~~text
Epic: 1 Body parts. Depends on: none (it calls modules whose final signatures exist as stubs now).
Goal: the player feels their body: slower on hurt legs, cannot talk when deaf or mouth-hurt, sees the body HUD, a hard
crash rattles them, and demos can trigger a blast.
Read first: games/gnomez-3/src/play/main3d.ts (tryTalk ~line 649, openTalk ~645, onUse ~539, ach.* calls, lifeFrame /
ach.lived ~832, the 'hud' guard ~1561, stepMove call ~1342, driveFrame ~896, window.__gz3 type ~106 and object
~1830, applyBite in onBite ~1479), src/game/move.ts (stepMove, base speed by stance), src/game/types.ts
(PlayerState), src/game/body.ts, src/game/bodyParts.ts.
Contracts you use (exist now as stubs, final signatures):
- src/game/body.ts: readBody(body, slot): number[]; canSpeak/canHear/moveMul(body, slot); speakOf/hearOf/moveOf(vals);
  isLost(body, slot, part); bodyBlast(body, slot, strength) -> { hpDamage, specials }.
- src/ui/bodyHud.ts (being written by another worker): `createBodyHud(ui: HTMLElement): { update(vals: ArrayLike<number> | null): void; dispose(): void }`.
  It does not exist yet: import it anyway; if tsc fails only because the file is missing, say so in your report.
- src/game/combat.ts (being changed): applyBite returns { hp, infected, body } where body.specials is
  { part, damage, lost }[]; `blastAt(views, activeCount, tx, ty, radiusTiles, strength, rng?) => number` (new; same rule as bodyHud).
- src/game/achievements.ts: ach.bandaged(), ach.lostEye(daysLived), ach.pulledTooth() (stubs exist).
- src/net/protocol.ts: YouWire.body?: number[] (the guest's own 16 values from the host).
- Items 'bandage' and 'pliers' are being added to ItemId by another worker; compare with string literals.
Change:
- games/gnomez-3/src/game/types.ts: PlayerState gains `speedMul?: number` (undefined = 1).
- games/gnomez-3/src/game/move.ts: multiply the stance base speed by (p.speedMul ?? 1). move.test.ts: add one test
  (speedMul 0.5 halves the top speed reached).
- games/gnomez-3/src/play/main3d.ts:
  - const bodyHud = createBodyHud(ui) next to createHud; in the 'hud' guard: vals = guest ? link?.you()?.body ?? null
    : readBody(views.body, slot) (throttled like needs, every 250 ms; null when not alive); bodyHud.update(vals).
  - before stepMove: player.speedMul = guest ? (vals ? moveOf(vals) : 1) : moveMul(views.body, slot).
  - openTalk (used by the T key and the Talk button): if the player cannot speak, do not open; prompts.say(
    hear ? "Your mouth won't work. No talking for now." : "You can't hear a thing. No talking for now.", 1800).
  - onUse: after a successful 'bandage' -> ach.bandaged(); 'pliers' -> ach.pulledTooth(); audio as for meds if any.
  - next to ach.lived(...): if isLost(views.body, slot, PART_EYE_L) || isLost(..., PART_EYE_R) -> ach.lostEye(days)
    (same days value as lived; the achievements module makes repeat calls harmless).
  - onBite: for each r.body.specials entry with lost === true: prompts.say(`You lost your ${PART_NAMES[p].toLowerCase()}!`, 2000).
  - driveFrame (host only, not guest): when ev.impact > 12, bodyBlast(views.body, slot, Math.min(100, ev.impact * 4))
    and lower agHp by its hpDamage (floor 0); if an ear was hit, prompts.say('Your ears ring.', 1500).
  - window.__gz3: add `blast(strength: number): number` (blastAt round the player's window tile, radius 3; returns
    count) and `body(): number[] | null` (readBody of the player). Add both to the __gz3 type.
Done when:
- cd games/gnomez-3 && npx vitest run src/game/move.test.ts passes; tsc shows no errors in your files (other than a
  missing src/ui/bodyHud.ts if that worker has not written it yet).
Out of scope: every other file (net/seats.ts, ui/*, combat.ts, body.ts, inventory.ts are other workers').
~~~~

### H. Online: the guest's body

~~~~text
Epic: 1 Body parts. Depends on: none.
Goal: the host sends each guest its own body planes.
Read first: games/gnomez-3/src/net/seats.ts (you(netId) builds YouWire ~line 559), src/net/protocol.ts (YouWire.body?:
number[] exists), src/game/body.ts (readBody(body, slot): number[]), src/net/seats.test.ts / host.test.ts (fixtures).
Change:
- games/gnomez-3/src/net/seats.ts: you() sets `body: readBody(views.body, slot)` when the seat's agent slot is known.
- the test fixture(s) that build KernelViews for seats: add `body: new Uint8Array(16 * 262144)` where needed; one test
  that you() carries a 16-length body.
Done when:
- cd games/gnomez-3 && npx vitest run src/net passes; tsc shows no errors in your files.
Out of scope: protocol.ts, client.ts, host.ts (no change needed), every other file.
~~~~

### I. Catalogs: pliers prefab, achievements

~~~~text
Epic: 1 Body parts. Depends on: none.
Goal: the pliers item has a prefab; three body-part achievements with cosmetic rewards exist and are tracked.
Read first: packages/prefabs/README.md, docs/roadmaps/prefab-library/_common.md (prefab rules),
packages/prefabs/src/catalog/gnomez3-items.ts (GnomeZ 3 item prefabs, style to copy), packages/achievements/README.md,
packages/achievements/src/catalog.ts (the GnomeZ 3 block, ids gz3-*), games/gnomez-3/src/game/achievements.ts (+ its
test). Search packages/prefabs/src/catalog for id 'eye-patch' and id 'rag' (existing prefabs to reuse as rewards).
Change:
- packages/prefabs/src/catalog/gnomez3-items.ts: add prefab id 'gz3-tooth-pliers', name 'Tooth Pliers': small rusty
  pliers with wrapped handles, usable as an item and holdable (hand slot reward), following the rules in _common.md.
- packages/achievements/src/catalog.ts (GnomeZ 3 block):
  gz3-patched-up 'Patched Up': 'Stop your own bleeding with a bandage.' reward hand: prefab 'rag' if its uses allow a
  hand reward per the README, else 'gz3-tooth-pliers'.
  gz3-one-eye 'One Good Eye': 'Lose an eye and live through a whole day after.' reward head 'eye-patch' (Toy Eye Patch).
  gz3-pliers 'Open Wide': 'Pull your own bad tooth.' reward hand 'gz3-tooth-pliers'.
- games/gnomez-3/src/game/achievements.ts: implement bandaged() -> unlock gz3-patched-up; pulledTooth() -> gz3-pliers;
  lostEye(days): the first call in a life records days; `lived(d)` unlocks gz3-one-eye once d >= recorded + 1;
  newLife() clears the record. + tests in src/game/achievements.test.ts.
Done when:
- npm test -w packages/prefabs and npm test -w packages/achievements pass (from the repo root);
- cd games/gnomez-3 && npx vitest run src/game/achievements.test.ts passes.
Out of scope: every other file of games/gnomez-3.
~~~~
