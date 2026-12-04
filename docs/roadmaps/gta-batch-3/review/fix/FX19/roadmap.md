# FX19 roadmap: HUD, map and phone layout

Brief: `../FX19-hud-map-phone-layout.md`. Findings G3#25, G4#5, G4#33, G6#30, G7#22, G7#23, G7#25, G9#1-3, G9#11-19, G9#31,
plus the hand-offs: the global toast queue and the duplicate vehicle-name and "Entering ..." toasts (FX03), the
Snowcap minimap (FX12), and the see-through towers from Windfall Croft (G6#26, from FX01). Decisions D12, D14, D38, D39,
D58. Issue texts: `issues/` (environment shared by all: `issues/_env.md`).

## Shape

`hud.ts` is one 1,900-line closure that most findings touch, so the lead owns it and does that work directly (one
owner, sectioned edits). The pieces outside it run as three parallel Haiku workers. One epic.

| Who | What | Findings | Files | Port |
|---|---|---|---|---|
| Lead (foundation) | `ui/layers.ts`: the z-order scale | G9#12 | `ui/layers.ts` | - |
| W1 (Haiku) | The dock sits beside the touch cluster in landscape, measured | G9#1 | `ui/dock.ts` | 5591 |
| W2 (Haiku) | Comms card: on the scale, low in portrait, a strip over the map and tablet | G9#19, G9#12 | `briefing/briefing.ts` (CSS) | 5592 |
| W3 (Haiku) | Birding pill: on the scale, near the hide or with the binoculars up only, never over the map or panels | G9#11 (D39) | `birding/scopeUi.ts`, `birding/birding.ts` | 5593 |
| Lead | HUD: status column (Clay bar, hat pips, evade), stats card (D38), minimap (paint, interiors, declutter), big map (labels, full-screen phone viewport, grouped legend), toast queue, region card after the loading fade, vehicle pill fade, callout spot; `mapIcons.ts` label case, Lock-Up name, legend groups | the rest | `hud.ts`, `mapIcons.ts`, `hud.fx19.test.ts` | 5519 |

## Contracts

- `ui/layers.ts`: `Z = { worldHud 10, prompts 20, hudChrome 30, toasts 35, bigMap 40, panels 50, comms 55, cutscene 60,
  modal 70 }`, `zOf(layer, sub)`. `#gta-hud` is `Z.hudChrome`, `Z.bigMap` while the map is open. FX20 moves the Gnomlet
  and its panels onto it.
- The minimap background samples painted ground kinds generically (`paintedGroundImage` in `hud.ts`): snow, ice, sand,
  rock and the green kinds wherever the paint differs from the region's own ground.
- `mapIcons.ts`: `labelCase()`, `PLACE_GROUP`, `LEGEND_GROUP_NAME`.

Online, achievements, prefabs, lore: none touched (UI only). Mobile is the point of the epic: every change checked at
390x844, 844x390 (touch) and 1280x800 with `tools/gta-touch-check.mjs`.
