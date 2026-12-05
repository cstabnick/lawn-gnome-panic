Epic: FX13 wave 2, issue C (Sonnet): the Gill Ford is water crossing a stream, not a dark rectangle
Depends on: issue A (the re-laid climb shifts the fords' `s`, not their place on the ground; it has landed)
Findings: G4#21 (should), G4#22 verge seam (could, only the part in `run.ts`)

(Paste of `_env.md` goes here when launched.) Your port: 5523. Shots dir: `C:\Users\cpsai\AppData\Local\Temp\fx13-C\`.
Editor shots (before): `gillFord.png`, `ford2.png`, `runMid.png`.

## Goal
At the Gill Ford (and Spore Splash, the run's second ford) the "water" today is a dark, translucent, straight-edged
rectangle laid over the road and 12 m out onto the grass on both sides; it reads as a shadow. Make each ford read as
water crossing a stream: a sheet cut to the road width plus a short curved overflow with a shaped outline; the water
look (light flow scroll, foam at the edges, a lighter, clearer colour); stepping stones on one side; and a visible
stream bed (a darker wet channel with reeds) running away on both sides, so the ford crosses something.

## Read first
- `src/capwood/run.ts`: `buildFordPool(track, ford, map)` (a grid of `CELL` = 1.5 m quads along the road from
  `s - len/2 - 2` to `s + len/2 + 2` and across `±reach`, kept where `waterAt(x, z)?.ford`; material `CAP_WATER`
  0x5f6a2c, opacity 0.75, `flatLayer(m, 'decal')`), `rippleTexture()`, `createCapwoodRunDressing` (builds the surface with
  `buildDirtTrackSurface`, places `runPlan` props with `buildStaticCells`, adds the pools, scrolls `ripple.offset` in
  `update`).
- `src/raceTrack/trackDef.ts` lines 15-30 and ~600-630: `TrackFord { id, name, s, len, depth, dip, reach? }`, how the
  ford's dip and water are made (`fordAt`: water stands where the ground is below `bottom + depth`, within `reach`,
  default `barrierOffset + 4` = 12 m). The physics (`waterAt`, waterlog) is not yours: you change only what is drawn.
- `src/raceTrack/defs/capwoodRun.ts`: `fords` (`gill-ford`, `spore-splash`), `width: 9`, `barrierOffset: 8`. Read only.
- `src/capwood/runPlan.ts`: where the ford signs stand (read only; another issue owns it).
- `@lawn/depth`: `flatLayer(material, LAYER.x | 'decal')`, `LAYER` names (see `packages/depth/src/`).

## Change (only `src/capwood/run.ts`, plus a new test `src/capwood/run.test.ts` if you need one)
- The sheet: keep a quad only when `|lat| <= halfWidth + overflow(sAlong)`, where `halfWidth = width / 2 + 0.6` and the
  overflow is a smooth bulge (0 at the ends of the ford, 2-3 m in the middle, plus a little seeded noise) so the outline
  is curved, not straight. Use a finer cell near the edge if the outline looks stepped (or trim the edge quads to the
  curve). Water colour lighter and clearer (a peaty green-brown, e.g. 0x7a8a4a to 0x8c9a5a, opacity 0.6-0.7), a slow
  flow scroll across the road (the stream's direction), and a foam line along the outline (a thin pale strip
  `0xe8ecd8`, its own `flatLayer` above the water's layer, opacity ~0.5, broken into dashes).
- The stream bed on both sides: a darker wet channel 3-5 m wide running from each side of the ford out 15-25 m,
  gently meandering (seeded), draped on the ground with `heightAt` (a decal on `LAYER.area`/'decal', dark wet earth
  ~0x3e4a2a with a thin water strip down its middle), with `reed-clump` / `reed-bed` prefabs along its banks (placed
  through the same `buildStaticCells` placements list), a few `garden-rock`s. Keep them out of the road
  (`track.locate(x, z)` lat > `barrierOffset + 0.5`) and away from the plan's props and signs (2 m).
- Stepping stones: 5-7 `stepping-stone` prefabs across the overflow on one side of the road (a walker's crossing just
  off the carriageway, outside `barrierOffset`), slightly irregular spacing.
- G4#22 verge (only if it is in `run.ts`): if the thin bright yellow-green line along the road edges comes from a
  mesh this file builds, soften it (blend or remove the hard bright edge). If it comes from `buildDirtTrackSurface`
  (`src/raceTrack/trackMesh.ts`, shared with Rutbottom, not yours), leave it and report where it comes from.

## Done when
- `cd games/gnome-theft-auto && npx vitest run src/capwood/runPlan.test.ts src/raceTrack/capwoodRun.test.ts src/raceTrack/trackMesh.test.ts` passes (exit 0)
  (`runPlan.test.ts` builds the dressing with a fake DOM and checks there is a pool mesh per ford: keep that true).
- `npx tsc --noEmit -p games/gnome-theft-auto` shows no errors in your files.
- Shots (port 5523): find each ford's centre with a probe (`TRACKS['capwood-run'].frame(f.s, 0)`; the Gill Ford is
  near (290, -1151), Spore Splash near (262, -1197)); shoot each from the road about 20 m before it, from the side
  (on a stepping stone), and at `--size 390x844`; and one at `?time=night`. Compare with `gillFord.png` and `ford2.png`.
  Iterate until it reads as water crossing a stream. Run the z-fight check (see Environment) at the Gill Ford.

## Out of scope
The ford physics and depths, `capwoodRun.ts`, `runPlan.ts`, `trackDef.ts`, `trackMesh.ts`, the forest files.
