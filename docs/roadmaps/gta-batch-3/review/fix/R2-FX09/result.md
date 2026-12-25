# R2-FX09 result

| Finding | Status | What |
|---|---|---|
| Carried FX22 (race sim timeout) | open, fixed | `race.sim.test.ts` suite timeout 180 s |
| G10 N1 (two Grommets) | open, fixed | #62 guard is "Lockup Guard Shim" (R-288) |
| G5 N2 + G6 N2 (Eyebright, Knapweed) | open, fixed | camps are Mugwort's Shack and Sneezewort's Tent; `hunters-camps.md` updated (R-288) |
| G10#27 (Old Burdock) | open, fixed | court regular is "Old Benchley" (code, cast intro, lore) |
| G6 N3 + G12 N5 (Tuesday, D25) | open, fixed | 65 strings in 35 files: kept 54 occurrences in 22 files (Flock, Cam's code, prologue, folly, chemist ladder, 8 budget uses); the rest moved to other days or times; `src/tuesday.test.ts` guards it. Espalier's notice and the Unmown board were already partly changed; the rest done here |
| G12#16 (draft entries in use) | open, fixed | 347 draft entries flipped to canon (name, id or alias in the source); `npm run lore` now fails on any left (tools/lore-status.mjs) |
| Carried FX24 (223 loose flips) | open, fixed | 223 re-audited: 212 have source evidence; 7 with none reverted to draft, 4 kept (evidence under another spelling) |
| Name check (could) | open, fixed | `src/names.test.ts` (quest-target full names; camps vs quad students) |

Carried over: the "1200x1200" lore lines (cheap-if-possible, skipped); the lock-on talk buttons overlap at 844x390 (no owner yet, listed in fix-plan-r2.md).
