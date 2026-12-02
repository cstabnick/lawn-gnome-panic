# FX10 roadmap: Pardonlin's life

Brief: [../FX10-pardonlin-life.md](../FX10-pardonlin-life.md). Shared worker context: [common.md](common.md). Issues in
[issues/](issues/). Result: [result.md](result.md).

| Step | Done when | Issues |
|---|---|---|
| Foundation (lead) | `pardonlin/crowd.ts` (bakeGnomeCrowd: a queue in one draw call), `clock.ts` (phase -> hours), stubs for `queues.ts`, `townsfolk.ts`, `nightGlow.ts`, `wicketFolk.ts`, wiring in `life.ts`, `plans.ts`, `sound.ts`, `app.ts`; four empty Pardonlin catalog files registered | - |
| Wave 1 (4 at once) | queues, the moving Platz queue, sound, shop mixes and names | A1, A2, B, C |
| Wave 2 (4 at once) | population, night glow, roundabouts and warden, Wickets and gardens | D, E, F, G |
| Lead | lore (G2#23, R-255), golden fixture, build, tests, smoke, perf, re-shoots, result | - |

Workers were Sonnet general-purpose (every issue needed taste: staging, writing, dressing). No dependencies inside a
wave: each issue owned its own files, and the shared contracts (stub signatures) were fixed in the foundation.
