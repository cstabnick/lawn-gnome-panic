# W4-10 rest: the three uncovered paths (audit)

All in `games/gnome-theft-auto/src/quests/quests.ts` unless noted. The gate is `deps.setupGate.before(info, play, go)` (`src/setup/prelude.ts`).

## 1. Legacy dialogue (`cutscene: { kind: 'dialogue', lines }`)
`specRequest` turns it into `{ kind: 'dialogue', room, lines, titleCard }`. The giver intro (`interact`, `requestFor`) and `startContinuation` only call the gate when `req.kind === 'script'`, so a dialogue intro plays bare. Gate goes at those two sites for `dialogue` requests too. Setup input: place = `placeAt` of the giver's world point (`giversMap[q.giver].x/z`), speaker = first line's `speaker`. Stage room comes from `legacyDialogueScript` (`src/cutscene/legacy.ts`), whose own dolly is the one shot.

## 2. Contract request (`kind: 'contract'`, the default when a quest has no cutscene)
`requestFor` returns `{ kind: 'contract', room, targets }`, played by `src/quests/cutscene.ts` (not a SceneScript). Same two sites. Setup input: place from the giver's world point, speaker = the giver's name, a stub room script for the shot (default dolly).

## 3. Quest outro (`payOut`)
`complete()` calls `deps.onQuestFinished` (sets `questFinishedThisSession`) and then `payOut`, so the rule always saw "finished a quest" and returned none. Fix: the outro's gate check runs before `onQuestFinished` fires (the check is synchronous, so firing it right after `before()` returns is correct). Result: the outro gets the setup only when it is the first scene of the session and the gap is 24 h or more; after any earlier quest or setup this session it plays bare.

## Shared change
`SetupInfo` gains `at?: [number, number]` (world point for the derived place when the script has no world speaker) and `speaker?: string` (who-card name when no actor is on stage). No new shot kind.
