# Wave 5: vehicle entry collision, crawl and sit-up, NPC drive-through (from the Opus triage)

Source: `docs/roadmaps/gta-world-fill/wave5/triage/triage.md` (read it first). Status: `not started` until a lead starts.

| Task | Owner | Files it owns | Done when | Depends on | Status |
|---|---|---|---|---|---|
| W5-1 NPC drive-through fix (correctness bug, first) | Sonnet lead | `src/traffic.ts` (ghost-to-car switch, `updateGhosts`), `src/trafficSim.ts` (`advanceGhost`, `blockerAhead`, `drive`) | ghosts queue behind the player's car and parked cars; the farthest full-physics car gives its slot to a nearer ghost; a ghost never creeps into a stopped car; a 120 s test proves no car passes through the player's car | none | done: ghost overlap with the player's stopped car 37/13/10 frames (worst -2.76 m) before, 0 frames (worst +1.0 m) after, seeds 1-3 over 120 s; see w5-1/baseline.md |
| W5-2 generic body kit in `packages/procedural` | Sonnet lead | `packages/procedural/src/body.ts` (3-sphere body, skin margin, contact response to nearest free point), its tests | `npm test -w packages/procedural` passes; no game imports | none | done (22 tests in packages/procedural pass, 9 new in body.test.ts) |
| W5-3 vehicle body shapes per kind | Sonnet lead | new `src/vehicleBody.ts` (box shapes per vehicle kind, built once from the 3D model and cached) | a test that every seat and stand spot is free of the shapes | W5-2 | done: 29 of 29 ground kinds (`src/vehicleBody.ts`, `src/vehicleBody.test.ts`, audit in `w5-3/audit.md`) |
| W5-4 walk around, collide, crawl and sit up (entry and exit) | Sonnet lead | `src/mount.ts` (`stepMount` walk), `src/anim/procedural/climb.ts` (`routeOf`, `sampleClimb`) | clipping test over every vehicle kind and 8 approach angles; the climb test's "hips never drop" check is narrowed for the crawl, not deleted; the hand-over to the seated pose is unchanged | W5-2, W5-3 | not started |
| W5-5 crawl and sit-up pose, wiring, demo | Sonnet lead | `src/anim/procedural/enter.ts`, `src/anim/procedural/layer.ts`, `src/player.ts` (`drawMount`) | smoke check; a short demo GIF for the PR description (media-upload MCP) | W5-4 | not started |

Checks for each: `npm run build -w games/gnome-theft-auto`; the touched test files; `npx tsc --noEmit -p .`; smoke on a port the lead picks.
