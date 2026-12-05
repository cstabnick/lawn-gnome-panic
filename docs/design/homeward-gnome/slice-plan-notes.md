# Homeward Gnome: slice plan notes

Input for the decompose skill. Every feature of the slice, grouped by area (file ownership), with acceptance criteria.
Numbers come from [mechanics.md](mechanics.md) and [walk-and-animation.md](walk-and-animation.md); the planner pastes
the parts each issue needs.

Game: `games/homeward-gnome`, three.js: scaffold with `npm run new -- homeward-gnome --from sample-3d` (a three.js game),
then strip it to an empty scene. Setting `the-yard`. Single-player. Mobile: yes. Online: designed, not built (README).

## Foundation (planner, before any worker)

Types and stubs only, so every issue codes against the same shapes:

- `src/config.ts`: every tuning constant from mechanics §10 and the animation tuning table, as named exports.
- `src/types.ts`: `Vec3`, `ItemKind`, `ItemStack` (`kind`, `count`, `condition`, `soak`), `HodSlotId`
  (`low|mid|high|hookL|hookR|hands`), `HodSlots`, `GroundType` (numeric enum, the codes the walk signal uses),
  `PieceKind`, `Piece`, `LooseItem`, `Job`, `JobId`, `Grade`, `SettlementId`, `LocationId`, `Spell`, `WorldState`
  (exactly mechanics §9), `CarrierState` (pos, vel, facing, tilt `[p, q]`, tiltVel, stamina, weariness, chips, mode
  `walk|stumble|fall|getup|stepup|climb|zip|sit|rest`, climb info), `InputState` (move `[x, z]`, lean -1..1, brace,
  hurry, interact count, setDown count, build actions).
- `src/events.ts`: a tiny typed event bus. Event names and payloads, final:
  `delivered {jobId, grade, condition, soakMax, ms}`, `fell {fromHeight, spilled: number}`, `stumbled`, `chipped`,
  `built {piece}`, `pieceUsed {pieceId, by: 'me'|'npc'}`, `tipped {pieceId, by: 'me'|'npc'}`, `zipArrived {mass}`,
  `rested {day}`, `dayPhase {phase}`, `weather {spell}`, `jobTaken {jobId}`.
- Stubs that throw "not implemented" for each module below, with their final signatures.
- `src/main.ts` skeleton: `await loadMyGnome()`, renderer, fixed-step loop (1/60 s) calling `stepWorld(state, input, dt)`
  then the views, `#ui` child container.

## World and generation

Files: `src/world/level.ts`, `src/world/terrain.ts`, `src/world/ground.ts`, `src/data/far-beds-1.level.json`,
`src/data/shared-seed.json`, `src/world/locations.ts`.

| Feature | Acceptance |
|---|---|
| Level document for the slice map (300 x 220 m) with stamps for the Soaks bank, the creek bed, the meadow, the Cobblestair ledges (as `flatten` terraces), and a `water` path for the Spill | `heightAt(x, z)` gives y ≈ 4 on the Soaks, 0-0.5 in the creek bed, ≈ 16 at Cobble Top (test with the world.md coordinates); ledge heights 1-2.5 m |
| `heightAt`, `normalAt`, `slopeAt(x, z, facing)` → `[along, side]` | pure; finite everywhere in bounds; unit-tested on a stamp |
| Ground type grid (1 m cells) from `data.ground` (rects and polylines painted per type) | `groundAt` returns the types in world.md at the named points (puddle field shallow, Stair rock, Scree gravel, meadow soil) |
| Water: creek depth from the path's bed and `creekLevel` | at the Ford: < 0.15 at level 0, 0.15-0.35 at level +0.15, > 0.35 at +0.18; deep at the Narrows always |
| Current vector along the Spill | points downstream, stronger in riffles; zero off the water |
| Locations and receivers (`locations.ts`): zones, settlement ids, receiver positions, depot, shelters | the five jobs' pickup and drop points resolve |
| Shared seed pieces | loads 6 pieces, all valid under the placement rules |

## Physics and rules

Files: `src/rules/load.ts`, `src/rules/balance.ts`, `src/rules/stamina.ts`, `src/rules/move.ts`,
`src/rules/weather.ts`, `src/rules/build.ts`, `src/rules/jobs.ts`, `src/rules/world.ts` (`stepWorld`, save/load).
All pure: no three.js, no DOM. These are what the party slice imports.

| Feature | Acceptance |
|---|---|
| Hod: put/take items per slot with limits; auto-pack; mass, `r`, COM | auto-pack puts heaviest low, refuses `r > 2`, never puts fragile on hooks; COM of a lopsided hook load has `comSide` ≠ 0 |
| Speed from terrain, slope, load, mode | numbers match mechanics §1 and §4 tables (table-driven test) |
| Balance per axis with disturbances, wobble/stumble/fall states, recovery window | unloaded on flat ground never leaves steady; 30 kg unbraced on flat ground falls within 10 s with no input; braced it does not; correct lean during a stumble recovers |
| Fall and spill | items leave the right slots; spilled items roll above `ROLL_SLOPE`, drift downstream in water, take `fragility * FALL_DMG`; a chip is added |
| Drops and step-ups | 0.3 m step-up allowed unloaded, refused at 0.4 m with hands full; 1.5 m drop is a fall + chip |
| Stamina, weariness, food | drain and regen rates per mechanics §3; 0 stamina halves speed; rest clears weariness and chips |
| Slope limits, dry and wet | at 30° dry the gnome walks slowly; at 30° wet it slides back |
| Weather and day | `(seed, day)` gives the same spells every time; day 1 matches the script; wetness rises in rain and dries after; creek level lags rain by about 60 s |
| Wind with gusts and height | stronger at Cobble Top than in the Soaks for the same spell |
| Soak | uncovered paper in rain soaks; covered does not; wading soaks the `low` slot |
| Building: validation per piece, ghost result with a reason, cost from the hod, build time | every rule in mechanics §6 has a pass and a fail test; the reason strings name the limit |
| Piece use: walking on planks/bridges/paths as `built` ground; ladder and rope climb; rope haul; zip ride | a ladder refuses `r > LADDER_MAX_R`; a zip ride reaches the far anchor and speed grows with load |
| Wear, weathering, repair, salvage, hat-tips | wear per use and per day; broken at 0; repair +50 %; well-loved halves weathering |
| Jobs: take, deliver, grade, pay, trust | grades per mechanics §7; trust thresholds unlock the stall and the shelter; lost parcel return counts |
| `stepWorld(state, input, dt)` and `saveWorld`/`loadWorld` | round-trips JSON; a saved state under 64 KB; loading drops invalid pieces |
| NPC use of pieces (Pip and settlement gnomes) | in the slice, settlement gnomes walk a short loop that crosses the player's nearby pieces and fire `pieceUsed` / `tipped` with `by: 'npc'` |

## View and meshes

Files: `src/view/scene.ts`, `src/view/ground.ts`, `src/view/water.ts`, `src/view/sky.ts`, `src/view/props.ts`,
`src/view/pieces.ts`, `src/view/cargo.ts`, `src/view/carrier.ts`, `src/walk/*` (signals and the procedural layer),
`src/view/npcs.ts`, `src/view/camera.ts`.

| Feature | Acceptance |
|---|---|
| Ground mesh from `heightAt`, coloured by ground type and darkened by wetness (blend in the material, no flat overlays) | mud visibly darker after rain; `npm run zfight` clean |
| Long grass (instanced blades) on `longgrass`, parting around the gnome | 60 fps budget on a mid phone: grass density drops with a quality setting |
| Water surface for the Spill that rises with `creekLevel`, flow-direction ripples | stepping stones go under when the creek rises |
| Sky, sun, dusk light, rain particles, fog by weather | dusk visibly warmer and darker; night hides ground tint |
| Scenery placement from the level's `props` with `buildStaticPrefabs` | the Pothouse, Spillford homes, rocks, sprinklers in place; draw calls for scenery under 30 |
| Pieces: build each kind from prefabs (content.md), ropes and cables as tubes, sag for rope bridges, damage stages from wear, ghost material (green/red, transparent) | every kind renders at min and max span; ghost updates every frame; broken pieces look broken |
| Cargo on the hod: items parented to the hod's slot pivots; front carry between the hands; spilled items in the world | a lopsided load looks lopsided |
| The carrier: `createGnomeModel(look)`, `carrier-hod` worn with the back slot overridden, the procedural `carry-walk` layer driven by `toSignals` | walk tests in walk-and-animation.md pass; feet do not slide on flat ground (visual check + test) |
| Shared pieces marked: the builder's name on a small tag when near, hat colour on wayposts | |
| NPCs at the settlements (gnome models with fixed looks, idle and a short walk loop) | Pip walks across the player's plank at Spillford |
| Camera: follow, orbit, pull back in the open, close on ledges, small roll from tilt | never clips into the Pothouse or rocks |

## HUD and UI

Files: `src/ui/hud.ts`, `src/ui/touch.ts`, `src/ui/pack.ts`, `src/ui/build.ts`, `src/ui/map.ts`, `src/ui/dialog.ts`,
`src/ui/jobs.ts`, `src/ui/style.css`. All under one container appended to `#ui`.

| Feature | Acceptance |
|---|---|
| Balance arc (top centre): needle for roll, a dot for pitch, green/amber/red zones | matches the rule state; readable at 390 px wide |
| Stamina ring (round the Interact button on touch, bottom-left on desktop) with the weariness cap shown as a grey slice | |
| Load readout: kg and `r`, "Overloaded" in amber over 1 | |
| Context prompt (one line: "F Climb", "Hold Shift to brace") and the touch Interact label | |
| Pack screen: hod drawing with 6 slots, drag and drop (mouse and touch), auto-pack, oilcloth toggle, live COM marker | works with touch only; slot targets ≥ 44 px |
| Build sheet: pieces with cost, can't-afford state, ghost reason line, Rotate / Confirm / Cancel, second-touch span end | a full build is possible at 390 x 844 with no keyboard |
| Map: the three locations, the player, pieces (mine and shared), wayposts, settlements lit by Trust ≥ 1, a route marker | |
| Job board and delivery card: cargo list, receiver, par; grade card on delivery with acorns and Trust | |
| Dialogue lines (one box, tap to continue) for receivers and the depot | |
| Touch controls: floating stick, lean pads, Brace, Interact (long-press = set down), Hurry by hard push; safe-area insets; portrait and landscape layouts | checked at 390 x 844, 844 x 390 and desktop with the smoke test; no hover-only UI |
| Gamepad via `@lawn/gamepad` `firstPad()` | mapping in README |
| Pause menu with Settings (tilt lean on/off, grass density, camera sensitivity) and the end-of-slice card | |
| Achievements: `createAchievementTracker({ game: 'homeward-gnome', ui })`, calls from the events | the six fire in a scripted test run (dev URL params below) |

## Audio and effects

Files: `src/audio/sfx.ts`, `src/audio/ambience.ts`, `src/fx/*`. WebAudio synthesis, no files (or CC0 with CREDITS.md).

| Feature | Acceptance |
|---|---|
| Footsteps per ground type, louder and lower with load | distinct on grass, mud, rock, water, plank |
| Hod creak with wobble; a wooden rattle on a stumble; fall thump and scatter | |
| Ambience: wind in grass, the creek (louder when risen), rain, birds by day, crickets at dusk | creek volume follows `creekLevel` |
| Sprinkler tick and spray; gust whoosh 1 s before a gust | |
| Build hammer loop; delivery chime; zip whirr | |
| Footprints (decals on `LAYER.decal`, capped), splashes, rain streaks, mud flecks | `npm run zfight` clean |
| A quiet music bed per location (simple synth pads) that fades out on the move and in near settlements | no music during the party slice |

## Tests

Files: `src/**/*.test.ts` (vitest), owned by the issue that owns the module, plus `src/scenario.test.ts`.

| Feature | Acceptance |
|---|---|
| Rule tests listed above | `npm test -w games/homeward-gnome` passes |
| Walk tests from walk-and-animation.md | pass |
| Scenario: a scripted input run of D1 (pack, walk the ridge route, deliver) with `stepWorld` only | delivers with "Hat off" in under par |
| Dev URL params for checks: `?loc=soaks|spillford|cobblestair`, `?job=d1..d5`, `?day=1&clock=1100`, `?rain=1`, `?god` (no falls) | smoke and zfight runs use them |
| Smoke: `bash tools/smoke.sh <url> <markers>` with the HUD's markers | no console errors at desktop and phone sizes |
| `npm run zfight -- <url>?loc=...` for each location | `ZFIGHT OK` |

## Shared catalogs

Separate issues, file-disjoint from the game.

| Catalog | Work | Acceptance |
|---|---|---|
| `packages/prefabs/src/catalog/homeward-gnome.ts` (new) + `index.ts` registration | New prefabs: `carrier-hod` (pivots, modes `bare`/`covered`), `waypost` (8 modes), `walk-plank`, `rope-anchor-stake`, `rope-bridge-slat`, `flagstone-path`, `carrier-shelter`, `zip-anchor-post`, `zip-trolley`, `pothouse-post`, `jam-jar-house`, `boot-house`, `tin-house`, `long-post-box`, `lookout-pinwheel`; `worn`/`broken` damage stages on the six pieces named in content.md | `npm test -w packages/prefabs` passes; each looked at in the gallery |
| Same file: reward prefabs | `post-carrier-cap` (wear-head), `seed-packet-pendant` (wear-neck), `clay-tile-trowel` (hold), `waypost-pennant-pack` (wear-back), `pulley-wheel-pendant` (wear-neck), `dusk-lantern-hood` (wear-head) | prefab tests and `npm test -w packages/gnome` (neck clearance) pass |
| `packages/achievements/src/catalog.ts` | The six achievements in content.md, `game: 'homeward-gnome'`, `gameTitle: 'Homeward Gnome'`, `homeward-before-dark` exclusive, `homeward-well-trodden` with `target: 10` | `npm test -w packages/achievements` passes |
| `docs/lore/` | Everything in content.md "Lore to record later": the setting row, the ruling, place/faction/term/person entries, `games:` additions on Nettle Haybale, Yarrow Teacup and the Garden Gate | `npm run lore` passes |
| `AGENT_INDEX.md` | The game's row (port, commands, files) | |
| `packages/party/README.md` backlog | The `parcel-dash` row, status `building` when epic 3 starts | |

## Suggested epics

| Epic | Contents | Done when |
|---|---|---|
| 0 Foundation | the planner's types, config, events, stubs, main skeleton | `npm run build -w games/homeward-gnome` passes with stubs |
| 1 Walk the Soaks | world/gen for the whole map, load, balance, stamina, move, the walk layer, carrier view, ground and grass, HUD balance/stamina, touch stick and lean, footsteps; prefab catalog issue (hod first) | a loaded gnome walks the Soaks, wobbles, falls, spills; D1 deliverable; smoke at phone and desktop |
| 2 Build and weather | weather and day, water, all 10 pieces (rules, view, build UI), wear and tips, jobs D2-D5, map, NPC loop, shelter rest and save, audio and ambience; achievements and lore issues | the full slice is playable start to finish; all tests, smoke, zfight per location |
| 3 Party slice | `parcel-dash` via `npm run new-mini -- homeward-gnome parcel-dash`; built from `rules/load`, `rules/balance`, `rules/move`, `world/terrain` (a small fixed patch of the Soaks), CPU = steer to the goal and slow on wobble; places by finish time then distance left; the `#minigame` entry split | `npm test -w games/homeward-gnome` (slice contract) passes; `#minigame` plays |

## Risks to watch

- The model's built-in walk fighting the layer: the foundation verifies `model.update` with zero velocity leaves the
  legs alone; otherwise it adds the package opt-out described in walk-and-animation.md.
- Grass and water cost on phones: quality setting from the first view issue, not bolted on later.
- Balance that feels random: every disturbance must be visible or audible before it bites (gust warning, grass
  darkening for wet, the creek sound). Tune with `?god` off and a 15 kg load first.
