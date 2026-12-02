# HB1 result: hotfixes (L120, L121, L122, L123, L125)

Branch `fix/HB1` (from `gta-batch-3b`). Done by the lead alone (no workers): each fix was a few files.

## L121 Ferris wheel crash (root cause found, reproduced, fixed)

- **Reproduced** in headless Edge: `?offline&at=-260,1104`, press E at the Spokewheel. The page logged
  `TypeError: Failed to execute 'setTargetAtTime' on 'AudioParam': The provided float value is non-finite` from
  `sound/engineVoice.ts glide` and the game froze (the throw ended `frame()` before its `requestAnimationFrame`).
- **Cause:** the `spoke-gondola` has `maxSpeed: 0`; app.ts fed `|speed| / maxSpeed` = 0 / 0 = NaN to `setEngine`.
- **Fix:** `speedFraction()` in `sound/engineModel.ts` (0 for no top speed), `setEngine` ignores a non-finite speed,
  `engineVoice` skips non-finite params. Also `frame()` now catches a throw, reports it (crash panel) and keeps the
  loop running, so one bad frame can no longer freeze the game.
- **Verified:** a full ride (boarding, "From up here you can see the whole Saltwater", the Full Circle achievement,
  set down) in headless Edge with no page error; boarding in WebKit at iPhone size with no error.
  Test: `src/sound/speedFraction.test.ts`.

## L120 iPhone Safari crash

Playwright WebKit 18.2 (Windows build) at an iPhone 13 viewport with touch loads and plays with no page error, so
no WebKit-only API breaks the game on a current engine. What differs on a real iPhone is memory, and older iOS:

- **Memory (main cause found):** measured in Edge with iPhone emulation: **1.8 GB JS heap** after load, 1.54 GB of it
  geometry vertex arrays, mostly static prefab batches (`pardonlin-town` 527 MB, `vineyard-rows` 260 MB). The
  batcher (`packages/prefabs/src/batch.ts buildStaticPrefabs`) stored every triangle corner as 36 bytes of float32
  (templates are non-indexed). iOS Safari kills a tab long before that ("A problem repeatedly occurred"), and the
  GPU copy counts against the same memory on iPhone. **Fix:** static batches are now indexed (template vertices
  welded once and cached) with compact attributes (float32 position, int8 normalized normal, uint16 normalized
  colour): same triangles, same look. **After: 929 MB heap, 632 MB geometry** (half). Test in
  `packages/prefabs/src/render.test.ts` (indexed, compact, same triangles); GTA `layout.golden.json` updated (only
  `verts` counts changed, 72 entries; placements identical). Other users of the batcher: dayg, gnome-blackjack,
  paragnormal tests pass; gnome-bowling has 1 failing test (`models/gnome.test.ts`, shoes) that fails the same
  without this change.
- **Wasm SIMD:** the kernel needs Wasm SIMD (Safari 16.4+), and iOS Lockdown Mode has no WebAssembly. A failed
  compile rejected `main.ts`'s startup await and the page stayed on the loader. `initGtaWasm` now feature-detects
  SIMD (`wasmSimdSupported`, `WebAssembly.validate` of a tiny SIMD module) and falls back to the JS path on any
  failure. Test: `src/wasm/simdProbe.test.ts`.
- **Readable crashes:** `src/crashReport.ts` (installed first in `main.ts`) shows any uncaught error or rejection
  in a small panel (Reload / Hide, 44 px buttons) instead of a dead page, and keeps a load breadcrumb in
  localStorage: if a load never reached the first frame (the tab was killed), the next visit says at which stage.
  An inline script in `index.html` reports a module that fails to load/parse on the loading screen.
- **Not verified:** no real iPhone. Whether 929 MB is under a given iPhone's limit is unknown; the remaining big
  items are the terrain chunks (~200 MB, float32 normals and one uv array per ground kind) and the Pardonlin town
  cells (145 MB). Next step if iPhones still crash: compact terrain normals/uvs, and build far cells lazily.

## L125 Can't get out of a crashed plane ("too close to ground")

- **Cause:** `getOut()` in app.ts tested `v.y > 1.5` (world height) for "Too low to jump. Land first." On the 3600 m
  world most ground is above y 1.5, so a landed or crashed plane on a hill could never be left.
- **Fix:** `src/craft/exitGuard.ts`: height over the floor under the flyer (`floorUnder`: ground, deck, roof or water),
  and a stopped or wrecked flyer always lets the gnome out (the exit sequence sets them on the ground). Same guard
  for getting off another player's flyer. Also the landmine trigger used `v.y > 1.5`; it now uses `aboveGround`.
  Test: `src/craft/exitGuard.test.ts`.

## L122 Loading postcards not clickable

- **Cause:** the handlers were fine, but app.ts built the whole world synchronously (~20 s in headless Edge), so
  no tap was handled until the loader was gone.
- **Fix:** `buildWorld` is now a generator (`buildWorldSteps`) with a step per section; the sync `buildWorld` is
  unchanged for tests and tools, and app.ts uses `buildWorldAsync` with `loadingBreath()` (loader.ts: wait for a
  painted frame when 50 ms of work passed). app.ts also breathes between its big phases, shows the "Planting the
  gnomes" stage, and warms shaders with `renderer.compileAsync`.
- **Verified:** headless Edge at 390x844 with touch, tapping "next" while the world builds: 18 of 19 taps flipped a
  card (before: none until load ended). Slowest single step is still several seconds in software GL
  (`buildPardonlinTown` ~3.9 s, then the coast ~1.6 s), so a tap there waits.

## L123 Distant view shakes walking down a slope

- **Cause:** the chase camera followed the raw target height, which kinks at every terrain facet, and on a downhill
  the camera sat inside the rising ground behind, so it was clamped to the ground and pulled in frame by frame.
- **Fix (`camera.ts`):** an eased vertical follow (`FOLLOW_Y`: rate 7/s, at most 0.45 m behind, cut on a 4 m jump)
  and the wanted camera spot is lifted over the ground behind before smoothing.
- **Verified:** `src/camera.slope.test.ts` walks down the three steepest map spots it finds: view pitch wobble
  (sign flips of the pitch rate) 5/7/3 before, 0 after; jerk roughly a third. Not looked at by eye in a browser.

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: 553 files, 5709 passed, 5 skipped, exit 0 (after updating the golden
  layout's `verts` counts).
- `npm test -w packages/prefabs`: 4315 passed.
- `bash tools/smoke.sh http://localhost:5601/?offline gta-gnomlet`: SMOKE OK.
- WebKit (Playwright 18.2) at iPhone 13 size: loads, plays, boards the Spokewheel, no page errors.
- Spokewheel full ride in headless Edge: no error, achievement and set-down work.
