Epic: R2-FX06 (one epic). Issue I5: interior crowds cannot react, so the lines carry it. Worker: sonnet (writing).
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/R2-FX06/_env.md` first (worktree, commands). No screenshots.

## Goal
Findings G8#6 and G8#29, ruling D67: interior NPCs (the comedy audience at Le Petit Groan, the Gnomazon associates) are
static and cannot react; a react handle is deferred. "Where a line says the crowd reacts, it says so in the speaker's
words ('They're folding their arms. That's a good sign, here.')". So: audit the comedy and Gnomazon text, and reword
every line that **narrates** a reaction nobody shows (stage-direction voice: "Bramwell claps. Tansy claps.") so that a
speaker carries it in their own voice (the comedian noticing, Kippy reporting, a heckler saying it). Lines that are
already a speaker's own words stay as they are. This is an edit of words, not of mechanics.

Example of the fix (Gnomazon, `packUi.ts`): `CLAP_LINE = 'Bramwell claps. Tansy claps. Digby has a policy about
clapping.'` is said in the Kippy strip, which prints "KPI-9: " before it. Kippy is the warehouse's KPI robot voice that
speaks of itself in the third person. Rewrite it in Kippy's voice, e.g. 'KPI-9 logs applause from Bramwell and Tansy.
Digby has filed his policy on clapping.' (Pick your own words; keep the joke.)

## Read first
- `workplaces/comedy/material.ts`: `SETS` (beats: `b(line, anim, seconds, react, heckle?)`: the comedian's line, the
  crowd's reaction id, an optional heckle shout), `HECKLES`, `DOUBLE_DOWN_LINES`, `VERDICTS`, `BOO_CROWD` bubbles. Every
  string <= 120 characters (a test checks).
- `workplaces/comedy/runtime.ts` and `stageUi.ts` (read only): how a reaction is shown (sound, strip text) so you know
  which text is narration printed on screen. Look for strings built from the reaction id (e.g. "The crowd groans").
- `workplaces/gnomazon/packUi.ts` (`CLAP_LINE`, the countdown lines at the top, `say(...)` calls) and
  `workplaces/gnomazon/orders.ts` (`KIPPY_LINES`: start, idle, quota, ...).
- `docs/lore/` for names: `npm run lore -- find Kippy`, `npm run lore -- find "Petit Groan"` (from the worktree root).

## Change
- `workplaces/comedy/material.ts`: text only, in `SETS`, `HECKLES`, `DOUBLE_DOWN_LINES`, `VERDICTS`, `BOO_CROWD` bubbles,
  where a line narrates a reaction. Do not change ids, levels, timings, reaction ids, `BOO_CROWD` positions or the number
  of entries.
- `workplaces/gnomazon/packUi.ts`, `workplaces/gnomazon/orders.ts`: text only, the same audit (CLAP_LINE at least).
- If a narrated reaction string lives in `workplaces/comedy/runtime.ts` or `stageUi.ts`, do not edit it: list it in your
  report with a suggested rewrite (another worker owns those files).
- Keep the voice (dry, gentle; disdain as an art form in Pardonlin; Kippy's KPI deadpan). No new "Tuesday", "41",
  "two hats" or "eleven" jokes.

## Done when
- `npx vitest run src/workplaces/` passes (comedy material tests: <= 120 chars and the poster text).
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files.
- Report: a before/after table of every line you changed, and any narrated line in a file you could not edit.

## Out of scope
`workplaces/comedy/runtime.ts`, `stageUi.ts`, `club.ts` (issue I4), chef, every other workplace, `docs/lore/`.
