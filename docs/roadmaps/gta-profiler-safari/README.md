# GTA profiler and Safari (iOS 16+) support

Goal: the profiler is useful on every browser (a missing GPU timer is said out loud, not shown as 0), and Gnome Theft Auto boots and plays sound on iOS Safari.

The change is a few lines in separate files, and the audit needed reading the code itself, so the lead applied it directly instead of writing issues for workers.

| Epic | Done when | Issues |
|---|---|---|
| 1. Profiler n/a path | `npm test -w packages/profiler` passes with the GPU n/a tests; overlay and hitch log say "GPU n/a (no GPU timer in this browser)" | profiler core/gpu/index; overlay + perf.ts |
| 2. Safari audit and fixes | audit.md written; wasm fallback test and unlock listeners in place; build, tests, smoke pass | audio unlock, wasm fallback, audit doc |

Not verified: no Safari or iOS device was available; everything is checked by reading the code, unit tests, and headless Edge.
