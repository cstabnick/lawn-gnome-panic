# R2-FX03 roadmap: phone driving camera, HUD, map, Gnomlet and UI sound

Brief: `../R2-FX03-phone-camera-hud-map-gnomlet.md`. Branch `fix/R2-FX03` (from `gta-batch-3b`). Dev port 5543 (lead only).

Goal: on a portrait phone you see your own car above the touch buttons, and nothing on the HUD sits on anything else.

## Foundation (lead, done before the epic)

- `input.ts`: `export function touchClusterTop(): number | null`: the visible touch cluster's top edge in CSS px from the
  top of the viewport, or null when the touch controls are not on screen. Cached; re-measured after a resize or a size
  change of the cluster (ResizeObserver), so it is cheap to call every frame.
- `bubbleClamp.ts`: `export function setToastRect(r: ScreenRect | null): void` and `export function getToastRect()`:
  hud.ts publishes the toast stack's rect; clampBubble keeps bubbles clear of it (I3 implements the clamp side).
- `tools/gta-touch-check.mjs`: the children of `#gta-hud .gta-bottom` (pills, the boost bar) count as rects.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| 1 Fix | build + game tests pass; touch check clean at 390x844, 844x390 | 5 (I1-I4 in parallel, I5 when a slot frees; ≤4 workers at once) |

| Issue | Worker | Owns | Findings |
|---|---|---|---|
| I1 | Sonnet | `camera.ts`, `camera.portrait.test.ts` | G7 N2 (must), G1 N7 |
| I2 | Sonnet | `hud.ts`, `mapIcons.ts`, `bigMapView.ts`, `ui/layers.ts`, their tests | G7 N1, G9#2+N1, G9#15, G8 N2, G8 N3, G6 cross, G2 N5 (publish side) |
| I3 | Haiku | `bubbleClamp.ts` (+test), `winter/runtime.ts` (pill only), `birding/scopeUi.ts`, `city/exchangeApp.ts` | G2 N5 (clamp side), G4 N6 + G8 N4, G9 N3, G9#7 |
| I4 | Haiku | `sound/watchLife.ts` (+test), `interiors/types.ts`, the non-wood interiors' defs, `sound/volumeUi.ts`, `options.ts` | G9#24, G9 N4 (note fallback), G9#21 |
| I5 | Haiku | `gnomlet/gnomlet.ts`, `quests/quests.ts` (hint only) | G9 N2, G2 cross |

No file is under two issues. `tsc --noEmit -p games/gnome-theft-auto` is the parallel-safe check; vitest runs are per file.

## Issues

The full text of each issue is what was pasted to its worker; see the files `I1.md` .. `I5.md` next to this one.
