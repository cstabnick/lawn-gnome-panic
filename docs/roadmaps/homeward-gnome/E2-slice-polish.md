# E2 Slice and polish

Goal: the slice plays start to finish: the five deliveries chain from the Pothouse to Cobble Top and home, other
carriers' pieces are in the world from the seed file, the save follows a signed-in player through a cloud slot,
achievements fire, and the game passes smoke, zfight and the phone checks. A demo GIF shows it.

Depends on: E1 (all of it).

Order: E2.1, E2.2, E2.3, E2.4 and E2.7 in parallel; then E2.5 (the end-to-end check, which may touch any file, so it
runs alone); then E2.6 (the demo, which needs a working game).

Done when: `npm run build -w games/homeward-gnome`, `npm test -w games/homeward-gnome`, `npm test -w packages/achievements`,
`npm test -w packages/prefabs`, `npm run lore`; smoke at desktop, `?touch` 390 x 844 and 844 x 390; zfight OK at each
`?loc=` and `?pieces`; D1-D5 each playable through `?job=dN`; the scenario test delivers D1 "Hat off" under par.

Every issue: read `docs/roadmaps/homeward-gnome/_env.md` first. Other workers edit other files at the same time
(E2.1-E2.4, E2.7). Keep every existing export.

## E2.1 Shared seed pieces and salvage

~~~~text
Epic: E2 Slice and polish · Issue E2.1: the six seeded shared pieces and the salvage
Depends on: E1
Agent: haiku-worker
Port: 5260

## Goal
Six pieces built by other carriers of the Long Post (and some salvage to pick up) are in every new world, valid on
the real terrain, so the shared layer (render, use, hat-tip, wear, repair, salvage) is proven without a server.

## Read first
- world.md "Shared pieces seeded in the slice"; README "Online" (origin 'shared', hat-tips); mechanics.md §6 (salvage)
- contracts.md §2 (Piece, LooseItem), §6 seed.ts, place.ts, placeLines.ts; E1-areas.md "Shared facts" (shelves, ditch)
- packages/gnome/src/look.ts (the look-code encoder) for the carriers' hats

## Change
- src/data/shared-seed.json: `{ "pieces": Piece[], "salvage": [x, z, kind, count][] }`:
  - seed-1 waypost msg 3 "Slippery" at the top of the Soaks bank (-28, 0), by Teasel Ropewell;
  - seed-2 plank over the Pothouse ditch at x -117: a (-117, 50.95) b (-117, 53.05), by Madder Pegbag;
  - seed-3 rope line on the Spill's west bank south of the ford: top a (-26, 14), foot b (-19, 14), wear 15 (30 %),
    by Vetch Lanternby;
  - seed-4 waypost msg 2 "Rest here" at Spillford (33, 12), by Teasel;
  - seed-5 ladder on Stair ledge 2 (the face at z -41): foot b (84, -40.2), top a (84, -41.6), wear 0 (broken), by Madder;
  - seed-6 waypost msg 5 "Go left" at the Saddle (85, -60), by Vetch.
  y values from the terrain (fill them by running heightAt once, then paste; the loader re-snaps y anyway). origin
  'shared', tips 0, builtDay 0, by { id: 'carrier-teasel' | ..., name, look: a look code made with the encoder from a
  look with a distinct hat (teal, ochre, plum) }. Salvage: about 8 entries of twig (near the fence and Sodbrush's Can)
  and stone (Spill banks, the Scree foot).
- src/rules/seed.ts: seedShared(world, t): add every seed piece whose id is not in world.pieces (y = t.heightAt at a/b;
  ladder/rope top keeps its ledge height from heightAt too); once per world (story.salvageSeeded) drop the salvage as
  LooseItems (condition 1, soak 0); return the number of pieces added. Pure.
- src/rules/seed.test.ts: with the real terrain (createTerrain from the two JSON files), all six pieces pass
  validatePlacement (validateLine for rope/ladder) at creek level 0; seeding twice adds nothing the second time.
  If a piece does not validate, move it by at most 3 m until it does and say so in the report.

## Done when
- Test passes; Port 5260 `?nosave` screenshots: the ditch plank and the bank waypost near the start.

## Out of scope
save.ts, views.
~~~~

## E2.2 Cloud save slot

~~~~text
Epic: E2 Slice and polish · Issue E2.2: the world save in a merge-mode cloud slot
Depends on: E1 (P1 must have regenerated the Game enum; if `'HOMEWARD_GNOME'` is not a GameName, stop and report)
Agent: haiku-worker

## Goal
A signed-in player's world follows them to other devices: the localStorage save `homeward.world.v1` is mirrored to a
@lawn/cloudsave slot in merge mode (pieces only grow; the newer progress wins; tips max).

## Read first
- packages/cloudsave/README.md (merge mode, deps for tests); games/gnomes-of-gnomomia/src/cloudSave.test.ts (fakes)
- contracts.md §12 (cloud.ts stubs, main.ts steps 1 and 8); src/rules/save.ts (mergeWorlds)

## Change
- src/cloud.ts: `createCloudSlot({ game: 'HOMEWARD_GNOME', saveKey: SAVE_KEY, syncKey: 'homeward.cloud.v1', summarize:
  (text) => 'Day N, k deliveries' (from the JSON, 'New carrier' when unreadable), mode: 'merge', merge: (local, remote)
  => local === null ? remote : JSON.stringify(mergeWorlds(JSON.parse(local), JSON.parse(remote))) })`, created lazily;
  syncCloud(): `await slot.syncAtStartup(4000)` and never throws; pushCloud(): `slot.pushSave()`. Export a
  `mergeSaveTexts(local, remote)` for the test. If the page has `?nosave`, both do nothing.
- src/cloud.test.ts: mergeSaveTexts keeps pieces from both sides and is idempotent; a slot with fake deps that are
  signed out resolves syncCloud quickly.

## Done when
- Test passes; tsc clean for the files.

## Out of scope
main.ts (already calls syncCloud and pushCloud), save.ts.
~~~~

## E2.3 Achievements

~~~~text
Epic: E2 Slice and polish · Issue E2.3: the six achievements, in the catalog and wired to the game's events
Depends on: E1 (C6 and C7 reward prefabs)
Agent: haiku-worker

## Goal
Six Homeward Gnome achievements with cosmetic rewards exist and fire from the game's events.

## Read first
- content.md "Achievements" (the table and "Wiring"); packages/achievements/README.md; the last entries of
  packages/achievements/src/catalog.ts (format) and src/types.ts (exclusive on the reward)
- contracts.md §4 (delivered, tipped, zipArrived, rested, dayPhase), §2 (WorldState.story, jobs, pieces)

## Change
- packages/achievements/src/catalog.ts: append the six (game 'homeward-gnome', gameTitle 'Homeward Gnome'):
  homeward-signed-for "Signed For" (any delivery; head post-carrier-cap), homeward-dry-seed "Dry as a Biscuit" (D1
  with every sack soak 0 and condition 100 %; neck seed-packet-pendant), homeward-steady-hands "Steady Hands" (D3 with
  nothing under 100 %, in rain or after it; hand clay-tile-trowel), homeward-well-trodden "Well Trodden" (target 10,
  your pieces get 10 hat-tips; back waypost-pennant-pack), homeward-down-the-line "Down the Line" (a zip line end to end
  with 10 kg or more; neck pulley-wheel-pendant), homeward-before-dark "Home Before Dark" (all five deliveries in one
  in-game day, then rest at the Pothouse before night; head dusk-lantern-hood, exclusive). Descriptions in the
  catalog's style; reward labels in Title Case.
- src/achievements.ts: createAchievements(bus, sim, ui): `const tr = createAchievementTracker({ game: 'homeward-gnome', ui })`;
  an exported pure `achievementsFor(event, payload, sim): { unlock: string[]; increment: string[] }` used by the
  listeners: delivered -> signed-for; d1 with condition 1 and soakMax 0 -> dry-seed; d3 with condition 1 when a rain or
  drizzle spell has started today before now -> steady-hands; also record story[`day_${jobId}`] = world.day on every
  delivery. tipped where the piece's origin is 'mine' -> increment well-trodden. zipArrived mass >= 10 ->
  down-the-line. dayPhase 'night' -> story.nightOn = day. rested: the previous day (day - 1) has all five day_ flags
  equal to it, story.nightOn !== day - 1, and the carrier is inside SETTLEMENTS.pothouse -> before-dark.
- src/achievements.test.ts: achievementsFor for each case, positive and negative.

## Done when
- `npm test -w packages/achievements` and the game's test pass.

## Out of scope
Prefabs (done in E1), other game files.
~~~~

## E2.4 The delivery chain: dev params and scenario tests

~~~~text
Epic: E2 Slice and polish · Issue E2.4: ?job=dN, the D1 scenario run and the D1-D5 chain test
Depends on: E1
Agent: haiku-worker
Port: 5261

## Goal
Any delivery can be started from the URL for checks and demos, a scripted run of D1 through stepWorld alone delivers
"Hat off" under par, and a chain test walks the rules through D1 to D5 with their story effects.

## Read first
- slice-plan-notes.md "Tests" rows; world.md D1-D5; contracts.md §12 (dev.ts), §6 jobs.ts, story.ts, §7 stepWorld, §5
  PLACES; src/dev.ts, src/rules/jobs.ts, src/rules/story.ts

## Change
- src/dev.ts: applyDevFlags handles `job`: every earlier job done 'hatOff' with trust updated by trustAfter; Comfrey
  follows (npcs read done.d3); the carrier moves to PLACES[giverAt] (y = heightAt) and takeJob(sim, t, job) runs; for
  d5 also onJobTaken (the scripted clear weather).
- src/scenario.test.ts: the real terrain (createTerrain with both JSON files), newSim(newWorld(1)), takeJob d1 at
  Burnet, then up to 400 s of stepWorld at 1/60 with a scripted InputState: steer through the waypoints (-100, 60),
  (-90, 52) (round the ditch's east end), (-80, 40), (-62, -10), (-58, -38) (the mole ridge), (-72, -62); move length 1,
  0.6 while zone is 'wobble', 0 and brace while 'stumble'; then interact at Plantain. Expect a delivered event with
  grade 'hatOff' and ms under 300 000.
- src/chain.test.ts: for d1..d5 in order: teleport to the giver, takeJob, teleport to the receiver, doInteract; expect
  'hatOff' each time (zero elapsed), trust lit at sodbrush, spillford and cobblestair; Comfrey at comfreyTop after d3;
  after d2 in full and restAndNewDay the 'spillford-bridge' piece exists; d5 delivered after DUSK_START is late.
  If the D1 scenario fails because of a rule bug, report the step and the state; do not fix other files.

## Done when
- Both tests pass. Port 5261: `?nosave&job=d3` starts at Sorrel with four clay jars on the hod.

## Out of scope
Every rules file (report bugs instead).
~~~~

## E2.7 README and index

~~~~text
Epic: E2 Slice and polish · Issue E2.7: the game's README and its AGENT_INDEX row
Depends on: E1
Agent: haiku-worker (or the planner)

## Goal
A player or agent can run, play and check the game from its README, and AGENT_INDEX describes what exists.

## Read first
- docs/design/homeward-gnome/README.md (Controls, Phone, Online, Party slice); _env.md (dev params); AGENT_INDEX.md
  (the homeward-gnome row from E0); games/giant-pup/README.md (style)

## Change
- games/homeward-gnome/README.md: pitch, run, controls (keyboard, pad, touch, from contracts §12 and the design),
  the five deliveries in one line each, dev params, tests (`npm test -w games/homeward-gnome`), online: not in the
  slice and why (asynchronous shared pieces need the Post board endpoint; the seed file proves the layer), party
  slice: planned (E3), the design and roadmap links.
- AGENT_INDEX.md: the homeward-gnome row's description lists the main folders (src/rules, src/world, src/walk,
  src/view, src/ui, src/audio, src/fx, src/data), the cloud slot, and the dev params.

## Done when
- The README's commands work as written.

## Out of scope
Code.
~~~~

## E2.5 End-to-end check and fixes

~~~~text
Epic: E2 Slice and polish · Issue E2.5: play it through, check every size, fix what is small
Depends on: E2.1, E2.2, E2.3, E2.4, E2.7 (it may edit any file, so it runs alone)
Agent: sonnet (judgement and small fixes across files)
Port: 5212

## Goal
The slice is playable start to finish on desktop and phone, with no console errors, no z-fighting and no overlapping UI.

## Checks (run all, fix small breakage directly, list anything bigger as a fix issue in your report)
- `npm run build -w games/homeward-gnome`; `npm test -w games/homeward-gnome`.
- Smoke: `bash tools/smoke.sh "http://localhost:5212/?nosave" hg-root hg-hud hg-balance hg-stamina hg-prompt` and with
  `&touch` (adds hg-touch hg-interact).
- Phone screenshots (_env.md recipe) at 390 x 844 and 844 x 390 with `?nosave&touch`, `?nosave&touch&job=d2`,
  `?nosave&touch&loc=cobblestair`: HUD, touch controls, prompt and job card do not overlap; text readable.
- `npm run zfight -- "http://localhost:5212/?nosave&loc=<soaks|spillford|cobblestair>"` and `?nosave&pieces`: ZFIGHT OK.
- Each delivery via `?nosave&job=d1` .. `d5`: the giver's line, the cargo on the hod, the route reachable (D4: ladder
  or rope + haul at the shelves; D5 wind at the Saddle), the receiver's prompt, the grade card. Use record-demo key
  timelines or the console to drive it; note what you could not check.
- Tuning pass (first knobs only, in src/config.ts): with a 15 kg load and `?god` off, walking the Soaks should wobble
  sometimes and fall only when careless; a full 30 kg load should only move braced. Record what you changed.

## Done when
- All checks pass or are listed with a fix issue; the report lists every file changed.
~~~~

## E2.6 Demo GIFs

~~~~text
Epic: E2 Slice and polish · Issue E2.6: record two demo GIFs
Depends on: E2.5
Agent: haiku-worker
Port: 5212

## Goal
Two short GIFs for the PR: the loaded walk in the Soaks (wobble, lean, recover) and a rainy ford crossing.

## Read first
- docs/demos.md ("Write one", fields, actions, any KeyboardEvent.code); the user's rule: record with `--gif` only,
  never `--pr` and never the demo-assets branch.

## Change
- games/homeward-gnome/demos/loaded-walk.json: `"url": "http://localhost:5212/"`, setup `{ "nosave": true, "hod": true,
  "loc": "soaks" }`, warmup 3, about 5 s: hold forward, tap KeyQ/KeyE to lean through a wobble.
- games/homeward-gnome/demos/rainy-ford.json: setup `{ "nosave": true, "hod": true, "loc": "spillford", "rain": "1",
  "clock": 700 }`, walk west into the ford (hold left/forward as needed), splash and wobble, about 5 s.
- Record each with the dev server up: `npm run demo -- games/homeward-gnome/demos/<name>.json --gif`.

## Done when
- Two GIFs in games/homeward-gnome/demos/out/ (gitignored), each under 8 MB; report their paths. The planner uploads
  them with the media-upload MCP and puts the URLs in the PR description.

## Out of scope
Uploading, the PR.
~~~~
