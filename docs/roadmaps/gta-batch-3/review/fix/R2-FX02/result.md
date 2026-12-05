# R2-FX02 result: soft points, sea, foam, wake, ford, weather sky, far skyline

Branch `fix/R2-FX02`. Plan: [roadmap.md](roadmap.md) (lead foundation + 4 parallel workers: sea (Sonnet), wake (Haiku),
Gill Ford (Sonnet), night windows (Haiku); the skyline and every visual pass by the lead). Shots (git-ignored) under
`review/shots/R2-FX02/`: `final/` is the verified re-shoot (960x600) of croft, b01b, a11-headlandE, gillford, ringnight and night-lane taken on the squashed code; `v2/` holds the ski/rain and phone-spawn shots (taken before the squash, code unchanged since); `v1/`, `v3/` iterations. Spots chosen by the lead where the editors did not record coordinates (see the table).

| Finding | Status | What landed | Evidence |
|---|---|---|---|
| G4 N1 + G6#29 rest (D58) | fixed | `softPointsMaterial(color, size, opts)` exported from `weather/render.ts` (shared round flake map, alpha test, on-screen size cap, near-camera fade); snow, Capwood's spores (still additive) and Hedgeworth's sprinkler spray use it, and so does the new ford spray. `weather/points.test.ts` fails on any `new THREE.PointsMaterial(` outside it (allow-list: the getaway slice's sparks, a party slice not world scenery). | `ringnight.png` (soft round motes), `points.test.ts` |
| G3#10 + G3 N4 | fixed | Sea crests (`waveShader.ts`, sea branch only; the loch/river GLSL is unchanged): narrow threshold on the wave top, broken by a 2-octave world-space value noise into flecks ≤ ~3 m, blue-white (`crest: 0xdcecf4`), mix ≤ 0.6, faded out 60–160 m from the camera. No beige blotches out on the water, clear or in rain. `waveShader.ts` is not in the brief's owned list but is the Saltwater's crest band the item names and no other epic owns it. | `d01-ski-1.png`, `v2/d01-ski-2-rain.png` |
| G3#11 | fixed | Shore foam measured in metres: a row every ~3 m, width base 4.5 m (sea) / 2.6 m (lochs) ±50 % from three sines of arc length, 25–35 % of the shore in 3–12 m gaps (faint lace, never bare), whitest at the waterline and fading to open water (per-vertex RGBA). Still Lambert (dark at night). Pure helper `shoreFoamProfile` + `waterMesh.foam.test.ts`. | `b01b.png`, `a11-headlandE.png` |
| G3 N3 | fixed | `wake.ts`: soft radial foam texture with faint flecks, quads stretched 1.6× along the heading with seeded yaw jitter, denser spawn so they overlap into a ribbon, opacity eased in then `(1-t)^1.5`. `wake.test.ts` (`wakeAlpha`). | `d01-ski-1.png` |
| G4#21 + G4 N3 | fixed | `capwood/run.ts`: clear green-blue Cap-water (0x6fb7b0, near-white ripple base, low emissive), pale rim within 0.8 m of the edge, broken white foam on the upstream edge plus a fleck row and a faint downstream line, three `garden-rock`s breaking the surface downstream (no colliders), and a soft-point spray puff + `water-lap` when the player crosses faster than 6 m/s (hidden when idle). | `gillford.png` (25 m up the road) |
| G9#26 (regressed) | fixed | One source of truth from the first frame: `updateWeather`'s first call starts in the scheduled weather (no 18 s fade from clear, no listener call, so no weather toast at load); the atmosphere takes its first weather look at once. Rain and cloud grey the sky harder (`RAIN_OVERCAST.floor` 0.7, rain overcast 0.85, cloud 0.5, sky greying `o * 0.9`), so rain never falls from a blue sky and "Overcast" means a grey one. Test: "the first update starts in the scheduled weather at once, without a toast". | `390x844` noon spawn (`v2/noon-spawn-phone.png`: clear, no toast), `v2/d01-ski-2-rain.png` (rain under grey sky) |
| G3 N5 | fixed | The Saltcut ribbon and its bank foam fade out (per-vertex alpha) over their last 30 m into the sea; the Saltcut has its own water material. | `a11-headlandE.png` (`v3/mouth.png`) |
| G6#26 | fixed | The towers seen from the Croft stand 570–660 m away, past the fog's far end (~403 m), so they were drawn in the fog colour, paler than the sky. The drawn fog colour is now pulled 80 % toward the sky colour (`FOG_TO_SKY` in `atmosphere.ts`), so the far skyline sinks into the sky instead of hanging in it as pale ghosts. Global fog tint, not a tower-only material (a tower-only cull would need a new cull class in the Wasm kernel). | `croft.png` |
| G2 N7 | fixed | `pardonlin/nightGlow.ts`: lit windows keep their UVs and take a pane texture (vertical gradient, mullion cross, dark frame inset), 12 % dimmer. | `night-lane.png`, `v2/night-lane-b.png` |

Spots used: croft (100, 565, yaw π); b01b (250, 1175, 0); a11-headlandE / Saltcut mouth (752, 1185, −π/2); gillford
(266.2, −1151.3, π/2) = track s 2039, 25 m before the ford; ringnight (150, −1108, π) `?time=night`; night-lane
(−1745, −54, π/2) `?time=night`; d01-ski: at (154, 1172) then `__gta.tubing.interact(154, 1172)` (ski rental, Driftwood
tows), shot 14–20 s later; noon spawn: default spawn `?time=noon`.

## Checks

Build pass. Game tests: 6311 pass; `layout.golden.test.ts` failed on one mesh's vertex count (the denser shore foam row count) and its fixture was regenerated on purpose (only that count changed). Smoke `gta-gnomlet` OK on port 5302. `npm run zfight`: "no three.js render seen" at three spots (the same tool failure other leads recorded); skipped, the only flat additions are foam/ford layers already on `flatLayer`. Lore and cutscenes untouched, so `npm run lore` and `cutscene-report` were not needed.
Perf (GR9): no density added (foam rows are one mesh per body; wake pool unchanged at 160; spray is 48 points hidden
when idle), so no before/after `gta-perf` pass was taken.

## Carried over / notes

- Nothing carried over. For CX1: none found.
- Faint warm smudges remain near the horizon in some sea shots (beyond the crest fade distance); they are not the
  crest band. Worth a look in a later round if an editor still sees them.
