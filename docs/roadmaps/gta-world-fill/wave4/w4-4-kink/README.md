# W4-4 kink: the hard grade break

Goal: a 15 degree kink at 8 m/s lifts at most half the wheel lift and compresses the body at most half as much as before.

| Epic | Done when | Issues |
|---|---|---|
| 1 Probe, cause, fix | baseline.md has the numbers, `SIM_HUG` fix in `simdrive.ts`, `src/slope/kink.test.ts` passes | 1 (the lead did the probe, the fix and the small regression test itself: one suspension term, about 60 lines, no parallel work to cut) |

Numbers and cause: [baseline.md](baseline.md). Result: lift halved (and more), compression down 22 to 25 percent, so
W4-4 stays `partial` for the compression.
