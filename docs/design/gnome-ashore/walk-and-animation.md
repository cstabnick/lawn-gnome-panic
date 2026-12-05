# Gnome Ashore: walk and animation

Goal: the gnome walks like a small heavy clay body on sand, rock and scree: stride and cadence follow speed, the planted
foot does not skate, the body rises and falls over the stance leg, arms counter-swing, the hips drop to reach the lower
foot on uneven ground, and the body leans into slopes, turns and loads. All of it is procedural, all of it game-side, on
top of the shared rig, with no change to `packages/gnome`.

## What the rig really has (read before tuning)

From `packages/gnome/src/model.ts` and `types.ts` (`createGnomeModel(look)` returns a `GnomeModel`):

| Part | Where | Notes |
|---|---|---|
| `object` | world position (feet) and yaw (`facing`) | `object > flip > flipOffset > rig` |
| `rig` | the body; rotation is about the **feet** | `rx > 0` leans forward, `ry > 0` turns left, `rz > 0` tilts right; `position.y` is lift |
| `legs.left/right` | hip pivots at y 0.30, x +/-0.10 | one rigid box (pants 0.30 long) plus a baked boot: **no knee, no ankle** |
| `arms.left/right` | shoulder pivots at y 0.62, x +/-`ARM_X` (0.30) | rigid: **no elbow**. `x < 0` swings forward. Left `z > 0` / right `z < 0` is outward |

The built-in cycle in `model.update(p, dt)` (grounded branch): `phase += dt * speed * 2.2`, legs `+/-0.8 * min(1, speed /
TUNING.moveSpeed)` with `TUNING.moveSpeed = 5.5`, arms at -0.8x the legs, `rig.position.y = |sin| * 0.06`, plus
`WALK_SWAY` (0.04) and `WALK_LEAN` (0.03) added to `rig.rotation` as deltas; squash and stretch on `rig.scale`. It is flat
ground only: no terrain, no slope lean, and the stride does not match speed, so feet slide.

`@lawn/procedural` (`packages/procedural/README.md`) gives `createProceduralLayer`, `applyBlend`, `blendPose`, `lerp`,
`stepSpring`/`newSpring`, with `Signals = Record<string, number | number[]>` and `Pose<Part>` = per-part `[x, y, z]` plus
`lift`. Gnome Theft Auto is the prior art: its `src/anim/procedural/layer.ts` (`toSignals` seam), `src/anim/animator.ts`
(`applyPose`, `BLEND` 0.2 s) and the walk overlays in `src/anim/styles.ts`. It cannot be imported across games; copy the
pattern, not the code.

## The plan in one paragraph

Each frame the game calls `model.update()` with the horizontal velocity zeroed, so the built-in cycle holds a neutral
stand (legs and arms at 0, lift 0, sway decaying to 0) while keeping squash and stretch, the airborne pose and `setDead`.
Then a game-local **gait layer** (`src/anim/gait.ts`, built with `createProceduralLayer`) solves the whole walking pose
from plain-number signals, the game blends it with `applyBlend(weight, pose, layer.rest)`, and its own `applyGait()`
writes it to the pivots. Knee flex, which the rig does not have, is faked by shortening a leg along its own axis
(`leg.scale.y`): on a 0.30 m leg with a 0.08 m boot that reads as a bent knee and lifts the boot.

## Frame order

```
physics step              -> PlayerState, ground samples
model.update({ ...state, velocity: (0, vy, 0) }, dt)    // neutral stand + squash/stretch/airborne
signals = toSignals(world)                               // the only place that knows game objects
pose    = applyBlend(gaitW, gait.update(dt, signals), gait.rest)
applyGait(model, pose)                                   // pivots, leg scale, rig rotation/lift
holdPose(model, tool) / actionPose(...)                  // right arm while holding, gather one-shots
emote.update(dt, moving)                                 // @lawn/emotes, idle only
```

`gaitW` ramps 0 -> 1 in 0.1 s when grounded and not in a one-shot that owns the legs; 1 -> 0 in 0.1 s when airborne, so
the model's own air pose (`LEG_AIR_*`, `ARM_AIR`) takes over in jumps and falls.

## Layer contract (`src/anim/gait.ts`)

```ts
type GaitPart = 'legL' | 'legR' | 'armL' | 'armR' | 'body' | 'kneeL' | 'kneeR';
// kneeL/kneeR are pseudo-parts: x = leg compression 0..0.35 (applyGait sets legs.*.scale.y = 1 - x); y, z unused.
export const gait = createProceduralLayer<GaitPart>({ id: 'gait', parts: [...], rest: {}, update(dt, s, state) { ... } });
```

Signals (numbers only; flags 0/1):

| Signal | Meaning |
|---|---|
| `speed` | horizontal ground speed, m/s |
| `accel` | forward acceleration, m/s^2 (smoothed) |
| `yawRate` | turn rate, rad/s |
| `slopeFwd`, `slopeSide` | ground gradient along facing (+ = uphill) and to the gnome's left |
| `footL`, `footR` | ground height under each foot minus ground under the root, m |
| `water` | water depth at the root, m |
| `load` | carried heft / carry limit, 0..1.3 |
| `limp` | 0 or 1 (Soundness < 35), `limpSide` -1 left / +1 right |
| `cold` | 0..1 (1 at Warmth 0, 0 at Warmth >= 25) |
| `holdR` | 1 when a tool is in the right hand |
| `surface` | 0 sand, 1 rock, 2 scree, 3 compost, 4 shallow water (for sink and sounds) |

State: `phase` (0..2pi per stride = two steps), springs for `lift`, `pitch`, `roll`, `kneeL`, `kneeR` (`newSpring()`).
The layer also returns step events through a callback the game passes at creation (`onStep(foot, surface)`), for
footprints and footstep sounds; poses stay pure numbers.

## Gait numbers (`src/anim/gaitTuning.ts`)

**Speeds** (mechanics.md): walk 1.5 m/s, sprint 3.2 m/s. Walk and run parameters blend by speed between 2.0 and 2.6 m/s.

**Cadence and stride.** `cadence(v) = clamp(1.4 + 1.1 v, 1.4, 5.0)` steps/s; step length `v / cadence` (walk 3.05 steps/s,
0.49 m; sprint 4.9 steps/s, 0.65 m). `phase += pi * cadence * dt`.
Leg swing amplitude `A = min(0.75, asin(min(0.95, step / (2 * 0.30))))`. A 0.30 m leg at 0.75 rad covers 0.41 m, so
at walk about 15% of the step is unaccounted for: the budget is **at most 20% stance slip at walk**; the run covers the
rest with a flight phase. (Short legs are why gnomes look busy; that is the point.)

**Stance and swing.** Stance fraction `beta = 0.62` at walk, `0.40` at run. In stance the leg angle moves **linearly**
from `-A` (front) to `+A` (back), which matches a planted foot under a body moving at constant speed; in swing it returns
with smoothstep easing. Left and right are half a stride apart.

**Knee (leg compression, `knee*` x).**
- Swing: `0.18 * sin(pi * s)` (s = swing progress 0..1): about 5 cm of boot clearance.
- Loading response: 0.06 at heel strike, easing to 0 over the first 30% of stance.
- Run stance: 0.10 at mid-stance (the run's compression).
- Terrain: plus the foot-planting term below. Clamp 0..0.35. Sprung (`stepSpring`, rate 30, damping 1).

**Body bob (`lift`).** Walk: inverted pendulum, highest at mid-stance: `+0.025 * cos(2 * phase)` shifted so the peak is at
mid-stance, scaled by `v / 1.5`. Run: lowest at mid-stance (-0.03), highest in flight (+0.04).

**Sway and twist (`body`).** Roll toward the stance leg `rz = 0.04 * sin(phase)` (one sway per stride). Hip twist
`ry = 0.06 * sin(phase) * min(1, v / 1.5)`, opposed by the arms.

**Arm counter-swing.** Each arm opposes its own side's leg: `arm.x = -leg.x * k` with `k = 0.6` walk, `0.9` run. Run adds a
forward bias `-0.35` to both arms (bent-arm look without elbows). Outward `z` 0.08 at rest; arms only move outward, never
inward (the torso is 0.24 wide at the bottom; GTA needed `armClear.ts` for inward poses). With `holdR`: right arm swing
x0.3 around a base of `-0.3`.

**Lean.**
- Speed: `rx += 0.03 + 0.03 * v / 3.2`.
- Acceleration: `rx += clamp(0.04 * accel, -0.06, 0.10)` through a spring (rate 8, damping 0.7): a start leans in, a stop
  rocks back and settles.
- Slope: `rx += clamp(0.45 * slopeFwd, -0.12, 0.22)`: forward up a hill, back a little going down. Downhill also shortens
  the step (cadence x1.1, `A` x0.85).
- Turns: `rz += clamp(-0.08 * yawRate * v / 3, -0.12, 0.12)`: lean into the turn.
- Load: `rx += 0.08 * min(1, load)`, cadence x(1 - 0.1 * load), arm swing x(1 - 0.4 * load).
- Side slope: no roll (people stay upright on a side slope); the uphill leg compresses instead (foot planting).

**Foot planting on uneven ground (leg-length IK).**
1. At heel strike the foot's world xz is latched (this is also where the footprint goes). The foot estimate is the hip
   (`object` position plus `(+/-0.10, 0, 0)` turned by `facing`) plus `0.30 * sin(legAngle)` forward.
2. The game samples `groundAt(x, z)` (terrain plus rock colliders) at both feet and at the root, giving `footL`, `footR`.
3. **Pelvis drop:** `lift += clamp(min(footL, footR), -0.12, 0)`: the body lowers to reach the lower foot.
4. **Higher foot:** that leg's knee `+= clamp(|footL - footR| / 0.30, 0, 0.30)`.
5. The swinging foot uses the ground at its predicted landing point, so the leg is already the right length when it lands.
6. Steps higher than 0.09 m difference between the feet show a floating boot; anything over 0.3 m is a step-up or jump
   in physics, so it never needs more.
The ankle does not exist: the boot pitches with the leg. Keeping the slope lean within the slope angle keeps soles within
about 10 degrees of the ground, and the sand sink hides the rest.

**Surfaces.** Sand: `lift -= 0.015` (the feet sink) and a footprint per step. Scree: cadence x0.85, `A` x0.8, arms out
(`z +0.25`) for balance; sprinting on scree slopes > 0.6 triggers a slide (physics) and a stumble one-shot. Shallow water
(0.25-0.6 m): high stepping (swing knee peak 0.30, forward reach `A` x1.15), arms raised out of the water (`x -0.6`,
`z +0.3`).

**State overlays.**
- **Limp** (Soundness < 35): the `limpSide` leg's stance is 30% shorter and gets an extra 0.10 knee on loading; the body
  dips `rz 0.05` toward the good side. A cracked gnome favours a leg.
- **Shiver** (`cold > 0`): `rz += 0.02 * cold * sin(2 pi 9 t)`, arms pulled in to z 0 and forward to x -0.2, cadence x0.95.
- **Idle** (speed < 0.1): the current swing finishes and plants within 0.25 s (no pop to zero), then breathing
  (`rx 0.015` at 0.25 Hz) and a weight shift every 4-7 s (`lift -0.01`, `rz 0.02`). `@lawn/emotes` may play here.

## Other procedural layers (same contract, same file folder)

| Layer | Parts | Shape |
|---|---|---|
| `swim` | all | body `rx 1.2` with lift set so the torso rides the water surface; legs flutter +/-0.3 at 3 Hz; arms breaststroke (x -2.4 to -0.8, z out to 1.2) at 0.8 Hz scaled by speed |
| `climb` | all | ladder: arms alternate x -2.6 +/- 0.3, legs x -0.6 +/- 0.3 alternate, body rx -0.05; one rung (0.3 m) per half cycle so hands and feet match the climb speed |
| `getUp` | all + lift | one-shot 2.0 s from face-down (body rx 1.5, lift 0.24) through a kneel (legs x -1.2, lift -0.15) to stand; spawn and respawn |
| `gather` | all + lift | crouch: legs x -0.6, knee 0.2, lift -0.10, body rx 0.45, arms x -1.0 reaching, small hand bob at 2 Hz while the timer runs |
| `chop` | armR, body | hatchet: armR x -2.6 to -0.6 per 0.8 s chop, body rx 0.1 to 0.3 with the swing |
| `thrust` | armR, body | spear: a 0.25 s jab to x -1.5 with body rx +0.15, then recover |
| `drink` | all + lift | kneel at water: lift -0.15, body rx 0.55, arms x -1.2 |
| `fan` | armR | Feather Fan: armR x -1.2, z swinging +/-0.4 at 3 Hz |
| `stumble` | body, arms, lift | 0.6 s: body rx +0.3 then recover, arms flung out (z +/-1.0) |

One-shots that own the legs (gather, drink, getUp, stumble) fade the gait out (`gaitW` -> 0) and back in, using the
package's `applyBlend` with a 0.2 s ramp. Upper-body one-shots (chop, thrust, fan) run over the gait.

## Held items

Tools are `@lawn/prefabs` items: `buildHeld(id)` attached to `arms.right` at the hand (the shoulder pivot's -0.32 m
point), or `buildGear('hand', prefab)` from `@lawn/gnome`'s `gear.ts`. While the game shows a tool the model's `hand`
slot is overridden: `model.setEquipmentOverride('hand', true)`, restored with `false` when the hands are empty. The
Driftwood Pack overrides `back` the same way.

## Footprints and steps

- `onStep(foot, surface)` at each heel strike. Sand and compost leave a footprint: one instanced quad per step,
  `flatLayer(material, LAYER.decal)` from `@lawn/depth`, a ring buffer of 200, fading over 90 s; any footprint below the
  current water line is removed. The tide erases the gnome's trail.
- Each step plays a synthesized footstep per surface (audio area in slice-plan-notes.md).

## Tests (pure, no three.js)

`src/anim/gait.test.ts` drives the layer with signals only, like `packages/procedural/src/generic.test.ts`:
- every returned angle is finite and `|a| <= pi`; knee in 0..0.35; `|lift| <= 0.2`;
- stance slip at walk speed on flat ground is under 20% (integrate the planted foot's motion over a stride);
- cadence rises with speed; step length rises with speed;
- `slopeFwd 0.5` gives more forward `rx` than `0`; `slopeFwd -0.5` gives less;
- `footL = -0.1, footR = 0` lowers `lift` by about 0.1 and adds knee to the right leg only;
- arm x is opposite in sign to the same-side leg x at mid-stride; arm z is never inward;
- speed 0 for 0.3 s returns both legs within 0.05 rad of 0;
- `limp 1` makes the two legs' stance durations differ by 25-35%.
