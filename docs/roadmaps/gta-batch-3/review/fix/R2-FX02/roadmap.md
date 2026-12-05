# R2-FX02 roadmap: soft points, sea, foam, wake, ford, weather sky, far skyline

Brief: [../R2-FX02-points-water-weather-skyline.md](../R2-FX02-points-water-weather-skyline.md).

## Shape

| Epic | What | Issues | Done when |
|---|---|---|---|
| 0 (lead, foundation) | `softPointsMaterial` in `weather/render.ts`, spores and sprinklers on it, the no-untextured-points test; weather starts in its scheduled state (no fade from clear, no toast at load), rain and cloud grey the sky harder; first-state test | — (lead) | weather tests, tsc |
| 1 | Sea crests + shore foam + Saltcut seam; soft wake; Gill Ford; night window glow | 4 in parallel | tsc + each issue's tests; lead's build, game tests, shots |
| 2 (lead) | Far skyline towers (cull.ts / fog), visual iteration on every re-check spot | — (lead) | re-shoots in `review/shots/R2-FX02/` |

File ownership in epic 1: A `waveShader.ts`, `waterMesh.ts` (+ `WATER.bodies['water/saltwater']` in `config.ts`); B `wake.ts`;
C `capwood/run.ts`; D `pardonlin/nightGlow.ts`. No file is under two issues. Workers run no dev server and no browser
(the machine has little memory; the lead does every visual check). Sea and ford need taste: Sonnet. Wake and glow: Haiku.

## Issues

~~~~text
Epic: R2-FX02 / 1 — A. The sea: broken blue-white crests, a shore foam that varies in metres, the Saltcut mouth
Depends on: none (model: sonnet)

## Environment
Repo root: the current working directory (a git worktree of lawn-gnome-panic). Game: games/gnome-theft-auto (Vite +
TypeScript + three.js). Git Bash; if node is missing: export PATH="/c/Program Files/nodejs:$PATH". Other workers are
editing wake.ts, capwood/run.ts and pardonlin/nightGlow.ts at the same time: do not touch them. Do NOT start a dev server
or a browser (low memory; the lead looks at the result). Keep LF line endings. Do not commit.
Repo rules: anything flat goes through flatLayer(material, LAYER.<x>) from '@lawn/depth' (already done in these files;
keep it). Edit only the files listed under Change.

## Goal
Out on the Saltwater (the sea along the south edge) the surface shows big flat beige/sand-coloured blotches 10-40 m
across that read as sandbars (seen from a water-ski behind a boat; from the beach it is fine). The shore foam is an
even pale grey band of nearly constant width round every loch and the sea. The Saltcut channel's green ribbon meets the
blue sea in a hard rectangular seam. After this issue: crests are thin, broken, blue-white flecks only on the highest
wave tops; the shore foam is a broken ragged band whose width varies by metres and is whitest at the waterline; and the
Saltcut fades into the sea.

## Read first
- games/gnome-theft-auto/src/waveShader.ts: applyWaveShader(mat, u, crest?) patches MeshStandardMaterial. The fragment
  part does `hn = clamp(vWaveH / uWaveAmp, -1, 1)`, darkens/brightens by height, then for a body with a crest colour
  (the Saltwater: crest 0xf6fafc) `crest = smoothstep(0.55, 0.92, hn) * smoothstep(0.08, 0.3, uWaveAmp)` and mixes
  85 % toward uCrest. With a 22 m swell this whitens whole swell tops 10-40 m wide; lit by the warm sun and seen at a
  low angle they read beige. That is the bug (G3#10 / G3 N4).
- games/gnome-theft-auto/src/waterMesh.ts: bodyGrid (sea and loch surface, uv = world xz / 8), bodyFoam (the shore band:
  `f = 0.985 + 0.007 * shoreNoise(k, 1.3)`, i.e. a width that is a fixed fraction of the body radius, FAN_SEGMENTS = 96
  segments round the whole body; for the 3.5 km sea a segment is ~100 m long), courseFoam (river/canal banks), courseWater
  (river ribbons, incl. the 'saltcut' course), the materials in buildWaterMeshes (foamMat is a MeshLambertMaterial with
  vertexColors, opacity 0.38-0.48 pulsing).
- games/gnome-theft-auto/src/water.ts: shorePoint(w, ang) (a point on body w's shore at angle ang), bodyRadius(w, x, z)
  (1 on the shore, <1 inside), BODIES, COURSES, courseProfile(id) -> { x[], z[], s[], surface[] } or null.
- games/gnome-theft-auto/src/config.ts: WATER.bodies (around line 962): 'water/saltwater' has { colour: 0x2b6c94, crest:
  0xf6fafc, opacity: 0.94, shoreM: 45, meshStep: 6 }.

## Change
1. waveShader.ts (crests, G3#10/N4): add a world-position varying (vWaveXZ = (modelMatrix * vec4(position,1)).xz, set in
   the vertex part) and, for the crest branch only (crest !== undefined), make the crest a thin broken fleck:
   - threshold much higher and narrower: smoothstep(0.78, 0.97, hn);
   - multiply by a cheap value noise of vWaveXZ at ~2.5-4 m scale (a hash-based 2D value noise written in GLSL in the
     patch, e.g. two octaves at 0.35 and 0.9 per m) through smoothstep(0.55, 0.8, n), so a crest is broken into flecks no
     wider than ~3 m;
   - colour blue-white (keep uCrest but pass a cooler value from config, see 3), mixed at most 0.6;
   - fade crests out with distance from the camera (use vViewPosition, which MeshStandardMaterial already has: crest *=
     1.0 - smoothstep(60.0, 160.0, length(vViewPosition))), so far water never turns into a pale field.
   The loch/river branch (crest === undefined) must stay exactly as it is (same GLSL text), and the program cache tag
   stays per branch ('gta-waves' / 'gta-waves-crest').
2. waterMesh.ts bodyFoam (G3#11): rewrite so the band is measured in metres, not as a fraction of the radius:
   - segments by perimeter: about one row every 3 m (estimate the perimeter by summing distances between 512 shorePoint
     samples; clamp the segment count to 64..2400);
   - at each row, take the shore point p and the unit direction d from p toward the body centre; the outer edge is p
     moved 0.6 m outward (away from the centre); the inner edge is p moved `width` m inward, where
     width = base * (1 + 0.5 * n1) with base = 2.2 m (lochs) or 3.2 m (any body whose WATER.bodies entry has a crest,
     i.e. the sea), and n1 a smooth noise of the arc length in metres (sum of 3 sines at wavelengths ~23 m, ~9 m and
     ~4.7 m with seeded phases), so the width varies by about +-50 %;
   - break it into patches: give the vertices an alpha via a 4-component 'color' attribute (r,g,b,a) and set
     `vertexColors: true` plus `transparent: true` on foamMat (three.js enables per-vertex alpha when the color
     attribute has itemSize 4). Outer (waterline) vertex: white-ish (0.95..1.0) and alpha = gap, where gap is a second
     noise of arc length mapped through smoothstep so about 25-35 % of the shore length has alpha 0 (gaps 3-12 m long);
     inner vertex: same colour * 0.85, alpha 0 (so the foam fades out toward open water). Adjust geometryOf (or add a
     variant) so a 4-wide colour attribute is written for these meshes; courseFoam (rivers) must keep working: either
     give it alpha too (outer 1, inner 0.4) or keep it on a separate material with the old 3-wide colours.
   - foamMat by day must read whiter than now: colour WATER.foam stays, but raise its opacity range to about 0.6-0.7
     (the per-vertex alpha now does the fading). Keep the Lambert material (it must stay dark at night: no emissive, no
     MeshBasicMaterial) and its flatLayer(…, FOAM_LAYER).
3. config.ts, WATER.bodies['water/saltwater'] only: change crest to a blue-white 0xdcecf4. No other edits in config.ts.
4. waterMesh.ts, the Saltcut mouth (G3 N5): the 'saltcut' course ribbon ends where it meets the sea (courseWater nulls
   rows inside a body). Over the last 30 m of the saltcut ribbon before that cut (and its last 30 m overall if it ends in
   the sea), fade it out: give the saltcut ribbon its own material (a clone of the river water material made by
   waterMat(...) with `vertexColors: true`, and applyWaveShader applied the same way) and a 4-component colour
   attribute (1,1,1,alpha) with alpha going 1 -> 0 over those 30 m, so the green channel dissolves into the sea instead
   of ending in a straight edge. If the alpha path fights the wave shader, the fallback is to tint those last 30 m toward
   the Saltwater colour 0x2b6c94 with the same vertex colour (rgb lerp, alpha 1) on that material. Other courses stay
   exactly as they are.

## Contract
- Exports of waterMesh.ts (buildWaterMeshes, WaterMeshes) and waveShader.ts (createWaveUniforms, updateWaveUniforms,
  applyWaveShader, WaveUniforms) keep their signatures.
- Foam stays on FOAM_LAYER (LAYER.decal), water on its current layers. No new files except tests.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes.
- `npx vitest run src/water src/waves src/waterMesh src/waveShader` from games/gnome-theft-auto passes (whatever exists).
- A new test games/gnome-theft-auto/src/waterMesh.foam.test.ts (or added to an existing water test) checks a pure helper
  you export from waterMesh.ts, e.g. `shoreFoamWidths(perimeterM: number, base: number): number[]`, that the widths vary
  by at least +-35 % and that 20-40 % of samples are gaps. Keep the helper pure (no DOM, no three.js scene).
- Report in your final message: what you changed, the GLSL you added, anything you could not do.

## Out of scope
wake.ts, capwood/run.ts, pardonlin/nightGlow.ts, textures.ts, weather/**, atmosphere.ts, every other file. No new
systems. Do not change the wave field itself (waves.ts) or physics.
~~~~

~~~~text
Epic: R2-FX02 / 1 — B. Soft boat and ski wake
Depends on: none (model: haiku)

## Environment
Repo root: the current working directory (a git worktree of lawn-gnome-panic). Game: games/gnome-theft-auto (three.js).
Git Bash; if node is missing: export PATH="/c/Program Files/nodejs:$PATH". Other workers are editing waterMesh.ts,
waveShader.ts, capwood/run.ts and pardonlin/nightGlow.ts at the same time: do not touch them. Do NOT start a dev server or
a browser. Keep LF line endings. Do not commit.

## Goal
The wake behind boats (and behind the tow boat when the player water-skis) is a row of flat pale squares with sharp
corners. After this issue each wake quad carries a soft texture (bright V/radial centre, clear edges), so overlapping
quads blend into one soft ribbon, and they fade with age.

## Read first
- games/gnome-theft-auto/src/wake.ts (the whole file, 119 lines): a pool of 160 PlaneGeometry(1,1) quads rotated flat,
  one MeshBasicMaterial clone each (flatLayer(..., LAYER.marking), colour WATER.foam, opacity 0.5), spawned in pairs
  behind each boat every 0.08 s, growing 0.6 -> 2.6 m over LIFE 1.6 s and fading linearly.
- games/gnome-theft-auto/src/weather/render.ts: `makeCanvasTexture` is private there; write your own small canvas helper
  in wake.ts (guard `typeof document === 'undefined'` -> null so tests in Node work).

## Change
- wake.ts only:
  - A module-level lazily made 64x64 CanvasTexture `foamTexture()`: transparent background; a soft radial gradient
    (centre alpha 0.85, 0.45 at 45 % radius, 0 at the rim), plus 10-14 small brighter flecks (radius 2-4 px, alpha
    0.5-0.8) inside 60 % of the radius, drawn with a seeded PRNG (no Math.random) so it is the same every run;
    colorSpace = THREE.SRGBColorSpace. Null without a document.
  - Set `map` on the base material when the texture exists; keep transparent, depthWrite false, flatLayer LAYER.marking.
  - Make each quad an elongated soft stretch rather than a square: scale x (across) = size, z (along) = size * 1.6,
    and give each quad a small random yaw jitter (+-0.25 rad, seeded per pool slot) so the ribbon edge is not a
    regular saw.
  - Opacity over age: ease in over the first 0.12 s (no pop) then fade out with (1 - t)^1.5; OPACITY 0.55.
  - Spawn a little denser so neighbours overlap (SPAWN_EVERY 0.06) and keep POOL at 160 (the oldest is recycled).
  - No allocation per frame (keep the existing pattern).
- A test games/gnome-theft-auto/src/wake.test.ts: export a pure `wakeAlpha(age: number): number` from wake.ts (the
  opacity curve) and check: wakeAlpha(0) is 0, it peaks within the first 0.2 s at <= 0.55, decreases after, and is 0 at
  LIFE. Also check createWakes(new THREE.Scene()) builds without throwing in Node (no document).

## Contract
`createWakes(scene): Wakes` and `Wakes.update(dt, vehicles)` keep their signatures (app.ts calls them).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes.
- `npx vitest run src/wake` from games/gnome-theft-auto passes.

## Out of scope
Every file but wake.ts and wake.test.ts. No new systems.
~~~~

~~~~text
Epic: R2-FX02 / 1 — C. The Gill Ford reads as water
Depends on: none (model: sonnet)

## Environment
Repo root: the current working directory (a git worktree of lawn-gnome-panic). Game: games/gnome-theft-auto (three.js).
Git Bash; if node is missing: export PATH="/c/Program Files/nodejs:$PATH". Other workers are editing waterMesh.ts,
waveShader.ts, wake.ts and pardonlin/nightGlow.ts at the same time: do not touch them. Do NOT start a dev server or a
browser (the lead looks at it). Keep LF line endings. Do not commit.
Repo rules: flat things use flatLayer(material, LAYER.<x>) from '@lawn/depth' (as the file already does). Props go
through @lawn/prefabs ids (e.g. 'garden-rock', 'stepping-stone' already used here); do not hand-build rock meshes.
Collision is owned by someone else: do not add colliders (boxes) for anything you add.

## Goal
The Gill Ford, where the Capwood Run rally road crosses the Cap-water (capwood/run.ts), reads from 25 m up the road as
a dull grey-green dirty patch on the road. After this issue: lighter, more saturated clear water with a brighter rim
where it meets the road edge, broken white foam along the upstream edge, two or three stones breaking the surface on
the downstream side, and a spray puff when the player drives through.

## Read first
- games/gnome-theft-auto/src/capwood/run.ts (395 lines): CAP_WATER 0x9cc0a8, FOAM 0xe8ecd8, rippleTexture() (a
  #d9e2bf base with dark eddies and pale streaks; multiplied with CAP_WATER that gives the muddy grey-green),
  fordShape(), buildFordPool() (the sheet: MeshStandardMaterial opacity 0.7, emissive 0x2c4224 at 0.8 = the dirty
  tint; foam = pale dashes on BOTH outline sides), planFord() (stepping stones, reeds and rocks; `put(id, x, z, scale,
  yaw)`), createCapwoodRunDressing() and its update(dt, px, pz) (px, pz = the player or their vehicle).
- games/gnome-theft-auto/src/weather/render.ts: `softPointsMaterial(color, size, opts)` (export; opts: opacity,
  blending, maxPx, nearFade [a, b], sizeAttenuation). Use it for the spray particles (a test forbids
  `new THREE.PointsMaterial(` outside weather/render.ts).
- games/gnome-theft-auto/src/raceTrack/trackDef.ts: Track.frame(s, lat) -> {x, z, ...} (lat > 0 is one side); TrackFord
  { id, s, len }. In run.ts the stream runs across the road toward +lat (see the ripple offset comment in update): so
  -lat is upstream and +lat downstream.

## Change (capwood/run.ts only)
1. Water colour: CAP_WATER -> a clearer, more saturated stream green-blue (about 0x6fb7b0); rippleTexture base
   '#eef4ea' (near white, so it no longer muddies the colour), the dark eddies at 0.10 alpha in a blue-green
   'rgba(40,90,90,0.10)'; the sheet's emissive -> 0x0f2a2a at 0.35 (or remove it), opacity 0.78, roughness 0.08.
   Apply the same colour to the rill material. Bed colour BED stays.
2. A fresnel-like rim: give the sheet a vertex colour (vertexColors: true) that is 1.0 in the middle and brightens to
   1.25-1.35 (clamped by the colour) within 0.8 m of each outline edge (use the lateral distance to the extent at that
   row); i.e. the water edge glints lighter where it meets the road. If brightening above 1 does nothing on your
   material, instead lerp the edge vertices toward 0xcfeee6.
3. Foam: only along the upstream edge (side -1), broken: keep the dash approach but skip ~40 % of rows in runs (seeded),
   vary each dash's width 0.3-0.8 m, and make the material whiter (0xf6fbf6, opacity 0.85). Add a second, thinner and
   fainter row of flecks (opacity 0.5) 0.4-0.9 m inside the upstream edge. Downstream edge: a faint thin line (opacity
   0.35) only on ~30 % of rows.
4. Stones: in planFord, 3 'garden-rock' placements in the water on the downstream half just outside the carriageway:
   at s = ford.s + {-1.6, 0.4, 2.1} (+-0.5 seeded) and lat = +(track.def.width / 2 + 1.0 + seeded 0..1.2), scale 0.5-0.75,
   y = shape.surface - 0.12 (so they break the surface). Check `waterAt(x, z)?.ford` is truthy before placing; use the
   existing `put` path (but with the y override: push the placement directly with that y). No colliders.
5. Spray puff: in createCapwoodRunDressing, a small pool of 48 points (THREE.Points with a BufferGeometry, Float32 position
   attribute, DynamicDrawUsage, material softPointsMaterial(0xf2fbff, 0.18, { opacity: 0.85, maxPx: 10, nearFade: [0.8,
   2.2] })), frustumCulled = false, added to the scene. In update(dt, px, pz): estimate the player's speed from the change
   in (px, pz) per second; when speed > 6 m/s and the point is inside a ford sheet (`waterAt(px, pz)?.ford`), emit ~6
   particles per 0.05 s from (px, surface + 0.2, pz) with random sideways and upward velocity (up 2-4 m/s, sideways 1.5-3
   m/s), gravity 9 m/s^2, life 0.7 s; dead particles are parked (drawRange count shrinks or they are moved below the
   ground). No allocation per frame. Play the existing 'water-lap' sound via playAt at most once per second while
   splashing.
6. Keep everything deterministic (seeded mulberry32) except the spray velocities (Math.random is fine there).

## Contract
createCapwoodRunDressing(scene, world, deps): Area keeps its signature. Object names of the ford meshes stay
(`capwood-run-ford-*`); name the spray `capwood-run-ford-spray`.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes.
- `npx vitest run src/capwood src/weather/points` from games/gnome-theft-auto passes.
- Report what you changed and the final colour values.

## Out of scope
Every file but capwood/run.ts (and a test next to it if you add one). Do not change the road, the track def, the plan
(runPlan.ts), colliders or forest.ts.
~~~~

~~~~text
Epic: R2-FX02 / 1 — D. Pardonlin night windows are not flat paper
Depends on: none (model: haiku)

## Environment
Repo root: the current working directory (a git worktree of lawn-gnome-panic). Game: games/gnome-theft-auto (three.js).
Git Bash; if node is missing: export PATH="/c/Program Files/nodejs:$PATH". Other workers are editing waterMesh.ts,
waveShader.ts, wake.ts and capwood/run.ts at the same time: do not touch them. Do NOT start a dev server or a browser.
Keep LF line endings. Do not commit.

## Goal
At night Pardonlin's lit windows are flat, evenly bright warm rectangles (read as paper up close). After this issue
each lit window has a soft vertical gradient (brighter low-middle, dimmer at the top), a darker mullion cross, and a
slightly dark frame inset, and it is a little less bright overall.

## Read first
- games/gnome-theft-auto/src/pardonlin/nightGlow.ts (206 lines): windowGeometry(ws) builds one PlaneGeometry(w.w, w.h)
  per lit window, colours its vertices with a warm colour and then DELETES the 'uv' attribute before merging;
  buildPardonlinNight makes `windowMat = flatLayer(new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x000000 }),
  LAYER.decal)`; applyNight sets `windowMat.color.setScalar(night)`. poolTexture() shows the lazy canvas-texture pattern
  (null without a document) to copy.
- games/gnome-theft-auto/src/pardonlin/nightGlow.test.ts: the existing tests; keep them passing.

## Change (nightGlow.ts and its test only)
- Keep the 'uv' attribute in windowGeometry (do not delete it), so every window gets uv 0..1 across its pane.
- Add a lazy `paneTexture()` (64x128 canvas, null without a document, colorSpace SRGB): fill with a vertical linear
  gradient, top (y=0) rgb(150,150,150) -> 45 % rgb(255,255,255) -> bottom rgb(225,225,225); draw a mullion cross:
  a vertical bar 5 px wide at x=32 and a horizontal bar 6 px high at 45 % height, colour rgb(70,60,50); and a 3 px
  frame inset round the edge in rgb(90,80,70). Set windowMat.map to it when not null (the vertex colours tint it warm).
- applyNight: windowMat.color.setScalar(0.88 * night) (a little less bright).
- Test: in nightGlow.test.ts add a check that the merged window geometry built by buildPardonlinNight (find the child
  named 'pardonlin-windows') has a 'uv' attribute.

## Contract
Exports of nightGlow.ts keep their names and signatures.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes.
- `npx vitest run src/pardonlin/nightGlow` from games/gnome-theft-auto passes.

## Out of scope
Every other file.
~~~~
