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
