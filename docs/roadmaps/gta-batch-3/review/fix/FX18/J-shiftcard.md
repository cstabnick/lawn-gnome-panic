Epic: FX18 Jobs and racing · Issue J: every job ends on the same shift card
Depends on: none · Worker: Haiku

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
Going off duty in an old job (taxi, courier, pilot, boat) shows the same compact shift card the workplace jobs use, and the
card's title and quote read right.

## Change
1. `workplaces/shiftCard.ts` `showShiftCard`: today it always wraps the quote: `add('sc-quote', `"${v.quote}"`)`. Callers pass
   quotes that already contain quote marks (`Kippy: "Shift complete."`, `Mireille: "..."`), which shows as
   `"Kippy: "Shift complete.""`. Change: wrap in quotes only when the quote contains no `"` character; otherwise show it as given.
   Export the rule as a small pure function `quoteText(q: string): string` and test it in a new `workplaces/shiftCard.test.ts`
   (cases: `Clean pass.` -> `"Clean pass."`; `Kippy: "Shift complete."` -> unchanged).
2. `workplaces/shift.ts` `finishShift`: the card title is `${def.title} shift: ${def.employer}` ("Gnomazon Associate shift:
   Gnomazon FC-1"). Change it to `Shift at ${def.employer}` (e.g. "Shift at Gnomazon FC-1", "Shift at Route South Acorn Diner").
3. `jobs/runtime.ts` `goOffDuty()` (around line 199): today, when the shift had gigs, it calls
   `hud.summary('Shift over', [...])`. Replace that with the shared card: `showShiftCard(deps.ui, view)` (import from
   '../workplaces/shiftCard'), where view is:
   - icon: `JOBS[duty].icon`, title: `Shift at ${JOBS[duty].employer}`, quote: null,
   - stars: `shift.starN ? Math.max(1, Math.min(5, Math.round(shift.stars / shift.starN))) : 0`,
   - lines: `[`${shift.done} gig${shift.done === 1 ? '' : 's'} done`, ...(shift.failed ? [`Failed: ${shift.failed}`] : []), ...(shift.bestTip ? [`Best tip: ${shift.bestTip} 🌰`] : [])]`,
   - total: `shift.earned`,
   - level and xpFrac from the job's career xp: `const r = store.get().jobs[duty]` (check the field name of the xp in
     jobs/types.ts JobsSave / career.ts; `levelOf` / `levelProgress(xp)` from './career' give level, into, need): level text
     `${JOBS[duty].title} (level ${prog.level})`, xpFrac `prog.need > 0 ? prog.into / prog.need : 1`.
   Keep the condition (only when `shift.done || shift.failed`). Per-gig toasts stay as they are. Check that `deps.ui` exists on
   JobsDeps (jobs/types.ts); `createJobHud(deps.ui)` already uses it. Do not reset `shift` differently than today.
   If `hud.summary` is now unused, leave it in jobs/hud.ts (another place may call it; do not edit jobs/hud.ts).

## Files you own
workplaces/shiftCard.ts, workplaces/shiftCard.test.ts (new), workplaces/shift.ts, jobs/runtime.ts (goOffDuty only).

## Done when
- `cd games/gnome-theft-auto && npx tsc --noEmit -p .` has no errors in your files.
- `npx vitest run src/workplaces/shiftCard.test.ts src/workplaces/shiftHud.test.ts src/jobs` passes.

## Out of scope
Every workplace runtime (chef, gnomazon, comedy, garbage, mechanic, firefighter): other workers edit them now. jobs/hud.ts,
jobs/workDefs.ts.
