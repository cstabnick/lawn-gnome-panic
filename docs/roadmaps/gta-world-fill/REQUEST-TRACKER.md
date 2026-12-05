# Request tracker: everything asked for in the GTA session

Status: **done** (merged on `integration/gta-batch-4`, checks passed) · **partial** (merged, gaps listed) · **in progress** (lead running) · **plan** (written, no code) · **not started**.
Local only: nothing on `integration/gta-batch-4` is pushed yet.

| # | Request | Status | Evidence / gap |
|---|---|---|---|
| 1 | Resume R2 fix epics (FX02, FX06) and the PR | partial | FX02 and FX06 merged. FX04, FX05, waves 3–4, round 3, and the requirements audit not started. |
| 2 | Process: Sonnet by default, Opus for triage, Haiku for bulk; write tasks before starting | done | `docs/process/big-batch-orchestration.md` (pushed to PR #404, `f5d92a45`; the "write tasks first" rule committed `b2c6a10c`). |
| 3 | Rigging, weight, seated lurch when stopped | partial | Seat lean for player and NPC drivers, walk sway, all merged. Passengers in NPC cars: none exist in NPC cars (`R2-T1`). Feel untuned. |
| 4 | Procedural animation (vehicle entry reacts to the world), as a generic shared package | partial | Layer, reactive entry, and `@lawn/procedural` merged (`R2-T2`, `R2-T3`, `R2-T5`, `R2-T5b`); generic test passes. Entry not yet seen in a screenshot. |
| 5 | Arms clipping into the body | partial | Pivot 0.27 → 0.30 and inward clamp, tested over all pose rows. Six most-used poses shot; the lead says all clear, I have only looked at one. |
| 6 | NPC driving follows planned routes | done (with caveat) | `W2-1`: three routes, worst lateral error 3.3 m, no stuck events. Probe had no other traffic, so blockers and pull-outs weren't exercised. |
| 7 | Profiler improvements | partial | "GPU n/a" shown where no GPU timer exists; upload-failure status; merged (`a15cb7c3`). Upload schema unchanged. |
| 8 | Safari on mobile | partial | Backdrop-filter prefix, iOS audio unlock on more events, Wasm SIMD fallback for iOS before 16.4 (tested), audit in `gta-profiler-safari/audit.md`. Not run in Safari. |
| 9 | Pardonlin signs → townsfolk speech | partial | 477 sign texts → talkers, merged. 200 extra townsgnomes: `gta-perf` once, no regression seen. Lore pass on the talkers still pending. |
| 10 | Scripted NPC street events, city-weighted | partial | 24 events merged, unit-tested only. No debug trigger; not played in a browser. |
| 11 | Fill outer world: spiral roads, neighbourhoods, stories, no repeats | partial | Audit done (`gta-world-fill/audit/audit.md`). No new content built yet. |
| 12 | Blend bounds, no sharp edges | partial | Scatter and unpainted ground blend, merged. Painted ground (rock, mud, trails) still hard. |
| 13 | Terrain smoothing | plan | `terrain-smoothing.md`. Not started; Wasm kernel parity needed. |
| 14 | Map legend toggles and search | done (with gaps) | Merged (`1b9c96fc` era; `hud.ts` resolved). Toggle state not persisted; no real phone check; legend below the map in portrait. |
| 15 | Big Dog guide: controls tutorial, skip with confirm, touch and keyboard, controller note | partial | `W2-2` merged: guide app, Systems page, walk-through with skip and confirm. Confirm-skip not driven in a browser; controller cannot advance the walk-through; real device not tried. |
| 16 | Big Dog happiness from Giant Pup | done (with caveat) | `W2-3` merged. Same origin in production (`origin.md`); neutral in dev. Cross-device needs a cloud-save decision from you. |
| 17 | Systems list in the guide, without full explanations | done | Guide Systems page: 21 names, one-line locations, no how-to. |
| 18 | Quest flow lead-ins and sign-offs | partial | Merged (`6ade847d`): all 10 most-played quests have a lead-in and a sign-off, guard test added. Gap: the 3 new outros point at `docs/design/gnome-theft-auto/direction/scenes/<id>.md`, which do not exist yet. |
| 19 | Passenger-seat chase quests and shooting | partial | Merged (`9b029cc9` era, merge on integration). `passenger-shoot` objective and the "Change for a Twenty" chase (`sq-change-for-a-twenty`) pass the quest sim. Seat touch shows Fire and Reload only; Exit button still drawn but inert in the seat. Not verified: real bullets from the seat (sim bot marks chasers exploded), gamepad, forward-key pitch direction, real device. |
| 20 | More scripted set-pieces, driving exposition, character threads | plan | `set-pieces.md` S2–S3. Not started. |
| 21 | Gnomeplex trailer as reference | n/a | Reference only. |
