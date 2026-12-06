# Gnome Theft Auto engine spike: should the game become a WebAssembly-native engine?

An architectural spike: a review of the code, a feasibility call, the direction proposed, the directions rejected, and
an outline of the proof of concept. No game code changes with this document.

- [research-plan.md](research-plan.md): the measurements that confirm or overturn this, written for a worker to run.
- [solution-space.md](solution-space.md): **the results of that plan (2026-12-05), the gates read, and every direction
  placed against the measured frame, including a full WebAssembly rebuild.** Where it disagrees with this document,
  it is the newer one.
- [addendum-shared-engine.md](addendum-shared-engine.md): how the result generalises to the other gnome games.

## Recommendation

**Do not rebuild Gnome Theft Auto as a WebAssembly-native engine. Build a small data-oriented engine layer in
TypeScript on top of three.js, starting with a compiler that flattens the static world, and keep WebAssembly for
numeric kernels behind it.**

The hunch that the game "is not a real engine" is right. The hunch that WebAssembly is the fix is mostly wrong, for a
reason the code makes plain:

- The frame is dominated by three.js walking a scene graph, and that graph is now about **35,000 objects**. It was
  5,700 at the last performance pass. About 95% of them never move.
- WebAssembly cannot speed up a walk over JavaScript objects. It can only help once the data is out of those objects
  and in flat arrays, and once it is in flat arrays, plain JavaScript gets most of the gain.
- The game already has a WebAssembly kernel. It made world generation two to five times faster and did nothing
  measurable for frame time, because frame time was never in the code it replaced.

So the work that pays is the engine part (flat data, a compiled static world, a split between simulation and view),
and the language of its inner loops is a detail to settle by benchmark (step R5 of the research plan).

The first step is the research plan. It costs a worker run and no code, and each of its results maps to a decision.

**After the measurements** ([solution-space.md](solution-space.md)): rendering is about 70% of the frame and three.js's
matrix walk alone is 28%, so stage 0 and stage 1 go ahead. WebAssembly measured about 2x typed-array JavaScript, on
work that is tens of microseconds at this game's sizes. A WebAssembly rebuild has the highest ceiling of any option and
is kept open: its first steps are the same as stages 0 and 1, and the decision is better made after them.

## What the code is today

Measured from the repository at `998705ab`:

| Fact | Number |
|---|---|
| Game source, not counting tests | 1,105 files, about 200,000 lines of TypeScript |
| Test files | 466 (Vitest in Node, including golden files that pin the world's exact layout) |
| Files that import `three` | 257 |
| Files that build meshes or groups directly | 161 |
| Call sites of `heightAt(` | 970 |
| Frame loop | One function in `src/app.ts` (lines 1975 to 2877), about 30 named sections run in a fixed order, one variable time step capped at 50 ms, one thread |
| Entities | Plain objects that hold their own three.js object (`Vehicle.object`, `npc.model.object`), so simulation state and view are the same thing |
| Physics | Own code (`@lawn/vehicle`, 1,644 lines), no physics library |
| Multiplayer | Each browser simulates its own gnome and vehicle; the server only relays. Nothing needs to be deterministic |
| WebAssembly already in use | `assembly/kernel.ts`, 1,428 lines of AssemblyScript, 53 exports, about 26 KB: distance fields, height grid, paint grid, chunk mesher, distance culler, each with a TypeScript fallback (`?wasm=0`) |
| Hosting | Static files on GitHub Pages and nginx; no way to send custom response headers on Pages |

Three other things in the repository bear on the decision:

- 31 of the 44 games use three.js, and 38 use `@lawn/gnome`. Whatever GTA becomes has to keep drawing the shared gnome
  and the shared prefabs.
- The team's working method (code only, Haiku workers on small issues, every change checked by `tsc` and Vitest in
  Node) is built around TypeScript.
- Three games already carry their own AssemblyScript kernel and build script (GTA, Gnomes of Gnomomia, Dead Grid).

## Where the frame goes

### Last clean measurement (performance pass 2, before the kernel and before batch 3)

From `docs/roadmaps/gta-performance-pass-2.md`, 4x CPU throttle, phone viewport, Turfton:

| What | Share of the frame |
|---|---|
| `renderer.render` | 53% |
| of which: world matrices 17%, main pass walk 10%, shadow pass 11%, draws 15% | |
| Traffic | 9.4% |
| Radio synthesis | about 9% |
| Pedestrians | 3.7% |
| World life | 3 to 4% |
| HUD | 1.9% |
| Garbage collector | 0.3% |

Draw calls (60 to 250) and triangles (0.3 to 0.7 million) were already low. The cost was three.js walking 5,700
objects three times a frame, in JavaScript.

### What the kernel changed

From `docs/roadmaps/gta-wasm-perf.md`: world build 2 to 4.7 times faster, cold boot on an emulated phone 12.98 s to 9.68 s. The one
per-frame piece, the culler, went from 4.4 ms to 4.2 ms per hundred frames: it now checks every entry each frame
instead of a quarter, at about the same cost. Useful, and about 0.04 ms a frame, so not a frame-rate change.

The world has since grown to four times the area. `npm run bench:wasm` on the busy machine gave 2,614 ms for the
distance fields and height grid (268 ms when the kernel shipped) and 880 ms for the paint grid (34 ms). Machine load
and the larger grid both contribute, and I did not separate them or check how much of that build still runs in
JavaScript. Step R7 measures it cleanly.

### Today (indicative: one busy machine, two runs)

Taken with `tools/gta-cpuprofile.mjs` while writing this. The machine was under load, so the milliseconds are not
usable and are left out. The scene census does not depend on load. The shares are rough.

Scene census at Turfton:

| | Pass 2 | Now |
|---|---|---|
| Scene nodes | 5,700 | **35,157** |
| Nodes recomputing their matrix every frame | 4,600 | **31,110** |
| Meshes | 3,400 | 20,526 |
| `InstancedMesh` objects | not recorded | 2,544, holding 94,188 instances |
| Geometries in use | 2,500 | 12,551 |
| Materials in use | not recorded | 3,034 |
| Draw calls | 200 to 250 | about 430 |
| Triangles | 0.5 to 0.7 million | 0.9 to 1.2 million |

Who owns the nodes:

| Owner | Nodes | Share |
|---|---|---|
| 813 unnamed groups added straight to the scene | 10,704 | 30% |
| `flora` | 2,973 | 8% |
| `pardonlin-town` (one root, 1.6 km from where the camera was) | 2,648 | 8% |
| 913 sprites and 611 meshes added straight to the scene | 1,524 | 4% |
| All 44 vehicles, riders included | 1,241 | 3.5% |
| All 42 NPC gnomes | 622 | 1.8% |

Shares of busy main-thread time:

| | Run A: 4x throttle, tier chosen by the governor | Run B: no throttle, medium tier, matrix walk switched off |
|---|---|---|
| three.js | 36% | 47% |
| Game source | 15% | 30% |
| Native code outside JavaScript (GL driver, compositor) | 40% | 18% |
| Audio libraries | 3.3% | 1.0% |
| Garbage collector | 0.2% | 0.4% |
| `updateMatrixWorld`, inclusive | 12.9% | switched off |
| `projectObject`, inclusive | 6.3% | 15.6% |
| Draw submission (`renderBufferDirect`), inclusive | not recorded | 15.7% |
| `setProgram`, inclusive | 5.4% | 10.3% |

What I take from this, with the confidence it deserves:

- **Solid:** the scene grew six times since the last pass, and characters and vehicles are about 5% of it. The static
  world is the scene graph.
- **Solid:** much of the static world is not going through the batching path that exists (`buildStaticCells`). 813
  loose groups, 12,551 geometries and 3,034 materials for about 430 draw calls say that content is built one object at
  a time.
- **Likely:** three.js is still the largest single consumer of JavaScript time, ahead of all game code together.
- **Unknown:** how much of the 40% native share in run A is GPU work, and so whether a phone is limited by fill rate.
  Steps R4 and R6 of the research plan answer that.
- **Unknown:** the shadow pass's current share. Step R3 measures it directly.

## Diagnosis

"Not a real engine" is accurate in three specific ways.

1. **The world is a retained object graph, not data.** Every flower bed is a tree of `Object3D`s that three.js visits
   to recompute a matrix that never changes, to test against the frustum, and to test again for the shadow map. An
   engine compiles static content once into a few large buffers and a flat list of bounds. The game does this for
   prefabs placed through `buildStaticCells` and for terrain, and not for the rest.
2. **Simulation and view are the same objects.** A vehicle is a record that owns its mesh; an NPC is a record that
   owns its model; 257 files import three.js. Nothing can be batched, moved to another thread or put in linear memory
   without touching the module that owns it. There is no place to stand to optimise from.
3. **There is no frame architecture.** One 900-line function runs 30 systems in a hand-kept order on a variable time
   step, and each system decides for itself how often to run and how far away to care. Costs scale with what content
   was last added, not with a budget.

And "make it WebAssembly-native" does not follow from that, for three reasons.

1. **The boundary rule.** WebAssembly wins when one call does ten thousand to a million operations on flat memory. It
   loses when it is called per entity, or has to reach back into JavaScript objects. `docs/roadmaps/gnomomia-wasm-perf.md`
   states this and the GTA kernel was built on it. The largest cost today is inside three.js, which is JavaScript
   operating on JavaScript objects.
2. **The game's own code is spread thin.** No game file was above 3.4% of busy time in either run. The largest were
   `quests/quests.ts`, `cull.ts`, `app.ts`, `water.ts`, `vehicles.ts` and `collide.ts`. That is branchy gameplay glue
   that calls the HUD, audio and quests. There is no dense inner loop to hand to a kernel.
3. **Flat data is the gain; the language is second.** Once transforms and bounds are in typed arrays, the remaining
   arithmetic is small. Step R5 measures how much WebAssembly adds on top of typed-array JavaScript for exactly this
   workload. My expectation is under two times at the entity counts this game has, on work that will already be a
   fraction of a millisecond. That is an expectation, not a measurement.

## Technical direction

A layer inside the game, `games/gnome-theft-auto/src/engine/`, that three.js draws for. It is built in stages, each
one shippable and each one gated on a measurement.

```text
  game systems (quests, traffic, npcs, jobs, HUD, audio)          unchanged, TypeScript
        |  build-time: Object3D subtrees        |  run-time: handles
        v                                       v
  +--------------------------+     +-----------------------------+
  | static scene compiler    |     | render world (stage 2)      |
  | load time, once          |     | flat transforms per entity  |
  +--------------------------+     +-----------------------------+
        |  cells: merged batches, bounds        |
        v                                       v
  +-----------------------------------------------------------+
  | frame kernel: one call per frame over flat arrays         |
  | visibility per cell and per instance, shadow casters,     |
  | detail level, packed instance buffers                     |
  | TypeScript reference, AssemblyScript where R5 earns it    |
  +-----------------------------------------------------------+
        |  a few hundred draw objects, frozen matrices
        v
  three.js: materials, shaders, shadow map, WebGL
```

three.js stays as the GPU back end. Materials, shaders, the ground blend, water, shadows, `@lawn/depth` layers,
`@lawn/prefabs` and `@lawn/gnome` all keep working, because the layer feeds three.js fewer and larger objects rather
than replacing it.

### Stage 0: freeze what never moves

Static content sets `matrixAutoUpdate = false` after it is placed, once, where `registerScenery` in `app.ts` already
sorts the world into classes. Pass 2 tried this on 1,700 nodes and saved 0.1 ms; there are now 31,110. The `nomatrix`
run in step R3 gives the ceiling before any code is written. This is not an engine. It is the cheap part of the same
idea and it comes first.

### Stage 1: the static scene compiler (the proof of concept)

One function that takes a built subtree and returns its compiled form:

```ts
/** A static subtree compiled to a few draw objects per world cell. */
export interface CompiledStatic {
  /** Add this to the scene instead of the source subtree. Its children never move. */
  readonly object: THREE.Object3D;
  /** One entry per cell and material: bounds for the frame kernel, and the draw object it shows or hides. */
  readonly batches: readonly { cell: number; cullClass: CullClass; castShadow: boolean }[];
  /** Objects the compiler left alone, still in the scene graph, with the reason. */
  readonly kept: readonly { object: THREE.Object3D; why: 'dynamic' | 'skinned' | 'transparent-sorted' | 'tagged' }[];
  /** Before and after, for the build log and the tests. */
  readonly stats: { nodesIn: number; nodesOut: number; geometriesIn: number; materialsIn: number; materialsOut: number };
}

export function compileStatic(root: THREE.Object3D, opts: {
  /** Cell edge in metres. Default 128, the terrain chunk size. */
  cell?: number;
  /** Keep this object as it is (a door, a lamp that switches, a destructible, a quest stage set). */
  keep?: (o: THREE.Object3D) => boolean;
  name: string;
}): CompiledStatic;
```

What it does:

1. Walks the subtree once with final world matrices.
2. Gives every material a key from its parameters, so the 3,034 materials collapse to the few dozen that differ.
3. Buckets meshes by cell and material key. Geometry used once is baked into a merged buffer for its bucket (the
   packer from `@lawn/prefabs` `batch.ts` does this already). Geometry used many times becomes one `InstancedMesh` per
   bucket.
4. Splits each bucket by cull class (`tiny` to `landmark`, the table in `cull.ts`) so small things still stop drawing
   and casting at their own distances.
5. Registers the buckets with the existing culler as flat entries. The kernel already tests flat entries.
6. Leaves alone anything the `keep` test, a `userData.dynamic` tag, a skinned mesh or a sorted transparent material
   marks as not static, and reports it.

It runs at load, inside the world build. Its inputs are the owners in the census, largest first: the loose groups,
`flora`, `pardonlin-town`, the regional scenery roots.

The hard part is not the merge. It is knowing what is truly static. The game hides and shows quest stage sets, mows
plants, breaks destructibles, switches lamps at night, registers solid props for collision from the same objects
(`notePropSolids`), and drops small parts at distance by camera layer. Each of those is a reason an object must be
kept out of a merged buffer or given its own bucket. The proof of concept exists to find out how many there are.

### Stage 2: a render world for things that move (only if step R3 says so)

Handles instead of objects for the high-count moving classes: traffic, pedestrians, critters, birds. Each class is a
rig of parts with shared geometry; the game writes a root pose and joint angles into flat arrays; one kernel call
composes part matrices, culls, and packs instance buffers; three.js draws one `InstancedMesh` per part. Near the
camera (a handful of gnomes) the full `@lawn/gnome` model stays, with every animation and held item. The crowd form is
a far level of detail, so the animator does not have to be ported.

Characters and vehicles are 5% of the nodes today, so this is not where the frame is. It is in the plan because it is
the piece that scales with a busier town, and because it is the first real seam between simulation and view. If
`nognomes` and `novehicles` in step R3 recover less than 5% of busy time, it waits.

### Stage 3: a frame architecture (later, and only after the seam exists)

A fixed simulation step with interpolation for the view, system budgets and update rates set in one table instead of
in each module, and, once simulation state no longer holds three.js objects, the option of running the simulation in a
worker. None of this is proposed now. It is listed so the earlier stages are built in a way that does not block it.

### Where WebAssembly goes

- It stays where it is: world generation and the culler.
- New kernel code is written in TypeScript on typed arrays first. That version is the fallback for `?wasm=0` and for
  Safari trouble, and it is the oracle the AssemblyScript version is tested against. This is the pattern the kernel
  already follows.
- A piece moves into AssemblyScript when step R5's rule is met: at least twice as fast as the typed-array version, on
  work that costs more than half a millisecond a frame.
- AssemblyScript stays the kernel language. It needs no toolchain beyond npm, workers can write it, and three games
  already use it.

## Rejected directions

| Direction | Why not | What would change the answer |
|---|---|---|
| **Port to a WebAssembly-native engine** (Bevy, Godot's web export, Unity WebGL) | A rewrite of 200,000 lines and of the shared prefab and gnome packages that 30 other games draw with. Engine runtimes are tens of megabytes before content, against a 26 KB kernel today, which matters on the phones this game targets. The code-only, small-issue, Vitest-in-Node workflow does not carry over. And the win would come from the engine's batching, which is available without the port | A decision to make GTA a standalone product, separate from the arcade and its shared packages |
| **Own renderer in WebAssembly** (Rust and wgpu, or WebGL from the kernel), replacing three.js | Every WebGL call from WebAssembly crosses into JavaScript anyway. It would mean rewriting the materials, shadows, ground blend, water and depth layers for no gain the scene compiler does not give. Draw calls are about 430; submission is not the wall | Draw counts in the tens of thousands after flattening, which is not this game |
| **Whole simulation in a WebAssembly ECS**, three.js as a thin view | The simulation is the smaller share of the frame and is spread across 30 systems with no file above a few percent. It calls the HUD, audio, quests and network constantly, so the boundary is crossed per entity, which is the losing case. It discards 466 test files' worth of pinned behaviour | Step R3 showing game code above 40% of busy time with the cost in two or three dense loops. Then those loops, not the whole simulation |
| **Rust for the kernels** | A better optimiser and a real ecosystem, but a second toolchain on Windows and in CI, larger binaries, and code the Haiku workers write less reliably. Nothing measured so far is limited by AssemblyScript's code quality | Step R5 showing AssemblyScript SIMD under 1.5 times typed-array JavaScript where a hand-checked Rust build shows three times or more |
| **Simulation in a worker now** | Simulation state holds three.js objects in 257 files; there is no seam to cut along. Shared memory between threads needs cross-origin isolation headers that GitHub Pages cannot send, and isolation may break the sign-in flow. Not checked further | Stage 2 done, so that state is flat, and a host that sends the headers |
| **Switch three.js to its WebGPU renderer** | The cost is the scene graph walk, which is the same in both renderers. WebGPU is not on every phone the game targets, so both paths would have to be kept | A flattened scene where draw submission is the remaining cost, on devices that have WebGPU |
| **More kernels for individual hot spots** (the approach of #384) | It worked for load time and has little left to take. There is no dense per-frame loop outside three.js | A new system with a dense loop: wide-area traffic in the hundreds, crowds in the thousands |
| **Keep doing performance passes only** | Pass 2 took about a quarter off the render cost, and the next content batch grew the scene six times. Without a rule that static content goes through a compiler, every batch undoes the last pass | Nothing. This is the fallback if the proof of concept fails, and stage 0 is its first item |

## Feasibility

| Part | Feasible? | Confidence | Why |
|---|---|---|---|
| Stage 0, frozen matrices | Yes | High | A flag per object at a point where the game already classifies static content. Risk: something marked static that a system moves later; the symptom is an object that stays put, which the shot tools catch |
| Stage 1, static compiler, for content built by region scenery modules | Yes | Medium to high | The merge and the cell culling both exist for prefabs. This widens the input from prefab placements to arbitrary subtrees |
| Stage 1 for the 813 loose groups | Probably | Medium | Unknown mix of static dressing and things systems hold references to. The proof of concept measures the kept fraction |
| Stage 2, crowd render world | Yes, at a cost | Medium | Gnome colours are baked into each gnome's geometry today, so instancing needs colours moved to per-instance data and a shader patch in `@lawn/gnome`, as an added path beside `createGnomeModel`, not a change to it |
| Stage 3, fixed step and worker | Not yet | Low | Depends on a seam that does not exist |
| A WebAssembly-native rewrite | Technically yes | High that it is the wrong trade | See the first three rejected rows |

## Proof of concept outline

**Question it answers:** does compiling the static world cut three.js's share of the frame by enough to matter, and
how much of the world is static enough to compile?

**Scope.** One region's static content end to end, behind a URL flag, with the old path intact. Turfton is the
slowest leg in the pass 2 tables, so it is the region.

| Step | Work | Owner |
|---|---|---|
| P0 | Run the research plan. Read the gates | Worker, then planner |
| P1 | Stage 0 behind `?freeze=1`: freeze matrices for everything `registerScenery` classes as static. Rerun R2 and R3 | Planner (one file) |
| P2 | `src/engine/compileStatic.ts` and its test: the contract above, on synthetic subtrees. Checks: the triangle count in equals the triangle count out, bounds contain the source, kept objects are untouched, material keys merge equal materials and no others | Worker |
| P3 | `src/engine/materialKey.ts` and its test | Worker |
| P4 | Wire Turfton's static owners through the compiler behind `?engine=1`, with the `keep` test listing what the game toggles, mows, breaks or collides with | Planner |
| P5 | Measure: R2 and R3 with and without the flag, `npm run zfight`, `tools/gta-shots.mjs` before and after for a visual comparison, the full test suite | Worker |
| P6 | Write up the kept list and the numbers. Go or stop | Planner |

P2 and P3 are independent and run in parallel. Nothing in P1 to P5 changes behaviour with the flags off.

**It succeeds if, at Turfton, 4x throttle, medium tier:**

- scene nodes in the compiled owners drop by 80% or more,
- busy main-thread time per frame drops by 15% or more against the same-session baseline,
- the before and after screenshots show no missing or misplaced objects, and `zfight` is clean,
- the test suite passes with the flag on and off,
- the kept list is under a fifth of the input nodes.

**It stops if:**

- the busy-time gain is under 5% (the walk was not the cost; go back to the profile),
- more than half the nodes have to be kept (the world is not static enough as built; the fix is in how content is
  authored, not in a compiler),
- merged buffers push GPU memory or load time past what the `min` tier phones hold. Record geometry bytes before and
  after.

**Not in the proof of concept:** the crowd render world, any new WebAssembly, the frame loop, other regions, other
games.

## Risks

| Risk | Effect | Guard |
|---|---|---|
| Something compiled as static is later moved, hidden or removed by a system | It stays visible or stays put | The `keep` test, the kept list in the build log, screenshot comparison, and the flag |
| Merging defeats fine-grained culling | More triangles drawn than before | Buckets per cell and per cull class; triangle counts in R2 before and after |
| Merged geometry uses more memory than shared geometry | Phones run out, or load slows | Instance repeated geometry and merge only what is used once; measure bytes |
| The load-time compile adds to an already long world build | Slower start | It replaces per-object setup rather than adding to it; R7 before and after. The packer already exists (`@lawn/prefabs` `batch.ts`) |
| Collision and picking read the same objects the compiler consumes | Props lose their solidity | Register solids before compiling, as `buildStaticCells` does |
| The measurements in this document are from a busy machine | The direction is aimed at the wrong cost | The research plan, and its gates, before any code |
| A content batch lands during the work and adds another ten thousand loose nodes | The gain is undone | After stage 1, a test that fails when scene nodes outside compiled roots pass a budget |

## Final recommendation

1. **Run the research plan** on a quiet machine and read it against its gates. Cost: one worker run. This comes before
   any code.
2. **Do stage 0 and the stage 1 proof of concept** if the gates say the scene walk is the cost, which the evidence so
   far points to. This is an engine in the sense that matters: static content is compiled, not walked.
3. **Hold stage 2** until step R3 says characters and vehicles cost something, and build new kernel code in TypeScript
   first, moving it to AssemblyScript only where step R5 earns it.
4. **Do not start a WebAssembly-native rewrite or a port to another engine.** The cost is a rewrite of the game and
   of the packages the rest of the arcade shares, and the gain is batching that is available without it.
5. **Add a node budget test** once stage 1 lands, so the next content batch cannot quietly undo it.

If the proof of concept stops at its 5% line, the fallback is the "found, not fixed" list in
`docs/roadmaps/gta-performance-pass-2.md` plus stage 0, and the question of a new engine is closed with a measured
answer rather than a hunch.
