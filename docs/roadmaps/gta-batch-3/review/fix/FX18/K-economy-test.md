Epic: FX18 Jobs and racing · Issue K: pin the workplace jobs on the economy curve
Depends on: none (the lead already changed WORK_PAY) · Worker: Haiku

Read docs/roadmaps/gta-batch-3/review/fix/FX18/env.md first (environment and rules).

## Goal
`src/economyCurve.test.ts` also pins the six workplace jobs: Acorns a minute at level 1 inside 18-40 (comedy exempt, with a
comment), and XP a minute at level 1 close together (no job levels four times faster than another).

## Background
`jobs/workDefs.ts` (read it; do not edit it) has `WORK_PAY[job] = { perUnit: number[] (index 0 = level 1), tipPerStarOver3, xpPerUnit }`
and `workPay(job, level, units: {stars}[], bonus, bonusNote): PayResult` (PayResult has `total` and `xp`), plus
`SPILL_FINE`, `RESCUE_PAY`, `QUOTA_BONUS`, `TOMATO_HAZARD_PAY`. WorkJobId: 'chef' | 'mechanic' | 'comedy' | 'garbage' | 'firefighter' | 'gnomazon'.

## Change: add to src/economyCurve.test.ts (keep every existing test as is)
Add a block of constants with a comment that they are judgments, not measurements (like the file's existing ones):
```ts
/** A typical level-1 cycle of each workplace job: units done (each at 3 stars), extra bonus, and minutes from clock-in to the next clock-in. */
const WORK_CYCLE = {
  chef: { units: 8, bonus: 0, min: 3 },             // a normal (non-rush) shift of 8 tickets
  mechanic: { units: 1, bonus: 0, min: 2.3 },       // one client car: take the order, glaze, hand back
  comedy: { units: 1, bonus: 2 * TOMATO_HAZARD_PAY, min: 0.85 }, // one set of 40-60 s, two tomatoes
  garbage: { units: 7, bonus: 0, min: 2.5 },        // a round of 6-8 bins, drive out and back
  firefighter: { units: 1, bonus: RESCUE_PAY / 2, min: 1.5 }, // one call, a rescue every other call
  gnomazon: { units: 8, bonus: QUOTA_BONUS, min: 2.75 }, // a 150 s shift with the walk, quota met
} as const;
```
and helpers using `workPay(job, 1, Array.from({ length: c.units }, () => ({ stars: 3 })), c.bonus)`:
`workAcornsPerMinute(job) = pay.total / c.min` and `workXpPerMinute(job) = pay.xp / c.min`.
Tests (one `describe('workplace jobs on the curve', ...)`):
- every job except comedy: 18 <= Acorns/min at level 1 <= 40 (comedy is exempt: "It pays (barely)" by design, D29; add that comment);
- comedy: Acorns/min at level 1 is below the lowest of the others (it pays barely);
- XP/min at level 1 of every job is within 25..80, and max / min over the six jobs <= 2;
- a level-1 bin pays more than its spill fine: `WORK_PAY.garbage.perUnit[0] > SPILL_FINE`.
Run the file. If a band fails, do NOT change workDefs.ts: report the numbers you got per job (print them in your report) so
the lead can tune.

## Files you own
src/economyCurve.test.ts only.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/economyCurve.test.ts src/jobs/workDefs.test.ts` passes (or report the failing numbers).
- `npx tsc --noEmit -p .` has no errors in economyCurve.test.ts.
