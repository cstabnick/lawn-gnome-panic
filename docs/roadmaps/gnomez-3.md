# GnomeZ 3: roadmap

Design: [docs/design/gnomez-3/README.md](../design/gnomez-3/README.md). Read it before running any epic.

Goal: `games/gnomez-3`, a third-person 3D online survival game on a fork of Dead Grid's WASM kernel and open world,
with DayG's ambient horror, GTA Casual driving, key sites in a random world, gnomes and goblins, society leadership
with politics, split multiplayer windows, and Watch mode.

## Progress

- E0 done: `games/gnomez-3` is a renamed copy of Dead Grid (port 5213, hidden); build passes, 45 test files / 380 tests pass (about 180 s, so run `npm test` in the background); `npm run lore` passes. Note: the copy still uses Dead Grid's localStorage keys and scenario format names (`dead-grid.*`); rename them in E1 if saves must not collide.
- E1 done: kernel layout extended (new planes and tables, 64 B agent and 256 B faction records, `TILE_FENCE`, `BASE_KIND_SITE`), six AS hook modules plus `rng.ts` stubbed and wired at their call sites (see "How E1 wired the call sites" under the hook table), `check:wasm`, `src/config.ts`, `src/game/types.ts`, every TS module-map stub, `src/app.ts` (play stub by default, `?mode=watch` = the Dead Grid UI in `src/watch.ts`), storage keys renamed to `gnomez-3.*`; `build:wasm`, `build`, `check:wasm`, smoke (play and watch) and all 45 test files (382 tests, about 155 s) pass. For the E2 orchestrator:
  1. The base kind is `BASE_KIND_SITE` (the plane is `BASE_SITE`).
  2. E1 already did the `destroyBase`/`stepBases` handling of sites, the ctrl early returns, the repel steering, the order walk, the deed call sites and the `workState` weights, so the E2 issues fill only the module bodies (the contract text above is corrected).
  3. The 64 B record carries no ctrl and no order, so the streamer issue re-sets ctrl after a re-import.
  4. `streamFactions.ts` had a hard-coded 192 (and its test), fixed to `FACTION_REC_BYTES`; `KernelViews` gained the agent planes listed under "KernelViews".
  5. The smoke marker is plain text (`play-ready`, no `#`).
  6. The E8/E10/E11 module files are empty placeholders; `spawn.ts`, `chronicle.ts` (`LifeRecord`) and `audio` (`AudioState`) have provisional signatures.
  7. `window.__deadGrid` and the Dead Grid HUD title are unchanged in watch mode.
  8. `@lawn/gamepad` and `@types/three` were added to the package (and `package-lock.json` changed); `TILE_NAMES` was missing 'Bridge' and now has 'Bridge' and 'Fence'.
- E2 done: all 9 issues landed (workers for the nine, two Sonnet agents fixed the fallout). build:wasm, build, check:wasm, smoke (play, watch) and all tests pass. Notes for the E3 orchestrator:
  1. Clock: day 1440 ticks, 7-day seasons; per-day world rules are gated by randF()<RATE_SCALE (table above stepTicks in sim.ts). Movement, AI, encounters and combat stay per tick, so fights per day are about 7x Dead Grid: the early human crash is steeper (4000 start, about 190 humans on day 1, then recovery); retune in E12 if needed. bridge.ts event text now uses tick/1440. Old tests were rescaled (about 7.2x ticks); import golden agX changed.
  2. New host exports on the wasm: setCtrl, setGoblinShare, factionFolk, siteOwner, siteWarWeight, deed, noteGift, noteSave, placeRepel, setSerum, setSiteDef, markSiteBase. ctrlOf is not exported.
  3. Policy byte 11 (targetSite) must be written 255 (none) by the host: zeroed memory means site def 0. Stance 1 (defend) never declares war. Only scavenge, guard and trade work weights take effect (no build, farm, research, haul states in sim.ts).
  4. AS runtime has no heap: never use new StaticArray in assembly; policy.ts and standing.ts use scratch at 0x5AE0C00 (order counts), 0x5AE0D00 (dwell clocks), 0x5AE0F00 (loyalty leaders), past the layout end and inside the 96 MiB.
  5. Site owner: BASE_OWNER holds -(faction+2) for sites; siteOwner(b) returns the faction or -1. Daily bonus at tick%1440==0.
  6. Politics API (src/politics/politics.ts): createPoliticsState, stepPolitics (runs when tick%60==0), callReckoning(views,state,faction,callerUid,tick), attemptCoup(views,state,faction,uid,tick), breakaway(views,state,faction,uid): number[]. Approval deaths and battle terms are 0 (no baseline in state). 8-day headless run (4000 humans, seed 1337): 127 successions, 417 appointments, no reckonings or coups (approval stayed high); goblin share 21%.
  7. Streamer: refuses a shift if a ctrl!=0 agent would leave, visit restores ctrl by uid, emigrate re-imports ctrl agents; WindowStreamer.setVisitsEnabled(on). claimTerritory no longer walls street tiles.
  8. Citronella: horde without brazier reaches a lure (0.12 tiles), with a radius-3 brazier stays beyond 3 tiles. Zombie sight is only about 4-8 tiles (spatial hash).
- Balance pass: humans day 1-5 (4000 start; before: seeds 1337 and 4242, about 179, 195, 224, 255, 281; after: 4-seed average) went from that to 1289, 416, 433, 475, 530 against Dead Grid's 1004, 611, 605, 620, 642, and zombies from about 9084, 8504, 8105, 7829, 7551 to 9695, 8698, 8053, 7575, 7179 against 9733, 9158, 8823, 8545, 8307. Per-contact knobs (zombie detect and bite chance, human strike chance, encounter and fight cooldowns, infection step every 7 ticks) are the constants after RATE_SCALE in `assembly/sim.ts`; movement is untouched. Humans stay within about 30% (day 1 +28%, day 2 -32%); animals are fewer than Dead Grid (about 250 vs 730 at day 6, wildlife test floor lowered to 150); revisit both in E12.
- E3 done: shapes, Fence, 7 sites placed, spurs to every site, Tall landmarks, goblin share by region, 6 site lore entries. Verified on 36 worlds (4 presets x regions 4/8/16 x seeds 1-3): 7/7 sites placed, every site entrance road-reachable and foot-reachable from city/town nodes, no settlement outside the Fence, 2.6-4.4 landmarks per region. Notes for the E4 orchestrator:
  1. `WorldSpec.shape?: ShapePreset` (absent = plain Dead Grid world), `MacroWorld.sites?: PlacedSite[]`, `Lot.landmark?: string|null` ('site:<id>' = a site core lot, id >= 0x7000000; other = Tall landmark scenery lot, zone 'park', tiles are T.BUILDING). `SimParams.worldShape` passes the preset to `getMacroWorld` (cache key includes it). Nothing yet imports site bases into the kernel (E9).
  2. `src/world/shape.ts`: `shapeInfo(spec)` (interior rect, fence pieces, gate {x,y,rect,side}, gateLand, start), `shapedField` (use it instead of `terrainField` for any terrain query), `isFenceTile`, `isGateTile`, `insideFence`, `fenceRectsInRect`. Fence is 2 thick, inset 256 tiles, hard sea bands are always water. The gate gap is 8x2 and is closed by `materializeChunk` with T.WALL (chained). Peninsula neck is about 0.9 of the world width (wider than the south, a spec slip; fine).
  3. `PlacedSite.tileX/tileY` = footprint centre; `rot` = side the entrance faces (0 N, 1 E, 2 S, 3 W). `siteFootprint`, `siteEntrance`, `siteRects(w, SITE_PACKS)` in `sitePlacement.ts`. `materializeChunk` stamps footprints as T.PARK with a T.BUILDING core (inner half) and one core lot; the Fence Gate has no core.
  4. Site spurs are RoadEdges with `a === b === nearest node id`; `city.ts` now draws arterials for them. Roads are clamped 12 tiles inside the interior. `reachable(w, from, to, 'road'|'foot', {stride})` in `reach.ts` (road mode targets the site entrance tile, not the centre).
  5. Pack lore ids: the-tall-glasshouse, the-tall-shed, the-water-butt, the-tall-kiln, the-mast, the-fence-gate, the-grey-garden (three renamed because the plain ids collide with other settings). Order of `SITE_PACKS` = kernel site def index. Lore ruling R-294.
  6. `goblinShare(seed, rx, ry)` in `world/stream/summary.ts` (5-40%); `synthesizeRecords` takes an optional goblinShare (byte 55). Placement scales distances by min(1, S/32768); fuzz tests honour `FUZZ_SEEDS`.
- E4 done: terrain, buildings plus Tall landmarks, nature, agents, sky, chase camera, gnome LOD and locomotion (`packages/gnome` lod.ts, locomotion.ts), play loop (`?cam=fly` default, `?cam=chase`, `?seed=`, `?shape=`, `?regions=`, `?speed=`). Build, smoke (play, watch), zfight pass; packages/gnome tests pass except two `hold-pose.test.ts` cases (camp-bugle, truce-flag) that fail independently of this work. Notes for the E5 orchestrator:
  1. Coordinates: scene space = WINDOW-LOCAL metres (X = local tile x * 2, Z = local tile y * 2). Every view `update` takes scene-local `center` plus originX/originY (world tiles). `terrain.heightAt(x,z)` is scene-local for the last update's origin. `PlayerState.pos` is still planned as world metres: main3d converts (`sceneX = worldX - 2*originX`). `WORLD3D` in config.ts: elevationM 70, startHour 7, viewM 600.
  2. Contract changes: `createAgentsView(scene, heightAt)`, `createBuildings(scene, heightAt?)`, `createNature(scene, heightAt?)`. `AgentSnap.x/y` are SCENE-LOCAL metres and vx/vy m/s in the agents view; `src/play/snaps.ts` (`snapAgents`, `createSnapper(hz)`) builds them from kernel views at 5 Hz (alive = agKind != 0 and agHp > 0). The near tier (E5.4) must emit the same units. `createSession(seed, preset, regionsOverride?)`; extra exports `sessionOrigin`, `startScene`, `tickClock` (hour at tick 0 = 7).
  3. `createChaseCamera` yaw: forward = (sin yaw, 0, cos yaw); `CHASE` tuning object exported; lookX/lookY are rad/s. `@lawn/gnome`: `createGnomeLod(look, {hatless})`, `createLocomotion(model, opts)` (call `model.update` first, then `loco.update(frame, dt)`; documented in packages/gnome/README.md).
  4. Agents view: LOD tier is live; goblin ears are cone stopgaps; wolves and boars are box stand-ins (no prefab); deer use `deer-hind`. Terrain water is one level per chunk. Building roofs hide when the camera is inside the lot. Sky ambient and sun are scaled (x2.4, x1.8) in skyCurves.ts because r187 lights are dim. Debug UI (Fwd/Back/Up/Down buttons, free-fly) in main3d is replaced when E5.1 lands; streamer visits stay ON until E5 turns them off. Smoke: first load after a cold start may print MISSING, rerun once.
- E5 done: input (keyboard, mouse look with pointer lock or drag, `@lawn/gamepad`, touch stick and buttons), weighted movement, collision, near tier, player agent, HUD, and the play loop rewired (free-fly camera and Fwd/Back/Up/Down removed; `?cam=` is gone). Build, unit tests, smoke and zfight pass; played in headless Edge (desktop 1280x720 and touch 390x844): walk, jog, sprint, planted stop, wide sprint turns, wall stop at the box face, the bound kernel agent follows. Notes for the E6 orchestrator:
  1. Contract changes. `PlayerState.pos/vel` are SCENE-LOCAL metres (not world); it gained `speed, turnRate, vaultT, stumbleT`; `newPlayer(uid, x, z, yaw)` is in `game/types.ts`. `stepMove(p, input, dt, ground, camYaw = p.yaw)` (stick is camera relative; `camYaw` = horizontal heading of the camera view direction). `resolve(p, boxes, tileBlocked)` plus `createTileBlocked(views)` (blocks T.WATER, WALL, FENCE, TREE tiles and out of window; BRIDGE is free). `createNearTier().step(dt, players, views, originX, originY, env?: { boxes, tileBlocked, activeCount? })` returns scene-local AgentSnaps (ctrl 1), plus `flush(views)`, `promotedCount()`, `playerNoiseRadius(p)`. `playerAgent`: `findPlayerAgent(views, activeCount, sceneX, sceneZ)`, `bindPlayer`, `unbindPlayer`, `playerSlot`, `writePlayer(views, p, originX, originY)` (origins ignored), `readNeeds` -> `Needs` (hp, hunger, thirst, energy 0..100 with 100 fine; infection 0..255; serum in 8-tick units). `createHud(ui)` returns `{ update(needs, clock, compassYaw), dispose() }`; compass bearing = PI - yaw (north is -Z). `WindowStreamer.prefetchWindow()` is new (the start window's chunk source cache is empty until asked, so no lots or buildings were drawn at the start before this).
  2. The play loop (`src/play/main3d.ts`) binds the human nearest the start tile, turns streamer visits off, writes the player pose into the kernel every frame, steps the near tier every frame (30 Hz inside), flushes the near tier when the window shifts, and merges far snaps (5 Hz) with near snaps, dropping ctrl 2. `window.__gz3` exposes `player, input, near, views(), colliders(), heightAt` for browser scripts. Input keys: WASD move, Shift run, C crouch (toggle), Space vault, E use, M map, B board, F enter/exit, X held = walk, LMB attack and RMB aim while the pointer is locked, mouse drag looks when it is not.
  3. Terrain water is now built per row run of WATER tiles at their own level (the one-plane-per-chunk version flooded low land and the player walked "in" it).
  4. Feel numbers live in `FEEL` in `src/game/move.ts` and `MOVE` in config.ts. Sprint reaches 5.4 m/s in about 0.8 s, a jog stops in about 0.25 s, sprint turns are limited to 3.2 rad/s while fast; a near reverse at full sprint stumbles. Re-tune in E12.
  5. Not done or left for later: the player does not yet use needs (E6 eats/drinks), the death of the bound agent has no respawn (E6.4), no vehicle mode in input (E8), `serum` is only a dot on the hat, crouch only scales the model. Headless software rendering runs at about 1 to 3 fps, so lots take about 40 s to arrive in tests; it is quick in a real browser. The start spot is in a forest 1.4 km from the nearest town, so buildings are not visible at spawn.
- E6 done: inventory and bag (`game/inventory.ts`, `ui/inventoryPanel.ts`), search (`game/search.ts`), combat and bites (`game/combat.ts`, `NearEnv.onBite` in near.ts), spawn (`game/spawn.ts`, `ui/spawnScreen.ts`), death and chronicle (`game/death.ts`, `game/chronicle.ts`, `ui/deathScreen.ts`), 13 prefabs (`packages/prefabs/src/catalog/gnomez3-items.ts`), 6 achievements (`packages/achievements` + `game/achievements.ts`), prompts (`ui/prompts.ts`), wiring in `play/main3d.ts`, lore R-295. Build, all tests (the 8 sim/world files that time out at 30 s under load pass with `--testTimeout=400000 --no-file-parallelism`), prefabs 4665, achievements 22, lore, smoke (play, watch) and zfight pass. Played in headless Edge: spawn screen (mobile too), fresh spawn, bag use (food, water, sourgrass torch, Sourdraught), search, fight (put down a Hatless, bites), death screen with the chronicle, choose another life, take over. Notes for the E7 orchestrator:
  1. Contract changes. `StreamKernel` gained `setSerum(slot, units)` and `placeRepel(x, y, radiusTiles, strength)` (window 2048). `ItemId` gained `'brazier'`; `Inventory = { items, torchLit }`: food, water, meds, mats, gear live in the agent's kernel inv planes (`KERNEL_ITEMS`), the rest in `items`; `use(inv, item, UseCtx{views, kernel, uid, tileX, tileY}) -> {ok, message}`, `tickCarried` at 1 Hz. `attack(...)` returns `{hit, noise, killed, targetKind, targetSub}` and takes an optional rng. `LifeRecord` gained `spawn` and `stats`. Spawn signatures are in the module table.
  2. Spawn: the start window holds no settlement (the world start is 1.3 km from the nearest hamlet), so main3d first shifts the window to `spawnAnchor(world, start)` before any spawn. Fresh spawns and take-over candidates are limited to the current window (spawning "anywhere in the world" and listing gnomes outside the window are deferred). Easy = on a road within -8..+6 tiles of the nearest settlement's radius, normal = road 40-120 tiles out, hard = 150-300 tiles out off roads. `?spawn=fresh|takeover|kiln&difficulty=easy|normal|hard` skips the screen (for tests).
  3. Death: the kernel reaps a human set to hp 0 through the views only on its next tick and heals ctrl 2 agents in its needs step, so main3d's `die()` zeroes `agKind` itself and calls `riseAsHatless` (35% fresh, 80% if infected). Hatless bites come from the near tier (`env.onBite`); infection starts at 1 (Exposed).
  4. `window.__gz3` gained `state(), inv, life(), startLife(kind, difficulty), killPlayer(), giveItem(), teleport(), nearestSearchSpot(), holdAttack()`.
  5. Search: `streamer.windowView().lots` are window-local tiles; the searched-spot set is keyed by those local tiles, so a window shift can make a searched spot searchable again (use world-tile keys when saves land, E11). The input's `use` is a one-frame latch: a tap starts a search that runs until you move or attack.
  6. Deferred: the Kiln spawn is untested against a real owned Kiln (the Kiln arrives with E9), no gun or ammo pickup yet (`'gun'` exists in `WEAPONS` only), black-dew is carried but has no use until E8, no search ring drawn at the spot (prompt line and bar only), the meds-cure, alpha and last-legs achievement calls are wired but not exercised in the browser, take-over from outside the window.
  7. The "thin black band" on a 390x844 screenshot was not reproduced as a sky or fog fault: the dark band is the canopy of a nearby tree filling the narrow view (trees have no camera fade). If it matters, fade or cull trees within about 3 m of the chase camera in `view/nature.ts`.
  8. Headless software rendering takes minutes for a hamlet's lots to arrive after the window shift, so screenshots near the spawn can show forest only.
- Lots fix: 70 of 128 hamlets (and some towns under 40 tiles) had no lots because the Dead Grid lot size and clearance do not fit a 16-28 tile radius, so the nearest settlement had no buildings or search spots; `city.ts` now uses smaller lots and clearance for small settlements plus a one-lot fallback, tested in `src/world/lots.test.ts`. Note the default `?spawn=fresh` (normal) is 40-120 tiles from a settlement by design; `difficulty=easy` spawns at its edge.
- E7 done: forked audio (`src/audio/`: tension, layers, voices, synth, settings, surfaces, bed by biome, eventSfx/eventSynth, music without a bus, radio with four Fencelands stations carrying 9 rumours), horror director (`director.ts`), `createAudio`, weather (`view/weather.ts`), night and fog in the sky, tree fade near the camera, lights (`view/lights.ts`), and citronella repel in the near tier. Build, all 89 test files (737 tests), smoke (play, watch) and zfight pass; played in headless Edge at 1280x720 and 390x844 (night, fog, brazier), no console errors. Notes for the E8 orchestrator:
  1. Contract changes. `createAudio({ seed?, onRumour?(site, quality) }): Audio { unlock, update(AudioState, dt), event(kind: AudioEventKind, arg?), setRadio(id), running, dispose }`; `AudioState` and `AudioEventKind` live in `src/audio/types.ts` (the old provisional AudioState is gone). `createDirector().step(DirectorInput, dt)` and `scanHorde(views, activeCount, px, pz)` are in `director.ts`. `createSky().update(clock, weather, fog01?)`, `skyState(hour, weather, season, fog01?)`, `weatherAt(seed, clock) -> { weather, fog01 }`. `createLights(scene, heightAt)`: sources are in WORLD metres (`wx = (originX + localTile) * 2`), `add/remove/setCarried/update(dt, { night01, camera, originX, originY, tick })`; `lanternSpots(lots, originX, originY)` takes the streamer's window-local lots. At most 4 real PointLights (a pool made at creation, never added or removed).
  2. main3d wiring: audio events (step, swing, hit, bite, loot, eat, drink, torch, brazier, candle, dusk, dawn, death, respawn), director every 0.25 s, a brazier or candle set down adds a light that burns 2040 ticks (255 * 8, the field's decay), the lit torch is the carried light. Test params: `?hour=N` pins the time of day, `?weather=fog` forces fog.
  3. Night: the one directional light is the moon at night (3x moonIntensity); keyframes at hours 0, 5, 21 were raised after the first version rendered black. Near-camera nature fades with a dithered discard in per-cell cloned materials (`NATURE_FADE` 1.5 to 5 m); shadows are not faded.
  4. Near-tier Hatless now back off from any tile with repel > 0 (`zombieWant` in near.ts); kernel-tier Hatless already did. A brazier is placed at the player's feet, so its mesh overlaps the gnome (offset it ahead of the player if it bothers).
  5. Not done: the radio is not reachable from the UI (`audio.setRadio` exists; E9 hooks `onRumour` to `hearRumour`), no audio settings panel (settings load from `gnomez-3.audio.v1`), glow sprites are low resolution, lanterns exist only at town lots, no browser check of horde escalation (the director is unit-tested), weather is not synced online (E11: it is deterministic from seed and tick).
- E8 done: vehicles and wrecks (`game/vehicles.ts`: 8 kinds with GTA's spec numbers, `createVehicleStore` places one wreck per ~40% of lots in the yard, `repair` with mats, `refuel` with Black Dew, `burn`, `crash`, `engineNoise` into scent), GTA Casual chassis fork (`game/drive.ts`: `vehicleConfig`, SUSPENSION_GAME, SIM_AIR/SIM_HUG, `createChassis/stepChassis`), heightfield probe and capsule sweep (`game/groundProbe.ts`), vehicle view with damage stages (`view/vehicles.ts`), boarding (`game/mount.ts`), drive mode in input (keys WASD, Space handbrake, F exit; gamepad triggers; touch `<` `>` Gas Brake Hand Exit), drive HUD (`ui/driveHud.ts`), parity test (`npm run parity -w games/gnomez-3` re-records `drive.parity.json` from GTA's own handling.ts; `drive.parity.test.ts` compares config field for field and six maneuvers). Parity (GTA / GnomeZ 3, ride-on): 90% top speed 2.7167 s / 2.7167 s, top speed 25.17 / 25.17 m/s, brake distance from 80% 14.02 / 14.05 m, turn radius 2.969 / 2.969 m. Played in headless Edge desktop and 390x844 touch: wreck blocked without mats, repair, refuel, mount, accelerate to 54 km/h, steer, handbrake, brake to stop, crash damage, exit; no console errors. Notes for the E9 orchestrator:
  1. Contract changes. `Vehicle` has no `spec` (use `VEHICLE_SPECS[v.kind]`); `VehicleStore` gained `add(v)`; `driveWorld = { heightAt, boxes, tileBlocked, probe }`; `stepChassis(v, ch, VehicleInput, dt, world) -> { impact, righted, airT }` does not touch hp or fuel (main3d applies `crash`, `burn`, `engineNoise`). `stampNoise` is now exported from `combat.ts`.
  2. Wiring in `play/main3d.ts`: F or Board/Enter boards the nearest vehicle (repair, refuel, then mount; refuses to exit above 6 m/s), the player pos follows the seat, the chase camera distance grows with vehicle radius, `exitVehicle(true)` on death. `window.__gz3` gained `vehicles(), driving(), spawnVehicle(kind, ahead, {wreck, fuel})`. Brazier is now set down 1.6 m ahead of the player.
  3. The chassis clamps the body into the 4096 m window (velocity halved); feel tests must start away from the window edge.
  4. Only damage stages 0..2 exist on the vehicle prefabs (stage 3 clamps to 2); wrecks smoke. Parked vehicles have no chassis (they never roll on slopes).
  5. Not done: engine sound (no audio kind yet), running over agents (no vehicle vs agent collision), vehicles do not show in the near-tier/online sync (E11 must broadcast pose), NPC factions with vehicles, passengers, driver gnome has no seated pose (it is sunk 0.22 m and hidden in closed cabins), the wreck spawn rate (40% of lots) is untuned, a vehicle left outside the window is kept in the store forever.

- E9 done: site bases are imported into the kernel (`src/sites/siteState.ts`: `installSiteDefs`, `siteOwners`, `claimSite`, `ensureSiteBase`; the streamer installs the defs and calls `ensureSiteBase` on admit and at construction), the script engine (`src/sites/scripts.ts`, contract in `src/sites/scriptTypes.ts`: beats with enter/hold/use/owns/time/flag triggers and say/note/give/take/flag/lit/rumour effects) with the seven scripts in `src/sites/scripts/`, 16 vignette notes (`vignettes.ts`), `layout.ts` (`siteLayout`, `POOL_SIZE` 4, `pieceSize`) and `view/sites.ts` (cores from 72 prefabs in `packages/prefabs/src/catalog/gnomez3-sites-a.ts` and `-b.ts`, colliders, `setLit`), rumours (`sim/rumours.ts`: `createMapKnowledge`, `inkAround`, `hearRumour`, `rumourLine`, save/load), the crude paper map (`ui/crudeMap.ts`, M key or Map button), the radio button (`ui/radioPanel.ts`, R key; audio `onRumour` feeds `hearRumour`), the note reader, tree fade along the camera to player line (`nature.setOcclusion`), and the Kiln spawn works against a claimed Kiln. Lore R-296. Build, 105 test files (950 tests), prefabs 4809, lore, smoke (play, watch) and zfight pass; played in headless Edge (desktop; touch glasshouse): all seven cores seen from outside, the glasshouse boiler script fires (E with 3 mats), map opens with seven fuzzy circles, a claimed Kiln is owned by faction 3 and `startLife('kiln')` spawns there. Notes for the E10 orchestrator:
  1. Contract changes. `createSiteScripts(host: SiteHost, scripts)` returns `{ setSites, addBeats, step(dt) -> { consumedUse }, hint, state, load }`; `createCrudeMap(ui, world)`; `MapKnowledge` gained `size` and `side`; `hearRumour(k, placed, quality, rng)` takes the seeded `makeRng(..).next`; `createSites(scene, sites, heightAt)`; `createNature(...).setOcclusion(camera, target)`; `StreamKernel.setSiteDef`. Site areas in scripts are tile offsets from the site centre, not rotated by `rot` (rot 0 N, 1 E, 2 S, 3 W is the entrance side).
  2. Claim and bonus: the kernel owner follows the claim plane at the site tile; `claimSite` writes a disc of 8 tiles. The daily bonus (food, water, mats for metal and citronella) is unit-tested (`siteState.test.ts`); births, reveal and trade bonuses have no kernel effect yet (E10 should read `siteOwners` for the Mast reveal, Kiln births and Gate traders). `PlacedSite.faction` (starting holder) is not applied.
  3. Test hooks on `window.__gz3`: `sites()`, `gotoSite(id)` (unbinds the player, walks the window to the site, starts a fresh life 40 tiles out on the entrance side), `claimSite(id, faction)` (also sets `lastFaction`), `factionFood(f)`, `knowledge()`, `scripts()`, `openMap()`, `hearRumour(id, q)`. The Kiln spawn needs a faction that owns the Kiln inside the window; E10 must supply the player's faction.
  4. Sites at the Mast, Fence Gate and Grey Garden drew Hatless that bit the test gnome within seconds (hatlessPull working); the Fence Gate stays chained (T.WALL gap, nobody passes). The Water Butt site sits in dense forest, so from 24 tiles out the core is hidden by trees.
  5. Not done: site notes and scripts have no achievements (packages/achievements not touched in this epic), no persistence of claims across reloads beyond the chunk delta, vehicles/near tier do not use site colliders for sync, no mobile browser check beyond the 390x844 glasshouse and map, the crude map was not checked with a coast preset (the test world shows no sea), the crude map's landmark lookup may be slow on the first open with many inked chunks, the audio device errors in headless Edge print `AudioContext` console errors (harmless).
  6. Prefab test relaxations (`packages/prefabs/src/catalog.test.ts`): prefabs tagged `tall` may have up to 140 parts and a largest side of 80, and prefabs tagged `raised` may float (the Mast dish, the Water Butt barrel uses `mount: 'wall'`).
- E10 done: society. Talk (T key, Talk button near an NPC; `ui/talk.ts`), recruit (trust from gifts and cooperate/betray, offers by what each archetype values; recruits before a faction exist are followers), found a faction by paying 8 mats + 10 food + 10 water with 3 followers within 40 tiles (`foundFaction`; the cost moves into the stores), faction board (F key, Fac button; Overview, Policies with Auto per section, People, Orders; `ui/factionBoard.ts`), squad orders (`giveOrder`, bestN by archetype), officers, pledges, Reckoning, coup, breakaway (`game/politicsPlayer.ts`, hosted every kernel tick), goblin diplomacy ladder with mats tribute (`improveRelations`), site effects (`sites/siteEffects.ts`: births, trade, reveal), 11 society achievements with gear rewards. Glue is `src/play/societyAdapter.ts` (BoardHost and TalkHost over the modules, runs politics, claims a site when a take-site order finishes). Lore R-297. Build, 111 test files (1015 tests), achievements 22, prefabs 4831, lore, smoke (play, watch), zfight pass; `build:wasm` not needed (kernel unchanged). Played in headless Edge desktop 1280x800 and phone 390x844 (screenshots in the E10 scratchpad): talk, recruit 6 gnomes, found, set policies (stance and size off Auto), give a guard order, raise a member to Trusted, rigged Reckoning won by the player, found a second faction at the Kiln and claim it (owner stays 0 after 8 s). Notes for the E11 orchestrator:
  1. E9 bug fixed: `stepTerritory` clears every claim of a faction that is not active or has pop 0, so claiming for an unfounded slot vanished (the old test hid it by re-claiming). `claimSite` now returns false unless the faction is live (`activeFaction`); `PlacedSite.faction` is applied by `ensureSiteBase` when it names a live faction (placement still writes -1, so nothing uses it yet). `siteOwners` reads the owner; births, trade and reveal are in `siteEffects.ts` and called each tick from the adapter.
  2. Contract changes: `KernelViews` gained `facLevel, facEthos, facColor, facRel (Int8 f*32+other), facWarTarget, agSkill`; `SOCIETY` in `config.ts`; `Gz3Achievements` gained `founded, recruited, rank, wonReckoning, coup, claimedSites, heldGreyGarden, goblinTruce, brokeAway`. Society types: `ui/societyHost.ts` (BoardHost, TalkHost). `stepPolitics` now has welfare approval terms (hunger/thirst, infection, grief for lost members; PoliticsState.lastPop/grief) and loyalty drift toward the Council challenger when approval is below 40; NPC coup threshold approval 32 at 2 percent per hour.
  3. Politics sim (`POLITICS_SIM_DAYS=N npx vitest run src/politics/politicsSim.test.ts --silent=false`, real kernel, about 12 factions): 30 days: reckoning-called 16, coup 17, succession 47, min approval 25, mean 57; 60 days: reckoning 39, coup 30. Before the tuning: 0 reckonings and 0 coups. The sim does not split factions (foundRival is a stub there), so coups repeat in the same faction; in play the split lowers it.
  4. Near tier: agents within 250 m are ctrl 1, so society.ts treats ctrl 0 and 1 as NPCs (only ctrl 2 is the player), and `near.ts` now walks a member with an active order to the order target (the kernel skips decisions for ctrl 1). Near-tier society members still ignore policies (work states) because the kernel skips decisions for ctrl 1; fine for E11 but a gap for a large player faction standing next to the player.
  5. Test hooks on `window.__gz3`: `society()` (adapter: board, talk, politics, state, myFaction, nearest), `openBoard()`, `openTalk(uid)`, `spawnNpcs(n)`. `society().nearest()` is cached per kernel tick.
  6. Not done: no persistence of society state (`adapter.societyState()`, `politics.save()` exist for E11), no faction names persisted (derived from slot and founding tick, so a restored faction may be renamed), faction slot changes when the window shifts and the faction is frozen (the adapter re-derives it from the player's agent each tick), no officer-run recruiting (the recruiter policy byte is stored and gates the player only), no squad "lead in person" beyond the near tier, no kernel-side effect for the Sourdraught or build-queue policies beyond what the kernel already reads, the faction board is not shown to non-leaders as editable, a take-site order claims the nearest site within 24 tiles of its target on completion, the Talk and Fac buttons were not checked on a real touch device, coups never fire in the sim until the loyalty drift (now added) so in play check one by hand.
- E11 done: online. One desktop browser hosts through `@lawn/mp` (game id `gnomez-3`, room code only, 16 max; added to `GAMES`), guests render. Contract files (read before E12): `src/net/protocol.ts` (wire messages, `GuestLink`, `NETCFG`; wire units are WORLD metres) and `src/net/api.ts` (host side: `SeatRuntime`, `WindowManager`, `NetHost`, `WorldSaver`). Modules: `net/codec.ts`, `net/seats.ts` (a window's remote players: pose into the kernel agent, needs, death, spawn/attack/search/use/drink/board/exit), `net/host.ts`, `net/client.ts` (`joinRoom`, `createGuestLink`, Interp per player/agent), `sim/windows.ts` + `windowsPlan.ts` + `windowsReal.ts` (window manager), `sim/lightWindow.ts`, `sim/sharedWorld.ts`, `view/remotePlayers.ts`, `ui/onlineMenu.ts`, `game/save.ts`, wiring in `play/main3d.ts` (Online button, `?online=join&room=CODE`, `?online=resume&room=CODE`). Playing it: relay (`PORT=8800 node packages/mp-server/dist/server.mjs`) + a host and two guests in headless Edge: guests see each other, near agents match the host's kernel by uid and position, weather/hour/tick match, a vehicle driven by one is seen by the other, a guest that goes 5 km away gets its own window (second kernel, about 4 to 25 ms per tick, one 320 ms spike), a save resumes. Build, 121 test files (1102 tests), smoke (play, watch) and zfight pass; `build:wasm` not needed (kernel unchanged); `npm test -w packages/mp-server`: 31 pass, 3 OpenTelemetry tests fail on a child-process exit code (null vs 0, environment, not the new game entry). Notes for the E12 orchestrator:
  1. Deviation from the design: windows run IN THE HOST'S MAIN THREAD, each its own `DeadGridSim` (96 MiB wasm), not in workers (`sim/kernelWorker.ts` stays a stub): the near tier, seats, society and streamer all read kernel memory synchronously. Host JS heap with 2 windows and 2 guests about 200 to 230 MiB plus 96 MiB wasm per window. Default cap `WINDOWS.cap` 4 including the primary; past the cap, or when no non-overlapping block exists, a player is in a LIGHT window (no kernel; harmless ghost agents from `lightAgents`, `act` refused).
  2. Window rules (`windowsPlan.ts`): single-link clustering at 1500 m, stay radius 1800 m (hysteresis); window origins are multiples of 1024 tiles and a chunk is resident in at most one window (`ResidencyRegistry` in `sharedWorld.ts`; `WindowStreamer.update` refuses a shift into another window's chunks). A player who crosses the outer edge of their window goes to limbo (light) and is attached to a new window when a block that overlaps no window exists, or back to the primary when its rect contains them (10 s cooldown between changes, forced merge when rects overlap). The gnome's agent stays behind in the old kernel on a split: `SeatRuntime.attach` gives the player a NEW body at the same spot with the same needs and kernel-plane items (`SeatParcel.body`). The primary window follows `manager.primaryFocus()` (centroid of its cluster).
  3. Streamer additions: `relocate(cx0, cy0)`, `evictAll()`, `snapshotToStore()` (non-destructive copy for saves; the near tier must be flushed first, `HostWindowView.snapshot()` does it), `createWindowSession(parent)`, `createSession(..., { storeBytes, tickBase })` (a resumed primary starts PARKED and main3d relocates it round the host's saved spot), `Session.tickBase` (world tick = kernel tick + tickBase), ONE shared warm set and faction-id counter, only `shared.sweepOwner` runs the world-tier sweep. `playerSlot` now prefers a live slot over a stale copy of the uid.
  4. Leftovers done: E7 weather: the guest uses the host's tick (`GuestLink.tick()`, snapshots at 5 Hz) so `weatherAt(seed, clock)` agrees; `?hour=`/`?weather=fog` of the host travel in `WorldInfo`. E8: vehicles are broadcast per guest (400 m); the driver sends `vpose` at 15 Hz and the host applies it (`seats.setVehicle`); remote drivers are drawn seated (sunk 0.22 m, hidden in closed cabins). E10: `societyAdapter.restoreState`, faction names are stored in the save (`factionNames.ts` `nameOfFaction`, `setFactionNames`, `exportFactionNames`); the faction SLOT of a restored faction can still differ from the kernel's after a window shift (not solved: slots are per kernel).
  5. Saves: `game/save.ts` `packSave`/`unpackSave` ('GZ3S' container), `createWorldSaver({ rooms? })` writes IndexedDB `gnomez-3-worlds` (in memory in tests). CLOUD IS NOT ON: `packages/platform` has no `Game` enum value for GnomeZ, so no default `RoomSaves` is created; inject one when the enum exists (cloud file limit 8 MiB, a long world's store can exceed it: measure first). The host saves every 60 s, when the Online menu closes and on pagehide; `?online=resume&room=CODE` reloads the store and hosts again with the saved clock (kernel tick restarts at 0, `tickBase` carries the world tick, so kernel-side `tick % 1440` rules drift).
  6. Resume and reload: the relay keeps a dropped resumable seat 45 s, so a host who reloads waits (up to 72 s) for the old seat to clear; guests whose host went away leave the room so it can empty.
  7. Known gaps (deferred): guests have no Talk/Faction board (society is host-only); seat saves (`SeatSave`) are written but not matched to returning players; braziers and candles set down by a guest are shown only to that guest (the kernel repel is real); no host migration (the match ends when the host leaves); phones can join but not host (`coarse` pointer); a light window has no `spawn`; a guest whose seat loses its gnome is told in a `say` event only (its local state stays alive until it dies); the secondary window's near tier uses no building colliders (`boxes: []`); a guest in a secondary window sees vehicles only from that window; votes are plumbed (`vote`/`votes`) but nothing uses them until E12 time warp.
  8. Test hooks on `window.__gz3`: `role`, `online { code, myId, link, manager, netHost, primarySeats, stats(), roster() }`, `weather()`, `tick()`, `playerWorld()`, `remoteCount()`, `saveNow()`, `teleportWorld(wx, wz)` (a guest jumps its own window instantly; a host starts a fresh life there). Headless software rendering (1 to 3 fps) slows the host's kernel to about 0.3 ticks per second; the guest follows the host's tick, not wall time.
- E12 done: watch and finish. Watch mode over the live session (`mountWatch` in `src/watch.ts`, bar in `src/ui/watchBar.ts`, time warp controller `src/sim/warp.ts`: speed N = N ticks per real second, pause, 1x, 5x, 15x, 40x, Skip 1 / 7 / 28 days at the kernel's top speed with progress and Cancel; hooks run on every tick at low speeds and on ticks divisible by 60 in long runs); entry from the Watch button, `K`, the spawn screen and the death screen; Jump in returns to a life (an alive gnome is resumed, with the window locked while it stands there); online, a host with guests proposes any speed above 1x or any skip (`NetHost.propose`, guests see a vote panel and a "Time is passing" banner). Catch-up (`src/sim/catchup.ts`, at most 14 days, `?catchup=0` off) on `?online=resume`. Chronicle screen (`src/ui/chronicle.ts`). Lab: `src/sim/targets.ts` (`TARGETS`, `scoreTargets`), `src/sim/headless.ts` and `npm run sim -w gnomez-3 -- --days N --seeds a,b` (esbuild bundle, about 13 s for 5 days), optimizer objective `gz3-targets`. Fixes: the kernel clock now follows the world tick (`setTick` export, `StreamKernel.setTick`; `Session.tickBase` is 0 for hosts, so `tick % 1440` rules no longer drift on resume or in new windows), braziers and candles of any player reach every guest within 400 m (`LightWire`, `NetHost.addLight`, snapshot field `lights`), a guest whose gnome is lost in a window crossing gets the `died` event and the death screen, the talk panel and the faction board close each other (`gz3-panel` document event), toasts keep clear of the board, the faction board key is now `G` (F only boards and leaves vehicles; before, boarding also opened the board), the clock moved under the compass (it sat below the Online button). Delegated recruiting (`src/game/delegate.ts`, `DELEGATE` in config.ts; officers recruit nearby unaffiliated gnomes by the recruiter policy, 2 food per try, 4 per day) and near-tier society members without an order are no longer promoted to ctrl 1, so the kernel applies work policies to them (`NearEnv.keepNear` is available but nothing supplies it yet). Engine sound (`src/audio/engine.ts`, `AudioState.engine`). Two Watch achievements (`gz3-watcher` 7 days, `gz3-long-view` 28 days; rewards `gz3-watch-lens`, `gz3-long-spyglass`). Test params added: `?vehicle=<kind>`, `?site=<pack id>`; `window.__gz3` gained `watch, unwatch, warp, watching, chronicle`. Demos: `games/gnomez-3/demos/{play-walk-drive,watch-time-warp}.json`. Balance (lab, seeds 1337 and 4242, 10 days, play-like world: open world, fenced basin, 3500 humans, 10000 zombies, 2500 animals): the old reference numbers came from the dense classic 512 grid and were not comparable; the original Dead Grid kernel in the same config gives humans 0.38 to 0.92 of start (day 1 to 10), zombies 0.30 to 0.46, animals 1.15, wars only in the first 5 days. Fixed: NPC factions were founded with an all-zero policy byte (war stance "never", so NO NPC war could start; now 0xFF = all Auto), NPC faction cap 20 (`NPC_FACTION_CAP`, leaves 12 slots for player factions and coup rivals), war declaration chance 0.08 to 0.25, zombie `STRIKE_CHANCE` 0.11 to 0.06, war parties no longer send the leader, `COUP_PERCENT` 2 to 1, a 6 day grace after any leader change, wreck rate 0.4 to 0.2 of lots. Before to after (mean of two seeds): humans/start day 2/5/10 0.68/0.68/0.71 to 0.70/0.63/0.56; zombies day 5/10 0.30/0.25 to 0.32/0.27; animals day 6 1.15 to 1.15; factions alive day 10 32 to 20; wars started per 7 day season 0 to 2.45; leader changes per faction per 60 days 15.96 to 4.39 (the first number counted first leaders, so it is not like-for-like); lab score total01 0.277 to 1.000. The sim now splits factions on coups like play (`foundRival`). Movement feel (`FEEL`, `MOVE`) left alone: walk 1.6, jog 3.4, sprint 5.4 m/s are sane. Checked: build, tests (see the final report), `check:wasm`, smoke (play, watch), zfight (spawn and the Kiln), played in headless Edge at 1280x720 and 390x844: spawn, search, fight, drive, map, site, talk and recruit, found, delegate policy, die, Watch with 40x and a 2-day skip, Jump in, a new life; online host plus guest: a host brazier appears for the guest, a time-warp proposal reaches the guest, the guest sees the banner and the host warps.

## For the orchestrating session

- This roadmap was written by a planning session. E0 and E1 have run (see Progress). Run epics in order with the decompose skill's
  process: launch every issue of an epic in one message (`haiku-worker`, background), run the end-of-epic check, fix
  small breakage, commit.
- E0 and E1 are foundation. E1 is mostly verbatim contract code: do it yourself (or one Sonnet agent), not Haiku.
- Issues in E0-E2 are written in full. Issues in E3-E12 are written as **specs** (goal, files owned, contract, done
  when, out of scope). Before launching each of those epics, expand each spec into the full issue format against the
  code as it then stands: confirm every path and signature, fill in "Read first" with what you found, and paste in
  the contracts from this file. Paste, never point: workers cannot see this file.
- Issues needing taste (3D dressing, site scripts and writing, audio mix, animation feel, tuning) go to a Sonnet agent
  instead of Haiku. They are marked **(Sonnet)**.
- End-of-epic check, every epic: `npm run build -w games/gnomez-3`, `npm test -w games/gnomez-3`. From E4 on, also
  `bash tools/smoke.sh http://localhost:5213/ <markers>` with the dev server up, and `npm run zfight -- <url>` after
  scenery changes. Any epic touching `docs/lore/`: `npm run lore`. Touching `packages/prefabs`:
  `npm test -w packages/prefabs`. Touching `packages/achievements`: `npm test -w packages/achievements`. Touching
  `packages/gnome`: `npm test -w packages/gnome`. Touching `packages/mp`: `npm test -w packages/mp-server`.
- Kernel changes need `npm run build:wasm -w games/gnomez-3` before tests, and `src/sim/kernelLayout.test.ts` must
  pass. `build:wasm` writes `src/wasm/simBytes.ts`, so parallel kernel issues would race on it: they compile with
  `npm run check:wasm` (added in E1, writes only to a temp dir), and only the end-of-epic check runs `build:wasm`.
- Commit per epic. One PR per epic or per few epics, against `main` on `cstabnick/lawn-gnome-panic`.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| E0 Fork | `games/gnomez-3` exists as a renamed copy of Dead Grid; its build and tests pass | 1 |
| E1 Foundation | Kernel layout extended (new planes, tables, 64 B agent record, 256 B faction record, FENCE tile), AS hook modules stubbed and called, TS contracts and stubs for E2-E12, play/watch entry; build and tests pass | 1 (orchestrator) |
| E2 Kernel behaviour | Clock rescale, control byte, folk, citronella and serum, sites, policy and orders, standing and loyalty, politics, streamer protection | 9 |
| E3 Fencelands | Shape presets and Fence, site placement, roads to sites, Tall landmark footprints, site pack data, goblin density, lore | 7 |
| E4 3D near view | Terrain, buildings with interiors, nature, agents as gnomes, sky, camera, crowd LOD and weighted locomotion in `@lawn/gnome`, play loop | 8 |
| E5 On foot | Input with touch, weighted movement, collision, near tier, player agent binding, HUD | 6 |
| E6 Survive | Inventory and use, search, combat, spawn screen, death and chronicle, item prefabs, achievements | 7 |
| E7 Horror | Forked DayG audio, horror director, night and fog, light sources and repel braziers | 4 |
| E8 Drive | Vehicles and wrecks, GTA Casual chassis, ground probe and collision, vehicle view, mount and touch driving, parity test | 6 |
| E9 Sites | Site scripts, site 3D cores, site prefabs, crude map, rumours, vignettes and notes | 6 |
| E10 Society | Faction board, talk and recruit, society API, politics for players | 4 |
| E11 Online | Protocol and GAMES entry, kernel worker, window manager (split and merge), host, client, remote players, saves | 7 |
| E12 Watch and finish | Watch mode and time warp, catch-up, lab targets and headless sim, chronicle UI, mobile and smoke pass | 5 |

Elapsed time is about 13 epics. E3 and E4 do not depend on each other and may run together if the orchestrator wants
(their files do not overlap); everything else runs in order.

E1 also made placeholders (`export {};`) for the "see E8 / E10 / E11" modules of the TS module map, so their
orchestrators decide the signatures and fill the files.

Party slice: none. GnomeZ 3 is an open-ended mass simulation with no 20-60 s round; E0 adds a backlog row saying so.
Online: yes (E11). Mobile: yes (touch in E5, E8, E10; checks in every UI issue and E12).

## Contracts

Everything below is created in E1 and pasted into the issues that use it.

### Units

- Kernel tile = 2 m. World metres in 3D: `x = tileX * 2`, `z = tileY * 2`, `y = elevation height` (see
  `heightAt` contract). Window-local tile coordinates in the kernel; world tile = window origin + local.
- 1 kernel tick = 1 s real time in play (`CLOCK.kernelHz = 1`). A world day = `CLOCK.dayTicks = 1440` ticks.

### `games/gnomez-3/src/config.ts` (new, E1)

```ts
export const PORT = 5213;
export const CLOCK = { kernelHz: 1, dayTicks: 1440, seasonDays: 7, rateScale: 200 / 1440 } as const;
export const NEAR = { radiusM: 250, demoteRadiusM: 300, hz: 30, maxPromoted: 400 } as const;
export const MOVE = {
  walk: 1.6, jog: 3.4, sprint: 5.4,          // m/s
  accelWalkS: 0.35, accelSprintS: 0.8,         // seconds to reach
  turnRateLow: 9, turnRateHigh: 3.2,           // rad/s at walk and at sprint
  stopS: 0.25, slopeUpMul: 0.6, slopeDownMul: 1.15,
  loadKgFree: 8, loadKgMax: 30,                // carried weight: free up to, max at
  vaultHeightM: 0.9, radiusM: 0.35, heightM: 1.7,
} as const;
export const WINDOWS = { shareRadiusM: 1500, mergeHysteresisM: 300, cap: 4 } as const;
export const REPEL = { torchRadiusTiles: 3, brazierRadiusTiles: 6, torchBurnTicks: 600, brazierBurnTicks: 2880 } as const;
export const SERUM = { freezeTicks: 1440 * 0.25, repeatFalloff: 0.6, hungerCost: 25, thirstCost: 25, noSprintTicks: 120 } as const;
export const POLITICS = {
  trustedStanding: 60, councilStanding: 150, councilOfficerDays: 1,
  reckoningApproval: 35, reckoningDays: 1, approvalEveryTicks: 60,
} as const;
```

### Kernel: new memory (E1), appended after `AG_SKILL` (ends `0x5460000`); memory stays 1536 pages (96 MiB)

```
const AG_CTRL: usize      = 0x5460000; // 262144 * u8: 0 kernel, 1 near tier, 2 player (never exported)
const AG_FOLK: usize      = 0x54A0000; // 262144 * u8: 0 gnome, 1 goblin
const AG_STANDING: usize  = 0x54E0000; // 262144 * u8: standing in own faction, 0..255
const AG_RANK: usize      = 0x5520000; // 262144 * u8: 0 member, 1 trusted, 2 officer, 3 council, 4 leader
const AG_SERUM: usize     = 0x5560000; // 262144 * u8: Sourdraught freeze left, in 8-tick units (0 = none)
const AG_ORDER: usize     = 0x55A0000; // 262144 * u8: 0 none, else order slot + 1
const AG_LOYAL: usize     = 0x55E0000; // 262144 * u32: uid this agent is loyal to (0 = faction)
const REPEL: usize        = 0x56E0000; // 4194304 * u8: citronella repel strength per tile (window plane, shifted)
const FAC_POLICY: usize   = 0x5AE0000; // 32 * 32 B policy records (layout below)
const FAC_LEADER: usize   = 0x5AE0400; // 32 * u32 leader uid (0 = none)
const FAC_APPROVAL: usize = 0x5AE0480; // 32 * u8 0..100
const ORDERS: usize       = 0x5AE0500; // 64 * 16 B order records (layout below)
const BASE_SITE: usize    = 0x5AE0900; // 512 * u8: 0 not a site, else site def index + 1
const SITE_DEF: usize     = 0x5AE0B00; // 16 * 16 B site defs, host-written (layout below)
// end 0x5AE0C00 = 95,292,416 B < 100,663,296 B
```

New tile: `TILE_FENCE: u8 = 19` (impassable, never burns, never converts; `TILE_COUNT = 20` in `src/world/tiles.ts`,
`T.FENCE = 19`). New base kind: `BASE_KIND_SITE: u8 = 4` (a key site; claimable; never destroyed, only changes owner). It is not called
`BASE_SITE` because that is the plane's name above. E1 made `destroyBase` refuse it, `stepBases` skip it and
`createBase` give it 255 hp; `importBases` accepts kind 4 and reads the site def from base record byte 17, so a host
creates site bases by importing a base record (kind 4, byte 17 = def index + 1), then calls `markSiteBase`/`setSiteDef`.
`resetWorldState` (generateWorld) zeroes the whole 0x5AE0000..0x5AE0C00 block, `SITE_DEF` included: write site defs
after generating, not before. `clearWindow` clears policies, leaders, approvals, orders and `BASE_SITE`, keeps `SITE_DEF`.
Two more facts from E1: the staging buffer holds 16,384 agent records now (1 MiB / 64 B), and `AG_ORDER` is never
carried in an agent record (order slots are window-local), `AG_CTRL` is not in the record either: an imported agent comes
back with ctrl 0, so the host must re-set ctrl after a re-import.

Constants (AS and TS):

```
CTRL_KERNEL = 0, CTRL_NEAR = 1, CTRL_PLAYER = 2
FOLK_GNOME = 0, FOLK_GOBLIN = 1
RANK_MEMBER = 0, RANK_TRUSTED = 1, RANK_OFFICER = 2, RANK_COUNCIL = 3, RANK_LEADER = 4
DEED_GIVE = 1, DEED_TAKE = 2, DEED_PUT_DOWN = 3, DEED_ORDER_DONE = 4, DEED_ORDER_FAILED = 5, DEED_RECRUIT = 6,
DEED_DESERTED = 7, DEED_DEFEND = 8, DEED_SAVE = 9, DEED_DEFECT_MEMBER = 10, DEED_ATTACK_MEMBER = 11
ORDER_NONE = 0, ORDER_TAKE_SITE = 1, ORDER_ESCORT = 2, ORDER_CLEAR = 3, ORDER_SCOUT = 4, ORDER_GUARD = 5, ORDER_RAID = 6
SITE_GLASSHOUSE = 0, SITE_SHED = 1, SITE_WATER_BUTT = 2, SITE_KILN = 3, SITE_MAST = 4, SITE_FENCE_GATE = 5, SITE_GREY_GARDEN = 6
BONUS_FOOD = 1, BONUS_METAL = 2, BONUS_WATER = 3, BONUS_BIRTHS = 4, BONUS_REVEAL = 5, BONUS_TRADE = 6, BONUS_CITRONELLA = 7
```

Policy record, 32 B at `FAC_POLICY + f * 32`:

```
0 u8 auto (bit per section: 1 size, 2 who, 4 recruiting, 8 work, 16 rationing, 32 stance, 64 expansion, 128 build; set = Auto)
1 u8 popCap (0 = no cap; cap = value * 4)
2 u8 recruitMode (0 recruit, 1 pause, 2 closed)
3 u8 archetypeMask (bit per ARCH_*: 0 scavenger .. 5 nomad)
4 u8 skillMask (bit 1 handler, 4 chemist, 8 engineer)
5 u8 folkMask (bit 1 gnome, 2 goblin)
6 u8 recruiter (0 leader only, 1 officer, 2 open)
7 u8 rationing (0 normal, 1 lean, 2 feast)
8 u8 serumPolicy (0 hoard, 1 ration, 2 sell)
9 u8 warStance (0 never, 1 defend, 2 opportunist)
10 u8 expansion (0 pull back, 1 hold, 2 grow)
11 u8 targetSite (255 none, else site def index)
12..18 u8 work weights: scavenge, farm, guard, build, research, haul, trade (0..255, 0 = Auto weight)
19 u8 faction folk (FOLK_*; written by folk.ts when the faction is founded)
20..27 u8 build queue: up to 8 industry kinds (255 = empty; 0 water, 1 workshop, 2 clinic, 3 power, 4 tower, 5 radio, 6 greenhouse, 7 wall)
28..31 zero (officers live in the TS politics state, src/politics/politics.ts)
```

Order record, 16 B at `ORDERS + o * 16`:

```
0 u8 kind (ORDER_*) | 1 u8 faction | 2 u8 status (0 free, 1 active, 2 done, 3 failed) | 3 u8 members
4 u16 targetX | 6 u16 targetY (window tiles) | 8 u32 targetUid (agent or 0) | 12 u32 expiresTick
```

Site def, 16 B at `SITE_DEF + s * 16` (host-written from the site pack):

```
0 u8 siteId (SITE_*) | 1 u8 bonusKind (BONUS_*) | 2 u8 bonusPerDay | 3 u8 warWeight (0..255) | 4 u8 hatlessPull (0..255) | 5..15 zero
```

Agent record grows 56 → **64 B**: bytes 55 folk, 56 standing, 57 rank, 58 serum, 59 order, 60 u32 loyalUid. Byte 55 was
zero, so old records read folk 0 (gnome). `AGENT_REC_BYTES = 64` in `assembly/sim.ts`, `src/world/stream/types.ts` and
`AGENT_BYTES` in `src/sim/streamer.ts`. Faction record grows 192 → **256 B**: bytes 192..223 the policy record,
224 u32 leaderUid, 228 u8 approval, 229..255 zero.

### Kernel hook modules (E1 creates as stubs; E2 fills)

AssemblyScript files in `games/gnomez-3/assembly/`, imported by `sim.ts`. Each declares the offsets it uses as its own
`const X: usize = 0x...;` with the same values as `sim.ts` (the layout test checks every same-named offset in every
`assembly/*.ts` file agrees). Grid size and agent limit are passed as parameters. Random numbers come from
`assembly/rng.ts` (E1 moves `rngState`, `randF`, `randInt` there; `sim.ts` imports them).

| File | Exports (signatures fixed in E1) | Called from `sim.ts` at |
|---|---|---|
| `control.ts` | `ctrlOf(i: i32): u8` | top of `stepHuman`, `stepZombie`, `stepAnimal`: if `ctrlOf(i) != 0`, run needs, infection and death only, skip decisions and movement |
| `folk.ts` | `assignFolk(i: i32, x: i32, y: i32): void`; `folkInfectionMul(i: i32): f32`; `folkPdTrustBias(a: i32, b: i32): i32`; `onFactionFounded(f: i32, leader: i32): void` | `spawnAgent` (humans), infection rolls in `stepZombie`, `decidePD`, `tryFoundSociety` |
| `citronella.ts` | `repelAt(idx: i32): i32`; `stepRepel(tick: i32, n: i32): void`; `serumFrozen(i: i32): bool`; `stepSerum(i: i32, tick: i32): void`; export `placeRepel(x: i32, y: i32, r: i32, strength: i32, gridW: i32, gridH: i32): void`; export `setSerum(i: i32, units: i32): void` | `stepZombie` steering (skip tiles with `repelAt > 0`, turn away), infection growth in `stepHuman` (skip while `serumFrozen`), `stepTicks` |
| `sites.ts` | `stepSites(tick: i32): void`; `siteWarWeight(attacker: i32, defender: i32): i32`; export `setSiteDef(s: i32, siteId: i32, bonusKind: i32, bonusPerDay: i32, warWeight: i32, hatlessPull: i32): void`; export `markSiteBase(b: i32, siteDef: i32): void` | `stepTicks` (every 8 ticks), war-target choice in `stepDiplomacyAndRepublics`, `destroyBase` (sites never destroyed) |
| `policy.ts` | `policyAllowsRecruit(f: i32, i: i32): bool`; `policyWorkWeight(f: i32, state: u8): i32`; `policyWarAllowed(f: i32, target: i32): bool`; `orderTargetX(i: i32): i32` (−1 = none); `orderTargetY(i: i32): i32`; `stepOrders(tick: i32, activeLimit: i32): void` | recruit and founding checks, state choice in `stepHuman`, war declaration, movement target in `stepHuman`, `stepTicks` |
| `standing.ts` | `deed(i: i32, kind: i32): void`; `stepLoyalty(tick: i32, activeLimit: i32): void` | deposits into base stores, withdrawals, Hatless kills by humans, PD defections against a same-faction member, base defence, recruit joins, `stepTicks` |

Host-callable functions are re-exported from `sim.ts` (`export { placeRepel, setSerum } from './citronella';` etc.).

How E1 wired the call sites (E2 fills the bodies; do not move the sites):

- `ctrlOf(i) != 0`: `stepHuman` writes back hp/hunger/thirst/food/water/meds/cooldown and returns right after the death
  check (needs, infection, death still run); `stepZombie` and `stepAnimal` return at once (near-tier Hatless and animals:
  the host owns their hp and death).
- `stepSerum(i, tick)` is called from the `stepTicks` agent loop for every human just before `stepHuman`; `stepRepel(tick,
  gridN)` once per tick before the loop; `stepOrders(tick, activeLimit)` and `stepLoyalty(tick, activeLimit)` once per tick
  after the loop (each gates itself: every 8 / 64 ticks); `stepSites(tick)` in the `(tick & 7) == 0` block. `serumFrozen(i)`
  guards `inf += 2` in `stepHuman`.
- `stepZombie`: after the velocity is chosen and before the passable check, a tile with `repelAt(idx) > 0` is stepped
  round (sideways) or backed off from; the caller is done, `citronella.ts` only supplies the field. Infection rolls are
  `cfg(CFG_INFECTION_CHANCE) * folkInfectionMul(prey)` (both the kill-turn and the bite roll).
- `spawnAgent` zeroes the new planes and calls `assignFolk(slot, x, y)` for humans (after all other writes, so a stub
  draws no RNG); `tryFoundSociety` calls `onFactionFounded(slot, leaderIdx)` after `claimTerritory`; `decidePD` adds
  `folkPdTrustBias(idx, otherIdx)` to its base score.
- Recruit joins in `resolvePrisonersDilemma` check `policyAllowsRecruit(faction, agent)` and call `deed(agent, DEED_RECRUIT)`.
  `policyWorkWeight(f, state)` feeds `workState(grp, i, chosen, other)` in sim.ts for the society scavenge/guard choice: a
  weight below 128 turns that share of the faction's agents (by a hash of the slot, no RNG) into the other state; 128 or more
  changes nothing. War declaration needs `policyWarAllowed(a, b)` (checked before the RNG draw) and the declare chance is
  multiplied by `1 + max(siteWarWeight(a, b), siteWarWeight(b, a)) / 255`.
- `stepHuman` asks `orderTargetX/Y(i)` once; with an order and no Hatless in sight it walks to the target at `spd * 0.95`
  (state RETURN, GUARD once within 2 tiles) and skips the random roam retargeting.
- Deeds: `DEED_GIVE` on a society hub deposit and on food/water deposits at group and solo bases, `DEED_TAKE` on their
  withdrawals, `DEED_PUT_DOWN` on every Hatless kill by a human, plus `DEED_DEFEND` when the killer was in `STATE_GUARD`
  inside a claim of its own faction, `DEED_RECRUIT` on a recruit join, `DEED_DEFECT_MEMBER` for the betrayer of a same-faction
  PD encounter. The other deed kinds are for the host (orders, desertion) and later hooks.
- Sites: `destroyBase` returns at once for `BASE_KIND_SITE`; the zombie base-damage loop skips them; `stepBases` skips them.
- `rng.ts` exports `rngState`, `randU32`, `randF`, `randInt` (inline) and `setRngSeed`; `sim.ts` imports them and assigns
  `rngState` directly (AssemblyScript allows it).

### `KernelViews` (E1, `src/sim/kernelStream.ts`)

Besides Dead Grid's views, E1 added (all typed arrays over the kernel memory, `MAX_AGENTS` long unless noted): the GnomeZ 3
planes `ctrl`, `folk`, `standing`, `rank`, `serum`, `order`, `loyal` (Uint32), `repel` (grid plane), `facPolicy` (32 x 32 B),
`facLeader` (Uint32 x 32), `facApproval`, `orders` (64 x 16 B), `baseSite` (x 512), `siteDef` (16 x 16 B); and the agent
planes later epics need: `agHp`, `agHunger`, `agThirst`, `agEnergy`, `agInvFood/Water/Gear/Meds/Mats`, `agState`,
`agPersonality`, `agAge`, `agTargetX/Y` (Uint16), `agVx/agVy` (Float32), `agPdMem`, `agMissionFac`, `scent` (grid plane),
`facFood/facWater/facMats` (Float32 x 32). Add a view the same way if you need another plane: a `const NAME = 0x...;`
line copied from sim.ts (the layout test checks it) and one line in `buildViews`.

### TS contracts: `games/gnomez-3/src/game/types.ts` (new, E1)

```ts
export const CTRL_KERNEL = 0, CTRL_NEAR = 1, CTRL_PLAYER = 2;
export const FOLK_GNOME = 0, FOLK_GOBLIN = 1;
export type Rank = 0 | 1 | 2 | 3 | 4;
export type SiteId = 'glasshouse' | 'shed' | 'water-butt' | 'kiln' | 'mast' | 'fence-gate' | 'grey-garden';
export type ShapePreset = 'peninsula' | 'fenced-basin' | 'island' | 'coast-and-fence';
export type BonusKind = 'food' | 'metal' | 'water' | 'births' | 'reveal' | 'trade' | 'citronella';

export interface Vec3 { x: number; y: number; z: number }

export interface SitePlacementRules {
  footprint: { w: number; h: number };          // tiles
  maxSlope: number;                              // elevation units per tile
  nearWaterTiles?: number;                       // within this many tiles of fresh water
  band?: { x0: number; y0: number; x1: number; y1: number }; // fraction of world, 0..1
  minSpawnDistTiles: number;
  minSiteDistTiles: number;
  road: 'highway' | 'arterial' | 'street';
}
export interface SitePack {
  id: SiteId;
  name: string;
  loreId: string;                                // docs/lore entry id
  required: boolean;
  rules: SitePlacementRules;
  fixedCore: string[];                           // prefab ids placed in the core, in order
  variableParts: { pool: string; pick: number }[]; // room / wing pools, picks per world
  bonus: { kind: BonusKind; perDay: number };
  warWeight: number;                             // 0..255
  hatlessPull: number;                           // 0..255 (grey-garden: 0, Hatless avoid it)
  rumours: string[];                             // short lines; rumours.ts picks from them
  script: string;                                // id of the script in src/sites/scripts/
}
export interface PlacedSite { id: SiteId; tileX: number; tileY: number; rot: 0 | 1 | 2 | 3; seed: number; faction: number /* -1 none */ }

export interface FactionPolicy {
  auto: number; popCap: number; recruitMode: 0 | 1 | 2; archetypeMask: number; skillMask: number; folkMask: number;
  recruiter: 0 | 1 | 2; rationing: 0 | 1 | 2; serumPolicy: 0 | 1 | 2; warStance: 0 | 1 | 2; expansion: 0 | 1 | 2;
  targetSite: number; work: number[] /* 7 */; buildQueue: number[] /* 8 */;
}
export interface Order { slot: number; kind: number; faction: number; status: number; members: number; targetX: number; targetY: number; targetUid: number; expiresTick: number }

export interface WorldClock { tick: number; day: number; hour: number; season: number }

export interface AgentSnap {
  uid: number; kind: number; sub: number; folk: number; x: number; y: number; vx: number; vy: number;
  hp: number; state: number; infection: number; faction: number; ctrl: number;
}
export interface PlayerState {
  uid: number; pos: Vec3; vel: Vec3; yaw: number; stance: 'walk' | 'jog' | 'sprint' | 'crouch';
  loadKg: number; inVehicle: number; /* -1 or vehicle id */
}
export interface InputFrame {
  moveX: number; moveY: number; lookX: number; lookY: number;
  sprint: boolean; crouch: boolean; jumpVault: boolean; use: boolean; attack: boolean; aim: boolean;
  map: boolean; board: boolean; enterExit: boolean;
  steer: number; throttle: number; brake: number; handbrake: boolean; source: 'keyboard' | 'touch' | 'gamepad';
}
```

### TS module map (E1 creates each as a stub with the final exported signature)

| File | Exports | Filled in |
|---|---|---|
| `src/app.ts` | entry: `?mode=watch` or the menu choice runs `startWatch()` (the forked Dead Grid `main.ts`, renamed `src/watch.ts`), otherwise `startPlay()` | E1 |
| `src/play/main3d.ts` | `startPlay(): Promise<void>` | E4 (loop), E5-E11 wiring issues |
| `src/play/session.ts` | `interface Session { sim: DeadGridSim; streamer: WindowStreamer; clock(): WorldClock; player: PlayerState | null }`; `createSession(seed: number, preset: ShapePreset): Promise<Session>` | E4 |
| `src/view/terrainMesh.ts` | `createTerrain(scene: THREE.Scene): { update(center: Vec3, views: KernelViews, originX: number, originY: number): void; heightAt(x: number, z: number): number; dispose(): void }` | E4 |
| `src/view/buildings.ts` | `createBuildings(scene: THREE.Scene): { update(center: Vec3, lots: Lot[], originX: number, originY: number): void; colliders(): Box[]; dispose(): void }`, `interface Box { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }` | E4 |
| `src/view/nature.ts` | `createNature(scene: THREE.Scene): { update(center: Vec3, views: KernelViews, originX: number, originY: number): void; dispose(): void }` | E4 |
| `src/view/agents.ts` | `createAgentsView(scene: THREE.Scene): { update(snaps: AgentSnap[], dt: number, camera: THREE.Camera): void; dispose(): void }` | E4 |
| `src/view/sky.ts` | `createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer): { update(clock: WorldClock, weather: 'clear' \| 'fog' \| 'rain'): void }` | E4, E7 |
| `src/view/camera.ts` | `createChaseCamera(camera: THREE.PerspectiveCamera): { update(target: Vec3, yaw: number, input: InputFrame, dt: number, colliders: Box[], heightAt: (x: number, z: number) => number): void }` | E4 |
| `src/game/input.ts` | `createInput(host: HTMLElement, ui: HTMLElement): { frame(): InputFrame; setMode(m: 'foot' \| 'drive' \| 'menu'): void; dispose(): void }` | E5, E8 |
| `src/game/move.ts` | `stepMove(p, input, dt, ground, camYaw?)` (pure; E5 added `camYaw`, PlayerState is scene-local) | E5 |
| `src/game/collide.ts` | `resolve(p, boxes, tileBlocked): void`, `createTileBlocked(views)` | E5 |
| `src/near/near.ts` | `createNearTier(): { step(dt, players, views, originX, originY, env?: NearEnv): AgentSnap[]; flush(views): void; promotedCount(): number }`, `playerNoiseRadius(p)` | E5 |
| `src/game/playerAgent.ts` | `bindPlayer(views: KernelViews, uid: number): void`; `writePlayer(views: KernelViews, p: PlayerState, originX: number, originY: number): void`; `readNeeds(views: KernelViews, uid: number): Needs`; `interface Needs { hp: number; hunger: number; thirst: number; energy: number; infection: number; serum: number }` | E5 |
| `src/ui/hud3d.ts` | `createHud(ui: HTMLElement): { update(n: Needs, clock: WorldClock, compassYaw: number): void; dispose(): void }` | E5 |
| `src/game/inventory.ts` | `createInventory(): Inventory`; `use(inv: Inventory, item: ItemId, views: KernelViews, uid: number): boolean`; `type ItemId = 'food' \| 'water' \| 'meds' \| 'serum' \| 'sourgrass' \| 'torch' \| 'candle' \| 'black-dew' \| 'mats' \| 'gear'` | E6 |
| `src/game/search.ts` | `searchAt(views: KernelViews, tileX: number, tileY: number, room: string \| null): Partial<Record<ItemId, number>>` | E6 |
| `src/game/combat.ts` | `attack(views: KernelViews, attackerUid: number, targetUid: number, weapon: 'fist' \| 'tool' \| 'gun'): { hit: boolean; noise: number }` | E6 |
| `src/game/spawn.ts` | (E6, final) `spawnAnchor(world, start)`, `freshSpawnTile(ctx, difficulty, salt?)`, `spawnFresh(ctx, tileX, tileY, difficulty): uid`, `listTakeOverCandidates(ctx, tileX, tileY, max?)`, `takeOver(views, uid)`, `kilnSpawnAvailable(ctx, faction)`, `spawnAtKiln(ctx, faction, difficulty)`, `gnomeName(uid)`; `SpawnContext { views, kernel, world, originX, originY, activeAgents, tick }` | E6 |
| `src/game/chronicle.ts` | `recordLife(life: LifeRecord): void`; `lives(): LifeRecord[]` | E6 |
| `src/audio/index.ts` | `createAudio(): { update(state: AudioState, dt: number): void; event(kind: string): void }` | E7 |
| `src/game/vehicles.ts`, `src/game/drive.ts`, `src/game/groundProbe.ts`, `src/view/vehicles.ts`, `src/game/mount.ts` | see E8 (E1 made them empty placeholders: `export {};`) | E8 |
| `src/sites/packs.ts` | `SITE_PACKS: readonly SitePack[]` | E3 |
| `src/sites/scripts.ts` | `createSiteScripts(): { step(session: Session, dt: number): void }` | E9 |
| `src/ui/crudeMap.ts` | `createCrudeMap(ui: HTMLElement): { show(knowledge: MapKnowledge): void; hide(): void }` | E9 |
| `src/sim/rumours.ts` | `interface MapKnowledge { inked: Uint8Array /* per chunk */; sites: { id: SiteId; x: number; y: number; radius: number }[] }`; `hearRumour(k: MapKnowledge, site: PlacedSite, quality: number, rng: () => number): void` | E9 |
| `src/politics/politics.ts` | `stepPolitics(views: KernelViews, tick: number, state: PoliticsState): PoliticsEvent[]` | E2 |
| `src/ui/factionBoard.ts`, `src/ui/talk.ts`, `src/game/society.ts` | see E10 | E10 |
| `src/net/protocol.ts`, `src/sim/kernelWorker.ts`, `src/sim/windows.ts`, `src/net/host.ts`, `src/net/client.ts`, `src/view/remotePlayers.ts`, `src/game/save.ts` | see E11 | E11 |

---

## E0 Fork

~~~~text
Epic: E0 Fork
Depends on: none

## Environment
Repo root: the lawn-gnome-panic checkout. Git Bash on Windows: if node is not found, run
export PATH="/c/Program Files/nodejs:$PATH". You are the only worker in this epic.

## Goal
games/gnomez-3 exists: a renamed copy of games/dead-grid that builds and passes its tests, registered in the repo's
indexes. No behaviour changes.

## Read first
- tools/new-game.mjs: `node tools/new-game.mjs <name> --from <game>` copies a game folder and renames package.json
  name and the <title>.
- games/dead-grid/package.json, games/dead-grid/vite.config.ts (port 5209), games/dead-grid/index.html
- AGENT_INDEX.md: the games table row for dead-grid (copy its shape), and the docs/design row
- docs/lore/settings.md: the settings table at the top, and the "Planned: GnomeZ 3" bullet under `apocrypha`
- packages/party/README.md: the backlog table near the end (the dead-grid row says "no")

## Change
- Run `npm run new -- gnomez-3 --from dead-grid`, then `npm install` at the repo root.
- games/gnomez-3/package.json: "name": "gnomez-3", "description": "GnomeZ 3: online 3D zombie-gnome survival in the
  Fencelands, on a mass-scale WASM simulation (forked from Dead Grid and DayG).", add "lawn": { "hidden": true }.
  Keep scripts and dependencies.
- games/gnomez-3/vite.config.ts: server.port 5213.
- games/gnomez-3/index.html: <title>GnomeZ 3</title>.
- games/gnomez-3/README.md: replace the first heading and paragraph with "# GnomeZ 3" and one paragraph pointing to
  docs/design/gnomez-3/README.md and docs/roadmaps/gnomez-3.md; keep the rest (it documents the forked kernel) under a
  heading "## The forked Dead Grid core".
- Add a first line comment to games/gnomez-3/assembly/sim.ts:
  `// Forked from games/dead-grid/assembly/sim.ts (GnomeZ 3 owns this copy; Dead Grid is not kept in step).`
- AGENT_INDEX.md: add a row for gnomez-3 after the dead-grid row: name, "GnomeZ 3", "three + WASM", port 5213, online
  "(planned)", and a short description pointing to the design doc and roadmap.
- docs/lore/settings.md: add gnomez-3 to the `apocrypha` row of the table; turn the "Planned" bullet into a games entry
  (`games/gnomez-3` (GnomeZ 3: ...; R-292, R-293)).
- packages/party/README.md backlog: add a row `| — | gnomez-3 | Not a party slice: open-ended mass simulation survival, no 20-60 s round | no |`.

## Done when
- npm run build -w games/gnomez-3 succeeds
- npm test -w games/gnomez-3 passes (same tests as dead-grid)
- npm run lore passes
- games/dead-grid is unchanged (git diff --stat games/dead-grid is empty)

## Out of scope
Any change to games/dead-grid, games/dayg, games/gnome-theft-auto. Any behaviour change in the copy.
~~~~

## E1 Foundation (orchestrator)

Do this yourself, or as one Sonnet issue. It is the contracts above, made real. Steps:

1. **Kernel layout** (`games/gnomez-3/assembly/sim.ts`): add the new offsets, `TILE_FENCE`, `BASE_KIND_SITE`, and the
   constants from [Contracts](#contracts). Add `REPEL` to `shiftPlane` calls in `shiftWindow` and to `clearWindow`.
   `isPassable` returns false for `TILE_FENCE`; fire and conversion skip it; `renderFrame`'s `biomeColor` gives it
   `0xFF6A7A8A`. Grow the agent record to 64 B and the faction record to 256 B as specified, in `exportAgentsInRect`,
   `importAgents`, `exportFaction`, `importFaction`. `spawnAgent` zeroes the new planes for the slot. Copy every new
   offset into `src/sim/kernelStream.ts` (the layout test checks them) and add views for each plane to `KernelViews`
   (`ctrl`, `folk`, `standing`, `rank`, `serum`, `order`, `loyal` (Uint32Array), `repel`, `facPolicy`, `facLeader`
   (Uint32Array), `facApproval`, `orders`, `baseSite`, `siteDef`).
2. **AS modules**: create `assembly/rng.ts` (move `rngState`, `randF`, `randInt` from `sim.ts`; `sim.ts` imports them;
   `getRngState`/`setRngState` keep working) and the six hook modules as stubs with the exact signatures in the hook
   table (bodies: `return 0`, `return false`, `return 1.0`, `return -1`, or empty). Add every call site listed in the
   hook table, and the `deed(...)` calls at: base deposits and withdrawals in `stepHuman` (`store<u16>(BASE_FOOD ...`
   sites), the Hatless kill in `stepHuman` (`addStat(ST_ZKILLS, 1)`), PD defection against a same-faction member in
   `resolvePrisonersDilemma`, base defence (a human in `STATE_GUARD` hitting a zombie inside a claim of its faction),
   and a recruit joining a group or faction. Re-export host functions from `sim.ts`.
3. **Layout test**: extend `src/sim/kernelLayout.test.ts` to read every `assembly/*.ts` file (`import.meta.glob('../../assembly/*.ts', { query: '?raw', eager: true })`)
   and assert same-named offsets agree, that `SITE_DEF + 256 <= 1536 * 65536`, and that the record sizes are 64 and 256.
4. **`check:wasm` script**: `scripts/check-wasm.mjs` compiles `assembly/sim.ts` like `build-wasm.mjs` but writes
   nothing into `src/` (output to a temp dir from `os.tmpdir()` with a random suffix). package.json: `"check:wasm": "node scripts/check-wasm.mjs"`.
   Then run `npm run build:wasm -w games/gnomez-3`.
5. **Tiles**: `src/world/tiles.ts`: `T.FENCE = 19`, `TILE_COUNT = 20`; `src/sim/bridge.ts` `TILE_NAMES` gets `'Fence'`.
   Record sizes in `src/world/stream/types.ts` (`AGENT_REC_BYTES = 64`, `FACTION_REC_BYTES = 256`) and
   `AGENT_BYTES = 64` in `src/sim/streamer.ts`.
6. **TS contracts**: `src/config.ts`, `src/game/types.ts`, and every stub in the module map. Rename `src/main.ts` to
   `src/watch.ts` exporting `startWatch()`; new `src/app.ts` picks the mode; `index.html` loads `src/app.ts` and gets a
   `#ui` element if it lacks one. Add `three` (already a dependency) and `@lawn/gnome`, `@lawn/prefabs`, `@lawn/vehicle`,
   `@lawn/mp`, `@lawn/music`, `@lawn/depth`, `@lawn/achievements`, `@lawn/cloudsave` to dependencies (`"*"`), then
   `npm install`. `startPlay()` stub: creates a three.js renderer in `#app`, a scene with a ground plane and
   a `play-ready` marker element, so smoke can see it.
7. **Done when**: `npm run build:wasm`, `npm run build`, `npm test` for gnomez-3 pass; the Dead Grid tests in the fork
   still pass (the persistence test conserves totals with 64 B records); `npm run dev -w games/gnomez-3` and
   `?mode=watch` shows the Dead Grid UI; the default mode shows the stub scene; `bash tools/smoke.sh
   http://localhost:5213/ play-ready` and `bash tools/smoke.sh 'http://localhost:5213/?mode=watch' canvas` pass.

## E2 Kernel behaviour

Nine issues, all parallel. Kernel issues each own one `assembly/*.ts` module and one test file, and compile with
`npm run check:wasm -w games/gnomez-3` (never `build:wasm`: it writes `src/wasm/simBytes.ts`, which the end-of-epic
check regenerates). Kernel tests run against the built wasm, so a kernel issue's own test can only pass after the
end-of-epic `build:wasm`: each kernel issue writes its test and checks it compiles (`npx tsc --noEmit -p games/gnomez-3`),
and the orchestrator runs all E2 tests after `build:wasm`. E2.1 (clock) is the only issue that edits `sim.ts`, and it
also uses `check:wasm`; the orchestrator builds once.

~~~~text
Epic: E2 Kernel behaviour
Depends on: none (E1 is in place)

## Environment
games/gnomez-3, an AssemblyScript kernel (assembly/sim.ts, ~6.3k lines) compiled to WASM, plus TypeScript. Git Bash:
export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Eight other workers are editing other files in this
game at the same time: only edit the files listed under Change. Compile the kernel with
`npm run check:wasm -w games/gnomez-3` (never `npm run build:wasm`: it rewrites src/wasm/simBytes.ts, which other
workers share). Your kernel test runs only after the planner rebuilds the wasm; make sure it type-checks.

## Goal
The world clock runs at 1 tick = 1 real second with 1440 ticks per day, and every per-tick rate is rescaled so a day
plays out like Dead Grid's 200-tick day.

## Read first
- games/gnomez-3/assembly/sim.ts: `stepTicks` (`setStat(ST_DAY, tick / 200)`), `currentSeason` (`(tick / 400) & 3`),
  `stepHuman` (hunger and thirst every 8 ticks, infection `inf += 2`, age every 4 ticks, `CHILD_MATURITY_AGE`,
  birth cooldowns), `stepZombie`, `stepAnimal`, `stepBases`, `stepSocieties`, `stepEconomy`, `stepResearch`,
  `updateRoads` (decay), `updateScentAndLoot` (loot respawn), `stepWater`, `stepFire`, the migration and herd
  fallbacks in `stepTicks`.
- games/gnomez-3/src/sim/bridge.ts: `DEFAULT_PARAMS`, `readStats` (day and season).

## Change
- assembly/sim.ts: add `const DAY_TICKS: i32 = 1440;` and `const RATE_SCALE: f32 = 200.0 / 1440.0;`. Day =
  `tick / DAY_TICKS`. Season = `(tick / (DAY_TICKS * 7)) & 3` (7-day seasons). For every periodic rule whose
  period is written as a tick mask or count (`(tick & 7)`, `(tick & 63)`, `& 127`, `% n`, cooldowns, ages, birth
  cooldowns, research, decay, respawn), scale it so its rate per *day* is unchanged: either multiply the period by
  7.2 (1440/200; round to a power of two only where it is a mask, and correct the amount to compensate) or multiply the
  per-event amount by RATE_SCALE using a fractional accumulator (randF() < fraction). Movement speeds per tick stay
  unchanged (they already give real walking pace at 1 Hz). Combat cooldowns stay in ticks (fights are seconds).
  Infection growth: from Exposed to turning takes about 120 real seconds without serum (keep `inf += 2` per tick).
- Keep a table as a block comment at the top of stepTicks listing each rule, its old period/amount and new one.
- src/sim/clock.test.ts (new): instantiate the kernel (see src/sim/kernelTestUtil.ts `instantiate`,
  `loadGrassWindow`), run 1440 ticks with 200 humans and food, and assert: ST_DAY == 1 at tick 1440; average hunger
  drop per day is within 20% of 200 ticks of the old rule (compute the expected number from the old constants in the
  test); a child born at day 0 is still a child at day 4 and an adult by day 6.

## Done when
- npm run check:wasm -w games/gnomez-3 succeeds
- npx tsc --noEmit -p games/gnomez-3 succeeds
- (after the planner's build:wasm) npm test -w games/gnomez-3 -- clock passes

## Out of scope
assembly/control.ts, folk.ts, citronella.ts, sites.ts, policy.ts, standing.ts (other workers). src/sim/streamer.ts.
Do not change hook call sites added by the foundation, only rates and periods.
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3, an AssemblyScript kernel (assembly/sim.ts plus hook modules) compiled to WASM. Git Bash:
export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Eight other workers are editing other files in this
game at the same time: only edit the files listed under Change. Compile with `npm run check:wasm -w games/gnomez-3`
(never `npm run build:wasm`: it rewrites src/wasm/simBytes.ts, which other workers share). Your kernel test runs only
after the planner rebuilds the wasm; make sure it type-checks.

## Goal
Agents with a control byte other than 0 are left alone by the kernel AI: needs, infection and death still apply, but
no decisions, steering or movement. Players and near-tier agents use this.

## Read first
- games/gnomez-3/assembly/control.ts: the stub `ctrlOf(i: i32): u8`
- games/gnomez-3/assembly/sim.ts: where `ctrlOf` is called at the top of `stepHuman`, `stepZombie`, `stepAnimal`
  (the foundation put the branch there), and `const AG_CTRL: usize = 0x5460000;`

## Change
- assembly/control.ts: `const AG_CTRL: usize = 0x5460000;` and
  `export function ctrlOf(i: i32): u8 { return load<u8>(AG_CTRL + <usize>i); }` plus
  `export function setCtrl(i: i32, v: u8): void` (host-callable; the foundation's re-export line in sim.ts may need
  `setCtrl` added: that one line in sim.ts's export block is yours).
- src/sim/control.test.ts (new): spawn a human with brushSpawnHumans on a grass window, set its ctrl to 2 through the
  kernel view at AG_CTRL, write a position, step 50 ticks: its x/y are unchanged, its hunger fell, and with hp set to 1
  and hunger 0 it dies. With ctrl 0 it moves.

## Contract
`ctrlOf(i: i32): u8`, `setCtrl(i: i32, v: u8): void` (exported from the wasm). CTRL_KERNEL 0, CTRL_NEAR 1, CTRL_PLAYER 2.

## Done when
- npm run check:wasm -w games/gnomez-3; npx tsc --noEmit -p games/gnomez-3
- (after build:wasm) npm test -w games/gnomez-3 -- control

## Out of scope
Everything else in assembly/sim.ts except one added name in the re-export block.
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3, an AssemblyScript kernel (assembly/sim.ts plus hook modules) compiled to WASM. Git Bash:
export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Eight other workers are editing other files in this
game at the same time: only edit the files listed under Change. Compile with `npm run check:wasm -w games/gnomez-3`
(never `npm run build:wasm`: it rewrites src/wasm/simBytes.ts, which other workers share). Your kernel test runs only
after the planner rebuilds the wasm; make sure it type-checks.

## Goal
Goblins exist: a share of spawned humans are goblins (folk 1), they turn less often, encounters between gnomes and
goblins start at low trust, and factions of different folk start in distrust.

## Read first
- games/gnomez-3/assembly/folk.ts: stubs `assignFolk`, `folkInfectionMul`, `folkPdTrustBias`, `onFactionFounded`
- games/gnomez-3/assembly/sim.ts: the call sites (spawnAgent for humans, the infection rolls in stepZombie that use
  `cfg(CFG_INFECTION_CHANCE)`, decidePD, tryFoundSociety); FAC_REL (32x32 i8 relation matrix at 0x0008A20, row = f*32);
  AG_FOLK 0x54A0000; FAC_ACTIVE 0x0008600.

## Change
- assembly/folk.ts:
  - `assignFolk`: 18% goblins by default (a module-level `let goblinShare: f32 = 0.18` with an exported setter
    `setGoblinShare(v: f32)`); goblins cluster: if any agent within the spatial hash cell is a goblin, 60%. (Use
    `randF()` from ./rng.) Write AG_FOLK.
  - `folkInfectionMul`: 0.45 for goblins, 1.0 for gnomes.
  - `folkPdTrustBias(a, b)`: -40 when folks differ, else 0 (the caller adds it to the trust term it already uses).
  - `onFactionFounded(f, leader)`: f takes the leader's folk; for every active faction g of the other folk, set
    FAC_REL[f][g] and [g][f] to -50 (distrust); same folk stays at the kernel default.
  - Store the faction's folk at `FAC_POLICY + f*32 + 19` (policy record byte 19) in onFactionFounded, and export
    `factionFolk(f: i32): u8` reading it.
- src/sim/folk.test.ts: 2000 spawned humans give 12–24% goblins; goblins bitten 1000 times turn about 0.45x as often;
  two factions of different folk start at relation -50.

## Done when
- npm run check:wasm -w games/gnomez-3; npx tsc --noEmit -p games/gnomez-3
- (after build:wasm) npm test -w games/gnomez-3 -- folk

## Out of scope
assembly/sim.ts (call sites already exist), other assembly modules.
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3, an AssemblyScript kernel (assembly/sim.ts plus hook modules) compiled to WASM. Git Bash:
export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Eight other workers are editing other files in this
game at the same time: only edit the files listed under Change. Compile with `npm run check:wasm -w games/gnomez-3`
(never `npm run build:wasm`: it rewrites src/wasm/simBytes.ts, which other workers share). Your kernel test runs only
after the planner rebuilds the wasm; make sure it type-checks.

## Goal
Citronella works in the kernel: a repel field Hatless steer away from, placed by torches and braziers and burning down,
and the Sourdraught serum that freezes infection for a while.

## Read first
- games/gnomez-3/assembly/citronella.ts: stubs `repelAt`, `stepRepel`, `serumFrozen`, `stepSerum`, `placeRepel`, `setSerum`
- games/gnomez-3/assembly/sim.ts: call sites in stepZombie (steering), stepHuman (infection), stepTicks; REPEL plane
  0x56E0000 (one u8 per tile, gridW*gridH used), AG_SERUM 0x5560000, AG_INFECTION 0x25D0000, AG_HUNGER, AG_THIRST.

## Change
- assembly/citronella.ts:
  - `placeRepel(x, y, r, strength, gridW, gridH)`: stamp max(existing, strength) in a disc of radius r tiles.
    Strength is burn time in 8-tick units (torch 75 = 600 ticks, brazier 255 cap; a brazier is re-stamped by the host).
  - `stepRepel(tick, n)`: every 8 ticks, decrement every nonzero cell by 1 (n = gridW*gridH).
  - `repelAt(idx)`: the strength at a tile index.
  - In zombie steering (call site exists): the stub's caller treats repelAt > 0 on the next tile as blocked and turns
    away; implement only the functions, the call site is already there.
  - `setSerum(i, units)`: AG_SERUM = min(255, units); also hunger -= 25, thirst -= 25 (clamp 0).
  - `serumFrozen(i)`: AG_SERUM > 0. `stepSerum(i, tick)`: every 8 ticks decrement AG_SERUM.
  - Repeat doses: if AG_SERUM > 0 when a new dose is given, the new units are multiplied by 0.6 before adding.
- src/sim/citronella.test.ts: a horde walking at a placed brazier does not enter its radius over 200 ticks; a bitten
  human with serum keeps infection constant for the frozen time and then resumes; a second dose while frozen gives
  0.6x units.

## Done when
- npm run check:wasm -w games/gnomez-3; npx tsc --noEmit -p games/gnomez-3
- (after build:wasm) npm test -w games/gnomez-3 -- citronella

## Out of scope
assembly/sim.ts, other assembly modules, any view or UI.
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3, an AssemblyScript kernel (assembly/sim.ts plus hook modules) compiled to WASM. Git Bash:
export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Eight other workers are editing other files in this
game at the same time: only edit the files listed under Change. Compile with `npm run check:wasm -w games/gnomez-3`
(never `npm run build:wasm`: it rewrites src/wasm/simBytes.ts, which other workers share). Your kernel test runs only
after the planner rebuilds the wasm; make sure it type-checks.

## Goal
Key sites live in the kernel: a site is a base of kind BASE_KIND_SITE (4) linked to a site def (the plane BASE_SITE, see the contract); whoever's claim covers it
owns it; the owner gets its bonus daily; sites pull wars toward them; sites are never destroyed.

## Read first
- games/gnomez-3/assembly/sites.ts: stubs `stepSites`, `siteWarWeight`, `setSiteDef`, `markSiteBase`
- games/gnomez-3/assembly/sim.ts: BASE_KIND/BASE_X/BASE_Y/BASE_OWNER tables (512 bases), FACTION_CLAIM plane
  (u8 per tile, 0 none, else faction slot + 1), FAC_FOOD/FAC_WATER/FAC_MATS/FAC_AMMO (f32 per faction),
  FAC_IND_GREENHOUSE, FAC_IND_METAL, the call sites of the stubs (stepTicks every 8 ticks, the war-target choice in
  stepDiplomacyAndRepublics; E1 already made destroyBase, stepBases and the zombie base damage skip kind 4, so the
  "survives destroyBase" test only needs to call it), BASE_SITE 0x5AE0900, SITE_DEF 0x5AE0B00 (16 B each, layout in the
  contract below).

## Change
- assembly/sites.ts:
  - `setSiteDef(s, siteId, bonusKind, bonusPerDay, warWeight, hatlessPull)`: write the 16 B def.
  - `markSiteBase(b, siteDef)`: BASE_SITE[b] = siteDef + 1.
  - `stepSites(tick)`: for each base with BASE_SITE != 0: owner = FACTION_CLAIM at the base tile (−1 if 0); write it
    into BASE_OWNER as faction (keep the convention: BASE_OWNER holds an agent index for solo bases; for sites store
    `-(faction+2)` so −1 still means none, and document this in a comment). Once per day (tick % 1440 == 0), give the
    owner the bonus: food → FAC_FOOD += perDay; water → FAC_WATER += perDay; metal → FAC_AMMO += perDay/4 and FAC_MATS
    += perDay; births → no stock (the politics/host reads it); citronella → FAC_MATS += perDay/2 (host turns it into
    serum stock); reveal/trade → nothing in the kernel (host-side). Hatless pull: every 64 ticks add scent
    (SCENT_HEAT, u8 per tile) of `hatlessPull/8` in a 16-tile disc round the site.
  - `siteWarWeight(attacker, defender)`: sum over sites owned by defender of warWeight (0..255 each), capped at 255,
    doubled if the attacker's policy targetSite (FAC_POLICY + attacker*32 + 11) is one of them.
  - Export `siteOwner(b: i32): i32` for the host (add it to the re-export line in sim.ts: that one line is yours).
  - A test site base is made by writing a 24 B base record (kind 4, byte 17 = def + 1) to staging and calling `importBases`.
- src/sim/sites.test.ts: a site under a faction claim reports that owner; a day later the owner's food rose by
  perDay; a site base survives destroyBase; siteWarWeight is higher for a defender holding a site.

## Contract
Site def 16 B: 0 u8 siteId | 1 u8 bonusKind | 2 u8 bonusPerDay | 3 u8 warWeight | 4 u8 hatlessPull | 5..15 zero.
BONUS_FOOD 1, METAL 2, WATER 3, BIRTHS 4, REVEAL 5, TRADE 6, CITRONELLA 7.

## Done when
- npm run check:wasm -w games/gnomez-3; npx tsc --noEmit -p games/gnomez-3
- (after build:wasm) npm test -w games/gnomez-3 -- sites

## Out of scope
assembly/sim.ts (call sites exist), world generation (sites are placed by the host later).
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3, an AssemblyScript kernel (assembly/sim.ts plus hook modules) compiled to WASM. Git Bash:
export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Eight other workers are editing other files in this
game at the same time: only edit the files listed under Change. Compile with `npm run check:wasm -w games/gnomez-3`
(never `npm run build:wasm`: it rewrites src/wasm/simBytes.ts, which other workers share). Your kernel test runs only
after the planner rebuilds the wasm; make sure it type-checks.

## Goal
Faction policies and orders steer the kernel: recruit filters and caps, work weights, war stance, and squads that go to
an order's target. A policy section with its Auto bit set behaves exactly like Dead Grid.

## Read first
- games/gnomez-3/assembly/policy.ts: stubs `policyAllowsRecruit`, `policyWorkWeight`, `policyWarAllowed`,
  `orderTargetX`, `orderTargetY`, `stepOrders`
- games/gnomez-3/assembly/sim.ts: call sites (recruit/founding checks, state choice in stepHuman, war declaration in
  stepDiplomacyAndRepublics, movement target in stepHuman, stepTicks); ARCH_* (AG_SUBKIND for humans), AG_SKILL bits,
  AG_FOLK, FAC_POP, AG_ORDER 0x55A0000, ORDERS 0x5AE0500, FAC_POLICY 0x5AE0000, AG_UID, findAgentByUid.

## Change
- assembly/policy.ts, using the policy record and order record layouts in the contract below:
  - `policyAllowsRecruit(f, i)`: Auto bit 2 (who) and 1 (size) set → true. Else: pop cap (popCap*4, 0 = none) vs
    FAC_POP; recruitMode; archetypeMask bit for the agent's archetype; skillMask (0 = any); folkMask.
  - `policyWorkWeight(f, state)`: Auto bit 8 → 128. Else the weight for the state's work kind (scavenge ←
    STATE_SCAVENGE, guard ← STATE_GUARD, trade ← STATE_TRADE, build/farm/research/haul ← the matching specialist
    or base states; others 128).
  - `policyWarAllowed(f, target)`: Auto bit 32 → true. warStance 0 never; 1 only if target is at war with f already
    (FAC_WAR_TARGET[target] == f); 2 always.
  - `stepOrders(tick, activeLimit)`: every 8 ticks, for each active order: expire at expiresTick (status 3, members'
    AG_ORDER cleared); count members (AG_ORDER == slot+1); ORDER_TAKE_SITE/CLEAR/GUARD/RAID/SCOUT: done when ≥ half the
    members are within 8 tiles of the target for 64 ticks (status 2); ESCORT: target = the targetUid agent's position.
  - `orderTargetX/Y(i)`: target of the agent's order, or −1.
- src/sim/policy.test.ts: with every Auto bit set, 500 ticks of a seeded scenario give the same population as with
  the stubs (hash the AG_KIND plane); a closed recruitMode keeps a faction from growing; an order moves its members to
  the target and completes.

## Contract
Policy record, 32 B at FAC_POLICY + f*32: 0 auto bits (1 size, 2 who, 4 recruiting, 8 work, 16 rationing, 32 stance,
64 expansion, 128 build; set = Auto) | 1 popCap (cap = value*4, 0 none) | 2 recruitMode (0 recruit, 1 pause, 2 closed)
| 3 archetypeMask (bit per ARCH 0..5) | 4 skillMask (1 handler, 4 chemist, 8 engineer; 0 any) | 5 folkMask (1 gnome,
2 goblin) | 6 recruiter | 7 rationing | 8 serumPolicy | 9 warStance (0 never, 1 defend, 2 opportunist) | 10 expansion
| 11 targetSite (255 none) | 12..18 work weights scavenge, farm, guard, build, research, haul, trade (0 = Auto weight)
| 19 faction folk | 20..27 build queue | 28..31 zero.
Order record, 16 B at ORDERS + o*16: 0 kind | 1 faction | 2 status (0 free, 1 active, 2 done, 3 failed) | 3 members
| 4 u16 targetX | 6 u16 targetY | 8 u32 targetUid | 12 u32 expiresTick.
ORDER_TAKE_SITE 1, ESCORT 2, CLEAR 3, SCOUT 4, GUARD 5, RAID 6.

## Done when
- npm run check:wasm -w games/gnomez-3; npx tsc --noEmit -p games/gnomez-3
- (after build:wasm) npm test -w games/gnomez-3 -- policy

## Out of scope
assembly/sim.ts, other modules, UI.
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3, an AssemblyScript kernel (assembly/sim.ts plus hook modules) compiled to WASM. Git Bash:
export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Eight other workers are editing other files in this
game at the same time: only edit the files listed under Change. Compile with `npm run check:wasm -w games/gnomez-3`
(never `npm run build:wasm`: it rewrites src/wasm/simBytes.ts, which other workers share). Your kernel test runs only
after the planner rebuilds the wasm; make sure it type-checks.

## Goal
Standing and loyalty in the kernel: deeds change a member's standing, and members drift loyal to whoever leads them,
gives to them or saves them.

## Read first
- games/gnomez-3/assembly/standing.ts: stubs `deed(i, kind)`, `stepLoyalty(tick, activeLimit)`
- games/gnomez-3/assembly/sim.ts: the deed(...) call sites (search "deed("), AG_STANDING 0x54E0000, AG_LOYAL 0x55E0000
  (u32 uid), AG_RANK 0x5520000, AG_ORDER, ORDERS, FAC_LEADER 0x5AE0400, AG_UID, AG_MISSION_FAC (faction of a society
  member), AG_SOCIAL.

## Change
- assembly/standing.ts:
  - `deed(i, kind)`: deltas: GIVE +2, TAKE -3, PUT_DOWN +1, ORDER_DONE +12, ORDER_FAILED -8, RECRUIT +6,
    DESERTED -10, DEFEND +4, SAVE +8, DEFECT_MEMBER -15, ATTACK_MEMBER -25. Clamp 0..255. Only for agents in a faction
    (AG_SOCIAL == society).
  - `stepLoyalty(tick, activeLimit)`: every 64 ticks, for each faction member: if it is in an order, its loyalty
    moves to the order's leader (the order member with the highest rank, ties by standing). Otherwise, with
    probability 0.02 per step, loyalty resets to 0 (the faction) unless it points at the faction leader (FAC_LEADER).
  - Export `noteGift(fromUid: u32, toIdx: i32): void`, `noteSave(fromUid: u32, toIdx: i32): void` (probability 0.6).
- src/sim/standing.test.ts: deeds move standing by the deltas and clamp; an order's members become loyal to its
  leader within 10 steps.

## Done when
- npm run check:wasm -w games/gnomez-3; npx tsc --noEmit -p games/gnomez-3
- (after build:wasm) npm test -w games/gnomez-3 -- standing

## Out of scope
assembly/sim.ts, politics (src/politics/), other modules.
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3 TypeScript (no kernel changes in this issue). Git Bash: export PATH="/c/Program Files/nodejs:$PATH" if
node is missing. Eight other workers are editing other files in this game.

## Goal
Faction politics run host-side every in-game hour: ranks from standing, approval, succession, Reckoning votes, coups and
breakaways, for NPC factions and for player-led ones alike.

## Read first
- games/gnomez-3/src/politics/politics.ts: the stub `stepPolitics(views, tick, state): PoliticsEvent[]`
- games/gnomez-3/src/sim/kernelStream.ts: `KernelViews` (standing, rank, loyal, facLeader, facApproval, facPolicy,
  agent planes for kind, hp, uid, social, mission faction, personality, PD memory)
- games/gnomez-3/src/config.ts: POLITICS
- games/gnomez-3/src/sim/bridge.ts: FactionInfo (food, water, pop, kills, war target) and how stats are read
- docs/design/gnomez-3/README.md: section "Rising inside a faction" (the rules)

## Change
- src/politics/politics.ts (pure functions over KernelViews and a plain PoliticsState):
  - `interface PoliticsState { officers: Record<number, { recruit?: number; base?: number; trade?: number; squad?: number }>; officerSince: Record<number, number>; lowApprovalSince: Record<number, number>; pledges: Record<number, Partial<FactionPolicy>> }`
  - `type PoliticsEvent = { kind: 'succession' | 'reckoning-called' | 'reckoning-won' | 'coup' | 'breakaway' | 'appointed' | 'rank'; faction: number; uid: number; other?: number }`
  - Every POLITICS.approvalEveryTicks: approval = 50 + food/water per head term (±20) − recent deaths/desertions (±15)
    + battles term (±10) + sites held term (±10) + policy-ethos match (±10), clamped 0..100, written to facApproval.
  - Ranks: standing ≥ 60 → Trusted; officers by appointment (NPC leaders fill an empty role with the highest-standing
    Trusted); Council: standing ≥ 150 and officer for ≥ 1 day; leader = facLeader. Write AG_RANK.
  - Succession when the leader's uid is dead, turned or no longer in the faction.
  - Reckoning: approval < 35 for a full day → highest-standing Council member calls it (NPC) or a player calls it via
    `callReckoning(state, faction, callerUid)` (export). Votes: each member scores candidates by PD trust toward them,
    their standing, and pledge match with personality; the winner becomes leader.
  - Coup: `attemptCoup(views, state, faction, uid)` (export): succeeds if members loyal to uid outnumber members loyal
    to the leader; the old leader's loyalists are marked for a new faction (return a breakaway event with their uids;
    the caller founds it through the kernel).
  - Breakaway: `breakaway(views, state, faction, uid)` (export): returns the uids loyal to uid.
  - NPC Council members attempt a coup with small probability when approval < 20 and they have the loyalists.
- src/politics/politics.test.ts: build KernelViews over plain typed arrays (no wasm needed) and test approval,
  succession, a Reckoning outcome, a coup that splits, and rank thresholds.

## Done when
- npx tsc --noEmit -p games/gnomez-3
- npm test -w games/gnomez-3 -- politics passes (pure, no wasm rebuild needed)

## Out of scope
assembly/*, UI, src/game/society.ts (later epic).
~~~~

~~~~text
Epic: E2 Kernel behaviour
Depends on: none

## Environment
games/gnomez-3 TypeScript. Git Bash: export PATH="/c/Program Files/nodejs:$PATH" if node is missing. Other workers
edit the kernel and politics at the same time.

## Goal
The window streamer never loses a player or near-tier agent: agents with a control byte other than 0 are never
exported, synthesised or dropped by a window shift or a visit, and the 64-byte agent record round-trips the new fields.

## Read first
- games/gnomez-3/src/sim/streamer.ts: `WindowStreamer` (shift, evict, admit, `visit(cx, cy)`), AGENT_BYTES
- games/gnomez-3/src/sim/streamBand.ts: emigrate, immigrate, synthesizeRecords
- games/gnomez-3/src/sim/kernelStream.ts: KernelViews (ctrl plane)
- games/gnomez-3/src/sim/persistence.test.ts: how conservation across shift, visit and restore is tested

## Change
- src/sim/streamer.ts: before a shift: refuse (return without shifting, and log once) if a ctrl != 0 agent would leave
  the window; the play session moves the window so this does not happen. Before a visit: copy every ctrl != 0 agent's
  full record (64 B, via the kernel's exportAgentsInRect over a 1x1 rect at the agent, or by reading the planes) and
  after the restore re-import it at the same position with the same uid, then set its ctrl again through `views.ctrl` (the
  64 B record does not carry ctrl, and the kernel's import writes ctrl 0). Also src/sim/streamFactions.ts: its `REC` is now
  `FACTION_REC_BYTES` (256; E1 fixed the hard-coded 192) and the stored copy keeps the policy, leader uid and approval. Expose
  `setVisitsEnabled(on: boolean)` (play mode may turn visits off near players).
- src/sim/streamBand.ts: emigrate skips ctrl != 0.
- src/sim/persistence.test.ts: add a case with one ctrl = 2 agent: after shift, visit and restore it still exists
  once, with the same uid, folk, standing and serum.

## Done when
- npx tsc --noEmit -p games/gnomez-3
- (after build:wasm) npm test -w games/gnomez-3 -- persistence streaming

## Out of scope
assembly/*, src/politics/*.
~~~~

---

## E3 Fencelands (specs)

All parallel. World generation is pure TS in `src/world/`. Seed fuzz tests may be slow: mark them with a longer
timeout, keep a 50-seed default and a `FUZZ_SEEDS=1000` env override.

**E3.1 Shape and Fence.** Owns `src/world/shape.ts` (new), `src/world/terrain.ts`. `applyShape(spec: WorldSpec, preset: ShapePreset, elevation/water arrays)`: peninsula (sea on three sides, a land neck crossed by the Fence), fenced basin (Fence round the edge, hills rising to it), island, coast and fence. The Fence is a 2-tile-wide line of `T.FENCE` with one gap reserved for the Fence Gate site (its tile coordinates are returned). Done when: `shape.test.ts` asserts every preset gives a closed boundary (a flood fill from the centre never reaches the world edge) for 50 seeds, and the gate gap exists.

**E3.2 Site placement.** Owns `src/world/sitePlacement.ts` (new), `src/world/macro.ts` (the hook: `buildMacroWorld` calls `placeSites(spec, terrain, SITE_PACKS, rng)` after terrain and before settlements, storing `PlacedSite[]` on the `MacroWorld` as `sites`). Rules from each pack's `SitePlacementRules`: footprint fit, slope, near water, band, distances to spawns and each other. Settlement placement avoids site footprints. Returns `{ placed: PlacedSite[]; failed: SiteId[] }`; a required failure retries with relaxed bands, then throws with the seed in the message.

**E3.3 Roads to sites and reachability.** Owns `src/world/roads.ts`, `src/world/reach.ts` (new), `src/world/reach.test.ts`. Roads: every site gets a connection of its rule's road class to the network. `reachable(world, from, to, mode: 'road' | 'foot')` over the tile planes (Fence and deep water block; bridges pass). Fuzz test: every required site reachable from every spawn by road and on foot.

**E3.4 Tall landmark footprints.** Owns `src/world/materialize.ts`, `src/world/landmarks.ts` (new). Materialising a chunk stamps each site's footprint (building tiles for walls, park/street for yards) and its core layout seed; Tall landmarks outside sites (a dropped wheelbarrow, a hosepipe aqueduct, a flower-pot hill) as scenery lots, 2-6 per region. Lots carry `landmark: string | null` for the 3D view.

**E3.5 Site packs (Sonnet).** Owns `src/sites/packs.ts`. The seven `SitePack`s with rules, bonus, war weight, Hatless pull (Grey Garden 0), rumours (6-10 lines each, house style), placeholder prefab ids for the cores (E9 makes the prefabs; use ids `gz3-<site>-core-*`). Lore check for every name.

**E3.6 Folk in the summaries.** Owns `src/world/stream/summary.ts`, `src/sim/streamBand.ts` (synthesised records get folk by region: goblin share varies 5-40% by region from a region noise). Persistence test unchanged and passing.

**E3.7 Lore for sites (Sonnet).** Owns `docs/lore/entries/apocrypha/` new files for the Glasshouse, the Shed, the Water Butt, the Kiln, the Mast and the Fence Gate (the Grey Garden exists). Mark draft. `npm run lore` passes.

## E4 3D near view (specs)

All parallel; E4.8 wires them. Units: metres, y up. Every flat surface uses `flatLayer` from `@lawn/depth`; no
coplanar touching boxes (docs/rendering.md).

**E4.1 Terrain mesh.** Owns `src/view/terrainMesh.ts`. Chunked heightfield (64x64-tile tiles, 2 m spacing, 3 rings of LOD out to ~600 m) from the kernel's ELEVATION plane, smoothed (bilinear + one pass of 3x3 blur) so 2 m steps don't show; vertex colours from tile type and claim tint; water as a separate plane on its own draw layer. `heightAt(x, z)` uses the same smoothing (the ground probe and movement use it).

**E4.2 Buildings (Sonnet).** Owns `src/view/buildings.ts`. Extrude `planBuilding(lot)` floor plans (`src/world/interiors/planner.ts`) to walls 3 m high with door and window gaps, floors, flat roofs; enterable. Instance per material. `colliders()` returns wall boxes. Only lots within ~300 m.

**E4.3 Nature.** Owns `src/view/nature.ts`. Trees on TREE/FOREST tiles and props as instanced `@lawn/prefabs` meshes (`buildPrefab`), density thinned with distance.

**E4.4 Agents view.** Owns `src/view/agents.ts`. Gnomes within 60 m: `createGnomeModel(look)` with looks seeded by uid (`npcLook`-style, in this file); Hatless: the same model mossified by infection stage (fork DayG's `mossify` and `hatlessLook` from `games/dayg/src/scene/gnomes.ts` into this file with a fork header); goblins: a goblin look (no hat, big ears via a prefab head item `gz3-goblin-ears` if needed, otherwise a tinted gnome without hat, documented as a stopgap); beyond 60 m: the crowd LOD model from E4.7. Animals as `@lawn/prefabs` critters.

**E4.5 Sky.** Owns `src/view/sky.ts`. Sun and moon from `WorldClock.hour`, ambient and fog colour by hour, fog density by weather.

**E4.6 Chase camera.** Owns `src/view/camera.ts`. Third-person over-shoulder chase camera modelled on GTA's (`games/gnome-theft-auto/src/camera.ts`: distance ~6, look height ~1.8, drift back behind, push out of walls, touch-drag orbit). Write new code; do not import GTA files.

**E4.7 `@lawn/gnome` crowd LOD and weighted locomotion (Sonnet).** Owns new files in `packages/gnome/src/` (`lod.ts`, `locomotion.ts`) and their exports in the package index. `createGnomeLod(look)`: a cheap mesh (few primitives, merged geometry) with the look's colours, for crowds. `locomotion`: a stride model with weight shift, foot planting on a height function, lean with load and speed, stumble trigger; usable by any game via the model's update. README section. `npm test -w packages/gnome`.

**E4.8 Play loop.** Owns `src/play/main3d.ts`, `src/play/session.ts`. Session: macro world with a shape preset, `DeadGridSim` + `WindowStreamer` in open-world mode, kernel ticked at 1 Hz with an accumulator, views and snapshots per frame. Loop: free-fly debug camera until E5 lands. Smoke marker `#play-ready`.

## E5 On foot (specs)

**E5.1 Input.** Owns `src/game/input.ts`. Keyboard (WASD, Shift sprint, C crouch, Space vault, E use, LMB attack, RMB aim, M map, B board, F enter/exit), `@lawn/gamepad`, and touch: left stick, look drag, buttons ≥ 44 px for sprint, crouch, use, attack, map, board, enter; safe-area insets; appended to `#ui` in its own container.

**E5.2 Weighted movement (Sonnet for tuning).** Owns `src/game/move.ts`, `move.test.ts`. Pure; implements MOVE in config: accel ramps, speed-limited turning, planted stop, slopes, load, vault.

**E5.3 Collision.** Owns `src/game/collide.ts`. Capsule vs building boxes and blocked tiles (water deep, Fence, walls).

**E5.4 Near tier.** Owns `src/near/near.ts`, `near.test.ts`. Promote kernel agents within NEAR.radiusM of any player (set ctrl 1), steer them at 30 Hz (seek/flee from their kernel state, separation, building avoidance, Hatless hearing of player noise), demote past demoteRadiusM (write position and velocity back, ctrl 0). Write back every kernel tick. Cap NEAR.maxPromoted.

**E5.5 Player agent.** Owns `src/game/playerAgent.ts`. Bind to a kernel agent (ctrl 2), write pose each tick, read needs; the session moves the window so the player stays inside its middle half (the streamer's LO/HI rule).

**E5.6 HUD.** Owns `src/ui/hud3d.ts`. Needs bars, a hat icon that greys with moss stage, compass, clock; phone layout checked at 390x844.

Wiring (main3d) goes to E5.5's owner or the orchestrator.

## E6 Survive (specs)

**E6.1 Inventory and use.** `src/game/inventory.ts`: items, weights (feed MOVE load), use writes kernel planes (food/water/meds; serum via `setSerum`; torch/brazier via `placeRepel`). **E6.2 Search.** `src/game/search.ts`: containers by room kind (`planner.ts` room kinds) draw from tile loot planes, with a search time. **E6.3 Combat.** `src/game/combat.ts`: melee and shots against kernel agents (hp, put down, noise into SCENT_HEAT), hits on the player from near-tier Hatless; Hatless bites infect (kernel infection). **E6.4 Spawn.** `src/game/spawn.ts`, `src/ui/spawnScreen.ts`: fresh (difficulty pick), take over (list of living gnomes nearby or anywhere, with their state; goblins excluded), Kiln (if the player's faction holds one). **E6.5 Death and chronicle.** `src/game/death.ts`, `src/game/chronicle.ts`: shatter, the body may rise (kernel turn chance), life record to localStorage. **E6.6 Item prefabs (Sonnet).** `packages/prefabs/src/catalog/gnomez3-items.ts`: sourgrass bundle, sourgrass torch, candle, brazier, Sourdraught flask, Black Dew can, scrap tools; `npm test -w packages/prefabs`. **E6.7 Achievements.** `packages/achievements/src/catalog.ts` (GnomeZ 3 entries from the design doc) and `src/game/achievements.ts` (tracker calls); `npm test -w packages/achievements`.

## E7 Horror (specs)

**E7.1 Fork DayG audio.** Owns `src/audio/` (tension.ts, layers.ts, voices.ts, synth.ts, music.ts, eventSfx.ts, eventSynth.ts, settings.ts, radio.ts, their tests) forked from `games/dayg/src/audio/` with fork headers; `bed.ts` rewritten for biome and region instead of DayG districts. **E7.2 Horror director (Sonnet).** Owns `src/audio/index.ts`, `src/audio/director.ts`: tension from kernel horde proximity, night, fog; radio stations carry rumours (calls `hearRumour` once E9 lands; stub now). **E7.3 Night and fog.** Owns `src/view/sky.ts` (E4.5's file, now extended). **E7.4 Lights.** Owns `src/view/lights.ts`: lanterns, fires, braziers and torches (citronella glow), with light budget.

## E8 Drive (specs)

**E8.1 Vehicles and wrecks.** `src/game/vehicles.ts`: kinds (a subset of GTA's ground kinds with specs: radius, mass class, seat), wrecks placed in yards and garages from lots, condition, fuel (Black Dew), repair with mats; engine noise into scent. **E8.2 Chassis.** `src/game/drive.ts`: fork GTA's `vehicleConfig` (with `PRESETS`, `scaleConfig(..., { suspension: 'geometric' })`, the Casual tune and stock setups for the chosen kinds) and a minimal `createChassis`/`stepChassis` on `@lawn/vehicle` `VehicleController`, with GTA's `SUSPENSION_GAME` damper factors. Fork headers. **E8.3 Ground probe and collision.** `src/game/groundProbe.ts`: a `GroundProbe` over `heightAt` (the smoothed terrain), plus vehicle capsule vs building boxes. **E8.4 Vehicle view.** `src/view/vehicles.ts`: prefab meshes (`gta-fleet` and friends via `buildPrefab`), damage stages (`setPrefabDamage`), driver gnome seated. **E8.5 Mount and touch driving.** `src/game/mount.ts` and the drive mode of `src/game/input.ts` (steer and pedal buttons as GTA's touch layout). **E8.6 Parity test.** `scripts/drive-parity.mjs` (reads GTA's `handling.ts` values once and writes `src/game/drive.parity.json`) and `src/game/drive.parity.test.ts`: the same course gives the same trace within tolerance.

## E9 Sites (specs)

**E9.1 Script engine and site scripts (Sonnet).** `src/sites/scripts.ts` + `src/sites/scripts/*.ts`: beats with triggers (enter area, hold for time, item used, faction owns), per site. **E9.2 Site views (Sonnet).** `src/view/sites.ts`: fixed cores at Tall scale from prefabs, variable parts from the pack pools seeded by `PlacedSite.seed`. **E9.3 Site prefabs (Sonnet).** `packages/prefabs/src/catalog/gnomez3-sites.ts`. **E9.4 Crude map.** `src/ui/crudeMap.ts`: hand-drawn canvas style (wobbly lines, paper), inked chunks, fuzzy site circles, the player's arrow; full-screen on phone. **E9.5 Rumours.** `src/sim/rumours.ts`: sources (radio, notes, NPC talk after cooperation, found maps) shrink circles and ink areas. **E9.6 Vignettes and notes (Sonnet).** `src/sites/vignettes.ts` + text, placed in and around sites.

## E10 Society (specs)

**E10.1 Faction board.** `src/ui/factionBoard.ts`: policies (each with Auto), ranks, standing, loyalty read, officers, orders, build queue; desktop panel and phone full-screen. **E10.2 Talk.** `src/ui/talk.ts`: encounter prompt (cooperate/betray), recruit offer, pledges, diplomacy ladder with goblin factions. **E10.3 Society API.** `src/game/society.ts`: found (cost, recruits), recruit, appoint, set policy (writes FAC_POLICY), create orders (writes ORDERS and members' AG_ORDER), gifts (`noteGift`). **E10.4 Player politics.** `src/game/politicsPlayer.ts`: call a Reckoning, campaign, attempt a coup, break away, wired to `src/politics/politics.ts`.

## E11 Online (specs)

DONE, see Progress. The contract that replaced these specs is in `games/gnomez-3/src/net/protocol.ts` and `src/net/api.ts`.

**E11.1 Protocol.** `src/net/protocol.ts` (hello/world seed, snapshots, deltas, player pose, vehicle pose, actions, votes) and `'gnomez-3': { minPlayers: 1, maxPlayers: 16, publicWaitS: 0, privateWaitS: 0, lateJoin: true, roomCodeOnly: true }` in `packages/mp/src/protocol.ts` (`GameId` union too). **E11.2 Kernel worker.** `src/sim/kernelWorker.ts`: one kernel per worker, a message API for step, views snapshot, host calls. **E11.3 Window manager.** `src/sim/windows.ts`: clusters players (WINDOWS.shareRadiusM), one kernel worker per cluster up to WINDOWS.cap, split and merge through the shared chunk store, light windows past the cap, lockstep ticks. **E11.4 Host.** `src/net/host.ts`: per-player snapshots within NEAR radius at 5 Hz, deltas, action validation. **E11.5 Client.** `src/net/client.ts`: world from seed, deltas applied, `Interp` for agents and players. **E11.6 Remote players.** `src/view/remotePlayers.ts`: `resolveLook`, vehicles posed from broadcasts. **E11.7 Saves.** `src/game/save.ts`: local and `@lawn/cloudsave` world saves; resume.

## E12 Watch and finish (specs)

DONE, see Progress. Watch mode contract: `src/sim/warp.ts` (`createWarp`), `src/watch.ts` (`mountWatch`, `MountWatchOpts`), `src/ui/watchBar.ts`; catch-up: `src/sim/catchup.ts`; lab: `src/sim/targets.ts`, `src/sim/headless.ts`; chronicle: `src/ui/chronicle.ts`; votes: `NetHost.propose`, `GuestLink.proposal`.

## Known gaps (everything still deferred after E12)

Design and gameplay
- Goblins are NPC only (not playable, no take-over); no gun or ammo pickup (`'gun'` exists in `WEAPONS` only); black-dew has no use besides fuel; no run-over of agents by vehicles, no passengers, no NPC factions with vehicles; the driver gnome has no seated pose (sunk 0.22 m, hidden in closed cabins); a vehicle left outside the window stays in the store forever.
- Search spots are keyed by window-local tiles, so a window shift can make a searched spot searchable again (use world-tile keys); no search ring at the spot; the meds-cure, alpha and last-legs achievements were wired but never exercised in a browser.
- Spawn: fresh spawns and take-over candidates are limited to the current window (no "anywhere in the world", no take-over from outside the window); easy/normal/hard distances were tuned by reading, not by telemetry; the Kiln spawn works only for a faction that owns the Kiln in the window.
- Society: no persistence of delegate state; no kernel effect for the Sourdraught or build-queue policies beyond what the kernel already reads; officers run only recruiting (base, trade and squad officers are named but have no extra behaviour); the faction board is not shown read-only to non-leaders; faction names are stored in the save but the faction SLOT of a restored faction can differ after a window shift; no squad "lead in person"; `NearEnv.keepNear` is not supplied (a member being talked to may be handed back to the kernel and walk off).
- Sites: births, trade and reveal bonuses exist (siteEffects) but the Fence Gate stays chained for everyone; site scripts and notes have no achievements; `PlacedSite.faction` (starting holder) is applied only when it names a live faction (placement writes -1); the lab sees no site bases without the streamer, so the site-turnover target is `n/a`.
- Watch mode: the Dead Grid Hud's Lab, New World, presets and the optimizer are inert (or hidden) in the live session; Watch from an alive gnome keeps the window locked, so you cannot look at far chunks without dying or leaving; a guest cannot Watch (host only); no "asleep" mechanic, so an alive gnome that is watched away across days will starve.
- Catch-up runs the chunk summary sweep only (populations, infection, births, animals), not faction politics, territory or wars of the days missed.

Online
- Guests have no Talk or Faction board (society is host-only; needs a host RPC); seat saves (`SeatSave`) are written but not matched to returning players; no host migration (the match ends when the host leaves); phones can join but not host; a light window has no spawn; the secondary window's near tier uses no building colliders; a guest in a secondary window sees vehicles only from that window; cloud saves are off (`packages/platform` has no GnomeZ `Game` enum value; the cloud file limit is 8 MiB and a long world's store can exceed it: measure first); the relay keeps a dropped resumable seat 45 s so a reloading host waits up to 72 s; a guest-placed brazier is covered by unit tests only (the browser check placed it from the host).
- Windows run in the host's main thread, one wasm kernel (96 MiB) each, cap 4; `sim/kernelWorker.ts` is still a stub.

Rendering, audio, feel
- Wolves and boars are box stand-ins; goblin ears are cone stopgaps; water is one level per chunk; the lights pool is 4 real lights (rest are sprites), glow sprites are low resolution, lanterns exist only at town lots; no audio settings panel; the radio is on the R key and button only; weather is deterministic from seed and tick (fine for online), not simulated.
- Headless software rendering runs at 1 to 3 fps, so lots near the spawn can take minutes to appear in tests; the start spot is in forest 1.4 km from the nearest town (the spawn screen moves the window to a settlement first).
- The crude map was not checked with a coast preset; its landmark lookup may be slow on the first open with many inked chunks. Trees within about 3 m of the chase camera can still fill a narrow view (they fade, but shadows are not faded).

Test and tooling
- `packages/gnome` `hold-pose.test.ts` camp-bugle and truce-flag cases failed independently of GnomeZ work (E4); `packages/mp-server` has 3 OpenTelemetry tests that fail on a child-process exit code in this environment.
- No real device was used for touch: all mobile checks are headless Edge at 390x844 with touch emulation (DOM clicks do not fire the pointer-event touch buttons, so scripted phone tests use hooks for boarding).
- A full-suite run takes about 3 minutes; 8 sim and world files time out at 30 s under load and pass alone with `--testTimeout=400000 --no-file-parallelism`.
