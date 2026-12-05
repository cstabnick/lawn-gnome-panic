# Quest flow (QF-1..3): roadmap

Goal: keep the player immersed through the quests. The existing flow mechanism is the scene `sky` field (a world-stage
`SceneScript.sky`: the drawn sky time-lapses to noon / golden / night while the scene's first shot holds, then scrubs
back; see `src/cutscene/director.ts` and `app.ts` `setSky`), carried by a quest's intro (`QuestDef.cutscene`), a visit
step's `scene`, `beats`, or `outro`. Comms (`src/quests/comms.ts`) follow as a briefing at step 0.

Definitions used by every issue:
- Lead-in: the quest's intro scene (`cutscene` of kind script, or a `visit.scene` / `beats` scene when the quest has no
  intro) resolves to a registered `SCENES` entry with `sky` set. Only `stage: { kind: 'world' }` scenes can carry `sky`.
- Sign-off: the quest has an `outro` (scene or dialogue) that ends in the street (a line pulling the player back out).

Shape: one epic, three parallel issues, no shared files.

| Issue | Owner | Files | Done when |
|---|---|---|---|
| A: audit table | haiku-worker | `docs/roadmaps/gta-world-fill/wave2/quest-flow.md` (table) | table of all 161 quests generated from `qf/_survey-before.json` |
| B: lead-ins and sign-offs for 10 quests | Sonnet general-purpose | scene files under `src/cutscene/scenes/`, quest data under `src/quests/`, lore if needed | 10 quests with both; build, tsc, vitest, lore pass |
| C: guard test | haiku-worker | `src/quests/flow.test.ts` | passes; fails when a pinned lead-in's trigger is removed |

Choosing the 10: quests in story order (chapters 1-2, the ones every playthrough reaches first and most often), skipping
quests that already have both a sky lead-in and an outro, and skipping parts that `continues` into the next one.
