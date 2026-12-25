# Issue 10 + 5F (one folder group per worker): UI kit adoption and narrow Hud deps

Read `_common.md` first. Plan: review sections "Epic 10" and "Epic 5" (5F), and 3.4. Your prompt names your folder
group: touch only files in those folders (plus the one new file your group is told it may create).

## Change, in your folders only
1. **`el`**: a local `el(tag, cls?, text?)` helper whose body is identical to `core/dom.ts`'s `el` is deleted and
   imported from `core/dom`. A local helper that differs (other argument order, sets attributes, appends) stays, with a
   one-line `// local on purpose: <how it differs>` comment.
2. **`injectStyle`**: `const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s)`
   (any variant that adds a style element once) becomes `injectStyle('<unique-id>', CSS)` from `core/dom`. Keep the CSS
   text byte-identical. If the old code guarded with its own id or flag, keep the same id. If the style is added more
   than once on purpose (per instance), leave it and say so. CSS of more than about 40 lines may move to a sibling
   `<name>.css.ts` exporting the string (verbatim).
3. **z-index**: a literal z-index whose number EQUALS a layer in `ui/layers.ts` (`Z.worldHud` 10, `prompts` 20,
   `hudChrome` 30, `toasts` 35, `bigMap` 40, `panels` 50, `comms` 55, `cutscene` 60, `modal` 70) or a layer plus 1..4
   becomes `Z.x` / `zOf('x', n)` (`${Z.panels}` inside CSS strings). **Any other number stays as it is** (do not
   round it to a layer: that would change what draws on top). List the values you left in your report.
4. **5F**: a module that takes the whole `Hud` (`hud: Hud` in a deps interface or a parameter) but only ever calls
   `hud.toast(...)` takes `hud: HudToast` instead (`import type { HudToast } from '<path>/types'`). Type-only change:
   do not rename the field or touch call sites. If it uses anything else of the HUD, leave it. Do NOT change
   `jobs/types.ts` `JobsDeps` (app/ctx.ts extends it).
Never touch `app.ts`, `app/`, `types.ts`, `ui/layers.ts`, `core/dom.ts`.

## Group 3 only: `ui/panel.ts` and activity mode
- Compare the frames of `fishing/shopUi.ts`, `outskirts/shopUi.ts`, `hunting/lodgeUi.ts`, `craft/craftShop.ts`,
  `dealers/ui.ts` (outer box, title, close button, padding, safe-area). Create `ui/panel.ts` and move a UI onto it ONLY
  if its frame CSS and DOM are byte-identical to what the panel produces; anything that would change a pixel stays.
  If fewer than two are identical, do not create `ui/panel.ts`; report the differences instead.

## Tests
`npx tsc --noEmit -p .`, and `npx vitest run <each folder you changed> --testTimeout=60000`.
