# Homeward Gnome: the loaded walk

The walk is the game, so it gets its own spec. Goal: a semi-realistic gait that reads weight at a glance (stride,
lean, arm carry, feet that land on the ground they are over), built procedurally on the shared gnome rig, with no new
bones and no keyframe clips for walking.

## The rig, and what it cannot do

The shared model (`@lawn/gnome` `createGnomeModel`) has, per the pose conventions used by Gnome Theft Auto's animation
library (`docs/roadmaps/gta-gnome-animations.md`):

| Part | Pivot | Rotations |
|---|---|---|
| `legL`, `legR` | the hip, `HIP_H` 0.30 m up | x < 0 forward, x > 0 back; z out sideways (left z > 0, right z < 0). One rigid piece: **no knee, no ankle** |
| `armL`, `armR` | the shoulder | x < 0 forward and up, z out sideways. Rigid: **no elbow**. Arm z is clamped clear of the torso (GTA's `clampArmZ`; this game needs its own small clamp with the same rule) |
| `body` | the **feet** | rx > 0 leans forward, rz tilts, ry turns. The head is part of the body |
| `lift` | | metres added to the rig's height |

The model's own `update(p, dt)` runs a walk cycle and `WALK_SWAY` from `p.velocity`. This game drives the legs itself:
it calls `model.update` with a copy of the player state whose velocity is zero (the model stays in its idle pose and
keeps hair sway and squash), then applies the procedural pose on top, the way GTA applies its animation rows after
`model.update`. No change to `packages/gnome` is needed; if the idle pose fights the layer, the foundation adds an
opt-out (`createGnomeModel(look, { externalLocomotion: true })`) to the package, in one place.

## The layer

One `@lawn/procedural` layer, `createProceduralLayer({ id: 'carry-walk', parts: ['legL', 'legR', 'armL', 'armR',
'body'], update })`, owns locomotion. Climbing, wading arms, stumble and the fall are states inside the same layer (one
solver, no blending fights); the get-up and the rest poses are short keyframe rows blended with `applyBlend` over 0.2 s.

### Signals (the one seam)

`toSignals(carrier, world)` in `src/walk/signals.ts` is the only function that knows both the simulation and the
package. Everything is a plain number or a number array (package contract).

| Signal | Type | From |
|---|---|---|
| `speed` | m/s | carrier ground speed |
| `fwd` | -1..1 | speed along facing (backing down a rope is negative) |
| `yawRate` | rad/s | turning |
| `load` | r | load ratio |
| `loadHigh` | m | hod stack height above the hip |
| `front` | 0/1 | an item in the hands |
| `handsFree` | 0/1 | nothing in the hands |
| `tilt` | [pitch, roll] | the balance state θ from mechanics §2 |
| `stumble` | 0..1 | stumble timer progress, 0 when steady |
| `groundL`, `groundR` | m | ground height under each predicted foot landing, relative to the root |
| `slope` | [along, side] | rad, from the ground normal in the gnome's frame |
| `terrain` | int | ground type code (mud, rock, water...) |
| `depth` | m | water depth at the gnome |
| `brace`, `hurry` | 0/1 | input modes |
| `climb` | 0 none, 1 ladder, 2 rope up, 3 rope down, 4 zip | movement mode |
| `climbPhase` | 0..1 | progress up the current rung or hand-over-hand |
| `wind` | [side, ahead] | wind in the gnome's frame, gust included |
| `stamina` | 0..1 | for the tired walk |

### State the layer keeps

Gait phase `φ` (0..1 per two steps), each foot's planted world position and its stance timer, spring states for lean
and bob (`stepSpring`), and the previous pose for smoothing.

## The gait

### Stride from speed

- Step frequency (steps per second, both feet counted): `f = clamp(STEP_F0 + STEP_FK * speed, 1.6, 3.4)` with
  `STEP_F0` 1.4, `STEP_FK` 1.1. Load shortens and quickens: `f *= 1 + 0.15 * load`.
- Stride length: `s = speed / f`. Each leg swings through `±α`, `α = asin(clamp(s / (2 * HIP_H), 0, 0.85))`.
- `φ` advances by `f / 2 * dt`. Left leg angle `x = -α * cos(2πφ)`, right leg the opposite phase.
- **Stance and swing are not symmetric.** Stance is 60 % of the cycle (the foot is on the ground and the leg sweeps
  back from `-α` to `+α` at the speed the body moves, so the foot does not slide); swing is 40 % (the leg returns forward
  faster, eased). Loaded, stance grows to 65 % (more time on two feet).
- At speeds under 0.15 m/s the phase settles to the nearest double-stance and the legs return to 0 (no shuffle in place).

### Planted feet (no foot sliding)

During stance the foot's world position is pinned at the point where it landed. The leg angle is solved from the pin
each frame: `x = atan2(foot.z - hip.z, hipHeight)` in the gnome's frame, so if the body slows, the leg slows with it.
The landing point is predicted at the start of the swing: `hip + velocity * swingTime + facing * s / 2`, and its ground
height becomes `groundL` / `groundR`.

### Fake knees: shortening a rigid leg

A rigid leg of length `L = HIP_H` can only "shorten" by tilting: its vertical reach is `L * cos(θ)`. Three fakes, all
game-side:

1. **Bob control.** A rigid stance leg vaults the hip up and down (`L(1 - cos α)`). Real knees flatten that, so the lift
   gets `lift = -L * (1 - cos x_stance) * (1 - BOB_FLATTEN)` with `BOB_FLATTEN` 0.6: a little rigid-leg bob is kept
   (it reads as gnome), most is removed. Loaded, the bob flattens more (`+0.2 * load`): a heavy walk is a smooth,
   sunk walk.
2. **Uneven ground.** With feet at different heights, the body drops to the lower foot (`lift` += `min(groundL, groundR)`)
   and the higher foot's leg is shortened by swinging it further forward (and out, if the step is sideways):
   `θk = acos(clamp(1 - dh / L, cos(KNEE_MAX), 1))`, `KNEE_MAX` 0.9 rad. The leg angle becomes `x - θk` (forward) when
   the high foot is ahead, or a z splay of `θk` when the high ground is to the side (side slope: the uphill leg splays
   out, the downhill leg hangs straight, and the body tilts into the hill by half the side slope). Beyond `dh` of
   `0.12 m` the step is a **step-up** state (below).
3. **Swing clearance (hip hike).** A swinging rigid leg would scrape the ground at mid-swing. The body rolls toward the
   stance leg by `HIP_HIKE` 0.05 rad during swing (and +0.03 loaded), and the swing leg splays out `0.06` rad: the gnome
   waddle, but sized by need instead of always on. On rough ground (`terrain` bump > 0.25) the hike grows 50 %.

**Step-up** (0.12 to 0.5 m): a 0.6 s state. The leading leg swings high (`x -1.1`), the body pitches forward 0.25,
`lift` rises in an eased curve to the new height, the trailing leg follows straight. With a back load the forward pitch
is larger (0.35) and the arms reach forward if free.

### Lean from load and slope

`body.rx` (forward lean) is a spring toward:

```
rx = LEAN_LOAD * load * (front ? -0.4 : 1)       // back load: lean forward into the straps; front carry: lean back
   + LEAN_UP * max(0, slope.along)               // into an uphill
   - LEAN_DOWN * max(0, -slope.along)            // sit back on a downhill
   + LEAN_SPEED * speed / WALK_SPEED             // a little forward lean at pace
   + tilt[0]                                     // the balance state, shown as it is
```

`LEAN_LOAD` 0.12, `LEAN_UP` 0.6, `LEAN_DOWN` 0.35, `LEAN_SPEED` 0.04. `body.rz` = `tilt[1]` + half the side slope into
the hill + the hip hike. The balance meter and the body agree because the body **is** the balance state: when the player
sees the gnome tip, that is the number the rules are using.

### Arms

Arms are rigid from the shoulder, so a carry is a whole-arm pose:

| Situation | Arms |
|---|---|
| Unloaded walk | counter-swing to the legs, `x = 0.45 * α_leg` opposite phase, z 0.05 out |
| Back load, hands free | hands on the straps: `x -0.35`, z inward 0.25 (left z -0.25, right z +0.25, clamped clear of the torso); swing amplitude `0.45 * (1 - 0.8 * load)` |
| Front carry | both arms forward `x -1.25`, z inward 0.35, meeting at the item; a small bob in phase with the stance; the item's prefab is parented between the hands |
| Wobble (`|tilt.roll| > WOBBLE`), hands free | the arm on the high side lifts out as a counterweight: z out up to 1.2 in proportion to how far past `WOBBLE` |
| Stumble | windmill: both arms circle, `x = -1.5 + 1.2 sin(8πt)`, z out 0.9 |
| Brace | arms a little out and low (`x -0.2`, z out 0.35), feet wider (leg z out 0.10), lift -0.04, stride × 0.6 |
| Wading (`depth` > 0.15) | hands lifted clear of the water: `x -0.7`, z out 0.45; stride × 0.7; the water plane hides the legs |
| Hurry | arm swing × 1.5, lean + 0.06 |
| Tired (`stamina` < 0.25) | stride × 0.8, arm swing × 0.5, extra lean +0.05, the head (body) nods with each step (rx ± 0.03) |

### Ground types

- **Mud**: stride × 0.6; the stance foot is held 0.08 s past lift-off (sticky), then released with a 0.15 rad overshoot
  in the swing (the "pull out"). Sinking (`MUD_SINK`) lowers `lift` by the sink depth; the first step out is a step-up.
- **Long grass**: no change to the gait; the grass parts around the legs (a view effect).
- **Rock / wet rock / moss**: shorter, flatter steps (`BOB_FLATTEN` + 0.2, stride × 0.85), and on slip noise the
  stance foot is allowed to slide 0.05 m (the only time it does).
- **Built pieces**: normal gait; a rope bridge adds its sway to `body.rz` (the deck rolls, the gnome follows it).

### Climbing and lines

| Mode | Pose |
|---|---|
| Ladder (`climb` 1) | facing the ladder, body upright (rx -0.05); arms alternate `x -2.6` / `-2.1` on rungs, legs alternate `x -0.6` / `-0.15`, on `climbPhase`; `lift` follows the rung height. Hands must be free; the hod rides on the back |
| Rope up (2) | body leans back from the slope (rx -0.35 relative to the slope); arms forward `x -1.5`, hand over hand (alternating ± 0.25); legs walk up the slope at half the walk stride |
| Rope down (3) | same lean back, walking backwards (`fwd` < 0), arms paying out the rope |
| Haul (rope top, cargo below) | stand braced at the anchor, arms pull from `x -1.6` to `x -0.4` in 0.5 s strokes, body rocks rx ± 0.15 |
| Zip (4) | both arms straight up `x -2.9` to the trolley, legs together and a little forward (`x -0.3`), body swings with the line's deceleration (`seatLean` from the package is the right spring: a stop at the end swings forward then settles) |

### Falls and getting up

The fall is a short procedural tumble, not physics: over 0.5 s the body rotates toward the tilt direction to lying
(`rx ±1.57` or `rz ±1.4`) with `lift` down to the lying height, arms out; then a 1.1 s get-up keyframe row (roll to
sitting, legs `x -1.57` and `lift -0.26`, then up). The hod stays on (low and mid cargo with it); the spilled items are
separate physics-light bodies in the world.

### Setting cargo down, resting

There are no knees to kneel on. Setting a front-carried item down is a bow (rx to 0.6) with the arms following;
setting the hod down is the sitting pose (legs `x -1.57`, `lift -0.26`, the existing sit) and slipping the straps (arms
back `x 0.5`). Resting in a shelter: sit, then lie back (`rx -1.57`, `lift 0.24`) as the screen fades to dawn.

## Camera and feel

- A follow camera behind and above (5 m back, 2.2 m up, orbitable) that pulls back on open ground and in close on
  ledges; the horizon tilts by a tenth of `tilt.roll` when wobbling (never more: motion sickness).
- Footstep sounds on each stance landing, chosen by `terrain` (grass swish, mud suck, rock clack, splash, plank knock),
  louder and lower with load. The hod creaks with `|tilt|` over `WOBBLE`.
- Footprints in mud and wet grass (decals on `LAYER.decal`, fading over 2 minutes; capped at 60).

## Tuning (animation)

| Name | Default |
|---|---|
| `STEP_F0` / `STEP_FK` | 1.4 / 1.1 |
| stance share (unloaded / loaded) | 0.60 / 0.65 |
| `BOB_FLATTEN` | 0.6 |
| `KNEE_MAX` | 0.9 rad |
| step-up range | 0.12 to 0.5 m |
| `HIP_HIKE` | 0.05 rad (+0.03 loaded) |
| swing splay | 0.06 rad |
| `LEAN_LOAD` / `LEAN_UP` / `LEAN_DOWN` / `LEAN_SPEED` | 0.12 / 0.6 / 0.35 / 0.04 |
| arm swing | 0.45 × leg angle, × (1 - 0.8 load) loaded |
| strap pose | x -0.35, z in 0.25 |
| front carry | x -1.25, z in 0.35 |
| mud stride / stick | 0.6 / 0.08 s |
| camera tilt share | 0.1 |

## Tests the walk needs (pure, no three.js)

- Planted foot: over a stance on flat ground at constant speed, the foot's world position moves less than 1 cm.
- Uneven ground: with `dh` 0.1, the high leg's vertical reach equals `L - dh` within 1 cm, and no leg angle exceeds
  `KNEE_MAX` beyond its swing.
- Every pose the layer returns: finite, every angle within ±π, `lift` within ±0.6, only the layer's parts.
- Lean: a 20 kg back load gives a larger `rx` than no load; a front carry gives a smaller one.
- Arms with a back load stay clear of the torso (the same rule as GTA's arm clearance test).
