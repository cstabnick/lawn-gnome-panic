# Homeward Gnome roadmap

Goal: build the slice of Homeward Gnome (`games/homeward-gnome`), the strand-style carrier game in the Yard's Far
Beds designed in [docs/design/homeward-gnome/](../design/homeward-gnome/README.md): one evening of play (30-45 min)
that proves the loaded walk is fun on its own. Three locations on one continuous map (Pothouse Post and the Soaks,
Spillford on the Spill, Cobblestair), five deliveries in order, ten buildable pieces with wear, stamina, a 24-minute
day with rain, creek and wind, a serialisable `WorldState` with a seeded shared layer, desktop/pad/phone controls, six
achievements, the player's own gnome, and the `parcel-dash` party slice.

- Mobile: yes, from the first epic (touch controls, phone layouts, quality setting for grass, rain and shadows).
- Online: single-player in the slice; the shared layer is designed and seeded from a file (see "Later: online" below).
- Party slice: `parcel-dash`, in E3.

Files: [contracts](homeward-gnome/contracts.md) (every shared type, constant and signature) ·
[worker environment](homeward-gnome/_env.md) · [E0](homeward-gnome/E0-foundation.md) ·
[E1](homeward-gnome/E1-areas.md) · [E2](homeward-gnome/E2-slice-polish.md) · [E3](homeward-gnome/E3-party-slice.md)

## Shape

| Epic | Done when | Issues | Depends on |
|---|---|---|---|
| E0 Foundation | the game builds and runs a gnome in an empty world; every type, constant, event and stub signature exists; lore/AGENT_INDEX/party rows and seven empty prefab catalog files registered | 5 (E0.1 -> E0.2 -> E0.3 + E0.4 -> E0.5) | none |
| E1 Areas | every area filled in parallel: world, rules, walk, view, HUD/touch/input, sound and effects, prefabs, lore, lines, the cloud save id; a loaded gnome walks the Soaks, wobbles, falls and spills; build, tests, lore, smoke, zfight pass | 64, all parallel | E0 |
| E2 Slice and polish | D1-D5 chain end to end, seeded shared pieces, cloud slot, achievements wired, smoke/zfight/phone checks pass, two demo GIFs | 7 (E2.1-E2.4, E2.7 parallel -> E2.5 -> E2.6) | E1 |
| E3 Party slice | `parcel-dash` passes `testMinigame`, `#minigame` plays, the base game unchanged | 3 (E3.0 -> E3.1 + E3.2) | E2 |

Dependency order: E0 -> E1 -> E2 -> E3. Inside E0 the order is a short queue (the scaffold must exist before files go
in, and stubs import the types); E0 is almost entirely verbatim copying from `contracts.md`, so the planner may do it
in one sitting instead of launching workers. Inside E1 nothing waits on anything. Inside E2, E2.5 touches any file and
runs alone; E2.6 records the working game. E3.0 is the planner's scaffold so E3.1 and E3.2 own one file each.

Each issue's checks: `npx tsc --noEmit -p games/homeward-gnome` and its own vitest file always; issues with a port run
their own dev server, `bash tools/smoke.sh` and the 390 x 844 / 844 x 390 screenshots; issues that put things on the
ground run `npm run zfight`. `npm run build -w games/homeward-gnome` and the full `npm test` are the end-of-epic check
(the build writes `dist/`, so parallel workers do not run it). Ports: 5212 the game; 5231-5262 one per visual issue.

## Decisions (contradictions in the design, resolved)

1. **Epic cut.** slice-plan-notes suggests "1 Walk the Soaks, 2 Build and weather, 3 Party slice"; this plan instead
   puts every area into one wide E1 and the wiring and checks into E2 (fewer epics, more parallel). The content is the same.
2. **Scaffold source.** slice-plan-notes says `--from sample-3d` then strip it; sample-3d carries a battle royale,
   netcode, weapons and music, so E0 copies `giant-pup` (a ten-file three.js game) and empties `src/` instead.
3. **`HIP_H` is not in `packages/gnome/src/anatomy.ts`.** It lives in the game's `config.ts` as 0.30 (the model's leg
   pivot height in `model.ts`). No package change: `model.update` with zero velocity writes the legs and arms to 0,
   `rig.position.y` to 0 and settles its sway, so the layer's pose applied afterwards wins (no `externalLocomotion` opt-out).
4. **Balance numbers.** As written, a comfortable 15 kg back load rests past STUMBLE (equilibrium
   `a * offset / (k - a)` = 0.5 rad from the fore-aft centre-of-mass offset), and with the slot heights a full 30 kg
   load is stable fresh (a 19.8 < k 20), which breaks two of the slice's own acceptance tests. Decided: slot positions
   are measured from the hip; `POSTURE_TRIM` 0.85 cancels 85 % of the static fore-aft offset (the gnome leans into the
   straps, which is what the walk's `LEAN_LOAD` draws); `LOAD_A` 0.9 -> 1.1. Then: unloaded a 6; 15 kg a 12.6
   (stable, unstable under stamina ~18, as the design says "about 20"); 30 kg a 22.8 (falls in about 3 s unbraced,
   holds braced at k 40).
5. **The Ford's depth.** world.md wants the Ford deep "once CREEK_RISE passes 0.15", but CREEK_RISE is 0.18 at full
   rain and the Ford is 0.10 dry, so it can only reach 0.28. Kept CREEK_RISE 0.18: the Ford is shallow dry and wade in
   rain (matching world.md's "0.28 m in rain"); deep water is the Narrows and the pools, and a risen creek turns the
   0.2 m spots deep. The water test uses level 0.26 for "deep at the Ford".
6. **Time units.** Pars are in "in-game minutes" but the day is 24 real minutes for 24 in-game hours. Decided: par
   times are seconds of the day clock (D1 300 s = 5 real minutes); one in-game hour (for `W_HOUR`) is 60 s of clock;
   D5's par "dusk" means delivered by `DUSK_START` (1140 s) on the same day.
7. **Hurry key.** "Ctrl (hold)" plus WASD makes Ctrl+W, which closes the browser tab and cannot be blocked. Hurry is
   Space (hold) or double-tap W; Ctrl is unused.
8. **Trust after a "Thanks".** `+0` for Thanks would leave a settlement unlit after its delivery, against "each
   delivery reconnects a settlement". Trust after any delivery is `max(1, trust + gain)`.
9. **Comfrey in two places.** She receives D3 at the foot camp, receives D4 on Cobble Top and gives D5 there, and the
   D4 casting departs from the camp. She stands at the camp until D3 is delivered, then on Cobble Top; D4 is taken from
   the stores crate at the camp (no giver line).
10. **Day-1 rain.** "Rain at the start of the Spillford delivery" is an event, not a `(seed, day)` spell. Day 1's
    spells are scripted by clock, and taking D2 on day 1 inserts a 240 s rain spell from that moment; taking D5 on
    day 1 clears the rest of the day and sets the crosswind (from the Soaks, "on your left all the way down").
11. **Wind at height.** `(1 + y / WIND_HEIGHT)` gives 3.7x at Cobble Top, which tips any load over in a moderate
    wind. The factor is capped at 2 (`WIND_MUL_MAX`), times 1.3 on the exposed Saddle and top; the day-1 crosswind
    then puts a light load near STUMBLE unless the player leans into it, which is the intended test.
12. **Wetness grid "per location".** The map is one continuous level, so one 4 m grid covers it (75 x 55 cells),
    saved as integers 0..20.
13. **Shared files that every issue would edit.** `src/ui/style.css` is dropped (each UI module injects its own
    prefixed `<style>`); the one prefab catalog file `homeward-gnome.ts` becomes seven files registered in E0; props
    move to a paint file so terrain heights and dressing are authored in parallel.
14. **Achievements need their rewards first.** The achievements test checks that each reward prefab exists, so the
    catalog entries move to E2 (after E1's reward prefabs), with the in-game wiring.
15. **WorldState additions.** `jobs.takenAt` and `takenDay` (a par needs the pickup time), `rationDay`, `story` flags,
    `stats` (the end card), `variant` on paths and `npcTippedDay` on pieces. The rest of mechanics §9 is kept.
16. **Stubs do not throw.** slice-plan-notes says stubs throw "not implemented"; the main loop calls them every frame,
    so they return trivial values instead and the game runs (and smoke-checks) from the end of E0.
17. **D2 short delivery.** "Use two planks and deliver two (Many thanks)" is not reachable by the condition rule alone
    (a missing plank is not a damaged one). A short delivery is graded on what arrives, capped at Many thanks, and paid
    in proportion.
18. **Spillford's bridge.** The Ford is 7 m wide and a plank bridge spans 5 m; the bridge Spillford builds after a full
    D2 crosses the 4.4 m narrow just below the Ford (a creek row at z 8 with half-width 2.2).
19. **Ledges on a heightmap.** A "ledge" is a face steeper than `TOO_STEEP_DEG`; the step-up (0.12-0.5 m) happens at
    piece ends and other abrupt edges. A ladder may lean up to 1.5 m horizontally onto its ledge.
20. **Ground samples for the feet.** The layer is pure numbers and cannot sample terrain, so `groundL`/`groundR` are
    three samples each (0.3 m behind, under, 0.3 m ahead) instead of one value at a predicted landing.
21. **The cloud slot needs a server id.** `@lawn/cloudsave` addresses games by the proto `Game` enum, so E1 P1 adds
    `GAME_HOMEWARD_GNOME = 15` and regenerates the Go and TS code; the server must be redeployed before it syncs (until
    then the slot reports "off" and play is local). Merge rule: the later (day, clock) wins, pieces are a union by id,
    tips take the max.
22. **First tuning knob to watch.** `W_HOUR` 4 per 60 s on the move caps stamina at 40 after 15 minutes of walking;
    kept as designed (resting clears it), and flagged for the E2.5 tuning pass.

## Later: online (backlog note only, not planned in an epic)

The design's online play is asynchronous: other carriers' pieces appear in your world, never the carriers. The slice
proves the layer from `src/data/shared-seed.json`. To go online later:

1. Own pieces already sync through the E2.2 cloud slot (merge mode).
2. A "Post board" endpoint on `packages/platform-server`: takes each carrier's recent pieces and hands every player a
   sample of others' per region (cap 30 per region, rated first); they merge in as `origin: 'shared'`; hat-tips go
   back as counters. Needs a proto service, a store and an abuse budget (wayposts use 8 fixed messages, so no free
   text to moderate).
3. Optional live mode through `@lawn/mp` (add `homeward-gnome` to `GAMES`, 1-8 players, drop-in, one browser hosts) to
   see other carriers walk and hand cargo over; pieces still go through the Post board.

Why not now: it doubles the slice and needs a server endpoint.

## Tracker

Status: `not started` -> `running` -> `done` (checks passed) / `blocked` (reason in Notes).

| Issue | Title | Epic | Agent | Owns | Status | Notes |
|---|---|---|---|---|---|---|
| E0.1 | Scaffold and registrations | E0 | haiku | games/homeward-gnome scaffold, AGENT_INDEX row, lore settings row, party backlog row, 7 prefab catalog files | done | |
| E0.2 | Contract files | E0 | haiku | types.ts, config.ts, events.ts, world/locations.ts, rules/rng.ts | done | |
| E0.3 | Rule and world stubs, stepWorld, data skeletons | E0 | haiku | src/rules/*, src/world/* (stubs), data JSON skeletons | done | |
| E0.4 | Walk, view, UI, audio and app stubs | E0 | haiku | src/walk, src/view, src/ui, src/audio, src/fx, settings, dev, achievements, cloud, data/lines | done | |
| E0.5 | Main loop, context and basic input | E0 | haiku | main.ts, ctx.ts, input.ts | done | |
| W1 | Terrain heights | E1 | sonnet | world/terrain.ts, level JSON | not started | |
| W2 | Water | E1 | haiku | world/water.ts | not started | |
| W3 | Ground paint and props | E1 | sonnet | world/ground.ts, paint JSON | not started | |
| R1 | Load | E1 | haiku | rules/load.ts | not started | |
| R2 | Balance | E1 | haiku | rules/balance.ts | not started | |
| R3 | Stamina | E1 | haiku | rules/stamina.ts | not started | |
| R4 | Surface | E1 | haiku | rules/surface.ts | not started | |
| R5 | Wetness and soak | E1 | haiku | rules/wet.ts | not started | |
| R6 | Movement | E1 | haiku | rules/move.ts | not started | |
| R7 | Falls and loose cargo | E1 | haiku | rules/fall.ts | not started | |
| R8 | Weather and day | E1 | haiku | rules/weather.ts | not started | |
| R9 | Placement: ground pieces | E1 | haiku | rules/place.ts | not started | |
| R10 | Placement: lines | E1 | haiku | rules/placeLines.ts | not started | |
| R11 | Building | E1 | haiku | rules/build.ts | not started | |
| R12 | Pieces: decks, wear, tips | E1 | haiku | rules/pieces.ts | not started | |
| R13 | Climb, zip, haul | E1 | haiku | rules/climb.ts | not started | |
| R14 | Jobs | E1 | haiku | rules/jobs.ts | not started | |
| R15 | Economy | E1 | haiku | rules/economy.ts | not started | |
| R16 | Interaction | E1 | haiku | rules/interact.ts | not started | |
| R17 | NPCs | E1 | haiku | rules/npcs.ts | not started | |
| R18 | Save and merge | E1 | haiku | rules/save.ts | not started | |
| R19 | Story and the day | E1 | haiku | rules/story.ts | not started | |
| A1 | Walk signals | E1 | haiku | walk/signals.ts | not started | |
| A2 | Gait | E1 | haiku | walk/gait.ts | not started | |
| A3 | Upper body and arm clearance | E1 | haiku | walk/upper.ts, walk/armClear.ts | not started | |
| A4 | Special poses | E1 | haiku | walk/special.ts | not started | |
| V1 | Sky and light | E1 | haiku | view/sky.ts | not started | port 5231 |
| V2 | Ground mesh | E1 | haiku | view/ground.ts | not started | port 5232 |
| V3 | Long grass | E1 | haiku | view/grass.ts | not started | port 5233 |
| V4 | Water surface | E1 | haiku | view/water.ts | not started | port 5234 |
| V5 | Scenery props | E1 | haiku | view/props.ts | not started | port 5235 |
| V6 | Fixed pieces | E1 | haiku | view/pieceMeshes.ts | not started | port 5236 |
| V7 | Line pieces | E1 | haiku | view/pieceLines.ts | not started | port 5237 |
| V8 | Ghost and builder tags | E1 | haiku | view/ghost.ts | not started | port 5238 |
| V9 | Cargo | E1 | haiku | view/cargo.ts | not started | port 5239 |
| V10 | Carrier | E1 | haiku | view/carrier.ts | not started | port 5240 |
| V11 | NPCs view | E1 | haiku | view/npcs.ts | not started | port 5241 |
| V12 | Camera | E1 | haiku | view/camera.ts | not started | port 5242 |
| U1 | HUD | E1 | haiku | ui/hud.ts | not started | port 5243 |
| U2 | Touch controls | E1 | haiku | ui/touch.ts | not started | port 5244 |
| U3 | Input | E1 | haiku | input.ts | not started | port 5245 |
| U4 | Pack screen | E1 | haiku | ui/pack.ts | not started | port 5246 |
| U5 | Build sheet | E1 | haiku | ui/build.ts | not started | port 5247 |
| U6 | Map | E1 | haiku | ui/map.ts | not started | port 5248 |
| U7 | Jobs, stall and grade cards | E1 | haiku | ui/jobs.ts | not started | port 5249 |
| U8 | Dialogue | E1 | haiku | ui/dialog.ts | not started | port 5250 |
| U9 | Pause, settings, end card | E1 | haiku | ui/pause.ts | not started | port 5251 |
| S1 | Sound effects | E1 | haiku | audio/sfx.ts | not started | port 5255 |
| S2 | Ambience | E1 | haiku | audio/ambience.ts | not started | port 5256 |
| S3 | Music | E1 | haiku | audio/music.ts | not started | port 5257 |
| F1 | Footprints | E1 | haiku | fx/footprints.ts | not started | port 5252 |
| F2 | Splashes and flecks | E1 | haiku | fx/splashes.ts | not started | port 5253 |
| F3 | Rain | E1 | haiku | fx/rain.ts | not started | port 5254 |
| C1 | Prefabs: gear | E1 | haiku | homeward-gnome-gear.ts | not started | |
| C2 | Prefabs: pieces A | E1 | haiku | homeward-gnome-pieces-a.ts | not started | |
| C3 | Prefabs: pieces B | E1 | haiku | homeward-gnome-pieces-b.ts | not started | |
| C4 | Prefabs: scenery A | E1 | haiku | homeward-gnome-scenery-a.ts | not started | |
| C5 | Prefabs: scenery B | E1 | haiku | homeward-gnome-scenery-b.ts | not started | |
| C6 | Prefabs: rewards | E1 | haiku | homeward-gnome-rewards.ts | not started | |
| C7 | Prefabs: neck rewards | E1 | haiku | homeward-gnome-rewards-neck.ts | not started | |
| L1 | Lore: places | E1 | sonnet | place entries, garden-gate.md | not started | |
| L2 | Lore: people, faction, terms, ruling | E1 | sonnet | person/faction/term entries, two existing entries, rulings.md | not started | |
| L3 | Dialogue lines | E1 | sonnet | src/data/lines.ts | not started | |
| P1 | Cloud save game id | E1 | sonnet | common.proto + regenerated code, save_test.go | not started | server redeploy needed afterwards |
| E2.1 | Shared seed pieces and salvage | E2 | haiku | data/shared-seed.json, rules/seed.ts | not started | port 5260 |
| E2.2 | Cloud save slot | E2 | haiku | cloud.ts | not started | needs P1 |
| E2.3 | Achievements | E2 | haiku | packages/achievements catalog, achievements.ts | not started | |
| E2.4 | Delivery chain: dev params and scenario tests | E2 | haiku | dev.ts, scenario.test.ts, chain.test.ts | not started | port 5261 |
| E2.7 | README and index | E2 | haiku | game README, AGENT_INDEX row | not started | |
| E2.5 | End-to-end check and fixes | E2 | sonnet | any file (runs alone) | not started | after E2.1-E2.4, E2.7 |
| E2.6 | Demo GIFs | E2 | haiku | demos/*.json | not started | after E2.5; planner uploads via media-upload MCP |
| E3.0 | Slice scaffold and entry split | E3 | planner | new-mini output, main.ts/app.ts split, stubs | not started | |
| E3.1 | Slice rules and the course | E3 | haiku | minigames/parcel-dash.ts, minigames/course.ts | not started | |
| E3.2 | Slice view | E3 | haiku | minigames/parcel-dash-view.ts | not started | port 5262 |
