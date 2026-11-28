# Metal Gnome (roadmap)

Goal: an original top-down stealth game in `games/hedge-protocol`. The player's gnome infiltrates the New Neighbours'
yard (the Neatline) through five areas, with radio calls, scripted cutscenes (the opening has a mask-off reveal) and a
boss fight against the Metal Gnome, a two-legged mower.

Online: skipped (a scripted single-player story; co-op stealth would double the size). Party slice: later (backlog row
`sneak-across`).

## Foundation (planner, done before epic 1)

`package.json`, `index.html`, `vite.config.ts` (port 5210), `src/main.ts`, `src/app.ts` (the whole loop and flow),
`src/types.ts`, `src/config.ts`, `src/sim/grid.ts`, `src/cast.ts`, `src/cutscene/script.ts`, and stubs with final
signatures for every file below.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| 1 | `npm run build -w games/hedge-protocol`, `npm test -w games/hedge-protocol`, prefab/achievement tests, smoke | 13 (A-M), all parallel |
| 2 (stealth pass) | the same, plus a scripted play-through of the drain with no instant alert | 5 (A-E), all parallel |

Epic 2 fixes play-testing problems: troopers saw the player on the first frame, and chasing troopers saw all round so an
alert never ended. Foundation by the planner: the 'g' (tall grass) and 'u' (upturned pot) tiles, the 'hidden' pose,
patrol `pauses` / `looks`, `ActContext`, the hide / unhide / found events, new GUARD tuning, the stubs, the app
wiring, and the Nobody Home achievement with its Upturned Pot Helm reward. Issues (full text in
`docs/roadmaps/hedge-protocol/epic-2/`): A guards (fair detection, chase loses you, patrol stops, pulled out of a pot),
B world (hide / leave action, `actContext`), C stages (four redesigned stages with a safe start), D view (grass, pots,
peeking eyes, chase cones), E UI and radio (button labels, HIDDEN tag, desktop prompt, grass and pot calls).

Issues (full text in `docs/roadmaps/hedge-protocol/epic-1/`):

| Issue | Owns |
|---|---|
| A stages | `src/sim/stages.ts` (+ test) |
| B guards | `src/sim/guards.ts` (+ test) |
| C world | `src/sim/world.ts` (+ test) |
| D boss | `src/sim/boss.ts`, `src/view/bossView.ts` (+ test) |
| E stage view | `src/view/stageView.ts` (+ test) |
| F actors | `src/view/actors.ts` |
| G director | `src/cutscene/director.ts` (+ test) |
| H writing | `src/cutscene/scenes.ts`, `src/radio/calls.ts` (+ test) |
| I HUD | `src/ui/hud.ts` |
| J menus/radio | `src/ui/menus.ts`, `src/ui/radio.ts` |
| K input | `src/input.ts` (+ test) |
| L audio | `src/audio.ts` (+ test) |
| M catalogs | `packages/prefabs/src/catalog/hedge-protocol.ts`, `packages/achievements/src/catalog.ts`, `src/achievements.ts` |

Cross-issue contracts not in types: radio call ids and scene ids (A ↔ H), stage mark names (A ↔ G/H), prefab ids
`hp-*` (M ↔ D/E/F/G/I).
