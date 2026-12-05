# Request tracker: everything asked for in the GTA session (status checked 2026-12-05)

Status: **done** (built, tested, on the integration branch) · **partial** · **plan** (written, no code) · **not started**.
Branch `integration/gta-batch-4` (local) holds the merged work; nothing is pushed.

| # | Request | Status | Evidence / gap |
|---|---|---|---|
| 1 | Resume R2 fix epics (FX02, FX06) and the PR | partial | FX02 and FX06 merged to the integration branch. FX04, FX05, waves 3–4, round 3 and the requirements audit not started. |
| 2 | Process: Sonnet by default, Opus for triage, Haiku for bulk | done | `docs/process/big-batch-orchestration.md` and decompose skill, pushed to PR #404 (`f5d92a45`). |
| 3 | Character rigging, weight, seated lurch when stopped | partial | Seat lean (player + NPC drivers) and walk sway merged (`fbc2c955`). Passengers in NPC cars not covered. Feel untuned. Arms: see row 5. |
| 4 | Procedural animation system (vehicle entry reacts to world), as a generic shared package | not started | Epic R-2 (`docs/roadmaps/gta-rig-seated-weight/R2-procedural.md`): tasks R2-T2 (layer), R2-T3 (entry), R2-T5 (shared `packages/procedural`, generic for other games). |
| 5 | Arms clipping into the body | partial | Pivot 0.27 to 0.30 and inward-swing clamp (`anim/armClear.ts`) merged, with a test over every pose row. No visual pass yet. |
| 6 | NPC driving follows planned routes | partial | Route/traffic tests pass (65); no live check on real routes. |
| 7 | Profiler support improvements | not started | Only the GPU-timer fallback already exists; scope undefined. |
| 8 | Safari on mobile | partial | `-webkit-backdrop-filter` added (committed). Not run in Safari/WebKit. |
| 9 | Pardonlin signs become townsfolk speech | done | 477 sign texts → talkers (merged, `75fe6c18`, `a04eeffb`). Needs a `gta-perf` check on the 200 extra gnomes (done once: no regression seen). |
| 10 | Scripted NPC street events, city-weighted | done | 24 events (merged). Not played in browser; no debug trigger. |
| 11 | Fill outer world, spiral roads, neighbourhoods, stories, no repeats | partial | Audit done (`gta-world-fill/audit/audit.md`). Region-border blend done for scatter and unpainted ground. No new content yet. |
| 12 | Blend bounds, no sharp edges | partial | Scatter and unpainted ground blend (merged). Painted ground (rock, mud, trails) still hard. |
| 13 | Terrain smoothing | plan | `terrain-smoothing.md`. Not started (Wasm kernel parity needed). |
| 14 | Map legend toggles and map search | not started | `guide-and-map.md` (plan). |
| 15 | Big Dog guide and tutorial (mobile + computer, controller note, skip with confirm) | not started | `guide-and-map.md` (plan). |
| 16 | Big Dog happiness carries over from Giant Pup | not started | Needs the deploy-origin check (localStorage key `giant-pup.save.v1`). |
| 17 | Systems list in the guide without full explanations | not started | `guide-and-map.md` (plan). |
| 18 | More quest flow lead-ins and sign-offs | not started | `guide-and-map.md` (plan, epic C). |
| 19 | Passenger-seat chase quests (shoot from the passenger seat) | plan | `set-pieces.md` S1. Not started. |
| 20 | More scripted set-pieces, driving exposition, character threads | plan | `set-pieces.md` S2–S3. Not started. |
| 21 | Gnomeplex / trailer as the reference for set-pieces | n/a | Reference only. |
