Epic: HB2-1 golf play
Issue: A — fairway shapes and ground layers (Sonnet)
Depends on: none

## Environment
Read docs/roadmaps/gta-batch-3/review/fix/HB2/env.md first (repo, toolchain, parallel workers, rules, screenshot tool).
Your shot folder: docs/roadmaps/gta-batch-3/review/shots/HB2/A

## Goal
Each hole's fairway becomes a real golf fairway shape instead of a constant-width straight ribbon (user: "the
fairways seem to be offset wrong. they are just squares"): a smooth centreline that rounds the doglegs, a width that
varies (a neck after the tee carry, wider landing areas, a waist, then a flare into an apron that meets the green's
fringe), softly wobbly edges, mowing stripes that follow it, drawn flat on draw layers. The ball's lie uses the same
shape (fairway inside, rough outside), so what you see is what you play. Also lower the course ground's draw layers so
the ground stops drawing through the club, the feet and the ball (user: "I also see them clip through my club").

## Read first
- games/gnome-theft-auto/src/golf/greens.ts: `holeGround(h)` (the current fairway: `ribbon()` along `h.path` from
  `h.fairwayStart` to `L - h.green.r`, width `h.fairwayWidth`, stripes every 6 m on LAYER.area, fairway LAYER.tint),
  `flat(color, layer, lit)`, `disc`, `annulus`, `patch`, `roundedRect`; the tee box (`fringeTee` LAYER.area, `tee`
  LAYER.edge, tee stripes LAYER.marking), green (LAYER.marking), fringe annulus r..r+1.2 (LAYER.edge), cup
  (LAYER.marker), bunkers and ponds (LAYER.decal), pond bank (LAYER.edge), ripples (LAYER.marker).
- games/gnome-theft-auto/src/golf/types.ts: `HedgeworthHole` (tee, `path` polyline tee -> dogleg corners -> green
  centre, fairwayWidth, fairwayStart, green {x, z, r}, bunkers, ponds), `HOLES` (9 holes), `distToLine(path, x, z)`,
  `inPlay()` (scenery keeps out of `fairwayWidth/2` of the path and `green.r + 3` of the green: your shape must stay in
  that band, or scenery will stand on the fairway).
- games/gnome-theft-auto/src/golf/course.ts: `golfLie(gx, gz)` returns `featureLie(HOLES_YD, gx, gz)` (@lawn/golf).
  featureLie order: green (< r) > sand (< 0.9 r) > fringe (< r + 2.5 yd) > tee (square, half 5 yd) > fairway (distance
  to path < fairwayWidth/2 and along > fairwayStart) > water (pond, < r) > rough. HOLES_YD = the holes in yards.
- games/gnome-theft-auto/src/golf/course.test.ts, nine.test.ts, greens.test.ts: what they assert about lies and meshes.

## Change
- NEW games/gnome-theft-auto/src/golf/fairway.ts (pure, no three.js, world metres):
  - `export interface FairwaySample { s: number; x: number; z: number; nx: number; nz: number; half: number }`
    (s = metres along the shaped centreline; (nx, nz) the unit normal to the left; half = half width at that point).
  - `export function fairwaySamples(h: HedgeworthHole, step = 1.5): FairwaySample[]`: the centreline is `h.path` with
    each corner rounded (Chaikin corner cutting, 3 passes, or arcs), plus a gentle deterministic sideways sway (seeded
    from h.number, never Math.random) on long legs so straight holes do not read as rulers; from `h.fairwayStart` to
    the green. Half-width profile, deterministic per hole: ~0.4 x fairwayWidth/2 at the start (a neck), ~1.0 around the
    landing areas (par 4: around 45-60 % of the length; par 5: around 40 % and 75 %; par 3: one gentle bulge), ~0.6 at
    a waist before the green, flaring to an apron of at least `green.r + 1` as it reaches the green. Small edge wobble
    (half *= 1 + 0.06 * sin(...)). Clamp so every edge point stays within `h.fairwayWidth / 2` of `h.path`
    (`distToLine`), except inside `h.green.r + 3` of the green centre.
  - `export function inFairway(h: HedgeworthHole, x: number, z: number): boolean`: inside the shape (nearest
    centreline segment, interpolated half width). Cache samples per hole in a module Map; lies are checked per ball
    step and per preview, so keep it cheap (an early bounding-box reject per hole).
  - `export function fairwayAt(x: number, z: number): boolean`: any hole.
- NEW games/gnome-theft-auto/src/golf/fairway.test.ts: edges stay inside the inPlay band (outside the green zone) on
  every hole; width varies (max half / min half > 1.8 on every par 4 and 5); smooth (turn between consecutive samples
  < 12 degrees); reaches the green (last sample within green.r + 1.5 of its centre); `inFairway` true at centreline
  midpoints, false 1 m outside an edge.
- games/gnome-theft-auto/src/golf/greens.ts: replace `holeGround` with meshes built from `fairwaySamples(h)`: a
  triangle strip between the left and right edges (x ± nx * half), vertices on the terrain (`heightAt(x, z) + LIFT`;
  use `courseGroundY` where it is higher, near the green, so the apron meets the green's rise). Stripes: alternating
  bands across the fairway every ~6 m along s, in the same outline (they follow the curve and width). A slightly
  lighter "first cut" band (~0.8 m) along both edges, so the outline reads. New layer plan, lowest to highest, no two
  overlapping surfaces on one layer: fairway LAYER.tint; stripes and first cut LAYER.area; fringe LAYER.road; green
  LAYER.edge; cup LAYER.marking. Tee: tee fringe LAYER.tint, tee top LAYER.area, tee stripes LAYER.road. Bunkers,
  ponds, banks and ripples: keep them drawing over the fairway and its stripes (decal / edge / marker are fine if
  they still sort right). Lower layers mean a smaller polygon offset, which is what pulled the ground through the
  feet, ball and club at grazing camera angles. Keep `teeMarkerSpots`, `pondReeds`, tee furniture, flags, cart paths
  and everything else as they are.
- games/gnome-theft-auto/src/golf/course.ts `golfLie`: `const l = featureLie(HOLES_YD, gx, gz)`; when `l` is
  'fairway' or 'rough', decide by the shape: `fairwayAt(world x, world z)` (toWorld) -> 'fairway'; else if l was
  'fairway', a pond under the point (HOLES_YD ponds, distance < r) -> 'water', else 'rough'. Other lies unchanged. Do
  NOT change packages/golf.
- Update existing golf tests only where they asserted the old straight band; keep their intent (e.g. pick a point
  from fairwaySamples for "this is fairway").

## Contract
Exports above, exact names. Nothing else imports greens.ts internals.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `cd games/gnome-theft-auto && npx vitest run src/golf` passes.
- Shots (holes 1, 3, 5, 8; desktop): the fairway reads as a curved, varying-width shape leading to the green, the
  stripes follow it, no rectangles; the fairway lies where the hole goes. Check -walk, -flight1, -flight2.
- Report: files changed, test counts, which shot shows what.

## Out of scope
view.ts, runtime.ts, hud.ts, swingPose.ts, round.ts, yard.ts, types.ts (read only), packages/*.
