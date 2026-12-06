# Engine spike: results and the solution space

What the research plan measured on 2026-12-05, how it reads against the gates, and what each possible direction
would buy, including a full WebAssembly rebuild judged on its ceiling rather than its cost. Raw output:
[results/2026-12-05.md](results/2026-12-05.md).

## How far to trust the numbers

The machine was busy throughout (other worktrees ran test suites and type-checks), and the run ended when it ran out
of memory. So each number below carries one of three labels.

- **Confirmed**: two rounds that agree, or a result that shows the same way in milliseconds and in profile shares.
- **Single**: one usable round.
- **Not measured**: the step did not run or its output was spoiled.

| Step | State |
|---|---|
| R0 noise check | Failed its own gate (22% apart). Later steps were run in interleaved rounds for that reason |
| R1 standing routes | Not measured |
| R2 three places | Single, and under heavy load: census and owners usable, milliseconds not |
| R3 what-ifs, Turfton, 4x throttle | Confirmed (rounds 1 and 2; round 3 spoiled) |
| R3 what-ifs, Pardonlin, 4x throttle | Single (round 2; round 1 spoiled) |
| R3 unthrottled rerun | Stopped after five runs when memory ran out; only its baseline is used |
| R4 pixel count | Confirmed, on a desktop GPU only |
| R5 kernel benchmark | Confirmed (full-length run, alone on the machine's CPU as far as this session goes) |
| R6 real phone | Not measured |
| R7 load time | Single, unthrottled, on the dev server. The throttled runs timed out |

Machine: Ryzen 7 9800X3D, Radeon RX 9070 XT, Edge 158 headless on the real GPU (checked), phone viewport.

## What was measured

### The frame at Turfton

| Switched off | Busy ms per frame, 4x throttle (round 1, round 2) | Change |
|---|---|---|
| Nothing | 144, 143 | |
| All rendering (`norender`) | 43, 51 | **-67%** |
| three.js matrix walk (`nomatrix`) | 106, 99 | **-28%** |
| Shadow pass (`noshadow`) | 121, 138 | -4% to -16% |
| NPC gnomes (`nognomes`) | 137, 137 | -5% |
| NPC vehicles (`novehicles`) | 147, 184 | none |

Unthrottled, the same scene costs 17 to 19 ms of main-thread time a frame (four baselines), and 4.5 to 5.5 ms with
rendering off. Rendering is about 70% of the frame at both speeds.

Shares of busy time, unthrottled (three baselines within two points of each other):

| | Share |
|---|---|
| three.js | 63 to 66% |
| of which the world-matrix walk, inclusive | 28 to 30% |
| of which the shadow pass, inclusive | 9 to 10% |
| Game source | 23 to 25% |
| Native code outside JavaScript | 9% |

Two corrections to the proposal:

- **The matrix walk is larger than estimated**: 28%, not 13%. Freezing static matrices is the largest single gain
  found and the cheapest to build.
- **The large "native code" share was an artifact.** It reads 26 to 48% under CPU throttling and 9% without, and it
  stays at 29% with rendering switched off. A trace confirms it: 94% of the main thread is script, and the GPU
  process's main thread is 19% busy. On this machine the frame is JavaScript, not the driver.

### Pardonlin (single round)

Baseline 190 ms; no rendering 49 (-74%); no matrix walk 157 (-17%); no gnomes 153 (-20%); no vehicles 166 (-13%); no
shadows 180 (-5%). If this holds, characters cost four times more at Pardonlin than at Turfton. It needs a second
round before anything is built on it.

### Pixel count

Quarter the pixels, no throttle: 17.9 and 16.8 ms became 15.5 and 16.1. No fill-rate limit on a desktop GPU, which
says nothing about a phone.

### Kernel benchmark (`npm run bench:engine -w games/gnome-theft-auto`)

One frame of a render world: animate, compose 8-part rigs, cull, pack instance buffers. Microseconds, median.

| Gnomes | three.js objects | Typed-array JS | WASM | WASM + SIMD | Objects / typed | Typed / WASM SIMD |
|---|---|---|---|---|---|---|
| 100 | 58 | 28 | 15 | 14 | 2.1x | 2.0x |
| 500 | 221 | 157 | 76 | 69 | 1.4x | 2.3x |
| 2,000 | 1,931 | 867 | 407 | 383 | 2.2x | 2.3x |
| 10,000 | 32,211 | 3,571 | 1,749 | 1,688 | 9.0x | 2.1x |

Static cull over spheres, microseconds per call:

| Spheres | Typed-array JS | WASM | WASM + SIMD | Typed / WASM SIMD |
|---|---|---|---|---|
| 35,000 (the scene's node count) | 83 | 29 | 11 | 7.4x |
| 100,000 (the scene's instance count) | 401 | 96 | 34 | 12x |
| 1,000,000 | 3,882 | 1,450 | 801 | 4.8x |

One small query a million times: JavaScript 4.0 ns each, WebAssembly called per query 19.5 ns, WebAssembly in one
batched call 3.1 ns.

So the expectation in the proposal was wrong on the ratio and right on the consequence:

- **WebAssembly is about 2x typed-array JavaScript on transform work and 5 to 12x on bulk culling.** That is more than
  I predicted. Part of the transform gain is single-precision trigonometry, which JavaScript does not have.
- **At this game's sizes the saving is tens of microseconds.** 42 gnomes: about 0.015 ms. Culling 35,000 objects:
  about 0.07 ms. The frame is 17 ms unthrottled.
- **Calling WebAssembly per entity is five times slower than staying in JavaScript.** The boundary rule holds.

### Load

Unthrottled on the dev server, the game takes 28 s to load with the kernel and 25 to 26 s with `?wasm=0`. At 4x
throttle it did not load within 90 s. The dev server serves about 1,100 modules one by one, so this is not the
production number, but the kernel no longer shows in it. Load time is its own problem and needs its own profile on a
production build.

## The gates, read

| Gate | Result | Decision |
|---|---|---|
| three.js 30% or more of busy time, and `nomatrix` or `noshadow` cuts 10% or more | 63 to 66%, and -28% | **Go: stage 0 and stage 1** |
| Top three owners hold over half the nodes | 46% (loose groups 10,715, `flora` 2,973, `pardonlin-town` 2,648) | Close. Ownership is spread; the compiler has to take arbitrary subtrees, not three special cases |
| `nognomes` plus `novehicles` under 5% | 5% at Turfton, about 30% at Pardonlin (single round) | **Open.** Stage 2 is not dropped; rerun Pardonlin first |
| No variant cuts 10% and game source over 40% | Not the case | Rendering is the right first target |
| `lowdpr` cuts 25% or more | No change | No GPU track from this data; a phone may differ |
| `typed` 3x or more faster than `objects` | 2x at the game's counts, 9x at 10,000 | Flat data pays with scale, not at 42 gnomes |
| `wasm-simd` 2x typed and typed over 0.5 ms a frame | 2x, but typed costs 0.03 ms | **TypeScript only for now.** The ratio is real; the workload is too small to notice |
| Per-call WebAssembly slower than JavaScript | 5x slower | Batch calls only |
| Load with the kernel under 20% faster than without | Not faster at all | Profile the world build before adding to the kernel |

## The solution space

Where the 143 ms throttled frame at Turfton goes, from the confirmed rows: about 40 ms matrix walk, about 55 ms the
rest of rendering (scene traversal, sorting, program and uniform setup, draw submission, shadow pass), about 47 ms
everything that is not rendering (about 28 ms game code, the rest audio, HUD and browser).

Each option below is placed against that. **Measured** means a what-if gave the ceiling. **Estimated** means I am
reasoning from the breakdown, and the number could be off by a factor of two.

| Option | What it removes | Frame after, of 143 ms | Basis | Cost |
|---|---|---|---|---|
| A. Freeze static matrices (stage 0) | Up to the whole matrix walk | about 103 | Measured ceiling | Days. One flag per static object |
| B. A plus the static scene compiler (stage 1) | Most of the traversal, sorting and per-object setup for the 95% of nodes that never move | 65 to 85 | Estimated | Weeks. The proof of concept in the proposal |
| C. B plus a renderer of our own in place of three.js (TypeScript or WebAssembly) | The rest of three.js's per-draw overhead | 55 to 65 | Estimated; the floor is 47 | Months. Every material, the shadow map, water, ground blend and depth layers rewritten |
| D. B plus simulation budgets and update rates in TypeScript (stage 3) | Part of the 28 ms of game code, by running systems less often | 50 to 70 | Estimated | Weeks, spread over 30 systems |
| E. B plus the simulation in a worker | Takes the 28 ms off the render thread | 40 to 60, limited by the slower thread | Estimated | Months. Needs simulation state free of three.js objects, and cross-origin isolation the current host cannot send |
| F. Full WebAssembly-native rebuild: flat world, own renderer, simulation as an ECS in WebAssembly on a worker | Everything above, plus about 2x on the numeric part of the simulation | 20 to 35 | Estimated from R5 and the floor | A rewrite of 200,000 lines and of the shared gnome and prefab drawing |

### Is a WebAssembly rebuild the absolute best?

Yes, on the ceiling alone. Option F ends lower than any TypeScript path, by my estimate somewhere between 1.5 and 2.5
times lower than the best TypeScript end state (D or E). I am not ruling it out for effort. Three measured facts shape
when it would be worth choosing:

1. **Most of F's gain is not WebAssembly.** Of the roughly 110 to 120 ms F removes, about 80 to 95 ms is rendering
   work that goes away because the world is flat and batched. That gain is the same in TypeScript. WebGL and WebGPU
   are JavaScript interfaces, so draw submission from WebAssembly still crosses into JavaScript for every call.
2. **WebAssembly's own contribution is the simulation.** R5 puts it at about 2x on arithmetic over flat arrays. The
   simulation is about 28 ms of the throttled frame, spread over many files with none above 2.3%, and much of it is
   gameplay logic that talks to the HUD, audio and quests rather than arithmetic. A fair estimate is 10 to 15 ms
   saved, plus whatever a worker thread adds by running it in parallel.
3. **The first stages are the same on both paths.** A compiled static world (cells, merged buffers, flat bounds) is
   what a WebAssembly engine would consume too. Stages 0 and 1 are not thrown away by choosing F later.

So the decision does not have to be made now, and it will be better informed after stage 1. At that point rendering
will be a fraction of what it is, the simulation will be the largest cost, and one profile will say whether it is 30%
of the frame or 60%.

**What would make F the right call:**

- A target of 60 frames a second on mid-range phones. A phone is perhaps four to eight times slower than this desktop
  unthrottled (not measured; R6). The TypeScript path plausibly reaches 30 frames a second there and probably not 60.
- Towns five or ten times busier than today. R5 shows objects falling behind flat data by 9x at 10,000 gnomes, and
  WebAssembly a further 2x. At 42 gnomes neither matters.
- After stage 1, game code above half the frame with the cost in loops over many entities (traffic, pedestrians,
  collision) rather than in one-off logic.
- A decision that Gnome Theft Auto is a product of its own, not one of 44 games sharing the gnome and prefab packages.

**What F would look like, if chosen.** Not a port to Bevy, Godot or Unity; the runtime size and the loss of the shared
packages still rule those out. Instead: simulation state in linear memory (Rust or AssemblyScript, an ECS with a fixed
time step) on a worker, a render thread in TypeScript that draws from shared buffers, three.js kept or replaced only
for materials, and the game moved system by system behind the seam that stage 2 creates. It can be reached in steps
from stages 0 to 2. It cannot sensibly be started before them.

## Recommendation after the measurements

1. **Do stage 0 now.** Measured ceiling -28% at Turfton, -17% at Pardonlin, for a flag on static objects. This is no
   longer a proposal to test; it is the best-supported change in the document.
2. **Do the stage 1 proof of concept**, with its pass line raised: stage 0 alone should clear the old 15% line, so
   stage 1 has to show a further 15% on top of it.
3. **Rerun the Pardonlin what-ifs on a quiet machine** before deciding on stage 2. One round says gnomes and vehicles
   are 30% of the frame there. If that holds, the instanced crowd comes back into the plan, and it is the first place
   the 2x from WebAssembly could be worth having.
4. **Keep new kernel code in TypeScript on typed arrays**, written so it can move: flat inputs, flat outputs, one call
   per frame. R5 says the move is worth 2x when the workload reaches about half a millisecond.
5. **Decide on the WebAssembly rebuild after stage 1**, from a profile of what is left and a real phone measurement,
   against the four conditions above. It stays an open option with a higher ceiling and a much higher cost; nothing
   in stages 0 to 2 forecloses it.
6. **Open a separate track for load time.** 28 s unthrottled on the dev server, and the kernel does not show in it.

## Still unmeasured

- A real phone (R6). Everything here is a desktop CPU slowed four times, which is a poor model of a phone's memory
  speed and GPU.
- The standing routes (R1), so there is no like-for-like comparison with performance pass 2.
- A second round at Pardonlin, and any clean unthrottled what-if round.
- Load time on a production build.
- Options B to F: every "frame after" figure for them is an estimate.
