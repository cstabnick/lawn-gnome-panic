Epic: FX20-C (options, sound, loading)
Depends on: none
Findings: G9#8 (should) wrong first-person key; G9#21 (could) option labels and section styling; G9#29 (should, D41) the profiler and "Cheats". Read sections 8, 21 and 29 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md`.

## Environment
- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-ab0d3dbcf3236f524` (Git Bash; if `node` is missing: `export PATH="/c/Program Files/nodejs:$PATH"`). Do not commit, no dev server. Paths are under `games/gnome-theft-auto/src/`.
- Other workers edit other files of this game at the same time (one owns `sound/volumeUi.ts`: do not touch it). Keep LF line endings. 44 px touch targets.

## Goal
Options reads right: the first-person hint names the right key for the device; values are Title Case; sections breathe; the profiler sits in a closed "For developers" disclosure at the bottom; "Cheats" is "Handling" with "Silly handling (cheats)" as a sub-head.

## Read first
- `options.ts` (373 lines): `OPTIONS_CSS`, `modeButton`, `registerBuiltInOptions` (the 'cheats' section ~line 300, the 'dev' Profiler section ~line 330).
- `optionsRegistry.ts`: `SECTIONS` (~line 80), `registerOptionsSection`, the value text function (~line 158: toggles print `words ?? ['on','off']`).
- `viewPrefs.ts` ~line 59 and `ui/glyphs.ts` `fillHint` (how `{firstPerson}`-style tokens are filled; check that a `firstPerson` token exists in its table, and how `sound/volumeUi.ts` uses `fillHint('{mute}')`).

## Change
- `viewPrefs.ts`: the First person row's `desc` becomes a function: `` () => `See through your gnome's eyes, on foot and driving. ${fillHint('{firstPerson}')} switches it too.` `` (use the token name that `fillHint` knows for the first-person action; F5 on a keyboard). Never "V".
- `optionsRegistry.ts`: the value text is Title Case: default toggle words `['On', 'Off']`, and cycle labels / custom words get their first letter upper-cased when printed (so "Water waves: high" shows "High", "Radio text: on" shows "On"). Update `optionsRegistry.test.ts` if it asserts the old lower-case words.
- `options.ts`:
  - CSS: section headings `#gta-options h3` get `margin:14px 0 2px` (first one stays 0 top).
  - D41 "Handling": rename the 'cheats' section title to 'Handling'; its note stays; the 'Driving realism' group stays as is; the second group's sub-head becomes 'Silly handling (cheats)'. Keep the section id 'cheats' (saved state and tests may use it).
  - D41 Profiler: the 'dev' section is titled 'For developers' and its whole body sits inside a `<details class="gta-opt-fold">` closed by default, `<summary class="gta-opt-sub">Profiler</summary>`; it must be the last section (check `SECTIONS` order in `optionsRegistry.ts`; give it the highest order). One label for the profiler toggle in both states: "Profiler and upload: On" / "Profiler and upload: Off"; "Perf overlay: On / Off".
  - Time of day value labels stay (Auto Cycle etc. are names).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/options src/optionsRegistry src/viewPrefs` passes (some may not exist; run what does).

## Out of scope
`sound/volumeUi.ts`, `waveOptions.ts`, `weather/*`, every other file.
