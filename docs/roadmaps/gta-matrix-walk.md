# Gnome Theft Auto: radio note starts and the incremental matrix walk

Goal: "GTA performance is horrible". Two measured causes, in order of size, at Turfton on a mower (the radio plays),
`node tools/gta-cpuprofile.mjs` (phone viewport, medium tier):

1. **The radio (a regression from #433, fixed by the planner, no issue).** 56-78 % of the main thread was
   `detectCycles` in standardized-audio-context, the library under Tone.js: on every `connect` it walks every path
   from the new source to the speakers, and a synth connects a fresh oscillator on every note. The song insert effects
   (#433) multiplied the paths. The walk ends at a delay node, so `createIsolator` (`@lawn/music`, a 0 s delay) now
   sits behind every radio voice and behind the song mix (`radio/music/build.ts`).
2. **three's matrix walk.** `Scene.updateMatrixWorld` recomposes about 23,000 nodes a frame (29 % of the frame once the
   radio is fixed); a census over 120 frames found 2,593 nodes that ever move. Freezing matrices (engine spike stage 0)
   did not help because three still recurses every node; merging (stage 1) reached too few nodes. This plan keeps
   every object as it is and skips the walk instead: `engine/matrixWalk.ts` scans flat lists and runs three's own
   update only on subtrees that changed.

Results: see "Measured" at the end.

| Epic | Done when | Issues |
|---|---|---|
| 2. Write traps: still units are not scanned (follow-up PR) | the same checks, `tools/gta-matrix-walk.mjs` reports 0 | 1 worker issue (`engine/matrixWatch.ts` and its test); the planner wired sleeping units into matrixWalk.ts, the culler's show/hide report, `engine/sceneMatrices.ts` (the wiring, out of app.ts) and `?matrixwatch=0` |
| 1. Incremental matrix walk | `npm run build -w games/gnome-theft-auto`, `npm test -w games/gnome-theft-auto`, parity check in the browser, profile re-run | 1 worker issue (the module and its test); the planner wrote the stub, `culledNow` in cull.ts and the wiring in app.ts (`?matrixwalk=0` turns it off) |

## Epic 1

### 1A. engine/matrixWalk.ts

Full text: [gta-matrix-walk/1A-matrix-walk.md](gta-matrix-walk/1A-matrix-walk.md) (the contract, the scan algorithm and the eight tests).

## What changed after the worker's version

The worker's module was exact (the browser check below) but no faster: its scan was 26.6 % of the frame, as much as
three's walk. It read `o.position`, `o.children`, `o.matrixAutoUpdate` and the culler's flag on every node, and the
scene's objects have many shapes. The planner rewrote the scan to read no property of the scene objects: each list
keeps its nodes' position, quaternion, scale and children array, flags are taken when the list is built, and the
culler is asked only about roots it wrapped (`cullable`, `setCullableListener` in cull.ts). That brought the scan to
about 20 % of the frame. The rest is memory: about four objects are touched per node for 22,000 nodes, and that is
what three's walk pays too.

One place relied on three rebuilding every matrix each frame: speech bubbles (`npc/ambientGnomes.ts` `fitBubble`)
rewrite their sprite's `matrixWorld` in `onBeforeRender`. They now put it back in `onAfterRender`.
`tools/gta-matrix-walk.mjs` found it (830 of 13 million comparisons differed) and reports 0 after the fix.

## Measured

Same machine, same session, another worktree's dev server and browsers running on it, so times move by 20-50 %
between runs; shares and the profiler's sections are steadier. `node tools/gta-cpuprofile.mjs`, Turfton, medium tier.

Radio (unthrottled, before -> after the isolators, three's walk in both):

| | before | after |
|---|---|---|
| `detectCycles` share of the main thread | 56.5 %, 78.2 % (two runs) | 0.0 % |
| frame, avg / p95 | 47.9 / 264 ms, 232 / 910 ms | 28.7 / 41.8 ms |
| audio libraries, share | (inside the above) | 0.8 % |

Matrix walk (unthrottled, radio fixed, `?matrixwalk=0` against the default, two interleaved pairs):

| | three's walk | incremental |
|---|---|---|
| profiler `render/matrices`, ms per frame | 6.75, 8.38 | 4.70, 4.65 |
| share of the frame (`updateMatrixWorld` inclusive, against `scan` + `update` + what three still updates) | 32.7 %, 29.5 % | 23.8 %, 24.0 % |
| frame avg | 16.2, 24.6 ms | 16.5, 17.1 ms |
| subtrees recomputed per frame | about 23,000 nodes | 67 subtree roots, of 22,000 nodes scanned |

So the incremental walk takes about a third off the matrix step (2 to 3.7 ms a frame here) and no more.

4x CPU throttle (a mid phone): not measured before and after. With the old radio code the throttled page stopped
answering the profile tool (a protocol timeout) on this machine, and `gta-perf --cpu 4` hit its 90 s
load limit on the dev server for both versions. One throttled run of the new code alone: `render/matrices` 19.7 ms of a
101.6 ms CPU frame, audio libraries 3.8 %, on a loaded machine.

Parity: `node tools/gta-matrix-walk.mjs <url> --speed 120` over the gta-perf route: 3,256 frames, 651 full checks,
14.4 million node comparisons, 0 differ (and 0 with `&matrixwalk=0`, which checks the checker).

## Found, not done

- **Scanning still units less often** was the idea here; epic 2 below does better (no scan at all, and exact).
- **`pardonlin-town` is one unit of 2,765 nodes with 440 that move** (flags), 1.6 km from Turfton, and is walked every
  frame. Its root is too wide for the culler; splitting it per block would let most of it be skipped.
- **Other `@lawn/music` songs** (other games' themes) connect their voices straight into shared effects. Their mixes
  are much smaller than the radio's, so the cost is lower, but `createIsolator` applies there as well.

## Epic 2: write traps (exact, and nothing is scanned while it holds still)

Epic 1 was exact but still touched every node every frame to learn that nothing moved. Scanning less often would
have made a still object start moving late. Instead the change is reported when it is made:

- After 90 clean scans a unit's `position`, `quaternion` and `scale` objects get instance accessors for their fields
  (`engine/matrixWatch.ts`: shared getter and setter functions, the values in symbol fields). A write that changes a
  value raises the unit's flag. Euler writes arrive through the quaternion's `_x`..`_w`, so `rotation.y = ...`,
  `lookAt`, `rotateY` and the rest are all caught. Writing the value already held raises nothing.
- `add`, `remove` and `attach` are wrapped once on `Object3D.prototype` and raise the flag of the unit the parent is in.
- A unit whose flag is down is not scanned. The update reads one flag per unit, plus `matrixWorldNeedsUpdate` of the
  few nodes with `matrixAutoUpdate` off (terrain chunks, merged batches), which have no trap.
- The culler reports every root it starts or stops hiding (`setCullListeners` in cull.ts -> `wake`), and an update made
  while no cull pass is on scans every unit that has a skipped part, so hidden parts catch up exactly as before.
- Traps are given to at most 1,500 nodes per update, so nothing stalls two seconds after load. `?matrixwatch=0`
  turns the traps off (epic 1's behaviour).

Issue: [gta-matrix-walk/2A-matrix-watch.md](gta-matrix-walk/2A-matrix-watch.md). The worker also wrapped `attach`
(three 0.187's `attach` does not go through `add`).

Measured (Turfton, unthrottled, two interleaved pairs, same loaded machine as above):

| | `?matrixwatch=0` (epic 1) | traps on |
|---|---|---|
| nodes scanned per frame (perf route) | about 22,000 | 2,751 |
| profiler `render/matrices`, ms per frame | 5.76, 5.03 | 2.22, 1.94 |
| `scan`, share of the frame | 20.0 %, 20.1 % | 3.1 %, 3.0 % |
| the traps themselves (`set` + `get` in matrixWatch.ts) | 0 | 1.6 %, 0.8 % |
| main thread busy per frame | 20.1, 17.9 ms | 17.0, 17.1 ms |

Against three's own walk (6.75 to 8.38 ms for this step in epic 1's runs) the matrix step is now about 2 ms.
Parity: 2,926 frames, 585 full checks, 12.9 million node comparisons, 0 differ.

What the traps cost: reads and writes of a watched vector go through an accessor (the 1 to 1.6 % above, mostly idle
gnomes and parked vehicles that were still long enough to be watched and then moved). Objects that never hold still
for 90 frames are never watched.
