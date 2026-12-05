# Quest flow (task rows, written before the lead starts)

User words: "the flow into the appropriate time before quests is also really cool, I want to add more flow-maintaining features to the quests like that to keep it immersive throughout."

| Task | Owner | Files it owns | Done when | Status |
|---|---|---|---|---|
| QF-1: find the existing "flow into the right time before a quest" mechanism and list every quest that uses it, and the quests that do not | Sonnet lead | docs only: `docs/roadmaps/gta-world-fill/wave2/quest-flow.md` | a table: quest id, lead-in present (yes/no), sign-off present (yes/no), the mechanism used | not started |
| QF-2: add a sign-off (a line or a short scene after the objective completes, so the player is pulled back into the world) and a lead-in for quests that have neither, for the 10 most-played quests in the list from QF-1 | Sonnet lead, Haiku workers | `src/quests/` (the quest data files, not the engine), `src/cutscene/scenes/` only if a new scene is needed | each of the 10 quests has a lead-in and a sign-off; the quest sim still completes them (`npm run quest-sim:suites` or the nearest equivalent) | not started |
| QF-3: a test that every quest in the catalogue that has a lead-in also has the lead-in's trigger registered, so a lead-in cannot silently vanish | Haiku worker | `src/quests/flow.test.ts` | the test passes; it fails if a lead-in's trigger is removed | not started |

Checks: `npm run build -w games/gnome-theft-auto`; `npx vitest run src/quests` from `games/gnome-theft-auto`; `npx tsc --noEmit -p .`; `npm run lore` if lore changed.
