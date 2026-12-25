# E1 Areas

Goal: every area of the slice filled in, in parallel: the world, the rules, the walk, the view, the HUD and touch
controls, sound and effects, and the shared catalogs (prefabs, lore, lines, the cloud save id).

Depends on: E0 (all of it). No issue in E1 depends on another: each owns its files and codes against the stub
signatures in `contracts.md`; behaviour from other areas arrives as they land.

Done when (the planner's end-of-epic check): `npm run build -w games/homeward-gnome`, `npm test -w games/homeward-gnome`,
`npm test -w packages/prefabs`, `npm test -w packages/gnome`, `npm run lore` (regenerates docs/lore/INDEX.md), smoke at
desktop and with `?touch` at 390 x 844 and 844 x 390, `npm run zfight` at `?loc=soaks`, `?loc=spillford`,
`?loc=cobblestair` and `?pieces`. A loaded gnome walks the Soaks, wobbles, falls and spills; everything renders.

Launch: one `haiku-worker` per issue (Agent: sonnet where the header says so), in batches of about 12 if the machine
cannot take more; order inside E1 does not matter.

Common to every issue (not repeated below):
- **Environment:** read `docs/roadmaps/homeward-gnome/_env.md` first. Other workers edit other files of this game at
  the same time. Only the files under "Change" are yours.
- **Contract:** keep every export of your stub exactly as it is (contracts.md §6-§11). You may add exports and private
  helpers. Pure modules stay pure.
- **Done when** always includes: `npx tsc --noEmit -p games/homeward-gnome` shows no errors in your files, and your
  own test file passes (`cd games/homeward-gnome && npx vitest run <your test>`). Issues with a Port also run the smoke
  check and the phone screenshots from _env.md on that port, and look at them.

File ownership (each file in exactly one row; a test file belongs to the issue of its module):

| Issue | Owns | Port |
|---|---|---|
| W1 Terrain heights | `world/terrain.ts`, `data/far-beds-1.level.json` | 5258 |
| W2 Water | `world/water.ts` | |
| W3 Ground paint and props | `world/ground.ts`, `data/far-beds-1.paint.json` | 5259 |
| R1 Load | `rules/load.ts` | |
| R2 Balance | `rules/balance.ts` | |
| R3 Stamina | `rules/stamina.ts` | |
| R4 Surface | `rules/surface.ts` | |
| R5 Wetness and soak | `rules/wet.ts` | |
| R6 Movement | `rules/move.ts` | |
| R7 Falls and loose cargo | `rules/fall.ts` | |
| R8 Weather and day | `rules/weather.ts` | |
| R9 Placement: ground pieces | `rules/place.ts` | |
| R10 Placement: lines | `rules/placeLines.ts` | |
| R11 Building | `rules/build.ts` | |
| R12 Pieces: decks, wear, tips | `rules/pieces.ts` | |
| R13 Climb, zip, haul | `rules/climb.ts` | |
| R14 Jobs | `rules/jobs.ts` | |
| R15 Economy | `rules/economy.ts` | |
| R16 Interaction | `rules/interact.ts` | |
| R17 NPCs | `rules/npcs.ts` | |
| R18 Save and merge | `rules/save.ts` | |
| R19 Story and the day | `rules/story.ts` | |
| A1 Walk signals | `walk/signals.ts` | |
| A2 Gait | `walk/gait.ts` | |
| A3 Upper body and arm clearance | `walk/upper.ts`, `walk/armClear.ts` | |
| A4 Special poses | `walk/special.ts` | |
| V1 Sky and light | `view/sky.ts` | 5231 |
| V2 Ground mesh | `view/ground.ts` | 5232 |
| V3 Long grass | `view/grass.ts` | 5233 |
| V4 Water surface | `view/water.ts` | 5234 |
| V5 Scenery props | `view/props.ts` | 5235 |
| V6 Fixed pieces | `view/pieceMeshes.ts` | 5236 |
| V7 Line pieces | `view/pieceLines.ts` | 5237 |
| V8 Ghost and builder tags | `view/ghost.ts` | 5238 |
| V9 Cargo | `view/cargo.ts` | 5239 |
| V10 Carrier | `view/carrier.ts` | 5240 |
| V11 NPCs view | `view/npcs.ts` | 5241 |
| V12 Camera | `view/camera.ts` | 5242 |
| U1 HUD | `ui/hud.ts` | 5243 |
| U2 Touch controls | `ui/touch.ts` | 5244 |
| U3 Input | `input.ts` | 5245 |
| U4 Pack screen | `ui/pack.ts` | 5246 |
| U5 Build sheet | `ui/build.ts` | 5247 |
| U6 Map | `ui/map.ts` | 5248 |
| U7 Jobs, stall and grade cards | `ui/jobs.ts` | 5249 |
| U8 Dialogue | `ui/dialog.ts` | 5250 |
| U9 Pause, settings, end card | `ui/pause.ts` | 5251 |
| S1 Sound effects | `audio/sfx.ts` | 5255 |
| S2 Ambience | `audio/ambience.ts` | 5256 |
| S3 Music | `audio/music.ts` | 5257 |
| F1 Footprints | `fx/footprints.ts` | 5252 |
| F2 Splashes and flecks | `fx/splashes.ts` | 5253 |
| F3 Rain | `fx/rain.ts` | 5254 |
| C1 Prefabs: gear | `packages/prefabs/src/catalog/homeward-gnome-gear.ts` | |
| C2 Prefabs: pieces A | `.../homeward-gnome-pieces-a.ts` | |
| C3 Prefabs: pieces B | `.../homeward-gnome-pieces-b.ts` | |
| C4 Prefabs: scenery A | `.../homeward-gnome-scenery-a.ts` | |
| C5 Prefabs: scenery B | `.../homeward-gnome-scenery-b.ts` | |
| C6 Prefabs: rewards | `.../homeward-gnome-rewards.ts` | |
| C7 Prefabs: neck rewards | `.../homeward-gnome-rewards-neck.ts` | |
| L1 Lore: places | new `docs/lore/entries/the-yard/*.md` for places, `garden-gate.md` | |
| L2 Lore: people, faction, terms, ruling | new person/faction/term entries, `nettle-haybale.md`, `foreman-yarrow-teacup.md`, `docs/lore/rulings.md` | |
| L3 Dialogue lines | `src/data/lines.ts` | |
| P1 Cloud save game id | `proto/gnome/common/v1/common.proto`, the regenerated `common_pb.ts` and `common.pb.go`, `packages/platform-server/internal/service/save_test.go` | |

Shared facts several issues use (also in contracts.md):

- **Creek bed line:** `bedY(z) = 0.5 - 0.5 * (z + 90) / 200` (0.5 at Spill Head z -90, 0 at z 110). In the channel,
  at distance `d` from the centreline (halfWidth `hw`, centre depth `depth0` from `data.creek`, both interpolated along
  the polyline), the ground is `bedY(zc) + depth0 * (d / hw)^2` and the water surface is `bedY(zc) + depth0 + creekLevel`
  (zc = z of the nearest centreline point). W1 carves exactly this, W2 reads it, so depth at the centre is
  `depth0 + creekLevel`.
- **Cobblestair shelves** (x 76..90): ledge faces (north-facing, rising as z decreases) at z = -36, -41, -46, -51, -57;
  shelf heights y = 8 (z -27..-35), 9.5 (-37..-40), 11 (-42..-45), 12 (-47..-50), 13 (-52..-56, holds the zip ledge
  (90, -55)), 14.5 (the Saddle, -58..-64); Cobble Top 16 at (95, -70). The faces at z -46 and -51 have a walkable ramp
  at their east end (x 90..93); the other three need a ladder or rope line.
- **Line keys** for dialogue (`say` events, `data/lines.ts`): `<job>.offer`, `<job>.taken`, `<job>.hatOff`,
  `<job>.manyThanks`, `<job>.thanks` for d1..d5; `d2.short`, `d2.bridge`; `burnet.talk`, `burnet.ration`,
  `nettle.morning`, `plantain.talk`, `sorrel.talk`, `cress.dry`, `cress.rising`, `cress.high`, `pip.talk`,
  `comfrey.talk`, `comfrey.wind`, `yarrow.fence`.
- **Waypost prefab modes**, index = `msg`: `['mud', 'good-path', 'rest', 'slippery', 'deep-water', 'go-left', 'go-right', 'keep-going']`.
- **Hod prefab pivots:** `slot-low`, `slot-mid`, `slot-high`, `hook-l`, `hook-r`; modes `bare` (default), `covered`.
- **Piece decks** (rules/pieces.ts `pieceDeckAt`, drawn to match by V6/V7): half widths plank 0.18, plankBridge 0.5,
  ropeBridge 0.35, path 0.6; deck y = lerp(a.y, b.y, t) + plank 0.05, plankBridge 0.12, path 0.03; ropeBridge sags:
  minus `0.06 * span * 4t(1-t)`; stones: three stones at t = 1/6, 1/2, 5/6, radius 0.45, top y = lerp(a.y, b.y, t)
  (place.ts sets a.y/b.y to the water surface + 0.08 for stones).

---

## World

### W1 Terrain heights

~~~~text
Epic: E1 Areas · Issue W1: terrain heights
Depends on: E0
Agent: sonnet (shaping land to a brief)
Port: 5258

## Goal
heightAt/normalAt/slopeAt/slopeDeg give the Far Beds' shape from world.md: the Soaks plateau at y 4 with its steep bank,
the carved Spill with its ford and pools, the Pothouse ditch, the meadow at 1.5, the mole-hill ridge, and Cobblestair's
scree, five shelves, the Saddle and Cobble Top at 16.

## Read first
- docs/design/homeward-gnome/world.md (map, heights, the three locations)
- docs/roadmaps/homeward-gnome/contracts.md §5 (level JSON, FarBedsData, createTerrain), §6 terrain.ts
- docs/roadmaps/homeward-gnome/E1-areas.md "Shared facts" (creek bed line, Cobblestair shelves)
- packages/level/src/stamps.ts (`applyStamps`: flatten and gauss) and types.ts

## Change
- src/world/terrain.ts: `createHeights(level)`:
  1. A base function `base(x, z)` (analytic, no randomness; low sin-noise of +-0.15 m allowed): west of x -27 y 4.0;
     the Soaks bank between x -27 and -19 drops to 0.7 for z in [-40, 30] (mid-bank 28-35 deg), softer (<= 18 deg)
     outside that z range; east of the creek y 1.5 (meadow, Spillford) rising into Cobblestair per the Shared facts;
     the Scree from (68, -14) y 2.5 up to (72, -27) y 8 at 22-26 deg; north of the Soaks toward Sodbrush's Can stays ~4.
  2. Then the level's `stamps` (you author them in the JSON: the mole-hill ridge as a line of gauss bumps amount ~1,
     sigma ~2.5 from (-70, -45) to (-40, -35); a mound for the water butt at (5, -95) up to 2.5; flatten pads at the
     Pothouse (-110, 70) r 10 to 4.0, Spillford (30, 5) r 12 to 1.5, the foot camp (70, -5) r 5 to 2.0, Cobble Top
     (95, -70) r 5 to 16, the zip ledge (90, -55) r 2.5 to 13; anything else you need).
  3. Then carve the creek (Shared facts formula, blending to the surrounding land over 1.5-3 m; east bank 1-1.5 m
     high at 25-30 deg) and the ditch (`data.ditch`: 1.8 m wide, 0.6 m deep, steep walls).
  4. Bake into a Float32Array grid at 0.5 m over the map bounds at create time; `heightAt` is a bilinear lookup
     (clamped at the edges). normalAt by central differences (h 0.25). `slopeAt(x, z, f)`: along = atan of the rise per
     metre in direction (sin f, cos f); side = atan of the rise per metre toward the right (-cos f, sin f).
     `slopeDeg` = angle of the normal from vertical in degrees.
- src/data/far-beds-1.level.json: add `stamps`. Do not change `paths`, `markers` or `data.creek` rows (W2 reads them);
  you may add fields to `data`.
- src/world/terrain.test.ts: the checks below.

## Done when
- Tests: heightAt(-70, 20) and (-75, -70) in [3.6, 4.4]; (-110, 70) in [3.8, 4.2] with slopeDeg < 5 at 8 points 6 m
  around it; max slopeDeg along x -28..-18 at z 0 in [28, 36]; at every data.creek row centre heightAt = bedY(z) within
  0.06; (30, 5) and (45, 10) in [1.3, 1.8]; (70, -5) in [1.8, 2.6]; slopeDeg(70, -21) in [22, 27]; the five shelves:
  heights within 0.3 of the Shared facts at their middle (x 83) and each face has a slopeDeg > 32 somewhere on x 76..88;
  (85, -62) >= 14; (95, -70) in [15.7, 16.3] and flat (< 5 deg) within 2 m; (90, -55) in [12.7, 13.3]; (55, -40) in
  [2.2, 2.8]; the straight line from (90, 13 + 1.5, -55) to (55, 2.5 + 1.5, -40) stays >= 0.8 m above the ground at
  24 samples (skipping 1 m at each end); heightAt(-107, 52) = 3.4 +- 0.15; every value finite over the whole map.
- createHeights runs in under 300 ms (measure in the test, report the time).
- Port 5258: `?nosave&loc=cobblestair` screenshot shows ledges once V2 has landed (if V2 has not landed yet, say so).

## Out of scope
water.ts (depths), ground.ts, the paint file, any view file.
~~~~

### W2 Water

~~~~text
Epic: E1 Areas · Issue W2: creek and puddle water
Depends on: E0
Agent: haiku-worker

## Goal
waterAt(x, z, creekLevel) gives the Spill's depth, surface height and current, and the puddles' depth, so the rules
can tell shallow from wade from deep and push the gnome downstream.

## Read first
- contracts.md §5 (level JSON `data.creek` rows `[x, z, halfWidth, depth0]`, PaintDoc.puddles `[x, z, r, depth]`), §6 water.ts
- E1-areas.md "Shared facts" (creek bed line; the ground in the channel)
- src/config.ts: CREEK_RISE, SHALLOW_MAX, WADE_MAX

## Change
- src/world/water.ts: `createWater(level, paint, heightAt)`:
  - Creek: treat the `data.creek` rows as a polyline (north to south). For (x, z): nearest point on the polyline;
    interpolate halfWidth `hw` and `depth0` linearly along the segment; `zc` = z of that nearest point. If the distance
    `d` > hw + 0.5: no creek. Else surfaceY = bedY(zc) + depth0 + creekLevel; depth = max(0, surfaceY - heightAt(x, z)).
    Current: unit tangent of the segment (pointing downstream, +z mostly) times a speed of 1.0 m/s where depth0 < 0.2
    (riffles), 0.25 where depth0 > 0.5 (pools), else 0.6; times (1 + creekLevel / CREEK_RISE) (doubles at full rise);
    times (1 - min(1, (d / hw)^2)).
  - Puddles: inside r, depth = pd * (1 - (dist / r)^2) + 0.5 * creekLevel, surfaceY = heightAt(x, z) + depth, current 0.
  - Elsewhere `{ depth: 0, surfaceY: heightAt(x, z), current: [0, 0] }`. The ditch is dry.
- src/world/water.test.ts: use a test heightAt that implements the Shared facts channel formula (4 outside the
  channel) and the real level JSON (import it).

## Done when
- Ford (0, 0): depth 0.10 at level 0 (< SHALLOW_MAX), 0.25 at 0.15 and 0.28 at 0.18 (both wade), 0.36 at 0.26 (deep).
- Narrows (5, -45): depth 0.8 at level 0 (deep). Spillford (30, 5): depth 0, current [0, 0].
- Current at (0, 0) points mostly +z, and is larger at level 0.18 than at 0. A test puddle returns its depth at centre.

## Out of scope
terrain.ts, rules, views.
~~~~

### W3 Ground paint and props

~~~~text
Epic: E1 Areas · Issue W3: ground paint, cover, pits, puddles and scenery props
Depends on: E0
Agent: sonnet (set dressing)
Port: 5259

## Goal
The paint file says what every square metre of the Far Beds is (long wet grass, soil, gravel, rock, moss, mud strip),
where the cover, hidden sprinkler pits and puddles are, and places every scenery prop of the slice; ground.ts turns it
into groundAt/coverAt/pitAt.

## Read first
- docs/design/homeward-gnome/world.md (all three locations), content.md "Scenery" table
- contracts.md §5 (PaintDoc, GroundPaint, PropDef), §2 GROUND codes
- E1-areas.md "Shared facts" (shelves; creek)
- packages/prefabs/README.md (scale: prefab units are about a gnome's height; giant yard objects are placed at scale 3-6)

## Change
- src/world/ground.ts: `createGround(paint)`: rasterise `paint.ground` into a Uint8Array at 1 m cells over MAP
  (default GROUND.grass), applying entries in order (rect, circle, or line = capsule of `width` along each segment).
  groundAt = the cell's code (bounds clamp). coverAt = max `amount` of the cover rects containing the point, else 0.
  pitAt = within 0.4 m of a `pits` point.
- src/data/far-beds-1.paint.json: fill in:
  - ground: the Soaks west of x -27 longgrass; short grass circle r 12 at the Pothouse; puddle field soil strip
    (line, width 2) joining the puddles; mole-ridge top grass line width 2 from (-70, -45) to (-40, -35); the bank face
    soil (x -27..-19); the old Post Path as gravel lines width 1.2 along data.postPath, each with one 2 m gap (washed
    out) near its middle; a mud strip width 2 along the bank foot x ~ -18 from z -40 to 30; creek channel gravel; the
    ford bar gravel rect (-4, -3.5, 4, 3.5); two rock circles r 1.5 at (2, -45) and (8, -45) (the Narrows stones);
    east bank soil; Spillford grass circle r 18; the meadow soil rect (30, -20, 60, 40) with a gravel line along its
    north edge z -20 (the dry route); foot camp rock circle r 4; the Scree gravel rect (60, -35, 80, -14); the Stair
    rock rect (74, -64, 93, -34) with moss lines 1 m wide just north of each face z = -36, -41, -46, -51, -57
    (x 76..90); Cobble Top rock; ditch soil line.
  - cover: the fence line x -146..-138 amount 0.6; Sodbrush's Can (-80, -78, -68, -62) 0.5; Spillford homes 0.3.
  - pits: (-95, 30), (-80, 0), (-70, -30) (one near the straight Pothouse-to-Can line).
  - puddles: five in the puddle field around (-85, -10), 3-8 m across (r 1.5-4), depth 0.05-0.3.
  - props (PropDef: prefab, x, z, rot?, scale?, tint?; you may add `"tiltZ"` radians to a prop to lay it on its side):
    the Pothouse `pothouse-post` at (-110, 70) scaled to ~4 m tall, `notice-board` at jobBoard (-103, 70), `crate` at
    ration (-104, 75), `log-bench` at (-112, 63); `sprinkler-head` at each pit; `lawn-sprinkler` (-60, 10) scale 4;
    `mole-hill` x6 along the ridge and one `mole`; Sodbrush's Can `watering-can` at (-75, -70) scale 5.5 with tiltZ
    1.57; Spillford: `watering-can` x2 (scale 5), `jam-jar-house`, `boot-house`, `tin-house` (scaled so a gnome fits
    the door), the kiln (`flower-pot` scale 3 + `brick-chimney`), `long-post-box` at postBox (27, 10); `water-butt`
    scale 6 at (5, -95) and `downspout-rail` scale 4 beside it; the natural ford stones: three `stepping-stone` scale
    1.4 across the upstream edge of the ford (x -3..3, z -3) leaving one 1.8 m gap; Cobblestair `garden-rock` (scale
    3-8) along the shelf faces and the Saddle, `rock-garden` dressing, `stone-chunk` on the Scree; the foot camp
    `campfire`, `camp-tripod-kettle`, `bedroll`; `lookout-pinwheel` at (96, -68). Keep the job-relevant places
    (contracts §5 PLACES) clear within 1.5 m. Some prefab ids are new and land in parallel (C4, C5); use them anyway.
- src/world/ground.test.ts.

## Done when
- Tests: groundAt is longgrass at (-70, 20), rock at (83, -48), gravel at (70, -25) and (0, 0), soil at (45, 10),
  moss at (83, -36.5); coverAt(-142, 0) = 0.6; pitAt true at each pit, false 1 m away; every prop's prefab is a
  non-empty string and every prop is inside MAP; the JSON parses.
- Port 5259 `?nosave&loc=spillford` and `?loc=cobblestair` screenshots: props in place once V5 has landed (if not
  yet, say so).

## Out of scope
terrain.ts heights, water.ts, the level JSON, any view file.
~~~~

---

## Rules

### R1 Load

~~~~text
Epic: E1 Areas · Issue R1: the hod, load ratio and centre of mass
Depends on: E0
Agent: haiku-worker

## Goal
rules/load.ts: putting cargo in the hod's six slots with their limits, auto-pack, mass, load ratio and the centre of mass.

## Read first
- docs/design/homeward-gnome/mechanics.md §1 (Load)
- contracts.md §2 (ItemStack, HodSlots), §3 (HOD_SLOTS, ITEMS, CAP_COMFORT, CAP_MAX_R, OVERLOAD_SLOW, GNOME_MASS,
  GNOME_COM, HIP_H, FRAGILE, OILCLOTH_MASS), §6 load.ts
- src/rules/load.ts (stub)

## Change
- src/rules/load.ts:
  - stackMass = ITEMS[kind].mass * count. hodMass = sum + (oilcloth ? OILCLOTH_MASS : 0). loadRatio = hodMass / CAP_COMFORT.
  - canPut(h, slot, s): null if ok, else exactly one of: "Slot holds something else" (different kind or jobId);
    "Too many for one slot" (count over ITEMS[kind].stack); "Too heavy for this slot" (slot mass over HOD_SLOTS[slot].max);
    "Fragile cargo can't hang on a hook" (fragility >= FRAGILE on hookL/hookR); "Too heavy to stand up with" (hod mass
    after > CAP_COMFORT * CAP_MAX_R).
  - putItem merges with the same kind+jobId (condition = count-weighted mean, soak = max); returns false (no change)
    when canPut fails. takeItem splits (count default all). putFirstFit tries low, mid, high, hookL, hookR.
  - autoPack(items): heaviest stacks first into low then mid (merging); the lightest remaining into high; the rest to
    the hooks, each to the lighter hook (never fragile); split a stack by count when a whole stack does not fit; if the
    total would pass 30 kg, stop and return the rest in `left` with reason "Too heavy to stand up with". Never uses
    hands. reason null otherwise.
  - centreOfMass(h, oilcloth): gnome GNOME_MASS at (0, GNOME_COM, 0); each stack at HOD_SLOTS[slot].pos with y + HIP_H;
    oilcloth at the high slot. Returns { side: x, height: y, fore: z } (z > 0 = back).
  - stackHeight: highest filled low/mid/high slot y (from the hip) + 0.15, else 0. loadFactor(r): 1 for r <= 1,
    1 - OVERLOAD_SLOW * (r - 1) up to r 2, 0 above.
- src/rules/load.test.ts.

## Done when
- Tests: autoPack of 3 seed sacks puts all in low, r 0.6; autoPack of 32 kg returns a reason and left items; a clay
  jar never lands on a hook; one rope on hookL gives side > 0.01, ropes on both hooks give |side| < 1e-6; canPut
  reasons exact; loadFactor(1.5) = 0.75; putItem then takeItem round-trips counts.

## Out of scope
Every other file.
~~~~

### R2 Balance

~~~~text
Epic: E1 Areas · Issue R2: balance on two axes
Depends on: E0
Agent: haiku-worker

## Goal
rules/balance.ts: the pitch and roll springs from mechanics §2 with every disturbance, the steady/wobble/stumble/fall
zones and the stumble recovery window.

## Read first
- docs/design/homeward-gnome/mechanics.md §2 (formulas, disturbance table, states)
- contracts.md §2 (CarrierState, BalanceZone, Sim), §3 balance block (note LOAD_A 1.1 and POSTURE_TRIM 0.85), §6 balance.ts and move.ts (MoveResult)
- src/rules/rng.ts (`noise(sim)`), src/rules/weather.ts (`windAt` signature), src/rules/wet.ts (`sprinklerAt`), src/rules/load.ts (`centreOfMass`, `loadRatio`, `stackHeight`)

## Change
- src/rules/balance.ts:
  - tippingA(r, h) = A0 * (1 + LOAD_A * r * h / GNOME_COM). rightingK(st, brace) = K0 * (0.55 + 0.45 * st / 100) * (brace ? BRACE_K : 1).
  - staticOffset(com) = [ -atan2(com.fore, com.height) * (1 - POSTURE_TRIM), -atan2(com.side, com.height) ].
  - integrateAxis(th, v, a, k, off, dist, input, dt): acc = (a - k) * th + a * off - DAMP * v + dist + LEAN_U * input;
    v += acc * dt; th += v * dt; return [th, v].
  - zoneOf(tilt): m = max(|p|, |q|): < WOBBLE steady, < STUMBLE wobble, < FALL stumble, else fall.
  - disturbValues(d) computes every term below from plain numbers (export DisturbIn as in contracts §6; the party
    slice calls it directly); disturbances(sim, m, dt) only gathers those numbers from the sim (wind, current and
    sprinkler push projected on the gnome's frame, four noise(sim) values) and calls it.
  - The terms (forward f = (sin facing, cos facing), right r = (-cos facing, sin facing)):
    pitch: -SLOPE_D * sin(m.slope[0]) * (com.fore >= 0 ? 1 : -1); -ACC_D * m.accel; WIND_D * dot(wind, f) * 0.5;
    roll: -SLOPE_D * sin(m.slope[1]); TURN_D * m.speed * c.yawRate; WIND_D * dot(wind, r) * (1 + stackHeight);
    CURRENT_D * dot(m.surface.current, r) * m.surface.depth; sprinkler push: dot(push, r) on roll, dot(push, f) * 0.5 on pitch;
    both: noise(sim) * m.surface.bump * m.speed * 3; and when the terrain slope at the feet > SLIP_SLOPE degrees,
    noise(sim) * m.surface.slip * 2. wind = windAt(sim.env, c.pos[1], exposed) with exposed = pos x > 80 and y > 12.
  - stepBalance(sim, m, input, dt): if !c.hodOn use r 0 and the bare COM. a, k from load and c.stamina/c.brace;
    integrate pitch (input 0) and roll (input c.lean) with their offsets and disturbances. If sim.god clamp both to
    +-0.95 * STUMBLE. Set c.zone. Return:
    'fell' if max|tilt| > FALL, or mode 'stumble' and stumbleT > STUMBLE_T;
    'stumbled' if mode is 'walk' and zone is 'stumble' (set mode 'stumble', modeT 0, stumbleT 0);
    'recovered' if mode 'stumble' and max|tilt| < STUMBLE (mode back to 'walk');
    else 'none' (in mode 'stumble' add dt to stumbleT).
- src/rules/balance.test.ts (use integrateAxis/tippingA/rightingK/staticOffset loops for the physics, and newSim from
  ./save with a flat object-literal Terrain plus a hand-made MoveResult for stepBalance).

## Done when
- Tests: unloaded on flat ground, speed 1, 60 s with noise: never leaves steady; 30 kg (r 2, com { side 0, height
  0.51, fore 0.18 }) fresh, unbraced, no input: max|pitch| > FALL within 10 s; braced: stays under STUMBLE for 30 s;
  15 kg (r 1, com height 0.40, fore 0.134) fresh: settles under WOBBLE; a lopsided roll offset that puts the gnome
  into stumble recovers under STUMBLE within 0.6 s with full lean the right way; stepBalance returns 'stumbled' then
  'fell' after STUMBLE_T with no lean.

## Out of scope
Every other file. The fall itself (spilling) is fall.ts.
~~~~

### R3 Stamina

~~~~text
Epic: E1 Areas · Issue R3: stamina, weariness, food and rest
Depends on: E0
Agent: haiku-worker

## Goal
rules/stamina.ts per mechanics §3.

## Read first
- mechanics.md §3; contracts.md §3 (S_*, W_*, HOUR_S, FOOD_STAMINA, HURRY_DRAIN, HAUL_STAMINA, HAUL_T, WALK_SPEED), §6 stamina.ts and move.ts (MoveResult)
- src/rules/load.ts (loadRatio, takeItem, allStacks signatures)

## Change
- src/rules/stamina.ts:
  - staminaMax(c) = 100 - c.weariness.
  - stepStamina(sim, m, dt): r = c.hodOn ? loadRatio(c.hod, c.oilcloth) : 0. By mode: climb drains S_CLIMB; haul drains
    HAUL_STAMINA / HAUL_T; zip, fall, getup nothing; sit and rest regen S_REST. Walk modes with m: moving = m.speed > 0.05.
    Moving: if |m.grade| < 0.05 and m.speed < WALK_SPEED / 2 and r < 0.5, regen S_AMBLE; else drain S_MOVE * (1 + S_LOAD * r)
    * (1 + S_UPHILL * max(0, m.grade)) * m.surface.drain * (c.hurry ? HURRY_DRAIN : 1). Standing: regen S_STAND (hod on)
    or S_REST (hod off). Any mode: |c.lean| > 0.1 drains S_LEAN more. Clamp to [0, staminaMax].
    Weariness: while moving, c.movingS += dt; each full HOUR_S adds W_HOUR (cap W_MAX).
  - addChip: chips + 1, weariness + W_CHIP (cap W_MAX), clamp stamina. eatFood: take one seedCake from any slot,
    stamina + FOOD_STAMINA (clamped), true; false if none. restCarrier: weariness 0, chips 0, stamina 100, movingS 0.
- src/rules/stamina.test.ts.

## Done when
- Tests: 15 kg on flat grass walking at full speed for 10 s drains 30 (+-0.5); hurry doubles it; standing with the hod
  on regens 6/s; weariness +4 after 60 s on the move; a chip lowers staminaMax by 10; eatFood consumes a cake;
  restCarrier clears weariness and chips.

## Out of scope
Every other file (speed at 0 stamina is move.ts).
~~~~

### R4 Surface

~~~~text
Epic: E1 Areas · Issue R4: what the gnome stands on
Depends on: E0
Agent: haiku-worker

## Goal
rules/surface.ts: surfaceAt combines the painted ground, wetness (soil turns to mud, rock gets slick), water depth
(shallow, wade, deep), night, and piece decks into one Surface.

## Read first
- mechanics.md §4 (terrain table, wet rules) and §5 (night doubles bump)
- contracts.md §2 (Surface, Terrain, GROUND), §3 (TERRAIN_PROPS, ROCK_SLIP_WET, MUD_WET, SHALLOW_MAX, WADE_MAX), §6 surface.ts, wet.ts (wetnessAt), pieces.ts (pieceDeckAt, isBroken)
- E1-areas.md "Shared facts" (piece decks)

## Change
- src/rules/surface.ts: surfaceAt(t, sim, x, z):
  1. deck = pieceDeckAt(sim.world.pieces, x, z, sim.env.creekLevel); if deck and not isBroken(deck.piece): type built,
     height deck.y, depth 0, pieceId the piece's id. Stepping stones whose top is under the water surface
     (t.waterAt(...).surfaceY > deck.y + 0.02): type moss, depth = surfaceY - deck.y, still pieceId.
  2. Else w = t.waterAt(x, z, sim.env.creekLevel): depth > WADE_MAX deep, > SHALLOW_MAX wade, > 0.02 shallow.
  3. Else base = t.groundAt; wet = wetnessAt(world, x, z); soil with wet > MUD_WET becomes mud; rock slip is
     ROCK_SLIP_WET when wet > MUD_WET.
  4. Props from TERRAIN_PROPS by name; bump x 2 at night (env.phase 'night'). wetness = wet; current = w.current;
     height = t.heightAt(x, z) unless on a deck.
- src/rules/surface.test.ts (object-literal Terrain stubs; newSim from ./save).

## Done when
- Tests: dry soil is soil, wet soil (wetness 0.5 in its cell) is mud; depth 0.1/0.25/0.4 give shallow/wade/deep; a
  deck beats the ground; submerged stones read moss; bump doubles at night.

## Out of scope
pieceDeckAt itself (R12), wetness stepping (R5).
~~~~

### R5 Wetness and soak

~~~~text
Epic: E1 Areas · Issue R5: wetness grid, the lawn sprinkler, and soaking cargo
Depends on: E0
Agent: haiku-worker

## Goal
rules/wet.ts: the 4 m wetness grid rises in rain and dries in sun, the live sprinkler wets and pushes on a timer, and
paper cargo soaks in rain and when wading.

## Read first
- mechanics.md §5 (Wetness, Cargo and rain); world.md "The Soaks" (the sprinkler)
- contracts.md §2 (WorldState.wetness, EnvState), §3 (RAIN_WET, DRY_RATE, WET_CELL, WET_W, WET_D, MAP, SPRINKLER,
  SOAK_RATE, SHALLOW_MAX, ITEMS paper), §6 wet.ts

## Change
- src/rules/wet.ts:
  - wetIndex: cx = floor((x - MAP.minX) / WET_CELL), cz = floor((z - MAP.minZ) / WET_CELL); -1 outside; index cz * WET_W + cx.
  - sprinklerAt(simT, x, z): S = SPRINKLER; ph = simT mod S.period; off when ph >= S.on. Spray yaw sweeps from -S.arc/2
    to +S.arc/2 over the on-time (yaw 0 = +z). A point within S.r and within 0.35 rad of the spray yaw gets
    wet = S.wet and push = unit(point - sprinkler) * S.push * (1 - d / S.r). Else { 0, [0, 0] }.
  - stepWetness(world, env, t, simT, dt): per cell (centre point): cover = t.coverAt (cache per Terrain object in a
    module-level WeakMap). If env.rainNow > 0: += RAIN_WET * rainNow * (cover > 0.3 ? 1/3 : 1) * dt; else if the spell
    is 'clear': -= DRY_RATE * (cover > 0.3 ? 0.5 : 1) * dt (overcast: no change). Plus sprinklerAt(simT, centre).wet * dt.
    Clamp 0..1.
  - stepSoak(c, env, depth, dt): paper stacks (ITEMS[kind].paper): rain soaks low/mid/high unless c.oilcloth, and
    hookL/hookR/hands always, by SOAK_RATE * env.rainNow * dt; depth > SHALLOW_MAX soaks the low slot by
    SOAK_RATE * 10 * dt.
- src/rules/wet.test.ts.

## Done when
- Tests: a cell's wetness rises by RAIN_WET * 10 after 10 s of rain, a third of that under cover, and falls in clear
  weather; the sprinkler wets a point in its arc only while on; uncovered letters soak in rain, covered ones in
  low/mid/high do not, hooks still do; wading soaks the low slot.

## Out of scope
Every other file.
~~~~

### R6 Movement

~~~~text
Epic: E1 Areas · Issue R6: walking speed, slopes, step-ups and drops
Depends on: E0
Agent: haiku-worker

## Goal
rules/move.ts moves the carrier one step: speed from terrain, slope, load and mode; turning; slope limits dry and wet;
step-ups, ledges and drops; mud sink; pits; remembering the last safe spot and the last waypost.

## Read first
- mechanics.md §1 (speed formula), §4 (slope table, step-ups, ledges, mud), §2 (Drops)
- contracts.md §2 (CarrierState, InputState, Surface), §3 (terrain and body constants, DROP_*, PIT_JOLT, MUD_*), §6 move.ts
- src/rules/surface.ts (surfaceAt), src/rules/load.ts (loadRatio, loadFactor), src/rules/pieces.ts (nearestPiece)

## Change
- src/rules/move.ts:
  - slopeClass(deg, wet): too = wet ? WET_TOO_STEEP_DEG : TOO_STEEP_DEG; steep = wet ? WET_STEEP_DEG : STEEP_DEG;
    > too 'tooSteep', > steep 'steep', >= 8 'slow', else 'ok'. slopeFactor: ok 1, slow 1 - SLOPE_SLOW * (deg - 8),
    steep 0.4, tooSteep 0.
  - speedFor(surface, deg, r, mode, tired, wobble) = WALK_SPEED * surface.speed * slopeFactor(deg, surface.wetness > MUD_WET)
    * loadFactor(r) * (hurry HURRY_MUL, brace BRACE_MUL, walk 1) * (tired ? 0.5 : 1) * (wobble ? 0.8 : 1). No hurry when tired.
  - stepMove(sim, t, input, dt):
    - mode 'stepup': ease c.pos[1] from stepUp.from to stepUp.to over STEP_UP_T, then mode 'walk', stepUp null.
    - mode 'stumble': target speed 0.
    - target velocity = input.move * speedFor(surface here, slope along the move, r, mode, stamina <= 0, zone 'wobble');
      reach it with approachVelocity (4 m/s^2 up, 6 m/s^2 down; accel = signed change of speed / dt) and turn with
      turnToward (up to 4 rad/s, 2.5 when r > 1; returns yawRate). Export both (contracts §6): the party slice uses them.
    - next (x, z) clamped to the map. sNext = surfaceAt(next). Deep water: enteredDeep true, do not move.
      dh = sNext.height - current height: STEP_UP_MIN <= dh <= STEP_UP_MAX: step-up (refused, no move, when hands
      hold an item and dh > STEP_UP_HANDS_MAX) costing 2 stamina; dh > STEP_UP_MAX: blocked; dh < -DROP_JOLT_H: drop =
      -dh; a drop under DROP_FALL_H is a jolt: c.tilt[0] += 0.3 * max(r, 0.3); bigger drops are returned for stepWorld.
    - Moving uphill onto a 'tooSteep' cell (by slopeDeg, wet = wetness > MUD_WET): slide back to c.lastSafe, slid true.
    - Entering a pit (t.pitAt next, not here): c.tilt[0] += PIT_JOLT * max(r, 0.3), pit true.
    - Mud: standing still sinks c.sink by MUD_SINK/s up to MUD_SINK_MAX; moving halves speed while sink > 0.05 and
      sink decays 0.2/s. y = surface height - sink.
    - c.lastSafe = pos when the surface is not water and not tooSteep. c.respawn = a waypost piece's a within 2 m.
    - grade = rise per metre along the move. Return MoveResult.
- src/rules/move.test.ts (object-literal Terrain stubs with step and slope height functions).

## Done when
- Table test of speedFor: grass flat 1.6; longgrass 1.28; r 1.5 x0.75; brace x0.5; hurry x1.4; 15 deg x0.825; 25 deg
  dry steep x0.4; tired x0.5. slopeClass(30, false) 'steep', slopeClass(30, true) 'tooSteep'.
- A 0.3 m step-up unloaded is allowed; 0.4 m with an item in the hands is refused; walking off a 1.5 m ledge returns
  drop 1.5; a 30 deg wet slope slides back.

## Out of scope
Balance (R2), falls (R7), stepWorld.
~~~~

### R7 Falls and loose cargo

~~~~text
Epic: E1 Areas · Issue R7: falling, spilling and loose cargo
Depends on: E0
Agent: haiku-worker

## Goal
rules/fall.ts: the fall (spill the right slots, damage, chip), the fall-to-getup timers, deep-water falls, and loose
items that roll downhill, drift downstream, wash up, and can be picked up.

## Read first
- mechanics.md §2 "Fall" and "Drops"
- contracts.md §2 (LooseItem, CarrierState), §3 (FALL_*, GETUP_T, ROLL_SLOPE, DROP_*, WADE_MAX), §6 fall.ts
- src/rules/load.ts (takeItem, putFirstFit), src/rules/stamina.ts (addChip), src/rules/rng.ts

## Change
- src/rules/fall.ts:
  - spillSlots(h): h >= DROP_BIG_H all six; otherwise ['high', 'hookL', 'hookR', 'hands'].
  - startFall(sim, t, h): if sim.god: tilt 0, return 0. mode 'fall', modeT 0, fallFrom h, fallDir = [sign(tilt[0]) or 1,
    sign(tilt[1])], tilt and tiltVel 0, vel 0. Chips: 1, or 2 when h > DROP_BIG_H (addChip). world.stats.falls++.
    If c.hodOn: each stack in spillSlots: condition = max(0, condition - fragility * FALL_DMG); dropLoose 0.5-2 m
    downhill (downhill = -normal xz; random direction on flat ground), with vel = downhill * 1.0 when slopeDeg >
    ROLL_SLOPE. Return the number of items (sum of counts).
  - fallIntoWater: n = startFall(sim, t, 0); then move the carrier to c.respawn ?? c.lastSafe (y = heightAt). Return n.
  - stepFallModes(c, dt): 'fall' after FALL_T -> 'getup' (modeT 0); 'getup' after GETUP_T -> 'walk'.
  - stepLoose: per item not lost: water depth > 0.05: vel = current, pos += vel * dt, y = surfaceY; if it reaches
    z > MAP.maxZ - 2: lost = true, moved to the wash-up point (-6, heightAt, 58). On land: slopeDeg > ROLL_SLOPE rolls
    downhill (accel 2 m/s^2, max 3 m/s); otherwise vel decays (x0.9 per 1/60 s); y = heightAt.
  - looseNear: nearest within r. pickUpLoose: putFirstFit then remove; false if it does not fit. dropLoose: push
    { id: 'l' + 8 base-36 chars from rand(sim), stack, pos, vel [0, 0], lost false }.
- src/rules/fall.test.ts.

## Done when
- Tests: a fall from 0 spills high, hooks and hands but not low/mid; from 3.5 m everything; a clay jar (fragility 1)
  ends at condition 0.6; a chip is added; god mode spills nothing; a loose item on a 20 deg slope moves downhill; one
  in a current drifts and stops where depth falls under 0.05; fall -> getup -> walk after 2.1 s.

## Out of scope
Every other file.
~~~~

### R8 Weather and day

~~~~text
Epic: E1 Areas · Issue R8: day clock, weather spells, creek level and wind
Depends on: E0
Agent: haiku-worker

## Goal
rules/weather.ts: the 24-minute day with phases, deterministic spells per (seed, day) with day 1 scripted, the creek
lagging the rain, wind with height and gusts, and inserting a scripted spell.

## Read first
- mechanics.md §5; contracts.md §2 (Spell, EnvState, WorldState.weather), §3 (DAY_LEN, DAWN_END, DUSK_START,
  NIGHT_START, CREEK_RISE, RAIN_AVG_S, WIND_HEIGHT, WIND_MUL_MAX, WIND_EXPOSED, GUST_*), §6 weather.ts; src/rules/rng.ts

## Change
- src/rules/weather.ts:
  - dayPhase: < DAWN_END dawn, < DUSK_START day, < NIGHT_START dusk, else night. rainOf: drizzle 0.5, rain 1, else 0.
  - spellsForDay(seed, day): day 1 = clear 0-420, overcast 420-540, drizzle 540-780, overcast 780-900, clear 900-1440.
    Later days: nextRandom on { rng: seed * 7919 + day * 104729 }; spells of 180 + 300 r seconds, kind by weights clear
    0.4, overcast 0.25, drizzle 0.2, rain 0.15, covering 0..DAY_LEN with no gaps.
  - windForDay: day 1 [0.6 * PI, 0.3]; later [r * 2 PI, 0.15 + 0.6 r] from the same kind of seeded state.
  - spellAt: the spell with start <= clock < end, else the last.
  - initEnv(world): spell, rainNow, rain60 = rainNow, creekLevel = CREEK_RISE * rain60, wind vector
    [sin(dir) * s, cos(dir) * s], gust 0, nextGust 10, gustLeft 0, warned false, phase.
  - stepEnv(sim, t, dt): clock = min(DAY_LEN, clock + dt) (it stops at the end of the night); report a phase change and
    a spell change (new start); rain60 += (rainNow - rain60) * dt / RAIN_AVG_S; creekLevel. Gusts when strength > 0.3:
    nextGust counts down; at <= GUST_WARN and not warned report gustWarn once; at 0 start a gust of length
    U(GUST_LEN) and schedule the next in U(GUST_GAP) (rand(sim)); gust = sin(pi * progress) while it lasts. wind =
    direction * strength * (1 + GUST_GAIN * gust).
  - windAt(env, y, exposed) = env.wind * min(WIND_MUL_MAX, 1 + max(0, y - 0.5) / WIND_HEIGHT) * (exposed ? WIND_EXPOSED : 1).
  - scriptSpell(world, kind, from, dur): replace [from, min(DAY_LEN, from + dur)) with that spell, trimming or splitting
    the others; keep them sorted and gap-free.
- src/rules/weather.test.ts.

## Done when
- Tests: same (seed, day) gives the same spells; day 1 equals the script; spells cover the day with no gaps; after 60 s
  of rain from dry, creekLevel is 0.18 * (1 - e^-1) +- 0.01; windAt at y 16 exposed > at y 4 and <= 2.6 x env.wind;
  scriptSpell inserts a rain spell; the clock stops at DAY_LEN; gustWarn fires about 1 s before a gust.

## Out of scope
Wetness (R5), story scripting (R19).
~~~~

### R9 Placement: ground pieces

~~~~text
Epic: E1 Areas · Issue R9: placement rules for waypost, plank, plank bridge, stepping stones, path and shelter
Depends on: E0
Agent: haiku-worker

## Goal
rules/place.ts: the placement query, validatePlacement for every kind (dispatching line kinds to placeLines.ts), and
a default far end for spans, with a reason string that names the limit.

## Read first
- mechanics.md §6 (piece table, Ghost); contracts.md §3 (PLACE, PIECES), §6 place.ts and placeLines.ts
- E1-areas.md "Shared facts" (stones top height)

## Change
- src/rules/place.ts:
  - placeQuery(t, level): heightAt, slopeDeg, depthAt = t.waterAt(x, z, level).depth, inBounds = within t.bounds.
  - validatePlacement(kind, a, b, rot, q): snap a's x/z to PLACE.grid and y to q.heightAt; rot to PLACE.rotStep. For
    rope/ladder/ropeBridge/zip: b = b ?? defaultSpanEnd(...), return validateLine(kind, a, b, q). Otherwise:
    - waypost: in bounds, depth < 0.05 ("Not on water"), slope <= waySlopeDeg ("Too steep: 24 / 20°").
    - plank / plankBridge: b required (default if missing); horizontal span <= plankSpan / bridgeSpan
      ("Span too long: 2.6 / 2.2 m"); both ends dry ("Needs ground at both ends"); |ya - yb| <= plankDh / bridgeDh
      ("Ends too uneven: 0.7 / 0.5 m").
    - stones: |b - a| <= stonesLen ("Too long: 4.6 / 4 m"); max depth along 8 samples <= stonesDepth ("Water too deep:
      0.42 / 0.3 m"); some water (max depth > 0.03) ("Stepping stones go in water"); a.y and b.y = water surface
      (heightAt + depthAt) + 0.08.
    - path: b = a + PLACE.pathLen along rot (ignore the given b); slope atan(|dy| / 2) <= pathSlopeDeg ("Too steep for a
      path: 24 / 20°"); no water.
    - shelter: 9 samples over the 3 x 3 m square at a (rotated by rot): height spread <= shelterDh and no water, else
      "Needs 3 x 3 m flat ground".
    Numbers in reasons with one decimal for metres, whole numbers for degrees.
  - defaultSpanEnd(kind, a, rot, q): plank/plankBridge/stones: step 0.25 m along rot from 1 m to the kind's max and
    return the first end that validates, else a + dir * max / 2; path: a + dir * 2; rope a + dir * 4; ladder a + dir * 1;
    ropeBridge a + dir * 6; zip a + dir * 20 (y from heightAt); waypost, shelter: undefined.
- src/rules/place.test.ts (object-literal PlaceQuery stubs).

## Done when
- Tests: a pass and a fail for every rule above, with the exact reason text.

## Out of scope
placeLines.ts (R10), costs (R11).
~~~~

### R10 Placement: lines

~~~~text
Epic: E1 Areas · Issue R10: placement rules for rope line, ladder, rope bridge and zip line
Depends on: E0
Agent: haiku-worker

## Goal
rules/placeLines.ts: validateLine for the four line kinds.

## Read first
- mechanics.md §6 (rope line, ladder, rope bridge, zip line rows); world.md "The zip spot"
- contracts.md §3 (PLACE), §6 placeLines.ts (and PlaceQuery/PlaceResult in place.ts)

## Change
- src/rules/placeLines.ts: validateLine(kind, a, b, q) (a and b already have y on the ground; a = top / start):
  - rope: a.y > b.y; 3D length <= ropeLen ("Line too long: 9.2 / 8 m"); angle from horizontal <= ropeSlopeDeg
    ("Too steep: 74 / 70°"); both ends dry ("Needs ground at both ends").
  - ladder: rise a.y - b.y in [ladderMin, ladderMax] ("Ledge too low: 0.3 / 0.5 m", "Ledge too high: 3.4 / 3 m");
    horizontal offset <= 1.5 ("Ladder must lean on the ledge"); dry ends.
  - ropeBridge: horizontal span <= ropeBridgeSpan ("Span too long: 12.4 / 12 m"); |dy| <= ropeBridgeDh ("Ends too
    uneven: 2.3 / 2 m"); dry ends.
  - zip: a higher; horizontal in [zipMin, zipMax] ("Too short: 6.0 / 8 m", "Too long: 41.0 / 40 m"); drop fraction in
    [zipDropMin, zipDropMax] ("Drop too shallow: 3 / 5 %", "Drop too steep: 34 / 30 %"); the cable from a + 1.5 m to
    b + 1.5 m stays >= 0.8 m above q.heightAt at 24 samples, skipping 1 m at each end ("Line blocked").
  - Return { ok, reason ('' when ok), a, b }.
- src/rules/placeLines.test.ts.

## Done when
- Tests: the world.md zip (90, 13, -55) -> (55, 2.5, -40) passes on a flat-0 query that is below the cable; every
  fail reason above with its exact text.

## Out of scope
place.ts.
~~~~

### R11 Building

~~~~text
Epic: E1 Areas · Issue R11: building from carried materials
Depends on: E0
Agent: haiku-worker

## Goal
rules/build.ts: the build menu state from input counters, the ghost with its reason, paying from the hod, the build
timer, creating the piece, and repairing the old Post Path.

## Read first
- mechanics.md §6; contracts.md §2 (BuildState, Ghost, Piece, InputState.build), §3 (PIECES, PLACE, ITEMS,
  PATH_REPAIR_PER), §4 (`built`, `hammer` events), §6 build.ts, place.ts, pieces.ts (newPieceId)
- src/data/far-beds-1.level.json `data.postPath` (import the JSON for the stretch lines)

## Change
- src/rules/build.ts:
  - costOf(kind, h): PIECES[kind].cost, except path: { plank: 2 } if the hod has 2 planks, else { stone: 2 } if it has
    2 stones, else { plank: 2 }.
  - missingFor(kind, h): first missing material as "Need 1 more plank" / "Need 2 more ropes" (label lower case, plural
    with s), counting every slot including job cargo; null if affordable.
  - payCost(h, cost): remove the counts, non-job stacks first, then job stacks; false and no change if short.
  - makePiece(sim, kind, g): id newPieceId(sim), loc zoneAt(a), a/b/rot from g, msg = sim build msg for wayposts,
    variant 'boardwalk' or 'flags' for paths (from the cost paid), wear PIECES[kind].wear, builtDay world.day, by sim.me,
    origin 'mine', tips 0, locker [] for shelters.
  - stepBuild(sim, t, input, dt, bus) with ib = input.build and b = sim.build (ack counters in b.ack):
    open counter toggles b.open (closing clears ghost/kind and stops a build); cancel closes; rotate adds
    PLACE.rotStep to b.rot. While open: b.kind = ib.kind; if kind: a = ib.aim ?? 2 m (PLACE.ahead) along the facing;
    paths snap a to the far end b of a 'path' piece within PLACE.chainSnap (taking its rot); res = validatePlacement(kind,
    a, ib.aimB ?? undefined, b.rot, placeQuery(t, env.creekLevel)); miss = missingFor; far = carrier more than 6 m from
    res.a; ghost = { kind, a, b, rot, ok: res.ok && !miss && !far, reason: res.ok ? (miss ?? (far ? 'Too far away' : '')) : res.reason, cost }.
    Confirm with ghost ok and no build running: progress 0, emit hammer on. While progress >= 0: progress += dt; at
    PIECES[kind].buildT: payCost, push makePiece, stats.built++, emit built { piece }, emit hammer off, progress -1.
    A path built within 1.5 m of a Post Path stretch's middle third raises world.pathRepair[id] by PATH_REPAIR_PER (cap 1).
    Remember ib.msg for wayposts.
- src/rules/build.test.ts (newSim from ./save, flat object-literal Terrain, createBus).

## Done when
- Tests: path cost picks stones when there are no planks; missingFor text; payCost prefers non-job planks; open,
  select plank, aim, confirm, then 1.5 s later one piece exists, one plank left the hod and `built` fired; an invalid
  ghost never builds; a path on bank1's middle raises pathRepair.bank1 to 0.5.

## Out of scope
Placement rules (R9, R10), views and UI.
~~~~

### R12 Pieces: decks, wear, tips

~~~~text
Epic: E1 Areas · Issue R12: walking on pieces, wear and weathering, hat-tips, repair and salvage
Depends on: E0
Agent: haiku-worker

## Goal
rules/pieces.ts per mechanics §6 (Wear, Hat-tips).

## Read first
- mechanics.md §6 (table and the Wear / Hat-tips bullets); contracts.md §2 (Piece), §3 (PIECES, WEAR_*, REPAIR_FRAC,
  SALVAGE_FRAC, TIP_WELL_LOVED, PRICES), §6 pieces.ts
- E1-areas.md "Shared facts" (piece decks)
- src/rules/load.ts (putFirstFit, takeItem), src/rules/fall.ts (dropLoose), src/rules/rng.ts

## Change
- src/rules/pieces.ts:
  - pieceDeckAt(pieces, x, z, level): over plank, plankBridge, ropeBridge, path, stones (not broken): project onto
    a->b (t in [0, 1]); inside the half width (stones: within 0.45 of one of the three stone centres) the deck y per
    Shared facts; return the highest, else null.
  - wearOnUse: wear -= WEAR_USE0 + WEAR_USE_R * r (min 0). wearStage: 0 broken -> 2; <= 50 % -> 1; else 0. isBroken: wear <= 0.
  - weatherDay(world, rainy): wear -= weathering * (rainy ? 2 : 1) * (tips >= TIP_WELL_LOVED ? 0.5 : 1).
  - tipPiece(world, id, by): 'me': once per day (tippedDay); 'npc': once per day (npcTippedDay); tips++; when by is
    'npc' and origin 'mine', world.stats.tipsGot++. Returns whether it counted.
  - nearestPiece: distance to the a->b segment (or a). piecePath: 9 points a->b (ropeBridge with its sag).
  - repairPiece: worn or broken; take one of the piece's cheapest cost material (by PRICES) from the hod; wear +=
    max * REPAIR_FRAC (cap max). salvagePiece: broken only; give floor(count * SALVAGE_FRAC) of each cost material
    (at least 1 of the first) to the hod or drop it at the piece; remove the piece.
  - newPieceId: 'p' + 8 base-36 chars from rand(sim).
- src/rules/pieces.test.ts.

## Done when
- Tests: deck heights on a plank and the sag of a rope bridge; a stone deck only on the stones; wear per use with
  r 1 is 0.3; stages at 100 %, 40 %, 0; rainy weathering doubles, well-loved halves; tip once per day per side;
  repair adds 50 %; salvaging a broken ladder gives 1 plank.

## Out of scope
Every other file.
~~~~

### R13 Climb, zip, haul

~~~~text
Epic: E1 Areas · Issue R13: ladders, rope lines, zip lines and hauling
Depends on: E0
Agent: haiku-worker

## Goal
rules/climb.ts: start and step climbing (ladder, rope up/down), riding a zip line, and hauling cargo up a rope line.

## Read first
- mechanics.md §6 (rope line, ladder, zip rows), world.md D4 (hauling); contracts.md §2 (ClimbInfo, CarrierMode),
  §3 (LADDER_MAX_R, CLIMB_SPEED, ZIP_*, HAUL_T, CLIMB_R), §4 (zipArrived, pieceUsed), §6 climb.ts
- src/rules/load.ts (loadRatio, hodMass), src/rules/pieces.ts (wearOnUse, isBroken), src/rules/fall.ts (looseNear)

## Change
- src/rules/climb.ts:
  - canClimb(sim, p): broken "Broken"; ladder with loadRatio > LADDER_MAX_R "Too heavy for the ladder: 1.4 / 1.2";
    ladder or rope or zip with something in the hands "Hands must be free"; else null.
  - startClimb: ladder or rope; nearer a (the top) climbs down (ladder kind 1 from a to b, rope kind 3), nearer b
    climbs up (ladder 1, rope 2); speed = CLIMB_SPEED / length (t per second); mode 'climb'; face the piece.
  - startZip: carrier near a: mode 'zip', climb { kind 4, from a + 1.4 up, to b + 1.4 up, t 0, speed 0 }.
  - startHaul: rope, carrier near a, a loose item within 2 m of b: mode 'haul', modeT 0, climb { kind 2, from b, to a }.
  - stepClimb: climb: t += speed * dt while |input.move| > 0.3; pos = lerp(from, to, t); at t >= 1 step off 0.6 m
    onto the end, mode 'walk', wearOnUse, emit pieceUsed { by: 'me' }. zip: v += ZIP_ACCEL * dt up to zipSpeed(r);
    moving against the line (dot(input.move, dir) < -0.3) brakes at 2 * ZIP_ACCEL (min 1 m/s); t += v / length * dt;
    at 1: land 1 m past b on the ground, mode 'walk', emit zipArrived { mass: hodMass }, pieceUsed, wear. haul: after
    HAUL_T move the item at b to beside the carrier at a, mode 'walk', pieceUsed, wear.
  - zipSpeed(r) = ZIP_SPEED0 + ZIP_SPEED_R * r.
- src/rules/climb.test.ts.

## Done when
- Tests: the ladder refuses r 1.3 and accepts r 1.0; climbing a 2 m ladder takes about 2 / CLIMB_SPEED s; a 38 m zip
  reaches the far end and emits zipArrived; with r 1 it arrives sooner than with r 0; a haul moves the item after 4 s.

## Out of scope
Every other file.
~~~~

### R14 Jobs

~~~~text
Epic: E1 Areas · Issue R14: taking and delivering jobs, grades, pay and trust
Depends on: E0
Agent: haiku-worker

## Goal
rules/jobs.ts per mechanics §7.

## Read first
- mechanics.md §7, world.md D2 ("Half a bridge" grading); contracts.md §2 (JobDef, WorldState.jobs/trust/stats),
  §3 (JOBS, GRADE_MUL, TRUST_GAIN, TRUST, HAT_OFF_COND, MANY_THANKS_COND, LOST_MUL, DUSK_START, DELIVER_R,
  INTERACT_R), §4 (DeliveryReport), §5 (PLACES), §6 jobs.ts
- src/rules/load.ts (autoPack, allStacks, takeItem), src/rules/fall.ts (dropLoose)

## Change
- src/rules/jobs.ts:
  - availableJobs: not done, not active, requires done (or null).
  - jobAtGiver(world, x, z): with no active job, the first available job whose giverAt is within 3 m.
  - takeJob(sim, t, id): "Finish your delivery first" when one is active; "Not available" otherwise unavailable. Make
    the cargo stacks (condition 1, soak 0, jobId id), autoPack them together with the hod's stacks; items left over are
    dropped at the feet (dropLoose). jobs.active = id, takenAt = clock, takenDay = day. null.
  - canDeliverHere(sim, x, z): the active job if its receiverAt is within DELIVER_R; else a done job whose cargo is
    still in the hod and whose receiverAt is within DELIVER_R (a lost-parcel return); else null.
  - gradeFor(cond, onTime, short, ruined): ruined -> thanks; cond >= HAT_OFF_COND and onTime -> hatOff; cond >=
    MANY_THANKS_COND or cond >= HAT_OFF_COND (late) -> manyThanks; else thanks; short caps at manyThanks.
  - deliver(sim, id): take every stack with that jobId from the hod (0 -> null). Effective condition: paper with soak
    > 1 counts 0. condition = count-weighted mean; soakMax; elapsed = (day - takenDay) * DAY_LEN + clock - takenAt;
    onTime = par 'dusk' ? (same day and clock <= DUSK_START) : elapsed <= par. A done job (lost return): grade
    manyThanks, acorns round(base * LOST_MUL * delivered / expected), lostReturn true, no trust change. Otherwise grade,
    acorns = round(base * GRADE_MUL[grade] * delivered / expected), trust[to] = trustAfter, done[id] = grade, active
    null, stats.acorns += acorns, stats.delivered++. Return the full DeliveryReport (ms = elapsed * 1000).
  - trustAfter(trust, g) = min(TRUST.max, max(TRUST.lit, trust + TRUST_GAIN[g])).
- src/rules/jobs.test.ts.

## Done when
- Tests: the grade table of mechanics §7; delivering 2 of 4 planks on time in perfect condition is manyThanks with
  half pay; a soaked letter makes the delivery thanks; trust 0 + thanks -> 1 ("joined the Post"); D5 after DUSK_START
  is late; takeJob refuses a second job; a lost-parcel return pays LOST_MUL.

## Out of scope
Story effects of deliveries (R19), the UI.
~~~~

### R15 Economy

~~~~text
Epic: E1 Areas · Issue R15: prices, stalls, the oilcloth and the Pothouse ration
Depends on: E0
Agent: haiku-worker

## Goal
rules/economy.ts per mechanics §8. Acorns themselves live in @lawn/oakcount; the app spends them, these rules decide.

## Read first
- mechanics.md §8; contracts.md §3 (PRICES, OILCLOTH_PRICE, RATION, STALLS, TRUST, INTERACT_R), §5 (PLACES,
  SETTLEMENTS), §6 economy.ts
- src/rules/load.ts (putFirstFit), src/rules/fall.ts (dropLoose)

## Change
- src/rules/economy.ts:
  - priceOf: oilcloth OILCLOTH_PRICE, else PRICES[kind]?.price ?? 0.
  - stallKinds(world, at): pothouse always STALLS.pothouse; others STALLS[at] when trust[at] >= TRUST.stall, else [].
  - canBuy(sim, at, kind, acorns): not sold -> trust < TRUST.stall ? "Opens at Trust 2" : "Not sold here"; oilcloth
    already owned (world.story.oilclothOwned) -> "You have one"; acorns < price -> "Not enough acorns"; the goods do not
    fit (try putFirstFit on a copy of the hod) -> "No room in the hod"; else null.
  - buy(sim, kind): oilcloth -> story.oilclothOwned = 1 and c.oilcloth = true; else put PRICES[kind].count of it with
    putFirstFit. Return success.
  - claimRation(sim, t): within INTERACT_R + 1 of PLACES.ration and rationDay !== day: the RATION stacks, each into the
    hod or dropped at the feet; rationDay = day; return them. Else null.
- src/rules/economy.test.ts.

## Done when
- Tests: the Spillford stall is closed at Trust 1 and open at 2; prices; oilcloth once; the ration once per day.

## Out of scope
The stall UI (U7), spending acorns (main.ts).
~~~~

### R16 Interaction

~~~~text
Epic: E1 Areas · Issue R16: the context action and setting cargo down
Depends on: E0
Agent: haiku-worker

## Goal
rules/interact.ts: what Interact does here (one prompt, by priority), doing it, and Set down / pick up.

## Read first
- README.md "Controls" (Interact names the action; long-press = set down), mechanics.md §6-§7
- contracts.md §2 (Prompt, PromptAction), §3 (INTERACT_R, PICKUP_R, CLIMB_R, TRUST), §4 (events), §5 (PLACES,
  SETTLEMENTS, settlementAt, NPC_HOME), §6 jobs.ts, climb.ts, pieces.ts, economy.ts, fall.ts, story.ts signatures
- E1-areas.md "Shared facts" (line keys)

## Change
- src/rules/interact.ts:
  - promptFor(sim, t), first match: deliver (canDeliverHere) "Deliver"; takeJob (jobAtGiver) "Take job"; pickUp
    (looseNear PICKUP_R) "Pick up"; zip (a zip whose a is within CLIMB_R + 0.5) "Ride"; haul (a rope line's top within
    CLIMB_R with a loose item at its foot) "Haul"; climb (a ladder/rope end within CLIMB_R and canClimb null) "Climb" or
    "Climb down"; rest (within 2 m of PLACES.pothouseRest or of a shelter piece that is not broken) "Rest"; tip (a
    'shared' piece within INTERACT_R not tipped today) "Tip hat"; repair (a piece within INTERACT_R at wearStage >= 1
    with material for it) "Repair", else salvage (broken) "Salvage"; ration (near PLACES.ration, not claimed today)
    "Take ration"; stall (near the settlement's stall place, stallKinds not empty) "Buy"; talk (a visible NPC within
    INTERACT_R) "Talk". target = the job/piece/item/settlement/npc id.
  - doInteract(sim, t, bus): recompute the prompt and do it: deliver -> deliver(), emit delivered and say
    { who: receiver, key: `${id}.${grade}` } (plus say d2.short when short); takeJob -> emit openPanel { panel: 'jobs',
    at: JOBS[id].from } and, when the job has a giver, say `${id}.offer`; pickUp -> pickUpLoose, emit pickedUp;
    zip/climb/haul -> startZip/startClimb/startHaul; rest -> restAndNewDay(sim, t, bus); tip -> tipPiece(.., 'me') and
    emit tipped { by: 'me' }; repair/salvage; ration -> claimRation and say burnet.ration; stall -> openPanel
    { panel: 'stall', at }; talk -> say `${npc}.talk`, except Cress: cress.dry / cress.rising / cress.high by
    env.creekLevel (< 0.05, < 0.12, else) and Nettle: nettle.morning.
  - doSetDown(sim, t, bus): an item in the hands -> drop it 0.6 m ahead (dropLoose); else hod on -> hodOn false, mode
    'sit'; else (sitting) -> hodOn true, mode 'walk'.
- src/rules/interact.test.ts (newSim, flat Terrain stub, createBus, spy on emitted events).

## Done when
- Tests: near Burnet at the start the prompt is takeJob d1; with d1 active and the carrier at Plantain it is deliver and
  doInteract emits delivered and say 'd1.hatOff'; a loose item beside the gnome gives pickUp; setDown toggles sit and back.

## Out of scope
The functions it calls (other R issues), the UI.
~~~~

### R17 NPCs

~~~~text
Epic: E1 Areas · Issue R17: settlement gnomes, Pip walking your bridges, the voice over the fence
Depends on: E0
Agent: haiku-worker

## Goal
rules/npcs.ts: where each gnome stands and walks, Nettle only in the morning, Comfrey moving up after D3, Pip crossing
the player's pieces near Spillford and tipping its hat, and Foreman Yarrow's one line over the fence on day 1.

## Read first
- world.md "Gnomes" tables; mechanics.md §6 (Hat-tips: settlement gnomes tip your pieces)
- contracts.md §2 (NpcState), §4 (pieceUsed, tipped, say), §5 (PLACES, NPC_HOME, SETTLEMENTS), §6 npcs.ts, pieces.ts

## Change
- src/rules/npcs.ts:
  - initNpcs(world): one NpcState per GnomeId except yarrow, at PLACES[NPC_HOME[id]] (Comfrey at comfreyTop once d3
    is done); route [home]; Pip's route loops [pip, (36, 0), (31, -4), (26, 4)]; visible true (Nettle only while
    clock < 300).
  - stepNpcs(sim, t, dt, bus): visibility; Comfrey moves to comfreyTop when d3 is done; walkers follow their route at
    0.9 m/s waiting 2-4 s (rand) at each point; y = deck height (pieceDeckAt) or heightAt; facing toward travel.
    Every 30 s Pip looks for a 'mine' walkable piece (plank, plankBridge, ropeBridge, path, stones; not broken) within
    25 m of Spillford not npc-tipped today: his route becomes home -> a -> b -> home; crossing its midpoint calls
    wearOnUse(p, 0), emits pieceUsed { by: 'npc' }, and tipPiece(.., 'npc') then emits tipped { by: 'npc' } if counted.
    Day 1, first time the carrier is within 15 m of the Bare Patch fence (x < -131): say { who: 'yarrow', key:
    'yarrow.fence' }, story.yarrowHeard = 1.
- src/rules/npcs.test.ts.

## Done when
- Tests: a 'mine' plank 10 m from Spillford gets crossed by Pip within 90 s of sim time with one tipped { by: 'npc' }
  and stats.tipsGot 1, and not again that day; Nettle is hidden after clock 300; Comfrey stands at comfreyTop once d3 is done.

## Out of scope
The NPC view (V11).
~~~~

### R18 Save and merge

~~~~text
Epic: E1 Areas · Issue R18: save, load, validate and merge the world
Depends on: E0
Agent: haiku-worker

## Goal
rules/save.ts: the WorldState round-trips as compact JSON under 64 KB, invalid pieces are dropped on load, and two
worlds merge deterministically (for the cloud slot in E2).

## Read first
- mechanics.md §9; contracts.md §2 (WorldState), §6 save.ts (keep newWorld and newSim as they are), place.ts
  (placeQuery, validatePlacement); src/rules/save.ts as E0 left it

## Change
- src/rules/save.ts:
  - saveWorld(sim): copy carrier pos/stamina/weariness/chips/hod/oilcloth into world.carrier, then JSON with wetness
    written as integers Math.round(w * 20).
  - loadWorld(text, t): null for null, bad JSON or v !== 1; wetness / 20 (reset to emptyWetness() if the length is
    wrong); fill any missing field from newWorld(seed); drop pieces where validatePlacement(kind, a, b, rot,
    placeQuery(t, 0)).ok is false.
  - mergeWorlds(local, remote): base = the one with the larger day * DAY_LEN + clock (local on a tie); pieces = union
    by id (base's copy when both have it, tips = max of both); jobs.done = per job the better grade (hatOff >
    manyThanks > thanks); trust = max per settlement; everything else from base. Pure, deterministic, idempotent.
- src/rules/save.test.ts.

## Done when
- Tests: save -> load round-trips (deep equal apart from wetness quantising); a world with 40 pieces and 30 loose items
  saves under 64 KB; a piece floating in the air is dropped on load (use a terrain stub); merge keeps pieces from both
  sides, tips max, and merge(a, merge(a, b)) equals merge(a, b).

## Out of scope
The cloud slot itself (E2.2).
~~~~

### R19 Story and the day

~~~~text
Epic: E1 Areas · Issue R19: day-1 script, Spillford's bridge, resting into a new day
Depends on: E0
Agent: haiku-worker

## Goal
rules/story.ts: the story hooks that make the slice's day 1 play as written (rain at the start of D2, a clear dusk
with a crosswind for D5), Spillford building its own bridge the morning after a full D2, and resting.

## Read first
- world.md D2, D5 and "Day 1 of the slice"; mechanics.md §5 (Weather), §3 (rest), §6 (weathering per day)
- contracts.md §2, §4 (rested, say), §6 story.ts, weather.ts (scriptSpell, spellsForDay, windForDay, initEnv),
  stamina.ts (restCarrier), pieces.ts (weatherDay)
- E1-areas.md "Shared facts" (line keys)

## Change
- src/rules/story.ts:
  - onJobTaken(sim, id, bus): day 1 and d2 (once, story.d2Rain): scriptSpell(world, 'rain', clock, 240). Day 1 and d5:
    scriptSpell(world, 'clear', clock, DAY_LEN - clock); world.weather.wind = [PI / 2, 0.55] (blowing east, from the
    Soaks); sim.env = initEnv(world); say { who: 'comfrey', key: 'comfrey.wind' }.
  - onDelivered(sim, r, bus): d2 delivered in full (r.delivered === r.expected): story.spillfordBridge = day + 1.
  - slicePieces(world): when story.spillfordBridge is set and day >= it and no piece 'spillford-bridge' exists:
    [{ id: 'spillford-bridge', kind: 'plankBridge', loc: 'spillford', a: [-3.5, 0, 8], b: [1.5, 0, 8], rot: PI / 2,
    wear: 80, builtDay: day, by: { id: 'spillford', name: 'Spillford' }, origin: 'shared', tips: 0 }]; else [].
  - restAndNewDay(sim, t, bus): restCarrier; rainy = any rain or drizzle spell today; weatherDay(world, rainy); day++;
    clock 0; spells = spellsForDay(seed, day); wind = windForDay(seed, day); sim.env = initEnv(world); add
    slicePieces (with a.y/b.y = heightAt) and, if one was added, say { who: 'sorrel', key: 'd2.bridge' }; mode 'walk';
    emit rested { day }.
- src/rules/story.test.ts.

## Done when
- Tests: taking d2 on day 1 puts rain in the spells from that clock for 240 s; taking d5 on day 1 makes the rest of
  the day clear with wind [PI/2, 0.55]; after a full d2 and a rest the bridge piece exists, after a short d2 it does
  not; resting advances the day, clears weariness and weathers pieces.

## Out of scope
Every other file.
~~~~

---

## Walk

### A1 Walk signals

~~~~text
Epic: E1 Areas · Issue A1: toSignals, the one seam between the simulation and the walk layer
Depends on: E0
Agent: haiku-worker

## Goal
walk/signals.ts `toSignals(sim, t)` fills every WalkSignals field from the simulation as plain numbers.

## Read first
- docs/design/homeward-gnome/walk-and-animation.md "Signals"; contracts.md §8 (WalkSignals, each field's meaning), §2
  (CarrierState, MODE_CODE)
- src/rules/surface.ts, load.ts (loadRatio, stackHeight), weather.ts (windAt), pieces.ts (pieceDeckAt) signatures

## Change
- src/walk/signals.ts: toSignals(sim, t): with f = (sin facing, cos facing), left = (cos facing, -sin facing):
  speed = |vel xz|; fwd = clamp(dot(vel, f) / WALK_SPEED, -1, 1); yawRate; load = c.hodOn ? loadRatio : 0; loadHigh =
  stackHeight; front/handsFree from the hands slot; tilt; stumble = mode 'stumble' ? min(1, stumbleT / STUMBLE_T) : 0;
  groundL/groundR = 3 samples each (along -0.3, 0, +0.3 m; left line +0.1 m along `left`, right line -0.1 m) of the
  ground height (deck if any) minus c.pos[1]; slope = t.slopeAt; terrain/depth/bump/slip from surfaceAt; sink;
  brace/hurry 0/1; climb = climb.kind for 'climb', 4 for 'zip', 5 for 'haul', else 0; climbPhase = climb ladders: (t *
  length / 0.3) % 1, haul: (modeT / HAUL_T * 8) % 1, else 0; wind = windAt in the gnome's frame [dot(w, right), dot(w,
  f)] with right = -left; stamina / 100; mode = MODE_CODE; modeT; fallDir; stepUp = to - from or 0; pos; vel [x, z];
  facing; bridgeRoll = on a ropeBridge deck: env.wind[0] * 0.05 + tilt[1] * 0.3, else 0.
- src/walk/signals.test.ts.

## Done when
- Tests: every number finite, arrays of the right lengths; walking uphill on a slope stub gives groundL[2] > groundL[0].

## Out of scope
The gait and poses.
~~~~

### A2 Gait

~~~~text
Epic: E1 Areas · Issue A2: the gait: stride from speed, planted feet, fake knees, bob and hip hike
Depends on: E0
Agent: haiku-worker

## Goal
walk/gait.ts `solveGait` gives the legs, lift and hip hike for a semi-realistic loaded walk on rigid legs, with feet
that do not slide.

## Read first
- walk-and-animation.md "The rig", "The gait" (Stride from speed, Planted feet, Fake knees), "Ground types", "Tests"
- contracts.md §8 (WalkSignals, GaitOut, state key prefix g_, st.landed), §3 walk tuning block and HIP_H
- packages/procedural/README.md (stepSpring)

## Change
- src/walk/gait.ts: solveGait(dt, s, st):
  - f = clamp(STEP_F0 + STEP_FK * speed, STEP_F_MIN, STEP_F_MAX) * (1 + STEP_F_LOAD * load). Stride multipliers: mud
    (terrain 3) MUD_STRIDE, rock/moss (5, 6) 0.85, brace 0.6, depth > 0.15 0.7, stamina < 0.25 0.8. s = speed / f * mul.
    alpha = asin(clamp(s / (2 * HIP_H), 0, ALPHA_SIN_MAX)).
  - Under SETTLE_SPEED: ease the phase to the nearest double stance and the legs to 0 (no shuffle); lift 0.
  - Phase g_phase += f / 2 * dt (mod 1); left at phase, right at phase + 0.5. Stance share STANCE (STANCE_LOADED when
    load > 0.5). In swing (u = swing progress) x goes from +alpha to -alpha with smoothstep(u), splayed out
    SWING_SPLAY (left z +, right z -). In stance the foot is pinned: when a leg enters stance store its world foot
    point g_footLx/z (pos + facing dir * HIP_H * tan(alpha)); each frame x = atan2(-along, HIP_H) where along =
    dot(foot - pos, facing dir) (foot ahead -> negative x), clamped to +-(alpha + 0.3). Entering stance sets
    `landed` (1 left, 2 right) and st.landed; else st.landed = 0.
  - Bob: lift = -HIP_H * (1 - cos(x of the stance leg)) * (1 - min(0.95, BOB_FLATTEN + BOB_FLATTEN_LOAD * load
    (+0.2 on rock/moss))).
  - Uneven ground: gL, gR = ground under each planted foot (interpolate the 3 samples at its along offset); lift +=
    min(gL, gR); dh = |gL - gR|; thk = acos(clamp(1 - dh / HIP_H, cos(KNEE_MAX), 1)); the higher leg: x -= thk when its
    foot is ahead, else splay z out by thk. Side slope: the uphill leg splays out by |slope[1]| / 2.
  - Hip hike: hike = (HIP_HIKE + HIP_HIKE_LOAD * load) * (bump > 0.25 ? 1.5 : 1) * sin(pi * swing progress), positive
    (roll right) while the left leg swings, negative while the right swings.
  - Mud: delay lift-off by MUD_STICK (keep the stance pin) then overshoot the swing by 0.15 * sin(pi * u).
- src/walk/gait.test.ts (pure; simulate pos advancing along +z at constant speed with facing 0).

## Done when
- Tests: over one stance on flat ground at 1.2 m/s the implied foot world point (pos along + HIP_H * tan(-x)) moves
  < 1 cm; with groundL all 0.1 and groundR 0 the left leg's vertical reach HIP_H * cos(x) is within 1 cm of HIP_H -
  0.1 at a stance frame, and no |x| exceeds alpha + KNEE_MAX; at speed 0 the legs settle to 0 within 1 s; all outputs
  finite.

## Out of scope
Arms and body (A3), special modes (A4).
~~~~

### A3 Upper body and arm clearance

~~~~text
Epic: E1 Areas · Issue A3: lean, body roll and the arm poses, with the arm clearance clamp
Depends on: E0
Agent: haiku-worker

## Goal
walk/upper.ts `solveUpper` gives the body lean/roll and both arms for every carry situation; walk/armClear.ts keeps
rigid arms out of the torso.

## Read first
- walk-and-animation.md "Lean from load and slope", "Arms" table, "Tests"
- contracts.md §8 (UpperOut, GaitOut, state prefix u_), §3 (LEAN_*, ARM_SWING*, STRAP_*, FRONT_*, WOBBLE, STUMBLE, WALK_SPEED)
- games/gnome-theft-auto/src/anim/armClear.ts (the rule to port; do not import from that game)

## Change
- src/walk/upper.ts: solveUpper(dt, s, st, g):
  - posture rx target = LEAN_LOAD * load * (front ? -0.4 : 1) + LEAN_UP * max(0, slope[0]) - LEAN_DOWN * max(0, -slope[0])
    + LEAN_SPEED * speed / WALK_SPEED + (hurry 0.06) + (stamina < 0.25: 0.05 + 0.03 * sin(4 pi * g.phase)); follow it
    with stepSpring (rate 10, damping 0.9, max 1/120) in u_rx/u_rxv; body x = spring value + tilt[0] (the balance
    state shown as it is). body z = tilt[1] + slope[1] / 2 + g.hike + bridgeRoll. body y 0.
  - Arms ([x, 0, z]; left out = +z, right out = -z). swing k = ARM_SWING (x1.5 hurry, x0.5 tired):
    unloaded hands free: armL x = k * g.legR[0], armR x = k * g.legL[0], z out 0.05;
    back load hands free (load > 0.05): x = STRAP_X + the swing x (1 - ARM_SWING_LOAD * min(1, load)), z inward STRAP_Z;
    front carry: both x FRONT_X + 0.03 * sin(4 pi * g.phase), z inward FRONT_Z;
    brace: x -0.2, z out 0.35; wading (depth > 0.15): x -0.7, z out 0.45;
    wobble (|tilt[1]| > WOBBLE, hands free): the high side's arm (left when tilt[1] > 0) z out up to 1.2 *
    min(1, (|tilt[1]| - WOBBLE) / (STUMBLE - WOBBLE)).
    Finally z = clampArmZ(left, x, 0, z) for each arm.
- src/walk/armClear.ts: port armPenetration and clampArmZ without three.js: rotate the arm sample points by Euler XYZ
  by hand (apply Rz, then Ry, then Rx to the point); torso top 0.18, bottom 0.24, y0 0.29, y1 0.67; shoulder y 0.62;
  local const ARM_X = 0.30 (packages/gnome model.ts); same sample grid and 8-step bisection as GTA's.
- src/walk/upper.test.ts.

## Done when
- Tests: body x with a 20 kg back load (load 1.33) > unloaded > with a front carry; with a back load the clamped arms
  have armPenetration <= 0.001 for both arms over a whole gait cycle; all outputs finite.

## Out of scope
Legs (A2), special modes (A4).
~~~~

### A4 Special poses

~~~~text
Epic: E1 Areas · Issue A4: step-up, stumble, fall and get-up, climbing, zip, haul, sitting and resting poses
Depends on: E0
Agent: haiku-worker

## Goal
walk/special.ts `solveSpecial` returns the final pose: the walk (gait + upper) in normal modes, and the special pose
for every other mode, blended in over 0.2 s.

## Read first
- walk-and-animation.md "Step-up", "Climbing and lines", "Falls and getting up", "Setting cargo down, resting", "Arms" (stumble row)
- contracts.md §8 (Part, GaitOut, UpperOut, mode codes in §2 MODE_CODE, state prefix s_), §3 (STEP_UP_T, FALL_T, GETUP_T, HAUL_T)
- packages/procedural/README.md (blendPose, stepSpring)

## Change
- src/walk/special.ts: solveSpecial(dt, s, st, g, u) by s.mode:
  - 0 walk: { legL: g.legL, legR: g.legR, armL: u.armL, armR: u.armR, body: u.body, lift: g.lift }.
  - 1 stepup: leading leg x -1.1, trailing leg 0; body x u.body[0] + 0.25 (0.35 with load > 0.3); arms x -0.8 when
    hands free; lift 0 (the sim raises pos).
  - 2 stumble: windmill: arms x = -1.5 + 1.2 sin(8 pi t) in opposite phase, z out 0.9; legs 0 with z out 0.1; body u.body.
  - 3 fall: k = smoothstep(modeT / FALL_T): if |fallDir[0]| >= |fallDir[1]|, body x = fallDir[0] * 1.57 * k, else
    body z = fallDir[1] * 1.4 * k; lift -0.2 k; arms out z 1.2.
  - 4 getup: keyframes over GETUP_T: lying (as fall end) -> 0.4 s sitting (body 0, legs x -1.57, lift -0.26) -> hold to
    1.0 s -> standing at 1.6 s, with blendPose between them.
  - 5 climb: climb 1 ladder: body x -0.05; arms alternate x -2.6 / -2.1 and legs -0.6 / -0.15 by climbPhase; climb 2 rope
    up: body x -0.35, arms x -1.5 +- 0.25 alternating, legs = gait legs at half stride; climb 3 rope down: same lean,
    legs reversed.
  - 6 zip: arms x -2.9, z 0; legs x -0.3 together; body x from a spring on the speed change (stop swings forward then settles).
  - 7 haul: legs z out 0.1; arms x from -1.6 to -0.4 over each 0.5 s stroke (climbPhase); body x +-0.15 with the stroke.
  - 8 sit: legs x -1.57, lift -0.26, arms x 0.5. 9 rest: sit, then body x -1.57 and lift 0.24 over 1.5 s.
  - Mode changes blend from the previous pose to the new one over 0.2 s (blendPose; keep the previous pose numbers in
    st as s_ keys).
- src/walk/special.test.ts.

## Done when
- Tests: for every mode 0-9 over 2 s of steps: every value finite, every angle within +-pi, |lift| <= 0.6, and only the
  five parts plus lift are present.

## Out of scope
Gait (A2), upper (A3), the three.js binding (V10).
~~~~

---

## View

### V1 Sky and light

~~~~text
Epic: E1 Areas · Issue V1: lights, sky colour, fog, dawn, dusk and night
Depends on: E0
Agent: haiku-worker
Port: 5231

## Goal
view/sky.ts lights the world and colours the sky and fog by day phase and weather: dusk visibly warmer and darker,
night dark blue, rain grey and close.

## Read first
- mechanics.md §5 (day phases), README "Fantasy" (rain, lantern at dusk); contracts.md §9 (ViewCtx), §2 (EnvState), §3 (DAY_LEN etc.)

## Change
- src/view/sky.ts: createSky(v): HemisphereLight (sky 0xbfd9ff, ground 0x5a6b3a, 0.8) and a DirectionalLight sun with
  shadows (map 2048, 1024 at quality 0; shadow camera +-40 m around the carrier; sun position = carrier + an offset
  that swings east to west with the clock; target follows the carrier). scene.background (a THREE.Color) and
  THREE.Fog (near 60, far 260). Target colours: dawn sky 0xf4c9a0 sun 0xffc58a x1.4; day 0xa9cbe8 / 0xfff3e0 x2.2;
  dusk 0xe89a6a / 0xff9a5a x1.2; night 0x1c2438 / 0x6a7bb0 x0.25. Overcast: sky toward 0xa7aeb5 by 0.6, sun x0.5;
  drizzle/rain: sky toward 0x8d969e by 0.8, sun x0.35, fog far x0.5. Ease all of them toward the target (1 s time constant).

## Done when
- Common checks; screenshots at `?nosave&clock=600`, `&clock=1200` (dusk warmer) and `&clock=1350` (night) and
  `&rain=1` look as described.

## Out of scope
Rain particles (F3), the ground's own tint (V2).
~~~~

### V2 Ground mesh

~~~~text
Epic: E1 Areas · Issue V2: the ground mesh, coloured by type and darkened by wetness
Depends on: E0
Agent: haiku-worker
Port: 5232

## Goal
view/ground.ts draws the terrain from heightAt, coloured per ground type, darker where wet (soil showing as mud), with
the type tint hidden at night, without z-fighting.

## Read first
- slice-plan-notes.md "View and meshes" (first row); contracts.md §9, §2 (Terrain, GROUND), §3 (MAP, MUD_WET, WET_*)
- packages/depth/README.md (flatLayer, LAYER.ground); src/rules/wet.ts (wetnessAt signature)

## Change
- src/view/ground.ts: createGroundView(v): 12 chunks (4 x 3) of a grid over MAP at 1 m (quality 2), 1.5 m (1), 2 m (0);
  positions from heightAt, normals from normalAt; vertex colours from groundAt: grass 0x6f9a4a, longgrass 0x5d8a3c,
  soil 0x7a5c3e, gravel 0x9a9284, rock 0x8a8a86, moss 0x4f7a3a (others: grass); MeshStandardMaterial({ vertexColors,
  roughness 0.95 }) through flatLayer(material, LAYER.ground); receiveShadow. Once a second recolour: colour x (1 -
  0.45 * wetness) and soil with wetness > MUD_WET -> 0x4e3a28; at night lerp every colour 70 % toward 0x2a3328 (the
  type tint hidden).

## Done when
- Common checks; screenshots at each `?loc=` and after `?rain=1&clock=900` (soil visibly darker); `npm run zfight`
  ZFIGHT OK at `?nosave&loc=soaks`.

## Out of scope
Grass blades (V3), water (V4).
~~~~

### V3 Long grass

~~~~text
Epic: E1 Areas · Issue V3: instanced long grass that sways and parts around the gnome
Depends on: E0
Agent: haiku-worker
Port: 5233

## Goal
view/grass.ts covers longgrass ground with instanced blades that sway in the wind and bend away from the carrier, cheap
enough for a phone.

## Read first
- world.md "The Soaks" (ankle to waist high on a gnome); slice-plan-notes.md risks (grass cost on phones)
- contracts.md §9, §3 (GRASS_PER_M2, QUALITY_GRASS), §12 Settings (grass)

## Change
- src/view/grass.ts: createGrass(v): one InstancedMesh of a tapered two-triangle blade (0.15-0.5 m tall) scattered by
  a deterministic hash over 1 m cells where groundAt is longgrass: count = area * GRASS_PER_M2 * QUALITY_GRASS[settings.grass],
  capped at 60 000; random yaw, height and green shade per instance (instanceColor). Wind sway and parting in the
  vertex shader via material.onBeforeCompile: uniforms time, wind (env.wind), carrier position; tip offset = sway +
  push away from the carrier within 0.7 m. Rebuild when settings.grass changes. castShadow false.

## Done when
- Common checks; screenshots at `?loc=soaks` (grass around the gnome) with `?quality=0` and `?quality=2`.

## Out of scope
The ground mesh.
~~~~

### V4 Water surface

~~~~text
Epic: E1 Areas · Issue V4: the Spill's surface, puddles and the Spill Head fall
Depends on: E0
Agent: haiku-worker
Port: 5234

## Goal
view/water.ts draws the creek as a flowing ribbon that rises with creekLevel (covering stepping stones in rain), the
puddles, and the small waterfall at Spill Head.

## Read first
- world.md Location 2; contracts.md §5 (data.creek rows), §9; E1-areas.md "Shared facts" (creek bed line)
- packages/depth/README.md (flatLayer)

## Change
- src/view/water.ts: createWaterView(v): import the level JSON; a ribbon mesh along data.creek (width 2 * (hw + 0.3),
  y = bedY(z) + depth0 at creek level 0, densified every 1 m); mesh.position.y = env.creekLevel each frame;
  MeshStandardMaterial 0x4f7f86, transparent 0.78, roughness 0.2, with a scrolling CanvasTexture of soft ripples whose
  offset moves along the flow (faster in riffles is optional). Puddles from the paint file: CircleGeometry at
  heightAt(centre) + 0.02, flatLayer(material, LAYER.tint). Spill Head: a 2 m vertical plane with the scrolling
  texture at (5, -91.5) facing south.

## Done when
- Common checks; screenshots at `?loc=spillford` dry and `?loc=spillford&rain=1&clock=600` (water visibly higher);
  `npm run zfight` OK at `?nosave&loc=spillford`.

## Out of scope
Splashes (F2), terrain.
~~~~

### V5 Scenery props

~~~~text
Epic: E1 Areas · Issue V5: scenery from the paint file, spinning parts, hidden pits
Depends on: E0
Agent: haiku-worker
Port: 5235

## Goal
view/props.ts places every paint-file prop with few draw calls, spins the lawn sprinkler and the lookout pinwheel,
shows sprinkler pits only within 4 m, and tolerates prefab ids that do not exist yet.

## Read first
- packages/prefabs/README.md (buildStaticPrefabs, buildPrefab, getPrefab); packages/prefabs/src/batch.ts lines 100-130
  (StaticPrefabPlacement)
- contracts.md §5 (PaintDoc props, tiltZ), §9; src/rules/wet.ts sprinklerAt

## Change
- src/view/props.ts: createProps(v, props): y = heightAt. Unknown ids (getPrefab undefined): skip, and log their list
  once with console.info (not warn or error). `lawn-sprinkler`, `lookout-pinwheel`, `sprinkler-head` and any prop with
  tiltZ: buildPrefab each (rotation.z = tiltZ); everything else in one buildStaticPrefabs group with
  `userData.camBlock = true` (the camera avoids it). Spin the pinwheel's `rotor` pivot (faster when env.gust > 0); turn
  the sprinkler's head while sprinklerAt says it is on, with a short arc of white Points along the spray. Sprinkler
  heads visible only within 4 m of the carrier.

## Done when
- Common checks; screenshots at each `?loc=` show the scenery (new prefabs may be missing until C4/C5 land: say which).
  renderer.info.render.calls for the scenery group stays under 30 (log it once in dev, then remove the log).

## Out of scope
The paint file (W3), pieces.
~~~~

### V6 Fixed pieces

~~~~text
Epic: E1 Areas · Issue V6: meshes for waypost, plank, plank bridge, stepping stones, ladder, path and shelter
Depends on: E0
Agent: haiku-worker
Port: 5236

## Goal
view/pieceMeshes.ts builds each fixed-shape piece from prefabs at its anchors, matching the rule decks, and shows wear.

## Read first
- content.md "Infrastructure pieces"; E1-areas.md "Shared facts" (decks, waypost modes); contracts.md §2 (Piece), §9
  (pieces.ts dispatcher verbatim)
- packages/prefabs/README.md (buildPrefab options tint/scale/mode/damage, setPrefabDamage, "Damage stages")
- packages/gnome/src/resolve.ts (resolveLook, PlayerRef)

## Change
- src/view/pieceMeshes.ts: buildFixedPiece(p, t) returns a Group:
  - waypost: buildPrefab('waypost', { mode: WAYPOST_MODES[p.msg ?? 0], tint: hat colour of resolveLook({ id: p.by.id,
    character: p.by.look }) or 0x3f7d3a }) at a, rotation.y = rot.
  - plank: 'walk-plank' centred between a and b, yaw atan2(dx, dz), pitched by the end heights (order 'YXZ'), top at the deck y.
  - plankBridge: 'marsh-boardwalk-deck' at scale 0.5 every 1.5 m along a->b, 'marsh-boardwalk-rail' both sides,
    'tie-down-peg' at the four end corners; deck top at the rule deck y.
  - stones: three 'stepping-stone' at t 1/6, 1/2, 5/6, scaled 1.4 in x/z and in y so the top is at the deck y and the
    bottom 0.05 below the ground (measure the prefab with Box3).
  - ladder: 'ladder' (1.6 m) based at b leaning to a; two sections when the rise > 1.6 m.
  - path: boardwalk -> 'marsh-boardwalk-deck' scale 0.5 sections; flags -> 'flagstone-path'; 0.02 m above the ground.
  - shelter: 'carrier-shelter' at a rotated rot, plus 'bedroll' inside.
  Missing prefab ids (land in parallel): fall back to a small grey box and console.info once.
- setFixedWear(obj, p): prefabs with stages (waypost, walk-plank, carrier-shelter) -> setPrefabDamage(root, wearStage(p));
  others: clone the materials of this piece's own meshes once, then darken by 25 % per stage and tilt one part 8 deg when broken.

## Done when
- Common checks; screenshot at `?nosave&pieces` (the row east of the Pothouse: each kind visible, the plank worn, the
  ladder broken); `npm run zfight` OK at `?nosave&pieces`.

## Out of scope
Rope, rope bridge, zip (V7); the ghost (V8).
~~~~

### V7 Line pieces

~~~~text
Epic: E1 Areas · Issue V7: rope lines, rope bridges and zip lines
Depends on: E0
Agent: haiku-worker
Port: 5237

## Goal
view/pieceLines.ts builds the stretchable pieces: anchor prefabs plus game-drawn tubes for ropes and cables, a rope
bridge of slats along a sagging curve that sways in the wind.

## Read first
- content.md "Infrastructure pieces" (rope line, rope bridge, zip line rows and the note that lines are game-drawn);
  E1-areas.md "Shared facts" (rope bridge sag); contracts.md §9 (signatures, the dispatcher)
- packages/prefabs/README.md (buildPrefab, setPrefabDamage)

## Change
- src/view/pieceLines.ts:
  - rope: 'rope-anchor-stake' at a, 'rope-coil' at b, a TubeGeometry (radius 0.015, brown 0x8a6a3a) along a
    CatmullRomCurve3 from a + 0.3 m up to b with sag 0.05 * length.
  - ropeBridge: 'rope-anchor-stake' at the four corners (+-0.4 m sideways at a and b), 'rope-bridge-slat' every 0.5 m
    along the sag curve (y = lerp - 0.06 * span * 4t(1-t)) turned to the curve, two hand ropes 0.8 m above the deck and
    two foot ropes under the slats as tubes. A child group holds slats and ropes so it can roll.
  - zip: 'zip-anchor-post' at a and b facing each other; cable tube (radius 0.01) from a + 1.5 m to b + 1.5 m with
    sag 0.02 * length.
  - Wear: setPrefabDamage on anchors and slats by wearStage; broken: hide every third slat.
  - updateLinePiece(obj, p, windRoll, dt): roll the rope bridge group by windRoll * sin(time * 1.3) (max 0.08 rad).
  Missing prefabs: small grey boxes, console.info once.

## Done when
- Common checks; screenshot at `?nosave&pieces` (rope, rope bridge, zip in the row); zfight OK there.

## Out of scope
Fixed pieces (V6), the trolley in the hand (V10).
~~~~

### V8 Ghost and builder tags

~~~~text
Epic: E1 Areas · Issue V8: the build ghost and the builder's name tag on shared pieces
Depends on: E0
Agent: haiku-worker
Port: 5238

## Goal
view/ghost.ts shows the piece being placed as a green or red see-through preview that follows the aim every frame,
and a small "Built by" tag over shared pieces near the carrier.

## Read first
- mechanics.md §6 "Ghost"; README "Online" (hat-tips, builders); contracts.md §2 (Ghost, BuildState, Piece), §9
  (buildFixedPiece, buildLinePiece signatures); packages/depth/README.md (LAYER.marker)

## Change
- src/view/ghost.ts: createGhost(v): when sim.build.ghost exists: build a preview with buildFixedPiece / buildLinePiece
  on a fake Piece { kind, a, b, rot, wear max, msg 0 } and set every mesh's material to one shared MeshBasicMaterial
  (green 0x40d060 or red 0xe04040, transparent 0.45, depthWrite false); rebuild only when kind/rot or a/b (rounded to
  0.05 m) change, else move it; a ground ring (RingGeometry 0.35-0.45) at a with flatLayer(LAYER.marker). Hidden when
  no ghost. Tags: up to 4 Sprites (CanvasTexture text "Built by <name>" and "🎩 <tips>") above 'shared' pieces within 6
  m of the carrier, sizeAttenuation true, redrawn only when the text changes.

## Done when
- Common checks; in the dev console `__hg.sim.build.open = true; __hg.sim.build.ghost = {...}` shows a ghost; at
  `?nosave&pieces` tags appear over the even (shared) pieces when walking near.

## Out of scope
Ghost rules (R11), the build sheet (U5).
~~~~

### V9 Cargo

~~~~text
Epic: E1 Areas · Issue V9: cargo on the hod, in the hands and lying in the world
Depends on: E0
Agent: haiku-worker
Port: 5239

## Goal
view/cargo.ts shows every hod stack at its slot (a lopsided load looks lopsided), the front carry between the hands,
and every loose item in the world.

## Read first
- content.md "Cargo" table and "Gear on the gnome"; E1-areas.md "Shared facts" (hod pivots); contracts.md §3 (ITEMS,
  HOD_SLOTS), §9 (CarrierView); packages/prefabs/README.md (buildPrefab, buildHeld)

## Change
- src/view/cargo.ts: createCargoView(v, cv): for each slot, rebuild its object when kind/count changes: up to 3 copies
  of buildPrefab(ITEMS[kind].prefab, { tint: ITEMS[kind].tint }) stacked (scale to fit about 0.3 m), 'soggy-letter'
  for letters with soak > 1. Parent: the hod pivot (cv.hod.getObjectByName('slot-low' ...)) when cv.hod exists;
  otherwise model.rig at HOD_SLOTS[slot].pos with z negated (the model faces +z, the back is -z) and y + HIP_H. Hands:
  under cv.hands. Hidden while the hod is set down (c.hodOn false: the hod sits on the ground, V10). Loose items:
  one object per LooseItem at its pos, turning slowly while it moves; lost items get a small pale ring marker.

## Done when
- Common checks; screenshot at `?nosave&hod` (low/mid/high/hook stacks visible, the hook rope on the left side).

## Out of scope
The hod itself and the gnome (V10).
~~~~

### V10 Carrier

~~~~text
Epic: E1 Areas · Issue V10: the player's gnome with the hod, driven by the carry-walk layer
Depends on: E0
Agent: haiku-worker
Port: 5240

## Goal
view/carrier.ts shows the player's own gnome wearing the carrier hod, posed every frame by the procedural carry-walk
layer, emitting footsteps, holding the zip trolley while riding, and setting the hod down when sitting.

## Read first
- walk-and-animation.md "The rig" and "The layer"; content.md "Gear on the gnome"; packages/gnome/README.md ("Games
  with their own gear"), packages/gnome/src/gear.ts (buildGear)
- contracts.md §8 (pose binding paragraph, CarryWalk), §9 (CarrierView), §4 (footstep); src/walk/signals.ts, armClear.ts

## Change
- src/view/carrier.ts: createCarrierView(v): model = createGnomeModel(getMyGnome()?.look ?? CARRIER_LOOK, {
  overrideEquipment: ['back'] }); hod = buildGear('back', 'carrier-hod', { mode: c.oilcloth ? 'covered' : 'bare' })
  added to model.rig (null and a console.info if the prefab does not exist yet); hands Object3D on model.rig at
  (0, 0.45, 0.25); walk = createCarryWalk(). update(dt): signals = toSignals(sim, terrain); pose =
  walk.layer.update(dt, signals); model.update(state with zero velocity, position = carrier pos, facing, grounded true,
  jumpsUsed 0, sitting false), then applyCarryPose(model, pose) (export it: the §8 binding with clampArmZ on arm z;
  the party slice reuses it); model.object.position =
  carrier pos. When walk.state.landed is 1 or 2 emit footstep { foot, ground: signals.terrain, load, speed, x, y, z }.
  Zip: show buildHeld('zip-trolley') in model.arms.right and setEquipmentOverride('hand', true) while mode 'zip';
  also override 'hand' while the hands slot holds cargo. Hod set down: move the hod to the ground 0.5 m to the
  gnome's right, back on when hodOn. Rebuild the hod when c.oilcloth changes.

## Done when
- Common checks; screenshots at `?nosave&hod` walking (hold W in a demo or set `__hg.sim.carrier.vel`): legs move, the
  body leans forward into the load; feet do not visibly slide.

## Out of scope
Cargo objects (V9), the walk solver (A1-A4).
~~~~

### V11 NPCs view

~~~~text
Epic: E1 Areas · Issue V11: the settlement gnomes
Depends on: E0
Agent: haiku-worker
Port: 5241

## Goal
view/npcs.ts draws each visible NpcState as a gnome with a fixed look and a name label when the carrier is near, and a
small floating hat when one tips its hat.

## Read first
- world.md "Gnomes" tables; docs/lore/entries/the-yard/nettle-haybale.md (yellow hat); contracts.md §2 (NpcState), §4
  (tipped), §5 (GNOME_NAMES), §9

## Change
- src/view/npcs.ts: createNpcView(v): fixed GnomeLooks per id (Burnet ink-blue hat, Nettle yellow, Plantain seed-green,
  Sorrel clay-red, Cress grey with a white beard, Pip small (object scale 0.75) with a red cap, Comfrey sky-blue); one
  createGnomeModel per NPC; update with velocity from the position change (the model's own walk is fine for NPCs);
  hidden when not visible; a Sprite name label (GNOME_NAMES) when the carrier is within 6 m; on tipped { by: 'npc' }
  a hat icon sprite rises 1 m over 1 s above the nearest NPC to that piece.

## Done when
- Common checks; screenshot at `?nosave&loc=spillford` shows Sorrel, Cress and Pip.

## Out of scope
NPC rules (R17).
~~~~

### V12 Camera

~~~~text
Epic: E1 Areas · Issue V12: the follow camera
Depends on: E0
Agent: haiku-worker
Port: 5242

## Goal
view/camera.ts: a follow camera behind and above that the player can orbit and zoom, pulls back on open ground and in
on ledges, rolls a little with the wobble, and never clips into the ground or big scenery.

## Read first
- walk-and-animation.md "Camera and feel"; contracts.md §3 (CAM, CAM_TILT), §9 (CameraRig, CameraInput); E1-areas.md V5 (camBlock)

## Change
- src/view/camera.ts: createCamera(v, cv, cam): orbit yaw/pitch state (yaw starts behind the facing; pitch 0.35,
  clamp 0.1-1.2); consume and zero cam.dx/dy (yaw -= dx * 0.005 * settings.camSens, pitch += dy * 0.004) and cam.zoom
  (distance x (1 + zoom * 0.1)); with no orbit input for 2 s while moving, ease yaw back behind the facing. Distance
  target CAM.back; CAM.open when the slope under the gnome is < 8 deg and speed > 0.5 in the Soaks or the meadow;
  CAM.ledge when the slope > 20 deg or the mode is climb/haul; clamp CAM.min..CAM.max; ease all of it. Look at carrier +
  0.8 m. Anti-clip: march from the target to the camera and pull in where the ground (+0.3) or a Raycaster hit on
  objects with userData.camBlock is closer; keep y >= heightAt + 0.4. Roll the camera up vector by CAM_TILT * tilt[1]
  when not steady. yaw() returns the yaw of the camera's view direction (atan2 of its xz).

## Done when
- Common checks; at `?nosave&loc=cobblestair` the camera stays out of the rock and ground while orbiting (drag in the
  dev page once U3 has landed, or set cam.dx in the console).

## Out of scope
Input handling (U3 writes cam).
~~~~

---

## HUD, UI and input

### U1 HUD

~~~~text
Epic: E1 Areas · Issue U1: top bar, balance arc, stamina ring, load readout and prompt
Depends on: E0
Agent: haiku-worker
Port: 5243

## Goal
ui/hud.ts: the always-on HUD readable at 390 px wide: the balance arc agrees with the rule state, stamina shows the
weariness cap, the load shows kg and r, the prompt names the action.

## Read first
- slice-plan-notes.md "HUD and UI" rows 1-4; README.md "Controls" (Phone layout); contracts.md §10 (UiCtx, regions,
  ids), §3 (WOBBLE, STUMBLE, FALL); src/rules/load.ts and stamina.ts signatures; packages/prefabs README (prefabIconElement)

## Change
- src/ui/hud.ts: createHud(u): container #hg-hud (keep it). Top bar #hg-topbar: left chip #hg-clock (phase icon,
  "Day N", a thin sun-arc progress of the clock, weather icon and wind arrow) and acorns "🌰 n" (refresh 2/s); right
  buttons 44 px: Hod (prefabIconElement('carrier-hod', '🎒', 28)) -> panels.open('pack'), Map -> 'map', Pause -> 'pause'.
  #hg-balance: an SVG arc (180 x 56) of roll from -FALL to +FALL over +-60 deg with green/amber/red zones at
  WOBBLE/STUMBLE, a needle at tilt[1], a dot moving up/down with tilt[0]; opacity 0.35 when steady and unloaded.
  #hg-stamina: SVG ring of stamina/100 with a grey slice for the weariness cap; on touch centred on the Interact
  button's position (same CSS as §10: right S+16+36, bottom S+24+36), on desktop bottom-left. #hg-load: "9.0 kg · r 0.60",
  amber "Overloaded" when r > 1. #hg-prompt: desktop "F  Climb" (key chip + label), touch just a hint; "Hold Shift to
  brace" / "Hold Brace" when wobbling and not bracing.

## Done when
- Common checks with markers hg-hud hg-balance hg-stamina hg-load hg-prompt hg-topbar; desktop, 390 x 844 and
  844 x 390 screenshots with `?hod&touch`: nothing overlaps, all readable.

## Out of scope
Touch buttons (U2), panels.
~~~~

### U2 Touch controls

~~~~text
Epic: E1 Areas · Issue U2: floating stick, lean pads, Brace, Interact, Build, camera drag and pinch
Depends on: E0
Agent: haiku-worker
Port: 5244

## Goal
ui/touch.ts gives a phone every action from README "Phone (touch)", writing TouchState, BuildUiState and CameraInput.

## Read first
- README.md "Phone (touch)" table and "Layout"; contracts.md §10 (TouchState: screen-space move; regions; ids),
  §12 Settings (tiltLean, camSens)

## Change
- src/ui/touch.ts: createTouch(u): active when u.isTouch, or after the first touch pointer event. #hg-touch holds:
  #hg-stick-zone (left 45 %, below the top bar): pointerdown places a 120 px ring under the thumb, the knob follows
  (60 px radius), touch.move = [dx, -dy] / 60; pushed past 80 % for 0.4 s -> touch.hurry (the ring glows); released ->
  zero. #hg-lean-l / #hg-lean-r 64 px hold pads -> touch.lean -1 / +1. #hg-brace 56 px hold -> touch.brace.
  #hg-interact 72 px: its label is sim.prompt?.label ?? 'Interact' (dimmed when null); tap -> touch.interact += 1;
  long-press 0.5 s -> touch.setDown += 1 instead. #hg-build-btn 56 px (hammer) -> buildUi.open += 1. Brace and Build
  hidden while sim.build.open. Camera: one pointer dragging in the right half outside buttons -> cam.dx/dy; two pointers
  -> pinch -> cam.zoom. Tilt lean when settings.tiltLean: deviceorientation gamma / 25 clamped to touch.lean while no
  pad is held. Layout per §10 (portrait and landscape via @media (orientation: landscape)), safe-area insets, all
  pointer handlers with pointercancel/pointerleave.

## Done when
- Common checks with markers hg-touch hg-interact; `?touch` screenshots at 390 x 844 and 844 x 390: every control
  inside the safe area, no overlap with the HUD regions.

## Out of scope
Keyboard/pad (U3), the build sheet (U5).
~~~~

### U3 Input

~~~~text
Epic: E1 Areas · Issue U3: keyboard, mouse and gamepad input, merged with touch and the build UI
Depends on: E0
Agent: haiku-worker
Port: 5245

## Goal
input.ts implements the whole control table (keyboard, mouse, gamepad) and merges the touch and build-sheet state
into one InputState per frame.

## Read first
- contracts.md §12 (InputCtx, the keyboard/pad table), §2 (InputState), §10 (TouchState, BuildUiState, Panels), §9
  (CameraInput, CameraRig); packages/gamepad/README.md (firstPad); src/view/pick.ts; src/input.ts (E0's basic version)

## Change
- src/input.ts: keep createInput's signature; implement every row of the table: double-tap W (two keydowns within
  0.3 s) holds hurry until W is released; Tab toggles the pack panel; M map; Esc: build open -> cancel, panel open ->
  close, else pause; P pause; B build open; R rotate; C eat. Mouse: right-drag (or left-drag with no build open) ->
  cam.dx/dy; wheel -> cam.zoom; while sim.build.open: aim = pickGround(camera, terrain, ndc of the mouse), left click
  confirm, right click cancel, middle click rotate. Gamepad via firstPad(): deadzone 0.15; left stick move; right stick
  camera (or aim offset while building, 3 m/s); LT/RT lean (value), LB brace, L3 hurry, A interact / confirm while
  building, X set down, Y build, B cancel or close a panel, View pack, Menu pause, D-pad up map, D-pad down eat; edge
  detection for buttons. Move is camera-relative via rig.yaw(): export and use `cameraRelative(stick: Vec2, yaw: number): Vec2`
  (stick y forward). Merge: touch move/lean/brace/hurry when active and non-zero; counters summed; build fields from
  buildUi (aim: buildUi.aim on touch, the mouse aim otherwise).
- src/input.test.ts: cameraRelative at yaw 0 and PI/2; the double-tap detector (export it as a pure helper).

## Done when
- Common checks; in the dev page WASD walks camera-relative after orbiting, Tab opens the pack panel (when U4 lands).

## Out of scope
Touch DOM (U2), the build sheet (U5).
~~~~

### U4 Pack screen

~~~~text
Epic: E1 Areas · Issue U4: the pack screen
Depends on: E0
Agent: haiku-worker
Port: 5246

## Goal
ui/pack.ts: the hod drawn as six slots; drag and drop by mouse or touch (or tap-then-tap), a ground tray, auto-pack,
the oilcloth toggle, and a live centre-of-mass marker.

## Read first
- mechanics.md §1 (slots, auto-pack); README "Phone (touch)" Pack row; contracts.md §10 (Panels, regions), §3 (ITEMS,
  HOD_SLOTS), §6 load.ts and fall.ts (looseNear, dropLoose, pickUpLoose) signatures

## Change
- src/ui/pack.ts: createPack(u): #hg-pack shown while panels.current() is 'pack' (bottom sheet on portrait, right-side
  sheet on landscape). The frame: high on top, mid, low at the bottom, hookL/hookR at the sides, Hands as a separate box
  in front; each >= 64 px showing prefabIconElement(ITEMS[kind].prefab, emoji, 40), "x count", condition %, a drop icon
  when soak > 0.3, and the slot's kg / max. A Ground tray lists loose items within 2 m. Drag with pointer events (a
  copy follows the pointer; drop on a slot -> canPut; ok: takeItem from the source, putItem / pickUpLoose into the
  target; else flash the reason on the slot for 1.5 s) or tap an item then tap a slot. Dropping on Ground -> dropLoose
  at the feet. Buttons: Auto-pack (autoPack(allStacks) and drop the left-overs), Oilcloth on/off (only when
  world.story.oilclothOwned), Close. A dot on the frame at the centre of mass (side, height) and "r 0.85".

## Done when
- Common checks; with `?hod&touch` open the pack (Hod button or Tab): screenshots at 390 x 844 and 844 x 390, slots
  >= 44 px, a rope dragged from hookL to hookR moves.

## Out of scope
Load rules (R1).
~~~~

### U5 Build sheet

~~~~text
Epic: E1 Areas · Issue U5: the build sheet
Depends on: E0
Agent: haiku-worker
Port: 5247

## Goal
ui/build.ts: a full build is possible at 390 x 844 with no keyboard: pick a piece, see its cost and the ghost's reason,
move the ghost by dragging on the ground, rotate, set the far end with a second touch, confirm or cancel.

## Read first
- README "Phone (touch)" Build row, mechanics.md §6 Ghost; contracts.md §10 (BuildUiState, regions), §2 (BuildState,
  Ghost), §3 (PIECES, WAYPOST_MSGS); src/rules/build.ts (missingFor, costOf), src/view/pick.ts

## Change
- src/ui/build.ts: createBuildSheet(u): #hg-build visible while sim.build.open: a scrolling row of the 10 pieces as
  64 px buttons (icons: waypost 'waypost', plank 'walk-plank', plankBridge 'marsh-boardwalk-deck', stones
  'stepping-stone', rope 'rope-anchor-stake', ladder 'ladder', ropeBridge 'rope-bridge-slat', path 'flagstone-path',
  shelter 'carrier-shelter', zip 'zip-anchor-post'), label and cost ("3 plank, 2 peg"), greyed when missingFor is
  not null; tap -> buildUi.kind. Waypost: a row of the 8 WAYPOST_MSGS -> buildUi.msg. The reason line (ghost.reason in
  red, or "Ready" in green) and a progress bar while sim.build.progress >= 0. 56 px Rotate (rotate += 1), Confirm
  (green, confirm += 1, disabled unless ghost.ok), Cancel (cancel += 1). Touch aiming (u.isTouch): a pointer dragging
  on the canvas (not on the sheet) -> buildUi.aim = pickGround; a second simultaneous pointer -> buildUi.aimB.

## Done when
- Common checks; with `?touch`, open build (Build button or `__hg` buildUi), pick Plank, drag, confirm: screenshots at
  390 x 844 and 844 x 390 show the sheet and the ghost reason without covering the action column.

## Out of scope
Build rules (R11), the ghost mesh (V8).
~~~~

### U6 Map

~~~~text
Epic: E1 Areas · Issue U6: the Post map
Depends on: E0
Agent: haiku-worker
Port: 5248

## Goal
ui/map.ts: the map of the three locations with the player, pieces (mine and shared), wayposts, settlements lit by Trust,
loose cargo, the active job's destination and a route marker the player can set.

## Read first
- README "Core loop" 3 and "Controls" Map row; slice-plan-notes "Map" row; contracts.md §5 (PLACES, SETTLEMENTS),
  §3 (MAP, JOBS, WAYPOST_MSGS), §10

## Change
- src/ui/map.ts: createMap(u): #hg-map while panels.current() is 'map' (full screen portrait, 80 % landscape, close
  44 px). A canvas: a background image computed once (2 m cells: ground colours by groundAt, shaded by heightAt,
  blue where waterAt depth > 0.05 at level 0), zone names, settlements (gold when trust >= 1, grey otherwise, with
  names), pieces (orange mine, blue shared, wayposts with their message), loose items, the player arrow, a pulsing ring
  at the active job's receiverAt; tap/click sets a route marker (kept in module state) drawn as a pin.

## Done when
- Common checks; `?pieces` map screenshots at 390 x 844 and desktop.

## Out of scope
Every other file.
~~~~

### U7 Jobs, stall and grade cards

~~~~text
Epic: E1 Areas · Issue U7: job board, stall, delivery card and grade card
Depends on: E0
Agent: haiku-worker
Port: 5249

## Goal
ui/jobs.ts: take a job from a card that says what, where, who and how fast; buy at a stall; see the active job on
screen; get a grade card on delivery with acorns and Trust.

## Read first
- mechanics.md §7-§8; world.md delivery paragraphs; contracts.md §4 (openPanel, delivered), §3 (JOBS, ITEMS, PRICES),
  §5 (PLACES, SETTLEMENTS, GNOME_NAMES), §10 (UiActions); src/rules/jobs.ts and economy.ts signatures

## Change
- src/ui/jobs.ts: createJobsUi(u): on bus openPanel { jobs } -> panels.open('jobs', at): #hg-jobs lists availableJobs
  from that settlement: title, cargo icons with counts and total kg, receiver name and place, par ("5 min" or "before
  dusk"), flags (Keep dry / Fragile / Heavy), pay; Take -> actions.takeJob(id) (close on null, else show the reason).
  On openPanel { stall } -> panels.open('stall', at): #hg-stall lists stallKinds with icon, price, count; Buy ->
  actions.buy(kind); shows acorns. #hg-jobcard (not a panel; under the top bar on the left): the active job's cargo,
  receiver and time left vs par. On delivered: #hg-grade card (centre, 4 s or tap, not pausing): "Hat off!" / "Many
  thanks" / "Thanks", condition %, time vs par, "+n 🌰", Trust stars, "Joined the Post" when trust became 1.

## Done when
- Common checks; with the console `__hg.bus.emit('openPanel', { panel: 'jobs', at: 'pothouse' })` and a fake
  delivered event: screenshots at 390 x 844 and desktop.

## Out of scope
Job rules (R14), economy rules (R15).
~~~~

### U8 Dialogue

~~~~text
Epic: E1 Areas · Issue U8: the dialogue box
Depends on: E0
Agent: haiku-worker
Port: 5250

## Goal
ui/dialog.ts shows one line at a time from data/lines.ts when a `say` event arrives: the gnome's name and the line,
tap or key to continue.

## Read first
- contracts.md §4 (say), §10 (lines.ts lineFor, Panels), §5 (GNOME_NAMES)

## Change
- src/ui/dialog.ts: createDialog(u): queue `say` events; for each, lineFor(key, n) with n counting calls per key; null
  -> skip. Show in #hg-dialog (bottom third, max 560 px wide, 16 px text): name (GNOME_NAMES[who]) and text, opened as
  panel 'dialog' (pauses); tap anywhere on it, Space, Enter, F or pad A -> next or close.

## Done when
- Common checks; `__hg.bus.emit('say', { who: 'burnet', key: 'd1.offer' })` shows the line once L3 has landed (else a
  stub LINES entry you add in the console).

## Out of scope
The lines themselves (L3).
~~~~

### U9 Pause, settings, end card

~~~~text
Epic: E1 Areas · Issue U9: pause menu, settings and the end-of-slice card
Depends on: E0
Agent: haiku-worker
Port: 5251

## Goal
ui/pause.ts: pause with settings (tilt lean, grass density, camera sensitivity, volumes), save, restart, a controls
sheet, and the end card after D5 when the player rests at the Pothouse.

## Read first
- slice-plan-notes "Pause menu" row; world.md D5 (end card); contracts.md §10, §12 (Settings, saveSettings), §11
  (applyVolumes), §2 (WorldState.stats, story)

## Change
- src/ui/pause.ts: createPause(u): #hg-pause while panels.current() is 'pause': Resume, Settings (toggle tilt lean;
  grass 0/1/2; camera sensitivity and music/sfx sliders -> mutate u.settings, saveSettings, applyVolumes), Save now
  (actions.save), Restart from scratch (a confirm step -> actions.resetSave), a controls sheet (desktop keys, pad,
  touch). On bus rested: if world.jobs.done.d5 and not story.endShown: story.endShown = 1 and open 'end': #hg-end with
  the three settlements' lights (lit when trust >= 1), pieces built (stats.built), hat-tips received (stats.tipsGot),
  acorns (stats.acorns), each delivery's grade, and "Keep walking" (close). 44 px+ targets.

## Done when
- Common checks; screenshots at 390 x 844 and desktop of the pause menu (open it with the top-bar button or
  `__hg` from a dev page) and of the end card (emit `rested` with d5 marked done from the console).

## Out of scope
Every other file.
~~~~

---

## Audio and effects

### S1 Sound effects

~~~~text
Epic: E1 Areas · Issue S1: synthesised sound effects
Depends on: E0
Agent: haiku-worker
Port: 5255

## Goal
audio/sfx.ts: footsteps per ground type (louder and lower with load), hod creak with the wobble, stumble rattle, fall
thump, build hammer loop, delivery chime, zip whirr, gust whoosh, splash, hat-tip, pick-up, sprinkler tick. WebAudio
synthesis only, no files.

## Read first
- slice-plan-notes "Audio and effects" rows 1-5; walk-and-animation.md "Camera and feel"; contracts.md §4 (events),
  §11 (audioCtx, bus('sfx')); src/rules/wet.ts sprinklerAt

## Change
- src/audio/sfx.ts: createSfx(bus, sim): if audioCtx() is null do nothing until it exists. One noise buffer. footstep
  by ground: grass/longgrass swish (band-passed noise ~2.5 kHz / 1.5 kHz, 60-120 ms), soil/mud (low-passed noise +
  a 120->60 Hz sine "suck" for mud), gravel (3-4 tiny noise clicks), rock/moss (1.8 kHz click + 220 Hz body), water
  (high-passed noise splash 150 ms), built (180 Hz knock); gain x (0.5 + 0.5 * min(1, load)), pitch x (1 - 0.15 *
  min(1, load)). Creak (band-passed saw 90-140 Hz, 0.25 s) every 0.6-1.2 s while zone is not steady. stumbled: 5-click
  wooden rattle; fell: 70 Hz thump + scatter clicks; hammer on/off: a knock every 0.35 s; delivered: C-E-G chime; zip
  mode: filtered-noise whirr pitched by speed, zipArrived clack; gustWarn: noise swept 300->1200 Hz over 1 s; splash;
  tipped (by me): two-note pip; pickedUp: soft thud; sprinkler on and within 30 m: a tick every 0.25 s by distance.
  At most 12 voices at once.

## Done when
- Common checks (no console errors after a key press starts audio). Report that nothing was listened to if you could not.

## Out of scope
Ambience (S2), music (S3).
~~~~

### S2 Ambience

~~~~text
Epic: E1 Areas · Issue S2: ambience beds
Depends on: E0
Agent: haiku-worker
Port: 5256

## Goal
audio/ambience.ts: wind in the grass, the creek (louder near it and when risen), rain, birds by day, crickets at dusk,
and a far-off mower drone from the town side now and then.

## Read first
- slice-plan-notes "Ambience" row; world.md "The Far Beds" (tone); contracts.md §2 (EnvState), §5 (data.creek), §11 (bus('amb'))

## Change
- src/audio/ambience.ts: createAmbience(sim, t): continuous noise sources into bus('amb') with setTargetAtTime gains:
  wind (band-pass 500 Hz) by |env.wind| and gust; creek (low-pass 800 Hz) by distance to the nearest data.creek
  polyline point (full within 5 m, silent past 60 m) x (1 + 2 * env.creekLevel / CREEK_RISE); rain (high-pass 3 kHz) by
  rainNow; birds: random chirp sweeps every 2-6 s in dawn/day without rain; crickets: pulsed 4.5 kHz trains at dusk and
  night; mower drone: a faint 60-90 Hz buzz for 8-15 s every 2-4 min by day (gain 0.03).

## Done when
- Common checks. Report what could not be listened to.

## Out of scope
Effects (S1), music (S3).
~~~~

### S3 Music

~~~~text
Epic: E1 Areas · Issue S3: quiet location pads
Depends on: E0
Agent: haiku-worker
Port: 5257

## Goal
audio/music.ts: a quiet synth pad per location that fades out on the move and back in when standing or near a settlement.

## Read first
- slice-plan-notes "music bed" row; contracts.md §5 (zoneAt, settlementAt), §11 (bus('music'))

## Change
- src/audio/music.ts: createMusic(sim, t): per zone a two-chord loop (soaks Dmaj7 -> Gmaj9, spillford A -> F#m7,
  cobblestair Em9 -> Cmaj7), 8 s per chord, two detuned triangle/saw voices per note through a 900 Hz low-pass, 3 s
  attack and release. Gain target 0 when moving faster than 0.3 m/s for over 3 s, 1 when still or within a settlement;
  silent at night unless within 6 m of a rest point. Crossfade 4 s between zones.

## Done when
- Common checks. Report what could not be listened to.

## Out of scope
Every other file.
~~~~

### F1 Footprints

~~~~text
Epic: E1 Areas · Issue F1: footprints in mud and wet grass
Depends on: E0
Agent: haiku-worker
Port: 5252

## Goal
fx/footprints.ts leaves fading prints where the gnome steps in mud or wet ground, capped, without z-fighting.

## Read first
- walk-and-animation.md "Camera and feel" (prints: decals on LAYER.decal, fading over 2 minutes, cap 60);
  contracts.md §4 (footstep), §9; packages/depth/README.md

## Change
- src/fx/footprints.ts: createFootprints(v): on footstep where ground is mud, or grass/longgrass/soil with wetnessAt >
  0.3: place a print (0.12 x 0.2 m quad, dark brown, aligned to the facing, offset +-0.1 m to the foot's side) at
  heightAt + 0.01 with flatLayer(material, LAYER.decal) and the ground normal; one InstancedMesh of 60 in a ring
  buffer; fade by shrinking to 0 over 120 s.

## Done when
- Common checks; `npm run zfight` OK at `?nosave&loc=spillford&rain=1&clock=900` after walking (or after placing a few
  prints from the console).

## Out of scope
Every other file.
~~~~

### F2 Splashes and flecks

~~~~text
Epic: E1 Areas · Issue F2: splashes, mud flecks and dust
Depends on: E0
Agent: haiku-worker
Port: 5253

## Goal
fx/splashes.ts: a splash burst when stepping in water or falling in, mud flecks in mud, a dust puff on a fall on land.

## Read first
- contracts.md §4 (splash, footstep, fell), §9

## Change
- src/fx/splashes.ts: createSplashes(v): one Points pool of 300 particles (round CanvasTexture sprite, size by
  distance); bursts: splash events and water footsteps (shallow/wade) -> 20-40 white-blue particles, fell in water
  (the carrier stands in water) -> 40; mud footstep -> 8 brown flecks; fell on land -> 12 grey dust; velocities up and
  out, gravity, 0.8 s life, fade by size.

## Done when
- Common checks; emit a splash from the console and see it.

## Out of scope
Every other file.
~~~~

### F3 Rain

~~~~text
Epic: E1 Areas · Issue F3: rain streaks
Depends on: E0
Agent: haiku-worker
Port: 5254

## Goal
fx/rain.ts: rain and drizzle as streaks around the camera, slanted by the wind, cheap on phones.

## Read first
- contracts.md §2 (EnvState rainNow, wind), §9 (quality)

## Change
- src/fx/rain.ts: createRain(v): LineSegments in a 30 m box that follows the camera; count = rainNow x (400 / 1200 /
  2500 by quality); fall 9 m/s plus the wind slant; recycle at the box bottom; colour 0xaab4c0, opacity 0.5; hidden
  when rainNow is 0.

## Done when
- Common checks; screenshot at `?nosave&rain=1`.

## Out of scope
Sky colour (V1).
~~~~

---

## Shared catalogs

All prefab issues: read `docs/roadmaps/prefab-library/_common.md` (modelling and data rules; ignore its Environment
paragraph, use `_env.md`), `packages/prefabs/src/types.ts`, and one finished example file. Check with
`npx tsc --noEmit -p packages/prefabs` and `npm test -w packages/prefabs` (only failures naming your ids matter while
others are mid-edit). Examine lines in the Yard's voice (docs/lore/canon.md): Tall Ones never shown, gnomes chip.

### C1 Prefabs: gear

~~~~text
Epic: E1 Areas · Issue C1: carrier-hod and zip-trolley
Depends on: E0
Agent: haiku-worker

## Goal
Two new prefabs in homeward-gnome-gear.ts: the carrier's hod (worn on the back, with named cargo pivots and an oilcloth
mode) and the zip trolley (held while riding).

## Read first
- content.md "Gear on the gnome"; E1-areas.md "Shared facts" (hod pivots); packages/prefabs/README.md ("Nested pivots",
  "Modes"); one existing wear-back prefab in packages/prefabs/src/catalog (grep "wear-back") for orientation and `wear`

## Change
- packages/prefabs/src/catalog/homeward-gnome-gear.ts (HOMEWARD_GEAR):
  - carrier-hod: a wooden pack frame about 0.75 tall: two side rails, three shelves (low, mid, high), a footplate,
    two shoulder straps and lashings; `uses: ['wear-back']`, pivots `slot-low`, `slot-mid`, `slot-high` (centres of the
    shelves, on the load side), `hook-l` and `hook-r` (at the rail sides, hook-l on +x); modes `bare` (default) and
    `covered` (a tinted oilcloth box over the shelves; `tint` brown-green). Copy the orientation and `wear` of the
    example back item so the frame sits on the gnome's back.
  - zip-trolley: a horizontal hand grip under a small pulley wheel with side plates; `uses: ['hold']`, grip on the bar.
  - Examine lines 5-6 each.

## Done when
- `npm test -w packages/prefabs` passes for both ids.

## Out of scope
Every other catalog file.
~~~~

### C2 Prefabs: pieces A

~~~~text
Epic: E1 Areas · Issue C2: waypost, walk-plank, rope-anchor-stake, flagstone-path
Depends on: E0
Agent: haiku-worker

## Goal
Four piece prefabs in homeward-gnome-pieces-a.ts, three with worn/broken damage stages.

## Read first
- content.md "Infrastructure pieces" and "Damage stages" paragraph; E1-areas.md "Shared facts" (waypost modes);
  packages/prefabs/README.md ("Damage stages", "Modes"); packages/prefabs/src/catalog/damage-stages.ts (example)

## Change
- packages/prefabs/src/catalog/homeward-gnome-pieces-a.ts (HOMEWARD_PIECES_A):
  - waypost: a stake about 0.9 tall with a small tinted flag (c: 'tint') and a sign board; modes named exactly
    'mud', 'good-path', 'rest', 'slippery', 'deep-water', 'go-left', 'go-right', 'keep-going' (defaultMode 'keep-going'),
    each adding a simple glyph on the board (brown blob, green tick, three short bars, wavy lines, blue waves, left
    arrow, right arrow, up arrow). damage: worn (darken 0.25, flag tilted), broken (stake leans ~18 deg, board half
    hidden, sink 0.03).
  - walk-plank: one board 2.4 long along z, 0.35 wide, 0.05 thick, a knot and two nail heads at each end; damage worn
    (darken, a crack part), broken (darken 0.6, a split end hidden, sink 0.02).
  - rope-anchor-stake: a 0.5 tall stake with rope wrapped round its head (torus rings) and a knot; damage worn/broken.
  - flagstone-path: three flat stones in a 2 m strip along z, under 0.05 tall.

## Done when
- `npm test -w packages/prefabs` passes for the four ids, including the damage tests.

## Out of scope
Every other catalog file.
~~~~

### C3 Prefabs: pieces B

~~~~text
Epic: E1 Areas · Issue C3: rope-bridge-slat, carrier-shelter, zip-anchor-post
Depends on: E0
Agent: haiku-worker

## Goal
Three piece prefabs in homeward-gnome-pieces-b.ts, each with worn/broken damage stages.

## Read first
- content.md "Infrastructure pieces" (rope bridge, shelter, zip line rows); packages/prefabs/README.md ("Damage
  stages"); packages/prefabs/src/catalog/damage-stages.ts

## Change
- packages/prefabs/src/catalog/homeward-gnome-pieces-b.ts (HOMEWARD_PIECES_B):
  - rope-bridge-slat: one slat 0.7 across (x), 0.15 along z, 0.04 thick, with two rope lashings at its ends.
  - carrier-shelter: a lean-to about 2.8 x 2.8: a slanted back of planks, a tinted tarp roof (c: 'tint'), a small locker
    box and a post-horn sign; no bedroll (the game adds one).
  - zip-anchor-post: a braced post about 1.6 tall with a pulley wheel at the top and a brake block.
  - damage on all three: worn (darken 0.25, one part bent) and broken (darken 0.6, a part hidden, sink 0.03).

## Done when
- `npm test -w packages/prefabs` passes for the three ids.

## Out of scope
Every other catalog file.
~~~~

### C4 Prefabs: scenery A

~~~~text
Epic: E1 Areas · Issue C4: pothouse-post, long-post-box, lookout-pinwheel
Depends on: E0
Agent: haiku-worker

## Goal
Three scenery prefabs in homeward-gnome-scenery-a.ts (placed at scale by the game; each at most 3 units here).

## Read first
- content.md "Scenery" rows for these three; world.md "The Pothouse Post", "Cobble Top"; packages/prefabs/README.md
  ("Nested pivots")

## Change
- packages/prefabs/src/catalog/homeward-gnome-scenery-a.ts (HOMEWARD_SCENERY_A):
  - pothouse-post: an upturned terracotta flower pot (cone frustum, rim at the bottom) about 2.5 tall with a door cut
    in its side, a round window, a brass post-horn sign and a chimney pipe.
  - long-post-box: a small green box on a stake with a brass post horn.
  - lookout-pinwheel: a pole about 2 tall with a four-blade pinwheel whose parts are in group `rotor` (a pivot at the
    hub) so the game can spin it.

## Done when
- `npm test -w packages/prefabs` passes for the three ids.

## Out of scope
Every other catalog file.
~~~~

### C5 Prefabs: scenery B

~~~~text
Epic: E1 Areas · Issue C5: jam-jar-house, boot-house, tin-house
Depends on: E0
Agent: haiku-worker

## Goal
Three Spillford homes in homeward-gnome-scenery-b.ts: things the creek washed up, lived in.

## Read first
- content.md "Scenery" row for the three houses; world.md "Spillford"

## Change
- packages/prefabs/src/catalog/homeward-gnome-scenery-b.ts (HOMEWARD_SCENERY_B): each at most 3 units, a door and a
  window, lived-in details (a step, a little pipe, a pot plant):
  - jam-jar-house: a glass jar on its side (transparent-looking pale material) with a lid end and a door in the lid.
  - boot-house: an old boot with a door in the heel and a window in the toe.
  - tin-house: a tin can standing up with a door and a stove pipe.

## Done when
- `npm test -w packages/prefabs` passes for the three ids.

## Out of scope
Every other catalog file.
~~~~

### C6 Prefabs: rewards

~~~~text
Epic: E1 Areas · Issue C6: post-carrier-cap, dusk-lantern-hood, clay-tile-trowel, waypost-pennant-pack
Depends on: E0
Agent: haiku-worker

## Goal
Four achievement reward prefabs in homeward-gnome-rewards.ts that fit their gnome slots.

## Read first
- content.md "Achievements" table (rewards); packages/achievements/README.md step 2; an existing wear-head, wear-back
  and hold cosmetic in packages/prefabs/src/catalog/cosmetics-*.ts for the `wear` offsets

## Change
- packages/prefabs/src/catalog/homeward-gnome-rewards.ts (HOMEWARD_REWARDS):
  - post-carrier-cap: `wear-head`, a soft peaked cap with a brass post-horn badge.
  - dusk-lantern-hood: `wear-head`, a hood with a tiny lit lantern (glow) hanging at the brim. Mark it rare in its about line.
  - clay-tile-trowel: `hold`, a small pointing trowel, grip on the handle.
  - waypost-pennant-pack: `wear-back`, a little pennant on a pole sticking up from a strap.

## Done when
- `npm test -w packages/prefabs` passes for the four ids.

## Out of scope
The achievements catalog (E2.3).
~~~~

### C7 Prefabs: neck rewards

~~~~text
Epic: E1 Areas · Issue C7: seed-packet-pendant and pulley-wheel-pendant
Depends on: E0
Agent: haiku-worker

## Goal
Two neck rewards in homeward-gnome-rewards-neck.ts that clear the gnome's head and face.

## Read first
- content.md "Achievements" (rewards); packages/gnome/README.md "Gear clearance"; an existing wear-neck cosmetic in
  packages/prefabs/src/catalog/cosmetics-neck.ts

## Change
- packages/prefabs/src/catalog/homeward-gnome-rewards-neck.ts (HOMEWARD_REWARDS_NECK): `wear-neck`:
  - seed-packet-pendant: a tiny paper seed packet on a string.
  - pulley-wheel-pendant: a brass pulley wheel on a cord.

## Done when
- `npm test -w packages/prefabs` and `npm test -w packages/gnome` (gear clearance) pass for both ids.

## Out of scope
Every other catalog file.
~~~~

### L1 Lore: places

~~~~text
Epic: E1 Areas · Issue L1: lore entries for the Far Beds' places
Depends on: E0
Agent: sonnet (writing)

## Goal
Every place of the slice and the later regions has a lore entry in the Yard setting, and the Garden Gate's entry knows
this game.

## Read first
- docs/lore/README.md (entry schema), docs/lore/canon.md, docs/lore/settings.md (`the-yard` section)
- docs/design/homeward-gnome/world.md (all), content.md "Lore to record later"
- docs/lore/entries/the-yard/garden-gate.md and two other place entries there

## Change
- New entries in docs/lore/entries/the-yard/ (kind place, tier game, setting the-yard, status canon, games
  [homeward-gnome], sources docs/design/homeward-gnome/world.md): far-beds, pothouse-post, the-soaks, the-spill
  (Spill Head, the Ford and the Narrows inside it), spillford, sodbrushs-can, cobblestair (the Scree, the Stair, the
  Saddle, Cobble Top inside it), post-path; status draft for the later regions: the-slough (with Wormcast),
  the-clippings (with Knotwell), the-heap (with Heaptop), lily-basin. Each: one plain paragraph, "What gnomes say"
  (2-3 lines), "In the games", "Loose threads" where world.md has one (why no mower comes; who writes to the gnome at the Gate).
- garden-gate.md: add homeward-gnome to games, and the post box on the gate with the unsigned letters (a loose thread).
- Run `npm run lore -- find <name>` before each to avoid duplicates. Do not run `npm run lore` without `-- check`
  (L2 works in parallel; the planner regenerates INDEX.md).

## Done when
- `npm run lore -- check` passes.

## Out of scope
People, faction, terms, rulings (L2); settings.md (done in E0).
~~~~

### L2 Lore: people, faction, terms, ruling

~~~~text
Epic: E1 Areas · Issue L2: lore for the Long Post, its people and words, and the Far Beds ruling
Depends on: E0
Agent: sonnet (writing)

## Goal
The Long Post, its terms, every new gnome, the two existing gnomes' new game, and the tone ruling are recorded.

## Read first
- docs/lore/README.md, canon.md, rulings.md (format and the last number), settings.md `the-yard`
- docs/design/homeward-gnome/world.md "Gnomes" tables, content.md "Gnomes" and "Lore to record later"
- docs/lore/entries/the-yard/nettle-haybale.md, foreman-yarrow-teacup.md

## Change
- New entries in docs/lore/entries/the-yard/ (tier game, games [homeward-gnome]): faction long-post (the Yard post
  office's outward round, carriers, the hod, hat-tips; "a gnome's hat is who they are"); terms long-wet, carrier, hod,
  hat-tip, joined-the-post; people burnet-inkpot, plantain-sodbrush, sorrel-dipjug, cress-wadebucket, pip-spillford
  (name "Pip"), comfrey-flintpail, teasel-ropewell, madder-pegbag, vetch-lanternby (the last three: carriers never
  met, known by their pieces). Use the sample lines in content.md in "What gnomes say".
- nettle-haybale.md and foreman-yarrow-teacup.md: add homeward-gnome to games and an "In the games" line each.
- rulings.md: append the next R-number: the Far Beds are a quiet corner of the Yard (the loud tone holds in town; out
  here it is quiet, mowers far away); Applies to: the-yard, homeward-gnome.
- `npm run lore -- find` before each; never run `npm run lore` without `-- check` (L1 works in parallel).

## Done when
- `npm run lore -- check` passes.

## Out of scope
Place entries (L1), the game's lines (L3).
~~~~

### L3 Dialogue lines

~~~~text
Epic: E1 Areas · Issue L3: every line the gnomes say
Depends on: E0
Agent: sonnet (writing)

## Goal
src/data/lines.ts holds two or three short lines for every key the game emits, in the gnomes' own voices.

## Read first
- E1-areas.md "Shared facts" (the full key list); content.md "Gnomes" and the sample lines; world.md gnome notes and
  deliveries; docs/lore/canon.md (house style) and docs/lore/entries/the-yard/nettle-haybale.md
- contracts.md §10 (LINES shape, lineFor)

## Change
- src/data/lines.ts: fill LINES for every key (who per key: <job>.offer/.taken by the giver, grades by the receiver,
  d2.short and d2.bridge Sorrel, cress.* Cress, comfrey.wind Comfrey, yarrow.fence Yarrow, nettle.morning Nettle,
  burnet.ration Burnet). Plain, short, dry, kind; one line under 110 characters; the content.md samples used where
  they fit. Keep lineFor as it is.
- src/data/lines.test.ts: every key in the list has at least two lines and every line is under 110 characters.

## Done when
- The test passes; tsc clean for the file.

## Out of scope
Lore entries (L1, L2).
~~~~

### P1 Cloud save game id

~~~~text
Epic: E1 Areas · Issue P1: a Game enum value for Homeward Gnome's cloud save
Depends on: E0
Agent: sonnet (code generation toolchain)

## Goal
`@lawn/cloudsave` can address a slot for game 'HOMEWARD_GNOME': the proto has the value, and the checked-in Go and TS
code is regenerated.

## Read first
- proto/gnome/common/v1/common.proto (the Game enum and its comment rule); proto/buf.gen.yaml (header: how to
  regenerate, Windows notes); packages/cloudsave/src/index.ts line ~22 (GameName)
- packages/platform-server/internal/service/save.go line ~56 (the server accepts any value in Game_name)

## Change
- common.proto: append `GAME_HOMEWARD_GNOME = 15; // homeward-gnome` to Game.
- Regenerate per buf.gen.yaml (PATH with $(go env GOPATH)/bin; on Windows a --template copy with absolute plugin
  paths, kept in the scratchpad, not committed): only packages/platform/src/gen/gnome/common/v1/common_pb.ts and
  packages/platform-server/gen/gnome/common/v1/common.pb.go may change. If buf cannot run, stop and report (do not
  hand-edit the Go descriptor).
- packages/platform-server/internal/service/save_test.go: if it lists games, add the new one the same way.

## Done when
- `cd packages/platform-server && go test ./internal/service/...` passes; `npx tsc --noEmit -p packages/cloudsave` passes;
  `git diff --stat` shows only those files. Note in the report: the server must be redeployed before the slot syncs.

## Out of scope
The game's cloud.ts (E2.2).
~~~~
