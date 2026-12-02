# FX20 common text (every issue includes this)

## Environment

- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-ab0d3dbcf3236f524` (Git Bash; if `node` is missing: `export PATH="/c/Program Files/nodejs:$PATH"`). `npm install` is done. Do not commit, do not start a dev server (the lead does visual checks).
- Game: `games/gnome-theft-auto`. Paths below are under `games/gnome-theft-auto/src/` unless they start with `docs/` or `packages/`.
- Other workers are editing other files of the same game at the same time. Edit only the files your issue lists. `npx tsc --noEmit -p games/gnome-theft-auto` may show an error in a file another worker owns mid-edit; only errors in your files count.
- Keep LF line endings (files stored CRLF stay CRLF). No whole-file rewrites.
- Mobile: every button at least 44 px; no hover-only UI.
- The editor's finding texts are in `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md` (section `### <n>.` for G9#n). Read yours.

## The Gnomlet contract (D37): menu-like panels render inside the tablet

The Gnomlet (`gnomlet/gnomlet.ts`) is the in-game tablet: a title bar with Back ‹, Home ⌂ and Close ✕, and a scrolling screen. It already exists; do not edit `gnomlet/*`.

```ts
import { mountGnomletApp, type GnomletCtx } from '../gnomlet/registry';      // adjust ../ to your depth
import { openGnomlet, closeGnomlet, toggleGnomletApp, isGnomletOpen } from '../gnomlet/gnomlet';
import { kitSection, kitCard, kitBtn, kitChip, kitStats, kitEmpty, kitTabs, kitMsg, kitEl, formatAcorns, groupThousands, NONE } from '../gnomlet/kit';

// Give app `id` (an id already registered with phone.addApp or a bridged action) an in-tablet body. It wins over run().
mountGnomletApp(id: string, mount: (root: HTMLElement, ctx: GnomletCtx) => void | (() => void)): void;
interface GnomletCtx { close(): void; home(): void; setTitle(text: string): void; }
openGnomlet(appId?: string): void;        // open the tablet straight into an app
toggleGnomletApp(appId: string): void;    // close if it shows that app, else open on it (use for a toggle key)
```

Rules for a mounted body:

1. Build into `root` (an empty `div.gnl-app-root`, a flex column with 8px gaps, inside the tablet's scrolling screen). No backdrop, no own title row, no ✕ close button, no own scroll container or max-height: the tablet's bar shows the app's label and has Back, Home and Close. Use `ctx.setTitle(...)` only if the title must change; call `ctx.close()` after an action that sends the player into the world (pin a route, start a ride).
2. Style only with the kit (helpers above; classes `.gnl-section`, `.gnl-list`, `.gnl-card`, `.gnl-card-info`, `.gnl-card-icon`, `.gnl-card-title`, `.gnl-meta`, `.gnl-actions`, `.gnl-btn`, `.gnl-btn--ghost`, `.gnl-stats` (`.gnl-stat-label` / `.gnl-stat-value`), `.gnl-chip--yours|sale|locked|info`, `.gnl-tabs`, `.gnl-empty`, `.gnl-msg`, `.gnl-note`, `.gnl-tick`). No inline `style`, no new CSS for the mounted body. Read `gnomlet/kit.ts` for the helper signatures (`kitCard({ title, icon, meta, chip, stats, actions })`, `kitEmpty({ icon, text, action? })`, `kitTabs(tabs, current, pick)`, `kitStats([[label, value], ...])`).
3. Text: titles Title Case, meta/detail lines sentence case, `NONE` ("—") for none, "·" between facts, Acorns always through `formatAcorns(n)` ("5,000 🌰").
4. While mounted, the module's existing `isOpen()` returns true (the game reads it to hold controls and refresh), and the body re-renders into the same `root` when its data changes. The cleanup you return sets it back to false and empties `root`.
5. Every other way the old panel opened (its `registerAction(...)` run, a HUD button, a key, another module calling its `open()`) now opens the tablet on the app: `openGnomlet(id)`, or `toggleGnomletApp(id)` for a toggle key. Keep the module's exported interface (`open()`, `close()`, `isOpen()`) so callers still compile; `open()` routes to the tablet, `close()` closes the tablet if it shows this app (`if (isGnomletOpen()) closeGnomlet()` guarded by your own mounted flag).
6. Remove the panel's old backdrop/modal DOM, its ✕ button, its Escape handler and their CSS once nothing uses them (the tablet handles Escape = Back). Do not set `document.body.dataset.options` while mounted (the tablet sets `body[data-more="open"]`). If the module had its own gamepad polling for the panel, stop it while mounted (the tablet drives the pad: arrows/D-pad move focus between buttons, A presses).
7. If the old open path checked `deps.blocked()` and toasted, keep that check for non-tablet callers; inside the tablet a phone app already shows the blocked reason.
