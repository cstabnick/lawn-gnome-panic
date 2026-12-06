# W4-10e: setup gaps

One epic, three changes: (1) `buildSetupScript` reads `scene.setup` first (prelude.ts); (2) a `playWithSetup` helper and a visit-arrival hook in `quests.ts` put the gate in front of `continues` intros, `playQuestScene` and visit arrivals; (3) tests in `setup/prelude.test.ts` and `quests/setupSites.test.ts`. Small enough (about 30 lines of source) that the lead wrote it directly.
