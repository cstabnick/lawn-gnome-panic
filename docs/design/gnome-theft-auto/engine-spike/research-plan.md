# Engine spike: research plan

The measurements that decide the proposal in [README.md](README.md). Written to be run by a `haiku-worker` on a
quiet machine, with the results pasted back to the planner. Nothing here changes the game.

The proposal was written with one profile taken on a busy machine. Its shares and its scene census are usable; its
milliseconds are not. This plan replaces those numbers with clean ones and adds the what-if runs that put a ceiling
on each direction before anything is built.

First run: [results/2026-12-05.md](results/2026-12-05.md), read in [solution-space.md](solution-space.md). Lessons from it:

- On a machine that is not quiet, unthrottled runs (`--cpu 1`) were far steadier than `--cpu 4`, and the share of
  "native code outside JavaScript" is inflated by throttling. Run R3 at both.
- `tools/gta-perf.mjs` waits 90 s for the game; at `--cpu 4` on the dev server the load took longer, so R1 and R7's
  throttled runs failed. Use `--cpu 1` for load, or a production build.
- Two things were added: a `norender` variant (nothing drawn: the floor for any renderer), now part of the R3 loop,
  and `tools/gta-trace.mjs` (thread and event breakdown, GPU process load).
- R5 is built: `npm run bench:engine -w games/gnome-theft-auto`. It adds a static cull over many spheres, and its
  boundary test samples a height grid three ways instead of calling `naturalHeightAtWasm`, so both sides do the same
  work.

## Rules for whoever runs it

- Do not commit, stash or switch branches. Do not edit anything under `games/` or `packages/`, except in R5.
- Run the steps in order. Paste each command's output into the results file as it is; do not summarise or round.
- If a command fails, paste the error under that step, write `FAILED`, and go on to the next step.
- Do not interpret the results. The planner reads them against the gates at the end.
- Nothing else heavy may run on the machine: no other dev server, test run, build or headless browser.

## Setup

Repo root is the working directory. In Git Bash, if `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`.

```bash
npm install
mkdir -p docs/design/gnome-theft-auto/engine-spike/results
export OUT=docs/design/gnome-theft-auto/engine-spike/results/$(date +%Y-%m-%d).md
npm run dev -w games/gnome-theft-auto -- --port 5198 --strictPort     # leave running, in the background
```

Wait until `curl -s -o /dev/null -w "%{http_code}" http://localhost:5198/` prints `200`. The first page load is slow
(Vite transforms about 1,100 modules); the tools wait for it.

Start the results file with the machine: CPU model, core count, GPU, RAM, browser version (`msedge --version`), the
commit (`git rev-parse --short HEAD`) and the date.

## R0. Is the machine quiet enough?

```bash
node tools/gta-cpuprofile.mjs --label noise-a --at 60,-60 --cpu 4 --seconds 10 --out $OUT
node tools/gta-cpuprofile.mjs --label noise-b --at 60,-60 --cpu 4 --seconds 10 --out $OUT
```

Compare the two `p50` values. If they differ by more than 15%, write `MACHINE TOO BUSY` at the top of the results
file and stop: the rest would not be comparable.

## R1. Frame-time baseline on the standing routes

The same tool and settings as `docs/roadmaps/gta-performance-pass-2.md`, with the quality tier pinned so the adaptive
governor does not change the settings mid-run.

```bash
node tools/gta-perf.mjs http://localhost:5198/ --cpu 4 --query "&quality=medium" --json $OUT.inner.json | tee -a $OUT
node tools/gta-perf.mjs http://localhost:5198/ --cpu 4 --query "&quality=medium" --route outer --json $OUT.outer.json | tee -a $OUT
node tools/gta-perf.mjs http://localhost:5198/ --cpu 1 --query "&quality=high" | tee -a $OUT
```

## R2. Where the time goes, and what the scene holds, in three places

One baseline profile each in the old city, the new city and open country. Each prints the category shares, the
inclusive three.js costs, the scene census and the nodes by owner.

```bash
node tools/gta-cpuprofile.mjs --label turfton   --at 60,-60     --cpu 4 --seconds 15 --out $OUT --save
node tools/gta-cpuprofile.mjs --label pardonlin --at -1600,100  --cpu 4 --seconds 15 --out $OUT --save
node tools/gta-cpuprofile.mjs --label tallgrass --at -600,600   --cpu 4 --seconds 15 --out $OUT --save
```

## R3. What-if ceilings at Turfton

Each variant switches one cost off after the scene has settled. Run them back to back, with a fresh baseline first and
last so drift shows.

```bash
for v in baseline noshadow nomatrix nognomes novehicles norender baseline; do
  node tools/gta-cpuprofile.mjs --label turfton-whatif --variant $v --at 60,-60 --cpu 4 --seconds 12 --out $OUT
done
```

What each one bounds:

| Variant | Switches off | Bounds the gain of |
|---|---|---|
| `noshadow` | the sun's shadow pass | a cheaper shadow walk (caster lists from a kernel, cascades, lower rate) |
| `nomatrix` | three's world-matrix walk (the scene freezes) | frozen static matrices, and transforms kept in flat memory |
| `nognomes` | every NPC gnome's draw and walk | an instanced gnome crowd |
| `novehicles` | every NPC vehicle's draw and walk | instanced or flattened vehicles |
| `norender` | all drawing | any renderer at all: what is left is simulation, HUD, audio and the browser |

Repeat the same loop at Pardonlin (`--at -1600,100 --label pardonlin-whatif`).

## R4. Is the GPU the limit rather than the CPU?

Without CPU throttling, compare full and quarter pixel counts. If `lowdpr` is clearly faster, part of the frame is
fill rate, which no engine work on the CPU side will touch.

```bash
node tools/gta-cpuprofile.mjs --label gpu --variant baseline --cpu 1 --quality high --at 60,-60 --seconds 12 --out $OUT
node tools/gta-cpuprofile.mjs --label gpu --variant lowdpr   --cpu 1 --quality high --at 60,-60 --seconds 12 --out $OUT
```

Headless Edge on a desktop GPU is a weak stand-in for a phone here. R6 is the real answer.

## R5. Kernel micro-benchmark: is WebAssembly worth it over typed-array JavaScript?

This is the one step that writes code, and it is the direct test of the "WASM-native" idea. It runs in Node, needs no
GPU, and is the least sensitive to machine load.

Build `games/gnome-theft-auto/scripts/bench-engine.mjs` (and `games/gnome-theft-auto/assembly/engineBench.ts`,
compiled by the script itself with the same `asc` flags as `scripts/build-wasm.mjs`; do not touch `assembly/kernel.ts`
or `src/wasm/kernelBytes.ts`). It times one frame of the proposed render world, four ways, on identical input:

- Input: `N` gnomes, each a rig of 8 parts (root, body, two arms, two legs, hat, held item) with a parent index and a
  local position, Euler rotation and scale per part. Roots are spread over a 900 x 900 m square. A camera at the
  centre with a 62 degree vertical field of view, aspect 390:844, far plane 600 m, and a draw distance of 170 m.
- One frame does: write new joint angles for every gnome (a sine of time and index), compose every part's world
  matrix from its parent's, test every gnome's bounding sphere against the camera frustum and the draw distance, and
  copy the visible gnomes' part matrices into one packed `Float32Array` per part (the instance buffer).
- The four implementations:
  1. `objects`: `THREE.Object3D` trees, `updateMatrixWorld()`, `THREE.Frustum.intersectsSphere`, `InstancedMesh.setMatrixAt`.
  2. `typed`: plain JavaScript on `Float32Array` structure-of-arrays, no objects, no allocation in the frame.
  3. `wasm`: the same algorithm in AssemblyScript, scalar.
  4. `wasm-simd`: AssemblyScript with `v128` for the matrix multiply and the sphere tests.
- For `N` in 100, 500, 2,000 and 10,000: 200 warm-up frames, then the median and the 95th percentile of 1,000 frames,
  in microseconds, and the count of visible gnomes (which must be equal across the four).
- The script also checks that the four packed buffers agree to 1e-4.

Also time one more thing in the same script, the cost of crossing into WebAssembly per call: one million calls of the
kernel's existing `naturalHeightAtWasm(x, z, 1, 1)` against one million calls of `heightAt(x, z)` from
`src/terrain.ts`, at the same random points.

```bash
node games/gnome-theft-auto/scripts/bench-engine.mjs | tee -a $OUT
```

## R6. A real phone (run by a person)

Open the deployed game on a mid-range Android phone and on an iPhone with `?profile=50,upload,keep&perf`, drive from
Turfton to Pardonlin for three minutes, then read the session at `/admin/profiler/`. Record: the device, FPS, frame,
CPU and GPU milliseconds from the overlay in each city, the quality tier the governor settled on, and the five worst
systems. Turn it off again with `?profile=off`. If the overlay says `GPU n/a`, write that down; Safari has no GPU
timer.

## R7. Load time

```bash
npm run bench:wasm -w games/gnome-theft-auto | tee -a $OUT
node tools/gta-perf.mjs http://localhost:5198/ --cpu 4 --query "&quality=medium" --legs '[["load only",[[0,-115],[0,-130]]]]' | tee -a $OUT
node tools/gta-perf.mjs http://localhost:5198/ --cpu 4 --query "&quality=medium&wasm=0" --legs '[["load only, wasm off",[[0,-115],[0,-130]]]]' | tee -a $OUT
```

The first line of each `gta-perf` run reports `load N s`. Run each twice and keep the second (the first warms Vite).

## Gates: how the planner reads the results

| Result | Reading | Decision |
|---|---|---|
| R0 p50 values differ by more than 15% | The machine was busy | Rerun later; decide nothing |
| R2: three.js share of busy time is 30% or more, and R3 `nomatrix` or `noshadow` cuts busy time per frame by 10% or more | The scene graph walk is the cost | Go ahead with stage 0 and stage 1 of the proposal |
| R2: the top three owners hold more than half the scene's nodes | A few builders make most of the nodes | Stage 1 flattens those owners first, in that order |
| R3 `nognomes` plus `novehicles` cut busy time per frame by less than 5% | Characters and vehicles are not the cost | Drop the instanced crowd (stage 2) from the plan |
| R3: no variant cuts busy time by 10%, and game `src` is over 40% of busy time | The simulation is the cost, not the render | The render world is the wrong target; plan data-oriented passes on the top files instead and rerun R2 |
| R4: `lowdpr` cuts frame time by 25% or more at `--cpu 1`, or R6 shows GPU ms above CPU ms | Fill rate is a real part of the frame on that device | Add a GPU track (resolution scale, shadow map size, overdraw) beside the engine work; it does not replace it |
| R5: `typed` is 3x or more faster than `objects` | Flat data is the win | Confirms the render world |
| R5: `wasm-simd` is under 1.5x faster than `typed` at N = 2,000 | WebAssembly adds little here | Build the render world in TypeScript only; keep AssemblyScript for the kernels that exist |
| R5: `wasm-simd` is 2x or more faster than `typed`, and `typed` costs over 0.5 ms a frame at the measured entity count | WebAssembly pays for itself | The render world's frame function goes in the kernel, with the TypeScript one kept as fallback and parity oracle |
| R5: per-call `naturalHeightAtWasm` is slower than `heightAt` | Crossing the boundary per query costs more than it saves | Confirms the rule: batch calls only, never per-entity queries |
| R7: load with WebAssembly is under 20% faster than `wasm=0` | The world-build kernel no longer covers the slow part | Profile the world build before adding to the kernel |

## Results template

```markdown
# Engine spike results, <date>

Machine: <CPU, cores, GPU, RAM>, <browser version>, commit <sha>

## R0
<output of both runs>
p50 a / b: <ms> / <ms>, difference <%>

## R1
<output>

## R2
<output of the three runs>

## R3
<output of the six runs at Turfton, then the six at Pardonlin>

| variant | busy ms per frame | p50 ms | three.js share |
|---|---|---|---|
| baseline (first) | | | |
| noshadow | | | |
| nomatrix | | | |
| nognomes | | | |
| novehicles | | | |
| baseline (last) | | | |

## R4
<output>

## R5
<output>

## R6
<filled in by a person, or "not run">

## R7
<output>

## Failed or skipped steps
<list, with the error text>
```
