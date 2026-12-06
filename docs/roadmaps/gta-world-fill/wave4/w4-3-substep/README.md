# W4-3 sub-step follow-up

Gap: after W4-3 only the driven car was sub-stepped. Now `forEachBulkStep` (`src/loop/frameClock.ts`) advances traffic, townsgnomes and the player on foot in the same 1/60 s slices (at most 2 per frame, one for frames up to 1.5/60 s). Physics values and traffic logic are unchanged; update order is unchanged. Probe and regression test: `src/loop/substep.probe.test.ts`. Numbers: `baseline.md`.

Plan (one loop, done by the lead): 1 baseline probe; 2 clock helper and the three call sites in `src/app.ts`; 3 tests, docs.
