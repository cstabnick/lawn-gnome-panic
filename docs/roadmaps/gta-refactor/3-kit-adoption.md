# Epic 3 kit adoption: issue template (one issue per folder group)

Epic: 3 Shared kit adoption. Depends on: none (the shared files already exist and are committed).

## Environment
Working directory: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\anhinga`, game in `games/gnome-theft-auto`. In Git Bash, if `node`
is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Other workers are editing other folders of the same game at the same
time: touch only the folders named under "Your folders". Do NOT commit, push or open a PR. Do NOT run the full test suite (it
takes 7+ minutes); run only the commands under "Done when".

## Goal
Replace local copies of tiny helpers inside your folders with the shared kit, changing no behaviour.

## Read first
- `games/gnome-theft-auto/src/core/math.ts` (exports `clamp`, `mulberry32`, `smoothstep`, `segDist`, `lerp`, `clamp01`, `wrapAngle`, `angleDiff`, `dist2`)
- `games/gnome-theft-auto/src/core/dom.ts` (exports `el(tag, cls?, text?)`, `injectStyle(id, css)`)
- `games/gnome-theft-auto/src/core/flags.ts` (exports `flag`, `flagOn`, `flagNumber`)

## Change
In every non-test `.ts` file under your folders:
1. **Math.** A local `function clamp(v, lo, hi)` / `const clamp = ...` whose body is exactly `v < lo ? lo : v > hi ? hi : v` (or the same with Math.min/Math.max in the same argument order) becomes `import { clamp } from '<relative path>/core/math'`. Same for `clamp01` (0..1), `lerp(a, b, t) = a + (b - a) * t`, `mulberry32` (only when the body is the exact 0x6d2b79f5 algorithm, the same as `@lawn/level`'s), `angleDiff` (the exact body in core/math.ts), and a point-to-segment distance identical to `segDist`. **Rule: replace a local helper ONLY if its behaviour is identical.** If it differs (other constants, swapped argument order, a different range, extra rounding), leave it and add a one-line comment above it: `// local on purpose: <how it differs>`. When unsure, leave it.
2. **DOM.** A local `el(tag, cls?, text?)` that creates an element, sets `className` and `textContent` exactly like `core/dom.ts` `el` becomes an import. If the local one does more (sets styles, appends children, different argument order), leave it.
3. **Styles.** A `const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s)` block (usually guarded by an id check or a module-level flag) becomes `injectStyle('<same id>', css)`. Keep the id the same as before; if there was no id, use `gta-<filename>-style`. Keep the CSS text byte-identical. Leave it alone if it removes or updates the style later.
4. **Flags.** `new URLSearchParams(location.search)` used only to read a named flag: `.has('x')` becomes `flag('x', { doc: '<one line: what the flag does>', kind: 'dev' }) !== null` (NOT `flagOn`: `.has` is true even for `?x=0`); `.get('x')` becomes `flag('x', {...})`. Use `kind: 'player'` only for flags a player would use (e.g. `room`, `offline`). Leave code that iterates all params or builds URLs alone.
Do not rename anything, reformat, or move code. Do not touch test files, except to fix an import that breaks.

## Done when
- `cd games/gnome-theft-auto && npx tsc --noEmit -p . 2>&1 | grep -E "^src/(<your folders>)"` prints nothing (errors in other folders are other workers' mid-edit work; ignore them).
- `cd games/gnome-theft-auto && npx vitest run <your folders> 2>&1 | tail -15` passes (pass the folder paths relative to the game, e.g. `src/golf src/tubing`). If a test fails only because of an import path you changed, fix it; if it fails for another reason, revert that one file's edit and report it.
- Report: files changed, helpers replaced per kind, helpers left local with the reason.

## Out of scope
Every folder not listed, `src/core/`, `src/save/`, and the root files `src/app.ts`, `src/main.ts`, `src/config.ts`, `src/types.ts`, `src/hud.ts`.
