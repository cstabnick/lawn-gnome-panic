# FX22 roadmap: story acts I-II

Brief: [../FX22-story-acts-1-2.md](../FX22-story-acts-1-2.md). Branch `fix/FX22` (from `gta-batch-3b`). Dev server :5522.

Goal: acts I-II tell their story in the right order, spend each reveal once, keep their promises, sound like the bible,
stop turning friends into clients (GR5), stop saying "Previously" (GR4), and stop being a taxi service (GR7).

## Cut

Writing is cut by file ownership: one writer per group of rows (its quest files, scene files, stage files). Shared
files stay with the lead. At most 4 workers at once (account limits), so two waves of four; every issue is independent.

| Wave | Issue | Rows | Model | Findings |
|---|---|---|---|---|
| lead | foundation | - | - | G10#11 cast (`CAM_VEST_LOOK`), G10#24 unlocks, G10#27 names (enemies, NPC pools) |
| 1 | [I1](issues/I1.md) | #15 | Opus | G10#1, #7, #10, #18, #23, #28 |
| 1 | [I2](issues/I2.md) | #35 | Opus | G10#4, #9, #11, #23 |
| 1 | [I3](issues/I3.md) | #1-6, #8 (comms.ts, chapter1.ts) | Sonnet | G10#9, #11, #20, #22, #30, key frames |
| 1 | [I4](issues/I4.md) | #11-14 | Sonnet | G10#7, #9, #13, #19, #26, m13 re-shoot |
| 2 | [I5](issues/I5.md) | #7, #9, #10 | Sonnet | G10#8, #9, #17, #19, #29, #31 |
| 2 | [I6](issues/I6.md) | #16-25 | Sonnet | G10#5, #7, #8, #9, #11, #18, #23, #29 |
| 2 | [I7](issues/I7.md) | #26-30 | Sonnet | G10#7, #8, #9, #12, #14, #21 |
| 2 | [I8](issues/I8.md) | #31-34 | Sonnet | G10#8, #9, #10, #15, #16, #17, #28, #31 |
| lead | close | - | - | allow-lists, act I-II fee test, previously.ts, KEY_FRAME_STRICT, rulings, re-shoots, checks |

Lead-owned files: `cutscene/cast.ts`, `quests/unlocks.ts`, `config.ts`, `quests/comms.test.ts`,
`quests/story/previously.ts`, `cutscene/pacing.test.ts`, `docs/lore/**`.

Shared environment and rules for every issue: [issues/_env.md](issues/_env.md).
