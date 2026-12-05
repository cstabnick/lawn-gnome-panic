Epic: FX20-C (options, sound, loading)
Depends on: none
Finding: G9#30 (should, D42) the loading screen stops at the old world. Read section 30 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md` and look at `docs/roadmaps/gta-batch-3/review/shots/G9/desk-00-loading.png` (Read tool).

## Environment
- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-ab0d3dbcf3236f524` (Git Bash; if `node` is missing: `export PATH="/c/Program Files/nodejs:$PATH"`). Do not commit, no dev server. Paths are under `games/gnome-theft-auto/src/` unless they start with `docs/`.
- Other workers edit other files at the same time. Keep LF line endings.
- Lore rule: before writing any fact, search the lore (`npm run lore -- find <word>` from the repo root) and follow `docs/lore/canon.md` and the setting entries. Do not invent new canon; every fact must be backed by an existing lore entry. If you must decide something new, append a ruling to `docs/lore/rulings.md` using the next free R-number on this branch, and `npm run lore` must pass.

## Goal (D42)
- About 12 new loading facts from batch-3 lore, one per new place: Rootwell, the Anthill (Observatory), Capwood, Snowcap Rise, Hedgeworth, the Unmown, Trellisdown, Pardonlin's sights (the Bean Tower, Radio Adagio), and others the lore names for batch 3 (check `docs/lore/settings.md` and the place entries).
- 3 new code-drawn concept pages, drawn the same way as the existing ones: the Anthill Observatory, Pardonlin's rooftops, the Unmown seen from a hide.
- The loading stage text "…" that names the world build becomes "Building the Yard".
- Cut (or fix) the garbled fact the editor names.
- Voice: the existing facts' dry, gently comic sign voice (keep it; it is on the keep-list).

## Read first
- `loading/facts.ts` (39 lines), `loading/pages.ts` (87 lines), `loading/loader.ts` and `loading/loader.test.ts`.
- `main.ts` lines 1-30 (stage names, ~lines 6 and 16).
- The lore entries for each place (`npm run lore -- find Rootwell`, etc.).

## Change
- `loading/facts.ts`: add the ~12 facts; fix/cut the garbled one.
- `loading/pages.ts`: add the 3 pages (canvas/SVG drawing code like the existing pages; simple shapes, the game's palette).
- `main.ts`: the stage label → "Building the Yard" (that string only).
- If `loader.test.ts` counts facts or pages, update it.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/loading` passes; `npm run lore` passes if you touched `docs/lore/`.

## Out of scope
Every other file.
