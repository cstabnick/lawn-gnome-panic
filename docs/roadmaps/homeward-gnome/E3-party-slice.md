# E3 Party slice: parcel-dash

Goal: Homeward Gnome surfaces one Gnome Party slice, **Parcel Dash**: 45 s, four carriers with the same lopsided stack
race across a short wet lawn to Burnet on the far side; one verb (walk the load: the stick steers, easing off steadies
you); a fall sends you back to the last waypost. Built from the game's own pure modules, so the slice changes when the
game's balance does.

Depends on: E2 passing (the base game's rules are settled).

Size check (`packages/party/README.md`): 45 s round (maxSeconds 45), one verb, four at once, every seat ends with a
place (finish time, then distance left), state well under 2 KB (about 16 numbers a seat), no menus, saving, music or
netcode. Fits.

Order: E3.0 (the planner, a few minutes), then E3.1 and E3.2 in parallel.

Done when: `npm test -w games/homeward-gnome` (includes `testMinigame` for parcel-dash), `npm run build -w
games/homeward-gnome`, `#minigame=parcel-dash` plays against 3 CPUs on desktop and at 390 x 844 with touch, and the
base game is unchanged (smoke as in E2). AGENT_INDEX's Slice column says `parcel-dash`; the party backlog row says
`building`.

## E3.0 Scaffold and entry split (planner)

1. `npm run new-mini -- homeward-gnome parcel-dash` (writes `src/minigames/parcel-dash.ts` from the template,
   `index.ts`, `minigames.test.ts`, `play.ts`, adds `@lawn/party` to package.json, marks the backlog row `building`),
   then `npm install` at the root.
2. Entry split per `packages/party/README.md` step 5: `git mv src/main.ts src/app.ts`; remove only the `loadMyGnome`
   import and call from app.ts (it keeps `loadOakcount` and `syncCloud`); write the 5-line `src/main.ts` from the README.
3. Stubs so E3.1 and E3.2 own one file each:
   - `src/minigames/course.ts`: the exports of the contract below with trivial bodies.
   - `src/minigames/parcel-dash-view.ts`: `export function createParcelView(ctx: ViewCtx): MinigameView<DashState, DashInput>`
     returning `{ render() {}, input: () => ({ x: 0, y: 0 }) }`.
   - In `parcel-dash.ts`, the types and meta below, `createView: createParcelView`, and template bodies for the rest.
4. AGENT_INDEX.md: `parcel-dash` in the homeward-gnome row's Slice column.

Contract (written by E3.0 into `parcel-dash.ts` and `course.ts`):

```ts
// src/minigames/parcel-dash.ts
export interface DashSeat {
  x: number; z: number; f: number; vx: number; vz: number;
  p: number; q: number; pv: number; qv: number;   // tilt [pitch, roll] and their rates
  mode: 0 | 1 | 2 | 3;                            // 0 walk, 1 stumble, 2 down (fall + get-up), 3 finished
  mt: number;                                     // seconds in the mode
  post: number;                                   // z of the last waypost passed (respawn)
  fin: number;                                    // finish time in s, -1 until finished
  falls: number;
}
export interface DashState { t: number; seats: DashSeat[] }
export interface DashInput { x: number; y: number }   // the stick, -1..1, y = forward (toward the finish)
export const meta = {
  id: 'parcel-dash', title: 'Parcel Dash', game: 'homeward-gnome',
  goal: 'Carry a lopsided stack across the wet lawn to Burnet first.',
  controls: 'Steer with the stick or WASD; ease off to steady yourself. A fall sends you back to the last waypost.',
  maxSeconds: 45,
};

// src/minigames/course.ts (pure)
export const LANE_X = [-4.5, -1.5, 1.5, 4.5];
export const FINISH_Z = -40;
export const POSTS_Z = [0, -10, -20, -30];
export function courseHeight(x: number, z: number): number;
export function courseSlope(x: number, z: number, facing: number): Vec2;   // [along, side] like Terrain.slopeAt
export function courseSlopeDeg(x: number, z: number): number;
export function courseSurface(x: number, z: number): Surface;              // from TERRAIN_PROPS, pieceId null
/** The slice's fixed stack: seed sacks low, a rope on hookL (lopsided), a letter high. */
export function dashHod(): HodSlots;
```

## E3.1 Slice rules and the course

~~~~text
Epic: E3 Party slice · Issue E3.1: parcel-dash init/step/cpu/result/report and the course
Depends on: E3.0
Agent: haiku-worker

## Environment
Read docs/roadmaps/homeward-gnome/_env.md first. One other worker (E3.2) is writing src/minigames/parcel-dash-view.ts.

## Goal
The slice's simulation, built from the game's own rules: speed from rules/move.ts, balance from rules/balance.ts, the
stack from rules/load.ts; a short wet lawn course; CPUs that steer and ease off when wobbling.

## Read first
- packages/party/README.md (size rules, "The result report"); packages/party/src/types.ts (MinigameDef); the contract
  in docs/roadmaps/homeward-gnome/E3-party-slice.md
- src/rules/move.ts (speedFor, approachVelocity, turnToward), src/rules/balance.ts (tippingA, rightingK, staticOffset,
  integrateAxis, zoneOf, disturbValues, DisturbIn), src/rules/load.ts (centreOfMass, loadRatio, stackHeight,
  emptyHod, putItem), src/config.ts (WOBBLE, STUMBLE, FALL, STUMBLE_T, FALL_T, GETUP_T, TERRAIN_PROPS)

## Change (only these two files)
- src/minigames/course.ts: bands by z (all lanes): 0..-6 grass, -6..-14 longgrass, -14..-17 shallow water (depth
  0.12, a puddle: shallow props, current 0), -17..-24 longgrass, -24..-28 mud, -28..-34 longgrass on a 6 deg side tilt
  (height rises toward +x), -34..-42 grass. Height = 0.12 * sin(0.7 z) * cos(0.5 x) plus the tilt band. Slopes by
  central differences. dashHod: low seedSack x2, hookL rope x2, high letter x1 (about 8.2 kg, lopsided left).
- src/minigames/parcel-dash.ts (keep the contract types and meta):
  - init(seats, rng): each seat at (LANE_X[i], 0), facing PI (toward -z), still, mode 0, post 0, fin -1.
  - step(s, inputs, dt, rng): s.t += dt. Per seat (input null = no stick): mode 3 skips. mode 2: after FALL_T + GETUP_T
    -> mode 0 at (LANE_X[i], post), tilt 0. Else: stick -> world dir (x right, y toward -z), magnitude m; surface =
    courseSurface; target speed = m * speedFor(surface, slopeDeg, r, 'walk', false, zone === 'wobble') (0 in mode 1);
    approachVelocity and turnToward; move; keep x within its lane +-1.4. Balance: com = centreOfMass(dashHod()) and r =
    loadRatio once (module constants); a = tippingA(r, com.height), k = rightingK(100, false); offsets = staticOffset(com);
    disturbances = disturbValues({ slope, accel, speed, yawRate, wind 0, stackH: stackHeight(dashHod()), current 0,
    depth, push 0, bump, slip, slopeDeg, comFore: com.fore, n1..n4 = rng() * 2 - 1 }); integrateAxis for pitch (input 0)
    and roll (input 0: no lean button in the slice; easing off is the defence). zoneOf: entering 'stumble' -> mode 1,
    recover under STUMBLE, fall past FALL or after STUMBLE_T -> mode 2, falls++. Passing a POSTS_Z sets post. z <= FINISH_Z
    -> mode 3, fin = s.t.
  - cpu(s, seat, rng): toward (LANE_X[seat], FINISH_Z): y 1 (x steers back to the lane centre); scale 0.35 when
    max(|p|, |q|) > 0.8 * WOBBLE, 0 in mode 1; plus (rng() - 0.5) * 0.1 noise.
  - result(s, timeUp): all finished -> places by fin; timeUp -> finished first by fin, then the rest by distance left
    (z - FINISH_Z); ties share a place.
  - report: stats Time (s, 1dp, lower) and Left (m, 1dp, lower); headline '<name> delivered first in 31.4s!'; notes
    'No falls!' for a finisher with 0 falls.
- src/minigames/parcel-dash.test.ts: a CPU-only run (4 CPUs, seeded rng) finishes or times out with valid places; a
  seat with no input stays at the start without falling for 10 s; state JSON under 2 KB.

## Done when
- `npm test -w games/homeward-gnome` passes (testMinigame included).

## Out of scope
The view (E3.2), every game file outside src/minigames.
~~~~

## E3.2 Slice view

~~~~text
Epic: E3 Party slice · Issue E3.2: the parcel-dash view
Depends on: E3.0
Agent: haiku-worker
Port: 5262

## Environment
Read docs/roadmaps/homeward-gnome/_env.md first. One other worker (E3.1) is writing src/minigames/parcel-dash.ts and
course.ts; you only import their exports (the contract in E3-party-slice.md).

## Goal
Every screen sees the four carriers walking their loads across the lawn with the game's own walk layer, hod and cargo.

## Read first
- packages/party/src/types.ts (ViewCtx, MinigameView, PadState); packages/party/README.md (view rules: own lights and
  sky, overlay in ctx.ui, smooth movement)
- src/walk/layer.ts (createCarryWalk), src/walk/signals.ts (WalkSignals fields), src/view/carrier.ts (applyCarryPose),
  packages/gnome/src/gear.ts (buildGear)

## Change (only this file)
- src/minigames/parcel-dash-view.ts: createParcelView(ctx):
  - Scene: background 0xa9cbe8, hemisphere + a shadowed sun; a ground mesh 16 x 50 m over the course (courseHeight,
    vertex colours by courseSurface type: grass 0x6f9a4a, longgrass 0x5d8a3c, mud 0x4e3a28, water band 0x4f7f86 as a
    separate transparent plane 0.12 above the band's ground with flatLayer); 'waypost' prefabs (mode 'keep-going') at
    each POSTS_Z beside every lane; 'pothouse-post' (scale 1.5) and a Burnet gnome at (0, -43).
  - Per seat: createGnomeModel(seat.look, { overrideEquipment: ['back'] }), buildGear('back', 'carrier-hod') on its rig
    with soil-sack x2 on slot-low, rope-coil on hook-l, sealed-letter on slot-high; a createCarryWalk() each; every
    render: smooth the seat's x/z/f toward the state (1 - exp(-dt * 15)), build WalkSignals by hand (speed from the
    smoothed motion, load 0.55, loadHigh 0.6, tilt [p, q], stumble, mode 0/2/3 (fall for mode 2 while mt < FALL_T,
    getup after), ground arrays and slope from course.ts, everything else 0, stamina 1), pose = walk.layer.update,
    model.update(zero-velocity state), applyCarryPose(model, pose). A small seat-colour ring under each gnome.
  - Camera: behind the start, height 6, following the leading seat's z (smoothed), looking toward -z.
  - input(pad): { x: pad.x, y: pad.y }.
  - dispose: nothing extra (the runner disposes the scene).

## Done when
- `npx tsc --noEmit -p games/homeward-gnome` clean for the file; with the dev server on 5262,
  `http://localhost:5262/#minigame=parcel-dash` plays (WASD) on desktop and with touch at 390 x 844 (screenshots);
  `bash tools/smoke.sh "http://localhost:5262/#minigame=parcel-dash"` has no console errors.

## Out of scope
parcel-dash.ts, course.ts, everything outside src/minigames.
~~~~
