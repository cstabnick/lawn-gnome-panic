# Issue 7F (+7G check): split npcs tick

Read `_common.md` first. Plan: review section "Epic 7" (7F, 7G) and 3.6.

## You own
`npc/npcs.ts` and new files under `npc/states/` plus `npc/npcState.ts`. READ-ONLY: `police/police.ts`.

## Change
1. Gather `createNpcs`'s shared closure state into one object (`npc/npcState.ts`); uses become `s.x`.
2. Split the 199-line `tick` by NPC state into `npc/states/{walk,flee,hostile,idle,ragdoll}.ts` (whatever states the
   code really has), each a function called from `tick` in the same order with the same arguments. Code that runs for
   every state before/after the switch stays in `tick`.
3. **7G check, read-only:** compare line by line the four behaviours the plan says are duplicated between `police.ts`
   and `npcs.ts` (knock into ragdoll, ragdoll recovery, walk nudge, run-over fling). Do NOT extract them. In your
   report, for each of the four, say "identical" or list every difference (constants, order, extra lines).

## Tests
`npx vitest run src/npc --testTimeout=60000`
