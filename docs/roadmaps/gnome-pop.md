# Gnome Pop roadmap

Goal: a gnome tower-defence prototype in the spirit of balloon-popping TD games, with original names and art: gnome towers beside the Garden Path pop layered Drifters before they reach the Seed Shed. Phone and desktop; single-player (online co-op later, the sim is pure so a host could run it); party slice later (backlog row `pop-rush`).

## Shape

| Epic | Done when | Issues |
|---|---|---|
| 0 Foundation (planner) | scaffold, `config.ts` tuning + contracts, `sim/types.ts`, `sim/path.ts`, stubs for every module, layout in `index.html`; `tsc` passes | written directly |
| 1 Gameplay | `npm run build` + `npm test -w games/gnome-pop` pass, smoke check finds `#game canvas` and `.gp-hud` | 5 in parallel: A waves, B sim, C view/input, D HUD, E audio + achievements |

No dependencies inside epic 1: every module had a stub with its final signature, and each issue owns its own files.

## A-waves

~~~~text
Epic: 1, Gnome Pop gameplay
Depends on: none
Issue A: wave list

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, node and npm on PATH, `npm install` already done). Game: `games/gnome-pop` (Phaser 4.2.1 + TypeScript + Vite, a tower-defence game: gnome towers pop "Drifters" (balloons) that float along the Garden Path to the Seed Shed; each drifter that gets through costs Seed Packets = lives).
- Other workers are editing other files in `games/gnome-pop` at the same time. Edit ONLY the files listed under Change. Do not run `npm run build` or `vite build` (writes dist/), do not start a dev server, do not commit or git anything.
- Every file under `games/gnome-pop/src` already exists with its final exported signatures (some are stubs). Keep every exported signature exactly as it is, so other workers' files keep compiling.
- Shared contract files (read, never edit): `games/gnome-pop/src/config.ts` (all tuning: DRIFTERS, TOWERS, ECONOMY, PATH_POINTS, TEX, COLORS, `layerTotal`), `games/gnome-pop/src/sim/types.ts` (World, Drifter, Tower, Projectile, SpawnEvent, SimEvent), `games/gnome-pop/src/sim/path.ts` (`PATH_LENGTH`, `pointAt(dist) -> {x,y,angle}`, `distanceToPath(x,y)`).
- Type-check: `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx tsc --noEmit -p .` (errors in files you don't own may come from workers mid-edit; only yours must be clean).

## Goal
`waveSpawns(wave)` returns the drifters of each of the 20 waves, ramping from easy to hard, with a test.

## Read first
- games/gnome-pop/src/config.ts: `DRIFTERS` (tiers 0 red .. 4 pink, 5 Drifter Bunch, 6 The Big Float), `layerTotal(tier)`, `WAVE_COUNT` (20).
- games/gnome-pop/src/sim/types.ts: `SpawnEvent { atMs: number; tier: DrifterTier }`.
- games/gnome-pop/src/sim/waves.ts: the stub you replace.

## Change
- games/gnome-pop/src/sim/waves.ts: implement `export function waveSpawns(wave: number): SpawnEvent[]` (keep the signature). Build each wave from "groups": `{ tier, count, gapMs, startMs }` (a private type), expand to SpawnEvents (`atMs = startMs + i * gapMs`), concatenate and sort by atMs. Write the 20 waves as a data table (an array of group lists) at the top of the file so a human can tune it. Guide:
  - Wave 1: 20 red, gap 700 ms. Wave 2: 30 red gap 500. Wave 3: 20 red + 5 blue. Waves 4-6: more blues, first greens on 5-6.
  - Waves 7-10: greens and blues in bulk, first yellows on 9-10.
  - Waves 11-14: yellows, first pinks on 12, first Drifter Bunch (tier 5) on 14 (2 of them).
  - Waves 15-19: pinks, yellows, 3-8 bunches, "rush" groups (many reds/blues at gap 80-120 ms).
  - Wave 20: bunches plus one The Big Float (tier 6) near the end of the wave.
  - Waves above 20 (freeplay, rarely asked): reuse wave 20's groups with counts multiplied by (1 + (wave - 20) * 0.25), rounded.
  - Never two spawns of the same tier less than 80 ms apart; each wave lasts at most ~40 s of spawning.
- games/gnome-pop/src/sim/waves.test.ts (new): vitest (`import { describe, it, expect } from 'vitest'`). Test: every wave 1..20 is non-empty and sorted by atMs; all atMs >= 0; total `layerTotal` of a wave is non-decreasing from wave 1 to 20 except at most two dips; wave 1 has only tier 0; tier 6 appears first in wave 20; waveSpawns(25) is non-empty.

## Contract
`export function waveSpawns(wave: number): SpawnEvent[]` — wave is 1-based; result sorted by atMs ascending. Import types with `import type { SpawnEvent } from './types'` and `import type { DrifterTier } from '../config'`.

## Done when
- `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx vitest run src/sim/waves.test.ts` passes.
- `npx tsc --noEmit -p .` shows no errors in waves.ts / waves.test.ts.

## Out of scope
Every other file, especially src/sim/sim.ts (another worker) and config.ts.
~~~~

## B-sim

~~~~text
Epic: 1, Gnome Pop gameplay
Depends on: none
Issue B: simulation

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, node and npm on PATH, `npm install` already done). Game: `games/gnome-pop` (Phaser 4.2.1 + TypeScript + Vite, a tower-defence game: gnome towers pop "Drifters" (balloons) that float along the Garden Path to the Seed Shed; each drifter that gets through costs Seed Packets = lives).
- Other workers are editing other files in `games/gnome-pop` at the same time. Edit ONLY the files listed under Change. Do not run `npm run build` or `vite build` (writes dist/), do not start a dev server, do not commit or git anything.
- Every file under `games/gnome-pop/src` already exists with its final exported signatures (some are stubs). Keep every exported signature exactly as it is, so other workers' files keep compiling.
- Shared contract files (read, never edit): `games/gnome-pop/src/config.ts` (all tuning: DRIFTERS, TOWERS, ECONOMY, PATH_POINTS, TEX, COLORS, `layerTotal`), `games/gnome-pop/src/sim/types.ts` (World, Drifter, Tower, Projectile, SpawnEvent, SimEvent), `games/gnome-pop/src/sim/path.ts` (`PATH_LENGTH`, `pointAt(dist) -> {x,y,angle}`, `distanceToPath(x,y)`).
- Type-check: `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx tsc --noEmit -p .` (errors in files you don't own may come from workers mid-edit; only yours must be clean).

## Goal
`games/gnome-pop/src/sim/sim.ts` runs the whole game as pure functions of a plain `World`: placing/upgrading/selling towers, waves, drifter movement, targeting, projectiles, popping layers, economy, win/lose. With tests.

## Read first
- games/gnome-pop/src/config.ts: all of it (DRIFTERS, TOWERS with 3 levels each, ECONOMY, WAVE_COUNT, SIM_STEP_MS, PATH_WIDTH, TOWER_RADIUS, MAP_W/H, layerTotal).
- games/gnome-pop/src/sim/types.ts: World, Drifter, Tower, Projectile, SimEvent (the event union you emit).
- games/gnome-pop/src/sim/path.ts: `PATH_LENGTH`, `pointAt(dist)`, `distanceToPath(x, y)`.
- games/gnome-pop/src/sim/sim.ts: the stub with the final signatures.
- games/gnome-pop/src/sim/waves.ts: `waveSpawns(wave: number): SpawnEvent[]` (another worker is filling it in; currently returns one red drifter; call it, don't edit it).

## Change
- games/gnome-pop/src/sim/sim.ts — implement every export, keeping signatures. No Phaser, no DOM, no Math.random (deterministic). Rules:
  - `createWorld()`: as in the stub.
  - `canPlace(world, kind, x, y)`: phase is not 'won'/'lost'; acorns >= TOWERS[kind].cost; x in [TOWER_RADIUS, MAP_W - TOWER_RADIUS], same for y with MAP_H; `distanceToPath(x, y) >= PATH_WIDTH / 2 + TOWER_RADIUS`; distance to every tower >= 2 * TOWER_RADIUS.
  - `placeTower`: if !canPlace return []. Else pay the cost, push `{ id: world.nextId++, kind, x, y, level: 0, cooldownMs: 0, spent: cost, pops: 0, angle: -Math.PI / 2 }`, return `[{ type: 'place', towerId, kind }]`.
  - `upgradeTower(world, id)`: tower exists, `upgradeCost(t)` not null and affordable, phase not won/lost: pay, level++, spent += cost, return `[{ type: 'upgrade', towerId, kind, level }]`. Else [].
  - `sellTower(world, id)`: refund `sellValue(t)` (keep the stub's formula), remove it, return `[{ type: 'sell', towerId, refund }]`.
  - `startWave(world)`: only when phase === 'build': wave++, phase = 'wave', waveTimeMs = 0, leaksThisWave = 0, spawnQueue = waveSpawns(world.wave); return `[{ type: 'waveStart', wave }]`. Else [].
  - `step(world, dtMs)`: if phase is 'won' or 'lost' return []. Split dtMs into chunks <= SIM_STEP_MS and run `tick(world, chunk, events)` for each; return all events. In each tick (only while phase === 'wave' for spawning/moving; towers also only fire during 'wave'):
    1. timeMs += dt, waveTimeMs += dt.
    2. Spawn: while spawnQueue[0].atMs <= waveTimeMs, shift it and push a Drifter `{ id: nextId++, tier, hp: DRIFTERS[tier].hp, dist: 0, slowFactor: 1, slowUntilMs: 0 }`.
    3. Move: each drifter dist += DRIFTERS[tier].speed * mult * dt / 1000, where mult = timeMs < slowUntilMs ? slowFactor : 1. If dist >= PATH_LENGTH: remove it, lives -= layerTotal(tier) (clamp at 0), leaksThisWave++, emit `{ type: 'leak', tier, livesLost }`.
    4. Towers: cooldownMs -= dt; when <= 0 and a target exists, fire and set cooldownMs = level.fireMs. Target = the drifter in range (distance from tower to pointAt(d.dist) <= range + DRIFTERS[tier].radius) with the largest dist ("first"). Set tower.angle = atan2 toward the target. Emit `{ type: 'fire', towerId, kind }` per shot.
       - flicker: one 'pebble' projectile aimed at the target's current position, velocity = projectileSpeed, ttlMs = (range * 1.3 / speed) * 1000, pierceLeft = pierce, damage, splash 0, hitIds [].
       - thorn: `count` 'thorn' projectiles at angles i * 2π / count, ttlMs = range / speed * 1000.
       - lobber: one 'acorn' aimed at the target position, ttlMs = distance to target / speed * 1000, splash = level.splash.
       - sprinkler (projectile null): no projectile. Every drifter in range gets slowFactor = 1 - (1 - level.slow) * DRIFTERS[tier].slowable and slowUntilMs = timeMs + slowMs, and takes `damage` if damage > 0 (via damageDrifter). Emit `{ type: 'soak', towerId, x, y, radius: range }`. Fires on cooldown whenever any drifter is in range.
    5. Projectiles: move by v * dt; ttlMs -= dt. For pebble/thorn: hit each drifter whose distance to the projectile < drifter radius + 4 and whose id is not in hitIds (nearest first): push id, damageDrifter(damage), pierceLeft--; remove the projectile when pierceLeft <= 0 or ttlMs <= 0. For acorn: explode on the first drifter it touches or when ttlMs <= 0: every drifter within splash of the explosion point takes damage once; emit `{ type: 'splash', x, y, radius: splash }`; remove it. Remove projectiles that leave the map by more than 50 px.
    6. Wave end: phase === 'wave' and spawnQueue empty and drifters empty: bonus = ECONOMY.waveBonusBase + wave; acorns += bonus; emit `{ type: 'waveEnd', wave, bonus, leaks: leaksThisWave }`; projectiles = []; if wave >= WAVE_COUNT: phase = 'won', emit `{ type: 'won' }`; else phase = 'build'.
    7. Lose: if lives <= 0 (check right after leaks): phase = 'lost', emit `{ type: 'lost' }`, stop the tick.
  - `damageDrifter(world, d, dmg, towerId, events)` (private): d.hp -= dmg. If hp > 0 return. Else: excess = -d.hp; remove d from world.drifters; world.pops++; world.acorns += ECONOMY.acornsPerPop; the tower with towerId gets pops++ (if it still exists); emit `{ type: 'pop', x, y, tier, towerId }` at pointAt(d.dist); for each child `k` of DRIFTERS[tier].children (count times): push a new drifter of the child tier, `dist = max(0, d.dist - k * 10)`, full hp, keeping d's slowFactor/slowUntilMs; if excess > 0 apply damageDrifter(child, excess) to each child. Be careful removing from arrays you iterate over (iterate over a copy, or mark-and-sweep).
  - Keep the file readable: one function per numbered step is fine. Aim for under 300 lines.
- games/gnome-pop/src/sim/sim.test.ts (new, vitest `import { describe, it, expect } from 'vitest'`). Tests (don't rely on the wave contents, since waves.ts is being written concurrently: set `world.spawnQueue` / `world.drifters` by hand after `startWave` where needed):
  - placeTower pays the cost, rejects a spot on the path (e.g. the path point (300, 110)), rejects overlapping towers, rejects when too poor.
  - A red drifter walked with no towers leaks: lives drop by 1 and a 'leak' event fires.
  - A flicker at (300, 160) pops a red drifter placed in range: 'pop' event, world.pops 1, acorns +1.
  - A blue drifter hit once becomes a red one (same place, new id).
  - Clearing the wave gives the bonus and returns to 'build'; with wave = 20 cleared, phase 'won'.
  - Lives reaching 0 sets phase 'lost'.
  - upgradeTower raises level and spends; sellTower refunds floor(0.7 * spent).

## Contract
Exports and signatures exactly as in the current stub:
`createWorld(): World`, `canPlace(world, kind, x, y): boolean`, `placeTower(world, kind, x, y): SimEvent[]`, `upgradeCost(tower): number | null`, `upgradeTower(world, towerId): SimEvent[]`, `sellValue(tower): number`, `sellTower(world, towerId): SimEvent[]`, `startWave(world): SimEvent[]`, `step(world, dtMs): SimEvent[]`.

## Done when
- `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx vitest run src/sim/sim.test.ts` passes.
- `npx tsc --noEmit -p .` shows no errors in sim.ts / sim.test.ts.

## Out of scope
config.ts, types.ts, path.ts, waves.ts (another worker), scenes, hud.ts.
~~~~

## C-view

~~~~text
Epic: 1, Gnome Pop gameplay
Depends on: none
Issue C: view and input (BootScene + GameScene)

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, node and npm on PATH, `npm install` already done). Game: `games/gnome-pop` (Phaser 4.2.1 + TypeScript + Vite, a tower-defence game: gnome towers pop "Drifters" (balloons) that float along the Garden Path to the Seed Shed; each drifter that gets through costs Seed Packets = lives).
- Other workers are editing other files in `games/gnome-pop` at the same time. Edit ONLY the files listed under Change. Do not run `npm run build` or `vite build` (writes dist/), do not start a dev server, do not commit or git anything.
- Every file under `games/gnome-pop/src` already exists with its final exported signatures (some are stubs). Keep every exported signature exactly as it is, so other workers' files keep compiling.
- Shared contract files (read, never edit): `games/gnome-pop/src/config.ts` (all tuning: DRIFTERS, TOWERS, ECONOMY, PATH_POINTS, TEX, COLORS, `layerTotal`), `games/gnome-pop/src/sim/types.ts` (World, Drifter, Tower, Projectile, SpawnEvent, SimEvent), `games/gnome-pop/src/sim/path.ts` (`PATH_LENGTH`, `pointAt(dist) -> {x,y,angle}`, `distanceToPath(x,y)`).
- Type-check: `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx tsc --noEmit -p .` (errors in files you don't own may come from workers mid-edit; only yours must be clean).

## Goal
The game is visible and playable: BootScene draws every texture in code, GameScene draws the lawn, path, Seed Shed, towers, drifters, projectiles and pop effects from the sim's `World`, handles tap/click placement and selection, and wires the sim, HUD, audio and achievements together.

## Read first
- games/gnome-pop/src/config.ts: MAP_W/MAP_H (720x720 canvas), PATH_POINTS, PATH_WIDTH, TOWER_RADIUS, DRIFTERS (color, radius), TOWERS (name, color, levels[].range), TOWER_KINDS, COLORS, TEX (texture keys and sizes), SCENES.
- games/gnome-pop/src/sim/types.ts: World, Drifter, Tower, Projectile, SimEvent.
- games/gnome-pop/src/sim/sim.ts: signatures of createWorld, canPlace, placeTower, upgradeTower, sellTower, startWave, step (another worker is implementing them; the stubs compile now).
- games/gnome-pop/src/sim/path.ts: `pointAt(dist)`, `PATH_LENGTH`.
- games/gnome-pop/src/hud.ts: `createHud(parent, callbacks): Hud`, `HudCallbacks`, `HudView` (another worker implements it).
- games/gnome-pop/src/audio.ts: `playEvents(events)`, `playUi()`. games/gnome-pop/src/achievements.ts: `createGameAchievements(ui).handle(events, world)`.
- games/gnome-pop/src/main.ts: the scene list [BootScene, GameScene] and Phaser config (Scale.FIT into `#game`; the HUD lives in the separate `#ui` element).

## Change
- games/gnome-pop/src/scenes/BootScene.ts: in `create()`, with one `const g = this.add.graphics()`, draw and `g.generateTexture(key, w, h)` each texture, `g.clear()` between, `g.destroy()` at the end, then `this.scene.start(SCENES.game)`:
  - `TEX.drifter(tier)` for tiers 0..4: a balloon of DRIFTERS[tier].color: ellipse body (width 2r, height 2.3r, r = DRIFTERS[tier].radius), a white highlight dot, a small triangle knot below, texture size (2r+4) x (2.6r+8). Tier 5 (Drifter Bunch): five small balloons of different tier colours clustered, size ~56x60. Tier 6 (The Big Float): a big silver-grey (DRIFTERS[6].color) rounded balloon with darker stripes, ~92x100.
  - `TEX.tower(kind)` for each TowerKind, 44x44, a top-down gnome: a coat circle (r 15), a skin face circle, a beard crescent, a pointed hat triangle pointing up (-y). Colours: flicker uses the player's gnome `getMyGnome()?.look` (`import { getMyGnome } from '@lawn/gnome'`; fields hat, shirt, skin, beard (number | null) are 0xRRGGBB numbers) falling back to TOWERS.flicker.color for hat, 0x2f64c9 coat, 0xf1c27d skin, 0xf4f4f4 beard. Other kinds: hat = TOWERS[kind].color, coat a darker shade, plus a tool mark: thorn = small spikes around the coat, lobber = an acorn at the hand, sprinkler = a blue nozzle.
  - `TEX.pebble` 8x8 grey circle; `TEX.thorn` 12x4 dark green sliver pointing +x; `TEX.acorn` 14x16 (brown nut, darker cap); `TEX.spark` 6x6 white square; `TEX.shed` 70x60 little wooden shed with a roof.
- games/gnome-pop/src/scenes/GameScene.ts (replace the stub; keep `export class GameScene` and key SCENES.game):
  - `create()` resets all state (the scene restarts on Restart): `this.world = createWorld()`, buildKind = null, selectedId = null, fast = false.
  - Background (drawn once, depth 0): graphics filling the map with mown-lawn stripes alternating COLORS.grassA / grassB every 40 px (vertical bands), a few flower dots; the path: for each PATH_POINTS segment draw a thick line (`lineStyle(PATH_WIDTH + 6, COLORS.pathEdge)` then `lineStyle(PATH_WIDTH, COLORS.path)`) plus circles at the corners so joins are round. Seed Shed image `TEX.shed` at the last on-map path point (the path exits at the bottom; put it at ~ (250, 680)).
  - Sprites by id: keep `Map<number, Phaser.GameObjects.Image>` for drifters, towers and projectiles. Each frame (`update(time, delta)`), add images for new ids, move existing ones, destroy images whose ids are gone. Drifter position = `pointAt(d.dist)`, depth 2, slight bob (`y + Math.sin(time/200 + id) * 2`), tint 0x99ddff while soaked (`world.timeMs < d.slowUntilMs`, else clearTint). Tower depth 3, rotation = tower.angle + Math.PI/2 (hat points at the target); scale 1 + level * 0.1. Projectile depth 4, rotation = atan2(vy, vx).
  - Effects from events: 'pop' -> spark particles in DRIFTERS[tier].color (one emitter: `this.add.particles(0, 0, TEX.spark, { speed: { min: 60, max: 200 }, lifespan: 350, scale: { start: 1, end: 0 }, emitting: false })`, then `emitter.setParticleTint(color)`; `emitter.explode(6, x, y)`), 'splash' -> an expanding fading circle (graphics + tween on scale/alpha, destroy on complete), 'soak' -> a faint blue expanding ring of radius.
  - Range ring (graphics, depth 5, redrawn each frame): for the selected tower its range circle (COLORS.rangeOk, alpha 0.25 fill); while placing (buildKind set) a ghost at the pointer: the tower image at alpha 0.6 plus its level-0 range ring, coloured rangeOk if `canPlace(world, buildKind, x, y)` else rangeBad.
  - Input (`this.input.on('pointermove' | 'pointerdown', (p: Phaser.Input.Pointer) => ...)`, using p.worldX / p.worldY): pointermove updates the ghost position. pointerdown: if buildKind: move the ghost there; if canPlace -> `placeTower`, push its events, buildKind = null (keep placing if shift is held: `p.event.shiftKey`); if not placeable leave the ghost there (red) so a phone user sees why. Else if a tower is within TOWER_RADIUS of the point -> select it. Else deselect. Touch has no hover, so the tap-to-place path must work alone.
  - Keyboard shortcuts (desktop extras only; everything is also on HUD buttons): 1-4 pick TOWER_KINDS[i], Space starts the wave, Escape cancels/deselects, U upgrade, S sell. Use `this.input.keyboard?.on('keydown', (e: KeyboardEvent) => ...)`.
  - Wiring: in create, `const ui = document.getElementById('ui')!`; `this.hud = createHud(ui, callbacks)` where callbacks: selectBuild(kind) -> buildKind = kind, deselect; startWave -> push startWave(world) events; toggleSpeed -> fast = !fast; upgradeSelected / sellSelected -> upgradeTower / sellTower on selectedId (sell also deselects); deselect; restart -> `this.scene.restart()`. Each callback calls `playUi()`. `this.ach = createGameAchievements(ui)` (create it once per page: store it in a module-level `let` so restarts don't re-create it). `this.events.once('shutdown', () => this.hud.destroy())`.
  - update(time, delta): `const dt = Math.min(delta, 100)`; events = pendingEvents (from callbacks/input) concatenated with `step(world, fast ? dt * 2 : dt)`; clear pending; `playEvents(events)`; `this.ach.handle(events, this.world)`; spawn effects; sync sprites; `this.hud.update({ world, buildKind, selectedTowerId: selectedId, fast })`. If selectedId no longer exists, set it null.
  - On 'won' / 'lost' nothing extra here (the HUD shows the end panel with Restart).

## Contract
- `export class BootScene` (key SCENES.boot) and `export class GameScene` (key SCENES.game) — main.ts imports both.
- Uses, not defines: sim.ts functions, `createHud(parent: HTMLElement, cb: HudCallbacks): Hud` with `HudView { world, buildKind, selectedTowerId, fast }`, `playEvents(events: readonly SimEvent[])`, `playUi()`, `createGameAchievements(ui: HTMLElement | null): { handle(events, world) }`.
- Phaser 4: use only `this.add.graphics/image/particles`, `generateTexture`, `this.tweens.add({ targets, scale, alpha, duration, onComplete })`, `setDepth`, `setRotation`, `setTint/clearTint`, `setAlpha`, `setScale`, `setPosition`, `destroy`. `setTintFill` does not exist in Phaser 4.

## Done when
- `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx tsc --noEmit -p .` shows no errors in src/scenes/*.
- Reading your code: placement works by tap alone (no hover needed), the scene fully resets on restart.

## Out of scope
src/sim/*, src/hud.ts, src/audio.ts, src/achievements.ts, config.ts, main.ts, index.html (other workers / foundation). If you need a new constant, define it at the top of GameScene.ts.
~~~~

## D-hud

~~~~text
Epic: 1, Gnome Pop gameplay
Depends on: none
Issue D: HUD

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, node and npm on PATH, `npm install` already done). Game: `games/gnome-pop` (Phaser 4.2.1 + TypeScript + Vite, a tower-defence game: gnome towers pop "Drifters" (balloons) that float along the Garden Path to the Seed Shed; each drifter that gets through costs Seed Packets = lives).
- Other workers are editing other files in `games/gnome-pop` at the same time. Edit ONLY the files listed under Change. Do not run `npm run build` or `vite build` (writes dist/), do not start a dev server, do not commit or git anything.
- Every file under `games/gnome-pop/src` already exists with its final exported signatures (some are stubs). Keep every exported signature exactly as it is, so other workers' files keep compiling.
- Shared contract files (read, never edit): `games/gnome-pop/src/config.ts` (all tuning: DRIFTERS, TOWERS, ECONOMY, PATH_POINTS, TEX, COLORS, `layerTotal`), `games/gnome-pop/src/sim/types.ts` (World, Drifter, Tower, Projectile, SpawnEvent, SimEvent), `games/gnome-pop/src/sim/path.ts` (`PATH_LENGTH`, `pointAt(dist) -> {x,y,angle}`, `distanceToPath(x,y)`).
- Type-check: `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx tsc --noEmit -p .` (errors in files you don't own may come from workers mid-edit; only yours must be clean).

## Goal
`games/gnome-pop/src/hud.ts` builds the DOM HUD in `#ui`: acorns, Seed Packets (lives), wave counter, the tower shop, Start Wave and speed buttons, the selected-tower panel (upgrade / sell) and the win/lose panel. Works on a phone (touch, 44 px targets) and desktop.

## Read first
- games/gnome-pop/src/hud.ts: the stub with the final types `HudCallbacks`, `HudView`, `Hud`, `createHud`.
- games/gnome-pop/src/config.ts: TOWERS (name, blurb, cost, upgradeCosts, color, levels[n].label), TOWER_KINDS, WAVE_COUNT, COLORS.
- games/gnome-pop/src/sim/types.ts: World (acorns, lives, wave, phase, towers, pops).
- games/gnome-pop/src/sim/sim.ts: use `upgradeCost(tower)` (null at max level) and `sellValue(tower)`; they're final.
- games/gnome-pop/index.html: layout. `#ui` is a 260 px right-hand sidebar in landscape and a bottom strip (max 45% of the height, scrolls) in portrait. Safe-area padding is already on body.

## Change
- games/gnome-pop/src/hud.ts: implement `createHud(parent, cb)`, keeping all exported types and signatures.
  - Append ONE root `div` (class `gp-hud`) to `parent`; never restyle or hide `parent` itself. Inject one `<style>` element (id `gp-hud-style`, only once) with all CSS, scoped under `.gp-hud`. `destroy()` removes the root (leave the style).
  - Sections, top to bottom:
    1. Stats row: "🌰 {acorns}", "🌱 {lives}" (Seed Packets), "Wave {wave}/{WAVE_COUNT}". For the acorn icon use `prefabIconElement('acorn', '🌰', 20)` from `@lawn/prefabs` (returns an HTMLElement: an <img> or an emoji fallback); call it once at build time.
    2. Shop: one button per TOWER_KINDS entry (data-kind) showing a colour swatch (TOWERS[kind].color circle), name and cost. Disabled look (opacity .45) when acorns < cost or phase is won/lost. Active outline when `view.buildKind === kind`. Click: `cb.selectBuild(view.buildKind === kind ? null : kind)`. Tooltip text = blurb as a small second line (no hover-only info).
    3. Hint line: while placing: "Tap the lawn to place {name}. Not on the path." plus a Cancel button (cb.selectBuild(null)); else hidden.
    4. Selected tower panel (when selectedTowerId matches a tower): name, "Level {level+1}/3", "Pops {pops}", Upgrade button "{next level label} — {cost} 🌰" (disabled if unaffordable; shows "Max level" when upgradeCost is null), Sell button "Sell +{sellValue}", Close (cb.deselect()).
    5. Controls: big "Start wave {wave+1}" button enabled only in phase 'build' (cb.startWave), and a speed toggle showing "▶ 1x" / "▶▶ 2x" (cb.toggleSpeed).
    6. End panel (phase 'won' or 'lost'): a fixed overlay centered on the screen (position fixed, z-index 20, inside the root): "The Seed Shed is safe!" with "{pops} Drifters popped" for won, "The Drifters took every Seed Packet." with "Reached wave {wave}" for lost, and a Restart button (cb.restart).
  - Every button: min-height 44px, min-width 44px, `touch-action: manipulation`, real <button> elements, readable 15-16 px text, colours from a warm garden palette (dark green panels #24361b, cream text #f3f0e0, accent #ffd54f).
  - Portrait layout: in `@media (orientation: portrait)` lay the shop out as a 4-column grid, put stats in one row, keep everything visible within ~45% of the screen height (it may scroll).
  - `update(view)` is called every frame: compute a small state key (acorns, lives, wave, phase, buildKind, selected tower id/level/pops, fast) and return early when it hasn't changed; only then rewrite text/disabled/classes. Never rebuild the DOM per frame.
  - Event listeners are added once at build time; they read the latest view stored in a closure variable.

## Contract
```ts
export interface HudCallbacks { selectBuild(kind: TowerKind | null): void; startWave(): void; toggleSpeed(): void; upgradeSelected(): void; sellSelected(): void; deselect(): void; restart(): void; }
export interface HudView { world: World; buildKind: TowerKind | null; selectedTowerId: number | null; fast: boolean; }
export interface Hud { update(view: HudView): void; destroy(): void; }
export function createHud(parent: HTMLElement, cb: HudCallbacks): Hud
```

## Done when
- `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx tsc --noEmit -p .` shows no errors in src/hud.ts.
- The CSS keeps every button >= 44 px and the HUD readable at a 390x844 portrait phone and an 844x390 landscape phone (reason about it from the CSS; you can't run the game).

## Out of scope
index.html, main.ts, scenes, sim, audio.ts, achievements.ts (other workers).
~~~~

## E-audio-ach

~~~~text
Epic: 1, Gnome Pop gameplay
Depends on: none
Issue E: sound effects and achievements

## Environment
- Repo root: /home/user/lawn-gnome-panic (Linux, node and npm on PATH, `npm install` already done). Game: `games/gnome-pop` (Phaser 4.2.1 + TypeScript + Vite, a tower-defence game: gnome towers pop "Drifters" (balloons) that float along the Garden Path to the Seed Shed; each drifter that gets through costs Seed Packets = lives).
- Other workers are editing other files in `games/gnome-pop` at the same time. Edit ONLY the files listed under Change. Do not run `npm run build` or `vite build` (writes dist/), do not start a dev server, do not commit or git anything.
- Every file under `games/gnome-pop/src` already exists with its final exported signatures (some are stubs). Keep every exported signature exactly as it is, so other workers' files keep compiling.
- Shared contract files (read, never edit): `games/gnome-pop/src/config.ts` (all tuning: DRIFTERS, TOWERS, ECONOMY, PATH_POINTS, TEX, COLORS, `layerTotal`), `games/gnome-pop/src/sim/types.ts` (World, Drifter, Tower, Projectile, SpawnEvent, SimEvent), `games/gnome-pop/src/sim/path.ts` (`PATH_LENGTH`, `pointAt(dist) -> {x,y,angle}`, `distanceToPath(x,y)`).
- Type-check: `cd /home/user/lawn-gnome-panic/games/gnome-pop && npx tsc --noEmit -p .` (errors in files you don't own may come from workers mid-edit; only yours must be clean).

## Goal
Gnome Pop has generated sound effects for its sim events, and five achievements with gnome gear rewards that unlock from those events.

## Read first
- games/gnome-pop/src/audio.ts and games/gnome-pop/src/achievements.ts: stubs with final signatures.
- games/gnome-pop/src/sim/types.ts: the `SimEvent` union and `World` (pops, wave, phase, towers with level, leaksThisWave).
- games/sample-dodge/src/audio.ts: the WebAudio `tone()` pattern to copy (one lazily created AudioContext, oscillator + gain envelope, everything in try/catch).
- packages/achievements/README.md and packages/achievements/src/catalog.ts (look at existing entries, e.g. the incregnomtal ones), packages/achievements/src/tracker.ts (`createAchievementTracker({ game, ui })` -> `unlock(id)`, `increment(id, by)`, both async).

## Change
- games/gnome-pop/src/audio.ts: implement `playEvents(events)` and `playUi()`.
  - pop: short high "pip" (square/triangle, 0.05 s), pitch rising with tier (e.g. 600 + tier * 120 Hz, random ±40), at most one per 35 ms (skip the rest).
  - fire: very quiet soft click, at most one per 90 ms. splash: low thump (noise-ish: sawtooth 120->40 Hz, 0.2 s). soak: a quick filtered-ish hiss (high sine sweep down, low volume).
  - leak: sad descending two-tone. place / upgrade: rising chirps (upgrade higher). sell: coin jingle. waveStart: two-note horn. waveEnd: three-note up arpeggio. won: short fanfare. lost: long falling tone.
  - `playUi()`: tiny tick. Everything wrapped so audio never throws. Keep volumes low (<= 0.12).
- games/gnome-pop/src/achievements.ts: implement `createGameAchievements(ui)` using `createAchievementTracker({ game: 'gnome-pop', ui })` from `@lawn/achievements`. `handle(events, world)` (sync; fire-and-forget the promises with `.catch(() => {})`):
  - `gnome-pop-first-wave` "First Pop Wave": a 'waveEnd' with wave 1.
  - `gnome-pop-clean-ten` "Not One Packet": clear waves 1-10 without any leak: track a local flag `leakedEarly` set on any 'leak' while world.wave <= 10; unlock at the 'waveEnd' of wave 10 if !leakedEarly. Reset the flag when a 'waveStart' with wave 1 arrives.
  - `gnome-pop-big-float` "Down Comes the Big Float": a 'pop' with tier 6.
  - `gnome-pop-max-gnome` "Fully Fired": an 'upgrade' with level 2.
  - `gnome-pop-popper` "Ten Thousand Pops": counted, `target: 10000`; batch pops: count 'pop' events in the frame and call `increment('gnome-pop-popper', n)` at most once every 2 seconds with the accumulated count (keep an accumulator).
  - `gnome-pop-win` "Seed Shed Saved": the 'won' event. exclusive reward.
- packages/achievements/src/catalog.ts: add a `// ---- Gnome Pop ----` block with those six AchievementDefs (`game: 'gnome-pop'`, `gameTitle: 'Gnome Pop'`, plain short descriptions). Each gets a `reward: { slot, prefabId, label }` using a prefab no other achievement in catalog.ts uses (grep `prefabId:` in catalog.ts to see the used ones) whose `uses` include the matching tag (`wear-head`, `wear-back`, `wear-neck`, or `hold` for slot 'hand'); browse `packages/prefabs/src/catalog/*.ts` (`grep -n "wear-head" packages/prefabs/src/catalog/*.ts` etc.). Prefer garden/balloon/water/acorn-flavoured items. `gnome-pop-win` gets `exclusive: true` and must use a prefab no achievement uses. Use `target: 10000` on the popper. Do not add new prefabs unless nothing fits (if you must, follow packages/prefabs/README.md and run `npm test -w packages/prefabs`).
- Do not edit games/gnome-pop/package.json (it already depends on `@lawn/achievements`).

## Contract
```ts
// audio.ts
export function playEvents(events: readonly SimEvent[]): void
export function playUi(): void
// achievements.ts
export interface GameAchievements { handle(events: readonly SimEvent[], world: World): void }
export function createGameAchievements(ui: HTMLElement | null): GameAchievements
```

## Done when
- `cd /home/user/lawn-gnome-panic && npm test -w packages/achievements` passes.
- `cd games/gnome-pop && npx tsc --noEmit -p .` shows no errors in audio.ts / achievements.ts.

## Out of scope
Every other file in games/gnome-pop; other games' achievements.
~~~~

## After epic 1 (planner)

- Balance pass with a headless greedy bot (places 12 gnomes in a fixed order, then upgrades): the first tuning was won with
  no leaks by a bot that never upgraded past level 1. Now: start 500 acorns, wave bonus 50 + wave, faster Drifters,
  Bunch hp 10, Big Float hp 250. A bot that upgrades to level 2 wins with 99 lives; one that stops at level 1 loses
  to The Big Float in wave 20.
- Landscape phones: the HUD puts the wave controls first and drops the shop blurbs under 520 px height, so nothing needs scrolling.
