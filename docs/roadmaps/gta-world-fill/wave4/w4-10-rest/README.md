# W4-10 rest

Goal: the returning-player setup also covers legacy dialogue, contract requests and quest outros. Audit: `audit.md`.

| Epic | Done when | Issues |
|---|---|---|
| 1 | gate sites + SetupInfo fields (Sonnet), tests per path (Haiku), in parallel against the contract below | 2 |

Contract (verbatim): `SetupInfo { script; lastTime?; tier?; at?: [number, number]; speaker?: string }`. `quests.ts` exports unchanged. The outro setup is played by `payOut` before `announce`; `deps.onQuestFinished` is called after the gate decision.
