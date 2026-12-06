# W4-10e result

## Covered
- Authored setups: `buildSetupScript` (src/setup/prelude.ts) uses `scene.setup` (place and card as two captions, authored shot) when present; otherwise the derived place, who-card and shot.
- Call sites behind the gate (src/quests/quests.ts):
  - quest-giver intro (already);
  - `continues` parts (`startContinuation`, script intros only);
  - mid-quest scenes (`playQuestScene`, with the quest's "last time" line);
  - visit-objective arrival scenes (`visitRun`, no last-time line: it has no quest context).
- Still one setup per session (the shared gate), skippable, off when the Options toggle is off or the gap is under 24 h.

## Not covered
- Legacy dialogue requests and contract requests (`kind: 'dialogue'` / `'contract'`): no SceneScript, so no stage or first speaker to build a setup from. A `continues` part with a dialogue intro plays unchanged.
- Quest outro scenes (the player is finishing, not arriving).

## Tests
- src/setup/prelude.test.ts: authored block used; derived fallback.
- src/quests/setupSites.test.ts: continues part gets the authored setup; once per session; resumed mid-quest arrival gets the setup; binge player (2 h) sees none anywhere.
