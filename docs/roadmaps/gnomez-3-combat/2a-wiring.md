Epic: 2 (wiring)
Depends on: epic 1 (all modules below are implemented and tested)
Worker: Sonnet (one large file, judgement needed).

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- You are the only worker in this epic.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.

## Goal
Play GnomeZ 3 and the new combat is live: the player's gnome holds its equipped weapon (with attachment pieces), each
attack press starts the weapon's next move (picker: random / shuffle / combo), plays its animation, and the blow lands
at the clip's hit moment with knockback, stagger, hit reactions, impact fx, camera shake, hitstop and the right
sounds. Zombies lunge when they bite and the player flinches and is shoved. The arsenal panel (Q / its button) equips,
crafts and fits. Works for the host/solo player and for online guests.

## Read first (APIs you will call; all exist and are tested)
- `games/gnomez-3/src/play/main3d.ts`: the whole play loop. Key spots: setup ~300-420 (agents, near, model, loco, fighter, prompts, testHold); inventory panel ~504; `closePanels` ~596; `startLife` ~620-665 and the guest `anchorDone` ~676-697 (new life); `die` ~733; `startDriving`/`exitVehicle` ~775-800; the attack code in the life frame ~920-950 (host branch uses `fighter.swing`, guest branch `link.act({ k: 'attack', ... })`); `guestEvent` (bite) ~958; `frame` ~1174; near.step + onBite ~1345; 'avatar' guard ~1365 (model.update then loco.update); 'chase-camera' guard ~1383; 'agents' guard ~1404 (two `agents.update(merged, dt, camera)` calls); render ~1485; `primaryEnv` ~1509; test hooks object ~100-135.
- `games/gnomez-3/src/game/combat.ts`: `strike(views, activeCount, attacker, m)` -> `StrikeHit[]` (uid, slot, kind, sub, hit, killed, dirX, dirZ, knockMps, staggerS); `createMoveFighter()` -> `{ start(w, nowS), due(nowS), pending(), cancel() }`, `StartedMove { move: ResolvedMove; startS; hitS; endS }`. Legacy `createFighter`/`WEAPONS`/`Weapon` are still exported.
- `games/gnomez-3/src/combat/types.ts`: `ResolvedWeapon` (def, attachments), `ResolvedMove` (move: MoveDef with clip/name/fx/heavy/hitStopS; step, rare, finisher), `ReactionId`, `FxKind`.
- `games/gnomez-3/src/game/arsenal.ts`: `newArsenal()`, `equippedWeapon(a)`, `Arsenal`. `games/gnomez-3/src/ui/arsenalPanel.ts`: `createArsenalPanel(ui, { get, onChange, pay, have, onOpenChange })` -> `{ open, close, toggle, isOpen, refresh, setButtonVisible, dispose }`.
- `games/gnomez-3/src/view/animPlayer.ts`: `createAnimPlayer(model)` (a GnomeModel satisfies AnimRig incl. `object`), call `update(dt)` AFTER model.update AND loco.update. `games/gnomez-3/src/view/heldWeapon.ts`: `mountWeapon(model, w)` -> `{ object, tip(out), dispose() }`. `games/gnomez-3/src/view/combatFx.ts`: `createCombatFx(scene)` -> `{ trail(x,y,z,color), endTrail(), impact(x,y,z,kind,heavy), hurt(amount), update(dt), shake(), timeScale(), dispose() }`. `games/gnomez-3/src/view/agents.ts`: the agents view now has `react(uid, reaction, dirX, dirZ)`.
- `games/gnomez-3/src/combat/anims.ts`: `CLIPS[id].trail` ([from,to] progress window) for the weapon trail.
- `games/gnomez-3/src/near/near.ts`: `near.knock(uid, vx, vz, staggerS): boolean`. `games/gnomez-3/src/game/move.ts`: `knockPlayer(p, vx, vz)`.
- `games/gnomez-3/src/net/protocol.ts`: attack action `{ k: 'attack'; weapon; attachments; move; step; rare; finisher }`, result `attack.hits?: HitWire[]`, `{ k: 'spend'; mats; gear }`, bite event `zombie?`. `games/gnomez-3/src/net/api.ts` `SeatEnv.knock?` / `SeatEnv.onStrike?`.
- `games/gnomez-3/src/game/achievements.ts`: `ach.finisher()`, `ach.rareMove()`, `ach.kitted(filled, sockets)`.
- `games/gnomez-3/src/audio/types.ts`: new kinds 'hit-heavy', 'swing-heavy', 'finisher', 'hurt-hit'.

## Change
- `games/gnomez-3/src/play/main3d.ts`:
  1. **Setup** (after the model/loco): `let arsenal = newArsenal(); let weapon = equippedWeapon(arsenal); const animP = createAnimPlayer(model); let held = mountWeapon(model, weapon); const fx = createCombatFx(scene); const moveFighter = createMoveFighter();` and `remount()`: `held.dispose(); weapon = equippedWeapon(arsenal); held = mountWeapon(model, weapon); moveFighter.cancel(); ach.kitted((arsenal.fitted[arsenal.equipped] ?? []).length, weapon.def.sockets.length); arsenalPanel.refresh();`. Replace `const fighter = createFighter()` and `guestAttackAt`.
  2. **New life** (`startLife` and guest `anchorDone`): `arsenal = newArsenal(); remount();` (weapons are lost on death like the bag). `die` and the guest 'died' event: `animP.stop(); moveFighter.cancel(); fx.endTrail()`. `startDriving`: `animP.stop(); moveFighter.cancel(); fx.endTrail(); arsenalPanel.close()`.
  3. **Arsenal panel**: create after the inventory panel. `pay(c)`: host — if `count(inv,'mats',ctx) >= (c.mats??0)` and same for gear, `remove` both (from '../game/inventory'), `syncCarried()`, true; else false. Guest — check `link.you()?.inv` counts, if enough fire `link.act({ k: 'spend', mats, gear })` (on `!r.ok` `prompts.say(r.message)`) and return true; else false. `have()` from the same sources. `onChange: remount`. `onOpenChange(o)`: `input.setMode(o ? 'menu' : state === 'alive' && !driving ? 'foot' : 'menu')`. Call `arsenalPanel.setButtonVisible(state === 'alive' && !driving)` once per frame (cheap) . Add `arsenalPanel.close()` to `closePanels` and `!arsenalPanel.isOpen()` to `playerActive`.
  4. **Attacking** — replace BOTH the host and the guest attack branches with one flow (not while driving or a panel is open):
     - press: `const st = moveFighter.start(weapon, now / 1000)`; if st: `animP.play(st.move.move.clip)`, `audio.event(st.move.move.heavy ? 'swing-heavy' : 'swing')`, rare -> `prompts.say(st.move.move.name + '!', 1000); ach.rareMove()`.
     - every frame: `const due = moveFighter.due(now / 1000)`; if due, land it:
       - host/solo: `hits = strike(views, sim.stream.activeAgents, player, due.move)`, then for each hit with knockMps > 0 `near.knock(h.uid, h.dirX*h.knockMps, h.dirZ*h.knockMps, h.staggerS)`; if `near.knock` returns false (agent not promoted), nudge the kernel agent instead: `views.agX[h.slot] += h.dirX * h.knockMps * 0.15 / 2; views.agY[h.slot] += h.dirZ * h.knockMps * 0.15 / 2`.
       - guest: `link.act({ k: 'attack', weapon: weapon.def.id, attachments: weapon.attachments.map(a => a.id), move: due.move.move.id, step: due.move.step, rare: due.move.rare, finisher: due.move.finisher })` and use `r.attack?.hits ?? []` when it answers (the host applies knockback).
       - then in both cases, a shared `showHits(hits, move)`: for each landed hit: `agents.react(uid, reaction, dirX, dirZ)` where reaction = killed or staggerS >= 0.8 or (move.heavy and hit) ? 'react-knockdown' : staggerS >= 0.4 ? 'react-stagger' : 'react-flinch'; `fx.impact(x, groundY + 0.7, z, move.move.fx, !!move.move.heavy)` at the target (host: `views.agX[slot]*2`, `views.agY[slot]*2`; guest: find the uid in `merged` snaps, x = s.x, z = s.y; skip fx if not found). Sound: none landed -> nothing more (the swing already played); finisher with a hit -> 'finisher'; heavy -> 'hit-heavy'; else 'hit'. `fightUntil = performance.now() + 6000` on any hit. Prompts/stat counting as the old code did (Put down / Down / Hit / Miss, `cur.putDown++`, `ach.putDownAlpha()` for targetSub 2 Hatless kills) — for a finisher that hit, say the move name instead of "Hit". `ach.finisher()` on a finisher that hit.
  5. **Avatar** guard: after `loco.update` (and in the driving branch skip it): `animP.update(dt * fx.timeScale())`. Trail: if `animP.playing()` and that clip's `trail` window contains `animP.progress()`, `fx.trail(...held.tip(tmpVec), color)` with color by the current move's fx (slash 0xfff3c0, sour-flare 0xd8f5b8, spark 0xffc070, else 0xffffff); otherwise `fx.endTrail()`. Keep the current move in a variable set on press.
  6. **Camera**: `fx.update(dt)` once per frame (real dt). In the chase-camera guard, after `chaseCam.update(...)`, add `fx.shake()` to `camera.position`. The chase camera (view/camera.ts line ~119) does `camera.position.copy(pos)` from its own state each update, so the offset does not accumulate — confirm that, and if it does not hold, remove last frame's offset before the update.
  7. **Hitstop**: pass `dt * fx.timeScale()` to both `agents.update(...)` calls (visual freeze only; the simulation keeps real dt).
  8. **Bites on the player**: host `onBite` (the local player branch): `animP.play('react-flinch'); fx.hurt(0.5); audio.event('hurt-hit')`; shove away from the zombie: find the zombie's slot (`views.agUid[i] === zUid` over `sim.stream.activeAgents`), direction zombie->player normalised, `knockPlayer(player, dx*4, dz*4)`; `agents.react(zUid, 'zombie-lunge', 0, 0)`. For bites on remote players (`primarySeats?.onBite`) also `agents.react(zUid, 'zombie-lunge', 0, 0)`. Guest 'bite' event: same flinch/hurt/sound, plus `agents.react(ev.zombie, 'zombie-lunge', 0, 0)` and the shove using the zombie's snap in `merged` when `ev.zombie` is set.
  9. **Host seats**: `primaryEnv.knock = (uid, vx, vz, s) => { near.knock(uid, vx, vz, s); }` and `primaryEnv.onStrike = (_att, m, hits) => showHits(hits, m)` without the local prompts/achievements/stat counting (make `showHits` take a flag for "mine").
  10. **Test hooks**: add `combat: () => ({ weapon: weapon.def.id, attachments: weapon.attachments.map(a => a.id), playing: animP.playing(), arsenal })` and `equip: (id: WeaponId, attachments?: AttachmentId[]) => void` (gives the weapon and fits the attachments directly on the arsenal, then `remount()`) to the test hooks object and its type.
- `games/gnomez-3/src/game/combat.ts` and `games/gnomez-3/src/game/combat.test.ts`: if nothing else in `src` uses `createFighter`, `Fighter` or `WEAPONS`/`Weapon` any more (grep, including net/ and sim/), delete them and their tests (keep `attack` accepting a `Blow`; it may keep accepting the Weapon name only if still used).

## Done when
- `npm run build -w games/gnomez-3` passes.
- `npm test -w games/gnomez-3` passes (two timing tests in `src/world/materialize.test.ts` can fail under load; they pass alone — say if that happens).
- No dev server needed: the planner runs the smoke check and a browser test afterwards.

## Out of scope
Every module listed under Read first except main3d.ts and combat.ts (they are done; if one has a real bug, report it with the line instead of rewriting it).
