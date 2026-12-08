Epic: 1 (weapon system modules)
Depends on: none

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- Other workers are editing OTHER files of this game at the same time. Touch only the files listed under Change. If the type-check fails in a file you do not own, ignore it and say so in your report.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.

## Goal
The arsenal panel: a round toggle button and a panel to equip weapons, craft weapons and attachments from Scrap and Gear, and fit/unfit attachments. Works with touch (44 px targets) and keyboard (Q toggles).

## Read first
- `games/gnomez-3/src/ui/arsenalPanel.ts`: the stub you replace (keep `ArsenalPanelOpts`, `ArsenalPanel`, `createArsenalPanel` exactly).
- `games/gnomez-3/src/ui/inventoryPanel.ts`: copy its style and structure (one container appended to `ui`, CSS string injected once, click-through layer, `isTyping` guard for keys, the phone media query, `prefabIconElement` icons). Its bag button sits at right 12px / top 110px — put the arsenal button just left of it: `right: calc(68px + env(safe-area-inset-right,0px)); top: calc(110px + env(safe-area-inset-top,0px))`, 48x48, and the panel where that file's panel goes (it is fine if both cannot be open at once — call nothing on the other panel, just use the same position).
- `games/gnomez-3/src/game/arsenal.ts`: `Arsenal` shape and the functions `equip`, `craftWeapon`, `craftAttachment`, `fit`, `unfit` (another worker implements them now; call them; they return an error string or null / boolean).
- `games/gnomez-3/src/combat/catalog.ts`: `WEAPONS[id]` (name, about, prefab, recipe, sockets), `ATTACHMENTS[id]` (name, about, slot, prefab, recipe, fits). `games/gnomez-3/src/combat/resolve.ts`: `attachProblem` to grey out attachments that cannot go on the equipped weapon.

## Change
- `games/gnomez-3/src/ui/arsenalPanel.ts` — `createArsenalPanel(ui, opts)`, container id `gz3-arsenal`, all classes prefixed `gz3-ars-`:
  - **Button**: shows the equipped weapon's icon (`prefabIconElement(def.prefab ?? undefined, '✊', 28)`) and toggles the panel. `aria-label="Weapons"`. `setButtonVisible(v)` shows/hides it (and closes the panel when hiding).
  - **Panel** (header "Weapons" + close button 44x44), three sections, rebuilt by `refresh()`:
    1. *Weapons*: every owned weapon as a row (icon, name, a "Equipped" tag or an "Equip" button). Under the equipped one, its sockets as chips: `head`/`grip`/`charm` with the fitted attachment's name and an "x" button (unfit), or "empty".
    2. *Workbench — weapons*: every weapon in WEAPON_IDS that has a recipe and is not owned: icon, name, about (small), cost ("2 scrap, 1 gear"), "Make" button disabled when `opts.have()` is short.
    3. *Workbench — attachments*: every attachment: icon, name, about, cost, slot; a "Make" button (disabled when short), a count of spares, and a "Fit" button (enabled when a spare exists and `attachProblem(equipped, fitted, id)` is null; when it is not null show the reason as the button's title and a small greyed note).
  - Each action calls the arsenal function, then on success `opts.onChange()` and `refresh()`; on an error string show it in a toast line inside the panel (like inventoryPanel's `setMessage`).
  - Pay: pass `opts.pay` through to craftWeapon/craftAttachment.
  - Keyboard: `KeyQ` toggles (ignore while typing in an input, and when the button is hidden). `Escape` closes when open.
  - `open`/`close`/`toggle` call `opts.onOpenChange?.(open)` on a change. `dispose()` removes the container, the style tag (if this module added it) and the key listener.
  - Phone (max-width 600px): the panel becomes a bottom sheet like inventoryPanel; every button at least 44x44.
- `games/gnomez-3/src/ui/arsenalPanel.test.ts` (new, vitest). Check `games/gnomez-3/src/ui/radioPanel.test.ts` for how UI tests get a DOM in this repo (happy-dom / jsdom environment comment or setup) and do the same. Test: button toggles the panel; Equip calls equip + onChange; Make with pay false shows the error toast; Q toggles; dispose removes `#gz3-arsenal`. Build an arsenal object directly (do not depend on the arsenal worker's logic beyond calling its exports; if a test depends on unfinished arsenal functions, keep it minimal).

## Contract
The stub's `ArsenalPanelOpts`, `ArsenalPanel`, `createArsenalPanel(ui: HTMLElement, opts: ArsenalPanelOpts): ArsenalPanel`. Never restyle or hide `ui` itself (append your own container).

## Done when
- `cd games/gnomez-3 && npx vitest run src/ui/arsenalPanel.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
`ui/inventoryPanel.ts` (read only), `game/arsenal.ts`, `src/combat/*`, `play/main3d.ts`, every other file.
